#!/usr/bin/env node
// Puts articles published at /admin into src/content/post. Run by .github/workflows/cms-publish.yml:
//   node scripts/cms-sync.mjs fetch    collect queued articles, check them, write the files + pictures
//   (the workflow then builds the whole site, and commits and pushes only if the build passes)
//   node scripts/cms-sync.mjs report ok|failed ["reason"]
// One bad article is sent back to its editor and does not hold up the others.
import { readFile, writeFile, mkdir, appendFile } from 'node:fs/promises';
import { existsSync, readdirSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { parsePost, stringifyPost, hashOf } from '../src/lib/post-file.mjs';
import { postSchema } from '../src/lib/post-schema.mjs';

const SUPABASE = 'https://pqxbieixljqfqjhycmxw.supabase.co';
const MEDIA = `${SUPABASE}/storage/v1/object/public/cms-media/`;
const STATE = process.env.CMS_STATE ?? '/tmp/cms-results.json';
const DIR = 'src/content/post';

async function call(action, extra = {}) {
  // GitHub signs a short-lived token that says which repository and workflow is asking.
  const { ACTIONS_ID_TOKEN_REQUEST_URL: url, ACTIONS_ID_TOKEN_REQUEST_TOKEN: key } = process.env;
  const t = await fetch(`${url}&audience=torpenguin-cms`, { headers: { authorization: `Bearer ${key}` } });
  if (!t.ok) throw new Error(`GitHub token ${t.status}`);
  const r = await fetch(`${SUPABASE}/functions/v1/cms`, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${(await t.json()).value}` }, body: JSON.stringify({ action, ...extra }),
  });
  if (!r.ok) throw new Error(`cms ${action} ${r.status} ${await r.text()}`);
  return r.json();
}
const output = (k, v) => process.env.GITHUB_OUTPUT && appendFile(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);

const TYPES = { webp: (b) => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP', jpg: (b) => b[0] === 0xff && b[1] === 0xd8, png: (b) => b.readUInt32BE(0) === 0x89504e47 };

/** Pictures were uploaded to temporary storage: copy them into the site and point the article at the copies. */
async function localImages(text) {
  const found = new Map();
  for (const [url, file] of text.matchAll(new RegExp(`${MEDIA.replace(/[.?]/g, '\\$&')}([\\w./-]+)`, 'g'))) found.set(url, file);
  // Longest first, so one address that starts with another is not cut short.
  for (const [url, file] of [...found].sort((a, b) => b[0].length - a[0].length)) {
    const m = file.match(/^(\d{4}-\d\d)\/([a-z0-9-]{8,80})\.(webp|jpg|png)$/);
    if (!m) throw new Error(`ที่อยู่รูปไม่ถูกต้อง: ${file}`);
    const path = `/articles/cms/${file}`;
    if (!existsSync(`public${path}`)) {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`โหลดรูปไม่ได้: ${file}`);
      const bytes = Buffer.from(await r.arrayBuffer());
      if (bytes.length > 4_200_000 || !TYPES[m[3]](bytes)) throw new Error(`ไฟล์รูปไม่ถูกต้อง: ${file}`);
      await mkdir(`public/articles/cms/${m[1]}`, { recursive: true });
      await writeFile(`public${path}`, bytes);
    }
    text = text.replaceAll(url, path);
  }
  return text;
}

const PROMO = 'src/data/promo/home.json';
/** The homepage posters: one JSON file. The database function has already checked every field. */
async function applyPromo(post) {
  const now = await readFile(PROMO, 'utf8');
  if (hashOf(now) !== post.base_hash) throw new Error('conflict');
  const { items } = JSON.parse(await localImages(JSON.stringify(post.data)));
  if (!Array.isArray(items) || items.some((x) => !x.title || !x.kind || !/^(https:\/\/|\/(?!\/))/.test(x.url))) throw new Error('ข้อมูลโปสเตอร์ไม่ครบ');
  const text = `${JSON.stringify({ items }, null, 2)}\n`;
  await writeFile(PROMO, text);
  return { hash: hashOf(text), before: { hash: hashOf(now), data: JSON.parse(now), body: '' }, after: { data: { items }, body: '' } };
}

export async function apply(post) {
  if (post.slug === '@promo') return applyPromo(post);
  // Match the file name exactly; Thai names can be stored in more than one Unicode form.
  const known = readdirSync(DIR).find((f) => f.normalize('NFC') === `${post.slug}.md`.normalize('NFC'));
  const file = `${DIR}/${known ?? `${post.slug}.md`}`;
  if (!/^[\p{L}\p{N}][\p{L}\p{M}\p{N}%._-]*$/u.test(post.slug) || post.slug.includes('..')) throw new Error('ที่อยู่บทความใช้ไม่ได้');
  const now = known ? await readFile(file, 'utf8') : null;
  const nowHash = now === null ? null : hashOf(now);
  // The file changed on the site since this editor opened it (someone else, or a change made in code).
  if (nowHash !== (post.base_hash ?? null)) throw new Error(now === null ? 'บทความนี้ถูกลบออกจากเว็บไปแล้ว' : 'conflict');

  const { data, body } = JSON.parse(await localImages(JSON.stringify({ data: post.data, body: post.body })));
  const text = stringifyPost(data, body);
  const back = parsePost(text);
  const check = postSchema.safeParse(back.data);
  if (!check.success) throw new Error(check.error.issues.slice(0, 3).map((i) => `${i.path.join('.')}: ${i.message}`).join(' / '));
  if (!isDeepStrictEqual(check.data, postSchema.parse(data))) throw new Error('ข้อมูลบทความอ่านกลับไม่ตรง');
  await writeFile(file, text);

  // A published article that moves to another category keeps its old address working.
  if (now !== null) {
    const old = parsePost(now).data;
    if (old.category !== data.category && !old.draft) {
      const path = 'src/data/category-moves.json';
      const moves = JSON.parse(await readFile(path, 'utf8'));
      const key = file.slice(DIR.length + 1, -3);
      moves[key] = [...new Set([...(moves[key] ?? []), old.category])];
      await writeFile(path, `${JSON.stringify(moves, null, 1)}\n`);
    }
  }
  return { hash: hashOf(text), before: now === null ? undefined : { hash: nowHash, ...parsePost(now) }, after: { data, body } };
}

const [cmd, arg, reason] = process.argv.slice(2);
if (cmd === 'fetch') {
  const { posts } = await call('queue');
  const results = [];
  for (const p of posts) {
    try {
      results.push({ id: p.id, version: p.version, slug: p.slug, who: p.updated_by_name, ok: true, ...(await apply(p)) });
      console.log(`✓ ${p.slug} (${p.updated_by_name})`);
    } catch (e) {
      results.push({ id: p.id, version: p.version, slug: p.slug, ok: false, error: e.message });
      console.log(`✗ ${p.slug}: ${e.message}`);
    }
  }
  await writeFile(STATE, JSON.stringify(results));
  await output('write', results.some((r) => r.ok));
  await output('any', results.length > 0);
} else if (cmd === 'report') {
  let results = JSON.parse(await readFile(STATE, 'utf8'));
  if (arg !== 'ok') results = results.map((r) => (r.ok ? { ...r, ok: false, error: reason || 'สร้างเว็บไม่ผ่าน บทความยังไม่ขึ้น' } : r));
  if (results.length) await call('done', { results });
}
