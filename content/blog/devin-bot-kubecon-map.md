---
title: "I Made a Devin Bot Build a Map of KubeCon NA 2026"
seoTitle: "I Made a Devin Bot Build a Map of KubeCon NA 2026"
seoDescription: "I gave a Devin Bot one outcome: own the KubeCon map. It went through 435 recordings, wrote timestamped notes for each, and built a free, unofficial map grouped by theme."
datePublished: 2026-11-30T00:00:00.000Z
slug: devin-bot-kubecon-map
author: saiyam-pathak
tags: ["devin", "ai-agents", "kubecon", "cncf", "kubernetes"]
cover: /img/blog/devin-bot-kubecon-map/cover.png
---

KubeCon NA 2026 put more than 400 recordings on YouTube. Nobody has time to watch all of that, so I didn't. I gave the job to a Devin Bot.

By the end of the first day it had gone through 160 talks, written five timestamped moments for each one, and built a website that groups them by theme. Three days later it had mapped 435 recordings. Every moment links straight to that point in the recording.

The map is free and unofficial: [saiyam1814.github.io/kubecon-na-2026](https://saiyam1814.github.io/kubecon-na-2026/). If you prefer video, I walk through the whole thing [on YouTube](https://youtu.be/Th2ntxwM2WI).

This post covers how it works, what it built, and what I would do differently.

## What is a Devin Bot?

A normal agent session is one request and one piece of work. A Devin Bot is different: you give it an outcome and it owns it. You don't say "fix the checkout button", you say "own checkout", and it keeps going until that is done.

In practice, a Bot:

- plans the work and starts its own sessions, each with its own machine
- can wake up on a schedule or when something happens in your tools
- saves what it learns to its memory
- puts anything that needs you, like a decision or a pull request to review, in one list

## The setup

Setting it up took a few minutes. I created a bot, named it KubeCon Watcher, and wrote its rules into the Instructions field. These are the rules that mattered:

- every point needs a timestamp
- one talk in ten gets checked again against its transcript
- what a speaker said stays "the speaker said" and is never stated as a fact
- no grading of speakers or talks
- transcripts are never committed, and nothing goes public without my review

I also set its extra (on-demand) spending to $0, so it could only use the credits already in my plan. Then I sent one message:

> You own the KubeCon NA 2026 map: one page that covers every recorded talk, with the best moments timestamped, so people know what to watch.

It replied "On it."

![The KubeCon Watcher chat in Devin. My message gives the bot its outcome, and the bot answers: On it, the keynotes and Platform Engineering Day first, in saiyam1814/kubecon-na-2026-map.](/img/blog/devin-bot-kubecon-map/01-on-it.jpg)

## What it did on its own

The interesting part is what happened next, without me.

**It split the work.** It broke the first 62 talks into batches of about 10 and ran the sessions in parallel.

**It worked around YouTube.** YouTube blocked caption downloads from its machines. It didn't keep retrying, and it didn't ask for my YouTube login, because that could get my account flagged. Instead it downloaded the audio, installed Whisper, tested it on a short clip, and transcribed each talk itself, in about two minutes per talk.

![The bot explains that YouTube still blocks captions on its machines, that asking for my YouTube sign-in could get my account flagged, and that transcribing the audio itself works at about 2 minutes per talk.](/img/blog/devin-bot-kubecon-map/02-youtube-blocked.jpg)

**It stopped when asked.** After the first 62 talks it paused for a credit check, as its instructions said, and carried on once I said yes.

**It fixed its own merge conflicts.** When two of its pull requests clashed after I merged others, it resolved them before I got to it.

## Where I had to step in

It was not all hands off. When I checked the first 30 talks, every one was a real video and every timestamp was inside its recording. But sessions running in parallel had used different JSON shapes, and some talks had no summary.

I asked for one schema. The bot wrote the schema, added a test that fails on any talk that doesn't match, added a CI check for every pull request, and converted every batch.

![The bot confirms the schema is done: a SCHEMA.md, a schema file and a test that fails on any talk that doesn't match, and all 41 talks so far pass it.](/img/blog/devin-bot-kubecon-map/03-schema.jpg)

That was the biggest lesson. The bot is fast, but the rules you write at the start decide the quality. Spell out the data format on day one.

## What it built

- 435 recordings mapped, with 2,175 timestamped moments
- 11 themes on an island map, where bigger islands mean more talks
- a page per talk with a summary, five key moments and the projects mentioned
- four topic guides, and a short route for each role (platform engineer, SRE, AI infrastructure) that takes under 30 minutes
- a technology atlas with 1,103 projects, tools and technologies
- filters for track, theme, technology, demo, length, level and session type
- the most mentioned projects: Kubernetes in 357 talks, then MCP (Model Context Protocol) in 69, OpenTelemetry in 65 and Helm in 61
- a static site with no tracking that works on phones

The home page starts with the counts and a short route for each role. Below that are the topic guides, a search box and the filters.

![The home page of the KubeCon NA 2026 Map: 435 talks, 27 tracks and 11 themes, then short routes for a platform engineer, an SRE and AI infrastructure, each four stops long.](/img/blog/devin-bot-kubecon-map/05-home.jpg)

Below that is the map itself. Each island is a theme, each dot is a talk, and the dot's color is its track. AI agents and automation is the biggest island, with 64 talks.

![The top row of the island map, 435 dots across 11 islands. AI agents and automation is the largest island with 64 talks, next to Accelerators and workload scheduling with 49 and AI inference and serving with 37.](/img/blog/devin-bot-kubecon-map/06-island-map.jpg)

Hover over a dot to preview the talk, click it to open the talk page. This is the part that saves time: a short summary, a line on who should watch it, and five moments that open the recording at that exact second.

![The talk page for Agent Substrate: Open Layers for Agentic Systems, with a summary, a "Watch this if" note, five timestamped key points from 1:29 to 5:44, and the projects and tools mentioned.](/img/blog/devin-bot-kubecon-map/07-talk-page.jpg)

It works on a phone too.

![The map on a phone: the home page, the island map and the key points of a talk.](/img/blog/devin-bot-kubecon-map/08-phones.jpg)

Most of this came after the first day. CNCF uploaded 280 more recordings, and I let the bot keep going. YouTube still blocked its machines, so for the later batches it pulled the captions through Apify. It opened 73 pull requests in all, and once its tests were solid I let it merge its own.

## What it cost

The first 160 talks and the website came out of the quota already in my Devin Max plan, with $0 extra.

Later I raised its on-demand cap to $1,000. Once the plan's quota ran out, the other 275 recordings and the new features used $134.90 of on-demand credit. That number is Devin only, without the Apify caption pulls.

## Before you try this yourself

1. **Give it an outcome, not a task list.** "Own the KubeCon map" worked better than any step-by-step plan I could have written.
2. **Write the trust rules first.** Timestamps, no grading, and a clear line between what a speaker said and what is a fact.
3. **Define the data format before the first batch**, not after.
4. **Review its early pull requests.** Once the tests are solid, you can let it merge on its own.

The map is unofficial and not affiliated with CNCF or the Linux Foundation. Talks and recordings belong to their speakers and CNCF.

*Disclosure: I'm part of the Devin ambassador program.*
