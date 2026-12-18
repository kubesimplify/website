// Excalidraw-style cover and diagrams for the "Beyond the one-line demo" article.
// Sketch helpers shared with scripts/gen-hami-diagrams.mjs.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

let seed = 42;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const jitter = (amount) => (random() - 0.5) * amount * 2;

const COLORS = {
  ink: '#172033',
  muted: '#5c677d',
  green: { stroke: '#5d8f00', fill: '#d8f5a2' },
  blue: { stroke: '#1971c2', fill: '#a5d8ff' },
  violet: { stroke: '#862e9c', fill: '#eebefa' },
  orange: { stroke: '#d9480f', fill: '#ffd8a8' },
  red: { stroke: '#c92a2a', fill: '#ffc9c9' },
  teal: { stroke: '#087f5b', fill: '#b2f2bb' },
  gray: { stroke: '#495057', fill: '#e9ecef' },
};

const FONT = 'Chalkboard SE, Comic Sans MS, sans-serif';

function roughLine(x1, y1, x2, y2, amount = 1.8) {
  const middleX = (x1 + x2) / 2 + jitter(amount * 1.5);
  const middleY = (y1 + y2) / 2 + jitter(amount * 1.5);
  return `M ${(x1 + jitter(amount)).toFixed(1)} ${(y1 + jitter(amount)).toFixed(1)} Q ${middleX.toFixed(1)} ${middleY.toFixed(1)} ${(x2 + jitter(amount)).toFixed(1)} ${(y2 + jitter(amount)).toFixed(1)}`;
}

class Sketch {
  constructor(width, height, background = '#ffffff') {
    this.width = width;
    this.height = height;
    this.background = background;
    this.parts = [];
    this.defs = [];
    this.clipId = 0;
  }

  add(value) {
    this.parts.push(value);
  }

  rect(x, y, width, height, options = {}) {
    const {
      stroke = COLORS.ink,
      fill,
      strokeWidth = 2.4,
      dashed = false,
      hachure = true,
      radius = 7,
    } = options;

    if (fill) {
      if (hachure) {
        // Hatch lines are clipped in math rather than with an SVG clipPath so
        // the file renders identically in renderers without clipPath support.
        const hatch = [];
        for (let offset = -height; offset < width; offset += 11) {
          const tMin = Math.max(0, -offset / height);
          const tMax = Math.min(1, (width - offset) / height);
          if (tMax - tMin < 0.05) continue;
          const x1 = x + offset + height * tMin;
          const y1 = y + height - height * tMin;
          const x2 = x + offset + height * tMax;
          const y2 = y + height - height * tMax;
          hatch.push(roughLine(x1, y1, x2, y2, 1));
        }
        this.add(`<path d="${hatch.join(' ')}" stroke="${fill}" stroke-width="2.5" opacity="0.58" fill="none" stroke-linecap="round"/>`);
      } else {
        this.add(`<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" fill="${fill}" fill-opacity="0.62"/>`);
      }
    }

    const points = [[x, y], [x + width, y], [x + width, y + height], [x, y + height]];
    for (let pass = 0; pass < 2; pass += 1) {
      const path = points.map((point, index) => {
        const next = points[(index + 1) % points.length];
        return roughLine(point[0], point[1], next[0], next[1], pass === 0 ? 2 : 1.2);
      }).join(' ');
      this.add(`<path d="${path}" stroke="${stroke}" stroke-width="${pass === 0 ? strokeWidth : strokeWidth * 0.55}" opacity="${pass === 0 ? 1 : 0.55}" fill="none" stroke-linecap="round"${dashed ? ' stroke-dasharray="9 8"' : ''}/>`);
    }
  }

  line(x1, y1, x2, y2, options = {}) {
    const { stroke = COLORS.ink, strokeWidth = 2.4, dashed = false } = options;
    this.add(`<path d="${roughLine(x1, y1, x2, y2)}" stroke="${stroke}" stroke-width="${strokeWidth}" fill="none" stroke-linecap="round"${dashed ? ' stroke-dasharray="8 8"' : ''}/>`);
  }

  arrow(x1, y1, x2, y2, options = {}) {
    const { stroke = COLORS.ink, strokeWidth = 2.6, dashed = false } = options;
    this.line(x1, y1, x2, y2, { stroke, strokeWidth, dashed });
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const length = 14;
    for (const offset of [Math.PI * 0.82, -Math.PI * 0.82]) {
      this.line(
        x2,
        y2,
        x2 + length * Math.cos(angle + offset),
        y2 + length * Math.sin(angle + offset),
        { stroke, strokeWidth }
      );
    }
  }

