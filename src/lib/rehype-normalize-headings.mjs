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

export default function rehypeNormalizeHeadings() {
  return (tree) => {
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
  };
}
