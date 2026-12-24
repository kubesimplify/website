#!/usr/bin/env node
// Validate the real static export with Node built-ins. Run before Cloudflare
// deploy (blog) and after the GitHub Pages redirect postprocessor (main).
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const OUT = join(ROOT, 'out');
const mode = process.argv[2] || 'blog';
assert(['blog', 'main'].includes(mode), 'Usage: node scripts/check-seo-export.mjs [blog|main]');
const base = mode === 'blog' ? 'https://blog.kubesimplify.com' : 'https://kubesimplify.com';

const xml = readFileSync(join(OUT, 'sitemap.xml'), 'utf8');
const unescape = (s) => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const locations = [...xml.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/g)].map((m) => unescape(m[1].trim()));
assert(locations.length > 0, 'Sitemap must contain at least one URL');
assert.equal(new Set(locations).size, locations.length, 'Sitemap contains duplicate URLs');

function attributes(tag) {
  return Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)]
    .map((m) => [m[1].toLowerCase(), unescape(m[2] ?? m[3])]));
}
function tags(html, type) {
  return [...html.matchAll(new RegExp('<' + type + '\\b[^>]*>', 'gi'))].map((m) => attributes(m[0]));
}
function canonical(html) {
  return tags(html, 'link').filter((a) => a.rel === 'canonical').map((a) => a.href);
}
function noindex(html, bot = 'robots') {
  return tags(html, 'meta').some((a) => a.name === bot && /\bnoindex\b/i.test(a.content || ''));
}
function normalize(url) {
  // A root URL with no trailing slash is equivalent to its slash form.
  return new URL(url).href;
}
function articleFile(url) {
  const pathname = new URL(url).pathname.replace(/\/$/, '');
  const prefixes = mode === 'blog' ? ['blog' + pathname] : [pathname.slice(1) || 'index'];
  const candidates = prefixes.flatMap((p) => [p + '.html', decodeURIComponent(p) + '.html']);
  return candidates.map((p) => resolve(OUT, p)).find((p) => p.startsWith(OUT + '/') && existsSync(p));
}

for (const loc of locations) {
  assert.equal(new URL(loc).origin, base, 'Wrong sitemap host: ' + loc);
  const file = articleFile(loc);
  assert(file, 'Sitemap URL has no generated HTML: ' + loc);
  const html = readFileSync(file, 'utf8');
  const links = canonical(html);
  assert.equal(links.length, 1, 'Missing or duplicate canonical: ' + loc);
  assert.equal(normalize(links[0]), normalize(loc), 'Wrong canonical: ' + loc);
  assert(!noindex(html) && !noindex(html, 'googlebot'), 'Noindex page in sitemap: ' + loc);
}

const robots = readFileSync(join(OUT, 'robots.txt'), 'utf8');
const sitemapLines = robots.split(/\r?\n/).filter((line) => /^Sitemap:/i.test(line));
assert.deepEqual(sitemapLines, ['Sitemap: ' + base + '/sitemap.xml'], 'robots.txt uses the wrong sitemap');
for (const slug of ['subscribed', 'unsubscribed', 'analytics']) {
  const html = readFileSync(join(OUT, slug + '.html'), 'utf8');
  assert(noindex(html), 'Confirmation/dashboard must remain noindex: ' + slug);
  assert(!locations.some((loc) => new URL(loc).pathname.replace(/\/$/, '') === '/' + slug), 'Private/confirmation route in sitemap');
}
for (const filename of readdirSync(join(ROOT, 'content', 'blog')).filter((name) => name.endsWith('.md'))) {
  const source = readFileSync(join(ROOT, 'content', 'blog', filename), 'utf8');
  const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] || '';
  if (!/^draft:\s*(?:true|yes|on)\s*(?:#.*)?$/im.test(frontmatter)) continue;
  const slug = frontmatter.match(/^slug:\s*["']?([^"'\s]+)["']?\s*$/m)?.[1] || filename.slice(0, -3);
  assert(!existsSync(join(OUT, 'blog', slug + '.html')), 'Unpublished draft in export: ' + slug);
  assert(!locations.some((loc) => new URL(loc).pathname.endsWith('/' + slug)), 'Draft URL in sitemap: ' + slug);
}

if (mode === 'main') {
  const expectedAliases = {
    newsletter: 'https://kubesimplify.com/#newsletter',
    'best-practices-for-structuring-your-terraform-code': 'https://blog.kubesimplify.com/a-simple-way-to-structure-your-terraform-code',
  };
  assert(!locations.some((loc) => new URL(loc).pathname.startsWith('/blog')), 'Blog aliases in main sitemap');
  for (const [slug, target] of Object.entries(expectedAliases)) {
    const html = readFileSync(join(OUT, slug + '.html'), 'utf8');
    assert.deepEqual(canonical(html), [target], 'Legacy redirect canonical mismatch: ' + slug);
    assert(noindex(html), 'Legacy redirect must remain noindex: ' + slug);
    assert(tags(html, 'meta').some((a) => a['http-equiv'] === 'refresh' && a.content === '0; url=' + target), 'Legacy redirect missing refresh: ' + slug);
  }
  assert.deepEqual(canonical(readFileSync(join(OUT, 'about', 'index.html'), 'utf8')),
    [base + '/about'], 'Trailing-slash about page is not canonicalized');
}
console.log('SEO export verified (' + mode + '): ' + locations.length + ' canonical, indexable URLs');
