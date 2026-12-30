// What the SpoonAsia, Restech and Cafcon layouts share: text, photos and shades on a 1080 × 1350 canvas.
// Torpenguin's own layouts (../render.js) do not use this file, so nothing here can change them.
export const W = 1080, H = 1350;
const FAMILY = { inter: 'Inter', plex: '"IBM Plex Sans Thai"', prompt: 'Prompt' };
let fam = FAMILY.prompt;
/** The typeface for everything drawn next. */
export const face = f => { fam = FAMILY[f]; };
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
const split = s => seg ? [...seg.segment(s)].map(x => x.segment) : s.split(/(?<=\s)/);
export const lines = s => String(s || '').replace(/\s*\/\/\s*/g, '\n').split('\n').map(x => x.trim()).filter(Boolean);
/** Rows of a table, cells split by |. A // inside a cell is a line break. */
export const cells = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean).map(l => l.split('|').map(x => x.trim()));
const font = (c, fs, wt, ls = 0) => { c.font = `${wt} ${fs}px ${fam}, sans-serif`; c.letterSpacing = ls ? `${(ls * fs).toFixed(2)}px` : '0px'; };
export const width = (c, s, fs, wt, ls) => { font(c, fs, wt, ls); return c.measureText(s).width; };

/** Plain lines. `y` is the top of the text box, as in Canva. */
export function T(c, ls, x, y, { fs = 31, wt = 400, lh = 1.25, sp = 0, col = '#fff', al = 'left' } = {}) {
  font(c, fs, wt, sp); c.fillStyle = col; c.textAlign = al; c.textBaseline = 'alphabetic';
  [].concat(ls).forEach((l, i) => c.fillText(l, x, y + fs * .934 + i * fs * lh));
}
function wrap(c, s, fs, wt, max, sp) {
  const out = [];
  for (const l of lines(s)) { let cur = ''; for (const w of split(l)) if (cur && width(c, (cur + w).trimEnd(), fs, wt, sp) > max) { out.push(cur.trim()); cur = w.trimStart(); } else cur += w; if (cur.trim()) out.push(cur.trim()); }
  return out;
}
/** Two lines of about the same length, broken at a space when there is one. */
export function pair(c, s, fs, wt, max) {
  const L = lines(s); if (L.length > 1 || width(c, s, fs, wt) <= max) return L; const w = s.trim().split(/\s+/); let best = null;
  for (let i = 1; i < w.length; i++) { const a = w.slice(0, i).join(' '), b = w.slice(i).join(' '), m = Math.max(width(c, a, fs, wt), width(c, b, fs, wt)); if (m <= max && (!best || m < best[0])) best = [m, [a, b]]; }
  return best ? best[1] : wrap(c, s, fs, wt, max);
}
/** One line made as large as it can be, down to `least`. */
export function one(c, s, max, big, least, wt, sp) { let fs = big; const l = lines(s).join(' '); while (fs > least && width(c, l, fs, wt, sp) > max) fs -= 2; return { l, fs, cut: width(c, l, fs, wt, sp) > max }; }

/** A headline: the first line in `first`, the rest in `rest`. Shrinks before it breaks a line. */
export function head(c, s, max, { fs: big = 78, least = 48, n = 3, lh = 1.25, sp = 0, first = 300, rest = 700 } = {}) {
  let ls = lines(s), fs = big; const wt = i => ls.length > 1 && i === 0 ? first : rest, over = () => ls.some((l, i) => width(c, l, fs, wt(i), sp) > max);
  while (fs > least && over()) fs -= 2;
  if (over()) ls = wrap(c, ls.join('\n'), fs, rest, max, sp);
  const cut = ls.length > n; ls = ls.slice(0, n);
  return { ls, fs, cut, h: ls.length ? (ls.length - 1) * fs * lh + fs * 1.18 : 0, draw(x, y, { col = '#fff', al = 'left', last } = {}) { ls.forEach((l, i) => T(c, l, x, y + i * fs * lh, { fs, wt: wt(i), sp, al, col: last && i === ls.length - 1 && ls.length > 1 ? last : col })); } };
}

