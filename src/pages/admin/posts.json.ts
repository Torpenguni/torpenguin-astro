import type { APIRoute } from 'astro';
import { sourcePosts } from '../../lib/cms-source';

// The list in the back office: every article on the site, without its text.
export const GET: APIRoute = () => new Response(JSON.stringify(
  sourcePosts().map(({ slug, key, hash, url, data: d }) => ({ slug, key, hash, url, title: d.title, category: d.category, date: d.publishedAt, image: d.image, draft: !!d.draft })),
), { headers: { 'content-type': 'application/json' } });
