// Normalizes heading levels inside article bodies.
//
// Posts imported from the old WordPress site use <h5>/<h6> (and sometimes <h1>)
// as section headings, plus many empty <h5></h5> spacers. The page already has
// its own <h1> (the article title), so search engines and AI readers see an
// article with no real H2 structure.
//
// For each document this plugin:
//   1. removes headings with no text,
//   2. maps the heading levels actually used, in order, onto h2, h3, h4 ...
//      (e.g. a post using h5 + h6 becomes h2 + h3; one using h2 + h4 becomes h2 + h3).
//
// It also removes the "????" runs left where the WordPress import lost emoji
// (e.g. "???? ติดตามข่าวสารธุรกิจ…"), which show on most imported posts.
//
// Posts with no headings at all (about 360 imported posts) usually mark their
// sections with a paragraph that is entirely bold, e.g. <p><strong>1. นิสัย</strong></p>.
// When a post has no headings and at least two such paragraphs, they become <h2>.
// Two bold lines in a row ("#เทคนิคที่1" then its name) merge into one heading, and
// a bold line that only repeats the article title is dropped.
//
// It runs on the parsed HTML (after rehype-raw), so it fixes every post at build
// time without touching the markdown files edited in TinaCMS.

const HEADING = /^h([1-6])$/;

function textOf(node) {
  if (node.type === 'text') return node.value;
  if (node.children) return node.children.map(textOf).join('');
  return '';
}

function hasMedia(node) {
  if (node.type === 'element' && ['img', 'picture', 'video', 'iframe', 'svg'].includes(node.tagName)) return true;
  return (node.children ?? []).some(hasMedia);
}

function walk(node, fn, parent = null) {
  fn(node, parent);
  if (node.children) {
    // copy: fn may remove children
    for (const child of [...node.children]) walk(child, fn, node);
  }
}

// Headings in one numbered series ("หมวดที่ 1", "หมวดที่ 2" …) should sit at one
// level; imported posts often mix h5 and h6 inside the same series.
const SERIES = /^(หมวดที่|ข้อที่|วิธีที่|เทคนิคที่|ขั้นตอนที่|step|ข้อ\s*\d|\d+[.)](?=\s))/i;
function seriesKey(text) {
  const m = SERIES.exec(text.trim());
  if (!m) return null;
  return /^\d/.test(m[1]) ? 'num' : m[1].toLowerCase().replace(/\s*\d.*$/, '');
}

// Removes empty paragraphs (WordPress spacers), a heading that only repeats the
// article title, and evens out heading levels within a numbered series.
// Dice similarity on character pairs: 1 = same text, 0 = nothing shared.
function similar(a, b) {
  const pairs = (t) => { const m = new Map(); for (let i = 0; i < t.length - 1; i++) { const p = t.slice(i, i + 2); m.set(p, (m.get(p) ?? 0) + 1); } return m; };
  const A = pairs(a), B = pairs(b);
  let both = 0;
  for (const [p, n] of A) both += Math.min(n, B.get(p) ?? 0);
  return (2 * both) / Math.max(1, a.length - 1 + b.length - 1);
}

function tidy(tree, title) {
  const titleKey = title ? norm(title) : '';
  walk(tree, (node, parent) => {
    if (!parent || node.type !== 'element' || node.tagName !== 'p') return;
    if (textOf(node).trim() === '' && !hasMedia(node)) parent.children.splice(parent.children.indexOf(node), 1);
  });
  const firstEl = tree.children.find((n) => n.type === 'element');
  if (firstEl && HEADING.test(firstEl.tagName) && titleKey) {
    const k = norm(textOf(firstEl));
    if (k.length >= 6 && (titleKey.includes(k.slice(0, 20)) || k.includes(titleKey.slice(0, 20)) || similar(k, titleKey) >= 0.7)) {
      tree.children.splice(tree.children.indexOf(firstEl), 1);
    }
  }
  const firstLevel = new Map();
  walk(tree, (node) => {
    if (node.type !== 'element') return;
    const m = HEADING.exec(node.tagName);
    if (!m) return;
    const key = seriesKey(textOf(node));
    if (!key) return;
    if (!firstLevel.has(key)) firstLevel.set(key, m[1]);
    else node.tagName = `h${firstLevel.get(key)}`;
  });
}

const BOLD = new Set(['strong', 'b']);
const WRAP = new Set(['em', 'i', 'span', 'u']);

