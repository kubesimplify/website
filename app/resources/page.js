import { FadeIn } from '@/components/FadeIn';
import BookCard from '@/components/BookCard';
import booksData from '@/content/books.json';
import { safeJsonLd } from '@/lib/jsonld';

const { books } = booksData;

function bookListJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Free Kubernetes and platform engineering books by Kubesimplify',
    itemListElement: books.map((book, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      item: {
        '@type': 'Book',
        name: book.title,
        alternateName: book.subtitle,
        author: book.authorNames.map(name => ({ '@type': 'Person', name })),
        description: book.desc,
        image: `https://kubesimplify.com${book.image}`,
        url: book.url,
        isAccessibleForFree: true,
      },
    })),
  };
}

const talks = [
  // 2025
  { year: '2025', event: 'KubeCon NA', title: 'Open Source at the Edge: Hardware, Firmware, and AI Stacks', video: 'https://youtu.be/W9Uj8x_qimE', type: 'talk' },
  { year: '2025', event: 'KubeCon NA', title: 'Building Resilient Cloud Native Infrastructure', video: 'https://youtu.be/I7TuNNsJSZc', type: 'talk' },
  { year: '2025', event: 'KubeCon NA', title: 'PE Keynote: AI-Ready Platforms', type: 'keynote' },
  { year: '2025', event: 'KubeCon India', title: 'Keynote: From Outage To Observability, Kubernetes Meltdown Lessons', video: 'https://youtu.be/7JCZ688cWpY', type: 'keynote' },
  { year: '2025', event: 'KubeCon EU', title: 'A Huge Cluster or Multi-Clusters? Identifying the Bottleneck', video: 'https://www.youtube.com/watch?v=6l5zCt5QsdY', type: 'talk' },
  { year: '2025', event: 'Google Cloud Community Day Bengaluru', title: 'Keynote: AI at Scale with LLMs on Kubernetes', type: 'keynote' },
  { year: '2025', event: 'FOSDEM', title: 'Accelerating CI Pipelines: Rapid Kubernetes Testing with vCluster', video: 'https://video.fosdem.org/2025/ud6215/fosdem-2025-5569-accelerating-ci-pipelines-rapid-kubernetes-testing-with-vcluster.mp4', type: 'talk' },
  { year: '2025', event: 'KCD Sri Lanka', title: 'Keynote: Running AI Workloads on Kubernetes', type: 'keynote' },
  { year: '2025', event: 'ContainerDays Hamburg', title: 'LLMs on Kubernetes & Kubernetes Hacks', type: 'talk' },
  { year: '2025', event: 'Rejekts NA', title: 'Beyond the Default Scheduler: GPU Multi-Tenancy', type: 'talk' },
  { year: '2025', event: 'Gitex Global Dubai', title: 'GPU Infrastructure Design Workshop', type: 'talk' },
  { year: '2025', event: 'Gitex Asia', title: 'GitOps Workshop: CI/CD with Virtual Clusters', type: 'talk' },
  { year: '2025', event: 'WasmI/O', title: 'AI Workloads with WASM & Privacy-First LLM Web Apps', type: 'talk' },
  { year: '2025', event: 'DevOps 2.0 Confex', title: 'AI Meets Kubernetes: GPU Infrastructure Design', type: 'talk' },
  // 2024
  { year: '2024', event: 'KubeCon India', title: 'Cell-Based Kubernetes: Scalable, Repeatable and Resilient', video: 'https://youtu.be/oacoUMdD4_Y', type: 'talk' },
  { year: '2024', event: 'KubeCon NA', title: 'Cloud Native Sustainability Speedrun', video: 'https://youtu.be/X-0zyyWRkiM', type: 'talk' },
  { year: '2024', event: 'KubeCon NA', title: "CNCF Environmental Sustainability TAG", video: 'https://www.youtube.com/watch?v=PfuSzPv7fSQ', type: 'talk' },
  { year: '2024', event: 'KubeCon EU', title: 'Building a Tool to Debug Minimal Container Images', video: 'https://youtu.be/H5NES1Is7rw', type: 'talk' },
  { year: '2024', event: 'KubeCon EU', title: 'Heating Pools with Cloud Power: Green Computing', video: 'https://youtu.be/LCtceKToWxU', type: 'talk' },
  { year: '2024', event: 'KCD Pune', title: 'Keynote: Generative AI on Kubernetes', type: 'keynote' },
  { year: '2024', event: 'KCD Hyderabad', title: 'Keynote: Supply Chain Security in 2024', video: 'https://www.youtube.com/watch?v=T5Cm1Gj-0oA', type: 'keynote' },
  { year: '2024', event: 'ContainerDays', title: 'Building Scalable Cloud Native AI Apps with WebAssembly', video: 'https://youtu.be/tQYPcSGaAo4', type: 'talk' },
  { year: '2024', event: 'WasmCon', title: 'Exploring OpenTelemetry for Wasm', video: 'https://youtu.be/1zAsRC3q9D4', type: 'talk' },
  { year: '2024', event: 'Wasm I/O', title: 'Accelerating ML Inferencing with WebAssembly & Spin 2.0', video: 'https://www.youtube.com/watch?v=Ekwd46xfQ2s', type: 'talk' },
  { year: '2024', event: 'Civo Navigate US', title: 'Generative AI in the Kubernetes Era with Kubeflow', video: 'https://youtu.be/nXGHd8cBDno', type: 'talk' },
  { year: '2024', event: 'Civo Navigate US', title: 'Unveiling Civo\'s Latest Innovations and 2024 Roadmap', video: 'https://www.youtube.com/watch?v=C3tIQrobxic', type: 'talk' },
  { year: '2024', event: 'SOSS Community Days', title: 'Cooking up Secure OCI Artifacts with SLSA', video: 'https://www.youtube.com/watch?v=eD6dX-1jkb0', type: 'talk' },
  // 2023 and earlier
  { year: '2023', event: 'KubeCon NA', title: 'KubeCon North America 2023', video: 'https://youtu.be/9rycN3g-pSs', type: 'talk' },
  { year: '2023', event: 'KubeCon EU', title: 'KubeCon Europe 2023', video: 'https://youtu.be/dlgQXrDfqzs', type: 'talk' },
  { year: '2023', event: 'Civo Navigate EU', title: 'Build an App with Spin and Wasm (with Matt Butcher)', video: 'https://youtu.be/9I0QTZeFkok', type: 'talk' },
  { year: '2023', event: 'Civo Navigate EU', title: 'Discover Civo\'s Latest Cloud Solutions: Kubernetes, GPUs', video: 'https://www.youtube.com/watch?v=s7SQarXK0KM', type: 'talk' },
  { year: '2022', event: 'KubeCon EU', title: 'KubeCon Europe 2022', video: 'https://youtu.be/u7vUA61sZI4', type: 'talk' },
  { year: '2022', event: 'KubeCon EU', title: 'KubeCon Europe 2022', video: 'https://youtu.be/ItUUqejdXr0', type: 'talk' },
  { year: '2021', event: 'KubeCon EU', title: 'KubeCon Europe 2021', video: 'https://youtu.be/btGFt5-37hs', type: 'talk' },
  { year: '2020', event: 'KubeCon EU', title: 'KubeCon Europe 2020', video: 'https://youtu.be/2Eqg-oKRIR8', type: 'talk' },
];

