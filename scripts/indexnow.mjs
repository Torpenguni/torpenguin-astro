#!/usr/bin/env node
// Tells Bing (which ChatGPT search and Copilot draw on) which pages changed, through IndexNow.
// Runs beside the server after each Railway deploy: waits until this build is live, then sends
// the pages changed in the last 3 days. It never stops the site: any failure is only logged.
import { readFile } from 'node:fs/promises';

const HOST = 'torpenguin.com';
const KEY = 'e49dd5b1bab1a342a385f23ed9f9476c';
// Every address changed in the Dec 23 2026 move from WordPress, so all of them are sent until this date.
const SEND_ALL_UNTIL = Date.parse('2026-12-25T00:00:00+07:00');
const RECENT = 3 * 24 * 60 * 60 * 1000;

if (!process.env.RAILWAY_ENVIRONMENT) process.exit(0);
try {
  const xml = await readFile('dist/sitemap-0.xml', 'utf8');
  const pages = [...xml.matchAll(/<url><loc>(.*?)<\/loc>(?:<lastmod>(.*?)<\/lastmod>)?/g)];
  const all = Date.now() < SEND_ALL_UNTIL;
  const urlList = pages.filter(([, , mod]) => all || (mod && Date.now() - Date.parse(mod) < RECENT)).map(([, loc]) => loc);
  if (urlList.length === 0) { console.log('[indexnow] nothing new'); process.exit(0); }
  await new Promise((r) => setTimeout(r, 120_000));
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList }),
    signal: AbortSignal.timeout(30_000),
  });
  console.log(`[indexnow] sent ${urlList.length} pages: ${res.status}`);
} catch (e) {
  console.log(`[indexnow] skipped: ${e.message}`);
}
