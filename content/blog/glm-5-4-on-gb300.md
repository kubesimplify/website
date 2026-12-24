---
title: "Running GLM 5.4 on 4 and 8 GB300 GPUs"
seoTitle: "Running GLM 5.4 (754B) on NVIDIA GB300 GPUs with vLLM"
seoDescription: "Every command from the 780 GB download to your own GLM 5.4 endpoint on 4 and 8 GB300 GPUs. And 4 with speculative decoding beat 8 without it."
datePublished: 2026-12-26T10:00:00.000Z
slug: glm-5-4-on-gb300
author: saiyam-pathak
cover: /img/blog/glm-5-4-on-gb300/cover.png
tags: ["glm", "vllm", "nvidia", "gpu", "kubernetes"]
draft: false
---

Z.AI released GLM 5.4 this week. It has 754 billion parameters, and its files are 780 GB. So where do you even run that?

On four GB300 GPUs! Each of them has 277 GiB of memory, so together that's 1,110 GiB, and the model fits. Let's do this from scratch: download the model, start it with vLLM on Kubernetes, measure the tokens per second, and then make it 2.5 times as fast with speculative decoding. At the end, the same model runs on 8 GPUs in two servers. And 4 GPUs with speculative decoding beat 8 without it!

![The same question for GLM 5.4 twice at the same moment, both times on four GB300 GPUs. Without speculative decoding the answer takes 4.2 seconds, 102 tokens per second. With it, 1.4 seconds and 314 tokens per second](/img/blog/glm-5-4-on-gb300/race.gif)

Both sides are the same model on the same hardware, in real time!

## What is new in GLM 5.4?

It's a mixture of experts, so only about 32 billion of its 754 billion parameters work on each token. The interesting part is the loop:

![The loop in GLM 5.4: a token goes through 26 layers, then twice through the same 28 layers, then through 24 more. The files hold 78 layers, and 106 are at work for every token](/img/blog/glm-5-4-on-gb300/loop.png)

The 28 layers in the middle run twice. You get a deeper model without a single extra GB of files, and you pay for it with compute.