/** Text with **key words** and ==a bar behind the phrase to remember==. */
export function rich(c, s, max, { fs = 31, least = 26, lh = 1.5, n = 4, wt = 400 } = {}) {
  let L, size = fs;
  const lay = () => {
    const out = [], pad = size * .3; let b = 0, m = 0;
    for (const l of lines(s)) {
      let cur = [], cw = 0; const end = () => { while (cur.length && !cur.at(-1).t.trim() && !cur.at(-1).m) { cw -= cur.at(-1).w; cur.pop(); } if (cur.length) out.push(cur); cur = []; cw = 0; };
      for (const part of l.split(/(\*\*|==)/)) {
        if (part === '**') { b ^= 1; continue; } if (part === '==') { m ^= 1; continue; } if (!part) continue;
        const w8 = b || m ? 600 : wt;
        // A marked phrase stays in one piece when it fits on a line.
        const bits = m && width(c, part, size, 600) + pad * 2 <= max ? [part.trim()] : split(part);
        for (const t of bits) { const extra = m ? pad * 2 * (bits.length === 1) : 0, w = width(c, t, size, w8) + extra; if (cw + w > max && cur.length) end(); if (!cur.length && !t.trim()) continue; cur.push({ t, w, b, m, wt: w8, pad: extra / 2 }); cw += w; }
      }
      end();
    }
    return out;
  };
  L = lay(); while (L.length > n && size > least) { size--; L = lay(); }
  const cut = L.length > n; L = L.slice(0, n);
  return { n: L.length, fs: size, cut, h: L.length ? (L.length - 1) * size * lh + size * 1.18 : 0, draw(x, y, { col = '#fff', key = col, bar = '#e95a18', on = '#fff', al = 'left', r = 0 } = {}) {
    L.forEach((row, i) => {
      const all = row.reduce((a, q) => a + q.w, 0), top = y + i * size * lh; let at = al === 'center' ? x - all / 2 : al === 'right' ? x - all : x;
      let from = null, tail = 0; const flush = () => { if (from != null) { c.fillStyle = bar; c.beginPath(); c.roundRect(from, top - size * .13, tail - from, size * 1.36, r); c.fill(); from = null; } };
      const start = at; for (const q of row) { if (q.m) { from ??= at; tail = at + q.w; } else flush(); at += q.w; } flush();
      at = start; for (const q of row) { T(c, q.t, at + q.pad, top, { fs: size, wt: q.wt, col: q.m ? on : q.b ? key : col }); at += q.w; }
    });
  } };
}
export const warnings = (w, list) => list.forEach(([cut, t]) => cut && w.push(t));

/** Draws a photo to fill its box and returns where its focus point landed. */
export function photo(c, im, x, y, w, h, f, tx = .5, ty = .4) {
  if (!im) { c.fillStyle = '#5b5953'; c.fillRect(x, y, w, h); T(c, 'เพิ่มรูปตรงนี้', x + w / 2, y + h * .4, { al: 'center', wt: 600, fs: 40, col: '#fff' }); return; }
  const [fx = .5, fy = .4, z = 1] = f || [], iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, s = Math.max(w / iw, h / ih) * z, sw = iw * s, sh = ih * s;
  const ox = Math.min(0, Math.max(w - sw, w * tx - fx * sw)), oy = Math.min(0, Math.max(h - sh, h * ty - fy * sh));
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.drawImage(im, x + ox, y + oy, sw, sh); c.restore(); return [x + ox + fx * sw, y + oy + fy * sh];
}
/** A shade between y0 and y1; `stops` = [[place, opacity]…]. */
export function shade(c, rgb, y0, y1, stops) { const g = c.createLinearGradient(0, y0, 0, y1); stops.forEach(([a, v]) => g.addColorStop(a, `rgba(${rgb},${v})`)); c.fillStyle = g; c.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0)); }
export const box = (c, col, x, y, w, h, r = 0) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
export const rule = (c, col, y, x0, x1, w = 2) => { c.fillStyle = col; c.fillRect(x0, y - w / 2, x1 - x0, w); };
export const num = v => { const m = String(v ?? '').replace(/,/g, '').match(/-?\d+(\.\d+)?/); return m ? Math.abs(+m[0]) : 0; };
/** Boxes of text that overlap like cards on a table: right, left, right, left. */
export function stack(c, rows, y, o) {
  const pit = o.pit, h = o.h; rows.forEach((r, i) => { const left = i % 2, k = left ? o.left[(i >> 1) % o.left.length] : o.right, w = left ? o.lw : o.rw; box(c, k.bg, left ? 72 : 1008 - w, y + i * pit, w, h); });
  rows.forEach((r, i) => { const left = i % 2, k = left ? o.left[(i >> 1) % o.left.length] : o.right, w = (left ? o.lw : o.rw) - 68; let fs = o.fs, ls = pair(c, r[0], fs, o.wt, w); while (ls.length > 2 && fs > 28) { fs -= 2; ls = pair(c, r[0], fs, o.wt, w); } ls = ls.slice(0, 2);
    T(c, ls, left ? 106 : 974, y + i * pit + (h - ls.length * fs * 1.36) / 2, { fs, wt: o.wt, lh: 1.36, al: left ? 'left' : 'right', col: k.ink }); });
}