const publications = [
  {
    outlet: 'vCluster / Loft Labs',
    url: 'https://www.vcluster.com/authors/saiyam-pathak',
    articles: [
      { title: 'The vCluster Platform UI: Managing vind Clusters Visually', url: 'https://www.vcluster.com/blog/vind-platform-ui-manage-local-kubernetes-clusters-visually' },
      { title: 'Advanced Features: Sleep/Wake, Registry Proxy, Custom Networking', url: 'https://www.vcluster.com/blog/vind-advanced-features-sleep-wake-registry-proxy-custom-networking' },
      { title: 'CI/CD with vind: The setup-vind GitHub Action', url: 'https://www.vcluster.com/blog/vind-ci-cd-setup-vind-github-action-kubernetes-testing' },
      { title: 'External Nodes: Joining a GCP Instance to Your Local vind Cluster', url: 'https://www.vcluster.com/blog/vind-external-nodes-join-gcp-instance-local-kubernetes-cluster' },
      { title: 'Multi-Node vind Clusters: Real Scheduling, Real Node Drains', url: 'https://www.vcluster.com/blog/vind-multinode-kubernetes-cluster-scheduling-node-drain' },
      { title: 'Introduction to vind: Why I Replaced KinD with vCluster in Docker', url: 'https://www.vcluster.com/blog/introduction-to-vind-why-i-replaced-kind-with-vcluster-in-docker' },
      { title: 'Demystifying Karpenter on GCP: The Complete Setup Guide', url: 'https://www.vcluster.com/blog/karpenter-gcp-setup-guide-alpha-vcluster-auto-nodes' },
      { title: 'Introducing vCluster Auto Nodes: Practical Deep Dive', url: 'https://www.vcluster.com/blog/introducing-vcluster-auto-nodes-practical-deep-dive' },
      { title: 'NVIDIAScape: How vNode Prevents Container Breakout', url: 'https://www.vcluster.com/blog/nvidiascape-container-breakout-vnode-security' },
      { title: 'Bare Metal Kubernetes with GPU: Challenges and Multi-Tenancy', url: 'https://www.vcluster.com/blog/bare-metal-kubernetes-with-gpu-challenges-and-multi-tenancy-solutions' },
      { title: 'vCluster Performance Paradox: Save Millions Without Sacrificing Speed', url: 'https://www.vcluster.com/blog/vcluster-performance-paradox-kubernetes-cost-optimization' },
      { title: 'Multi-tenancy in 2025 and Beyond', url: 'https://www.vcluster.com/blog/multi-tenancy-in-2025-and-beyond' },
      { title: 'Ephemeral PR Environments using vCluster', url: 'https://www.vcluster.com/blog/ephemeral-pr-environment-using-vcluster' },
      { title: 'Kubernetes v1.33: Key Features & Updates', url: 'https://www.vcluster.com/blog/kubernetes-v-1-33-key-features-updates-and-what-you-need-to-know' },
      { title: 'Securing Multi-Tenant Kubernetes with Falco', url: 'https://www.vcluster.com/blog/securing-vcluster-with-falco' },
      { title: 'Kubernetes HPA - Is It Good to Be Used As Is?', url: 'https://www.vcluster.com/blog/kubernetes-hpa' },
    ],
  },
  {
    outlet: 'The New Stack',
    url: 'https://thenewstack.io',
    articles: [
      { title: 'How to Overcome Memory Usage Challenges with the Time Series Index', url: 'https://thenewstack.io/how-to-overcome-memory-usage-challenges-with-the-time-series-index/' },
      { title: 'How to Use InfluxDB with Its Python Client on Kubernetes', url: 'https://thenewstack.io/how-to-use-influxdb-with-its-python-client-on-kubernetes/' },
    ],
  },
  {
    outlet: 'Civo',
    url: 'https://www.civo.com/learn',
    articles: [
      { title: 'Chaos Engineering Experiments on Kubernetes using Litmus', url: 'https://www.civo.com/learn/chaos-engineering-kubernetes-litmus' },
      { title: 'Exposing Your Application to HTTPS with Traefik and cert-manager', url: 'https://www.civo.com/learn/exposing-applications-https-traefik' },
      { title: 'Get Up and Running with Kubeflow on Kubernetes', url: 'https://www.civo.com/learn/get-up-and-running-with-kubeflow-on-civo-kubernetes' },
      { title: 'Kube-ception: Kubernetes within Kubernetes using Harvester', url: 'https://www.civo.com/learn/kube-ception-kubernetes-within-kubernetes-within-kubernetes-using-harvester' },
      { title: 'Kubernetes Power for Virtual Machines using KubeVirt', url: 'https://www.civo.com/learn/kubernetes-power-for-virtual-machines-using-kubevirt' },
      { title: 'Level Up Your Development with DevPod', url: 'https://www.civo.com/learn/level-up-development-devpod' },
      { title: 'Why Are Network Policies in Kubernetes So Hard to Understand?', url: 'https://www.civo.com/learn/network-policies-kubernetes' },
      { title: 'Headlamp: Visualize Your Kubernetes Clusters with Ease', url: 'https://www.civo.com/learn/switching-on-the-cluster-insights-using-headlamp' },
      { title: 'Tips to Ace the CKA and CKAD Exams', url: 'https://www.civo.com/learn/tips-to-ace-cka-and-ckad-exams' },
      { title: 'Webkubectl: Running Kubectl Commands from Your Web Browser', url: 'https://www.civo.com/learn/webkubectl-running-kubectl-commands-from-your-web-browser' },
      { title: 'Ensuring YAML Best Practices using KubeLinter', url: 'https://www.civo.com/learn/yaml-best-practices-using-kubelinter' },
    ],
  },
];