[The licence](https://huggingface.co/zai-org/GLM-5.4/blob/main/LICENSE) is open for almost everybody. Only a company that sells model access and makes more than 1 billion US dollars a year needs a review by Z.AI first.

## Test environment

| Component | What I ran |
|---|---|
| Server | One compute tray of a GB300 NVL72, later two: each has 4x GB300 with 284,208 MiB, 144 Arm cores, 956 GiB of CPU memory |
| GPU connection | NVLink, inside the server and between the servers |
| OS and driver | Ubuntu 24.04, kernel 6.17 with 64K pages, driver 580.196.11 |
| Kubernetes | v1.36.8, with NVIDIA's GPU Operator v26.7.3 (and for two servers the DRA driver 25.12.0) |
| vLLM | Image `vllm/vllm-openai:glm54`, commit 3f71d086c |
| Model | [zai-org/GLM-5.4](https://huggingface.co/zai-org/GLM-5.4), commit e123c583 |
| Load test | llama-benchy 0.4.0 |
| Test date | December 24, 2026 |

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

Four GPUs, and together they have 1,110 GiB of memory. That's one compute tray: in a GB300 NVL72 rack, every tray has 4 GPUs, so for 8 GPUs you need two trays.

GLM 5.4 stores almost all of its 754 billion parameters as 8-bit numbers, so that's one byte each, and it makes 780 GB of files. On the GPUs it takes a bit more, 200 GiB on each of them. So it fits, and about 300 GiB stay free for everything else. With three GPUs it wouldn't work: they have 833 GiB, and the model alone takes 801.

![A GB300 NVL72 rack with one of its 18 compute trays opened: four GPUs, each with a quarter of every layer and 200 GiB of the model, connected with NVLink. The files come from four NVMe disks in 91 seconds](/img/blog/glm-5-4-on-gb300/tray.png)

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
HF_HOME=/raid/models hf download zai-org/GLM-5.4
```

[`hf`](https://huggingface.co/docs/huggingface_hub/guides/cli) is Hugging Face's own tool, and `HF_HOME` is the folder for the files. I took the big data disk. If the download breaks, run the command again, it doesn't load the finished files twice.

You could also skip this step, because vLLM downloads a missing model on its own when it starts. But then your four GPUs wait until all 780 GB are there, and later we need the same files for the second server, too. So I download it first, and the pod only reads it from the disk.

## Running it

The vLLM team has [a recipe](https://recipes.vllm.ai/zai-org/GLM-5.4) for exactly this server, and I took its flags as they are. No vLLM release knows GLM 5.4 yet, so they also made an image for it.

So two things have to come together in the pod:

- **The program:** the image `vllm/vllm-openai:glm54`. Kubernetes pulls it on its own when the pod starts.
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
          image: docker.io/vllm/vllm-openai:glm54
          command: [bash, -c, 'cp -rn /root/.cache/. /compiled/']
          volumeMounts:
            - {name: compiled, mountPath: /compiled}
      containers:
        - name: vllm
          image: docker.io/vllm/vllm-openai:glm54
          command: [vllm, serve, zai-org/GLM-5.4]
          args:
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

- `--tensor-parallel-size=4` cuts every layer into four parts, one for each GPU.
- `--attention-backend` and `--kernel-config` are for the sparse attention: for every token, the model only looks at the 2,048 earlier tokens that matter most.
- `--kv-cache-dtype=nvfp4_ds_mla` stores the conversations mostly in 4-bit numbers.

Put in the name of your server, create the namespace with `kubectl create namespace inference`, and start it:

```bash
kubectl apply -f glm.yaml
```

```text
deployment.apps/glm created
service/glm created
```

The very first start takes about 20 minutes, because vLLM compiles its kernels for this GPU and tests which of them are the fastest. On its own, it would give up after 10 minutes (`engine input registration timed out after 600s`), so the file gives it an hour. What it finds out stays in `/raid/compiled`, and the next start with the same flags only takes 5 minutes.

This is what the log says when the model is on the GPUs:

```text
… Model loading took 200.37 GiB memory and 79.945169 seconds
…
… GPU KV cache size: 1,469,768 tokens, Maximum concurrency …
```

There's room for 1,469,768 tokens of conversations. That's one conversation with a full million tokens, or 700 people with 2,000 tokens each.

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
# Journey Duration Calculation
…
… \boxed{30 \text{ hours } 35 \text{ minutes}}$$

**Quick check:** Leaving at 14:35, after 24 hours it would be 14:35 …
…
  "completion_tokens": 433,
  "completion_tokens_details": {
    "reasoning_tokens": 245
…
```

30 hours and 35 minutes, that's right, and it even checked itself. 245 of the 433 tokens are thoughts that you don't see in the answer. You can't switch them off, `reasoning_effort` only says how much it thinks.

## How fast is it?

Every user sends 2,048 tokens and gets 128 back, as in my DGX Spark posts. I ran this in a pod in the same cluster, so `glm:8000` is the service from our file:

```bash
uvx llama-benchy@0.4.0 --base-url http://glm:8000/v1 \
  --model zai-org/GLM-5.4 --enable-prefix-caching \
  --pp 2048 --tg 128 --depth 0 --concurrency 1 2 5 10
```

| Users at once | Reads (tokens/s) | Writes, all users (tokens/s) | Writes, each user (tokens/s) | First token |
|---:|---:|---:|---:|---:|
| 1 | 15,366 | 98 | 98 | 134 ms |
| 2 | 14,883 | 161 | 85 | 205 ms |
| 5 | 17,561 | 292 | 68 | 432 ms |
| 10 | 19,934 | 437 | 59 | 851 ms |
| 32 | 21,534 | 701 | 34 | 1,959 ms |
| 64 | 21,841 | 846 | 22 | 3,467 ms |

98 tokens per second for one user, from a model with 754 billion parameters. That's faster than you can read! With 256 users at once, the server wrote 1,784 tokens per second, but then you wait 12 seconds for your first one.

A long text costs you only once. A chat with 24,000 tokens starts to answer after 1.1 seconds, and the next question in it after 70 milliseconds.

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

If you don't say anything else, vLLM prepares its work for 1,024 requests at once. With the guesses, that left no memory for the conversations. I don't need 1,024, and `--max-num-seqs=256` fixes it:

![Where the 277 GiB of one GPU go. Without guessing: 200 for the model, 11 for prepared steps, 9 for the running step, 43 for conversations. With MTP and 1,024 users nothing is left for conversations. With MTP and 256 users 33 GiB are left, and with DFlash2 31](/img/blog/glm-5-4-on-gb300/memory.png)

### DFlash2: a small extra model

[DFlash2](https://huggingface.co/Inferact/GLM-5.4-DFlash2) does nothing but guess for GLM 5.4, five tokens at a time. Download it into the same folder:

```bash
HF_HOME=/raid/models hf download Inferact/GLM-5.4-DFlash2
```

Then these lines go into the `args` of `glm.yaml`, instead of the one for MTP:

```yaml
- --speculative-config
- >-
  {"method": "dflash", "model": "Inferact/GLM-5.4-DFlash2",
  "num_speculative_tokens": 5, "draft_tensor_parallel_size": 1,
  "attention_backend": "FLASH_ATTN", "kv_cache_dtype": "auto",
  "draft_sample_method": "probabilistic",
  "rejection_sample_method": "block"}
- --max-num-seqs=256
- --max-model-len=1000000
```

You see one flag more than before. Without `--max-model-len` vLLM didn't start, and it was really close:

```text
… (30.68 GiB KV cache is needed, … KV cache memory (30.12 GiB). …
```

DFlash2 needs some memory for itself, and then one conversation with the full 1,048,576 tokens didn't fit any more. So I rounded the limit down to a million.

### What does it bring?

I asked five real questions, one after the other. This is what one user gets, in tokens per second:

| Question | No guessing | MTP | DFlash2 |
|---|---:|---:|---:|
| Write a program in Go that reads a CSV file | 101 | 252 | 304 |
| Write an LRU cache in Python | 101 | 229 | 298 |
| Give me a bash one-liner | 101 | 227 | 276 |
| What is a Kubernetes operator? | 101 | 195 | 211 |
| What is tensor parallelism? | 101 | 185 | 202 |
| **All five** | **101** | **215** | **250** |

2.5 times as fast, without any new hardware!! Code is easier to guess than plain English.

You can also see it in every single step. Without guessing, a step takes 9.9 ms and brings one token. With DFlash2 it takes 14.8 ms, but on average it brings 3.7 tokens.

And with many people? Everybody asks real questions, one after the other, and these are the tokens per second for all of them together:

| People at once | No guessing | DFlash2 | |
|---:|---:|---:|---:|
| 1 | 101 | 259 | 2.6x |
| 4 | 301 | 599 | 2.0x |
| 16 | 726 | 1,413 | 1.9x |
| 64 | 2,543 | 4,372 | 1.7x |
| 128 | 3,592 | 6,686 | 1.9x |

Still almost twice as much. But it depends on what your users do. In llama-benchy, everybody sends 2,048 tokens in the same second, and there 256 users got 1,784 tokens per second without guessing and 1,874 with DFlash2. The GPUs are busy with reading then, and guessing doesn't help with that. So measure it with your own questions first.

It also saves power! With 64 people, the four GPUs take 3.3 kW without guessing and 3.9 kW with it. But they write so much more that a million tokens cost 0.26 kWh instead of 0.35.

## GLM 5.4 on 8 GPUs and 2 servers

Now we have two servers with 4 GPUs each. There are two ways to use them:

![Two ways to use 8 GPUs. Two copies: server 1 has a whole model, a quarter of every layer on each GPU, and server 2 has a second whole model. One model: every GPU has an eighth of every layer, server 1 has one half of the model, server 2 the other half, and NVLink connects them. On the disks both ways look the same: all 780 GB on each server](/img/blog/glm-5-4-on-gb300/ways.png)

- **Two copies:** you run `glm.yaml` once on each server. That's two complete models, and they don't know each other. The race at the top of this post was like that.
- **One model on 8 GPUs:** vLLM cuts every layer into eight parts instead of four. No server has a complete model on its GPUs any more, so the two only work together.

Let's do the second one! It needs a really fast connection between the servers. Mine sit in the same GB300 NVL72 rack, and there NVLink also goes from server to server. I measured about 820 GB/s between any two GPUs, in the same server or not. So one vLLM can use the GPUs of two servers as if they were in one box. (Two servers in different racks can't do that.)

### Step 1: Prepare both servers

Every server reads the model from its own disk, so both need the same 780 GB of files, and the small DFlash2 model, too. But that doesn't make it two models: when vLLM starts, every GPU only takes its own eighth of every layer out of these files.

You can run the two `hf download` commands again on the second server. I copied the folder from the first server over the rack's own network instead. That took 14 minutes, and the checksums say that both folders are exactly the same.

Now let's find two servers that can talk over NVLink. NVIDIA's GPU operator puts a label on every server, and those with the same value belong together:

```bash
kubectl get nodes -L nvidia.com/gpu.clique
```

```text
NAME          STATUS   ROLES    AGE   VERSION   GPU.CLIQUE
<server-1>   Ready    <none>   45h   v1.36.8   <clique>
<server-2>   Ready    <none>   45h   v1.36.8   <clique>
…
```

In Kubernetes, a pod only gets NVLink to another server if it asks for it. That's what NVIDIA's [DRA driver](https://github.com/kubernetes-sigs/dra-driver-nvidia-gpu) is for. If this prints a line, you have it:

```bash
kubectl get crd computedomains.resource.nvidia.com
```

```text
NAME                                 CREATED AT
computedomains.resource.nvidia.com   2026-12-22T10:03:59Z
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
          image: docker.io/vllm/vllm-openai:glm54
          command: [bash, -c, 'cp -rn /root/.cache/. /compiled/']
          volumeMounts:
            - {name: compiled, mountPath: /compiled}
      containers:
        - name: vllm
          image: docker.io/vllm/vllm-openai:glm54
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

![One model on two servers: every layer is cut into eight parts, one for each GPU, and all eight GPUs talk over the NVLink switches of the rack](/img/blog/glm-5-4-on-gb300/pair.png)

And this is new in the file:

- The `ComputeDomain` opens NVLink between the two pods, and both of them claim it.
- `--tensor-parallel-size=8` cuts every layer into eight parts.
- The `StatefulSet` starts `glm-8gpu-0` and `glm-8gpu-1`, and the number is also the `--node-rank`. The first pod answers the questions, the second one only works for it (`--headless`).
- `--numa-bind` is there because the second pod stopped without it. vLLM starts four processes in it at the same moment, and they got in each other's way. It's [a known bug](https://github.com/vllm-project/vllm/issues/67851) and it's fixed already, just not in this image.

### Step 3: Start it

If your first GLM is still running, stop it. It has the four GPUs of the first server, and we need them now:

```bash
kubectl -n inference delete deployment/glm service/glm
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
NAME         READY   STATUS    RESTARTS   AGE   …   NODE …
glm-8gpu-0   0/1     Running   0          22s   …   <server-1>   …
glm-8gpu-1   1/1     Running   0          22s   …   <server-2>   …
```

One pod on each server. Now wait until the model is loaded:

```bash
kubectl -n inference rollout status statefulset/glm-8gpu --timeout=1h
```

```text
Waiting for 1 pods to be ready...
partitioned roll out complete: 2 new pods have been updated...
```

It took 5 minutes and 50 seconds, because the compiled kernels and the results of the tests were on the disks from a start before. The very first one on 8 GPUs took 19 minutes.

### Step 4: Get the endpoint and ask it something

```bash
kubectl -n inference get svc glm-8gpu
```

```text
NAME       TYPE        …   PORT(S)    AGE
glm-8gpu   ClusterIP   …   8000/TCP   5m54s
```

That's your endpoint! Every pod in the cluster can use `http://glm-8gpu.inference:8000/v1`, and it speaks the OpenAI API. From your laptop, open a port to it first:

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
Because splitting one model across two servers forces their GPUs to …
{
  "prompt_tokens": 29,
…
    "reasoning_tokens": 439
…
```

The whole sentence:

> Because splitting one model across two servers forces their GPUs to constantly exchange intermediate data (activations and gradients), and NVLink's high bandwidth and low latency keep those exchanges fast enough that the GPUs spend their time computing instead of waiting on each other.

Almost right ;) Gradients only exist while a model is trained, so nobody sends them here.

If your team should use it, too, put a gateway with API keys in front of it. vLLM has an `--api-key`, but it [doesn't protect every path](https://docs.vllm.ai/en/latest/usage/security/).

### Is it faster?

I also ran the 8 GPUs without DFlash2, so now we can compare all four:

![Tokens per second for all people together. One person: 101 with 4 GPUs, 93 with 8, and with guessing 259 and 258. Sixteen people: 726 and 833, with guessing 1,413 and 2,049. One hundred and twenty-eight people: 3,592 and 5,285, with guessing 6,686 and 8,155](/img/blog/glm-5-4-on-gb300/eight.png)

| People at once | 4 GPUs | 8 GPUs | 4 GPUs, DFlash2 | 8 GPUs, DFlash2 |
|---:|---:|---:|---:|---:|
| 1 | 101 | 93 | 259 | 258 |
| 4 | 301 | 326 | 599 | 679 |
| 16 | 726 | 833 | 1,413 | 2,049 |
| 64 | 2,543 | 3,091 | 4,372 | 5,512 |
| 128 | 3,592 | 5,285 | 6,686 | 8,155 |

In every line, 4 GPUs with speculative decoding beat 8 GPUs without it! So turn on the flag before you ask for more hardware.

For one person, the second server brings nothing. The vLLM team [explains why](https://vllm.ai/blog/2026-12-23-glm54-day0): with few users, a step is mostly small pieces of work and the GPUs talking to each other after every layer. A second server doesn't make that shorter. (They measured 8.9 ms for a step with DFlash2 on two such servers, mine takes 14.6. If you know what I missed, please tell me!)

With many people you get 1.2 to 1.5 times as much, but for twice the GPUs. So if you only want more tokens, run one copy on each server. Two copies with 64 people each would be at 8,744 tokens per second (that's twice the 4,372 from the table, I didn't run it), and if one server dies, the other copy goes on.

So why would you put 8 GPUs together at all? For the room! Every GPU only holds an eighth of the model now, and that leaves space for 4.4 million tokens of conversations instead of 1.06 million. And one conversation can have the full 1,048,576 tokens again, also with DFlash2.

## What can you do with it?

GLM 5.4 takes a million tokens at once, so I gave it a whole book. I hid one sentence of my own in "War and Peace" and asked for it:

```text
the book: 563,303 words, 12,107 paragraphs, …

Q: Somebody put one sentence into this book that Tolstoy didn't write. …
A: The inserted sentence is:

**"Before he left, Prince Andrew put a blue kettle on the third tray …"**

It appears in Book Ten, Chapter X, …
770,999 tokens to read, … first token after 59.06 s, …
```

770,999 tokens in 59 seconds, and it found the sentence and even the right chapter! The next question about the book got its first token after 0.2 seconds.

Then I asked for an animated picture of the rack it runs on, as one HTML file. This came back 136 seconds later, and I didn't change anything in it:

![The web page that GLM 5.4 wrote: a GB300 NVL72 rack with 18 compute trays and 9 switch trays, small green dots that travel between them, and counters next to it](/img/blog/glm-5-4-on-gb300/rack-by-glm.png)

It also invented an "NVLink Diamond Fabric" that doesn't exist, so check what it writes ;)

## What I did not measure

- The quality of the answers. [Z.AI's model card](https://huggingface.co/zai-org/GLM-5.4) has their benchmarks.
- A real working day. My 128 people ask short questions, never take a break, and I looked at 20 seconds of it.

## Wrapping up

One GB300 server is enough for GLM 5.4, and it's fast enough to work with. If you try it, three settings matter: an hour for the first start, 256 requests at once instead of 1,024, and with DFlash2 a million tokens instead of 1,048,576. And do turn on speculative decoding, it brought me more than a second server!

If you run GLM 5.4 on something smaller, send me your numbers on X [@SaiyamPathak](https://x.com/SaiyamPathak), I'd love to compare!
