// How a logo file is shown: its plain background cut away, and what goes behind it. The stored file never changes, and no AI redraws it.
const size = im => [im.naturalWidth || im.width, im.naturalHeight || im.height];
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export const LOOKS = [['auto', 'พื้นหลังอัตโนมัติ'], ['box', 'มีกล่องรอง'], ['none', 'ลอยบนภาพ'], ['white', 'สีขาวล้วน']];
export const CUTS = [['', 'ไม่ลบพื้น'], ['edge', 'ลบพื้นรอบนอก'], ['all', 'ลบพื้นและช่องในตัวอักษร']];
const FAR = 38; // how different a colour must be from the background to count as the logo
const dist = (d, i, b) => Math.hypot(d[i] - b[0], d[i + 1] - b[1], d[i + 2] - b[2]);

/** The one colour around the logo: null when there is none (a photo, a pattern), 'clear' when the file is already cut out. */
function around(d, w, h) {
  const at = []; for (let x = 0; x < w; x++) at.push(x, (h - 1) * w + x); for (let y = 0; y < h; y++) at.push(y * w, y * w + w - 1);
  if (at.filter(p => d[p * 4 + 3] < 30).length > at.length * .3) return 'clear';
  const mid = k => { const v = at.map(p => d[p * 4 + k]).sort((a, b) => a - b); return v[v.length >> 1]; }, b = [mid(0), mid(1), mid(2)];
  const edge = at.filter(p => dist(d, p * 4, b) < FAR).length / at.length; if (edge > .8) return b; if (edge < .4) return null;
  // The margin is trimmed off, so a logo with bars or a frame touches the edge itself. Flat colours tell it from a photo.
  const n = w * h, bins = new Map(); let same = 0; for (let i = 0; i < n; i++) { if (dist(d, i * 4, b) < FAR) same++; const k = (d[i * 4] >> 5) << 6 | (d[i * 4 + 1] >> 5) << 3 | d[i * 4 + 2] >> 5; bins.set(k, (bins.get(k) || 0) + 1); }
  return same > n * .3 && [...bins.values()].sort((x, y) => y - x).slice(0, 5).reduce((x, y) => x + y, 0) > n * .8 ? b : null;
}
const read = im => { const [w0, h0] = size(im), k = Math.min(1, 700 / Math.max(w0, h0)), c = canvas(Math.max(1, Math.round(w0 * k)), Math.max(1, Math.round(h0 * k))), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, c.width, c.height); return { c, x, w: c.width, h: c.height, px: x.getImageData(0, 0, c.width, c.height) }; };

/** What a new file needs: { cut, look, say }. White around it goes; a coloured ground is usually part of the logo and stays. */
export function suggest(im) {
  const { px, w, h } = read(im), b = around(px.data, w, h);
  if (b === 'clear') return { cut: '', look: 'auto' };
  if (!b) return { cut: '', look: 'box', say: 'พื้นหลังของไฟล์นี้ไม่เรียบ ระบบลบให้ไม่ได้ ขอไฟล์ PNG พื้นใสจากแบรนด์จะสวยกว่า' };
  if (Math.min(...b) < 225) return { cut: '', look: 'box' };
  // White lettering inside a solid badge must stay; the holes in ordinary letters should go.
  const { out, hole } = regions(px.data, w, h, b); let ink = 0, holes = 0; for (let i = 0; i < w * h; i++) if (!out[i]) hole[i] ? holes++ : ink++;
  return { cut: (ink + holes) / (w * h) > .6 ? 'edge' : 'all', look: 'auto' };
}
/** out = background reachable from the edge; hole = background colour shut in by the logo. */
function regions(d, w, h, b) {
  const n = w * h, bg = new Uint8Array(n), out = new Uint8Array(n), hole = new Uint8Array(n), q = []; for (let i = 0; i < n; i++) bg[i] = dist(d, i * 4, b) < FAR ? 1 : 0;
  const add = i => { if (bg[i] && !out[i]) { out[i] = 1; q.push(i); } };
  for (let x = 0; x < w; x++) { add(x); add((h - 1) * w + x); } for (let y = 0; y < h; y++) { add(y * w); add(y * w + w - 1); }
  while (q.length) { const i = q.pop(), x = i % w; if (x) add(i - 1); if (x < w - 1) add(i + 1); if (i >= w) add(i - w); if (i < n - w) add(i + w); }
  for (let i = 0; i < n; i++) hole[i] = bg[i] && !out[i] ? 1 : 0; return { out, hole };
}
const cache = new WeakMap();
const once = (im, key, make) => { let m = cache.get(im); if (!m) cache.set(im, m = new Map()); if (!m.has(key)) m.set(key, make()); return m.get(key); };

