import type { APIRoute } from 'astro';
import { getAllPosts } from '../lib/content';

const SITE = 'https://torpenguin.com';
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

// Every article, with lastmod from updatedAt (falls back to publishedAt).
export const GET: APIRoute = async () => {
  const posts = await getAllPosts();
  const urls = posts
    .map((p) => {
      const loc = esc(encodeURI(`${SITE}/${p.category}/${p.slug}`));
      const mod = (p.updatedAt ?? p.publishedAt).toISOString();
      const img = p.image ? `\n    <image:image><image:loc>${esc(encodeURI(new URL(p.image, SITE).href))}</image:loc></image:image>` : '';
      return `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${mod}</lastmod>${img}\n  </url>`;
    })
    .join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls}
</urlset>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
