---
title: "LLM failover stops at the first token: a runnable lab"
seoTitle: "LLM Failover and Streaming: Why Fallback Stops at the First Token"
seoDescription: "Your gateway fails over on a 503. What about a 200 that hangs, or a stream that dies mid-answer? A dependency-free Node.js lab with real output."
datePublished: 2026-12-30T17:00:00.000Z
slug: llm-failover-stops-at-the-first-token
author: appmo
tags: ["ai", "llm", "ai-infrastructure", "observability", "networking"]
---

Failover between two LLM backends looks like a solved problem. The primary returns a 503, the gateway tries the backup, and the client never notices.

That works because a 503 arrives before anything has been sent to the client. Streaming breaks the assumption. A streaming completion answers `200 OK` as soon as it accepts the request, and most of the ways it can fail happen after that. By then the status code has nothing left to tell you.

In this post we build a small gateway with two fake model servers, break the primary in four ways, and compare three failover strategies. One of them produces an answer that is wrong and looks perfectly healthy. Everything runs on your laptop with a recent Node.js (we used version 24): no packages, no GPU, no API keys.

## The four failures

| Fault | What the primary does |
| --- | --- |
| `503` | Refuses with an error status |
| `error-event` | Sends `200`, then an error inside the stream |
| `hang` | Sends `200`, then nothing at all |
| `cut` | Sends three words, then the connection dies |

Only the first is visible in a status code. The other three all count as a `200` in your access log.

## The fake model servers

Save this as `upstreams.mjs`. It starts a primary on port 9001 and a backup on 9002. They speak the usual server-sent events format, and the primary misbehaves when the request body asks it to. The two servers word the same advice differently on purpose, just as two real models would.

```js
import http from "node:http";

const sse = (o) => `data: ${JSON.stringify(o)}\n\n`;
const delta = (model, content) => sse({ model, choices: [{ index: 0, delta: { content } }] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function upstream(port, model, words) {
  http.createServer(async (req, res) => {
    let raw = "";
    for await (const c of req) raw += c;
    // Only the primary misbehaves, and only when the test asks it to.
    const fault = model === "primary" ? JSON.parse(raw).fault : undefined;

    if (fault === "503") {
      res.writeHead(503, { "content-type": "application/json" });
      return res.end('{"error":{"message":"overloaded"}}');
    }
    res.writeHead(200, { "content-type": "text/event-stream" });
    res.flushHeaders();
    if (fault === "hang") return;                       // 200, then silence
    if (fault === "error-event") {                      // 200, then an error in the body
      return res.end(sse({ error: { message: "engine crashed" } }));
    }
    // Like many real servers: a role-only chunk first, no text in it.
    res.write(sse({ model, choices: [{ index: 0, delta: { role: "assistant" } }] }));
    for (const [i, w] of words.entries()) {
      if (fault === "cut" && i === 3) return res.destroy(); // dies mid-answer
      res.write(delta(model, w));
      await sleep(20);
    }
    res.end("data: [DONE]\n\n");
  }).listen(port, "127.0.0.1");
}

upstream(9001, "primary", ["Drain ", "the ", "node ", "before ", "you ", "reboot ", "it."]);
upstream(9002, "backup", ["Cordon ", "it, ", "drain ", "it, ", "then ", "reboot."]);
console.log("primary :9001  backup :9002");
```

## The gateway

Save this as `gateway.mjs`. It has three modes, which we go through one at a time.

