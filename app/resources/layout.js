const title = 'Free Kubernetes Books: CKA, CKS, CNPE & GPU Resources';
const description =
  'Find Kubernetes certification study books for CKA, CKS and CNPE, GPU infrastructure learning material, conference talks and publications by the Kubesimplify community.';

export const metadata = {
  title,
  description,
  alternates: { canonical: 'https://kubesimplify.com/resources' },
  openGraph: {
    type: 'website',
    url: 'https://kubesimplify.com/resources',
    title,
    description,
    images: [{ url: 'https://kubesimplify.com/img/og.png', width: 1200, height: 630 }],
  },
  twitter: {
    card: 'summary_large_image',
    title,
    description,
    images: ['https://kubesimplify.com/img/og.png'],
  },
};

export default function ResourcesLayout({ children }) {
  return children;
}
