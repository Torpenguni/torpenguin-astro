import type { APIRoute } from 'astro';
import { categories } from '../data/categories';
import { authors, getAllPosts, getAllTagSlugs, getPostsByTag } from '../lib/content';

const SITE = 'https://torpenguin.com';
// Same rule as src/pages/tag/[tag]/index.astro: under 3 posts = noindex,
// so those tag pages must not be in the sitemap either.
const MIN_TAG_POSTS = 3;

export const GET: APIRoute = async () => {
  const posts = await getAllPosts();
  const latest = (cat?: string) => {
    const list = cat ? posts.filter((p) => p.category === cat) : posts;
    const d = list.map((p) => (p.updatedAt ?? p.publishedAt).getTime());
    return d.length ? new Date(Math.max(...d)).toISOString() : undefined;
  };

  const entries: { path: string; lastmod?: string }[] = [
    { path: '/', lastmod: latest() },
    { path: '/about' },
    { path: '/partner' },
    { path: '/contact' },
    { path: '/watch' },
  ];

  for (const c of categories) {
    const lm = latest(c.slug);
    if (lm) entries.push({ path: `/${c.slug}`, lastmod: lm });
  }

  for (const a of Object.values(authors)) {
    if (posts.some((p) => p.author === a.slug)) entries.push({ path: `/author/${a.slug}` });
  }

  for (const { slug } of await getAllTagSlugs()) {
    const tagged = await getPostsByTag(slug);
    if (tagged.length < MIN_TAG_POSTS) continue;
    const lm = Math.max(...tagged.map((p) => (p.updatedAt ?? p.publishedAt).getTime()));
    entries.push({ path: `/tag/${slug}`, lastmod: new Date(lm).toISOString() });
  }

  const urls = entries
    .map(({ path, lastmod }) => {
      const loc = encodeURI(`${SITE}${path === '/' ? '/' : path}`).replace(/&/g, '&amp;');
      return `  <url><loc>${loc}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
