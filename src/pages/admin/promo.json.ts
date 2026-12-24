import type { APIRoute } from 'astro';
import { readFileSync } from 'node:fs';
import { hashOf } from '../../lib/post-file.mjs';

// The homepage posters as they are in this build, for the back office.
export const GET: APIRoute = () => {
  const text = readFileSync('src/data/promo/home.json', 'utf8');
  return new Response(JSON.stringify({ hash: hashOf(text), data: JSON.parse(text) }), { headers: { 'content-type': 'application/json' } });
};