const years = [...new Set(talks.map(t => t.year))].sort((a, b) => b - a);

function Badge({ text }) {
  return (
    <div className="inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.2em] mb-8"
      style={{ borderColor: 'rgba(5,202,255,0.2)', background: 'rgba(5,202,255,0.05)', color: 'var(--accent)' }}>
      {text}
    </div>
  );
}

export default function Resources() {
  return (
    <main className="pt-24">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(bookListJsonLd()) }} />
      {/* Header */}
      <section className="py-20 md:py-24">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <FadeIn className="text-center max-w-4xl mx-auto">
            <Badge text="Resources" />
            <h1 className="text-display mb-6">Talks, Books &<br className="hidden sm:block" /> Publications</h1>
            <p className="text-lg max-w-2xl mx-auto" style={{ color: 'var(--text-secondary)' }}>
              {talks.length}+ conference talks at KubeCon worldwide, free e-books on Kubernetes, platform engineering and GPU infrastructure, and technical publications across the cloud native ecosystem.
            </p>
          </FadeIn>
        </div>
      </section>

      {/* Free Books */}
      <section id="books" aria-labelledby="books-heading" className="scroll-mt-24 py-16 md:py-20 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="mb-8 max-w-3xl">
            <h2 id="books-heading" className="text-3xl md:text-4xl font-extrabold mb-3" style={{ color: 'var(--text-primary)' }}>Free Kubernetes &amp; platform engineering books</h2>
            <p className="text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Prepare for CKA, CKS or CNPE with original, hands-on practice scenarios, or learn how to run GPU workloads on Kubernetes. Each book below is pay-what-you-want on Gumroad; enter 0 to download it for free.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
            {books.map(book => <BookCard key={book.id} book={book} />)}
          </div>

          <div className="mt-8 rounded-xl border p-4 flex flex-wrap gap-3 items-center justify-between" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-card)' }}>
            <div className="flex items-center gap-4">
              <img src="/img/visuals-cover.svg" alt="" width="48" height="64" loading="lazy" className="w-12 h-16 rounded object-contain shrink-0" />
              <div>
                <h3 className="font-semibold" style={{ color: 'var(--text-primary)' }}>Cloud Native Visuals by Kubesimplify</h3>
                <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>An additional free collection of community-created visual guides for Kubernetes, Docker and CNCF projects.</p>
              </div>
            </div>
            <a href="https://saiyampathak.gumroad.com/l/visualbook" target="_blank" rel="noopener noreferrer" className="font-semibold text-sm hover:underline" style={{ color: 'var(--accent)' }}>Get the visual guides ↗</a>
          </div>
          <p className="text-xs leading-relaxed mt-5" style={{ color: 'var(--text-muted)' }}>The certification practice books are independent community resources and contain original exercises, not live exam questions.</p>
        </div>
      </section>

      {/* Conference Talks */}
      <section className="py-20 md:py-24 border-t" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-secondary)' }}>
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <FadeIn className="mb-12">
            <h2 className="text-3xl md:text-4xl font-extrabold mb-2" style={{ color: 'var(--text-primary)' }}>Conference Talks & Keynotes</h2>
            <p className="text-base" style={{ color: 'var(--text-secondary)' }}>
              {talks.length}+ talks at KubeCon, FOSDEM, ContainerDays, WasmCon, KCDs, and more.
            </p>
          </FadeIn>

          {years.map((year) => (
            <FadeIn key={year} className="mb-10 last:mb-0">
              <h3 className="text-xl font-bold mb-4 flex items-center gap-3" style={{ color: 'var(--text-primary)' }}>
                <span className="px-3 py-1 rounded-lg text-sm font-bold gradient-bg text-gray-950">{year}</span>
                <span className="text-sm font-normal" style={{ color: 'var(--text-muted)' }}>
                  ({talks.filter(t => t.year === year).length} talks)
                </span>
                <span className="flex-1 h-px" style={{ background: 'var(--border-subtle)' }} />
              </h3>
              <div className="grid gap-2.5">
                {talks.filter(t => t.year === year).map((talk, i) => (
                  <div key={i} className="glass-card rounded-xl p-4 flex items-center gap-4 group hover:border-[rgba(5,202,255,0.2)] transition-all">
                    <div className="flex-shrink-0 w-9 h-9 rounded-lg flex items-center justify-center text-xs font-bold"
                      style={{ background: talk.type === 'keynote' ? 'rgba(92,255,104,0.15)' : 'rgba(5,202,255,0.1)', color: talk.type === 'keynote' ? 'var(--accent-secondary)' : 'var(--accent)' }}>
                      {talk.type === 'keynote' ? '🎤' : '🎙'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold leading-snug" style={{ color: 'var(--text-primary)' }}>{talk.title}</p>
                      <p className="text-xs mt-0.5 flex items-center gap-2" style={{ color: 'var(--text-muted)' }}>
                        {talk.event}
                        {talk.type === 'keynote' && (
                          <span className="px-1.5 py-0.5 rounded text-[8px] font-bold uppercase" style={{ background: 'rgba(92,255,104,0.15)', color: 'var(--accent-secondary)' }}>Keynote</span>
                        )}
                      </p>
                    </div>
                    {talk.video && (
                      <a href={talk.video} target="_blank" rel="noopener noreferrer"
                        className="flex-shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all hover:scale-105"
                        style={{ background: 'rgba(5,202,255,0.1)', color: 'var(--accent)', border: '1px solid rgba(5,202,255,0.2)' }}>
                        Watch ▶
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </FadeIn>
          ))}
        </div>
      </section>

      {/* Publications */}
      <section className="py-20 md:py-24 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <FadeIn className="mb-12">
            <h2 className="text-3xl md:text-4xl font-extrabold mb-2" style={{ color: 'var(--text-primary)' }}>Publications</h2>
            <p className="text-base" style={{ color: 'var(--text-secondary)' }}>Technical articles published across industry-leading platforms.</p>
          </FadeIn>

          <div className="space-y-8">
            {publications.map((pub, i) => (
              <FadeIn key={i} delay={i * 0.1}>
                <div className="glass-card rounded-2xl p-6 md:p-8">
                  <div className="flex items-center justify-between mb-5">
                    <h3 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>{pub.outlet}</h3>
                    {pub.url && (
                      <a href={pub.url} target="_blank" rel="noopener noreferrer"
                        className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                        View all &rarr;
                      </a>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {pub.articles.map((a, j) => (
                      <div key={j}>
                        {a.url ? (
                          <a href={a.url} target="_blank" rel="noopener noreferrer"
                            className="flex items-start gap-2 text-sm p-2 rounded-lg hover:bg-[var(--border-subtle)] transition-colors group">
                            <span className="mt-1.5 w-1 h-1 rounded-full flex-shrink-0" style={{ background: 'var(--accent)' }} />
                            <span className="group-hover:underline" style={{ color: 'var(--text-secondary)' }}>{a.title}</span>
                          </a>
                        ) : (
                          <div className="flex items-start gap-2 text-sm p-2">
                            <span className="mt-1.5 w-1 h-1 rounded-full flex-shrink-0" style={{ background: 'var(--text-muted)' }} />
                            <span style={{ color: 'var(--text-muted)' }}>{a.title}</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>

          <FadeIn className="text-center mt-10" delay={0.2}>
            <a href="https://blog.kubesimplify.com/"
              className="inline-flex items-center gap-2 text-sm font-semibold group" style={{ color: 'var(--accent)' }}>
              Read more on the Kubesimplify blog
              <svg className="w-4 h-4 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
              </svg>
            </a>
          </FadeIn>
        </div>
      </section>
    </main>
  );
}
