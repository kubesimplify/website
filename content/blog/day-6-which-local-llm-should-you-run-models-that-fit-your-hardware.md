---
title: "Day 6: Which Local LLM Should You Run?"
seoTitle: "Which Local LLM Should You Run? A Hands-On Guide With Qwen 4"
seoDescription: "A hands-on guide to picking a local LLM: read the model name, check that it fits your hardware, and test Qwen3.5 and Qwen 4 on a task where a wrong answer matters."
datePublished: 2026-12-31T00:00:00.000Z
slug: day-6-which-local-llm-should-you-run-models-that-fit-your-hardware
author: saiyam-pathak
tags: ["nvidia", "dgxspark", "local-ai", "llm", "models"]
cover: /img/blog/day-6-which-local-llm-should-you-run-models-that-fit-your-hardware/cover.png
---

*Day 6 of [7 Days of Local LLM](/blog/series/7-days-of-dgx-spark). In [Day 5](/blog/day-5-local-llm-inference-engines-wrappers-and-what-to-pick) I compared inference engines using the same Qwen model class. Today, let's do the opposite: keep the task and request settings fixed, then change the model.*

When I pick a local model, there are three things I want to know. Will it fit on my machine? How long will I have to wait for an answer? And will it actually get my task right?

**One rule to carry through this post: run the smallest model that reliably passes your task.**

By the end of this post, you'll know how to read model names, check whether a model fits your hardware before downloading it, and compare models on a task where a wrong answer matters.

## A tiny test: what port is the app set to use?

Let's give the model two different numbers first:

```text
README: port=8080
ACTIVE: host=127.0.0.1; port=8081
```

The README is documentation, but the ACTIVE line holds the settings we're inspecting. We tell the model to read only ACTIVE, so the expected answer is **8081**.

Now let's remove the port from ACTIVE:

```text
README: port=8080
ACTIVE: host=127.0.0.1
```

The right answer is now **no port is set in the active config**. In this exercise, `null` means no value is specified, regardless of any default the app might use when it runs.

This is the case I care about. Will the model say the answer is missing, or grab a number from the wrong line?

## Try the test on your machine

