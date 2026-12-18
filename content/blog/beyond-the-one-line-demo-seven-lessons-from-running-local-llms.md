---
title: "Beyond the one-line demo: seven lessons from running local LLMs"
seoTitle: "Running local LLMs: seven lessons on Ollama, llama.cpp, vLLM and Docker"
seoDescription: "One 4-bit file gave 94, 102 and 99 tokens per second in Ollama, llama.cpp and Docker Model Runner. Seven lessons and a live race from Open Source Summit Japan."
datePublished: 2026-12-18T00:00:00.000Z
slug: beyond-the-one-line-demo-seven-lessons-from-running-local-llms
author: saiyam-pathak
authors: ["saiyam-pathak", "saloni-narang"]
tags: ["local-ai", "llm", "ollama", "vllm", "docker"]
cover: /img/blog/beyond-the-one-line-demo-seven-lessons-from-running-local-llms/cover.png
draft: false
# Schema.org entities for the BlogPosting JSON-LD. `about` replaces the generic
# Things that the "ollama" and "vllm" tags would otherwise produce; `mentions`
# names the other projects the post discusses.
about:
  - type: SoftwareApplication
    name: Ollama
    url: https://ollama.com
    sameAs:
      - https://ollama.com
      - https://github.com/ollama/ollama
    applicationCategory: DeveloperApplication
  - type: SoftwareApplication
    name: vLLM
    url: https://docs.vllm.ai
    sameAs:
      - https://docs.vllm.ai
      - https://github.com/vllm-project/vllm
    applicationCategory: DeveloperApplication
mentions:
  - type: SoftwareApplication
    name: llama.cpp
    url: https://github.com/ggml-org/llama.cpp
    sameAs:
      - https://github.com/ggml-org/llama.cpp
  - type: SoftwareApplication
    name: Docker Model Runner
    url: https://docs.docker.com/ai/model-runner/
  - type: SoftwareApplication
    name: Docker Sandboxes
    url: https://docs.docker.com/ai/sandboxes/
  - type: SoftwareApplication
    name: SGLang
    url: https://github.com/sgl-project/sglang
    sameAs:
      - https://github.com/sgl-project/sglang
  - type: SoftwareApplication
    name: vCluster
    url: https://www.vcluster.com
    sameAs:
      - https://www.vcluster.com
      - https://github.com/loft-sh/vcluster
  - type: SoftwareApplication
    name: HAMi
    url: https://github.com/Project-HAMi/HAMi
    sameAs:
      - https://github.com/Project-HAMi/HAMi
  - type: SoftwareApplication
    name: Agent Sandbox
    url: https://github.com/kubernetes-sigs/agent-sandbox
    sameAs:
      - https://github.com/kubernetes-sigs/agent-sandbox
  - type: SoftwareApplication
    name: Agent Substrate
    url: https://github.com/agent-substrate/substrate
    sameAs:
      - https://github.com/agent-substrate/substrate
# Rendered as an FAQ section after the post and emitted as FAQPage JSON-LD.
# Answers are plain text (no markdown) because the template prints them verbatim.
faq:
  - q: "Which local LLM runtime is the fastest: Ollama, llama.cpp or Docker Model Runner?"
    a: "With the same 4-bit file they were almost the same once warm: 94, 102 and 99 tokens per second on a DGX Spark, because all three run llama.cpp code inside. The first request is where they differ."
  - q: "When should you use vLLM instead of Ollama or llama.cpp?"
    a: "When many requests come at the same time. On an NVIDIA L4, llama.cpp with a 4-bit file was 2.8 times faster for one user, and with 64 users vLLM was ahead with 1,977 tokens per second in total against 1,208."
  - q: "Is a 4-bit (Q4_K_M) model good enough?"
    a: "For everyday chat we treat the 4-bit file as the floor. In the llama.cpp project's numbers for Llama 3 8B the answers stay close to the original from 8 bits down to 4 bits, and the 2-bit file is 26 times further away than the 4-bit one."
  - q: "Why does a local LLM run out of memory when the model fits?"
    a: "Because the KV cache, the model's memory of the conversation, grows with the context and with every user. For Llama 3.1 70B, one user with a 32K context needs 10 GiB of it and ten users need 100 GiB, on top of the weights."
  - q: "Does running a model locally make it private?"
    a: "Not by itself. Researchers at SentinelLABS and Censys found 175,108 different Ollama servers on the public internet, although Ollama listens only on localhost by default."
  - q: "How do you run an AI agent safely on your own machine?"
    a: "Put it in a sandbox. Docker Sandboxes gives every agent its own microVM with its own Linux kernel and its own Docker Engine, and in our run with the network policy set to deny-all, a site that no rule allowed came back as a 403."
  - q: "Can you try the demo without a GPU?"
    a: "Yes. With Node 20 or newer, running node race.mjs in the lab folder replays our saved runs in the browser at http://localhost:7700."
