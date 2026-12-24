---
title: "Test a WebSocket drain without restarting Chrome"
seoTitle: "Test a WebSocket drain and reconnect to Chrome"
seoDescription: "Use two local WebSocket gateways and one Chrome process to test a graceful drain, reconnect to the same tab, and check the result of an interrupted command."
datePublished: 2026-12-15T15:55:00.000Z
slug: test-a-websocket-drain-without-restarting-chrome
author: zuch-huang
tags: ["devops", "networking", "browser-automation"]
---

A gateway can stop taking new WebSocket connections while established clients still get work done. I wanted one test that answered three questions. Does the old connection still answer? Can a replacement connection find the original Chrome tab? Does an interrupted command need to run again?

Kubesimplify's [EndpointSlices guide](https://blog.kubesimplify.com/how-kubernetes-endpointslices-actually-work-and-why-endpoints-had-to-die) explains the distinction between readiness and termination. This exercise checks the behavior from the client's side. Two loopback gateways forward messages to one Chrome process. I put the first gateway into drain mode and then switched the client to the second gateway. The browser stays up throughout.

## What to check from the client

| Moment | Observation in the lab |
| --- | --- |
| Drain begins | The existing client still receives a reply to a read. A new upgrade to the old gateway receives HTTP 503. |
| Drain reaches the cutoff | The old connection closes with WebSocket code 1012. One command was in flight when it closed. |
| Replacement connection opens | The original tab has the same target ID, title and URL. The browser also shows the result of the command whose reply the client never received. |

