// Brand logos on the cover. The AI names the brands in the story; the logo itself is always a real file, never drawn.
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9\u0e00-\u0e7f]/g, '');
/** Logos already on the site (public/partner/logos), by the names a story may use. */
const KNOWN = {
  'after-you': ['After You', 'After You Dessert Café', 'อาฟเตอร์ ยู'], ajinomoto: ['Ajinomoto', 'อายิโนะโมะโต๊ะ'], betagro: ['Betagro', 'เบทาโกร'], cp: ['CP', 'ซีพี', 'เครือซีพี', 'เครือเจริญโภคภัณฑ์'], 'go-wholesale': ['GO Wholesale', 'โก โฮลเซลล์'], grab: ['Grab', 'แกร็บ', 'GrabFood'],
  kcg: ['KCG', 'KCG Corporation', 'เคซีจี'], knorr: ['Knorr', 'คนอร์'], lalamove: ['Lalamove', 'ลาลามูฟ'], line: ['LINE', 'ไลน์'], lineman: ['LINE MAN', 'ไลน์แมน', 'LINE MAN Wongnai'], makro: ['Makro', 'แม็คโคร'], 'mitr-phol': ['Mitr Phol', 'มิตรผล', 'น้ำตาลมิตรผล'],
  pepsi: ['Pepsi', 'เป๊ปซี่'], singha: ['Singha', 'สิงห์'], 'tops-daily': ['Tops Daily', 'ท็อปส์ เดลี่'], tyson: ['Tyson', 'Tyson Foods'], unilever: ['Unilever', 'ยูนิลีเวอร์'], wongnai: ['Wongnai', 'วงใน'],
};
export const same = (a, b) => !!norm(a) && norm(a) === norm(b);
/** A logo for this name: one the team used before, else one from the site. */
export function find(n, jobs) {
  for (const j of jobs || []) { const b = j.brands?.find(x => x.id && !x.id.startsWith('l:') && same(x.n, n)); if (b) return b.id; }
  const k = Object.keys(KNOWN).find(k => KNOWN[k].some(x => same(x, n))); return k ? 'b:' + k : '';
}
/** Adds the brands the AI named. What staff added, filled in or switched off stays as it is. */
export function merge(old, names, jobs) {
  const had = old || []; if (!Array.isArray(names)) return had;
  const L = [...new Set(names.map(x => typeof x === 'string' ? x.trim().slice(0, 60) : '').filter(norm))].slice(0, 3), keep = had.filter(b => b.id || b.off || b.own || L.some(n => same(n, b.n)));
  for (const n of L) if (!keep.some(b => same(b.n, n))) keep.push({ n, id: find(n, jobs), off: keep.filter(b => !b.off).length >= 3 });
  return keep.slice(0, 6);
}
export const shown = S => (S.brands || []).filter(b => !b.off).slice(0, 3);
export const missing = S => shown(S).filter(b => !b.id).map(b => b.n);

/** Cuts the empty margin off a logo file, so every logo sits the same size in its box. */
export function trim(im, max = 700) {
  const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, k = Math.min(1, 1400 / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height).data, W = c.width, H = c.height, clear = d[3] < 20, bg = [d[0], d[1], d[2]];
  let l = W, t = H, r = -1, b = -1;
  for (let i = 0; i < d.length; i += 4) if (clear ? d[i + 3] > 20 : Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 40) { const px = i / 4, X = px % W, Y = (px - X) / W; if (X < l) l = X; if (X > r) r = X; if (Y < t) t = Y; if (Y > b) b = Y; }
  if (r < l || (!clear && Math.min(...bg) < 240)) { l = t = 0; r = W - 1; b = H - 1; } // a coloured background is part of the logo
  const s = Math.min(1, max / Math.max(r - l + 1, b - t + 1)), o = document.createElement('canvas'); o.width = Math.max(1, Math.round((r - l + 1) * s)); o.height = Math.max(1, Math.round((b - t + 1) * s));
  o.getContext('2d').drawImage(c, l, t, r - l + 1, b - t + 1, 0, 0, o.width, o.height); return o;
}
const tone = new WeakMap();
/** A white logo with a clear background would vanish on a white box, so it gets a black one. */
function pale(im) {
  if (tone.has(im)) return tone.get(im); const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 48, 48);
  const d = x.getImageData(0, 0, 48, 48).data; let n = 0, s = 0, clear = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 128) { n++; s += .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]; } else clear++; }
  const v = clear > 200 && n > 0 && s / n > 205; tone.set(im, v); return v;
}
const size = im => [im.naturalWidth || im.width, im.naturalHeight || im.height];
/** Draws the logos in a row. x is the left edge, or the right edge when al is 'right'. */
export function marks(c, ims, x, y, h, al, max = 560) {
  if (!ims.length) return; const py = h * .15, px = h * .2, gap = h * .14;
  const B = ims.map(im => { const [w0, h0] = size(im), s = Math.min((h - py * 2) / h0, h * 2.3 / w0); return { im, w: w0 * s, h: h0 * s, W: Math.max(h, w0 * s + px * 2) }; });
  const all = B.reduce((s, b) => s + b.W, 0) + gap * (B.length - 1), k = Math.min(1, max / all);
  c.save(); c.translate(al === 'right' ? x - all * k : x, y); c.scale(k, k); let at = 0;
  for (const b of B) { c.fillStyle = pale(b.im) ? '#0a0a0a' : '#fff'; c.beginPath(); c.roundRect(at, 0, b.W, h, h * .17); c.fill(); c.drawImage(b.im, at + (b.W - b.w) / 2, (h - b.h) / 2, b.w, b.h); at += b.W + gap; }
  c.restore();
}
/** One logo inside a circle of radius r. */
export function disc(c, im, x, y, r) {
  const [w, h] = size(im), s = r * 1.62 / Math.hypot(w, h) ; c.fillStyle = pale(im) ? '#0a0a0a' : '#fff'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.drawImage(im, x - w * s / 2, y - h * s / 2, w * s, h * s);
}
