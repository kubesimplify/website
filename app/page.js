'use client';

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
   LEARNER STARTING POINTS
   ═══════════════════════════════════════════ */

const startingPoints = [
  { number: '01', title: 'Start with Kubernetes', description: 'Containers, clusters and core workloads.', href: '/learn/kubernetes', tag: 'Foundations' },
  { number: '02', title: 'Explore AI infrastructure', description: 'Local models, GPUs and production inference.', href: '/learn/ai-infra', tag: 'AI & GPU' },
  { number: '03', title: 'Build for real customers', description: 'DevOps, platforms and forward deployed engineering.', href: '/learn/forward-deployed-engineer', tag: 'FDE' },
];

function LearningShowcase() {
  return (
    <aside aria-label="Popular starting points" className="w-full rounded-2xl border overflow-hidden" style={{ background: 'var(--bg-card)', borderColor: 'var(--border-medium)', boxShadow: 'var(--card-shadow-hover)' }}>
      <div className="px-5 sm:px-6 py-5 border-b" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-elevated)' }}>
        <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-secondary)' }}>Made for hands-on learners</p>
        <h2 className="text-xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>Find your next lab</h2>
      </div>
      <div className="p-2 sm:p-3">
        {startingPoints.map(point => (
          <Link key={point.number} href={point.href} className="group flex min-w-0 items-start gap-3 rounded-lg px-3 py-4 sm:px-4 hover:opacity-80 transition-opacity focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px]" style={{ color: 'var(--text-primary)' }}>
            <span aria-hidden="true" className="font-mono text-xs mt-1 shrink-0 rounded-md px-2.5 py-2" style={{ color: 'var(--text-primary)', background: 'var(--bg-elevated)' }}>{point.number}</span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-sm sm:text-base leading-snug">{point.title}</p>
              <p className="text-xs sm:text-sm leading-relaxed mt-1" style={{ color: 'var(--text-secondary)' }}>{point.description}</p>
            </div>
            <span aria-hidden="true" className="shrink-0 mt-1 text-lg group-hover:translate-x-0.5 transition-transform">→</span>
          </Link>
        ))}
      </div>
      <div className="border-t px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
        <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Free to learn. Build at your pace.</span>
        <Link href="/learn" className="text-xs font-bold underline underline-offset-4" style={{ color: 'var(--text-primary)' }}>All {paths.length} roadmaps →</Link>
      </div>
    </aside>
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
      <section className="hero-bg relative isolate overflow-hidden border-b" style={{ borderColor: 'var(--border-subtle)' }}>
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute inset-0 hero-grid opacity-40" style={{ maskImage: 'linear-gradient(to bottom, black, transparent 90%)' }} />
          <div className="absolute rounded-full w-96 h-96 -right-16 -top-12 blur-[100px] bg-[#05CAFF]/10" />
        </div>
        <div className="w-full max-w-7xl mx-auto px-6 lg:px-8 pt-24 sm:pt-32 lg:pt-36 pb-12 lg:pb-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-9 lg:gap-12 items-center">
            <div className="lg:col-span-7 min-w-0">
              <div className="inline-flex max-w-full items-center gap-2 rounded-full border px-3.5 py-2 text-[10px] sm:text-xs font-semibold tracking-wider uppercase mb-5 sm:mb-6" style={{ borderColor: 'var(--border-medium)', color: 'var(--text-secondary)', background: 'var(--bg-card)' }}>
                <span className="w-2 h-2 rounded-full shrink-0" style={{ background: 'var(--accent-secondary)' }} />
                Open source · Free education
              </div>
              <h1 className="font-extrabold tracking-tight break-words" style={{ fontSize: 'clamp(2.4rem, 4.5vw, 4.35rem)', lineHeight: 1.07, letterSpacing: '-0.045em', color: 'var(--text-primary)' }}>
                Learn Kubernetes.{' '}
                <span className="block" style={{ color: 'var(--hero-heading-accent)' }}>Build AI systems.</span>
              </h1>
              <p className="mt-5 sm:mt-6 text-base sm:text-lg leading-relaxed max-w-xl" style={{ color: 'var(--text-secondary)' }}>
                Free, hands-on roadmaps, books and open source tools for Kubernetes, platform engineering and AI infrastructure. Learn by building, from your first container to production inference.
              </p>
              <div className="mt-7 flex flex-col sm:flex-row gap-3">
                <Link href="/learn" className="btn-primary px-6 py-3.5 rounded-xl text-sm sm:text-base inline-flex justify-center items-center gap-2">Explore roadmaps <span aria-hidden="true">→</span></Link>
                <Link href="/resources#books" className="btn-secondary px-6 py-3.5 rounded-xl text-sm sm:text-base text-center">Get the free books</Link>
              </div>
            </div>
            <div className="lg:col-span-5 min-w-0"><LearningShowcase /></div>
          </div>
          <div aria-label="Kubesimplify resources" className="mt-9 lg:mt-11 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {stats.map(stat => (
              <div key={stat.label} className="min-w-0 rounded-lg border p-3.5 sm:p-4 text-center sm:text-left" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-card)' }}>
                <div className="text-2xl sm:text-3xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>{stat.value}</div>
                <div className="mt-0.5 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>{stat.label}</div>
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