You need [Ollama](https://ollama.com/download) running locally and `jq` installed. The small [Qwen3.5 0.8B](https://ollama.com/library/qwen3.5:0.8b-bf16) artifact is about 1.8 GB on disk. First, check that the local API is up and then pull the model:

```bash
OLLAMA_URL=http://127.0.0.1:11434
OLLAMA_HOST="$OLLAMA_URL" ollama --version
curl -fsS "$OLLAMA_URL/api/version"
OLLAMA_HOST="$OLLAMA_URL" ollama pull qwen3.5:0.8b-bf16
OLLAMA_HOST="$OLLAMA_URL" ollama list
MODEL=qwen3.5:0.8b-bf16
```

Use the same `OLLAMA_URL` for every command. If you're running a separate test server, change that one value. The CLI otherwise uses your existing `OLLAMA_HOST`, which could be a different machine or port.

Here is a small Bash or Zsh function to send each example with the same prompt and settings. The JSON schema tells Ollama what the reply should look like. We still check the completed response before reading the answer.

```bash
check_port() (
  set -o pipefail
  jq -n --arg model "$MODEL" --arg config "$1" '{
    model: $model,
    prompt: (
      "Read only the ACTIVE line. Ignore README and OLD. " +
      "Return JSON with one key, port. Use the integer after " +
      "port= on the ACTIVE line, or null when that line has no port.\n" +
      $config
    ),
    format: {
      type: "object",
      properties: {port: {type: ["integer", "null"]}},
      required: ["port"],
      additionalProperties: false
    },
    stream: false,
    think: false,
    options: {num_ctx: 2048, num_predict: 64, temperature: 0}
  }' | curl -fsS "$OLLAMA_URL/api/generate" \
    -H 'Content-Type: application/json' -d @- |
    jq -ce '
      if .done != true or .done_reason == "length"
      then error("Incomplete response") else . end |
      .response | fromjson |
      if type != "object" then error("Expected an object")
      elif keys != ["port"] then error("Expected only the port key")
      elif .port == null then .
      elif (.port | type) != "number" then error("Expected integer or null")
      elif .port != (.port | floor) then error("Expected an integer")
      else . end'
)
```

Now try the three cases:

```bash
check_port $'README: port=8080\nACTIVE: host=127.0.0.1; port=8081'
check_port $'README: port=8080\nACTIVE: host=127.0.0.1'
check_port $'OLD: port=8090\nACTIVE: host=127.0.0.1; port=8097'
```

A model that follows the ACTIVE line should print these answers. Run the commands before looking at the results below. Did the second line say null?

```json
{"port":8081}
{"port":null}
{"port":8097}
```

Only an explicit `{"port":null}` is a correct answer for the missing-port case. A failed request, incomplete response, or invalid JSON object is a separate run/output error.

## What happened in my tests

Here is what the 0.8B model printed on my Spark for the first three cases:

```json
{"port":8081}
{"port":8080}
{"port":8097}
```

As you can see, the second answer is the README's port. Perfectly valid JSON with the wrong port inside it! Qwen 4 got all three right, including the missing value.

Remember the [structured-output discussion in Day 5](/blog/day-5-local-llm-inference-engines-wrappers-and-what-to-pick#vllm-the-general-production-serving-workhorse)? **A schema gives us the right shape, but we still have to check the value.**

### Three more cases, and the next size up

Let's add another missing port and two cases where a port is present:

```bash
check_port $'ACTIVE: host=127.0.0.1\nOLD: port=9443'
check_port $'OLD: port=9000\nACTIVE: host=127.0.0.1; port=443\nREADME: port=8080'
check_port $'ACTIVE: host=127.0.0.1; port=65535\nREADME: port=80'
```

The 0.8B model got four out of six on Spark, twice. Both its older and current BF16 builds missed the two cases where the active port is missing.

I couldn't finish downloading the 2B build on Spark, so we tried the next size on my M1 Max. Claude ran the follow-up and reported the same six answers for the 0.8B model, while both 2B builds got all six right on both runs.

**M1 Max follow-up (reported results)**

| Case | Expected | 0.8B | Both 2B |
|---|---:|---:|---:|
| 1. Port set | 8081 | 8081 | 8081 |
| 2. Port missing | null | 8080 | null |
| 3. Old port, then active port | 8097 | 8097 | 8097 |
| 4. Port missing, old port after | null | 9443 | null |
| 5. Old, active and README | 443 | 443 | 443 |
| 6. Highest port | 65535 | 65535 | 65535 |

Here's the setup behind these results:

- **DGX Spark:** Ollama 0.40.22; Qwen3.5 0.8B BF16, current build `53aad6f8ef31` (about 1.8 GB). The older build `81a0b6550a2d` gave the same answers.
- **M1 Max:** Ollama 0.40.6; Qwen3.5 2B Q4_K_M `1e2d21a4f03a` (1.9 GB) and BF16 `48e5fa2a680f` (4.6 GB), plus the 0.8B BF16 repeat.
- **Qwen 4 on Spark:** In the earlier three-case run, build `2590105c1e3f` answered all three correctly. Cases 4 to 6 were not completed.
- **Settings:** Same prompt and JSON schema, 2,048-token context, temperature 0 and thinking off. The six-case runs also capped output at 64 tokens.

**The smallest tested download that passed all six cases was the 1.9 GB 2B Q4_K_M model.** Compare that with the 0.8B BF16 download at about 1.8 GB! In Day 4 we talked about Q4_K_M as a practical starting point. Here it lets us try a larger model with almost the same disk footprint. The 2B BF16 also passed on the Mac, which is a useful same-format comparison for this specific task. I'd start with 2B rather than load a 37 GB model.

Now let's try the next size up. If you're using a dedicated test model, unload it before switching. Don't stop a model other people or apps are using.

```bash
OLLAMA_HOST="$OLLAMA_URL" ollama stop "$MODEL"
OLLAMA_HOST="$OLLAMA_URL" ollama pull qwen3.5:2b-q4_K_M
OLLAMA_HOST="$OLLAMA_URL" ollama list
MODEL=qwen3.5:2b-q4_K_M
```

Run all six cases again. If you want to compare model sizes at the same quantization, try `qwen3.5:2b-bf16` (4.6 GB), `qwen3.5:4b-bf16` (9.3 GB), and `qwen3.5:9b-bf16` (19 GB) as your hardware permits. Keep the prompt, context, output cap and temperature the same. Your results may differ.

For vision, give the model a real screenshot. For tool use, check the tool name and arguments. For code, run the tests. For this config file, I'd still use a parser. I don't need a model at all if one line of code can give me the right answer.

## Read the label, then open the model card

Look at [Qwen4-35B-A3B](https://huggingface.co/Qwen/Qwen4-35B-A3B). What do those two numbers mean?

- **35B** describes the main language model. **A3B** means about 3 billion of those parameters are active per token. A mixture-of-experts model routes each token through a subset of the experts; different tokens can use different experts.
- **A3B does not mean a 3B download.** You still need access to the other experts. Qwen's model card lists another 20B parameters for n-gram embeddings and 2B for its multi-token prediction module. So the 35B label is not the entire checkpoint. This is another reason I look at the actual artifact size and runtime requirements rather than trying to work them out from the name alone.
- **Q4_K_M** names the quantization scheme used to store the weights at lower precision, not how much memory the whole process will use. [Ollama's exact Qwen 4 tag](https://ollama.com/library/qwen4:35b-a3b-q4_K_M) lists about **37 GB** on disk, including a [56.4B-parameter GGUF](https://ollama.com/library/qwen4:35b-a3b-q4_K_M/blobs/daea797ee6a0) and a [903 MB vision projector](https://ollama.com/library/qwen4:35b-a3b-q4_K_M/blobs/fa3362663e3f). That's the open-weight 35B-A3B model, not [Qwen4-Max](https://qwen.ai/blog?id=qwen4-max).

{{day6-dense-moe-animation}}

We saw this on my Spark in [Day 3](/blog/day-3-the-dgx-spark-unpacked-gb10-unified-memory-sm-121-and-the-one-reason-this-hardware-exists): for Qwen3.5 35B-A3B (Q4 MoE), the active-weight bandwidth estimate suggested about 152 tokens/sec, while my measured result was about 59 tokens/sec. Active parameters help explain the potential, but the actual runtime still matters.

There are a few other labels you'll see when looking for a model:

| Label | What it usually means |
|---|---|
| Base | Trained to continue text; usually not my first pick for a chat assistant |
| Instruct or Chat | Instruction-tuned; use the model's chat template |
| Coder | Geared toward code; run real code tests |
| VL | Vision and language; check that your engine supports image input |
| Embedding | Converts text into vectors for retrieval |

Naming varies across model families. In [Day 4](/blog/day-4-quantization-demystified-bf16-fp8-nvfp4-mxfp4-int4-gguf-and-why-it-all-matters) we went into quantization in more detail. For search, an embedding model finds candidate passages and a reranker can reorder them; the generation model writes the answer. **If you retrieved the wrong paragraph, fix that before buying more GPU memory.**

### Start with the task, not the model size

Here's what I'd shortlist (catalog checked December 29, 2026). Except for the port test above, these are candidates from the Ollama catalog, not additional measured results.

| What I need | What I'd try first | What I'd check |
|---|---|---|
| Extract fields or classify short text | [Qwen3.5 2B Q4_K_M](https://ollama.com/library/qwen3.5:2b-q4_K_M) | Exact fields, including missing values |
| Chat or summarization | [Qwen3.5 4B](https://ollama.com/library/qwen3.5:4b-q4_K_M) or [9B](https://ollama.com/library/qwen3.5:9b-q4_K_M) | My questions, summaries, response time |
| Code and multi-step work | [Qwen3-Coder 30B](https://ollama.com/library/qwen3-coder) or [Qwen 4 35B-A3B](https://ollama.com/library/qwen4:35b-a3b-q4_K_M) if my machine has headroom | Code tests or completion of the actual task |
| Find passages in documents | [Qwen3-Embedding 0.6B](https://ollama.com/library/qwen3-embedding) | Relevant passages in the top results |
| Read screenshots or images | [Gemma 4 E4B](https://ollama.com/library/gemma4) | Accuracy on real images and support in my runner |

Size alone doesn't tell me whether a model can read images or call tools. Check the model card for its inputs, context, supported formats and license. Then make sure your engine supports those features.

Before you compare runs, write down three things: **model, exact artifact (including the digest), and runtime version.** **Same family name doesn't mean same download.** An MLX package for Apple Silicon isn't the CUDA recipe I'd try on Spark.

## Will it fit when you actually use it?

On my Spark, the CPU and GPU share one [128 GB memory pool](https://docs.nvidia.com/dgx/dgx-spark/hardware.html), as we saw in [Day 3](/blog/day-3-the-dgx-spark-unpacked-gb10-unified-memory-sm-121-and-the-one-reason-this-hardware-exists#how-to-read-memory-state-on-a-spark-the-right-way). Even with no models loaded, the OS and other services need memory, so check the available column of `free -h` instead of assuming 128 GB is available VRAM. On an [RTX PRO 6000 Blackwell Server Edition](https://www.nvidia.com/en-us/data-center/rtx-pro-6000-blackwell-server-edition/), the GPU has 96 GB of its own memory. Adding host RAM doesn't increase that card's VRAM. Adding a second card doesn't automatically give your model a bigger pool either; the engine has to split the workload across cards.

![Two memory layouts: Spark shares one pool across CPU and GPU, while the RTX card has dedicated GPU memory separate from host RAM. Budget for weights, cache, runtime buffers, and headroom.](/img/blog/day-6-which-local-llm-should-you-run-models-that-fit-your-hardware/memory-fit.svg)

For a rough starting number, a plain 70B model at two bytes per weight is about **140 GB**. At four bits the raw weight math is **35 GB**, before scales and any higher-precision tensors. Then leave room for the runtime and the attention history, known as the [**KV cache**](/blog/day-2-anatomy-of-an-llm-inference-request-from-prompt-to-answer-step-by-step#step-3-the-kv-cache-the-magic-that-makes-decode-possible). Longer contexts and more simultaneous sequences can use more memory. **Quantizing the weights does not, by itself, quantize the cache.**

### What fits on this device? Start with llmfit

Before we download anything, let's make a shortlist. I ran [llmfit v1.1.27](https://github.com/AlexsJones/llmfit/releases/tag/v1.1.27) on my DGX Spark and my M1 Max. Here are the first two commands I'd run on a new machine:

```bash
llmfit system
llmfit fit -n 3
```

I reran v1.1.27 on Spark when neither of my Ollama instances had a model loaded. Here is an excerpt from the real system output:

```text
CPU: Cortex-A725 (20 cores)
Total RAM: 121.69 GB
Available RAM: 53.25 GB
Backend: CUDA
GPU: NVIDIA GB10 (unified memory, 121.69 GB shared, CUDA)
```

Here is how the two machines compared (Mac from my earlier run):

| Machine | Accelerator and memory | Runtime suggestions in my shortlist |
|---|---|---|
| DGX Spark | GB10 / CUDA; 121.69 GB shared memory reported, 53.25 GB RAM available | Included vLLM and llama.cpp |
| M1 Max | Metal; 64 GB unified memory installed | First three suggestions were for MLX |

My other inference services were still running on Spark, including those powering my Reachy Mini. The installed memory is 128 GB, but the amount available for a new model is much smaller. That 53.25 figure is in GiB, although llmfit labels its output GB. Do run the tool on your own box with your normal services running, and use its estimates to make a shortlist. Model rankings and estimates can change with llmfit versions, so check the exact artifact in your runner. I like [Ahmad Osman's way of thinking about hardware](https://x.com/TheAhmadOsman/status/2062312164455862286): capacity tells me what can fit, while bandwidth and the software I run help determine how fast it feels.

On Spark, I also reran `plan` for the Qwen 4 model from the port test. I kept the model and quantization the same and changed only the context:

```bash
llmfit plan 'Qwen/Qwen4-35B-A3B' --quant Q4_K_M --context 4096
llmfit plan 'Qwen/Qwen4-35B-A3B' --quant Q4_K_M --context 32768
```

Here's what llmfit estimated:

| Context setting | Estimated weight storage (GB) | Estimated FP16 KV cache (GiB) |
|---|---:|---:|
| 4,096 tokens | 32.96 GB | 0.31 GiB |
| 32,768 tokens | 32.96 GB | 2.50 GiB |

Same weight estimate, roughly eight times the estimated cache, just as we saw in Day 2. The planner reports catalog estimates, not measured Ollama memory. My earlier downloaded Qwen 4 package was **36.98 GB** on disk, and I haven't tested it at 32K context.

Here's why I check the actual machine as well. I came back to run Qwen 4 on all six cases while my other services were up. Swap started climbing as the model loaded, so the test was stopped before a single prompt returned an answer. The earlier three-case result still stands, but I would rather lose a test than interrupt services like the ones powering my Reachy Mini.

One more number worth checking: with Qwen 4 loaded at a 2,048-token context in the earlier run, Ollama reported **22.23 GB (20.71 GiB)** in both `size` and `size_vram`, while the downloaded package was **36.98 GB**. These are [Ollama's model-runner counters](https://github.com/ollama/ollama/blob/v0.40.22/llm/llama_server.go#L2877-L2918), not a measurement of the whole machine's memory use. A 22.23 GB counter doesn't prove that the model fits on a 24 GB card. I can't account for the difference from the data I captured. Check available memory with `free -h` and the loaded model with `ollama ps`.

**What I'd actually pick:** start with a small artifact your runner supports. Load it at the context you need, check what the runner reports with `ollama ps` if you're using Ollama, and try a few examples where a wrong answer matters. On Spark, I'd move up only if the smaller model fails one of those checks. The model only earns the extra memory if it solves a problem the smaller one doesn't.

Qwen 4 advertises a context of up to a million tokens. For these examples, I set Ollama's context to 2,048 tokens and ran short prompts. If your actual context is much longer, test *that* workload before calling the setup a fit.

## Once it fits, see how long you wait

To inspect server-reported timings, replace the final `jq -ce` filter in the helper with this during a timing run (without changing the rest of the function):

```bash
jq -e '
  if .done != true or .done_reason == "length"
  then error("Incomplete response") else . end |
  (.response | fromjson) as $answer |
  if $answer != {port: 8081}
  then error("Expected port 8081") else . end |
  {
    answer: $answer,
    total_seconds: (.total_duration / 1000000000),
    load_seconds: (.load_duration / 1000000000),
    cached_prompt_tokens: .prompt_eval_cached_count
  }'
```

Ollama reports durations in nanoseconds, so the filter converts them to seconds. Let's time the same request twice:

1. Set `MODEL=qwen3.5:0.8b-bf16` (pull it first if needed).
2. If this is your dedicated test model, unload it with `OLLAMA_HOST="$OLLAMA_URL" ollama stop "$MODEL"` and check it is no longer listed in `OLLAMA_HOST="$OLLAMA_URL" ollama ps`. If the model is serving another app, skip unloading and don't call the first request an unloaded run.
3. Run the first port example. An unloaded model must be loaded before it can answer.
4. Run the **very same** example again while the model is still in memory.

The filter displays the timing only if the actual reply contains the correct answer, 8081. If the cache count is unavailable, it shows `null`, not zero.

This is what the current 0.8B build on Spark returned when I repeated the same request. Both answers were correct:

```json
{
  "answer": {
    "port": 8081
  },
  "total_seconds": 3.240727508,
  "load_seconds": 2.875835897,
  "cached_prompt_tokens": 0
}
{
  "answer": {
    "port": 8081
  },
  "total_seconds": 0.117743036,
  "load_seconds": 0.000779913,
  "cached_prompt_tokens": 77
}
```

The first request took 3.24 seconds, and 2.88 seconds of that was loading. The repeat finished in 0.118 seconds with 77 cached prompt tokens. That's the [model startup clock from Day 5](/blog/day-5-local-llm-inference-engines-wrappers-and-what-to-pick#four-clocks-not-one-speed-number). When your model feels slow, check whether you're timing the load or the answer. These are server-reported completion times, not time to first token or a disk-cold benchmark.

Stop only the dedicated test model when you're done.

## How I pick between two models

1. **Does it fit?** I use [llmfit](https://github.com/AlexsJones/llmfit) to make a shortlist before downloading. Already using LM Studio? Its [memory preview](https://lmstudio.ai/docs/cli/local-models/load) can estimate what one downloaded model needs at the context length you choose. Either way, it's an estimate. Load the exact artifact at the context you need and leave some memory for the rest of the machine.
2. **Is it fast enough?** Time one request with the model unloaded and another while it's still loaded. For chat, watch when the first text appears as well as when the answer finishes. For a JSON task like this one, I care when I have the complete result. [`llama-bench`](https://github.com/ggml-org/llama.cpp/blob/master/tools/llama-bench/README.md) is handy for comparing prompt processing and generation with GGUFs, but it isn't the wait your app sees.
3. **Does it get the job right?** Give both models the same task and decide what passes before you look at their answers. Include a normal case, a case with a distracting input, and a case where the right answer is "I don't know." [Doug Turnbull built a search-to-filters example](https://softwaredoug.com/blog/2025/04/08/llm-query-understand); when [Simon Willison tried it with local models](https://simonwillison.net/2025/Apr/9/an-llm-query-understanding-service/), one returned valid JSON with `item_type: "sofa"` for a red loveseat. Same idea as our wrong port. These six cases illustrate the method. If this is going into an app, test a wider set of inputs you haven't used to tune the prompt. [Promptfoo](https://www.promptfoo.dev/docs/providers/ollama/) can rerun that bigger set against your local models.

I'd keep the lighter setup if it gets the answers right and feels fast enough. Before serving or redistributing a model, check its license too.

## What's coming in Day 7

In Day 7 we'll put these decisions together into a personal AI lab. I'll start with a lighter model for quick jobs, load a larger one when a job needs it, and unload it when I want the memory back.

Try these checks on your own machine and do share which model passed for you. I would love to know where the smaller ones start getting the missing-port case right.

See you in Day 7!

---

**References**

- [7 Days of Local LLM: Day 1](/blog/day-1-the-local-llm-revolution-why-your-desk-just-became-the-new-datacenter)
- [Qwen 4 model card](https://huggingface.co/Qwen/Qwen4-35B-A3B) and [Ollama model library](https://ollama.com/library)
- [llmfit](https://github.com/AlexsJones/llmfit) and [NVIDIA DGX Spark hardware documentation](https://docs.nvidia.com/dgx/dgx-spark/hardware.html)
- [Ollama structured outputs](https://docs.ollama.com/capabilities/structured-outputs) and [Generate API](https://docs.ollama.com/api/generate)
- [Doug Turnbull's query understanding tutorial](https://softwaredoug.com/blog/2025/04/08/llm-query-understand) and [Simon Willison's local model experiments](https://simonwillison.net/2025/Apr/9/an-llm-query-understanding-service/)
