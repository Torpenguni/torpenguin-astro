#!/usr/bin/env node
// fetch-pending-images.mjs — download pictures the importer could not get from
// torpenguin.com (Cloudflare blocks cloud servers). Run it from an office
// computer, or after allowing the server in Cloudflare:
//
//   node scripts/fetch-pending-images.mjs
//
// Covers come from scripts/pending-images.json; in-article pictures from the
// "pending-image" comments in the posts. Safe to re-run: only what is still
// missing is fetched, and the list shrinks as pictures arrive.

import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import sharp from 'sharp';

const POSTS = 'src/content/post';
const LIST = 'scripts/pending-images.json';
const pending = JSON.parse(await readFile(LIST, 'utf8'));
let ok = 0, failed = 0;

async function get(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (!res.ok || !(res.headers.get('content-type') ?? '').startsWith('image/')) throw new Error(`HTTP ${res.status}`);
    const out = await sharp(Buffer.from(await res.arrayBuffer())).rotate()
      .resize({ width: 1200, withoutEnlargement: true }).webp({ quality: 76 }).toBuffer();
    const file = `img-${createHash('md5').update(url).digest('hex').slice(0, 16)}.webp`;
    await writeFile(path.join('public/imported', file), out);
    ok++;
    return `/imported/${file}`;
  } catch (e) {
    failed++;
    console.log(`✗ ${e.message}  ${url}`);
    return null;
  }
}

for (const [file, { cover }] of Object.entries(pending)) {
  const p = path.join(POSTS, file);
  let src = await readFile(p, 'utf8');
  let left = false;
  // Some posts use an in-article picture as a stand-in cover; the real one replaces it.
  if (cover) {
    const img = await get(cover);
    if (img) {
      const [head, ...rest] = src.split('\n---');
      src = [head.replace(/\nimage:.*/, '') + `\nimage: "${img}"`, ...rest].join('\n---');
    }
    else left = true;
  }
  for (const [whole, url, alt] of [...src.matchAll(/<!-- pending-image (\S+) \| (.*?) -->/g)]) {
    const img = await get(url);
    if (img) src = src.replace(whole, () => `<img src="${img}" alt="${alt}" loading="lazy">`);
    else left = true;
  }
  await writeFile(p, src);
  if (!left) delete pending[file];
}
await writeFile(LIST, JSON.stringify(pending, null, 1));
console.log(`Done: ${ok} downloaded, ${failed} failed, ${Object.keys(pending).length} posts still waiting.`);
