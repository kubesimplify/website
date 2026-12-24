#!/usr/bin/env node
/**
 * Generate the public kubesimplify/roadmaps repo content from
 * content/learning-paths.json, the same source of truth as /learn.
 *
 *   node scripts/generate-roadmaps-repo.mjs <output-dir>
 *
 * Flow: run this, then commit + push the output dir (a clone of
 * github.com/kubesimplify/roadmaps). Site and repo never drift because
 * both render the same JSON.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const OUT = process.argv[2] ? resolve(process.argv[2]) : null;
if (!OUT) {
  console.error('usage: node scripts/generate-roadmaps-repo.mjs <output-dir>');
  process.exit(1);
}
mkdirSync(OUT, { recursive: true });

const { paths } = JSON.parse(readFileSync(join(ROOT, 'content', 'learning-paths.json'), 'utf8'));
const SITE = 'https://kubesimplify.com';
const BLOG = 'https://blog.kubesimplify.com';

const ICON = { blog: '📖', video: '▶️', workshop: '🎓', playlist: '📺', book: '📕', lab: '⌨️', product: '🧩', tool: '🧩', path: '🗺️', doc: '📚' };

function stepLine(step) {
  if (step.planned) {
    return `- [ ] 🚧 ${step.title} *(guide coming: [get notified](${SITE}/#newsletter))*`;
  }
  let href = null;
  let icon = '📖';
  if (step.blog) { href = `${BLOG}/${step.blog}`; icon = ICON.blog; }
  else if (step.video) { href = step.video; icon = ICON.video; }
  else if (step.workshop) { href = step.workshop; icon = ICON.workshop; }
  else if (step.playlist) { href = step.playlist; icon = ICON.playlist; }
  else if (step.book) { href = step.book; icon = ICON.book; }
  else if (step.lab) { href = step.lab; icon = ICON.lab; }
  else if (step.tool) { href = step.tool; icon = ICON.tool; }
  else if (step.product) { href = `${SITE}/products/${step.product}`; icon = ICON.product; }
  else if (step.path) { href = `${SITE}/learn/${step.path}`; icon = ICON.path; }
  else if (step.doc) { href = step.doc; icon = ICON.doc; }
  if (!href) throw new Error(`No resource link: ${step.title}`);
  return `- [ ] ${icon} [${step.title}](${href})${step.doc ? ' *(primary reference)*' : ''}${step.note ? ` — ${step.note}` : ''}`;
}

function pathMarkdown(p) {
  const total = p.stages.reduce((n, s) => n + s.steps.length, 0);
  const planned = p.stages.reduce((n, s) => n + s.steps.filter((x) => x.planned).length, 0);
  const docs = p.stages.reduce((n, s) => n + s.steps.filter((x) => x.doc).length, 0);
  const lines = [
    `# ${p.emoji} ${p.name}`,
    '',
    `**${p.level}** · ${p.stages.length} stages · ${total - planned} resources · ${docs} primary references · self-paced`,
    '',
    `> ${p.description}`,
    '>',
    `> **Track your progress interactively** (checkpoints, missions, and a progress bar that remembers) at [kubesimplify.com/learn/${p.slug}](${SITE}/learn/${p.slug})`,
    '',
    'This is a self-paced roadmap: each stage has a mission and an artifact you can use to verify your learning. The roadmap is free to read; external accounts, hardware or cloud services may have separate requirements.',
    '',
    '## Who is this for?',
    '',
    p.audience,
    '',
    '## Before you begin',
    '',
    ...p.prerequisites.map((item) => `- ${item}`),
    '',
    '## Build this as you go',
    '',
    p.capstone,
    '',
  ];
  p.stages.forEach((stage, i) => {
    lines.push(`## ${i + 1}. ${stage.title}`, '');
    if (stage.intro) lines.push(`*${stage.intro}*`, '');
    for (const step of stage.steps) lines.push(stepLine(step));
    lines.push(
      '',
      `> **✓ Checkpoint, you can now:** ${stage.outcome}`,
      '>',
      `> **⚡ Prove it:** ${stage.mission}`,
      '>',
      `> **Evidence to keep:** ${stage.evidence}`,
      '',
    );
  });
  lines.push(
    '---',
    '',
    `Maintained by [Kubesimplify](${SITE}) · [Blog](${BLOG}) · [YouTube](https://www.youtube.com/@kubesimplify) · [Hands-on labs](https://killercoda.com/saiyampathak)`,
    '',
    `Found a gap or a better resource of ours to slot in? [Open an issue](https://github.com/kubesimplify/roadmaps/issues).`,
    '',
  );
  return lines.join('\n');
}

const order = paths.map((p) => p.slug);
const fileFor = Object.fromEntries(order.map((slug) => [slug, slug === 'ai-infra' ? 'ai-infrastructure.md' : `${slug}.md`]));

for (const slug of order) {
  const p = paths.find((x) => x.slug === slug);
  writeFileSync(join(OUT, fileFor[slug]), pathMarkdown(p));
}

const totals = order.map((slug) => {
  const p = paths.find((x) => x.slug === slug);
  const total = p.stages.reduce((n, s) => n + s.steps.length, 0);
  const planned = p.stages.reduce((n, s) => n + s.steps.filter((x) => x.planned).length, 0);
  const docs = p.stages.reduce((n, s) => n + s.steps.filter((x) => x.doc).length, 0);
  return { p, total, planned, docs };
});

const readme = `# Cloud Native Journeys

### Don't just learn it. Prove it.

Free learning journeys for **Kubernetes, Docker, DevOps, AI infrastructure, and forward deployed engineering**. Curated practitioner material, primary references and hands-on challenges.

Each stage includes a checkpoint, a hands-on mission and concrete evidence to keep. Build the suggested capstone as you learn.

| Journey | Level | Stages | Resources | Primary references |
|---|---|---|---|---|
${totals.map(({ p, total, planned, docs }) => `| ${p.emoji} [${p.name}](${fileFor[p.slug]}) | ${p.level} | ${p.stages.length} | ${total - planned} | ${docs} |`).join('\n')}

**Prefer progress tracking?** The same journeys live at [kubesimplify.com/learn](https://kubesimplify.com/learn) with checkboxes that remember where you left off.

## Why this is different

- **Missions, not trivia.** Produce evidence in your own sandbox; the checklist is not a certification or employment promise.
- **Practitioners and primary sources.** Kubesimplify tutorials, upstream documentation and tools are identified separately. Check versions and prerequisites.
- **Accessible roadmaps.** The roadmaps are free to read. External accounts, optional cloud services or specialized hardware may have separate requirements.
- **Evidence-first progression.** Every stage defines the result to demonstrate and artifact to retain.

## Contributing

Spot a gap, a stale resource, or a better ordering? [Open an issue](https://github.com/kubesimplify/roadmaps/issues). The journeys are generated from the same source that powers the website, so regenerate these files from the website source after accepted changes.

## License

Content is [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Attribution: Kubesimplify (kubesimplify.com).
`;
writeFileSync(join(OUT, 'README.md'), readme);
console.log(`Wrote README + ${order.length} journeys to ${OUT}`);
