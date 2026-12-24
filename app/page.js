'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { products } from '@/lib/products';
import pathsData from '@/content/learning-paths.json';
import NewsletterCTA from '@/components/NewsletterCTA';
import booksData from '@/content/books.json';
import BookCard from '@/components/BookCard';
import { safeJsonLd } from '@/lib/jsonld';

const YouTubeFeed = dynamic(() => import('@/components/YouTubeFeed'), { ssr: false });
const BlogFeed = dynamic(() => import('@/components/BlogFeed'), { ssr: false });

const { paths } = pathsData;

/* ═══════════════════════════════════════════
   DATA
   ═══════════════════════════════════════════ */

const partners = [
  'Cisco', 'Sysdig', 'Chainguard', 'Komodor', 'groundcover', 'OpenChoreo',
  'NudgeBee', 'CloudCasa', 'Armo', 'Namespace Labs', 'Robusta',
];

const stats = [
  { value: paths.length, label: 'Learning roadmaps' },
  { value: booksData.books.length, label: 'Free books' },
  { value: products.length, label: 'Open source tools' },
  { value: 'Free', label: 'Browser labs' },
];

// Illustrative commands with plain-English descriptions, not fabricated output.
const TERMINAL_SCENES = [
  {
    cmd: 'kiac create cluster --name dev --workers 1 --dry-run',
    out: ['Preview a real Kubernetes cluster on Apple silicon.', 'No VM creation or image downloads.'],
  },
  {
    cmd: 'kubectl upgrade --help',
    out: ['Explore Kubernetes upgrade orchestration.', 'Review prerequisites before a real upgrade.'],
  },
  {
    cmd: 'memwarden footprint',
    out: ['Inspect the local memory daemon footprint.', 'No scan of your stored conversations.'],
  },
];

const topics = [
  { title: 'Kubernetes tutorials', slug: 'kubernetes', desc: 'From Pods and Services to scheduling, troubleshooting and production operations.' },
  { title: 'Docker and containers', slug: 'docker', desc: 'Images, runtimes, Compose, networking and building containers.' },
  { title: 'AI infrastructure and local LLMs', slug: 'ai-ml', desc: 'Model serving, GPU allocation, local inference and AI systems.' },
  { title: 'DevOps and platform engineering', slug: 'devops', desc: 'CI/CD, GitOps, observability and practical delivery.' },
  { title: 'Cloud native security', slug: 'security', desc: 'Kubernetes security, supply chains and securing workloads.' },
  { title: 'Linux fundamentals', slug: 'linux', desc: 'Understand the operating system underneath your containers.' },
];

const websiteSchema = {
  '@context': 'https://schema.org', '@type': 'WebSite',
  '@id': 'https://kubesimplify.com/#website', name: 'Kubesimplify',
  url: 'https://kubesimplify.com/', publisher: { '@id': 'https://kubesimplify.com#org' }, inLanguage: 'en-US',
};

/* ═══════════════════════════════════════════
   TERMINAL SHOWCASE (CSS + tiny JS, no motion lib)
   ═══════════════════════════════════════════ */

