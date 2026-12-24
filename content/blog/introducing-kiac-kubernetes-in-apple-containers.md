---
title: "Introducing KIAC: Kubernetes in Apple Containers"
seoTitle: "KIAC: Local Kubernetes on Apple Silicon with One VM per Node"
seoDescription: "Build a real local Kubernetes cluster on Apple silicon using KIAC, explore one lightweight VM per node, and preview your cluster before boot."
datePublished: 2026-07-06T14:00:00.000Z
dateModified: 2026-12-24T06:00:00.000Z
slug: introducing-kiac-kubernetes-in-apple-containers
author: saiyam-pathak
cover: /img/blog/introducing-kiac-kubernetes-in-apple-containers/cover.png
tags: ["kubernetes", "macos", "apple-container", "cilium", "local-development"]
---

What if every node in your local Kubernetes cluster was actually a separate lightweight virtual machine?

That is the idea behind [KIAC](https://kiac.dev/) (Kubernetes in Apple Containers), an open source project I started to explore Kubernetes on Apple silicon. I can create clusters with kubeadm or K3s, try different networking options and practice node failures, all from my Mac.

I first wrote this post in July. I have updated the examples for [KIAC v0.15.0](https://github.com/saiyam1814/kiac/releases/tag/v0.15.0), and the project now has a new home at [kiac.dev](https://kiac.dev/). Let's see how the cluster works and create one ourselves.

## What exactly is an Apple container?

[Apple Container](https://github.com/apple/container) is an open-source tool for running Linux containers on an Apple silicon Mac. It uses Apple's [Containerization](https://github.com/apple/containerization) framework, which is built on top of the Virtualization framework in macOS.

The interesting thing is that each container runs inside its own lightweight Linux VM. The OCI image is unpacked into a filesystem, the VM boots its own Linux kernel, and a small init process called `vminitd` starts the container workload.

![Anatomy of an Apple container: OCI image, Linux kernel and virtual machine](/img/blog/introducing-kiac-kubernetes-in-apple-containers/apple-container-anatomy.png)

Now imagine running a Kubernetes node inside one of those VMs. Each node can have its own Linux kernel and container runtime. There is no need for a separate shared Docker Desktop VM for this setup.

![Shared-kernel container nodes compared with individual node VMs](/img/blog/introducing-kiac-kubernetes-in-apple-containers/isolation.png)

This is particularly interesting when learning how Kubernetes behaves during node-level problems. You can stop a worker VM and watch the control plane respond, or test a kernel-dependent feature without changing the kernel of all the other nodes. The VMs still share the physical resources of your Mac, so do not mistake this for an independent production failure domain.

## Where KIAC fits

KIAC builds Kubernetes clusters using these VMs. For ordinary clusters, it talks to Apple Container. It can bootstrap a kubeadm cluster using the `kindest/node` image, or a K3s cluster, configure pod networking, install common addons and manage the kubeconfig.

![Early architecture of a KIAC kubeadm cluster using Apple Container](/img/blog/introducing-kiac-kubernetes-in-apple-containers/architecture.png)

Apple Container now also has its own native cluster functionality. That is good to see, and is worth exploring in its own right. KIAC is a separate open-source project: I am focusing on the Kubernetes lab experience, different cluster configurations, lifecycle operations, and experiments that connect Kubernetes to the Mac's GPU. KIAC does not replace Apple's container runtime.

## Let's create a Kubernetes cluster

You need an Apple silicon Mac, [Apple Container](https://github.com/apple/container/releases) and `kubectl`. For the multi-node example below, use macOS 26 or later and check the current [KIAC installation guide](https://kiac.dev/) for the runtime requirements.

```bash
brew install --cask saiyam1814/tap/kiac
kiac doctor
kiac version
```

If the Apple Container service is not running, `kiac doctor --fix` can help start it.

This is a disposable lab. Run `kiac get clusters` first and choose a fresh name. If `metal-film` already exists, use a different name and substitute it consistently in all commands, including the `kiac-<name>` context and node VM names. The recorded output below keeps the original name from my demo. By default, KIAC adds the context to your usual kubeconfig and makes it current. To avoid changing that file, open a dedicated terminal and use one private, absolute kubeconfig file throughout the lab:

```bash
export LAB_DIR="$(mktemp -d)"
export KUBECONFIG="$LAB_DIR/kubeconfig"
```

One thing I added in v0.15.0 is a dry run. Before you pull an image or start a VM you can see the exact configuration KIAC plans to use.

```bash
kiac create cluster --name metal-film --distro k3s \
  --k8s-version 1.37 --workers 1 --cpus 2 \
  --memory 2G --cp-memory 3G --dry-run
```

Here is an excerpt from the actual output on my M1 Max:

```text
kiac v0.15.0 · Kubernetes in Apple Containers
Cluster plan (no resources created)
  Name: metal-film
  Distro: k3s
  Backend: apple/container
  Kubernetes: v1.37.0-k3s1
  Nodes: 1 control plane, 1 workers, 0 GPU workers
  IP family: ipv4
  CNI: kindnet
  Kernel: runtime default
Host compatibility and artifact availability have not been checked.
```

Notice that no resources have been created. The full plan also shows the image and its pinned digest. A dry run is a preview of the configuration, not a check that the host can actually boot it.

Now run the same command without `--dry-run`.

```bash
kiac create cluster --name metal-film --distro k3s \
  --k8s-version 1.37 --workers 1 --cpus 2 \
  --memory 2G --cp-memory 3G
```

If creation fails, stop here and investigate the error. Do not proceed with an existing cluster. After successful creation, check the nodes:

```bash
kubectl --context kiac-metal-film get nodes
```

```text
NAME                            STATUS   ROLES           AGE   VERSION
kiac-metal-film-control-plane   Ready    control-plane   50s   v1.37.0+k3s1
kiac-metal-film-worker-1        Ready    <none>          40s   v1.37.0+k3s1
```

This cluster took about one minute on my Mac. That is a single run, not a benchmark. Each node is a separate VM running K3s. The tested cluster uses Kubernetes 1.37; check the release documentation for supported versions.

Let's run a normal application and see that the Kubernetes workflow is the same as anywhere else.

```bash
kubectl --context kiac-metal-film create deployment hello --image=nginx:alpine
kubectl --context kiac-metal-film rollout status deployment/hello --timeout=120s
kubectl --context kiac-metal-film get pods -o wide
```

Excerpt from my lab:

```text
deployment.apps/hello created
deployment "hello" successfully rolled out
NAME                     READY   STATUS    RESTARTS   AGE   IP          NODE
hello-786dc64799-rq75v    1/1     Running   0          10s   10.42.0.2   kiac-metal-film-control-plane
```

You can also use kubeadm instead of K3s. For example, to plan a kubeadm cluster with two workers:

```bash
kiac create cluster --name dev --workers 2 --dry-run
```

KIAC gives you options for different Kubernetes versions, CNI choices, a full Linux kernel for Cilium, LoadBalancer Services, local storage, metrics and an optional observability and Gateway API stack. See the [documentation](https://kiac.dev/) for the exact options. Start with a small cluster and add only what you need.

The following screenshot is from an earlier KIAC release with the optional observability stack enabled.

![Grafana Cluster Overview on a KIAC cluster](/img/blog/introducing-kiac-kubernetes-in-apple-containers/shot-grafana-overview.png)

## A few other things to try

Once your cluster is running, you can explore the rest of the CLI:

- Stop and start a worker to see how the control plane responds.
- Load an image you built locally into your Kubernetes nodes.
- Create a `LoadBalancer` Service and reach it from your Mac.
- Try Cilium with the published full kernel or use the optional observability stack.
- Explore the dashboard and embedded console with `kiac ui`.

![Dashboard from an earlier KIAC release](/img/blog/introducing-kiac-kubernetes-in-apple-containers/shot-kiac-ui.png)

When finished, delete only the new disposable cluster you successfully created for this lab, using the same kubeconfig. Never delete a pre-existing cluster:

```bash
kiac delete cluster --name metal-film
```

## What's next?

For me, KIAC started with a simple idea: make it easy to create and experiment with a Kubernetes cluster on the hardware I already own. It has grown to include GPU experiments using Vulkan and a native Metal service. If you want to explore those, the [GPU documentation](https://kiac.dev/docs/gpu.html) and [native Metal guide](https://kiac.dev/docs/gpu-native.html) are a good starting point. If you want to see a Pod actually request work on the Apple GPU, I have a [separate hands-on native Metal walkthrough](/blog/kiac-real-apple-gpu-kubernetes-dra).

KIAC builds on some fantastic open-source projects. Thanks to the Apple Container and Containerization teams, [Akihiro Suda's kina](https://github.com/AkihiroSuda/kina), [kind](https://github.com/kubernetes-sigs/kind), [K3s](https://github.com/k3s-io/k3s), [libkrun](https://github.com/libkrun/libkrun), [krunkit](https://github.com/libkrun/krunkit), [vmnet-helper](https://github.com/nirs/vmnet-helper), Mesa and [llama.cpp](https://github.com/ggml-org/llama.cpp).

If you have an Apple silicon Mac, give it a try and let me know what you would like to run on it. Do share your setup, and feel free to raise an issue or contribute to the project.

- Website and documentation: [kiac.dev](https://kiac.dev/)
- GitHub: [saiyam1814/kiac](https://github.com/saiyam1814/kiac)
- Release: [KIAC v0.15.0](https://github.com/saiyam1814/kiac/releases/tag/v0.15.0)
