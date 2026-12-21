// One-off cleanup of WordPress-era sign-offs inside imported posts.
// The article template already ends every post with an author box and a
// follow box, so these duplicated it (and their emoji had turned into "????").
// Works one <p> at a time and never crosses a <div>, so layout stays intact.
//   1. "หวังว่าบทความนี้จะเป็นประโยชน์…" when it is the whole paragraph
//   2. the "ติดตามข่าวสารธุรกิจร้านอาหาร" heading paragraph
//   3. paragraphs that are only links to our own social profiles
// Usage: node scripts/strip-boilerplate.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const DIR = 'src/content/post';
const PARA = /<p\b[^>]*>(?:(?!<\/?(?:p|div)\b)[\s\S])*?<\/p>[ \t]*\n?/g;
const SOCIAL = /(facebook\.com\/torpenguin|instagram\.com\/torpenguin|tiktok\.com\/@torpenguin|youtube\.com\/@torpenguin|^https?:\/\/torpenguin\.com\/?$)/i;
const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&nbsp;|\?{2,}|📌/g, ' ').replace(/\s+/g, ' ').trim();

function isBoilerplate(p) {
  const t = text(p);
  if (/^หวังว่าบทความนี้จะเป็นประโยชน์/.test(t)) return true;
  if (/^ติดตามข่าวสาร(ธุรกิจ)?ร้านอาหาร/.test(t) && t.length < 400) return true;
  const links = [...p.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  if (links.length && links.every((l) => SOCIAL.test(l))) {
    // nothing left once the link labels are removed → pure link list
    const rest = text(p.replace(/<a\b[\s\S]*?<\/a>/g, ''));
    return rest.replace(/ติดตามข่าวสาร(ธุรกิจ)?ร้านอาหาร/, '').trim() === '';
  }
  return false;
}

let changed = 0;
for (const f of readdirSync(DIR)) {
  if (!f.endsWith('.md')) continue;
  const path = `${DIR}/${f}`;
  const src = readFileSync(path, 'utf8');
  const out = src.replace(PARA, (p) => (isBoilerplate(p) ? '' : p));
  if (out !== src) { writeFileSync(path, out); changed++; }
}
console.log(`cleaned ${changed} posts`);
