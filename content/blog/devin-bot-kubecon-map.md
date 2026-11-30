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

In about three days it went through 435 recordings, wrote five timestamped moments for each one, and built a website that groups them by theme. Every moment links straight to that point in the recording.

The map is free and unofficial: [saiyam1814.github.io/kubecon-na-2026](https://saiyam1814.github.io/kubecon-na-2026/). If you prefer video, I walk through the whole thing [on YouTube](https://youtu.be/Th2ntxwM2WI).

## What is a Devin Bot?

A normal agent session is one request and one piece of work. A Devin Bot is different: you give it an outcome and it owns it. You don't say "fix the checkout button", you say "own checkout", and it keeps going until that is done.

In practice, a Bot:

- plans the work and starts its own sessions, each with its own machine
- can wake up on a schedule or when something happens in your tools
- saves what it learns to its memory
- puts anything that needs you, like a decision or a pull request to review, in one list

## How I set it up

Setting it up took a few minutes. I created a bot, named it KubeCon Watcher, and wrote its rules into the Instructions field:

- every point needs a timestamp
- one talk in ten gets checked again against its transcript
- what a speaker said stays "the speaker said" and is never stated as a fact
- no grading of speakers or talks
- transcripts are never committed, and every change comes as a pull request

Then I sent one message:

> You own the KubeCon NA 2026 map: one page that covers every recorded talk, with the best moments timestamped, so people know what to watch.

It replied "On it."

![The KubeCon Watcher chat in Devin. My message gives the bot its outcome, and the bot answers: On it, the keynotes and Platform Engineering Day first, in saiyam1814/kubecon-na-2026-map.](/img/blog/devin-bot-kubecon-map/01-on-it.jpg)

## What it did

- **It split the work.** It broke the talks into batches of about 10 and ran several sessions at once.
- **It worked around YouTube.** YouTube blocked caption downloads from its machines. It didn't ask for my YouTube login, because that could get my account flagged. It transcribed the audio itself instead, and later pulled the captions through Apify.
- **It stopped when asked.** After the first 62 talks it paused for a check-in, as its instructions said, and carried on once I said yes.
- **It took feedback.** When its sessions saved the data in different shapes, I asked for one schema. It wrote one, added a test that every pull request has to pass, and converted every batch.

![The bot explains that YouTube still blocks captions on its machines, that asking for my YouTube sign-in could get my account flagged, and that transcribing the audio itself works at about 2 minutes per talk.](/img/blog/devin-bot-kubecon-map/02-youtube-blocked.jpg)

## What it built

The map does one job: help you find a talk worth watching in a couple of minutes.

- 435 recordings, each with a short summary and five timestamped moments
- an island map of 11 themes, where bigger islands mean more talks
- a short route for each role (platform engineer, SRE, AI infrastructure) that takes under 30 minutes
- topic guides, a technology atlas, and filters for track, theme, technology, level and more
- a static site with no tracking that works on phones

The home page starts with the counts and a short route for each role. If you only have 30 minutes, pick your role and follow the four stops.

![The home page of the KubeCon NA 2026 Map: 435 talks, 27 tracks and 11 themes, then short routes for a platform engineer, an SRE and AI infrastructure, each four stops long.](/img/blog/devin-bot-kubecon-map/05-home.jpg)

Below that is the map itself. Each island is a theme, each dot is a talk, and the dot's color is its track. AI agents and automation is the biggest island, with 64 talks.

![The top row of the island map, 435 dots across 11 islands. AI agents and automation is the largest island with 64 talks, next to Accelerators and workload scheduling with 49 and AI inference and serving with 37.](/img/blog/devin-bot-kubecon-map/06-island-map.jpg)

Hover over a dot to preview the talk, click it to open the talk page. This is the part that saves time: a short summary, a line on who should watch it, and five moments that open the recording at that exact second.

![The talk page for Agent Substrate: Open Layers for Agentic Systems, with a summary, a "Watch this if" note, five timestamped key points from 1:29 to 5:44, and the projects and tools mentioned.](/img/blog/devin-bot-kubecon-map/07-talk-page.jpg)

It works on a phone too.

![The map on a phone: the home page, the island map and the key points of a talk.](/img/blog/devin-bot-kubecon-map/08-phones.jpg)

The map is unofficial and not affiliated with CNCF or the Linux Foundation. Talks and recordings belong to their speakers and CNCF.

*Disclosure: I'm part of the Devin ambassador program.*
