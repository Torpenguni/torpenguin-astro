// Brand logos on the cover. The AI names the brands in the story; the logo itself is always a real file, never drawn.
import { cut, pale, white, canWhite, reads } from './logo.js';
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9\u0e00-\u0e7f]/g, '');
/** Logos already on the site (public/partner/logos), by the names a story may use. */
const KNOWN = {
  'after-you': ['After You', 'After You Dessert Café', 'อาฟเตอร์ ยู'], ajinomoto: ['Ajinomoto', 'อายิโนะโมะโต๊ะ'], betagro: ['Betagro', 'เบทาโกร'], cp: ['CP', 'ซีพี', 'เครือซีพี', 'เครือเจริญโภคภัณฑ์'], 'go-wholesale': ['GO Wholesale', 'โก โฮลเซลล์'], grab: ['Grab', 'แกร็บ', 'GrabFood'],
  kcg: ['KCG', 'KCG Corporation', 'เคซีจี'], knorr: ['Knorr', 'คนอร์'], lalamove: ['Lalamove', 'ลาลามูฟ'], line: ['LINE', 'ไลน์'], lineman: ['LINE MAN', 'ไลน์แมน', 'LINE MAN Wongnai'], makro: ['Makro', 'แม็คโคร'], 'mitr-phol': ['Mitr Phol', 'มิตรผล', 'น้ำตาลมิตรผล'],
  pepsi: ['Pepsi', 'เป๊ปซี่'], singha: ['Singha', 'สิงห์'], 'tops-daily': ['Tops Daily', 'ท็อปส์ เดลี่'], tyson: ['Tyson', 'Tyson Foods'], unilever: ['Unilever', 'ยูนิลีเวอร์'], wongnai: ['Wongnai', 'วงใน'],
};
/** Words that say where or what kind of company, not which brand. "The Food School Bangkok" is The Food School; LINE MAN is still not LINE. */
const EXTRA = /\b(bangkok|thailand|co\.?,? ?ltd\.?|company limited|public company|plc|inc)\b|กรุงเทพฯ?|ประเทศไทย|บริษัท|จำกัด|\(มหาชน\)|มหาชน/gi;
const core = s => norm(String(s || '').replace(EXTRA, ' ')) || norm(s);
export const same = (a, b) => !!norm(a) && core(a) === core(b);
export const keyOf = b => core(b.n);
/** The picture of a logo as it is drawn. */
export const face = (im, b) => cut(im, b.cut);
/** A logo for this name: one the team used before, else one from the site. */
export function find(n, jobs) {
  for (const j of jobs || []) { const b = j.brands?.find(x => x.id && !x.id.startsWith('l:') && same(x.n, n)); if (b) return { id: b.id, cut: b.cut, look: b.look }; }
  const k = Object.keys(KNOWN).find(k => KNOWN[k].some(x => same(x, n))); return { id: k ? 'b:' + k : '' };
}
/** Adds the brands the AI named. What staff added, filled in or switched off stays as it is. */
export function merge(old, names, jobs) {
  const had = old || []; if (!Array.isArray(names)) return had;
  const L = [...new Set(names.map(x => typeof x === 'string' ? x.trim().slice(0, 60) : '').filter(norm))].slice(0, 3), keep = had.filter(b => b.id || b.off || b.own || L.some(n => same(n, b.n)));
  for (const n of L) if (!keep.some(b => same(b.n, n))) keep.push({ n, ...find(n, jobs), off: keep.filter(b => !b.off).length >= 3 });
  // one row for each brand: the one with a file, else the one that is switched on
  return keep.filter((b, i) => { const i2 = keep.findIndex(x => same(x.n, b.n) && x.id), i3 = i2 >= 0 ? i2 : keep.findIndex(x => same(x.n, b.n) && !x.off); return i === (i3 >= 0 ? i3 : keep.findIndex(x => same(x.n, b.n))); }).slice(0, 6);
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
  // A thin rim of the background stays, so logo.js can tell what the background is even when the logo has bars that reach its own edge.
  const white = !clear && Math.min(...bg) >= 240, s = Math.min(1, max / Math.max(r - l + 1, b - t + 1)), w1 = Math.max(1, Math.round((r - l + 1) * s)), h1 = Math.max(1, Math.round((b - t + 1) * s)), rim = white ? 4 : 0, o = document.createElement('canvas'); o.width = w1 + rim * 2; o.height = h1 + rim * 2;
  const y = o.getContext('2d'); if (white) { y.fillStyle = `rgb(${bg})`; y.fillRect(0, 0, o.width, o.height); } y.drawImage(c, l, t, r - l + 1, b - t + 1, rim, rim, w1, h1); return o;
}
/** Draws the logos in a row, each where staff moved it. `ms` = [{ k, n, im, look }]. x is the left edge, or the right edge when al is 'right'. */
export function marks(c, ms, x, y, h, al, max, seat) {
  if (!ms.length) return; const py = h * .15, px = h * .2, gap = h * .14;
  const B = ms.map(m => { const [w0, h0] = size(m.im), s = Math.min((h - py * 2) / h0, h * 2.3 / w0); return { ...m, w: w0 * s, h: h0 * s, W: Math.max(h, w0 * s + px * 2) }; });
  const all = B.reduce((s, b) => s + b.W, 0) + gap * (B.length - 1), k = Math.min(1, max / all); let at = al === 'right' ? x - all * k : x;
  for (const b of B) {
    const r = seat('m:' + b.k, 'โลโก้ ' + b.n, at, y, b.W * k, h * k); at += (b.W + gap) * k;
    const z = r.w / b.W, fill = Math.min(r.w / b.w, r.h / b.h), place = q => [r.x + (r.w - b.w * q) / 2, r.y + (r.h - b.h * q) / 2, b.w * q, b.h * q]; // without a box behind it, a logo may use the whole space
    const look = b.look === 'auto' ? (reads(c, b.im, ...place(fill)) ? 'none' : 'box') : b.look === 'white' && !canWhite(b.im) ? 'box' : b.look || 'box', [lx, ly, w, hh] = place(look === 'box' ? z : fill);
    if (look === 'box') { c.fillStyle = pale(b.im) ? '#0a0a0a' : '#fff'; c.beginPath(); c.roundRect(r.x, r.y, r.w, r.h, r.h * .17); c.fill(); }
    c.drawImage(look === 'white' ? white(b.im) : b.im, lx, ly, w, hh);
  }
}
const size = im => [im.naturalWidth || im.width, im.naturalHeight || im.height];
/** One logo inside a circle of radius r. */
export function disc(c, im, x, y, r) {
  const [w, h] = size(im), s = r * 1.62 / Math.hypot(w, h); c.fillStyle = pale(im) ? '#0a0a0a' : '#fff'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.drawImage(im, x - w * s / 2, y - h * s / 2, w * s, h * s);
}
