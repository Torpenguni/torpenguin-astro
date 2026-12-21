// Fix the heading outline of posts imported from WordPress.
//
// Old posts pick heading levels by looks, not structure: some use only <h3>,
// newer ones use <h5>/<h6> plus empty <h5></h5> spacers. The page H1 is the
// title, so the body should start at <h2>. Google and AI answer engines read
// <h2>/<h3> as "these are the sections of the answer"; a post whose sections
// are <h5> reads like one undivided block.
//
// So: drop empty headings, then map the levels a post actually uses onto
// h2, h3, h4… in order (e.g. {h5,h6} → {h2,h3}, {h3} → {h2}). A post that
// already starts at <h2> is unchanged.
//
// Also drops "????" — emoji the WordPress database couldn't store (utf8, not
// utf8mb4) and saved as literal question marks.
//
// Imported posts are raw HTML inside markdown, which reaches rehype as `raw`
// string nodes, so both element nodes and raw strings are handled.

const EMPTY_HEADING = /<h([1-6])\b[^>]*>(?:\s|&nbsp;|&#160;|<br\s*\/?>|<(strong|b|span)[^>]*>\s*<\/\3>)*<\/h\1>/gi;
const OPEN_HEADING = /<h([2-6])\b/gi;
const QMARKS = /\?{4,}\s?/g;

function walk(node, fn) {
  fn(node);
  if (node.children) for (const c of node.children) walk(c, fn);
}

const isEmptyEl = (n) =>
  !(n.children ?? []).some(
    (c) => (c.type === 'text' && c.value.replace(/\u00a0/g, '').trim()) || (c.type === 'element' && !isEmptyEl(c)),
  );

export default function rehypeOutline() {
  return (tree) => {
    // 1. clean raw strings, remove empty element headings
    walk(tree, (n) => {
      if (n.type === 'raw') n.value = n.value.replace(EMPTY_HEADING, '').replace(QMARKS, '');
      if (n.type === 'text' && n.value.includes('????')) n.value = n.value.replace(QMARKS, '');
      if (n.children) {
        n.children = n.children.filter(
          (c) => !(c.type === 'element' && /^h[1-6]$/.test(c.tagName) && isEmptyEl(c)),
        );
      }
    });

    // 2. which body heading levels are in use?
    const used = new Set();
    walk(tree, (n) => {
      if (n.type === 'element' && /^h[2-6]$/.test(n.tagName)) used.add(Number(n.tagName[1]));
      if (n.type === 'raw') for (const m of n.value.matchAll(OPEN_HEADING)) used.add(Number(m[1]));
    });
    const levels = [...used].sort();
    if (levels.length === 0 || levels[0] === 2) return;

    const map = new Map(levels.map((lvl, i) => [lvl, Math.min(6, 2 + i)]));

    // 3. rewrite
    walk(tree, (n) => {
      if (n.type === 'element' && /^h[2-6]$/.test(n.tagName)) {
        n.tagName = `h${map.get(Number(n.tagName[1]))}`;
      }
      if (n.type === 'raw') {
        n.value = n.value.replace(/<(\/?)h([2-6])\b/gi, (_, slash, lvl) => `<${slash}h${map.get(Number(lvl)) ?? lvl}`);
      }
    });
  };
}
