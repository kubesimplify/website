import Link from 'next/link';
import { notFound } from 'next/navigation';
import pathsData from '@/content/learning-paths.json';
import LearningPathJourney from '@/components/LearningPathJourney';
import { safeJsonLd } from '@/lib/jsonld';

const { paths } = pathsData;

export function generateStaticParams() {
  return paths.map((p) => ({ slug: p.slug }));
}

export function generateMetadata({ params }) {
  const p = paths.find((x) => x.slug === params.slug);
  if (!p) return {};
  return {
    title: `${p.name} | Free Learning Path`,
    description: p.description,
    alternates: { canonical: `https://kubesimplify.com/learn/${p.slug}` },
    openGraph: { title: `${p.name} | Kubesimplify`, description: p.description, url: `https://kubesimplify.com/learn/${p.slug}` },
  };
}

function pathJsonLd(p) {
  const url = `https://kubesimplify.com/learn/${p.slug}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'LearningResource',
        '@id': `${url}#roadmap`,
        name: p.name,
        description: p.description,
        url,
        provider: { '@type': 'Organization', name: 'Kubesimplify', url: 'https://kubesimplify.com' },
        isAccessibleForFree: true,
        educationalLevel: p.level,
        learningResourceType: 'Roadmap',
        teaches: p.stages.map((s) => s.outcome),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://kubesimplify.com/' },
          { '@type': 'ListItem', position: 2, name: 'Learning Roadmaps', item: 'https://kubesimplify.com/learn' },
          { '@type': 'ListItem', position: 3, name: p.name, item: url },
        ],
      },
    ],
  };
}

export default function LearningPathPage({ params }) {
  const p = paths.find((x) => x.slug === params.slug);
  if (!p) notFound();

  const total = p.stages.reduce((n, s) => n + s.steps.length, 0);
  const docs = p.stages.reduce((n, s) => n + s.steps.filter((x) => x.doc).length, 0);

  return (
    <main className="pt-28 pb-24 px-4 min-h-screen">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(pathJsonLd(p)) }} />
      <div className="max-w-4xl mx-auto">
        <nav aria-label="Breadcrumb" className="text-sm mb-8 font-mono" style={{ color: 'var(--text-muted)' }}>
          <Link href="/learn" className="hover:text-[var(--accent)]">learn</Link>
          <span> / </span>
          <span style={{ color: 'var(--text-secondary)' }}>{p.slug}</span>
        </nav>

        <div className="flex items-center gap-4 mb-3">
          <span className="text-4xl" aria-hidden>{p.emoji}</span>
          <h1 className="text-3xl md:text-4xl font-bold" style={{ color: 'var(--text-primary)' }}>{p.name}</h1>
        </div>
        <p className="font-semibold mb-4" style={{ color: 'var(--accent-secondary)' }}>{p.level}</p>
        <p className="text-lg mb-4" style={{ color: 'var(--text-secondary)' }}>{p.description}</p>
        <p className="text-sm font-mono mb-6" style={{ color: 'var(--text-muted)' }}>
          {p.stages.length} stages · {total} resources including {docs} primary references · self-paced
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
          <section className="rounded-xl border p-5" style={{ background: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}>
            <h2 className="text-lg font-bold mb-2" style={{ color: 'var(--text-primary)' }}>Who is this for?</h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{p.audience}</p>
            <h3 className="text-sm font-bold mt-4 mb-2" style={{ color: 'var(--text-primary)' }}>Before you begin</h3>
            <ul className="list-disc ml-5 space-y-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
              {p.prerequisites.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </section>
          <section className="rounded-xl border p-5" style={{ background: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}>
            <h2 className="text-lg font-bold mb-2" style={{ color: 'var(--text-primary)' }}>Build this as you go</h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{p.capstone}</p>
            <p className="mt-4 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>Save the evidence for each mission in your own lab notes or repository. Checking off a step is self-reported learning progress, not a certification.</p>
          </section>
        </div>
        <p className="text-sm mb-8" style={{ color: 'var(--text-muted)' }}>Read the roadmap at no charge. External documentation is linked as such; labs or services may need an account, a supported device or additional resources.</p>

        <LearningPathJourney path={p} />

        <section className="mt-12">
          <h2 className="text-xl font-bold mb-3" style={{ color: 'var(--text-primary)' }}>Related roadmaps</h2>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {paths.filter((other) => other.slug !== p.slug).map((other) => (
              <li key={other.slug}>
                <Link href={`/learn/${other.slug}`} className="block rounded-lg border p-4 hover:text-[var(--accent)]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}>{other.name} →</Link>
              </li>
            ))}
          </ul>
        </section>
        <div className="mt-14 rounded-xl border p-6 text-center" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-card)' }}>
          <p className="font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>
            Keep learning with Kubesimplify
          </p>
          <p className="text-sm mb-4" style={{ color: 'var(--text-secondary)' }}>
            Get updates when new tutorials, videos and labs are available.
          </p>
          <Link
            href="/#newsletter"
            className="inline-block px-5 py-2.5 rounded-lg font-semibold"
            style={{ background: 'var(--accent)', color: '#03121a' }}
          >
            Get updates →
          </Link>
        </div>
      </div>
    </main>
  );
}
