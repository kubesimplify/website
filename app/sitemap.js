import { getAllPosts, getAllTags, getAllAuthors, SITE } from '@/lib/blog';
import { getAllSeries } from '@/lib/series';
import { getAllHubs } from '@/lib/hubs';

const POSTS_PER_PAGE = 15;

function lastModified(post) {
  const published = new Date(post.datePublished);
  const updated = new Date(post.dateModified || post.datePublished);
  if (!Number.isFinite(published.getTime())) return undefined;
  return Number.isFinite(updated.getTime()) && updated >= published
    ? updated.toISOString()
    : published.toISOString();
}

export default function sitemap() {
  // The standard Next export is deployed to blog.kubesimplify.com.
  // The GitHub Pages postprocessor replaces sitemap.xml and robots.txt
  // with the main-domain versions (see scripts/make-gh-pages-redirects.mjs).
  const allPosts = getAllPosts().filter((post) => !post.draft);
  const totalPages = Math.max(1, Math.ceil(allPosts.length / POSTS_PER_PAGE));
  return [
    { url: `${SITE.url}/` },
    { url: `${SITE.url}/authors` },
    { url: `${SITE.url}/write` },
    ...allPosts.map((p) => ({
      url: `${SITE.url}/${p.slug}`,
      lastModified: lastModified(p),
    })),
    ...getAllTags().map(({ tag }) => ({
      url: `${SITE.url}/tag/${encodeURIComponent(tag)}`,
    })),
    ...getAllAuthors().map(({ handle }) => ({
      url: `${SITE.url}/author/${encodeURIComponent(handle)}`,
    })),
    ...getAllHubs().map((hub) => ({ url: `${SITE.url}/hub/${hub.slug}` })),
    ...Array.from({ length: totalPages - 1 }, (_, i) => ({
      url: `${SITE.url}/page/${i + 2}`,
    })),
    { url: `${SITE.url}/series` },
    ...getAllSeries().map((series) => ({ url: `${SITE.url}/series/${series.slug}` })),
  ];
}
