---
title: "Running GLM 5.4 on 4 and 8 GB300 GPUs"
seoTitle: "Running GLM 5.4 (754B) on NVIDIA GB300 GPUs with vLLM"
seoDescription: "Every command from the 780 GB download to your own GLM 5.4 endpoint on 4 and 8 GB300 GPUs. In my test, 4 with speculative decoding beat 8 without it."
datePublished: 2026-12-28T10:00:00.000Z
slug: glm-5-4-on-gb300
author: saiyam-pathak
cover: /img/blog/glm-5-4-on-gb300/cover.png
tags: ["glm", "vllm", "nvidia", "gpu", "kubernetes"]
draft: false
---

Z.AI released GLM 5.4 on December 23. It has 754 billion parameters, and its files are 780 GB. So where do you even run that?

On four GB300 GPUs! Each of them has 277 GiB of memory, so together that's 1,110 GiB, and the model fits. Let's do this from scratch: download the model, start it with vLLM on Kubernetes, measure the tokens per second, and then make it more than twice as fast for one user with speculative decoding. At the end, the same model runs on 8 GPUs in two servers. And with my questions, 4 GPUs with speculative decoding beat 8 without it!

![The same question for GLM 5.4 twice at the same moment, both times on four GB300 GPUs. Without speculative decoding the answer takes 4.1 seconds, 138 tokens per second. With it, 1.2 seconds and 360 tokens per second](/img/blog/glm-5-4-on-gb300/race.gif)

Both sides are the same model on the same hardware, in real time!

## What is new in GLM 5.4?

It's a mixture of experts, so only about 32 billion of its 754 billion parameters work on each token. The interesting part is the loop:

![The loop in GLM 5.4: a token goes through 26 layers, then twice through the same 28 layers, then through 24 more. The files hold 78 layers, and 106 are at work for every token](/img/blog/glm-5-4-on-gb300/loop.png)

The 28 layers in the middle run twice. You get a deeper model without a single extra GB of files, and you pay for it with compute.