```js
import http from "node:http";

const MODE = process.argv[2] ?? "status";   // status | splice | commit
const FIRST_TOKEN_MS = 1000;
const UPSTREAMS = [
  { name: "primary", url: "http://127.0.0.1:9001" },
  { name: "backup", url: "http://127.0.0.1:9002" },
];

// Yields one parsed SSE event at a time, even when an event is split across chunks.
async function* events(body) {
  const dec = new TextDecoder();
  let buf = "";
  for await (const chunk of body) {
    buf += dec.decode(chunk, { stream: true });
    let end;
    while ((end = buf.indexOf("\n\n")) >= 0) {
      const raw = buf.slice(0, end);
      buf = buf.slice(end + 2);
      if (!raw.startsWith("data: ")) continue;
      const data = raw.slice(6);
      yield { raw: raw + "\n\n", done: data === "[DONE]", json: data === "[DONE]" ? null : JSON.parse(data) };
    }
  }
}

const open = (u, body, signal) =>
  fetch(u.url, { method: "POST", body, signal, headers: { "content-type": "application/json" } });

const start = (res, name) => {
  if (!res.headersSent) res.writeHead(200, { "content-type": "text/event-stream", "x-served-by": name });
};

// 1. Looks only at the status code. "splice" also restarts on the backup after a mid-answer cut.
async function byStatus(body, res) {
  for (const u of UPSTREAMS) {
    const r = await open(u, body).catch(() => null);
    if (!r?.ok) continue;
    start(res, u.name);
    try {
      for await (const chunk of r.body) res.write(chunk);
      return res.end();
    } catch {
      if (MODE === "splice") continue;
      return res.end();
    }
  }
  if (!res.headersSent) res.writeHead(502);
  res.end();
}

// 2. Sends nothing to the client until the upstream has produced real text.
async function byFirstToken(body, res) {
  const failures = [];
  for (const u of UPSTREAMS) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), FIRST_TOKEN_MS);
    let held = "";
    let committed = false;
    let finished = false;
    try {
      const r = await open(u, body, ctl.signal);
      if (!r.ok) throw new Error(`status ${r.status}`);
      for await (const ev of events(r.body)) {
        if (ev.json?.error) throw new Error(ev.json.error.message);
        const d = ev.json?.choices?.[0]?.delta;
        if (!committed && (d?.content || d?.tool_calls)) {
          committed = true;                 // the point of no return
          clearTimeout(timer);
          start(res, u.name);
          res.write(held);
        }
        if (ev.done) finished = true;
        if (committed) res.write(ev.raw);
        else held += ev.raw;
      }
      if (!finished) throw new Error("stream ended without [DONE]");
      if (!committed) throw new Error("no text before [DONE]");
      return res.end();
    } catch (e) {
      const why = ctl.signal.aborted ? `no token in ${FIRST_TOKEN_MS} ms` : e.message;
      failures.push(`${u.name}: ${why}`);
      if (committed) {                      // too late to switch: say so
        res.write(`data: ${JSON.stringify({ error: { type: "upstream_interrupted", message: why } })}\n\n`);
        return res.end();
      }
    } finally {
      clearTimeout(timer);
      ctl.abort();                          // stop paying for an answer nobody reads
    }
  }
  res.writeHead(502, { "content-type": "application/json" });
  res.end(JSON.stringify({ error: { type: "all_upstreams_failed", message: failures.join("; ") } }));
}

http.createServer(async (req, res) => {
  let body = "";
  for await (const c of req) body += c;
  await (MODE === "commit" ? byFirstToken : byStatus)(body, res);
}).listen(9000, "127.0.0.1", () => console.log(`gateway :9000 mode=${MODE}`));
```

## The client

Save this as `client.mjs`. It sends one request per fault and prints the status, who the gateway says answered, how long it took, how the stream ended and the text the user would see.

```js
const faults = ["none", "503", "error-event", "hang", "cut"];

for (const fault of faults) {
  const t0 = performance.now();
  let text = "", end = "no [DONE], no error", firstMs = null, status = "-", by = "-";
  try {
    const r = await fetch("http://127.0.0.1:9000", {
      method: "POST",
      body: JSON.stringify({ stream: true, fault }),
      signal: AbortSignal.timeout(3000),
    });
    status = r.status;
    by = r.headers.get("x-served-by") ?? "-";
    let buf = "";
    const dec = new TextDecoder();
    for await (const c of r.body) buf += dec.decode(c, { stream: true });
    for (const line of buf.split("\n\n")) {
      if (line === "data: [DONE]") { end = "[DONE]"; continue; }
      if (!line.startsWith("data: ")) continue;
      const j = JSON.parse(line.slice(6));
      if (j.error) end = `error: ${j.error.message}`;
      text += j.choices?.[0]?.delta?.content ?? "";
    }
  } catch (e) {
    end = e.name === "TimeoutError" ? "client gave up after 3 s" : `client error: ${e.message}`;
  }
  console.log(`${fault.padEnd(12)} ${String(status).padEnd(4)} ${by.padEnd(8)} ${String(Math.round(performance.now() - t0)).padStart(5)} ms  ${end}\n             "${text}"`);
}
```

Start the servers in one terminal, then a gateway in a second and the client in a third:

```bash
node upstreams.mjs
node gateway.mjs status   # then: splice, commit
node client.mjs
```

## Strategy 1: trust the status code

This is the failover most of us write first. If the response is not a 2xx, try the next upstream. Otherwise pipe the bytes through.

```text
none         -    -           62 ms  client error: fetch failed
             ""
503          200  backup     176 ms  [DONE]
             "Cordon it, drain it, then reboot."
error-event  200  primary      3 ms  error: engine crashed
             ""
hang         -    -         3005 ms  client gave up after 3 s
             ""
cut          200  primary     79 ms  no [DONE], no error
             "Drain the node "
```

It handles the 503 and misses the other three:

- **`error-event`** reaches the user as an empty answer, although a healthy backup was available.
- **`hang`** waits until the client gives up. In production that is whatever timeout your client happens to have.
- **`cut`** is the quiet one. The user gets "Drain the node" and the stream just ends. There is no error, and the only clue is that `[DONE]` never came. A client that does not check for it shows half an answer as a whole one.