// True when every bit of visible text in `node` sits inside <strong>/<b>.
function allBold(node, inBold = false) {
  if (node.type === 'text') return inBold || node.value.trim() === '';
  if (node.type !== 'element') return true;
  if (node.tagName === 'br') return true;
  if (!BOLD.has(node.tagName) && !WRAP.has(node.tagName)) return false;
  const bold = inBold || BOLD.has(node.tagName);
  return (node.children ?? []).every((c) => allBold(c, bold));
}

const squash = (t) => t.replace(/\s+/g, ' ').trim();
const norm = (t) => squash(t).replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();

// Bold lines that are not section headings: lead-ins to a list, and the
// follow-us / read-more promos at the end of imported posts.
const NOT_HEADING = /(ดังนี้|ต่อไปนี้|ไปด้วย|ได้แก่|คือ)(เลย|ครับ|ค่ะ|นะ)?\s*[:：]?$|ติดตามข่าวสาร|อ่าน(บทความ|ข่าว)|อะไรต่อดี|ติดตาม.*(เพจ|Facebook|YouTube)/i;
const NUMBERED = /^(#?\s*\d+[.)\s]|ข้อ\s*\d|วิธีที่|เทคนิคที่|ขั้นตอนที่|#)/;

function headingText(node) {
  if (node.type !== 'element' || node.tagName !== 'p' || hasMedia(node)) return null;
  const text = squash(textOf(node));
  if (text.length < 2 || text.length > (NUMBERED.test(text) ? 120 : 60)) return null;
  if (NOT_HEADING.test(text)) return null;
  if (!(node.children ?? []).some((c) => c.type === 'element')) return null;
  return node.children.every((c) => allBold(c)) ? text.replace(/^#+\s*/, '').replace(/[:：]\s*$/, '') : null;
}

function promoteBoldParagraphs(tree, title) {
  const kids = tree.children;
  const idx = [];
  kids.forEach((n, i) => { if (headingText(n) !== null) idx.push(i); });
  if (idx.length < 2) return;

  const titleKey = title ? norm(title) : '';
  const firstContent = kids.findIndex((n) => !(n.type === 'text' && n.value.trim() === ''));
  // the opening bold line often restates the article title (sometimes shortened)
  const repeatsTitle = (text) => {
    const k = norm(text);
    if (!titleKey || k.length < 6) return false;
    return titleKey.includes(k.slice(0, 20)) || k.includes(titleKey.slice(0, 20));
  };
  const out = [];
  for (let i = 0; i < kids.length; i++) {
    const text = headingText(kids[i]);
    if (i === firstContent && text === null && kids[i].tagName === 'p' && kids[i].children?.every((c) => allBold(c)) && repeatsTitle(textOf(kids[i]))) continue;
    if (text === null) { out.push(kids[i]); continue; }
    if (i === firstContent && repeatsTitle(text)) continue; // repeats the H1
    // merge with the next bold paragraph if only whitespace sits between them
    let j = i + 1;
    while (j < kids.length && kids[j].type === 'text' && kids[j].value.trim() === '') j++;
    const next = j < kids.length ? headingText(kids[j]) : null;
    let label = text;
    if (next !== null && text.length <= 40 && !NUMBERED.test(next)) { label = `${text}: ${next}`; i = j; }
    out.push({ type: 'element', tagName: 'h2', properties: {}, children: [{ type: 'text', value: label }] });
  }
  tree.children = out;
}

export default function rehypeNormalizeHeadings() {
  return (tree, file) => {
    const title = file?.data?.astro?.frontmatter?.title;
    walk(tree, (node) => {
      if (node.type === 'text' && node.value.includes('????')) {
        node.value = node.value.replace(/\?{4,}[ \u00a0]?/g, '');
      }
      if (node.type === 'element' && node.properties) {
        for (const [k, v] of Object.entries(node.properties)) {
          if (typeof v === 'string' && v.includes('????')) node.properties[k] = v.replace(/\?{4,}\s?/g, '').trim();
        }
      }
    });

    tidy(tree, title);

    const levels = new Set();

    walk(tree, (node, parent) => {
      if (node.type !== 'element') return;
      const m = HEADING.exec(node.tagName);
      if (!m) return;
      if (textOf(node).trim() === '' && !hasMedia(node)) {
        if (parent) parent.children.splice(parent.children.indexOf(node), 1);
        return;
      }
      levels.add(Number(m[1]));
    });

    const map = new Map(
      [...levels].sort((a, b) => a - b).map((lvl, i) => [lvl, Math.min(2 + i, 6)]),
    );

    walk(tree, (node) => {
      if (node.type !== 'element') return;
      const m = HEADING.exec(node.tagName);
      if (m) node.tagName = `h${map.get(Number(m[1]))}`;
    });

    if (levels.size === 0) promoteBoldParagraphs(tree, title);
  };
}