/** The logo with its background gone. Edge pixels are part logo, part background: they get part of the opacity and their own colour back. */
export function cut(im, how) {
  if (!im || !how) return im;
  return once(im, how, () => {
    const { c, x, w, h, px } = read(im), d = px.data, b = around(d, w, h); if (!b || b === 'clear') return im;
    const { out, hole } = regions(d, w, h, b), gone = i => out[i] || (how === 'all' && hole[i]), src = d.slice();
    for (let Y = 0; Y < h; Y++) for (let X = 0; X < w; X++) {
      const i = Y * w + X, p = i * 4; if (gone(i)) { d[p + 3] = 0; continue; }
      let near = false, far = dist(src, p, b);
      for (let v = Math.max(0, Y - 2); v <= Math.min(h - 1, Y + 2); v++) for (let u = Math.max(0, X - 2); u <= Math.min(w - 1, X + 2); u++) { const j = v * w + u; if (gone(j)) { if (Math.abs(v - Y) < 2 && Math.abs(u - X) < 2) near = true; } else far = Math.max(far, dist(src, j * 4, b)); }
      if (!near) continue; const a = Math.min(1, dist(src, p, b) / far); d[p + 3] = Math.round(src[p + 3] * a); for (let k = 0; k < 3; k++) d[p + k] = (src[p + k] - (1 - a) * b[k]) / Math.max(a, .05);
    }
    x.putImageData(px, 0, 0);
    let l = w, t = h, r = -1, e = -1; for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] > 20) { const X = i % w, Y = (i - X) / w; l = Math.min(l, X); r = Math.max(r, X); t = Math.min(t, Y); e = Math.max(e, Y); }
    if (r < l) return im; const o = canvas(r - l + 1, e - t + 1); o.getContext('2d').drawImage(c, -l, -t); return o;
  });
}
const lin = v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, lum = (r, g, b) => .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b);
/** Brightness of the logo's own pixels, and how much of its box they fill. */
const ink = im => once(im, 'ink', () => { const c = canvas(48, 48), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 48, 48); const d = x.getImageData(0, 0, 48, 48).data, L = []; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) L.push(lum(d[i], d[i + 1], d[i + 2])); return { L, fill: L.length / 2304 }; });
/** A solid block would only turn into a white rectangle. */
export const canWhite = im => !!im && ink(im).fill < .8;
export const white = im => once(im, 'white', () => { const [w, h] = size(im), c = canvas(w, h), x = c.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); return c; });
/** A pale logo would vanish on a white box, so it gets a black one. */
export const pale = im => { const { L, fill } = ink(im); return fill < .9 && L.length > 0 && L.reduce((a, b) => a + b, 0) / L.length > .6; };
/** Would the logo read by itself on what is already painted there? */
export function reads(c, im, x, y, w, h) {
  const m = c.getTransform(), W = c.canvas.width, H = c.canvas.height, X = Math.max(0, Math.round(x * m.a + m.e)), Y = Math.max(0, Math.round(y * m.d + m.f)), R = Math.min(W, Math.round((x + w) * m.a + m.e)), B = Math.min(H, Math.round((y + h) * m.d + m.f)); if (R - X < 2 || B - Y < 2) return false;
  const d = c.getImageData(X, Y, R - X, B - Y).data, st = Math.max(1, Math.round(d.length / 4 / 600)) * 4, G = []; for (let i = 0; i < d.length; i += st) G.push(lum(d[i], d[i + 1], d[i + 2])); G.sort((a, b) => a - b);
  const lo = G[Math.floor(G.length * .1)], hi = G[Math.floor(G.length * .9)], L = ink(im).L, ok = v => (v > hi ? (v + .05) / (hi + .05) : v < lo ? (lo + .05) / (v + .05) : 1) >= 2.4;
  return L.length > 0 && L.filter(ok).length / L.length > .85;
}