## Strategy 2: restart on the backup

The tempting fix for `cut` is to carry on: the primary died, so ask the backup and keep writing to the same response. Here is that case in `splice` mode:

```text
cut          200  primary    192 ms  [DONE]
             "Drain the node Cordon it, drain it, then reboot."
```

Read the text again. The primary was saying "Drain the node before you reboot it". The user received "Drain the node Cordon it, drain it, then reboot."

Every health signal is green: status 200, a proper `[DONE]`, and `x-served-by: primary`, because that header left before the primary died. It is the worst result in the lab, because nothing downstream can detect it.

The backup did nothing wrong. It never saw the first three words, so it started its own answer from the beginning. With tool calls it is worse: a call's JSON arguments also arrive in pieces, and half of one model's arguments followed by all of another's is broken JSON if you are lucky.

You could send the partial text to the backup and ask it to continue. Some models support that, but you then own a new prompt, a different tokenizer and a join in the middle of a sentence. We would not do it silently.

## Strategy 3: commit at the first token

The rule behind the third mode is short: **you may switch upstreams until the client has received text, and never after.** So the gateway delays that moment. It opens the upstream, reads events and holds them. Only when real content or a tool call arrives does it send its own headers, release what it held and start piping.

```text
none         200  primary    191 ms  [DONE]
             "Drain the node before you reboot it."
503          200  backup     134 ms  [DONE]
             "Cordon it, drain it, then reboot."
error-event  200  backup     130 ms  [DONE]
             "Cordon it, drain it, then reboot."
hang         200  backup    1128 ms  [DONE]
             "Cordon it, drain it, then reboot."
cut          200  primary     65 ms  error: terminated
             "Drain the node "
```

Now `error-event` and `hang` both end in a complete answer from the backup, and `x-served-by` is true, because the header is written after we know who is answering.

`cut` still fails, and it should. The difference is that the client is told. It gets an explicit error event, so it can offer a retry or mark the answer as incomplete.

### Details that are easy to get wrong

**A role chunk is not a token.** Many servers open with a chunk that has a role and no text. Our fake servers do too. If you commit on the first chunk instead of the first content, a model that stalls right after that chunk has already locked you in.

**Events do not line up with chunks.** One read can hold half an event or three of them. `events()` buffers until it sees the blank line, and `TextDecoder` with `stream: true` does the same for characters split across reads.

**Abort the loser.** Without `ctl.abort()`, a primary that was only slow may keep generating an answer nobody will read, on your GPU or on your bill.

**The time limit is a product decision.** The hang case took just over a second because `FIRST_TOKEN_MS` is 1000. A long prompt on a busy GPU, or a reasoning model that thinks before it writes, can be healthy and slower than that. Set the limit from your own time-to-first-token numbers, per model. Too low, and you will send traffic away from a primary that was fine, exactly when it is busiest.

## Doesn't my proxy already do this?

Partly, and it is worth knowing where it stops. nginx's documentation for `proxy_next_upstream`, [quoted in the Gateway API retries proposal](https://gateway-api.sigs.k8s.io/geps/gep-1731/), says that passing a request to the next server is only possible if nothing has been sent to the client yet.

Envoy's `per_try_timeout` has a related limit. Its [timeouts guide](https://www.envoyproxy.io/docs/envoy/latest/faq/configuration/timeouts) says it only applies until the response starts, which is normally when the upstream sends its response headers. For a stream that sends `200` and then goes quiet, that timer has already done its job. The same page lists a default route timeout of 15 seconds and says to set it to 0 for streaming, so check that as well before you blame the model.

A generic proxy sees headers and bytes. Knowing that a chunk has a role but no text takes something that understands the payload, which is why this logic belongs in an LLM-aware gateway or in your own service.

## What to measure

Once a `200` can mean four different things, count the endings instead of the statuses:

- streams that ended with `[DONE]`
- streams that ended with an error after the first token
- failovers before the first token, by reason (status, error event, timeout)
- time to first token, per upstream

The second number is easy to miss, because every one of those requests is logged as a `200`.

## Simpler is also fine

You don't always need strategy 3. We work on [Appmo](https://appmo.com/developers), which has an OpenAI-compatible API, and today our gateway makes the simpler choice: a non-streaming request can move to a model from another provider when the first one fails (send `fallbacks: false` to turn that off), while a streaming request stays on the model it started with. A whole response can be checked before it is sent. A stream cannot, so not switching is a reasonable default until you have built the holding step.

Whichever you pick, avoid the middle option, the one that keeps the stream alive at any price. An error is something a client can act on. Two half-answers joined together look like success.

*This post and the lab were written with AI assistance. The output above is from running the listed code on Node.js 24; your timings will differ a little.*
