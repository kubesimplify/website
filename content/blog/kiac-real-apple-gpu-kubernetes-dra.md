---
title: "Can Kubernetes Use Your Mac's GPU? Running Native Metal Inference with KIAC"
seoTitle: "Apple GPU and Kubernetes: Native Metal Inference with KIAC and DRA"
seoDescription: "Learn how KIAC connects Kubernetes workloads to Apple's GPU using Vulkan or a native Metal service. Follow a real M1 Max lab with Dynamic Resource Allocation."
datePublished: 2026-12-24T06:00:00.000Z
slug: kiac-real-apple-gpu-kubernetes-dra
author: saiyam-pathak
cover: /img/blog/kiac-real-apple-gpu-kubernetes-dra/cover.png
tags: ["kubernetes", "macos", "gpu", "dra", "apple-silicon", "local-ai", "inference"]
---

If you have an Apple silicon Mac, you probably already know that you can run a model locally using tools like Ollama or llama.cpp. But here is something I wanted to try: can a Kubernetes Pod use that same GPU?

Back in July I [introduced KIAC](/blog/introducing-kiac-kubernetes-in-apple-containers). It creates local Kubernetes clusters where every node is its own lightweight VM. Since then I have been working on the GPU side of things. With [KIAC v0.15.0](https://github.com/saiyam1814/kiac/releases/tag/v0.15.0), there are two different ways to use the Apple GPU. One runs Vulkan workloads in Linux; the other lets a Pod request inference from a native service on the Mac.

I wanted to see a Pod actually use Metal, not just see a GPU resource appear in `kubectl`. In this post we will go through the architecture, create a cluster, use Dynamic Resource Allocation (DRA), and run a real GPU compute and inference workload on my M1 Max. I will also explain what this does **not** do.

I recorded the full walkthrough on my Mac. You can watch the video here and follow the commands below.

<iframe src="https://www.youtube-nocookie.com/embed/Q-pHGD4HL5E" title="Can Kubernetes Use the Apple GPU? Native Metal Inference on a Mac with KIAC" width="560" height="315" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>

[Watch on YouTube](https://youtu.be/Q-pHGD4HL5E) if the embedded player does not load.

## Two ways to use the Apple GPU

This is where I have been spending a lot of time recently. On a Mac, you have an Apple GPU and unified memory. However, a Kubernetes Pod runs in Linux, and Metal is a macOS API. Putting a Pod on a Mac does not automatically make Metal available inside Linux.

There are two different paths in KIAC now:

| | Vulkan GPU workers (beta) | Native Metal service (alpha) |
| --- | --- | --- |
| Where the GPU work starts | Linux VM | macOS host |
| API available to the application | Vulkan via Venus | A native service reached over the network |
| Kubernetes allocation | Device plugin or Dynamic Resource Allocation (DRA) | DRA |
| Use case | Trying GPU applications that support Vulkan in Linux | Requests to native Metal compute or llama.cpp inference on the Mac |

The Vulkan route uses [krunkit](https://github.com/libkrun/krunkit) and virtio-gpu with [Mesa Venus](https://docs.mesa3d.org/drivers/venus.html). It uses a different VM backend for the cluster and exposes a schedulable `kiac.dev/gpu` resource on designated GPU workers. It is not CUDA and does not expose `nvidia.com/gpu`. Read the [Vulkan lab](https://kiac.dev/docs/gpu.html) if you want to try that path.

It was great to see [Outsider’s hands-on tutorial](https://blog.outsider.ne.kr/1818) using KIAC v0.11.0 to run TinyLlama in K3s via Vulkan/Venus on an M5 Max. The [lab files](https://github.com/outsideris/kiac-lab-tinyllama) are available too. This is an example of the Vulkan path, from an earlier release.

For the second route, I wanted to keep the ordinary Apple Container cluster we just built, and let a Linux Pod request access to a service on macOS that can actually execute native Metal work. This is the route I tested below.


![The Linux Vulkan worker path through Venus and the Mac GPU](/img/blog/kiac-real-apple-gpu-kubernetes-dra/gpu-paths.jpg)

## How does Kubernetes know which device to allocate?

Typically a device plugin registers a device with the kubelet. A Pod requests an extended resource (for example `kiac.dev/gpu`), and the kubelet prepares the device for the container. With [Dynamic Resource Allocation](https://kubernetes.io/docs/concepts/scheduling-eviction/dynamic-resource-allocation/), the driver publishes inventory using `ResourceSlice` objects, a `DeviceClass` describes matching devices, and a `ResourceClaim` requests one. The scheduler decides which device can satisfy the claim and where the Pod can run. The driver then prepares access on that node.

For the native Metal path, that last step is different. There is no Metal device inside the Linux VM. The DRA driver prepares a short-lived credential for an HTTPS service running on macOS. The Pod sends a request to the service, which runs Metal work on the actual Apple GPU. This lets us learn the Kubernetes allocation flow without pretending the Linux guest has Metal passthrough.

![Kubernetes allocates access to a host service through DRA](/img/blog/kiac-real-apple-gpu-kubernetes-dra/native-architecture.jpg)

## Let's build the lab

I used KIAC v0.15.0, Apple Container 1.7.1, macOS 27.0.1 and an M1 Max. You will need Apple Container, `kubectl`, the Swift compiler from Apple's developer tools, a Metal-enabled `llama-server`, and a local compatible GGUF model (I used TinyLlama). The native path needs Kubernetes 1.36 or newer. Use the current [native Metal installation guide](https://kiac.dev/docs/gpu-native.html) for prerequisites and supported limits.

Install KIAC and check your environment:

```bash
brew install --cask saiyam1814/tap/kiac
kiac doctor
kiac version
xcrun swiftc --version
command -v llama-server
```

We'll use a small K3s cluster with one worker and keep our usual kubeconfig separate. Use this same shell environment throughout the lab (including cleanup). Run `kiac get clusters` first and choose a fresh disposable cluster name. If `metal-film` is already in use, pick a different name and substitute it throughout, including the `kiac-<name>` context and node VM names. The recorded output below keeps the original name from my demo.

```bash
export LAB_DIR="$(mktemp -d)"
export KUBECONFIG="$LAB_DIR/kubeconfig"
export NATIVE_STATE="$LAB_DIR/native-state"
kiac create cluster --name metal-film --distro k3s \
  --k8s-version 1.37 --workers 1 --cpus 2 \
  --memory 2G --cp-memory 3G --dry-run
```

A dry run shows the selected backend and image before anything is created. Now remove `--dry-run`:

```bash
kiac create cluster --name metal-film --distro k3s \
  --k8s-version 1.37 --workers 1 --cpus 2 \
  --memory 2G --cp-memory 3G
```

If creation fails, stop and investigate the error. Do not proceed with a pre-existing cluster. Once the new cluster is created successfully, check the nodes:

```bash
kubectl --context kiac-metal-film get nodes
```

Here is the actual output from my demo:

```text
NAME                            STATUS   ROLES           AGE   VERSION
kiac-metal-film-control-plane   Ready    control-plane   50s   v1.37.0+k3s1
kiac-metal-film-worker-1        Ready    <none>          40s   v1.37.0+k3s1
```

This is an ordinary Apple Container-backed cluster. I did not create a Vulkan GPU worker because I want to use the native Metal service on the Mac.

## Start the native service

Find the default gateway inside the worker and confirm that address belongs to the Mac's private VM network using `ifconfig`. Do not expose this service on a public network.

```bash
container exec kiac-metal-film-worker-1 ip -4 route show default
ifconfig
```

In the first terminal, run `echo "$NATIVE_STATE"` and copy the printed path. Open a second terminal and set `NATIVE_STATE` to that same absolute path. Set the Mac VM gateway IP you verified and the absolute path to your local GGUF. The example address below must be replaced if your network uses a different one.

```bash
export NATIVE_STATE=/absolute/path/printed/in/first/terminal
export MAC_VM_GATEWAY=192.168.64.1
export MODEL_GGUF=/absolute/path/to/your/model.gguf
kiac gpu native --state-dir "$NATIVE_STATE" serve \
  --listen "${MAC_VM_GATEWAY}:5181" \
  --model "$MODEL_GGUF" --server-binary llama-server
```

Leave that terminal running. The service owns the model server process, and it checks that all model layers are offloaded to Metal before accepting inference requests. Back in the first terminal, test the service:

```bash
kiac gpu native --state-dir "$NATIVE_STATE" status
kiac gpu native --state-dir "$NATIVE_STATE" self-test --count 65536
```

Here are selected fields from my host-side result:

```json
{"backend":"native-metal","operation":"vector-add","count":65536,"verifiedElements":65536,"maximumError":0}
```

So the GPU test passed on the host. Let's give Kubernetes a way to allocate access to it.

```bash
kiac gpu native --state-dir "$NATIVE_STATE" install \
  --name metal-film --node worker-1
kubectl --context kiac-metal-film get deviceclass metal.kiac.dev
kubectl --context kiac-metal-film get resourceslices
```

KIAC installs the native DRA driver on the chosen worker. In my demo it published the resource slice for `kiac-metal-film-worker-1`. I like this part because you can inspect the same Kubernetes objects you would use with another DRA driver.

## Request the GPU from a Pod

Download and inspect the manifest from the exact release:

```bash
curl -fsSL https://raw.githubusercontent.com/saiyam1814/kiac/v0.15.0/examples/gpu-native-inference.yaml \
  -o "$LAB_DIR/gpu-native-inference.yaml"
cat "$LAB_DIR/gpu-native-inference.yaml"
```

There are two objects in the file. The first requests a device:

```yaml
apiVersion: resource.k8s.io/v1
kind: ResourceClaim
metadata:
  name: kiac-native-metal
spec:
  devices:
    requests:
      - name: metal
        exactly:
          deviceClassName: metal.kiac.dev
```

The second object is a normal Linux Pod. Its `spec.resourceClaims` references that claim and its container's `resources.claims` references the Pod-local name `metal`. The Python client runs non-root and uses the scoped HTTPS credentials the driver prepares. It requests a vector-add operation and then a short inference completion. The model is already running on the Mac.

```bash
kubectl --context kiac-metal-film apply -f "$LAB_DIR/gpu-native-inference.yaml"
kubectl --context kiac-metal-film wait --for=jsonpath='{.status.phase}'=Succeeded \
  pod/kiac-native-inference --timeout=5m
kubectl --context kiac-metal-film get pod kiac-native-inference -o wide
kubectl --context kiac-metal-film logs kiac-native-inference
```

My Pod completed on `kiac-metal-film-worker-1`. Here are the two actual log records from the workload:

```json
{"test":"native-metal","device":"Apple M1 Max","verifiedElements":65536,"maximumError":0,"gpuMilliseconds":0.017750076949596405}
{"test":"native-inference","model":"kiac-native","completionTokens":16,"text":"One benefit of local Kubernetes is that it provides a unique and authentic taste"}
```

I also confirmed in the llama.cpp server log that all 23 TinyLlama layers were offloaded to Metal. This was a small functional test on my M1 Max running macOS 27.0.1, Apple Container 1.7.1 and KIAC 0.15.0. The inference response is not a quality benchmark, and a vector operation is not a model performance benchmark either.

Yes, we ran a real GPU operation from a Kubernetes Pod on the Mac! The part I really like is that the workload is still a normal Linux Pod. Kubernetes allocated access through a claim, and the GPU work happened on my Mac. The Metal service is outside the Pod's Linux resource and isolation boundary. This is alpha functionality, not a production GPU isolation mechanism or a replacement for a GPU node with CUDA.


![Actual Pod logs from the M1 Max test](/img/blog/kiac-real-apple-gpu-kubernetes-dra/real-output.jpg)

In my test, the claim showed `pending` after the one-shot Pod completed. That is not proof of a live allocation; the result we care about here is the completed workload and its logs.

We have now verified three things: Kubernetes scheduled the Pod on the selected worker, the Mac checked all 65,536 GPU results with zero error, and the inference service returned a completion using Metal. The model itself is not running inside the Pod.

## When should I use which path?

If you want to run Linux applications that already support Vulkan, try KIAC's [Vulkan GPU workers](https://kiac.dev/docs/gpu.html). They use krunkit for the entire cluster's VM topology and expose schedulable GPU inventory on designated workers. If you want a Linux Pod to request work from a native Metal inference service on your Mac, try the alpha native path. If all you want is the simplest local model server, just run it natively; you do not need Kubernetes for that.

Remember that the underlying Apple GPU is shared with the rest of the Mac. Neither path provides dedicated GPU memory or CUDA compatibility; the native path allocates service access and the Vulkan path accounts for a VM memory window. The experiment is useful for learning allocation and model serving, rather than benchmarking production GPU infrastructure.

## Clean up

In the first terminal, while the host service is still running, delete the Pod and its ResourceClaim:

```bash
kubectl --context kiac-metal-film delete -f "$LAB_DIR/gpu-native-inference.yaml"
```

If this fails, stop and resolve the error before continuing. A retained claim can keep the exclusive allocation reserved. Once both objects are removed, uninstall the native DRA integration:

```bash
kiac gpu native --state-dir "$NATIVE_STATE" uninstall --name metal-film
```

If uninstall fails, do not delete the cluster or stop the host service. Keep the service running (or restore it) and retry uninstall, so KIAC can finish revoking the lease and removing credentials. See the [v0.15.0 cleanup instructions](https://github.com/saiyam1814/kiac/blob/v0.15.0/docs/docs/gpu-native.html#L163-L173).

Only after uninstall succeeds, stop the native service with Ctrl-C in its own terminal. Delete only the new disposable cluster you created for this lab, using the same kubeconfig. Never delete a pre-existing cluster:

```bash
kiac delete cluster --name metal-film
```

Keep the temporary state directory until cleanup is complete. In my test I removed the disposable cluster and service after the demo.

## What's next?

I would love to see more people try out DRA on machines they already have and experiment with different Apple silicon chips. There are some amazing open-source projects behind this work: [Apple Container](https://github.com/apple/container), [kind](https://github.com/kubernetes-sigs/kind), [K3s](https://github.com/k3s-io/k3s), [kina](https://github.com/AkihiroSuda/kina), [krunkit](https://github.com/libkrun/krunkit), [libkrun](https://github.com/libkrun/libkrun), [Mesa Venus](https://docs.mesa3d.org/drivers/venus.html), [MoltenVK](https://github.com/KhronosGroup/MoltenVK) and [llama.cpp](https://github.com/ggml-org/llama.cpp) to name a few.

Do try it out and let me know what you think. If you run into an issue or have an idea for a new lab, contributions are welcome.

- Website: [kiac.dev](https://kiac.dev/)
- GitHub: [saiyam1814/kiac](https://github.com/saiyam1814/kiac)
- [Native Metal documentation](https://kiac.dev/docs/gpu-native.html)
- [Vulkan GPU workers](https://kiac.dev/docs/gpu.html)
