// Checks an AI draft against the material it was written from. Plain functions, no network: tested by scripts/test-ai-check.mjs.
const THAI = '๐๑๒๓๔๕๖๗๘๙';
const TIMES: [RegExp, number][] = [[/^\s*ล้าน/, 1e6], [/^\s*แสน/, 1e5], [/^\s*หมื่น/, 1e4], [/^\s*พัน/, 1e3]];

interface Num { value: number; near: string }
/** Every number in a text. "3 แสน" gives 300000. */
export function numbers(text: string): Num[] {
  const t = text.replace(/[๐-๙]/g, (c) => String(THAI.indexOf(c))).replace(/(\d),(?=\d{3})/g, '$1');
  return [...t.matchAll(/\d+(?:\.\d+)?/g)].map((m) => {
    const end = m.index! + m[0].length;
    const by = TIMES.find(([re]) => re.test(t.slice(end)))?.[1] ?? 1;
    return { value: +(Number(m[0]) * by).toFixed(4), near: t.slice(Math.max(0, m.index! - 24), end + 18).replace(/\s+/g, ' ').trim() };
  });
}
/** Numbers in the draft that the material never mentions: worked out, made up as an example, or invented. Small counts ("3 วิธี") are left out. */
export function newNumbers(draft: string, source: string): string[] {
  const known = new Set(numbers(source).map((n) => n.value));
  const seen = new Set<number>(), out: string[] = [];
  for (const n of numbers(draft.replace(/\]\([^)]*\)/g, ']'))) {
    if (known.has(n.value) || seen.has(n.value) || (Number.isInteger(n.value) && n.value <= 10)) continue;
    seen.add(n.value); out.push(n.near);
  }
  return out;
}

const bare = (s: string) => s.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, '').toLowerCase();
/** Is this passage really in the material? Spaces and punctuation do not count: captions break words anywhere. */
export const isQuoted = (quote: string, source: string) => { const q = bare(quote); return q.length >= 15 && bare(source).includes(q); };

/** Keeps only links to addresses we gave the writer; any other link becomes plain text. */
export const onlyLinks = (body: string, allowed: string[]) => {
  const ok = new Set(allowed);
  return body.replace(/(!?)\[([^\]]*)\]\(([^)\s]*)[^)]*\)/g, (all, img, text, href) => (!img && ok.has(href) ? all : img ? '' : text));
};