[The licence](https://huggingface.co/zai-org/GLM-5.4/blob/main/LICENSE) is open for almost everybody. Only a company that sells model access and makes more than 1 billion US dollars a year needs a review by Z.AI first.

## Test environment

| Component | What I ran |
|---|---|
| Server | One GB300 server, later two: each has 4x GB300 with 284,208 MiB, 144 Arm cores, 956 GiB of CPU memory |
| GPU connection | NVLink, inside the server and between the servers |
| OS and driver | Ubuntu 24.04, kernel 6.17 with 64K pages, driver 580.196.11 |
| Kubernetes | v1.36.8, with NVIDIA's GPU Operator v26.7.3 (and for two servers the DRA driver 25.12.0) |
| vLLM | Image `vllm/vllm-openai:glm54`, the build of December 24 (digest `sha256:b1d8e032…`) |
| Model | [zai-org/GLM-5.4](https://huggingface.co/zai-org/GLM-5.4), revision [`e123c583`](https://huggingface.co/zai-org/GLM-5.4/tree/e123c583d8cea643b7fec941d9b4b925a4ca4c2b) |
| Small model for the guesses | [Inferact/GLM-5.4-DFlash2](https://huggingface.co/Inferact/GLM-5.4-DFlash2), revision [`428b7939`](https://huggingface.co/Inferact/GLM-5.4-DFlash2/tree/428b793910c9be5b32fe2113d88fd7c65943a44d) |
| Load test | llama-benchy 0.4.0 |
| Test date | December 24, 2026 |

The commands and files below ask for exactly this image and these two models, so you get the same ones.

## What you need

Nothing special, just a normal Kubernetes cluster with a GB300 server in it and:

- **NVIDIA's [GPU Operator](https://docs.nvidia.com/datacenter/cloud-native/gpu-operator/latest/index.html)**, so that a pod can ask for GPUs.
- **800 GB of free disk space** on the server. My disk for it is `/raid`.
- **NVIDIA's [DRA driver](https://github.com/kubernetes-sigs/dra-driver-nvidia-gpu)**, but only for the part with two servers.

The model and the vLLM deployment are all we add to it.

## The server

Before downloading anything, let's see what we have:

```bash
nvidia-smi --format=csv \
  --query-gpu=index,name,memory.used,memory.total,utilization.gpu
df -h /raid | tail -1
```

```text
index, name, memory.used [MiB], memory.total [MiB], utilization.gpu [%]
0, NVIDIA GB300, 0 MiB, 284208 MiB, 0 %
1, NVIDIA GB300, 0 MiB, 284208 MiB, 0 %
2, NVIDIA GB300, 0 MiB, 284208 MiB, 0 %
3, NVIDIA GB300, 0 MiB, 284208 MiB, 0 %
/dev/md127       14T  836G   14T   6% /raid
```

Four GPUs, and together they have 1,110 GiB of memory. For 8 GPUs you need two of these servers.

GLM 5.4 stores almost all of its 754 billion parameters as 8-bit numbers, so that's one byte each, and it makes 780 GB of files. On the GPUs it takes a bit more, 200 GiB on each of them. So it fits, and about 300 GiB stay free for everything else. With three GPUs it wouldn't work: they have 833 GiB, and the model alone takes 802.

![One server with four GPUs, each with a quarter of every layer and 200 GiB of the model, connected with NVLink. The files come from four NVMe disks in about 1.5 minutes](/img/blog/glm-5-4-on-gb300/server.png)

### How do four GPUs share one model?

You download the whole model to the disk, but no GPU ever gets all of it. GLM 5.4 is a stack of 78 layers, and almost every layer is 10 GB of big tables with numbers. For every new token, the model calculates through all these layers, one after the other.

When vLLM starts, it reads these files and cuts the tables of every layer into four parts, so each GPU gets about 2.5 GB of a layer. The files on the disk don't change:

![One model on four GPUs. Layer 1 is cut into part 1 on GPU 0, part 2 on GPU 1, part 3 on GPU 2 and part 4 on GPU 3. NVLink puts the four results together, then layer 2 starts, and so on until layer 78. Together that makes 200 GiB on every GPU](/img/blog/glm-5-4-on-gb300/split.png)

Let's do the maths with a tiny table. It has four rows, every GPU has one of them, and the numbers 2 and 1 come in:

| | Its row | It calculates | Its result |
|---|---|---|---:|
| GPU 0 | 1, 3 | 1 × 2 + 3 × 1 | 5 |
| GPU 1 | 0, 4 | 0 × 2 + 4 × 1 | 4 |
| GPU 2 | 2, 2 | 2 × 2 + 2 × 1 | 6 |
| GPU 3 | 5, 1 | 5 × 2 + 1 × 1 | 11 |

Every GPU only knows its own result, but the next layer needs all four of them. So the GPUs have to put them together in every layer, for every single token! That's why they need such a fast connection, and that's what NVLink is for. (A real layer has many more tables, but the idea is the same.)

This is called tensor parallelism. You can also give a few whole layers to every GPU, and that's [pipeline parallelism](https://docs.vllm.ai/en/latest/serving/parallelism_scaling.html). Then the GPUs talk much less, but while one of them works on your answer, the other three have to wait.

Do you want to know more about it? Shubham and I wrote a whole post on [running a big LLM across multiple GPUs with vLLM](https://blog.kubesimplify.com/running-a-big-llm-across-multiple-gpus-with-vllm).

## Downloading 780 GB

One command on the server gets the whole model from Hugging Face:

```bash
HF_HOME=/raid/models hf download zai-org/GLM-5.4 \
  --revision e123c583d8cea643b7fec941d9b4b925a4ca4c2b
```

[`hf`](https://huggingface.co/docs/huggingface_hub/guides/cli) is Hugging Face's own tool, and `HF_HOME` is the folder for the files. I took the big data disk. The long number is the version of the model that I tested, so you get the same files, even if there is a newer one by then. If the download breaks, run the command again, it doesn't load the finished files twice.

You could also skip this step, because vLLM downloads a missing model on its own when it starts. But then your four GPUs wait until all 780 GB are there, and later we need the same files for the second server, too. So I download it first, and the pod only reads it from the disk.

## Running it

The vLLM team has [a recipe](https://recipes.vllm.ai/zai-org/GLM-5.4) for exactly this server, and I took its flags as they are. No vLLM release knows GLM 5.4 yet, so they also made an image for it.

So two things have to come together in the pod:

- **The program:** the image `vllm/vllm-openai:glm54`. Kubernetes pulls it on its own when the pod starts. The long number after the `@` is the exact build that I tested.
- **The model:** the 780 GB from the download. They aren't in the image, the pod gets the folder `/raid/models` from the server's disk.

Here is the whole `glm.yaml`:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: glm
  namespace: inference
spec:
  replicas: 1
  strategy: {type: Recreate}
  selector:
    matchLabels: {app: glm}
  template:
    metadata:
      labels: {app: glm}
    spec:
      nodeSelector:
        kubernetes.io/hostname: <your-gpu-server>
      initContainers:
        # the image brings some compiled kernels, keep them
        - name: keep-compiled
          image: docker.io/vllm/vllm-openai:glm54@sha256:b1d8e0322284bd8089243807af6f028de7e0c6c6e661510cca22956f08a5060b
          command: [bash, -c, 'cp -rn /root/.cache/. /compiled/']
          volumeMounts:
            - {name: compiled, mountPath: /compiled}
      containers:
        - name: vllm
          image: docker.io/vllm/vllm-openai:glm54@sha256:b1d8e0322284bd8089243807af6f028de7e0c6c6e661510cca22956f08a5060b
          command: [vllm, serve, zai-org/GLM-5.4]
          args:
            # the version of the model from the download
            - --revision=e123c583d8cea643b7fec941d9b4b925a4ca4c2b
            - --tensor-parallel-size=4
            - --attention-backend=FLASHINFER_MLA_SPARSE
            - --kv-cache-dtype=nvfp4_ds_mla
            - --kernel-config
            - '{"sparse_indexer_topk_backend":"flashinfer_gvr2"}'
            - --tool-call-parser=glm47
            - --enable-auto-tool-choice
            - --reasoning-parser=glm47
          env:
            - {name: VLLM_USE_RUST_FRONTEND, value: "1"}
            - {name: HF_HOME, value: /models}
            # take the files from the disk, download nothing
            - {name: HF_HUB_OFFLINE, value: "1"}
            # without this vLLM gives up after 10 minutes
            - {name: VLLM_ENGINE_READY_TIMEOUT_S, value: "3600"}
          ports:
            - {containerPort: 8000, name: http}
          startupProbe:
            httpGet: {path: /health, port: 8000}
            periodSeconds: 5
            failureThreshold: 720   # an hour
          readinessProbe:
            httpGet: {path: /health, port: 8000}
          resources:
            limits: {nvidia.com/gpu: "4"}
            requests: {cpu: "64", memory: 200Gi}
          volumeMounts:
            - {name: models, mountPath: /models}
            - {name: shm, mountPath: /dev/shm}
            - {name: compiled, mountPath: /root/.cache}
      volumes:
        - name: models
          hostPath: {path: /raid/models}
        - name: shm
          emptyDir: {medium: Memory, sizeLimit: 100Gi}
        - name: compiled
          hostPath: {path: /raid/compiled, type: DirectoryOrCreate}
---
apiVersion: v1
kind: Service
metadata:
  name: glm
  namespace: inference
spec:
  selector: {app: glm}
  ports:
    - {port: 8000, targetPort: http}
```

- `--revision` has the same long number as the download. Without it, vLLM looks for the newest version, doesn't find it on the disk and stops.
- `--tensor-parallel-size=4` cuts every layer into four parts, one for each GPU.
- `--attention-backend` and `--kernel-config` are for the sparse attention: for every token, the model only looks at the 2,048 earlier tokens that matter most.
- `--kv-cache-dtype=nvfp4_ds_mla` stores the conversations mostly in 4-bit numbers.

Do you want the newest versions instead? Then leave out `--revision` in the download and in the file, and in the image everything from the `@` on.

Put in the name of your server. Then `kubectl create namespace inference` creates the namespace, and this starts it:

```bash
kubectl apply -f glm.yaml
```

```text
deployment.apps/glm created
service/glm created
```

The very first start takes 22 minutes, because vLLM compiles its kernels for this GPU and tests which of them are the fastest. On its own, it would stop with `engine input registration timed out after 600s` after 10 minutes, so the file gives it an hour. What it finds out stays in `/raid/compiled`, and every start after it is much faster:

![Minutes until GLM 5.4 answers. The very first start takes 21:55: 1:08 to start vLLM, 1:37 to read the model, 5:49 to compile, 8:21 to test which kernels are the fastest and 5:00 to prepare the steps. Every start after it with the same flags takes 5:31](/img/blog/glm-5-4-on-gb300/start.png)

This is what the log says when the model is on the GPUs:

```text
… Model loading took 200.51 GiB memory and 133.670686 seconds
…
… GPU KV cache size: 1,506,439 tokens, Maximum concurrency …
```

There's room for 1,506,439 tokens of conversations. That's one conversation with a full million tokens, or 700 people with 2,000 tokens each.

## Ask it something

Let's start with a question where I know the answer. How long is a train ride from 14:35 to 21:10 on the next day?

```bash
kubectl -n inference port-forward svc/glm 18000:8000 >/dev/null 2>&1 &
curl -s localhost:18000/v1/chat/completions \
  -H 'Content-Type: application/json' -d '{
    "model": "zai-org/GLM-5.4",
    "messages": [{"role": "user", "content": "A train leaves at 14:35 and arrives at 21:10 the next day. How long is the journey?"}]
  }' | jq -r '.choices[0].message.content, .usage'
```

```text
**The journey takes 30 hours and 35 minutes.**

Here's the breakdown:

- **From 14:35 to midnight (same day):** 24:00 − 14:35 = …
- **From midnight to 21:10 (next day):** **21 hours 10 minutes**

…
{
  "prompt_tokens": 37,
  "total_tokens": 312,
  "completion_tokens": 275,
  "completion_tokens_details": {
    "reasoning_tokens": 163
  }
}
```

30 hours and 35 minutes, that's right! 163 of the 275 tokens are thoughts that you don't see in the answer. You can't switch them off, `reasoning_effort` only says how much it thinks.

## How fast is it?

Every user sends 2,048 tokens and gets 128 back, as in my DGX Spark posts. I ran this in a pod in the same cluster, so `glm:8000` is the service from our file:

```bash
uvx llama-benchy@0.4.0 --base-url http://glm:8000/v1 \
  --model zai-org/GLM-5.4 --enable-prefix-caching \
  --pp 2048 --tg 128 --depth 0 --concurrency 1 2 5 10
```

| Users at once | Reads (tokens/s) | Writes, all users (tokens/s) | Writes, each user (tokens/s) | First token |
|---:|---:|---:|---:|---:|
| 1 | 14,798 | 132 | 132 | 139 ms |
| 2 | 14,461 | 206 | 110 | 210 ms |
| 5 | 18,072 | 342 | 83 | 451 ms |
| 10 | 20,602 | 483 | 67 | 820 ms |
| 64 | 22,969 | 892 | 23 | 3,289 ms |

132 tokens per second for one user, from a model with 754 billion parameters. That's faster than you can read! The numbers for 64 users come from a second run. With 256 users at once, the server wrote 1,835 tokens per second, but then you wait 12 seconds for your first one.

A long text costs you only once. A chat with 24,000 tokens starts to answer after 0.9 seconds, and the next question in it after 56 milliseconds.

## Speculative decoding

Now the fun part. The model writes one token per run, and for every run all 106 layers have to work. But many tokens are easy to guess, and checking a guess is much cheaper than writing it:

![With speculative decoding, a small extra layer guesses three tokens. The big model checks all three in one run, keeps the right ones and adds one of its own, so one run gives three new tokens here](/img/blog/glm-5-4-on-gb300/guess.png)

A wrong guess is thrown away, so the answers stay as good as before. You only win time.

### MTP: the model guesses itself

GLM 5.4 brings a small layer for this, it's part of the 780 GB. One more line in the `args` of `glm.yaml` turns it on:

```yaml
- '--speculative-config={"method":"mtp","num_speculative_tokens":3}'
```

But with this flag alone, vLLM didn't start:

```text
ValueError: No available memory for the cache blocks. …
```

If you don't say anything else, vLLM prepares its work for 1,024 requests at once. With the guesses, that left no memory for the conversations. I don't need 1,024, and `--max-num-seqs=256` fixes it. (With new flags vLLM tests its kernels again, so this start took 12 minutes.)

![Where the 277 GiB of one GPU go. Without guessing: 201 for the model, 10 for prepared steps, 8 for the running step, 44 for conversations. With MTP and 1,024 users nothing is left for conversations. With MTP and 256 users 32 GiB are left, and with DFlash2 31](/img/blog/glm-5-4-on-gb300/memory.png)

### DFlash2: a small extra model

[DFlash2](https://huggingface.co/Inferact/GLM-5.4-DFlash2) does nothing but guess for GLM 5.4, five tokens at a time. Download it into the same folder:

```bash
HF_HOME=/raid/models hf download Inferact/GLM-5.4-DFlash2 \
  --revision 428b793910c9be5b32fe2113d88fd7c65943a44d
```

Then these lines go into the `args` of `glm.yaml`, instead of the one for MTP. The version from the download is in there again:

```yaml
- --speculative-config
- >-
  {"method": "dflash", "model": "Inferact/GLM-5.4-DFlash2",
  "revision": "428b793910c9be5b32fe2113d88fd7c65943a44d",
  "num_speculative_tokens": 5, "draft_tensor_parallel_size": 1,
  "attention_backend": "FLASH_ATTN", "kv_cache_dtype": "auto",
  "draft_sample_method": "probabilistic",
  "rejection_sample_method": "block"}
- --max-num-seqs=256
- --max-model-len=1000000
```

You see one flag more than before. Without `--max-model-len` vLLM didn't start, and it was really close:

```text
… (30.68 GiB KV cache is needed, … KV cache memory (29.94 GiB). …
```

DFlash2 needs some memory for itself, and then one conversation with the full 1,048,576 tokens didn't fit any more. So I rounded the limit down to a million.

### What does it bring?

I asked five real questions, one after the other. This is what one user gets, in tokens per second:

| Question | No guessing | MTP | DFlash2 |
|---|---:|---:|---:|
| Write a program in Go that reads a CSV file | 137 | 304 | 317 |
| Write an LRU cache in Python | 137 | 283 | 350 |
| Give me a bash one-liner | 137 | 268 | 305 |
| What is a Kubernetes operator? | 137 | 242 | 245 |
| What is tensor parallelism? | 137 | 240 | 259 |
| **All five** | **137** | **265** | **290** |

That's more than twice as fast, without any new hardware!! Code is easier to guess than plain English.

You can also see it in every single step. Without guessing, a step takes 7.3 ms and brings one token. With DFlash2 it takes 12.5 ms, but on average it brings 3.6 tokens.

And with many people? I took 16 short questions, 10 of them about code or commands, and answers of up to 1,024 tokens. Everybody asks one question after the other, and these are the tokens per second for all people together:

| People at once | No guessing | DFlash2 | |
|---:|---:|---:|---:|
| 1 | 136 | 293 | 2.2x |
| 4 | 357 | 641 | 1.8x |
| 16 | 771 | 1,457 | 1.9x |
| 64 | 2,550 | 3,937 | 1.5x |
| 128 | 3,266 | 6,109 | 1.9x |

Still 1.5 to 1.9 times as much! But it depends on what your users do. In llama-benchy, everybody sends 2,048 tokens in the same second, and there 256 users got 1,835 tokens per second without guessing and 1,873 with DFlash2. The GPUs are busy with reading then, and guessing doesn't help with that. So measure it with your own questions first.

It also needs less energy per token. With 64 people, the four GPUs take 3.5 kW without guessing and 3.8 kW with it, but they write so much more that a million tokens cost 0.27 kWh instead of 0.41. That's only the four GPUs, as `nvidia-smi` shows them. The CPUs, the network cards and the cooling come on top. (I measured this in an extra run of 45 seconds, with 2,400 and 3,851 tokens per second.)

## GLM 5.4 on 8 GPUs and 2 servers

Now we have two servers with 4 GPUs each. There are two ways to use them:

![Two ways to use 8 GPUs. Two copies: server 1 has a whole model, a quarter of every layer on each GPU, and server 2 has a second whole model. One model: every GPU has an eighth of every layer, server 1 has one half of the model, server 2 the other half, and NVLink connects them. On the disks both ways look the same: all 780 GB on each server](/img/blog/glm-5-4-on-gb300/ways.png)

- **Two copies:** you run `glm.yaml` once on each server. That's two complete models, and they don't know each other. The race at the top of this post was like that.
- **One model on 8 GPUs:** vLLM cuts every layer into eight parts instead of four. No server has a complete model on its GPUs any more, so the two only work together.

Let's do the second one! It needs a really fast connection between the servers. With GB300, NVLink can also go from server to server. I measured about 820 GB/s between any two GPUs, in the same server or not. So one vLLM can use the GPUs of two servers as if they were in one box. (Not every pair of servers is connected like that, and Step 1 shows you how to check it.)

### Step 1: Prepare both servers

Every server reads the model from its own disk, so both need the same 780 GB of files, and the small DFlash2 model, too. But that doesn't make it two models: when vLLM starts, every GPU only takes its own eighth of every layer out of these files.

You can run the two `hf download` commands again on the second server. I copied the folder from the first server over the internal network instead. That took 14 minutes, and the checksums say that both folders are exactly the same.

Now let's find two servers that can talk over NVLink. NVIDIA's GPU operator puts a label on every server, and those with the same value belong together:

```bash
kubectl get nodes -L nvidia.com/gpu.clique
```

```text
NAME         STATUS   …   VERSION   GPU.CLIQUE
<server-1>   Ready    …   v1.36.8   <clique>
<server-2>   Ready    …   v1.36.8   <clique>
…
```

In Kubernetes, a pod only gets NVLink to another server if it asks for it. That's what NVIDIA's [DRA driver](https://github.com/kubernetes-sigs/dra-driver-nvidia-gpu) is for. If this prints a line, you have it:

```bash
kubectl get crd computedomains.resource.nvidia.com -o name
```

```text
customresourcedefinition.apiextensions.k8s.io/computedomains.resource.nvidia.com
```

Then mark your two servers:

```bash
kubectl label node <server-1> <server-2> glm=8gpu
```

### Step 2: One file for both servers

Here is the whole `glm-8gpu.yaml`:

```yaml
# gives both pods NVLink to the other server
apiVersion: resource.nvidia.com/v1beta1
kind: ComputeDomain
metadata: {name: glm-8gpu, namespace: inference}
spec:
  numNodes: 2
  channel:
    resourceClaimTemplate: {name: glm-8gpu-nvlink}
---
# the two pods find each other here
apiVersion: v1
kind: Service
metadata: {name: glm-8gpu-pods, namespace: inference}
spec:
  clusterIP: None
  publishNotReadyAddresses: true
  selector: {app: glm-8gpu}
---
# the endpoint: only the first pod answers questions
apiVersion: v1
kind: Service
metadata: {name: glm-8gpu, namespace: inference}
spec:
  selector: {app: glm-8gpu, apps.kubernetes.io/pod-index: "0"}
  ports:
    - {port: 8000, targetPort: http}
---
apiVersion: apps/v1
kind: StatefulSet
metadata: {name: glm-8gpu, namespace: inference}
spec:
  replicas: 2
  serviceName: glm-8gpu-pods
  podManagementPolicy: Parallel
  selector:
    matchLabels: {app: glm-8gpu}
  template:
    metadata:
      labels: {app: glm-8gpu}
    spec:
      nodeSelector: {glm: 8gpu}
      resourceClaims:
        - name: nvlink
          resourceClaimTemplateName: glm-8gpu-nvlink
      initContainers:
        - name: keep-compiled
          image: docker.io/vllm/vllm-openai:glm54@sha256:b1d8e0322284bd8089243807af6f028de7e0c6c6e661510cca22956f08a5060b
          command: [bash, -c, 'cp -rn /root/.cache/. /compiled/']
          volumeMounts:
            - {name: compiled, mountPath: /compiled}
      containers:
        - name: vllm
          image: docker.io/vllm/vllm-openai:glm54@sha256:b1d8e0322284bd8089243807af6f028de7e0c6c6e661510cca22956f08a5060b
          command: [bash, -c]
          args:
            - |
              rank=${HOSTNAME##*-}
              if [ $rank = 0 ]; then
                head=$(hostname -i)
              else        # wait until the first pod listens
                first=glm-8gpu-0.glm-8gpu-pods
                until head=$(getent hosts $first | awk '{print $1}') &&
                  (exec 3<>/dev/tcp/$head/29501) 2>/dev/null
                do sleep 1; done
                set -- "$@" --headless
              fi
              exec vllm serve zai-org/GLM-5.4 "$@" \
                --nnodes=2 --node-rank=$rank --master-addr=$head
            - start
            - --revision=e123c583d8cea643b7fec941d9b4b925a4ca4c2b
            - --tensor-parallel-size=8
            - --numa-bind
            - --attention-backend=FLASHINFER_MLA_SPARSE
            - --kv-cache-dtype=nvfp4_ds_mla
            - --kernel-config
            - '{"sparse_indexer_topk_backend":"flashinfer_gvr2"}'
            - --tool-call-parser=glm47
            - --enable-auto-tool-choice
            - --reasoning-parser=glm47
            - --speculative-config
            - >-
              {"method": "dflash", "model": "Inferact/GLM-5.4-DFlash2",
              "revision": "428b793910c9be5b32fe2113d88fd7c65943a44d",
              "num_speculative_tokens": 5, "draft_tensor_parallel_size": 1,
              "attention_backend": "FLASH_ATTN", "kv_cache_dtype": "auto",
              "draft_sample_method": "probabilistic",
              "rejection_sample_method": "block"}
            - --max-num-seqs=256
          env:
            - {name: VLLM_USE_RUST_FRONTEND, value: "1"}
            - {name: HF_HOME, value: /models}
            - {name: HF_HUB_OFFLINE, value: "1"}
            - {name: VLLM_ENGINE_READY_TIMEOUT_S, value: "3600"}
            - {name: GLOO_SOCKET_IFNAME, value: eth0}
            - {name: NCCL_SOCKET_IFNAME, value: eth0}
          ports:
            - {containerPort: 8000, name: http}
          startupProbe:   # the second pod has no endpoint of its own
            exec:
              command:
              - bash
              - -c
              - '[ ${HOSTNAME##*-} != 0 ] || curl -sf localhost:8000/health'
            periodSeconds: 5
            timeoutSeconds: 5
            failureThreshold: 720   # an hour
          resources:
            limits: {nvidia.com/gpu: "4"}
            requests: {cpu: "64", memory: 200Gi}
            claims: [{name: nvlink}]
          volumeMounts:
            - {name: models, mountPath: /models}
            - {name: shm, mountPath: /dev/shm}
            - {name: compiled, mountPath: /root/.cache}
      volumes:
        - name: models
          hostPath: {path: /raid/models}
        - name: shm
          emptyDir: {medium: Memory, sizeLimit: 100Gi}
        - name: compiled
          hostPath: {path: /raid/compiled, type: DirectoryOrCreate}
```

You know most of it already. This is what it starts:

![One model on two servers: every layer is cut into eight parts, one for each GPU, and all eight GPUs talk over NVLink](/img/blog/glm-5-4-on-gb300/pair.png)

And this is new in the file:

- The `ComputeDomain` opens NVLink between the two pods, and both of them claim it.
- `--tensor-parallel-size=8` cuts every layer into eight parts.
- The `StatefulSet` starts `glm-8gpu-0` and `glm-8gpu-1`, and the number is also the `--node-rank`. The first pod answers the questions, the second one only works for it (`--headless`).
- `--numa-bind` is there because the second pod stopped without it. vLLM starts four processes in it at the same moment, and they got in each other's way. It's [a known bug](https://github.com/vllm-project/vllm/issues/67851) and it's fixed already, just not in this image.

### Step 3: Start it

If your first GLM is still running, stop it. It has the four GPUs of the first server, and we need them now. The second line closes the port from before, because `port-forward` doesn't stop on its own:

```bash
kubectl -n inference delete deployment/glm service/glm
pkill -f "port-forward svc/glm"
```

Then start the new one:

```bash
kubectl apply -f glm-8gpu.yaml
```

```text
computedomain.resource.nvidia.com/glm-8gpu created
service/glm-8gpu-pods created
service/glm-8gpu created
statefulset.apps/glm-8gpu created
```

```bash
kubectl -n inference get pods -l app=glm-8gpu -o wide
```

```text
NAME         READY   STATUS    RESTARTS   …   NODE …
glm-8gpu-0   0/1     Running   0          …   <server-2>   …
glm-8gpu-1   1/1     Running   0          …   <server-1>   …
```

One pod on each server. Now wait until the model is loaded:

```bash
kubectl -n inference rollout status statefulset/glm-8gpu --timeout=1h
```

```text
Waiting for 1 pods to be ready...
partitioned roll out complete: 2 new pods have been updated...
```

It took 6 minutes and 40 seconds, because the compiled kernels and the results of the tests were on the disks from a start before. The very first one on 8 GPUs took 19 minutes.

### Step 4: Get the endpoint and ask it something

```bash
kubectl -n inference get svc glm-8gpu
```

```text
NAME       TYPE        …   PORT(S)    …
glm-8gpu   ClusterIP   …   8000/TCP   …
```

That's your endpoint! Every pod in the cluster finds it at `http://glm-8gpu.inference:8000/v1` and can talk to it with the OpenAI API. From your laptop, open a port to it first:

```bash
kubectl -n inference port-forward svc/glm-8gpu 18000:8000 >/dev/null 2>&1 &
curl -s localhost:18000/v1/models | jq '.data[0] | {id, max_model_len}'
```

```text
{
  "id": "zai-org/GLM-5.4",
  "max_model_len": 1048576
}
```

```bash
curl -s localhost:18000/v1/chat/completions \
  -H 'Content-Type: application/json' -d '{
    "model": "zai-org/GLM-5.4",
    "messages": [{"role": "user", "content": "In one sentence: why do two servers need NVLink to run one model together?"}]
  }' | jq -r '.choices[0].message.content, .usage'
```

```text
Because splitting a model across GPUs forces them to exchange intermediate …
{
  "prompt_tokens": 29,
…
    "reasoning_tokens": 705
…
```

Here is a bit more of it:

> Because splitting a model across GPUs forces them to exchange intermediate activations and gradients many times per layer per token, and NVLink's massive bandwidth (~10× Ethernet/InfiniBand) and microsecond latency keep those constant all-reduce synchronizations from becoming the bottleneck …

Almost right ;) Gradients only exist while a model is trained, so nobody sends them here.

If your team should use it, too, put a gateway with API keys in front of it. vLLM has an `--api-key`, but it [doesn't protect every path](https://docs.vllm.ai/en/latest/usage/security/).

### Is it faster?

I also ran the 8 GPUs without DFlash2, with the same 16 questions, so now we can compare all four:

![Tokens per second for all people together. One person: 136 with 4 GPUs, 171 with 8, and with guessing 293 and 387. Sixteen people: 771 and 1,176, with guessing 1,457 and 2,008. One hundred and twenty-eight people: 3,266 and 4,333, with guessing 6,109 and 5,235](/img/blog/glm-5-4-on-gb300/eight.png)

| People at once | 4 GPUs | 8 GPUs | 4 GPUs, DFlash2 | 8 GPUs, DFlash2 |
|---:|---:|---:|---:|---:|
| 1 | 136 | 171 | 293 | 387 |
| 4 | 357 | 523 | 641 | 934 |
| 16 | 771 | 1,176 | 1,457 | 2,008 |
| 64 | 2,550 | 3,345 | 3,937 | 3,842 |
| 128 | 3,266 | 4,333 | 6,109 | 5,235 |

In every line of this table, 4 GPUs with speculative decoding beat 8 GPUs without it! But that's the result of my workload: short questions, most of them about code, and answers of up to 1,024 tokens. The GPUs mostly write there, and writing is what the guesses speed up. If your users send long documents, the GPUs mostly read, and in llama-benchy the guesses brought almost nothing for 256 users. (That was on 4 GPUs, I didn't run it on 8.) So try the flag with your own questions before you ask for more hardware.

For one person, the second server makes it a third faster, 387 instead of 293. Why not twice as fast? The vLLM team [explains it](https://vllm.ai/blog/2026-12-23-glm54-day0): with few users, a step is mostly small pieces of work and the GPUs talking to each other after every layer. A second server doesn't make that shorter.

With 128 people and DFlash2, two servers are even slower than one! I didn't trust that and ran it twice, with the same result. It's the image: with the one from the day before, the same 8 GPUs wrote 8,181 tokens per second, but only 258 for one person. This model is a few days old and so is its image, so try both ways again when you get a newer one. And if you have many users, try the older one, too. This is what goes into both `image` lines of the file then:

```yaml
image: docker.io/vllm/vllm-openai@sha256:bde579c2994540ae6b205f1fa139b0323893f207f5499236687dd7e4652e4238
```

If you only want more tokens, run one copy on each server. Two copies with 64 people each would be at 7,874 tokens per second (that's twice the 3,937 from the table, I didn't run it), and if one server dies, the other copy goes on.

So why would you put 8 GPUs together at all? For the fastest answer, and for the room! Every GPU only holds an eighth of the model now, and that leaves space for 4.4 million tokens of conversations instead of 1.05 million. And one conversation can have the full 1,048,576 tokens again, also with DFlash2.

## What can you do with it?

GLM 5.4 takes a million tokens at once, so I gave it a whole book. I hid one sentence of my own in "War and Peace" and asked for it:

```text
the book: 563,301 words, 12,107 paragraphs, …

Q: Somebody put one sentence into this book that Tolstoy didn't write. …
A: The inserted sentence is:

**"Before he left, Prince Andrew put a blue kettle on top of the GPU server."**

It appears in Book Ten, Chapter X, … Obviously, "GPU server" is anachronistic for 1812 …
770,997 tokens to read, … first token after 36.07 s, …
```

770,997 tokens in 36 seconds, and it found the sentence and even the right chapter! The next question about the book got its first token after 0.2 seconds.

Then I asked for an animated picture of two servers that run one model together, as a single HTML file. GLM thought about it for 77 seconds and wrote the file in 26, and I didn't change anything in it:

![The web page that GLM 5.4 wrote: two servers with four GPUs each, glowing dots that travel over NVLink between them, the 78 layers as a bar on the left, and a counter for the tokens. A click on GPU 1 opened a box on the right, it holds one eighth of every layer](/img/blog/glm-5-4-on-gb300/page-by-glm.png)

The layers light up one after the other, and if you click on a GPU, it shows you which part of the model it holds. (GLM made up all the numbers in it, also the watts. The real one writes a lot more than 0.29 tokens per second :D)

## What I did not measure

- The quality of the answers. [Z.AI's model card](https://huggingface.co/zai-org/GLM-5.4) has their benchmarks.
- A real working day. My 128 people ask short questions, never take a break, and I looked at 20 seconds of it.
- 8 GPUs with long texts. I compared 4 and 8 GPUs only with my 16 short questions.
- The power of the whole servers. My kilowatts are only the GPUs.

## Cleanup

GLM keeps its GPUs until you stop it, even if nobody asks anything. This takes the 8 GPU version away, first the pods and then the `ComputeDomain` that they use:

```bash
kubectl -n inference delete statefulset glm-8gpu
kubectl -n inference wait --for=delete pod -l app=glm-8gpu --timeout=100s
kubectl -n inference delete svc glm-8gpu glm-8gpu-pods
kubectl -n inference delete computedomain glm-8gpu
kubectl label node <server-1> <server-2> glm-
```

```text
statefulset.apps "glm-8gpu" deleted from inference namespace
pod/glm-8gpu-0 condition met
pod/glm-8gpu-1 condition met
service "glm-8gpu" deleted from inference namespace
service "glm-8gpu-pods" deleted from inference namespace
computedomain.resource.nvidia.com "glm-8gpu" deleted from inference namespace
…
```

If you stopped after the part with 4 GPUs, this is enough:

```bash
kubectl -n inference delete deployment/glm service/glm
```

Then close the port on your laptop and delete the namespace. The second line deletes everything in it, so leave that one out if something else runs there:

```bash
pkill -f "port-forward svc/glm"
kubectl delete namespace inference
```

The model is still on the disks, so the next start is quick. If you don't need it any more, run this on both servers:

```bash
HF_HOME=/raid/models hf cache rm \
  model/zai-org/GLM-5.4 model/Inferact/GLM-5.4-DFlash2
sudo rm -rf /raid/compiled
```

`hf` shows you what it's going to delete and asks first, and after that you have 784 GB back on each server. The last line removes what vLLM compiled.

## Wrapping up

One GB300 server is enough for GLM 5.4, and it's fast enough to work with. If you try it, three settings matter: an hour for the first start, 256 requests at once instead of 1,024, and with DFlash2 a million tokens instead of 1,048,576. And do try speculative decoding, with my questions it brought more than a second server!

If you run GLM 5.4 on something smaller, send me your numbers on X [@SaiyamPathak](https://x.com/SaiyamPathak), I'd love to compare!
