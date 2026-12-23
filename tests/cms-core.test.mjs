import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { postPath, slugify, parsePost, buildPost, cleanBody, cleanFile, checkImage, isHtml } from '../supabase/functions/cms/core.js';
const base = { title: 'ทดสอบ', category: 'news', publishedAt: '2026-12-23T10:00' };
test('only article files can be named', () => {
  for (const p of ['../../pages/index.astro', 'a/b.md', 'x.astro', '..md', '.md', 'a..b.md', 'a%2f.md', '', null]) assert.throws(() => postPath(p), undefined, String(p));
  for (const f of readdirSync('src/content/post').filter((f) => f.endsWith('.md'))) assert.equal(postPath(f), `src/content/post/${f}`);
});
test('every article survives open and save', () => {
  for (const f of readdirSync('src/content/post').filter((f) => f.endsWith('.md'))) {
    const old = parsePost(readFileSync(`src/content/post/${f}`, 'utf8'));
    const next = parsePost(buildPost(old, old.data, undefined, '2026-12-23T10:00:00'));
    assert.equal(next.body.trim(), old.body.trim(), f);
    for (const k of Object.keys(old.data)) if (!['updatedAt', 'publishedAt'].includes(k) && old.data[k] !== '' && old.data[k] !== false && old.data[k]?.length !== 0) assert.deepEqual(next.data[k], typeof old.data[k] === 'string' ? old.data[k].trim() : old.data[k], `${f} ${k}`);
  }
});
test('body cleaning', () => {
  const out = cleanBody('<p onclick="x()">ก<script>alert(1)</script></p>\n\n   <p><a href="javascript:x">ข</a><img src="/uploads/a.webp" onerror="x()"></p><iframe src="https://evil.com/x"></iframe><iframe src="https://www.youtube.com/embed/abc"></iframe><iframe srcdoc="<script>"></iframe>');
  assert.doesNotMatch(out, /script|onclick|onerror|javascript|evil|srcdoc|\n\n/);
  assert.match(out, /youtube\.com\/embed\/abc/);
  assert.throws(() => cleanBody('text <script>x</script>'));
  assert.throws(() => cleanBody('<p><img src="data:image/png;base64,xx"></p>'));
});
test('rules', () => {
  assert.throws(() => buildPost(null, base, ''), /เนื้อหา/);
  assert.throws(() => buildPost({ data: { ...base }, body: 'x' }, { ...base, category: 'events' }), /หมวด/);
  assert.throws(() => buildPost(null, { ...base, category: 'nope' }, '<p>x</p>'));
  assert.throws(() => buildPost(null, { ...base, image: 'http://x.com/a.jpg' }, '<p>x</p>'));
  const s = buildPost(null, { ...base, title: 'a: "b"\n---\nx', evil: 1, tags: ['a', 'a'] }, '<p>x</p>');
  assert.equal(parsePost(s).data.title, 'a: "b"\n---\nx'); assert.equal(parsePost(s).data.evil, undefined);
  assert.equal(slugify(' เปิดร้าน อาหาร/2027! '), 'เปิดร้าน-อาหาร2027'.replace('อาหาร2027', 'อาหาร-2027'));
  assert.ok(isHtml('<p>'));
  assert.throws(() => checkImage(btoa('<svg onload=x>aaaaaaaaaaaaaaa')));
  assert.equal(checkImage(btoa('\x89PNG\r\n\x1a\nxxxxxxxxxxxx')), 'png');
});
test('site data round-trips', () => {
  for (const [n, f] of [['promo', 'src/data/promo/home.json'], ['site', 'src/data/site.json']]) { const d = JSON.parse(readFileSync(f, 'utf8')); assert.deepEqual(cleanFile(n, d), d); }
  assert.throws(() => cleanFile('../x', {})); assert.throws(() => cleanFile('promo', { items: [{ kind: 'a', title: 'b', image: '/a.jpg', url: 'javascript:x' }] }));
});