HTTP 503 and WebSocket 1012 come from the fixture. Use [the close code reference](https://developer.mozilla.org/en-US/docs/Web/API/CloseEvent/code) to interpret the status your own gateway uses. In this test, a distinct data URL is the marker that lets the newly connected client identify the interrupted action.

## Run the two-gateway fixture

Install Node.js 24 and Chrome. In an empty directory install the one dependency, then save the JavaScript block below as `release-lab.mjs`. I ran it with Node.js v24.23.0, `ws` 8.22.0, and Chrome 159.0.8154.59 on macOS.

```bash
npm install ws@8.22.0
node release-lab.mjs
```

Set `CHROME_BIN` to your Chrome executable if the default macOS path differs, for example `CHROME_BIN=/usr/bin/google-chrome node release-lab.mjs` on Linux. The script uses a temporary profile. The listeners bind to loopback, and the test pages are `data:` URLs.

```js
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import WebSocket, { WebSocketServer } from 'ws';

const chromeExecutable = process.env.CHROME_BIN ??
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const profile = await mkdtemp(join(tmpdir(), 'gateway-drain-'));
const chrome = spawn(chromeExecutable, [
  '--headless', '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1',
  '--user-data-dir=' + profile, '--no-first-run', '--no-default-browser-check', 'about:blank',
], { stdio: 'ignore' });
const chromeExited = new Promise(resolve => chrome.once('close', resolve));
let chromeError;
chrome.on('error', error => { chromeError = error; });

async function gateway(backendUrl) {
  const http = createServer();
  const sockets = new WebSocketServer({ noServer: true });
  const upstreams = new Set();
  let draining = false;
  let lastReplyId;
  http.on('upgrade', (request, socket, head) => {
    if (draining) {
      socket.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
      return;
    }
    sockets.handleUpgrade(request, socket, head, client => {
      const upstream = new WebSocket(backendUrl, { handshakeTimeout: 3000 });
      upstreams.add(upstream);
      client.on('message', (data, binary) => {
        if (upstream.readyState === WebSocket.CONNECTING) {
          upstream.once('open', () => upstream.send(data, { binary }));
        } else if (upstream.readyState === WebSocket.OPEN) {
          upstream.send(data, { binary });
        }
      });
      upstream.on('message', (data, binary) => {
        if (client.readyState !== WebSocket.OPEN) return;
        if (lastReplyId !== undefined && JSON.parse(data.toString()).id === lastReplyId) {
          // Simulate a deadline between Chrome's reply and its delivery to the client.
          client.close(1012, 'Gateway restarting');
          return;
        }
        client.send(data, { binary });
      });
      client.on('close', () => upstream.terminate());
      client.on('error', () => upstream.terminate());
      upstream.on('close', () => {
        upstreams.delete(upstream);
        client.close();
      });
      upstream.on('error', () => client.terminate());
    });
  });
  http.listen(0, '127.0.0.1');
  await once(http, 'listening', { signal: AbortSignal.timeout(3000) });
  return {
    url: 'ws://127.0.0.1:' + http.address().port,
    beginDrain() { draining = true; },
    endDrainWhenChromeReplies(id) { lastReplyId = id; },
    async stop() {
      for (const client of sockets.clients) client.terminate();
      for (const upstream of upstreams) upstream.terminate();
      await Promise.all([
        new Promise(resolve => http.close(resolve)),
        new Promise(resolve => sockets.close(resolve)),
      ]);
    },
  };
}

async function open(url) {
  const socket = new WebSocket(url, { handshakeTimeout: 3000 });
  await once(socket, 'open', { signal: AbortSignal.timeout(3000) });
  return socket;
}

let nextCommandId = 0;
function cdp(socket, method, params) {
  const id = ++nextCommandId;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => finish(new Error('Timed out: ' + method)), 3000);
    function finish(error, result) {
      clearTimeout(timer);
      socket.off('message', onMessage);
      socket.off('close', onClose);
      if (error) reject(error);
      else resolve(result);
    }
    function onMessage(data) {
      const reply = JSON.parse(data);
      if (reply.id !== id) return;
      if (reply.error) finish(new Error(reply.error.message));
      else finish(null, reply.result);
    }
    function onClose(code) {
      finish(new Error('Socket closed before command reply: ' + code));
    }
    socket.on('message', onMessage);
    socket.once('close', onClose);
    socket.send(JSON.stringify({ id, method, params }), error => {
      if (error) finish(error);
    });
  });
}

function rejectedUpgradeStatus(url) {
  return new Promise((resolve, reject) => {
    const attempt = new WebSocket(url, { handshakeTimeout: 3000 });
    attempt.on('error', reject);
    attempt.once('open', () => {
      attempt.close();
      reject(new Error('Draining gateway unexpectedly accepted a new client'));
    });
    attempt.once('unexpected-response', (request, response) => {
      const status = response.statusCode;
      response.resume();
      request.destroy();
      resolve(status);
    });
  });
}

const proxies = [];
try {
  let portFile;
  for (let attempt = 0; !portFile && attempt < 80; attempt += 1) {
    if (chromeError) throw chromeError;
    portFile = await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => null);
    if (!portFile) await delay(100);
  }
  assert(portFile, 'Chrome did not start');
  const [port, path] = portFile.split('\n');
  const backendUrl = 'ws://127.0.0.1:' + port + path;
  proxies.push(await gateway(backendUrl));
  proxies.push(await gateway(backendUrl));
  const [oldGateway, replacement] = proxies;
  const client = await open(oldGateway.url);
  const title = 'Personal Chrome drain fixture';
  const url = 'data:text/html,' + encodeURIComponent('<title>' + title + '</title>');
  const { targetId } = await cdp(client, 'Target.createTarget', { url });
  const target = async socket => (await cdp(socket, 'Target.getTargets'))
    .targetInfos.find(candidate => candidate.targetId === targetId);
  let before;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    before = await target(client);
    if (before?.title === title) break;
    await delay(100);
  }
  assert.equal(before?.title, title);

  oldGateway.beginDrain();
  const { product } = await cdp(client, 'Browser.getVersion');
  assert.match(product, /Chrome/);
  const rejectedStatus = await rejectedUpgradeStatus(oldGateway.url);
  assert.equal(rejectedStatus, 503);

  const closing = once(client, 'close', { signal: AbortSignal.timeout(3000) });
  const unfinishedUrl = 'data:text/html,' + encodeURIComponent('<title>Reply-loss marker</title>');
  oldGateway.endDrainWhenChromeReplies(nextCommandId + 1);
  await assert.rejects(cdp(client, 'Target.createTarget', { url: unfinishedUrl }), /before command reply: 1012/);
  const [closeCode, reason] = await closing;
  assert.equal(closeCode, 1012);
  const replacementClient = await open(replacement.url);
  const after = await target(replacementClient);
  assert.equal(after?.targetId, targetId);
  assert.equal(after?.title, title);
  assert.equal(after?.url, before.url);
  const { targetInfos } = await cdp(replacementClient, 'Target.getTargets');
  assert.equal(targetInfos.filter(tab => tab.url === unfinishedUrl).length, 1);
  console.log(JSON.stringify({
    scope: 'Local, disposable Chrome and two loopback WebSocket gateways',
    product,
    existingConnectionAnsweredWhileDraining: true,
    newConnectionStatusOnDrainingGateway: rejectedStatus,
    deadlineCloseCode: closeCode,
    deadlineCloseReason: reason.toString(),
    replacementGatewayConnectionSucceeded: true,
    sameTabTargetAndTitle: true,
    clientSawReplyForInterruptedCreate: false,
    interruptedCreateAppearedExactlyOnce: true,
  }, null, 2));
} finally {
  await Promise.all(proxies.map(proxy => proxy.stop()));
  chrome.kill();
  await chromeExited;
  await rm(profile, { recursive: true, force: true, maxRetries: 4, retryDelay: 120 });
}
```

The JSON output records HTTP `503`, WebSocket `1012`, `sameTabTargetAndTitle: true`, `clientSawReplyForInterruptedCreate: false`, and `interruptedCreateAppearedExactlyOnce: true`. Every field follows an assertion. A failing observation exits with a nonzero status.

## Read the affected state before deciding whether to retry

The first gateway drops the reply to one `Target.createTarget` command and closes the socket. The replacement client looks up targets in the same browser and finds one page with that command's distinct marker. The action had taken effect by the time the connection dropped. Replaying the create at that point would open another page.

For a browser task that changes something important, write down what successful completion should look like before sending the action. On reconnect, use a read to look for that outcome before repeating a click or submit. Prefer a durable confirmation from the application, such as an order or job reference, when the application offers one. A data URL is enough for this lab because Chrome owns the state we are checking. Repeat the same client checks against your deployment to see where your gateway actually stops admission, closes sockets and directs reconnects.

I work on [Cloudbrowser’s saved virtual browser](https://cloudbrowser.tv/virtual-browser). The use case that motivated the test is handing a running personal Chrome from a person to a tool and being able to find the same tab after a connection drops. This fixture uses local Chrome throughout. I used Codex to assist with drafting and test execution.