sponsor:
  name: Utho
  url: "https://utho.com/?utm_source=Kubesimplify&utm_medium=docs&utm_campaign=Saiyam"
  # logoLight = navy mark (shown on light theme); logoDark = white mark (shown on dark theme)
  logoLight: /img/sponsors/utho-logo-light.png
  logoDark: /img/sponsors/utho-logo-dark.png
  blurb: "The live race in this post ran on a two-L4 GPU server from Utho Cloud. If you need GPU infrastructure to run workloads like these, take a look."
---

**TL;DR:** We ran one 4-bit model file in Ollama, llama.cpp and Docker Model Runner and got 94, 102 and 99 tokens per second, because all three run llama.cpp code inside. Then we raced llama.cpp against vLLM live on an NVIDIA L4: with one user llama.cpp was 2.8 times faster, and with 64 users vLLM was ahead with 1,977 tokens per second in total against 1,208. So there is no fastest stack, and the right one depends on who your users are.

Well, well, well, Open Source Summit Japan 2026 has come to an end, and we (Saiyam Pathak and Saloni Narang) gave [our talk](https://sched.co/2YNUC) in the last hour of the summit! Every local AI demo looks the same, you run one command, the text starts coming and everybody claps. But what happens when other people also start using that model?

In this blog, we'll walk you through the seven questions from the talk and the lab that you can run yourself. Every speed number here is one we measured ourselves, and when a number comes from someone else, we say whose it is.

## 1. Why run locally?

We see five honest reasons for running a model yourself: **privacy, cost, latency, control and working offline**. Pick one of them as your main reason before you pick a model, because that reason decides your stack.

And local does not mean private by itself. Researchers at SentinelLABS and Censys [found 175,108 different Ollama servers](https://www.sentinelone.com/labs/silent-brothers-ollama-hosts-form-anonymous-ai-network-beyond-platform-guardrails/) on the public internet, although Ollama listens only on localhost by default, so somebody opened each one of them.

## 2. Which model fits?

Most of us copy and paste a model name, so let's read one first. In `Qwen4-35B-A3B:Q4_K_M`, **35B** is the number of parameters, and **A3B** means that only about 3 billion of them are active for each token. That is why it is fast, but all of them still have to sit in memory (do read the model card for the real size). To pick a model, take three to five real tasks from your own work and keep the smallest model that passes.

## 3. What precision can you afford?

The last part of that name, `Q4_K_M`, tells you which compressed copy you downloaded, and a smaller copy costs you some quality.

![Chart: Llama 3 8B saved as six files from 8-bit to 2-bit. The drift from the 16-bit original stays small down to 4-bit, 0.03, and jumps to 0.81 at 2-bit](/img/blog/beyond-the-one-line-demo-seven-lessons-from-running-local-llms/quality-slope-then-cliff.png)

*Llama 3 8B saved as six files. The numbers are from the [llama.cpp project](https://github.com/ggml-org/llama.cpp/blob/master/tools/perplexity/README.md), we did not measure them.*

From 8 bits down to 4 bits the answers stay close to the original, and below that they move away fast (the 2-bit file is 26 times further away than the 4-bit one). So we treat the 4-bit file as the floor for everyday chat, and from what we have seen, code, JSON and tool calls are the first things to break below it.

## 4. Which runtime matches your users?

We hear "just run it with Ollama" a lot, but that one word hides a wrapper, an engine and a file. So we took one 4-bit file and ran it in three runtimes on Saiyam's DGX Spark (the full test is in [Day 5 of the Local LLM series](/blog/day-5-local-llm-inference-engines-wrappers-and-what-to-pick)):

- **Ollama**: 94 tokens per second
- **llama.cpp**: 102 tokens per second
- **Docker Model Runner**: 99 tokens per second

Yes you heard it right! Once warm (after the first request) they are within about 8 percent of each other, because all three run llama.cpp code inside.

The serving engines like vLLM and SGLang are built for many requests at the same time. One user gets less from them (they carry the full 16-bit weights, a file that is three times bigger), but they hardly slow down when more users join. In Tokyo we called it taxi or Shinkansen.

![Slide: Taxi or Shinkansen. Ollama, llama.cpp and Docker Model Runner give 100 tokens per second alone and 23 each with 64 riders. vLLM and SGLang give 31 alone and still 31 each with 64 riders](/img/blog/beyond-the-one-line-demo-seven-lessons-from-running-local-llms/taxi-or-shinkansen.png)

*Measured on one DGX Spark on 30 November.*

### And when your user is an agent

Saloni took this part of the talk. A chat model only gives you text back, but an agent runs commands and changes files on your laptop, with your user. So we showed [Docker Sandboxes](https://docs.docker.com/ai/sandboxes/), where every agent gets its own microVM (a small virtual machine) with its own Linux kernel and its own Docker Engine (it is free to use), and we ran the same four commands on the laptop and inside a sandbox.

![Slide: the same four commands on the laptop and in the sandbox. SSH keys 18 files against none, containers 10 against 0, a Darwin kernel against a Linux kernel, HTTP 200 against 403](/img/blog/beyond-the-one-line-demo-seven-lessons-from-running-local-llms/same-commands-two-places.png)

*Run on our laptop on 2 December, with sbx 0.55.0 and the network policy set to deny-all.*

The laptop had 18 files in the SSH folder and ten containers, and the sandbox had neither. Do commit your work first though, because the agent still works in your real project folder. On a cluster, the two open source projects we looked at for the same job are [Agent Sandbox](https://github.com/kubernetes-sigs/agent-sandbox) and [Agent Substrate](https://github.com/agent-substrate/substrate).

## 5. How do you budget memory?

If the model fits today, why does it crash next week? The weights never change, but the **KV cache** (the model's memory of the conversation) grows with the context and with every user. For Llama 3.1 70B, one user with a 32K context (about 32,000 tokens) needs 10 GiB of it, and ten users at 32K each need 100 GiB. Now your 128 GB machine is too small by 32 GB, and nobody changed the model.

![Slide: memory as a bento box. Weights 42.5 GB, runtime and OS 10 GB, and a KV cache of 100 GiB for ten users at 32K context, which is 32 GB more than a 128 GB machine holds](/img/blog/beyond-the-one-line-demo-seven-lessons-from-running-local-llms/memory-bento-box.png)

*Calculated with the formula on the slide.*

## 6. What should you measure?

People always ask how fast a model is, and our answer is, which clock do you mean? There are at least four: startup, the first token, the time between tokens, and the total tokens per second for all users. So we raced it live on stage, on an NVIDIA L4 machine. Huge thanks to Utho for giving us this machine!

![Scoreboard of the run on stage: Ollama 105.4 and llama.cpp 105.9 tokens per second warm, and a bar chart of llama.cpp against vLLM with 1, 4, 16 and 64 requests at the same time](/img/blog/beyond-the-one-line-demo-seven-lessons-from-running-local-llms/scoreboard-stage-run-9-dec.png)

*The scoreboard replaying the run from the stage, 9 December, 17:06 JST.*

- **Warm speed**: Ollama 105.4 and llama.cpp 105.9 tokens per second (both of them started the same `llama-server` process).
- **Cold start**: 2.52 seconds to the first token for Ollama, against 1.74 for llama.cpp.
- **1 user**: llama.cpp with the 4-bit file was 2.8 times faster than vLLM with the full file.
- **64 users**: vLLM was ahead, with 1,977 tokens per second in total against 1,208.

## 7. When is one machine not enough?

We think much later than most people expect. In the run above, vLLM gave one request 38 tokens per second, and with 64 requests at the same time it gave 1,977 in total, which is 31 for each user. So batch first and buy hardware later.

After that, the problem that comes first in real life is people, when several teams want the same GPU. Saiyam built exactly this with vCluster (and yes, this is a plug, Saiyam works at vCluster Labs): every team gets its own **tenant cluster** (its own API server, CRDs and RBAC), and every pod gets a portion of the GPU with [HAMi](https://github.com/Project-HAMi/HAMi), a CNCF project. To be honest, a portion is a limit and not a hard boundary, so this setup is for teams that trust each other, and a customer gets private nodes and whole GPUs. Do check out [the full setup](https://www.vcluster.com/blog/running-a-mini-ai-factory-on-two-bare-metal-gpu-servers) on the vCluster blog.

![Slide: three teams on one GPU. Each team has its own tenant cluster, and its vLLM pod asks for a portion of GPU memory: 7,000, 7,000 and 5,000 MiB](/img/blog/beyond-the-one-line-demo-seven-lessons-from-running-local-llms/ai-factory-three-teams-one-gpu.png)

*Three teams on one GPU, from the talk.*

## Try the lab yourself

The demo is in [our repository](https://github.com/saiyam1814/talks/tree/main/ossjapan2026), and you need not have a GPU to see our runs, only Node 20 or newer:

```bash
git clone https://github.com/saiyam1814/talks
cd talks/ossjapan2026/lab
node race.mjs       # then open http://localhost:7700
```

The buttons at the top replay our saved runs, and the README shows how to race it on your own machine.

## Conclusion

Let's put it all together. There is no fastest stack, so start with who the user is.

![Decision tree by user. Just me: Ollama, LM Studio or llama.cpp. My app: Docker Model Runner. A team: vLLM or SGLang. An agent: any of these plus Docker Sandboxes](/img/blog/beyond-the-one-line-demo-seven-lessons-from-running-local-llms/decision-tree.png)

*The decision tree from the talk.*

And if the model does not fit on your machine, the order becomes -> a shorter context, a smaller file, a smaller model, and only then more machines.

The recording of the talk is not out yet, we will add it here once it is. For the long version, there is Saiyam's [7 Days of Local LLM](/blog/series/7-days-of-dgx-spark) series and Saloni's [7 Days of Docker](/blog/series/7-days-of-docker). Give the lab a try and let us know what numbers you get on your machine. For more such articles, follow Kubesimplify!

## Links

- [The lab, to run yourself](https://github.com/saiyam1814/talks/tree/main/ossjapan2026)
- [The talk at Open Source Summit Japan 2026](https://sched.co/2YNUC)
- [7 Days of Local LLM](/blog/series/7-days-of-dgx-spark) and [7 Days of Docker](/blog/series/7-days-of-docker)
- [Running a mini AI factory on two bare-metal GPU servers](https://www.vcluster.com/blog/running-a-mini-ai-factory-on-two-bare-metal-gpu-servers)
- [The llama.cpp numbers for each file size](https://github.com/ggml-org/llama.cpp/blob/master/tools/perplexity/README.md)
- [The SentinelLABS and Censys report on exposed Ollama servers](https://www.sentinelone.com/labs/silent-brothers-ollama-hosts-form-anonymous-ai-network-beyond-platform-guardrails/)
- [Docker Sandboxes](https://docs.docker.com/ai/sandboxes/), [Agent Sandbox](https://github.com/kubernetes-sigs/agent-sandbox) and [Agent Substrate](https://github.com/agent-substrate/substrate)
- [HAMi](https://github.com/Project-HAMi/HAMi)