  text(x, y, value, options = {}) {
    const {
      size = 22,
      color = COLORS.ink,
      anchor = 'middle',
      weight = 500,
      family = FONT,
    } = options;
    const safe = String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    this.add(`<text x="${x}" y="${y}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="${anchor}">${safe}</text>`);
  }

  lines(x, y, values, options = {}) {
    const lineHeight = (options.size || 22) * (options.lineHeight || 1.28);
    values.forEach((value, index) => this.text(x, y + index * lineHeight, value, options));
  }

  save(path) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${this.width}" height="${this.height}" viewBox="0 0 ${this.width} ${this.height}">
<defs>${this.defs.join('')}</defs>
<rect width="${this.width}" height="${this.height}" fill="${this.background}"/>
${this.parts.join('\n')}
</svg>`;
    writeFileSync(path, svg);
  }
}

const MONO = 'Menlo, Monaco, Consolas, monospace';

const output = process.argv[2] || '.';
mkdirSync(output, { recursive: true });

// Cover: a dedicated social-card aspect ratio, not a copy of an inline diagram.
{
  const sketch = new Sketch(1200, 630, '#f8fafc');
  sketch.text(64, 68, 'KUBESIMPLIFY · LOCAL LLMS', { size: 19, anchor: 'start', weight: 800, color: COLORS.green.stroke });
  sketch.lines(64, 158, ['Beyond the', 'one-line demo'], { size: 52, anchor: 'start', weight: 800, lineHeight: 1.12 });
  sketch.lines(64, 292, ['Seven lessons from running local LLMs,', 'with the numbers from a live race on a real GPU.'], { size: 22, anchor: 'start', color: COLORS.muted, lineHeight: 1.38 });

  sketch.rect(70, 407, 515, 112, { stroke: COLORS.blue.stroke, fill: COLORS.blue.fill });
  sketch.text(327, 451, '$ ollama run qwen2.5:3b', { size: 24, weight: 800, color: COLORS.blue.stroke, family: MONO });
  sketch.text(327, 490, 'the demo is one line · the rest is seven decisions', { size: 18, color: COLORS.muted });

  sketch.rect(720, 95, 390, 420, { stroke: COLORS.gray.stroke, fill: COLORS.gray.fill, strokeWidth: 3 });
  sketch.text(915, 138, 'seven questions', { size: 26, weight: 800 });
  const questions = ['1 · why local', '2 · which model', '3 · what precision', '4 · which runtime', '5 · how much memory', '6 · what to measure', '7 · when to scale out'];
  const palette = [COLORS.green, COLORS.blue, COLORS.orange, COLORS.violet, COLORS.teal, COLORS.red, COLORS.green];
  questions.forEach((question, index) => {
    const y = 162 + index * 48;
    sketch.rect(760, y, 310, 38, { stroke: palette[index].stroke, fill: '#ffffff', hachure: false });
    sketch.text(915, y + 26, question, { size: 19, weight: 700, color: palette[index].stroke });
  });

  sketch.text(64, 588, 'Open Source Summit Japan 2026 · the talk, written up', { size: 18, anchor: 'start', weight: 700, color: COLORS.orange.stroke });
  sketch.text(1136, 588, 'blog.kubesimplify.com', { size: 16, anchor: 'end', weight: 700, color: COLORS.muted });
  sketch.save(join(output, 'cover.svg'));
}

// Quantization: the drift stays small down to 4 bits, then it jumps.
{
  const sketch = new Sketch(1600, 790);
  sketch.text(800, 62, 'What do you lose with a smaller file?', { size: 42, weight: 800 });
  sketch.text(800, 100, 'Llama 3 8B saved as six files · how far the answers move away from the 16-bit original', { size: 22, color: COLORS.muted });

  const baseY = 590;
  const scale = 470; // pixels for a drift of 1.0
  const bars = [
    { label: '8-bit', tag: 'Q8_0 · 8.0 GiB', value: 0.001, shown: '0.001', color: COLORS.green },
    { label: '6-bit', tag: 'Q6_K · 6.1 GiB', value: 0.005, shown: '0.005', color: COLORS.green },
    { label: '5-bit', tag: 'Q5_K_M · 5.3 GiB', value: 0.011, shown: '0.011', color: COLORS.green },
    { label: '4-bit', tag: 'Q4_K_M · 4.6 GiB', value: 0.03, shown: '0.03', color: COLORS.green },
    { label: '3-bit', tag: 'IQ3_M · 3.5 GiB', value: 0.1, shown: '0.10', color: COLORS.orange },
    { label: '2-bit', tag: 'IQ2_XXS · 2.2 GiB', value: 0.81, shown: '0.81', color: COLORS.red },
  ];
  bars.forEach((bar, index) => {
    const x = 170 + index * 215;
    const width = 130;
    const height = Math.max(8, bar.value * scale);
    sketch.rect(x, baseY - height, width, height, { stroke: bar.color.stroke, fill: bar.color.fill, hachure: height > 30 });
    sketch.text(x + width / 2, baseY - height - 16, bar.shown, { size: 26, weight: 800, color: bar.color.stroke });
    sketch.text(x + width / 2, baseY + 40, bar.label, { size: 26, weight: 800 });
    sketch.text(x + width / 2, baseY + 70, bar.tag, { size: 17, color: COLORS.muted });
  });
  sketch.line(120, baseY, 1500, baseY, { strokeWidth: 2.2 });

  sketch.line(170, 500, 945, 500, { stroke: COLORS.green.stroke, dashed: true });
  sketch.line(170, 500, 170, 520, { stroke: COLORS.green.stroke });
  sketch.line(945, 500, 945, 520, { stroke: COLORS.green.stroke });
  sketch.text(557, 482, 'stays small', { size: 24, weight: 800, color: COLORS.green.stroke });

  sketch.text(1215, 262, 'the cliff', { size: 30, weight: 800, color: COLORS.red.stroke, anchor: 'end' });
  sketch.text(1215, 294, '26 times the 4-bit file', { size: 20, color: COLORS.muted, anchor: 'end' });

  sketch.text(800, 712, 'We treat 4 bits (Q4_K_M) as the floor for everyday chat. Below it, test before you trust.', { size: 23, color: COLORS.muted });
  sketch.text(800, 752, 'numbers from the llama.cpp perplexity README (KL divergence), not measured by us · lower is better', { size: 17, color: COLORS.muted });
  sketch.save(join(output, 'quality-slope-then-cliff.svg'));
}

// One user or many: the small file is faster alone, the serving engine holds its speed.
{
  const sketch = new Sketch(1600, 790);
  sketch.text(800, 62, 'One user or many?', { size: 42, weight: 800 });
  sketch.text(800, 100, 'the same model in two kinds of runtime · tokens per second for each user', { size: 22, color: COLORS.muted });

  const columns = [
    { x: 110, title: 'Taxi', who: 'Ollama · llama.cpp · Docker Model Runner', file: 'carries a small 4-bit file · 1.9 GB', alone: 100, crowded: 23, color: COLORS.orange, footer: ['leaves in seconds', 'every extra rider makes everybody slower'] },
    { x: 850, title: 'Shinkansen', who: 'vLLM · SGLang', file: 'carries the full 16-bit file · 6.2 GB', alone: 31, crowded: 31, color: COLORS.blue, footer: ['needs 1.5 to 3 minutes to start', 'hardly slows down when it fills up'] },
  ];
  const pixels = 3.2; // for one token per second

  columns.forEach((column) => {
    sketch.text(column.x + 320, 155, column.title, { size: 34, weight: 800, color: column.color.stroke });
    sketch.rect(column.x, 185, 640, 370, { strokeWidth: 3 });
    sketch.text(column.x + 320, 226, column.who, { size: 20, color: COLORS.muted });
    sketch.text(column.x + 320, 264, column.file, { size: 20 });

    [['1 user', column.alone, 322, ''], ['64 users', column.crowded, 432, ' each']].forEach(([label, value, y, suffix]) => {
      sketch.text(column.x + 40, y + 34, label, { size: 22, weight: 700, anchor: 'start' });
      sketch.rect(column.x + 170, y, value * pixels, 52, { stroke: column.color.stroke, fill: column.color.fill });
      sketch.text(column.x + 170 + value * pixels + 16, y + 34, `${value} tok/s${suffix}`, { size: 22, weight: 800, color: column.color.stroke, anchor: 'start' });
    });

    sketch.lines(column.x + 320, 606, column.footer, { size: 20, color: column.color.stroke, weight: 700, lineHeight: 1.45 });
  });

  sketch.text(800, 716, 'Neither is faster. They are built for different passengers.', { size: 26, weight: 800 });
  sketch.text(800, 756, '128 tokens for each request · one DGX Spark, one run, 30 Nov 2026', { size: 17, color: COLORS.muted });
  sketch.save(join(output, 'taxi-or-shinkansen.svg'));
}

// Sandbox: the same four commands on the laptop and inside the sandbox.
{
  const sketch = new Sketch(1600, 920);
  sketch.text(800, 62, 'Same commands, two places', { size: 42, weight: 800 });
  sketch.text(800, 100, 'on the laptop, and inside a Docker Sandbox with the network policy set to deny-all', { size: 22, color: COLORS.muted });

  sketch.text(70, 152, 'ON THE LAPTOP', { size: 20, weight: 800, anchor: 'start', color: COLORS.gray.stroke });
  sketch.text(820, 152, 'IN THE SANDBOX', { size: 20, weight: 800, anchor: 'start', color: COLORS.teal.stroke });

  const rows = [
    { command: ['$ ls ~/.ssh | wc -l'], laptop: ['18'], sandbox: ["ls: cannot access '/home/agent/.ssh':", 'No such file or directory', '0'], note: 'no keys' },
    { command: ['$ docker ps -aq | wc -l'], laptop: ['10'], sandbox: ['0'], note: 'its own engine, empty' },
    { command: ['$ uname -sr'], laptop: ['Darwin 27.0.0'], sandbox: ['Linux 7.0.14-sailor.8-arm64-16k'], note: 'its own kernel' },
    { command: ["$ curl -s -o /dev/null -w '%{http_code}' \\", '    https://example.org'], laptop: ['200'], sandbox: ['403'], note: 'blocked: no rule allows it' },
  ];

  rows.forEach((row, index) => {
    const y = 175 + index * 172;
    [[70, row.laptop, COLORS.gray, '#ffffff'], [820, row.sandbox, COLORS.teal, COLORS.teal.fill]].forEach(([x, result, color, fill]) => {
      sketch.rect(x, y, 710, 150, { stroke: color.stroke, fill, hachure: false });
      row.command.forEach((line, lineIndex) => {
        sketch.text(x + 24, y + 36 + lineIndex * 26, line, { size: 20, weight: 700, anchor: 'start', family: MONO });
      });
      const top = y + 36 + row.command.length * 26 + 6;
      result.forEach((line, lineIndex) => {
        sketch.text(x + 24, top + lineIndex * 25, line, { size: 19, anchor: 'start', family: MONO, color: COLORS.muted });
      });
    });
    sketch.text(820 + 686, y + 134, row.note, { size: 21, weight: 800, anchor: 'end', color: COLORS.teal.stroke });
  });

  sketch.text(800, 886, 'run on our laptop on 2 Dec 2026 · Docker Sandboxes (sbx 0.55.0)', { size: 20, color: COLORS.muted });
  sketch.save(join(output, 'same-commands-two-places.svg'));
}

// Memory: the weights are fixed, the KV cache grows with context and with users.
{
  const sketch = new Sketch(1600, 790);
  sketch.text(800, 62, 'Why the model fits today and crashes next week', { size: 42, weight: 800 });
  sketch.text(800, 100, 'Llama 3.1 70B as a 4-bit file, on one 128 GB machine', { size: 22, color: COLORS.muted });

  const perGb = 8; // pixels for one GB
  const left = 120;
  const edge = left + 128 * perGb;
  sketch.text(edge - 16, 156, 'one 128 GB machine', { size: 20, anchor: 'end', color: COLORS.muted });
  sketch.rect(left, 170, 128 * perGb, 150, { strokeWidth: 3, dashed: true });

  const weights = 42.5 * perGb;
  sketch.rect(left + 10, 185, weights, 120, { stroke: COLORS.blue.stroke, fill: COLORS.blue.fill });
  sketch.text(left + 10 + weights / 2, 236, 'weights', { size: 20, color: COLORS.muted });
  sketch.text(left + 10 + weights / 2, 272, '42.5 GB', { size: 28, weight: 800, color: COLORS.blue.stroke });

  const runtimeX = left + 10 + weights + 8;
  sketch.rect(runtimeX, 185, 10 * perGb, 120, { stroke: COLORS.gray.stroke, fill: COLORS.gray.fill });
  sketch.text(runtimeX + 40, 236, 'OS', { size: 18, color: COLORS.muted });
  sketch.text(runtimeX + 40, 270, '10 GB', { size: 19, weight: 800 });

  const cacheX = runtimeX + 10 * perGb + 8;
  const cache = 107 * perGb;
  sketch.rect(cacheX, 185, cache, 120, { stroke: COLORS.orange.stroke, fill: COLORS.orange.fill });
  sketch.text(cacheX + 290, 236, 'KV cache: the memory of the conversation', { size: 21, color: COLORS.ink });
  sketch.text(cacheX + 290, 272, 'grows with context and with users', { size: 24, weight: 800, color: COLORS.orange.stroke });

  sketch.line(edge, 148, edge, 344, { stroke: COLORS.red.stroke, strokeWidth: 3.2 });
  sketch.text((edge + cacheX + cache) / 2, 362, '32 GB over', { size: 28, weight: 800, color: COLORS.red.stroke });
  sketch.text((edge + cacheX + cache) / 2, 390, 'it does not fit', { size: 18, color: COLORS.muted });

  sketch.text(120, 426, 'KV cache needed', { size: 18, anchor: 'start', color: COLORS.muted });
  const steps = [
    { title: '1 user · 4K context', value: '1.25 GiB', color: COLORS.gray },
    { title: '1 user · 32K context', value: '10 GiB', color: COLORS.gray },
    { title: '1 user · 128K context', value: '40 GiB', color: COLORS.gray },
    { title: '10 users · 32K each', value: '100 GiB = 107 GB', color: COLORS.red },
  ];
  steps.forEach((step, index) => {
    const x = 120 + index * 345;
    sketch.rect(x, 440, 320, 100, { stroke: step.color.stroke, fill: step.color === COLORS.red ? step.color.fill : '#ffffff', hachure: false });
    sketch.text(x + 160, 478, step.title, { size: 19, color: COLORS.muted });
    sketch.text(x + 160, 516, step.value, { size: 26, weight: 800, color: step.color === COLORS.red ? step.color.stroke : COLORS.ink });
  });

  sketch.text(800, 606, 'for each token of context: 2 × 80 layers × 8 KV heads × 128 × 2 bytes = 320 KiB', { size: 21, color: COLORS.muted });
  sketch.text(800, 682, 'Budget = weights + users × context × bytes per token + headroom', { size: 28, weight: 800 });
  sketch.text(800, 736, 'calculated, not measured', { size: 17, color: COLORS.muted });
  sketch.save(join(output, 'memory-bento-box.svg'));
}

// Three teams on one GPU: a cluster for each team, a portion of the GPU for each pod.
{
  const sketch = new Sketch(1600, 790);
  sketch.text(800, 62, 'Three teams, one GPU', { size: 42, weight: 800 });
  sketch.text(800, 100, 'built on one NVIDIA L4 · a cluster for each team, a portion of the GPU for each pod', { size: 22, color: COLORS.muted });

  const teams = [
    { x: 90, name: 'Team chat', ask: 7000, color: COLORS.orange },
    { x: 590, name: 'Team code', ask: 7000, color: COLORS.blue },
    { x: 1090, name: 'Team docs', ask: 5000, color: COLORS.teal },
  ];
  teams.forEach((team) => {
    sketch.rect(team.x, 140, 420, 200, { stroke: team.color.stroke, fill: '#ffffff', hachure: false });
    sketch.text(team.x + 24, 174, 'TENANT CLUSTER', { size: 16, weight: 800, anchor: 'start', color: team.color.stroke });
    sketch.text(team.x + 24, 216, team.name, { size: 30, weight: 800, anchor: 'start' });
    sketch.text(team.x + 24, 250, 'own API server · own CRDs and RBAC', { size: 18, anchor: 'start', color: COLORS.muted });
    sketch.text(team.x + 24, 288, 'its vLLM pod asks for', { size: 18, anchor: 'start' });
    sketch.text(team.x + 24, 318, `nvidia.com/gpumem: ${team.ask}`, { size: 19, weight: 700, anchor: 'start', color: team.color.stroke, family: MONO });
    sketch.arrow(team.x + 210, 344, team.x + 210, 374, { stroke: team.color.stroke });
  });

  sketch.rect(90, 382, 1420, 64, { stroke: COLORS.gray.stroke, fill: COLORS.gray.fill, hachure: false });
  sketch.text(800, 422, 'one Kubernetes cluster on the GPU machine · it runs the pods of all three teams', { size: 21 });

  const perMib = 1420 / 23000; // the bar stands for the memory of one L4
  let x = 90;
  [...teams.map((team) => ({ label: `${team.name.replace('Team ', '')} · ${team.ask.toLocaleString('en-US')} MiB`, size: team.ask, color: team.color })), { label: 'free', size: 4000, color: COLORS.gray }].forEach((part) => {
    const width = part.size * perMib;
    sketch.rect(x, 476, width - 6, 78, { stroke: part.color.stroke, fill: part.label === 'free' ? '#ffffff' : part.color.fill, hachure: part.label !== 'free', dashed: part.label === 'free' });
    sketch.text(x + (width - 6) / 2, 524, part.label, { size: 21, weight: 800, color: part.label === 'free' ? COLORS.muted : COLORS.ink, family: MONO });
    x += width;
  });
  sketch.text(90, 590, 'the memory of the one GPU', { size: 17, anchor: 'start', color: COLORS.muted });

  sketch.text(90, 652, '1 · a cluster for each team', { size: 24, weight: 800, anchor: 'start' });
  sketch.text(90, 684, 'vCluster: no team sees another, the pods still run on one machine', { size: 18, anchor: 'start', color: COLORS.muted });
  sketch.text(830, 652, '2 · a portion of the GPU for each pod', { size: 24, weight: 800, anchor: 'start' });
  sketch.text(830, 684, 'HAMi, a CNCF project: past its portion a pod gets an out-of-memory error', { size: 18, anchor: 'start', color: COLORS.muted });

  sketch.text(800, 750, 'A portion is a limit, not a hard boundary. That is fine for teams that trust each other.', { size: 23, color: COLORS.muted });
  sketch.save(join(output, 'ai-factory-three-teams-one-gpu.svg'));
}

// Decision tree: who is the user decides the runtime.
{
  const sketch = new Sketch(1600, 920);
  sketch.text(800, 62, 'Who is the user?', { size: 42, weight: 800 });
  sketch.text(800, 100, 'start with this question, then pick the runtime', { size: 22, color: COLORS.muted });

  sketch.rect(70, 440, 250, 110, { stroke: COLORS.orange.stroke, fill: COLORS.orange.fill });
  sketch.lines(195, 487, ['Who is', 'the user?'], { size: 26, weight: 800, lineHeight: 1.25 });

  const branches = [
    { y: 160, who: 'Just me', detail: 'a laptop, a dev loop', color: COLORS.green, picks: [['Ollama, LM Studio', 'friendly defaults'], ['llama.cpp', 'every setting, raw GGUF']] },
    { y: 345, who: 'My app', detail: 'it already runs in Compose', color: COLORS.blue, picks: [['Docker Model Runner', 'the model is declared in compose.yaml']] },
    { y: 530, who: 'A team', detail: 'many requests at once', color: COLORS.violet, picks: [['vLLM', 'continuous batching'], ['SGLang', 'built around shared prompt starts']] },
    { y: 715, who: 'An agent', detail: 'it runs code and tools', color: COLORS.teal, picks: [['any of these + a sandbox', 'for example Docker Sandboxes: one microVM for each agent']] },
  ];
  branches.forEach((branch) => {
    sketch.arrow(326, 495, 410, branch.y + 60, { stroke: branch.color.stroke });
    sketch.rect(420, branch.y, 380, 120, { stroke: branch.color.stroke, fill: '#ffffff', hachure: false });
    sketch.text(444, branch.y + 54, branch.who, { size: 28, weight: 800, anchor: 'start', color: branch.color.stroke });
    sketch.text(444, branch.y + 90, branch.detail, { size: 19, anchor: 'start', color: COLORS.muted });
    sketch.arrow(806, branch.y + 60, 890, branch.y + 60, { stroke: branch.color.stroke });

    const width = branch.picks.length === 2 ? 305 : 630;
    branch.picks.forEach(([name, detail], index) => {
      const x = 900 + index * 325;
      sketch.rect(x, branch.y, width, 120, { stroke: branch.color.stroke, fill: branch.color.fill });
      sketch.text(x + width / 2, branch.y + 54, name, { size: 24, weight: 800 });
      sketch.text(x + width / 2, branch.y + 90, detail, { size: 17, color: COLORS.ink });
    });
  });

  sketch.text(800, 884, 'Then ask: does it fit? If not: a shorter context, a smaller file, a smaller model, and only then more machines.', { size: 22, color: COLORS.muted });
  sketch.save(join(output, 'decision-tree.svg'));
}

console.log(`Wrote seven-lessons cover and diagrams to ${output}`);
