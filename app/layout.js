import { Inter } from 'next/font/google';
import './globals.css';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import AnalyticsBeacon from '@/components/AnalyticsBeacon';
import { safeJsonLd } from '@/lib/jsonld';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata = {
  metadataBase: new URL('https://kubesimplify.com'),
  title: {
    default: 'Kubesimplify | Kubernetes, Cloud Native & AI Infrastructure Education',
    template: '%s | Kubesimplify',
  },
  description:
    'Learn Kubernetes, cloud native engineering and AI infrastructure with practical tutorials, free learning roadmaps, books, workshops and open source tools from practitioners.',
  icons: { icon: '/img/favicon.ico' },
  creator: 'Kubesimplify',
  publisher: 'Kubesimplify',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://kubesimplify.com',
    siteName: 'Kubesimplify',
    title: 'Kubesimplify | Kubernetes, Cloud Native & AI Infrastructure Education',
    description:
      'Practical Kubernetes, cloud native and AI infrastructure tutorials, books, roadmaps, workshops and open source tools.',
    images: [
      {
        url: 'https://kubesimplify.com/img/og.png',
        width: 1200,
        height: 630,
        alt: 'Kubesimplify | Kubernetes, Cloud Native & AI Infrastructure Education',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    site: '@kubesimplify',
    creator: '@saiyampathak',
    title: 'Kubesimplify | Kubernetes, Cloud Native & AI Infrastructure Education',
    description:
      'Practical Kubernetes, cloud native and AI infrastructure tutorials, books, roadmaps, workshops and open source tools.',
    images: ['https://kubesimplify.com/img/og.png'],
  },
  alternates: {
    canonical: 'https://kubesimplify.com/',
  },
  other: {
    'theme-color': '#05CAFF',
  },
};

// JSON-LD structured data
const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': ['Organization', 'EducationalOrganization'],
      '@id': 'https://kubesimplify.com#org',
      name: 'Kubesimplify',
      url: 'https://kubesimplify.com',
      logo: 'https://kubesimplify.com/img/color.svg',
      description:
        'Kubesimplify simplifies Cloud Native and AI education through expert-led workshops, deep-dive content, and open source tools.',
      founder: {
        '@type': 'Person',
        name: 'Saiyam Pathak',
        jobTitle: 'KubeCon Co-Chair, CNCF TAG Operational Resilience Chair',
      },
      sameAs: [
        'https://www.youtube.com/@kubesimplify',
        'https://x.com/kubesimplify',
        'https://www.linkedin.com/company/kubesimplify/',
        'https://github.com/kubesimplify',
      ],
      contactPoint: {
        '@type': 'ContactPoint',
        email: 'contact@kubesimplify.com',
        contactType: 'business',
      },
    },
  ],
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${inter.variable} dark`} suppressHydrationWarning>
      <head>
        {/* No-flash theme init. Runs BEFORE body paint so the page renders
            in the user's preferred theme on first frame. Must be inline +
            blocking to avoid FOUC. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var s=localStorage.getItem('theme');var d=s?s==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.classList.toggle('dark',d);}catch(e){}})();`,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
        />
        {/* Cloudflare Web Analytics — privacy-friendly, no cookies */}
        <script
          defer
          src="https://static.cloudflareinsights.com/beacon.min.js"
          data-cf-beacon='{"token": "fd84aab7fecc4b96a32ec36f2ef3e43f"}'
        />
      </head>
      <body className="font-sans noise-overlay">
        <AnalyticsBeacon />
        <Navbar />
        {children}
        <Footer />
      </body>
    </html>
  );
}
