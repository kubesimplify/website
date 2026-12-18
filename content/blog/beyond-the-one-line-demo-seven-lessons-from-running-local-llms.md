---
title: "Beyond the one-line demo: seven lessons from running local LLMs"
seoTitle: "Running local LLMs: seven lessons on Ollama, llama.cpp, vLLM and Docker"
seoDescription: "One 4-bit file gave 94, 102 and 99 tokens per second in Ollama, llama.cpp and Docker Model Runner. Seven lessons and a live race from Open Source Summit Japan."
datePublished: 2026-12-18T00:00:00.000Z
slug: beyond-the-one-line-demo-seven-lessons-from-running-local-llms
author: saloni-narang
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

**TL;DR:** One 4-bit model file gave 94, 102 and 99 tokens per second in Ollama, llama.cpp and Docker Model Runner, because all three run llama.cpp code inside. In a live race on an NVIDIA L4, llama.cpp was 2.8 times faster than vLLM for one user, and with 64 users vLLM was ahead (1,977 tokens per second in total against 1,208). So there is no fastest stack, the right one depends on who your users are.

Open Source Summit Japan 2026 has come to an end, and Saiyam Pathak and I gave [our talk](https://sched.co/2YNUC) in the last hour of the summit. Every local AI demo looks the same, you run one command, the text starts coming and everybody claps. But when other people also start using that model you see other things, like out of memory errors or a first answer that takes forever.

Between that one command and something you can depend on there are seven decisions, and a demo does not show them. In this blog, I'll walk you through them in the order of the talk, with a lab that you can run yourself. Every speed number here is one we measured ourselves, and when a number comes from someone else, I say whose it is.

## 1. Why run locally?

Before you pick a model, pick your reason, because the reason decides the rest of the stack. We see five honest reasons for running a model yourself:

- **Privacy**: your prompts and your data stay on your own hardware.
- **Cost**: you pay for a box once and not for every token. It only pays off when you use it all day, so do the math first.
- **Latency**: there is no network in front of the first token. So keep the model small and keep it loaded.
- **Control**: you decide the model, the file and the runtime version, and nothing changes until you change it.
- **Offline**: a plane, a factory floor or a network without internet. Download everything before you leave.

![Sketch of the five reasons and what each one asks of you](/img/blog/beyond-the-one-line-demo-seven-lessons-from-running-local-llms/five-reasons.png)

Pick one of these as your main reason, because you also give something up: the biggest models, easy scaling, and somebody else being on call.

And local does not mean private by itself. Researchers at SentinelLABS and Censys scanned the internet for almost ten months and [found 175,108 different Ollama servers](https://www.sentinelone.com/labs/silent-brothers-ollama-hosts-form-anonymous-ai-network-beyond-platform-guardrails/) that anyone could reach. Ollama listens only on localhost by default, so somebody opened each one of them, with one setting or with one published Docker port. A local model stays private only as long as it stays on localhost.

## 2. Which model fits?

Most of us copy and paste a model name, so let's read one first. Take `Qwen4-35B-A3B:Q4_K_M`:

- **Qwen4** is the model family and the version.
- **35B** means 35 billion parameters, and this is the number you plan your memory by.
- **A3B** means that only about 3 billion of them are active for each token (it is a mixture of experts). That is why it is fast, but all the experts still have to sit in memory.
- **Q4_K_M** tells you which compressed copy you downloaded.

![Sketch of a model name split into its four parts](/img/blog/beyond-the-one-line-demo-seven-lessons-from-running-local-llms/read-a-model-name.png)

The name does not tell you everything, though. On Ollama this copy of Qwen 4 is 37 GB while the same copy of Qwen 3.6 is 24 GB, because the new file also carries a lookup table with 20 billion more parameters (we have not run Qwen 4 yet). So read the model card too.

So how do you pick a model? Take three to five real tasks from your own work, decide what a pass looks like, and keep the smallest model that passes. And write down the model family, the exact file and the runtime version every time you test.

## 3. What precision can you afford?

The same model comes in very different sizes. Llama 3.1 70B is 141 GB at 16 bits for each weight, about 70 GB at 8 bits, and 42.5 GB as the 4-bit file. So the next time someone says "I ran Llama 70B", ask which file they ran.

![Sketch of Llama 3.1 70B in three sizes](/img/blog/beyond-the-one-line-demo-seven-lessons-from-running-local-llms/one-model-three-files.png)

So what do you lose with the smaller file? The next chart is one model, Llama 3 8B, saved as six files (the numbers are from the [llama.cpp project](https://github.com/ggml-org/llama.cpp/blob/master/tools/perplexity/README.md), we did not measure them).

![Sketch of a bar chart: the drift stays small down to 4-bit and jumps at 2-bit](/img/blog/beyond-the-one-line-demo-seven-lessons-from-running-local-llms/quality-slope-then-cliff.png)

From 8 bits down to 4 bits the answers stay close to the original, and below that they move away fast (the 2-bit file is 26 times further away than the 4-bit one). So we treat the 4-bit file as the floor for everyday chat. Below it, test on your own tasks first, because from what we have seen, code, JSON and tool calls are the first things that start to break.

## 4. Which runtime matches your users?

We hear "just run it with Ollama" a lot, but that one word hides five layers: your app, an API, a wrapper like Ollama or Docker Model Runner (it pulls the model and loads it), an engine like llama.cpp or vLLM (it does the math), and a file with the weights.

![Sketch of the five layers of a runtime, from your app down to the file](/img/blog/beyond-the-one-line-demo-seven-lessons-from-running-local-llms/runtime-five-layers.png)

To compare in a fair way you change only one layer at a time. So we gave one 4-bit file to three runtimes on Saiyam's DGX Spark, with the same prompt and the same seed (the full test is in [Day 5 of his Local LLM series](/blog/day-5-local-llm-inference-engines-wrappers-and-what-to-pick)):

- **Ollama**: 94 tokens per second
- **llama.cpp**: 102 tokens per second
- **Docker Model Runner**: 99 tokens per second

Once warm (after the first request) they are within about 8 percent of each other, because all three run llama.cpp code inside. The first request is where they differ, so when a demo feels slow, ask if that was the first request.

The serving engines, vLLM and SGLang, are built for many requests at the same time. With the full 16-bit weights they gave a single user 31.8 and 31.7 tokens per second, but they hardly slow down when more users join. In Tokyo we called it taxi or Shinkansen.

![Sketch: one user or many, taxi against Shinkansen](/img/blog/beyond-the-one-line-demo-seven-lessons-from-running-local-llms/taxi-or-shinkansen.png)

### And when your user is an agent

This was my part of the talk. A chat model gives you text back, and if the text is wrong you just ignore it. An agent runs commands, changes files and calls the network, on your laptop and with your user. So a hidden comment in a README that you just cloned can become a command (this is called prompt injection).

A local model keeps your data on your laptop, but it does not keep the agent away from it. For that you need a sandbox, and there are four kinds, from the lightest to the strongest: rules on a process, a container, a second kernel in user space (gVisor), and a microVM, which is a small virtual machine with its own kernel.

![Sketch of the four kinds of sandbox, from the lightest to the strongest](/img/blog/beyond-the-one-line-demo-seven-lessons-from-running-local-llms/four-kinds-of-sandbox.png)

The stronger the isolation, the more you pay in memory, start time or speed. We showed [Docker Sandboxes](https://docs.docker.com/ai/sandboxes/), which uses the strongest kind: every agent gets its own microVM with its own Linux kernel and its own Docker Engine (it is free to use). To see what that means, we ran the same four commands on the laptop and inside a sandbox:

![Sketch of the same four commands on the laptop and in the sandbox](/img/blog/beyond-the-one-line-demo-seven-lessons-from-running-local-llms/same-commands-two-places.png)

The laptop had 18 files in the SSH folder and ten containers, and the sandbox had neither. A site that no rule allowed came back as a 403. Commit your work first though, because the agent still works in your real project folder.

On a cluster, the two open source projects we looked at for the same job are [Agent Sandbox](https://github.com/kubernetes-sigs/agent-sandbox) and [Agent Substrate](https://github.com/agent-substrate/substrate).

## 5. How do you budget memory?

If the model fits today, why does it crash next week? The weights never change, but the **KV cache** (the model's memory of the conversation) grows with the context and with every user. Let's take Llama 3.1 70B as a 4-bit file on a 128 GB machine:

- one user with a 32K context (about 32,000 tokens) needs 10 GiB of KV cache
- one user with a 128K context needs 40 GiB, as much as the model itself
- ten users at 32K each need 100 GiB

![Sketch of a memory bar that is 32 GB over a 128 GB machine](/img/blog/beyond-the-one-line-demo-seven-lessons-from-running-local-llms/memory-bento-box.png)

With ten users the machine is too small by 32 GB, and nobody changed the model. This is the out of memory error that you get after the demo: the weights fit, and the KV cache did not.

So what can you do? Limit the context to what the task needs, compress the KV cache, and share the common start of your prompts. Check what your runtime picked for you too: on stage both runtimes used a context of 4,096 tokens, while on Saiyam's DGX Spark Ollama picked one eight times bigger by itself.

## 6. What should you measure?

People always ask how fast a model is, and our answer is, which clock do you mean? There are at least four:

1. **Startup**: until the server is ready.
2. **Time to the first token**: the model reads your whole prompt first.
3. **Time between tokens**: the rhythm of the text on the screen.
4. **Total throughput**: all the tokens for all the users.

![Sketch of the four clocks of a model server](/img/blog/beyond-the-one-line-demo-seven-lessons-from-running-local-llms/four-clocks.png)

If a benchmark shows you only one number, three clocks are missing. And before you trust a number: report cold and warm separately, keep the prompt and the seed fixed, write down the version, the file and the hardware, take the median of several runs, and make sure the GPU is really in use. Also be careful with a result that looks perfect. We once got an answer in 61 milliseconds, and it was only the cache (the real number was 265).

So we raced it live on stage with the same rules, on an NVIDIA L4 machine. Huge thanks to Utho for giving us this machine!

![Scoreboard of the run on stage](/img/blog/beyond-the-one-line-demo-seven-lessons-from-running-local-llms/scoreboard-stage-run-9-dec.png)

*The scoreboard replaying the run from the stage, 9 December, 17:06 JST.*

- **Warm speed**: Ollama 105.4 and llama.cpp 105.9 tokens per second (both of them started the same `llama-server` process).
- **Cold start**: 2.52 seconds to the first token for Ollama, against 1.74 for llama.cpp.

Then we added users, with llama.cpp on the 4-bit file against vLLM on the full file (tokens per second in total, and for each user):

| Requests at the same time | llama.cpp | vLLM |
| --- | --- | --- |
| 1 | 106 (106.3 each) | 38.4 (38.4 each) |
| 4 | 321 (80.4 each) | 150 (37.6 each) |
| 16 | 782 (49.0 each) | 584 (36.6 each) |
| 64 | 1,208 (19.0 each) | 1,977 (31.2 each) |

With one user llama.cpp is 2.8 times faster. With every step it gets slower for each user while vLLM stays above 30, and at 64 users vLLM is ahead in total.

## 7. When is one machine not enough?

We think much later than most people expect. In the run above, vLLM gave one request 38 tokens per second and 64 requests at the same time 1,977 in total, which is 31 for each user. So batch first and buy hardware later.

After that you hit one of four limits:

- **Memory**: the model does not fit on one card, so you split it across several GPUs (as in [this post on a 235B model on four GPUs](/blog/running-a-big-llm-across-multiple-gpus-with-vllm)).
- **Latency**: the batch is full and every user is waiting, so you need more copies of the server.
- **Platform**: other people depend on it now.
- **People**: several teams want the same GPU (in real life this comes first).

For the last one Saiyam showed one way to do it on a single NVIDIA L4: every team gets its own **tenant cluster** with vCluster (its own API server, CRDs and RBAC), and every pod gets a portion of the GPU with [HAMi](https://github.com/Project-HAMi/HAMi), a CNCF project. A portion is a limit and not a hard boundary, so this setup is for teams that trust each other, and a customer should get its own nodes and whole GPUs. Saiyam wrote up the [full setup](https://www.vcluster.com/blog/running-a-mini-ai-factory-on-two-bare-metal-gpu-servers).

![Sketch of three teams on one GPU, each with its own tenant cluster](/img/blog/beyond-the-one-line-demo-seven-lessons-from-running-local-llms/ai-factory-three-teams-one-gpu.png)

## What polished demos hide

Six failures that we kept running into:

| What you see | What it usually is |
| --- | --- |
| CUDA out of memory | the KV cache, not the weights |
| It repeats the prompt or talks nonsense | the wrong chat template |
| The first token takes forever | the model is still reading a long prompt |
| A small model with a slow stream | it fell back to the CPU |
| The JSON output keeps breaking | no structured output |
| It loops or never stops | stop tokens or sampling settings |

Three questions find most of them: is the chat template right, is the memory budget honest, and is the GPU really in use?

## Try the lab yourself

The demo is in [our repository](https://github.com/saiyam1814/talks/tree/main/ossjapan2026), and you do not need a GPU to see our runs, only Node 20 or newer:

```bash
git clone https://github.com/saiyam1814/talks
cd talks/ossjapan2026/lab
node race.mjs       # then open http://localhost:7700
```

The buttons at the top replay our saved runs, and the README shows how to race it on your own machine.

## Conclusion

Let's put it all together. There is no fastest stack, so start with who the user is.

![Sketch of a decision tree that starts with who the user is](/img/blog/beyond-the-one-line-demo-seven-lessons-from-running-local-llms/decision-tree.png)

And if the model does not fit on your machine, the order is: a shorter context, a smaller file, a smaller model, and only then more machines.

The recording of the talk is not out yet, I will add it here once it is. For the long version, there is Saiyam's [7 Days of Local LLM](/blog/series/7-days-of-dgx-spark) series and my [7 Days of Docker](/blog/series/7-days-of-docker). Give the lab a try and let us know what numbers you get on your machine.

## Links

- [The lab, to run yourself](https://github.com/saiyam1814/talks/tree/main/ossjapan2026)
- [The talk at Open Source Summit Japan 2026](https://sched.co/2YNUC)
- [Running a big LLM across multiple GPUs with vLLM](/blog/running-a-big-llm-across-multiple-gpus-with-vllm)
- [Running a mini AI factory on two bare-metal GPU servers](https://www.vcluster.com/blog/running-a-mini-ai-factory-on-two-bare-metal-gpu-servers)
- [The SentinelLABS and Censys report on exposed Ollama servers](https://www.sentinelone.com/labs/silent-brothers-ollama-hosts-form-anonymous-ai-network-beyond-platform-guardrails/)