function TerminalShowcase() {
  const [scene, setScene] = useState(0);
  const [typed, setTyped] = useState(0);
  const [showOut, setShowOut] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  const current = TERMINAL_SCENES[scene];

  useEffect(() => {
    if (reducedMotion) return;
    if (typed < current.cmd.length) {
      const t = setTimeout(() => setTyped((n) => n + 1), 28);
      return () => clearTimeout(t);
    }
    const show = setTimeout(() => setShowOut(true), 250);
    const next = setTimeout(() => {
      setShowOut(false);
      setTyped(0);
      setScene((s) => (s + 1) % TERMINAL_SCENES.length);
    }, 4200);
    return () => { clearTimeout(show); clearTimeout(next); };
  }, [typed, scene, current.cmd.length, reducedMotion]);

  return (
    <div
      className="rounded-2xl overflow-hidden border shadow-2xl w-full max-w-lg font-mono text-[13px] leading-relaxed"
      style={{ background: '#0a0f1a', borderColor: 'var(--border-medium)' }}
    >
      <div className="flex items-center gap-2 px-4 py-3" style={{ background: '#111827' }}>
        <span className="w-3 h-3 rounded-full bg-[#ff5f57]" />
        <span className="w-3 h-3 rounded-full bg-[#febc2e]" />
        <span className="w-3 h-3 rounded-full bg-[#28c840]" />
        <span className="ml-3 text-xs" style={{ color: '#64748b' }}>kubesimplify · example commands</span>
      </div>
      <div className="px-5 py-5 min-h-[150px]">
        <p style={{ color: '#e2e8f0' }}>
          <span style={{ color: '#5CFF68' }}>$ </span>
          {reducedMotion ? current.cmd : current.cmd.slice(0, typed)}
          {!reducedMotion && <span className="terminal-caret" aria-hidden>▋</span>}
        </p>
        {(showOut || reducedMotion) && current.out.map((line) => (
          <p key={line} style={{ color: '#94a3b8' }} className="mt-1">{line}</p>
        ))}
        {(showOut || reducedMotion) && (
          <p className="mt-3">
            <Link href="/products" className="text-xs font-semibold hover:underline" style={{ color: '#05CAFF' }}>
              → explore the tools
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════
   SECTION HELPERS
   ═══════════════════════════════════════════ */

function SectionHead({ kicker, title, sub, href, linkText }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
      <div className="max-w-2xl">
        <p className="font-mono text-sm mb-2" style={{ color: 'var(--accent)' }}>{kicker}</p>
        <h2 className="text-3xl md:text-4xl font-bold" style={{ color: 'var(--text-primary)' }}>{title}</h2>
        {sub && <p className="mt-3 text-base" style={{ color: 'var(--text-secondary)' }}>{sub}</p>}
      </div>
      {href && (
        <Link href={href} className="font-semibold text-sm hover:underline shrink-0" style={{ color: 'var(--accent)' }}>
          {linkText} →
        </Link>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════
   PAGE
   ═══════════════════════════════════════════ */

export default function Home() {
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(websiteSchema) }} />
      {/* ── HERO ─────────────────────────────── */}
      <section className="hero-bg relative min-h-[92vh] flex items-center overflow-hidden">
        <div className="pointer-events-none absolute inset-0">
          <div className="hero-glow-orb w-[500px] h-[500px] bg-[var(--accent)]/[0.07] top-[10%] left-[5%]" />
          <div className="hero-glow-orb w-[600px] h-[600px] bg-[var(--accent-secondary)]/[0.07] top-[20%] right-[0%]" style={{ animationDelay: '4s' }} />
          <div className="absolute inset-0 hero-grid" />
        </div>

        <div className="relative z-10 w-full max-w-7xl mx-auto px-6 lg:px-8 pt-32 pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 text-center lg:text-left">
              <div className="inline-flex items-center gap-2.5 rounded-full border px-5 py-2.5 text-[11px] font-semibold tracking-[0.2em] uppercase backdrop-blur-sm mb-8"
                style={{ borderColor: 'var(--border-medium)', background: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-[var(--accent)] opacity-75 animate-ping" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[var(--accent)]" />
                </span>
                Open source tools · Free education
              </div>

              <h1 className="text-display-lg">
                Learn Kubernetes and AI infrastructure.{' '}
                <span className="text-display-lg gradient-text-hero block">
                  Build it yourself.
                </span>
              </h1>

              <p className="mt-8 text-lg max-w-2xl leading-relaxed mx-auto lg:mx-0" style={{ color: 'var(--text-secondary)' }}>
                Kubesimplify is a free learning community for cloud native engineers. Start with containers and Kubernetes, practice with hands-on labs and books, then build toward platform engineering, local AI and GPU infrastructure. Explore the open source tools we maintain along the way.
              </p>

              <div className="mt-10 flex flex-col sm:flex-row items-center lg:items-start justify-center lg:justify-start gap-4">
                <Link href="/learn" className="btn-primary px-8 py-4 rounded-xl text-base inline-flex items-center gap-2">
                  <span>Choose a learning roadmap</span><span className="text-lg">→</span>
                </Link>
                <Link href="/resources#books" className="btn-secondary px-8 py-4 rounded-xl text-base">
                  Explore the free books
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 hidden lg:flex justify-center">
              <TerminalShowcase />
            </div>
          </div>

          <div className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto lg:mx-0">
            {stats.map((s) => (
              <div key={s.label} className="py-5 px-4 rounded-xl border text-center lg:text-left" style={{ borderColor: 'var(--border-subtle)', background: 'var(--border-subtle)' }}>
                <div className="text-3xl md:text-4xl font-extrabold tracking-tight" style={{ color: 'var(--text-primary)' }}>{s.value}</div>
                <div className="mt-1 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── LEARNING PATHS ───────────────────── */}
      <section className="py-24 px-6" style={{ background: 'var(--bg-secondary)' }}>
        <div className="max-w-7xl mx-auto">
          <SectionHead
            kicker="$ kubesimplify learn"
            title="Free cloud native and AI learning roadmaps"
            sub="Start with what you already know and progress through practical missions, articles, videos and official documentation. Track your progress locally."
            href="/learn"
            linkText="All paths"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {paths.map((p) => (
              <Link
                key={p.slug}
                href={`/learn/${p.slug}`}
                className="group rounded-2xl border p-6 transition-all duration-200 hover:-translate-y-1"
                style={{ background: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="text-3xl mb-3" aria-hidden>{p.emoji}</div>
                <h3 className="text-lg font-bold mb-1 group-hover:text-[var(--accent)] transition-colors" style={{ color: 'var(--text-primary)' }}>
                  {p.name}
                </h3>
                <p className="text-xs font-semibold mb-2" style={{ color: 'var(--accent-secondary)' }}>{p.level}</p>
                <p className="text-sm leading-relaxed mb-3" style={{ color: 'var(--text-secondary)' }}>{p.desc || p.description}</p>
                <p className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                  {p.stages.length} stages · {p.stages.reduce((n, s) => n + s.steps.length, 0)} steps
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── BOOKS ────────────────────────────── */}
      <section className="py-20 px-6" id="books">
        <div className="max-w-7xl mx-auto">
          <SectionHead kicker="FREE LEARNING RESOURCES" title="Four hands-on books"
            sub="Practice for CKA and CKS, learn GPU infrastructure, and build cloud native platforms with CNPE scenarios. Choose a book and follow the exercises at your own pace."
            href="/resources#books" linkText="All books and resources" />
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
            {booksData.books.map(book => <BookCard key={book.id} book={book} compact />)}
          </div>
        </div>
      </section>

      {/* ── PRODUCTS ─────────────────────────── */}
      <section className="py-24 px-6">
        <div className="max-w-7xl mx-auto">
          <SectionHead
            kicker="$ kubectl get products"
            title="Open source tools"
            sub="Explore projects for local Kubernetes on Apple silicon, cluster upgrades, ingress migrations, day-2 operations and AI agent memory."
            href="/products"
            linkText="All products"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {products.map((p) => (
              <Link
                key={p.slug}
                href={`/products/${p.slug}`}
                className="group rounded-2xl border p-6 flex flex-col gap-2.5 transition-all duration-200 hover:-translate-y-1"
                style={{ background: 'var(--bg-card)', borderColor: 'var(--border-subtle)', boxShadow: 'var(--card-shadow)' }}
              >
                <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
                  <span className="font-mono">{p.category}</span>
                  <span>★ {p.stars} · {p.language}</span>
                </div>
                <h3 className="text-xl font-bold group-hover:text-[var(--accent)] transition-colors" style={{ color: 'var(--text-primary)' }}>
                  {p.name}
                </h3>
                <p className="text-sm font-semibold" style={{ color: 'var(--accent-secondary)' }}>{p.tagline}</p>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{p.description}</p>
              </Link>
            ))}
            <a
              href="https://killercoda.com/saiyampathak"
              target="_blank"
              rel="noreferrer"
              className="rounded-2xl border border-dashed p-6 flex flex-col justify-center gap-2 hover:-translate-y-1 transition-transform"
              style={{ borderColor: 'var(--border-medium)' }}
            >
              <h3 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>⌨️ Hands-on labs</h3>
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                Free Killercoda scenarios, a real cluster in your browser, zero setup.
              </p>
            </a>
          </div>
        </div>
      </section>

      {/* ── TOPIC LIBRARY ────────────────────── */}
      <section className="py-20 px-6" style={{ background: 'var(--bg-secondary)' }}>
        <div className="max-w-7xl mx-auto">
          <SectionHead kicker="EXPLORE BY TOPIC" title="Technical tutorials and deep dives"
            sub="Find an explanation, then follow it with a hands-on example. These topic collections bring together articles from our practitioner community."
            href="https://blog.kubesimplify.com/" linkText="All articles" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {topics.map(topic => (
              <a key={topic.slug} href={`https://blog.kubesimplify.com/hub/${topic.slug}`} className="group block rounded-xl border p-5 hover:-translate-y-0.5 transition-transform" style={{ background: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}>
                <h3 className="font-semibold group-hover:text-[var(--accent)]" style={{ color: 'var(--text-primary)' }}>{topic.title} →</h3>
                <p className="text-sm mt-2" style={{ color: 'var(--text-secondary)' }}>{topic.desc}</p>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* ── LATEST CONTENT ───────────────────── */}
      <section className="py-24 px-6">
        <div className="max-w-7xl mx-auto">
          <SectionHead
            kicker="$ tail -f content"
            title="Fresh from the blog & channel"
            sub="Read the latest articles and watch hands-on workshops from our practitioner community."
            href="https://blog.kubesimplify.com"
            linkText="Read the blog"
          />
          <BlogFeed count={6} />
          <div className="mt-12">
            <YouTubeFeed count={3} source="channel" />
          </div>
        </div>
      </section>

      {/* ── COMMON LEARNER QUESTIONS ─────────── */}
      <section className="py-20 px-6" aria-labelledby="learner-questions">
        <div className="max-w-4xl mx-auto">
          <h2 id="learner-questions" className="text-3xl md:text-4xl font-bold mb-8" style={{ color: 'var(--text-primary)' }}>Start learning, wherever you are</h2>
          <div className="space-y-6">
            <div><h3 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>I am new to Kubernetes. Where do I start?</h3><p className="mt-2 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>Learn images and containers in the <Link className="underline" href="/learn/docker">Docker roadmap</Link>, then work through the <Link className="underline" href="/learn/kubernetes">Kubernetes roadmap</Link>. Try each mission in a disposable cluster. You can practice without setting up a cloud account.</p></div>
            <div><h3 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>Can I learn AI infrastructure without owning a GPU?</h3><p className="mt-2 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>Yes. Start with model formats, inference basics, and CPU-friendly exercises in the <Link className="underline" href="/learn/ai-infra">AI infrastructure roadmap</Link>. Some later GPU and performance labs require appropriate hardware; do not treat CPU simulations as GPU benchmarks.</p></div>
            <div><h3 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>Are the books free?</h3><p className="mt-2 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>The CKA, CKS, CNPE and GPU e-books have free download options on Gumroad. Find the official listings in <Link className="underline" href="/resources#books">our book library</Link>, and follow the exercises yourself. They are study resources, not a guarantee of certification.</p></div>
            <div><h3 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>What is a forward deployed engineer?</h3><p className="mt-2 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>A forward deployed engineer works with customers to understand a real workflow, build and integrate a solution, measure its impact and help the customer adopt it safely. The role varies by company. Try the end-to-end fictional customer project in our <Link className="underline" href="/learn/forward-deployed-engineer">FDE roadmap</Link>.</p></div>
          </div>
        </div>
      </section>

      {/* ── NEWSLETTER ───────────────────────── */}
      <section id="newsletter" className="py-12 px-6 max-w-3xl mx-auto">
        <NewsletterCTA />
      </section>

      {/* ── PARTNERS / BUSINESS ──────────────── */}
      <section className="py-24 px-6" style={{ background: 'var(--bg-secondary)' }}>
        <div className="max-w-5xl mx-auto text-center">
          <p className="font-mono text-sm mb-2" style={{ color: 'var(--accent)' }}>$ kubesimplify partner --curated</p>
          <h2 className="text-3xl md:text-4xl font-bold mb-4" style={{ color: 'var(--text-primary)' }}>
            Work with the team engineers already trust
          </h2>
          <p className="max-w-2xl mx-auto mb-10" style={{ color: 'var(--text-secondary)' }}>
            Workshops, technical videos, deep-dive articles and developer education created with cloud native practitioners.
          </p>
          <div className="flex flex-wrap justify-center gap-x-10 gap-y-4 mb-10">
            {partners.map((name) => (
              <span key={name} className="text-lg font-bold opacity-60" style={{ color: 'var(--text-secondary)' }}>{name}</span>
            ))}
          </div>
          <Link href="/partnerships" className="btn-primary px-8 py-4 rounded-xl text-base inline-block">
            Partner with us →
          </Link>
        </div>
      </section>
    </main>
  );
}
