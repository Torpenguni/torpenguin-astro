#!/usr/bin/env node
// gen-redirects.mjs — build public/serve.json so the Railway static server
// (`serve`) issues real 301s from each old flat WordPress URL (/<slug>) to the
// new structured URL (/<category>/<slug>). WP was flat; the new site nests by
// category. Keys are DECODED (real Thai) to match the request path.

import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const DIR = 'src/content/post';
const RESERVED = new Set([
  'start-business', 'operations', 'cost-profit', 'marketing', 'mindset', 'case-studies', 'news',
  'trends', 'interviews', 'how-to', 'feasibility', // retired categories, redirected below
  'events', 'supplier-guides',
  'about', 'partner', 'contact', 'privacy', 'terms', 'search', 'watch',
  'tag', 'author', 'admin', 'imported', 'page',
]);

const files = (await readdir(DIR)).filter((f) => f.endsWith('.md'));
const moves = JSON.parse(await readFile('src/data/category-moves.json', 'utf8'));
// Retired category pages → the category that took over most of their posts.
const RETIRED = { 'how-to': 'operations', feasibility: 'start-business', interviews: 'case-studies', trends: 'news' };
const redirects = Object.entries(RETIRED).flatMap(([from, to]) => [
  { source: `/${from}`, destination: `/${to}`, type: 301 },
  { source: `/${from}/page/:n`, destination: `/${to}`, type: 301 },
]);
// Contact and Work with us are now one page: About us.
for (const from of ['/contact', '/partner']) redirects.push({ source: from, destination: '/about', type: 301 });
// Old WordPress category archives → the closest section here (first match wins, most specific first).
const WP_CATEGORIES = {
  'article/management': 'operations', 'article/staffmanagement': 'operations', 'article/foodmanagement': 'operations',
  'article/restauranttechnology': 'operations', 'article/restaurant': 'start-business', 'article/accounting': 'cost-profit',
  'article/marketing': 'marketing', 'article/restaurantmarketing': 'marketing', 'article/findcustomer': 'marketing',
  'article/mindset': 'mindset', article: 'start-business', casestudy: 'case-studies', interview: 'case-studies',
  reviews: 'case-studies', news: 'news', events: 'events', uncategorized: 'news',
};
for (const [from, to] of Object.entries(WP_CATEGORIES)) {
  redirects.push({ source: `/category/${from}`, destination: `/${to}`, type: 301 });
  redirects.push({ source: `/category/${from}/page/:n`, destination: `/${to}`, type: 301 });
}
// Old WordPress pages.
const WP_PAGES = {
  'privacy-policy': '/privacy', 'cookie-policy': '/privacy', 'term-buy-ticket': '/terms', services: '/about', benefits: '/about',
  testimonials: '/about', 'business-ecosystem': '/about', 'event-hub': '/events', 'บทความ-torpenguin': '/', 'search-results': '/search',
  'author-posts': '/about', portfolio: '/', 'portfolio/:slug': '/', feed: '/rss.xml',
  'event-calendar': '/events', 'event-calendar/:slug': '/events', 'event-calendar/:a/:b': '/events', 'event-calendar/:a/:b/:c': '/events', 'sitemap_index.xml': '/sitemap-index.xml',
};
for (const id of ['cc32d9ddbcaa6e35', '2c3658d4d38a20e0', '5053144919222c1f', '7e16ae8a61ad0b6e', '00ae8e9711004fa8', '676d2278d6b26dca', '8a6137f6b4aea1e5']) { WP_PAGES[`author/${id}`] = '/author/torpenguin'; WP_PAGES[`author/${id}/page/:n`] = '/author/torpenguin'; }
for (const [from, to] of Object.entries(WP_PAGES)) redirects.push({ source: `/${from}`, destination: to, type: 301 });
// Articles whose address changed on the old site. WordPress forwarded the old address by itself; articles still link to it.
const renamed = JSON.parse(await readFile('src/data/wp-renamed.json', 'utf8'));
for (const [from, to] of Object.entries(renamed)) {
  const cat = (await readFile(`src/content/post/${to}.md`, 'utf8')).match(/^category:\s*["']?([\w-]+)/m)[1];
  redirects.push({ source: `/${from}`, destination: `/${cat}/${to}`, type: 301 });
}
for (const [from, to] of [['การจัดการพนักงาน', 'operations'], ['การตลาดร้านอาหาร', 'marketing'], ['ห้องน้ำร้านอุอาหาร', 'start-business/ห้องน้ำร้านอาหาร'], ['tag/กาแฟรถเข็น', 'start-business'], ['category/staffmanagement', 'operations'], ['จากโปรกอล์ฟสู่โปรคอฟฟี', 'case-studies/hey-coffee']]) redirects.push({ source: `/${from}`, destination: `/${to}`, type: 301 });
// Old tag pages that have no page here (list made by checking every old tag address).
const deadTags = JSON.parse(await readFile('src/data/wp-tags.json', 'utf8'));
for (const [tag, to] of Object.entries(deadTags)) redirects.push({ source: `/tag/${tag}`, destination: to, type: 301 });
// WordPress cut long Thai tag addresses at 200 encoded characters. Send each cut address to the full one.
const tagSlug = (t) => t.trim().toLowerCase().replace(/[/\\\s]+/g, '-').replace(/[^\p{L}\p{M}\p{N}-]+/gu, '').replace(/-+/g, '-').replace(/^-|-$/g, '');
const tagSlugs = new Set();
for (const f of (await import('node:fs')).readdirSync('src/content/post')) {
  const src = await readFile(`src/content/post/${f}`, 'utf8');
  const m = src.match(/^tags:\s*(\[.*\])\s*$/m);
  if (m && !/^draft:\s*true/m.test(src)) for (const t of JSON.parse(m[1])) tagSlugs.add(tagSlug(t));
}
const cutTags = new Set();
for (const t of tagSlugs) {
  if (encodeURIComponent(t).length <= 200) continue;
  let short = t;
  while (encodeURIComponent(short).length > 200) short = short.slice(0, -1);
  short = short.replace(/-+$/, '');
  if (tagSlugs.has(short) || cutTags.has(short)) continue;
  cutTags.add(short);
  redirects.push({ source: `/tag/${short}`, destination: `/tag/${t}`, type: 301 });
}
let skipped = 0;

for (const f of files) {
  const slug = f.replace(/\.md$/, '');
  const body = await readFile(path.join(DIR, f), 'utf8');
  const cat = body.match(/^category:\s*(\S+)/m)?.[1];
  if (!cat) { skipped++; continue; }

  if (/^draft:\s*true/m.test(body)) { skipped++; continue; }

  let decoded;
  try { decoded = decodeURIComponent(slug); } catch { decoded = slug; }
  if (RESERVED.has(decoded) || RESERVED.has(slug)) { skipped++; continue; }

  redirects.push({ source: `/${decoded}`, destination: `/${cat}/${decoded}`, type: 301 });

  // Posts that moved category keep their old /<category>/<slug> URL working.
  for (const from of moves[slug] ?? []) {
    if (from !== cat) redirects.push({ source: `/${from}/${decoded}`, destination: `/${cat}/${decoded}`, type: 301 });
  }
}

// serve (serve-handler) config. `trailingSlash:false` keeps canonical URLs tidy.
// Cloudflare sits in front and keeps pages: 5 minutes, so a new article shows quickly. Built assets never change; images keep a day.
const cache = (source, value) => ({ source, headers: [{ key: 'Cache-Control', value }] });
const headers = [
  cache('**', 'public, max-age=0, s-maxage=300, must-revalidate'),
  cache('**/*.@(jpg|jpeg|png|webp|gif|svg|ico)', 'public, max-age=86400, s-maxage=604800'),
  // Crawlers must always get the current list of pages.
  cache('**/*.@(xml|txt)', 'no-store'),
  cache('_astro/**', 'public, max-age=31536000, immutable'),
  // The back office must see the articles of the build that is live now.
  cache('admin/**', 'no-store'),
  cache('admin', 'no-store'),
];
const config = { trailingSlash: false, redirects, headers };
await writeFile('public/serve.json', JSON.stringify(config, null, 0) + '\n');
console.log(`Wrote public/serve.json with ${redirects.length} 301s (skipped ${skipped}).`);
