// วาดภาพโพสต์ลง canvas 1080 × 1350 ตามเทมเพลต Torpenguin IG 4:5 และปก Facebook
import { marks, disc } from './brands.js';
const W = 1080, H = 1350, K = '#0a0a0a', OFF = '#f2f2f2', YEL = '#e9a714', PAPER = '#f7f3ea', RED = '#d93a1e';
export const SEC = { news: '#9bcbe8', interview: '#ffb3c7', knowledge: '#e9a714', 'case study': '#c9b6f2', event: '#a8d98a', 'good tables': '#ff9f80' };
// ค่าความทึบทุก 5% ของความสูง จากไฟล์เฟดในเทมเพลต
const FADE = {
  full: [150,96,42,0,0,0,0,0,0,3,35,67,98,130,157,175,193,211,220,227,234],
  text: [150,96,42,0,0,0,0,0,15,47,85,140,192,228,249,255,255,255,255,255,255],
  quote: [0,0,0,0,0,0,12,46,88,133,176,213,240,254,255,255,255,255,255,255,255],
  top: [170,108,47,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
};
export const KINDS = {
  bar:    { n: 'แถบสีบนรูป', d: 'รูปคนหรือสินค้าที่ดี', ph: 1, f: ['t', 's', 'src'], img: 'ig1.jpg' },
  white:  { n: 'หัวข้อขาว', d: 'ร้านหรือบรรยากาศ', ph: 1, f: ['t', 's'], img: 'ig2.jpg' },
  split:  { n: 'รูปคู่ตัดเฉียง', d: 'เรื่องที่ต้องใช้ 2 ภาพ', ph: 2, f: ['t', 's'], img: 'ig3.jpg' },
  text:   { n: 'ตัวหนังสือล้วน', d: 'ประโยคที่คนอยากแชร์', ph: 0, f: ['t', 's', 'tor'], img: 'ig4.jpg' },
  visual: { n: 'ภาพ visual ใบเสร็จ', d: 'ความรู้และตัวเลข', ph: 0, f: ['t', 'hd', 'rows', 'tot', 'b', 's'], img: 'ig5.jpg' },
  clip:   { n: 'คลิป 3 ช่อง', d: 'ช่องละ 1 คำพูด', ph: 3, f: ['p0', 'p1', 'p2', 's'], img: 'ig6.jpg' },
  quote:  { n: 'quote', d: 'คำพูดจริงของคนในเรื่อง', ph: 1, f: ['q', 'n', 'r'], img: 'ig7.jpg' },
  list:   { n: 'ตัวเลขหรือลิสต์', d: 'สรุปตัวเลขหรือข้อ ๆ', ph: 0, f: ['t', 'rows', 'src'], img: 'ig8.jpg' },
  point:  { n: 'รูปกับเนื้อหา', d: 'หน้าในอัลบั้ม', ph: 1, f: ['num', 't', 's'] },
  slip:   { n: 'สลิปคำนวณ', d: 'หน้าในอัลบั้ม', ph: 0, f: ['t', 'st', 'rows', 'tot', 'tag', 's'] },
  fbcover:  { n: 'ปกบทความ', d: 'รูปเดียว หัวข้อเหลือง', ph: 1, f: ['t', 's'], img: 'fb1.jpg', fb: 1 },
  fbbrand:  { n: 'เจาะแบรนด์', d: 'รูปร้าน กับโลโก้ในวงกลม', ph: 2, f: ['t', 's'], img: 'fb2.jpg', fb: 1 },
  fbphotos: { n: 'อัลบั้มภาพจริง', d: 'รูปล้วน มีแค่คำว่า torpenguin', ph: 1, f: [], img: 'fb3.jpg', fb: 1 }
};
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
const words = s => seg ? [...seg.segment(s)].reduce((a, { segment: w }) => { if (w === '%' && a.length) a[a.length - 1] += w; else a.push(w); return a; }, []) : s.split(/(?<=\s)/); // 8.7% stays in one piece
const font = (c, fs, wt) => { c.font = `${wt} ${fs}px Prompt, sans-serif`; };
const width = (c, s, fs, wt) => { font(c, fs, wt); return c.measureText(s).width; };
export const lines = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
export const cells = s => lines(s).map(l => l.split('|').map(x => x.trim()));

function wrap(c, s, fs, wt, max) {
  const out = [];
  for (const l of lines(s)) {
    let cur = '';
    for (const w of words(l)) {
      if (cur && width(c, (cur + w).trimEnd(), fs, wt) > max) { out.push(cur.trim()); cur = w.trimStart(); } else cur += w;
    }
    if (cur.trim()) out.push(cur.trim());
  }
  return out;
}
// ตัวหนังสือหลายบรรทัด y คือขอบบนของกล่องข้อความแบบใน Canva
function T(c, ls, fs, x, y, o = {}) {
  const { col = '#fff', wt = 700, lh = 1.24, al = 'left' } = o;
  font(c, fs, wt); c.fillStyle = col; c.textAlign = al; c.textBaseline = 'alphabetic';
  (Array.isArray(ls) ? ls : [ls]).forEach((l, i) => { c.fillText(l, x, y + fs * 0.934 + i * fs * lh); if (SPOTS && o.k && String(l).trim()) spot(c, String(l), fs, x, y + i * fs * lh, o, wt, lh, al); });
}
// Where each text ended up, in the picture's own 1080 x 1350, so staff can click it and type (type.js). k = the field; i, j = the row and column inside it.
let SPOTS = null, SCALE = 1, RULER = null;
function spot(c, t, fs, x, y, o, wt, lh, al) {
  const w = c.measureText(t).width, m = c.getTransform(), u = m.a / SCALE, l = al === 'center' ? x - w / 2 : al === 'right' ? x - w : x;
  SPOTS.push({ k: o.k, i: o.i, j: o.j, t, x: (m.a * l + m.e) / SCALE, y: (m.d * y + m.f) / SCALE, w: w * u, h: fs * 1.24 * u, fs, wt, u, lh, al: o.side || al });
}
/** How wide this text is when drawn. */
export const ruler = (s, fs, wt) => width(RULER ||= document.createElement('canvas').getContext('2d'), s, fs, wt);
// หาขนาดที่ใส่ได้พอดี ไม่ตัดคำถ้าไม่จำเป็น
function fit(c, s, wt, max, big, small, maxLines) {
  let ls = lines(s), fs = big;
  const over = f => Math.max(0, ...ls.map(l => width(c, l, f, wt))) > max;
  while (fs > small && over(fs)) fs -= 2;
  if (over(fs) || ls.length > maxLines) { fs = small; ls = wrap(c, ls.join(ls.length > maxLines ? ' ' : '\n'), fs, wt, max); }
  return { ls: ls.slice(0, maxLines), fs, cut: ls.length > maxLines };
}
function sub(c, s, max, n, warn, tall = 330, lh = 1.36) {
  let fs = 42, ls = wrap(c, s, fs, 500, max);
  while (ls.length > n && fs > 34) { fs -= 2; ls = wrap(c, s, fs, 500, max); }
  const b = grow(c, s, { ls: ls.slice(0, n), fs, cut: ls.length > n }, 500, max, times('s') === 1 ? n : n + 1, 's', tall, lh);
  if (b.cut) warn.push('ข้อความเล็กยาวเกินไป ภาพแสดงได้ ' + b.ls.length + ' บรรทัด'); return b;
}
// ---- What staff set by hand on a page: p.bg = '#rrggbb' behind the words, p.z = { all, <field>: times the usual size }.
// A page without them is drawn exactly as before.
let Z = {}, FULL = new Set();
const between = (a, b, v) => Math.min(b, Math.max(a, v));
const times = k => { const n = v => Number.isFinite(+v) && +v > 0 ? +v : 1; return between(.4, 2.5, n(Z.all) * n(Z[k])); };
const hex = v => /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : '';
const rgb = v => [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16));
const lum = v => rgb(v).map(x => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4).reduce((a, x, i) => a + x * [.2126, .7152, .0722][i], 0);
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
/** The usual colour of the words when it reads on this background, else black or white. */
const ink = (bg, want, least = 3) => !bg || contrast(bg, want) >= least ? want : contrast(bg, K) >= contrast(bg, '#ffffff') ? K : '#ffffff';
/** The colour behind the words before staff pick their own. */
export const ground = (k, cat) => k === 'text' ? PAPER : ['list', 'visual', 'slip'].includes(k) ? SEC[cat] : KINDS[k]?.fb ? '#000000' : K;
/** Resizes text that is already laid out. It breaks into more lines when it must, and stops at the width, the number of lines or the height there is. */
function grow(c, raw, t, wt, max, n, k, tall = 1e4, lh = 1.24) {
  const z = times(k), own = lines(raw); if (z === 1 || !own.length) return t;
  const over = (L, f) => L.some(l => width(c, l, f, wt) > max), lay = f => own.length <= n && !over(own, f) ? own : wrap(c, own.join(own.length > n ? ' ' : '\n'), f, wt, max);
  const want = t.fs * z, least = Math.min(want, t.fs); let f = want, L = lay(f);
  while (f > least && (L.length > n || L.length * f * lh > tall || over(L, f))) { f = Math.max(least, f - 2); L = lay(f); }
  if (f < want - 2) FULL.add(k); return { ls: L.slice(0, n), fs: f, cut: L.length > n };
}
/** The same for a short text on one line. */
const one = (c, s, fs, wt, max, k, most = 1e4) => { const z = times(k); if (z === 1) return fs; const w = width(c, s, fs * z, wt), f = Math.min(fs * z, w > max ? fs * z * max / w : 1e4, Math.max(fs, most)), v = z > 1 ? Math.max(fs, f) : f; if (v < fs * z - 2) FULL.add(k); return v; };
const para = (c, s, fs, wt, max, n, k, tall, lh) => grow(c, s, { ls: wrap(c, s, fs, wt, max).slice(0, n), fs }, wt, max, n, k, tall, lh);
const subH = b => b.ls.length ? (b.ls.length - 1) * b.fs * 1.36 + b.fs * 1.2 : 0;

function photo(c, im, x, y, w, h, f, tx = .5, ty = .4) {
  if (!im) { c.fillStyle = '#4a463e'; c.fillRect(x, y, w, h); T(c, 'เพิ่มรูปตรงนี้', 44, x + w / 2, y + h * .3, { al: 'center', wt: 600, col: '#f7f3ea' }); return; }
  const [fx = .5, fy = .4, z = 1] = f || [], iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
  const s = Math.max(w / iw, h / ih) * z, sw = iw * s, sh = ih * s;
  const ox = Math.min(0, Math.max(w - sw, w * tx - fx * sw)), oy = Math.min(0, Math.max(h - sh, h * ty - fy * sh));
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.drawImage(im, x + ox, y + oy, sw, sh); c.restore();
}
// กรอบรูปและจุดที่อยากให้ตัวแบบอยู่ ใช้ร่วมกับการลากเลื่อนรูป
export function boxes(p) {
  if (p.k === 'bar' || p.k === 'white') return [[0, 0, W, H, .5, .3]];
  if (p.k === 'split') return [[0, 0, W, 1015, .3, .3], [0, 0, W, 1015, .7, .6]];
  if (p.k === 'clip') return [[0, 0, W, 372, .68, .45], [0, 372, W, 372, .32, .45], [0, 744, W, 370, .5, .35]];
  if (p.k === 'point' || p.k === 'quote') return [[0, 0, W, 1045, .5, .36]];
  if (p.k === 'fbcover' || p.k === 'fbbrand') return [[0, 0, W, 860, .5, .42]];
  return [];
}
export const inB = (x, y) => y > 852 - .7055 * x;
function shade(c, a, rgb, y0, h) {
  const g = c.createLinearGradient(0, y0, 0, y0 + h);
  a.forEach((v, i) => g.addColorStop(i / 20, `rgba(${rgb},${v / 255})`)); c.fillStyle = g; c.fillRect(0, 0, W, H);
}
/** The dark fade over a photo. The part behind the words takes the page's own colour and climbs `up` when larger words need the room; the part behind the label at the top stays. */
function fade(c, a, dark, y0, h, bg, up = 0) {
  if (!bg && !up) return shade(c, a, dark, y0, h);
  shade(c, a.map((v, i) => i < 8 ? v : 0), dark, y0, h); shade(c, a.map((v, i) => i < 8 ? 0 : v), bg ? rgb(bg).join() : dark, y0 - up, h);
}
const arrow = (c, col, y = 1250) => { c.save(); c.translate(930, y); c.fillStyle = col; c.fill(new Path2D('M0 18.5L69 18.5L54.5 4L59.5 0L84 22L59.5 44L54.5 40L69 25.5L0 25.5Z')); c.restore(); };
function label(c, cat, mode, bg) {
  const a = 'torpenguin', b = ' / ', o = { wt: 600, k: 'lb' }, K1 = ink(bg, K), F = one(c, a, 30, 600, 600, 'lb', ['plain', 'tag', 'black'].includes(mode) ? 40 : 54);
  if (mode === 'plain') return T(c, a, F, 71, 40, { ...o, col: K1 });
  if (mode === 'word') { c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 12; T(c, a, F, 71, 40, o); c.restore(); return; }
  const w = width(c, a + b, F, 600);
  if (mode === 'tag') { const n = width(c, cat, F, 600); c.fillStyle = SEC[cat]; c.fillRect(71 + w - 7, 35, n + 14, 43 * F / 30); }
  if (mode === 'dark') { c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 12; } // readable on a bright photo
  T(c, a + b, F, 71, 40, { ...o, col: mode === 'dark' ? '#fff' : K1 });
  T(c, cat, F, 71 + w, 40, { ...o, col: mode === 'dark' ? SEC[cat] : mode === 'tag' ? K : K1 }); if (mode === 'dark') c.restore();
}
// แถบสีทีละบรรทัด คืนความสูงรวม
function bars(c, ls, fs, col, y, al, x, k = 't') {
  const h = Math.round(fs * 1.424), step = h + 8;
  ls.forEach((l, i) => {
    const tw = width(c, l, fs, 600), w = tw + fs * .475, bx = al === 'center' ? (W - w) / 2 : al === 'right' ? x - w : x, by = y + i * step;
    c.fillStyle = col; c.fillRect(bx, by, w, h); T(c, l, fs, bx + w / 2, by + fs * .113, { k, side: al, col: K, wt: 600, al: 'center' });
  });
  return ls.length * step - 8;
}
const barH = (n, fs) => n * (Math.round(fs * 1.424) + 8) - 8;

const D = {
  bar(c, p, g, cat, w) {
    const bg = hex(p.bg); photo(c, g(0), ...boxes(p)[0].slice(0, 4), p.f?.[0], .5, .3);
    const sf = p.src ? one(c, p.src, 26, 500, 1000, 'src', 60) : 26, lift = (sf - 26) * 1.2, b = sub(c, p.s, 1000, 3, w), end = p.src ? 1207 - Math.max(0, lift) : 1233, top = end - subH(b);
    let t = fit(c, p.t, 600, 800, 106, 90, 3); if (t.cut || Math.max(...t.ls.map(l => width(c, l, t.fs, 600)), 0) > 800 || t.ls.length > 2) t = fit(c, p.t, 600, 930, 90, 60, 3);
    t = grow(c, p.t, t, 600, 940, 4, 't', top - 200, 1.5); const ty = top - (p.src ? 20 : 34) - barH(t.ls.length, t.fs);
    fade(c, bg ? FADE.text : FADE.full, '0,0,0', 0, H, bg, Math.max(0, (bg ? 820 : 640) - ty)); label(c, cat, 'dark'); bars(c, t.ls, t.fs, SEC[cat], ty, 'center');
    T(c, b.ls, b.fs, W / 2, top, { k: 's', col: ink(bg, OFF, 4.5), wt: 500, lh: 1.36, al: 'center' });
    if (p.src) T(c, p.src, sf, W / 2, 1252 - lift, { k: 'src', col: ink(bg, '#d0d0d0', 4.5), wt: 500, al: 'center' });
  },
  white(c, p, g, cat, w) {
    const bg = hex(p.bg); photo(c, g(0), ...boxes(p)[0].slice(0, 4), p.f?.[0], .5, .3);
    const b = sub(c, p.s, 1000, 3, w), top = 1257 - subH(b), t = grow(c, p.t, fit(c, p.t, 700, 980, 98, 64, 3), 700, 980, 4, 't', top - 220), ty = top - 51 - t.ls.length * t.fs * 1.24, col = ink(bg, '#ffffff');
    fade(c, bg ? FADE.text : FADE.full, '0,0,0', 0, H, bg, Math.max(0, (bg ? 820 : 640) - ty)); label(c, cat, 'dark'); T(c, t.ls, t.fs, W / 2, ty, { k: 't', al: 'center', col });
    c.fillStyle = col; c.fillRect(70, top - 26, 940, 8);
    T(c, b.ls, b.fs, W / 2, top, { k: 's', col: ink(bg, OFF, 4.5), wt: 500, lh: 1.36, al: 'center' });
  },
  split(c, p, g, cat, w) {
    c.fillStyle = hex(p.bg) || K; c.fillRect(0, 0, W, H); const [A, B] = boxes(p);
    photo(c, g(0), ...A.slice(0, 4), p.f?.[0], A[4], A[5]);
    c.save(); c.beginPath(); c.moveTo(W, 90); c.lineTo(W, 1015); c.lineTo(0, 1015); c.lineTo(0, 852); c.closePath(); c.clip(); photo(c, g(1), ...B.slice(0, 4), p.f?.[1], B[4], B[5]); c.restore();
    left(c, p, cat, w, 1);
  },
  point(c, p, g, cat, w) {
    c.fillStyle = hex(p.bg) || K; c.fillRect(0, 0, W, H); const [A] = boxes(p); photo(c, g(0), ...A.slice(0, 4), p.f?.[0], A[4], A[5]); left(c, p, cat, w);
  },
  text(c, p, g, cat, w, x) {
    const bg = hex(p.bg) || PAPER, K1 = ink(bg, K, 4.5); c.fillStyle = bg; c.fillRect(0, 0, W, H); label(c, cat, 'tag', bg);
    const im = p.tor ? x.tor : null; if (im) { const r = x.seat('tor', 'รูปต่อเพนกวิน', 520, 505, 540, 845); c.drawImage(im, r.x, r.y, r.w, r.h); }
    const b = sub(c, p.s, im ? 470 : 900, im ? 5 : 4, w, 420), t = grow(c, p.t, fit(c, p.t, 700, 940, im ? 92 : 112, 60, 4), 700, 940, 5, 't', 1239 - subH(b) - 150, 1.5), f1 = t.ls.length > 1;
    let y = 112; if (f1) { T(c, t.ls[0], t.fs, 66, y, { k: 't', col: K1 }); y += t.fs * 1.447; } bars(c, f1 ? t.ls.slice(1) : t.ls, t.fs, SEC[cat], y, 'left', 66);
    T(c, b.ls, b.fs, 68, 1239 - subH(b), { k: 's', col: K1, wt: 500, lh: 1.36 });
  },
  quote(c, p, g, cat, w) {
    const bg = hex(p.bg), solid = bg || K; c.fillStyle = solid; c.fillRect(0, 0, W, H); const [A] = boxes(p); photo(c, g(0), ...A.slice(0, 4), p.f?.[0], A[4], A[5]);
    let fs = 58, L; const rl = para(c, p.r, 32, 500, 840, 2, 'r', 130, 1.36), role = rl.ls, nf = one(c, p.n || '', 42, 700, 940, 'n', 80);
    const runs = () => { // ตัดบรรทัดโดยจำช่วงตัวหนา
      const out = []; let bold = 0;
      for (const l of lines(p.q)) { let cur = [], cw = 0; for (const part of l.split('**').map((s, i) => { const r = [s, bold]; if (i < l.split('**').length - 1) bold ^= 1; return r; })) for (const wd of words(part[0])) { const n = width(c, wd, fs, part[1] ? 700 : 500); if (cw + n > 960 && cur.length) { out.push(cur); cur = []; cw = 0; } cur.push([wd, part[1], n]); cw += n; } if (cur.length) out.push(cur); }
      return out;
    };
    L = runs(); while (L.length > 4 && fs > 42) { fs -= 4; L = runs(); }
    const was = fs, want = fs * times('q'); if (want !== was) { fs = want; L = runs(); while (fs > Math.min(was, want) && (L.length > 6 || L.length * fs * 1.36 > 640)) { fs -= 2; L = runs(); } if (fs < want - 2) FULL.add('q'); }
    if (L.length > (want === was ? 5 : 7)) w.push('คำพูดยาวเกินไป ตัดให้เหลือไม่เกิน 5 บรรทัด'); L = L.slice(0, want === was ? 5 : 7);
    const nd = (nf - 42) * 1.24, end = 1124 - (role.length > 1 ? 34 : 0) - Math.max(0, nd + (rl.fs - 32) * 1.36 * role.length), top = end - L.length * fs * 1.36, hi = ink(bg, SEC[cat]);
    fade(c, FADE.quote, '10,10,10', -90, 1440, bg, Math.max(0, 720 - top)); shade(c, FADE.top, '0,0,0', 0, 1440); label(c, cat, 'dark');
    T(c, '“', 230, 56, top - 150, { col: hi });
    L.forEach((r, i) => { let x = 66; r.forEach(([s, b, n]) => { T(c, s, fs, x, top + i * fs * 1.36, { k: 'q', wt: b ? 700 : 500, col: ink(bg, '#ffffff') }); x += n; }); });
    T(c, p.n || '', nf, 68, end + 26, { k: 'n', col: hi }); T(c, role, rl.fs, 68, end + 86 + nd, { k: 'r', col: ink(bg, OFF, 4.5), wt: 500, lh: 1.36 });
  },
  clip(c, p, g, cat, w) {
    const bg = hex(p.bg), solid = bg || K; c.fillStyle = solid; c.fillRect(0, 0, W, H); const B = boxes(p);
    B.forEach((b, i) => { photo(c, g(i), ...b.slice(0, 4), p.f?.[i], b[4], b[5]); }); c.fillStyle = solid; c.fillRect(0, 368, W, 8); c.fillRect(0, 740, W, 8); c.fillRect(0, 1114, W, 236);
    shade(c, FADE.top, '0,0,0', 0, 1440); label(c, cat, 'dark');
    [['left', 64, 352], ['right', 1016, 724], ['center', 0, 1082]].forEach(([al, x, end], i) => { const t = grow(c, p['p' + i], fit(c, p['p' + i], 600, i < 2 ? 520 : 760, i < 2 ? 56 : 66, 38, 2), 600, i < 2 ? 640 : 900, 3, 'p' + i, i ? 262 : 225, 1.5); if (t.ls.length) bars(c, t.ls, t.fs, SEC[cat], end - barH(t.ls.length, t.fs), al, x, 'p' + i); });
    const b = sub(c, p.s, 950, 3, w, 190); T(c, b.ls, b.fs, 68, 1146 - Math.max(0, subH(b) - 172), { k: 's', col: ink(bg, OFF, 4.5), wt: 500, lh: 1.36 });
  },
  list(c, p, g, cat, w) {
    const col = hex(p.bg) || SEC[cat], K1 = ink(col, K, 4.5); c.fillStyle = col; c.fillRect(0, 0, W, H); label(c, cat, 'black', col);
    const t = grow(c, p.t, fit(c, p.t, 700, 940, 104, 64, 2), 700, 950, 3, 't', 400), R = cells(p.rows); T(c, t.ls, t.fs, 64, 104, { k: 't', col: K1 });
    const y0 = 104 + t.ls.length * t.fs * 1.24 + 32, end = p.src ? 1225 : 1300;
    const num = R.length && R.every(r => r[1] && r[0].length <= 8), step = !num && R.some(r => r[1]);
    const max = num ? 6 : step ? 5 : 9; if (R.length > max) w.push('รายการแบบนี้ใส่ได้ ' + max + ' ข้อ'); const rs = R.slice(0, max), pit = Math.min(num ? 200 : step ? 260 : 112, (end - y0) / rs.length);
    rs.forEach((r, i) => {
      const y = y0 + i * pit;
      if (num) { c.fillStyle = K1; c.fillRect(68, y, 944, 8); const v = grow(c, r[0], fit(c, r[0], 700, 380, Math.min(104, pit * .52), 40, 1), 700, 390, 1, 'rows', pit - 14), m = y + 8 + (pit - 8) / 2; T(c, v.ls, v.fs, 64, m - v.fs * .62, { k: 'rows', i, j: 0, col: K1 }); const l = para(c, r[1], 42, 600, 540, 2, 'rows', pit - 16); T(c, l.ls, l.fs, 470, m - (25 + (l.ls.length - 1) * 26) * l.fs / 42, { k: 'rows', i, j: 1, col: K1, wt: 600, lh: 1.24 }); }
      else if (step) { c.fillStyle = K1; c.fillRect(68, y, 944, 8); const h0 = fit(c, r[0], 700, 820, 56, 40, 1), h = grow(c, r[0], h0, 700, 820, 1, 'rows', pit * .45), dn = (h.fs - h0.fs) * 1.24, l = para(c, r[1], 42, 500, 820, pit > 230 ? 2 : 1, 'rows', pit - 116 - Math.max(0, dn), 1.3); T(c, String(i + 1), 84, 66, y + 26, { col: K1 }); T(c, h.ls, h.fs, 190, y + 34, { k: 'rows', i, j: 0, col: K1 }); T(c, l.ls, l.fs, 190, y + 112 + dn, { k: 'rows', i, j: 1, col: K1, wt: 500, lh: 1.3 }); }
      else { const h0 = fit(c, r[0], 600, 840, 48, 34, 1), h = grow(c, r[0], h0, 600, 860, 1, 'rows', pit - 20), up = (h.fs - h0.fs) * .6, nf = 52 * h.fs / h0.fs; T(c, String(i + 1), nf, 66, y + pit * .16 - (nf - 52) * .6, { col: K1 }); T(c, h.ls, h.fs, 150, y + pit * .16 + 3 - up, { k: 'rows', i, j: 0, col: K1, wt: 600 }); if (i < rs.length - 1) { c.fillStyle = K1 === K ? 'rgba(10,10,10,.18)' : 'rgba(255,255,255,.3)'; c.fillRect(68, y + pit - 14, 944, 8); } }
    });
    if (p.src) { const sf = one(c, p.src, 30, 500, 940, 'src', 56); T(c, p.src, sf, 68, 1240 - (sf - 30) * .5, { k: 'src', col: K1, wt: 500 }); }
  },
  visual(c, p, g, cat, w) {
    const bg = hex(p.bg) || SEC[cat], K1 = ink(bg, K, 4.5); c.fillStyle = bg; c.fillRect(0, 0, W, H); label(c, cat, 'plain', bg);
    let t = fit(c, p.t, 800, 950, 104, 60, 1); if (t.cut) t = fit(c, p.t, 800, 950, 80, 60, 2); t = grow(c, p.t, t, 800, 950, 2, 't', 300); if (t.cut) w.push('หัวข้อของแบบใบเสร็จใส่ได้ 2 บรรทัด'); T(c, t.ls, t.fs, 67, 82 + Math.max(0, (104 - t.fs) * .7), { k: 't', col: K1, wt: 800 });
    const b = sub(c, p.s, 950, 3, w, 300), bt = grow(c, p.b, fit(c, p.b, 700, 950, 56, 38, 1), 700, 950, 2, 'b', 180), sy = Math.min(1128, 1312 - subH(b)), by = Math.min(1058, sy - (bt.ls.length ? .5 + bt.ls.length * bt.fs * 1.24 : 0));
    const head = Math.max(0, 82 + t.ls.length * t.fs * 1.24 - 216), room = 810 - head - (1058 - by); // larger words above or below leave the receipt less room
    // ใบเสร็จ
    // Few rows: taller rows on a shorter receipt, then the whole receipt grows to fill the space again.
    const R = cells(p.rows); if (R.length > 6) w.push('ใบเสร็จใส่ได้ 6 รายการ'); const N = Math.min(6, Math.max(1, R.length)), pit = Math.min(116, 434.4 / N), big = Math.min(1.28, pit / 72.4), dy = pit * N - 434.4;
    const x0 = 190, x1 = 890, y0 = 224, y1 = 1034 + dy, zoom = Math.min(1.2, room / (y1 - y0)), top = y0 + head + (room - (y1 - y0) * zoom) / 2, foot = top + (y1 - y0) * zoom; c.save(); c.translate(540, top); c.scale(zoom, zoom); c.translate(-540, -y0);
    const n = 28, st = (x1 - x0) / n, P = new Path2D(); P.moveTo(x0, y1); P.lineTo(x0, y0 + 12); for (let i = 0; i < n; i++) { P.lineTo(x0 + st * (i + .5), y0); P.lineTo(x0 + st * (i + 1), y0 + 12); } P.lineTo(x1, y1); P.closePath();
    c.save(); c.shadowColor = 'rgba(90,55,0,.42)'; c.shadowBlur = 46; c.shadowOffsetY = 16; c.fillStyle = PAPER; c.fill(P); c.restore();
    c.save(); c.clip(P); let gr = c.createLinearGradient(x0, 0, x1, 0); [[0, .16], [.05, .03], [.12, 0], [.9, 0], [.97, .04], [1, .14]].forEach(([a, v]) => gr.addColorStop(a, `rgba(120,95,45,${v})`)); c.fillStyle = gr; c.fillRect(x0, y0, x1 - x0, y1 - y0);
    gr = c.createLinearGradient(0, 560, 0, 612); [[0, 0], [.45, .13], [.55, 0], [1, 0]].forEach(([a, v]) => gr.addColorStop(a, `rgba(120,95,45,${v})`)); c.fillStyle = gr; c.fillRect(x0, 560, x1 - x0, 52); c.restore();
    const hd = (cells(p.hd)[0] || []), dot = (y, d, lw, col) => { c.save(); c.setLineDash(d); c.lineWidth = lw; c.strokeStyle = col; c.beginPath(); c.moveTo(232, y); c.lineTo(850, y); c.stroke(); c.restore(); };
    const hf = Math.min(one(c, hd[0] || '', 28, 500, 380, 'hd', 40), one(c, hd[1] || '', 28, 500, 220, 'hd', 40)); T(c, hd[0] || '', hf, 232, 264 - (hf - 28), { k: 'hd', i: 0, j: 0, col: '#5d564a', wt: 500 }); T(c, hd[1] || '', hf, 850, 264 - (hf - 28), { k: 'hd', i: 0, j: 1, col: '#5d564a', wt: 500, al: 'right' }); dot(312, [8, 5], 5, K);
    for (let i = 0; i < N; i++) { const y = 332 + i * pit + (pit - 72.4) * .42, r = R[i]; dot(398 + (pit - 72.4) + i * pit, [2, 4], 2.5, '#8d8675'); if (!r) continue; const v = r[1] || '', vf = one(c, v, 48 * big, 700, 320, 'rows', pit * .8), l = grow(c, r[0], fit(c, r[0], 500, 590 - width(c, v, 48 * big, 700), Math.round(45 * big), 28, 1), 500, 596 - width(c, v, vf, 700), 1, 'rows', pit); T(c, l.ls, l.fs, 232, y + (45 - l.fs) * .5, { k: 'rows', i, j: 0, col: K, wt: 500 }); T(c, v, vf, 848, y - 2 + (48 - vf) * .5, { k: 'rows', i, j: 1, col: K, al: 'right' }); }
    c.translate(0, dy); c.fillStyle = K; c.fillRect(232, 773, 618, 4); c.fillRect(232, 782, 618, 4);
    const tt = cells(p.tot)[0] || []; const tv = grow(c, tt[1] || '?', fit(c, tt[1] || '?', 800, 176, 120, 44, 1), 800, 190, 1, 'tot', 160), tl = grow(c, tt[0] || '', fit(c, tt[0] || '', 800, 420, 63, 36, 1), 800, 432, 1, 'tot', 150);
    T(c, tl.ls, tl.fs, 230, 852 - tl.fs * .6, { k: 'tot', i: 0, j: 0, col: RED, wt: 800 }); T(c, tv.ls, tv.fs, 778, 864 - tv.fs * .62, { k: 'tot', i: 0, j: 1, col: RED, wt: 800, al: 'center' });
    c.save(); c.strokeStyle = RED; c.lineWidth = 9; c.lineCap = 'round'; c.stroke(new Path2D('M806 768C742 768 682 800 678 862C676 920 736 942 790 940C846 936 880 896 876 844C872 792 822 768 762 778C738 782 716 790 700 802')); c.restore();
    c.fillStyle = K; for (let x = 232, i = 0; x < 848; i++) { const b = [3, 5, 2, 7, 3, 2, 4][i * 5 % 7]; c.fillRect(x, 960, Math.min(b, 850 - x), 44); x += b + [3, 4, 2, 5][i * 3 % 4]; }
    c.restore(); gr = c.createLinearGradient(0, foot - 50, 0, foot + 16); gr.addColorStop(0, bg + '00'); gr.addColorStop(1, bg); c.fillStyle = gr; c.fillRect(0, foot - 50, W, H - foot + 50);
    T(c, bt.ls, bt.fs, 70, by, { k: 'b', col: K1 }); T(c, b.ls, b.fs, 70, sy, { k: 's', col: K1, wt: 500, lh: 1.36 });
  },
  slip(c, p, g, cat, w) {
    const bg = hex(p.bg) || SEC[cat], K1 = ink(bg, K, 4.5); c.fillStyle = bg; c.fillRect(0, 0, W, H); label(c, cat, 'plain', bg);
    const t = grow(c, p.t, fit(c, p.t, 700, 940, 104, 60, 1), 700, 950, 1, 't', 160); T(c, t.ls, t.fs, 64, 92, { k: 't', col: K1 }); const sy = Math.max(232, 100 + t.fs * 1.24), s = grow(c, p.st, fit(c, p.st, 600, 940, 46, 32, 1), 600, 950, 1, 'st', 340 - sy); T(c, s.ls, s.fs, 68, sy, { k: 'st', col: K1, wt: 600 });
    const x = 140, y = 342, h = 600, z = 20, st = 40, P = new Path2D(); P.moveTo(x, y + h); P.lineTo(x, y + 22); for (let i = 0; i < z; i++) { P.lineTo(x + st * (i + .5), y + 2); P.lineTo(x + st * (i + 1), y + 22); } P.lineTo(x + 800, y + h); P.closePath(); c.fillStyle = '#fffaf0'; c.fill(P); c.strokeStyle = K; c.lineWidth = 8; c.stroke(P);
    if (p.num) T(c, String(p.num), one(c, String(p.num), 120, 700, 300, 'num', 138), x + 40, y + 40, { k: 'num', col: K }); if (p.tag) T(c, p.tag, one(c, p.tag, 30, 500, 480, 'tag', 62), 900, y + 90, { k: 'tag', col: '#6b665e', wt: 500, al: 'right' });
    const R = cells(p.rows).slice(0, 3), ry = y + (R.length < 3 ? 216 : 196), dy = R.length < 3 ? 76 : 68;
    R.forEach((r, i) => { const vf = one(c, r[1] || '', 48, 700, 320, 'rows', dy * .86), lf = one(c, r[0], 44, 500, 690 - width(c, r[1] || '', vf, 700), 'rows', dy * .8); T(c, r[0], lf, x + 44, ry + i * dy - (lf - 44) * .6, { k: 'rows', i, j: 0, col: K, wt: 500 }); T(c, r[1] || '', vf, 898, ry + i * dy - 3 - (vf - 48) * .6, { k: 'rows', i, j: 1, col: K, al: 'right' }); });
    c.fillStyle = K; c.fillRect(x + 44, y + 428, 712, 8); const tt = cells(p.tot)[0] || [], v = grow(c, tt[1] || '', fit(c, tt[1] || '', 700, 400, 88, 44, 1), 700, 410, 1, 'tot', 150), l = grow(c, tt[0] || '', fit(c, tt[0] || '', 700, 340, 50, 30, 1), 700, 712 - 24 - width(c, v.ls[0] || '', v.fs, 700), 1, 'tot', 120);
    T(c, l.ls, l.fs, x + 44, y + 468 - Math.max(0, l.fs - 50) * .6, { k: 'tot', i: 0, j: 0, col: RED }); T(c, v.ls, v.fs, 898, y + 442 + (88 - v.fs) * .7, { k: 'tot', i: 0, j: 1, col: RED, al: 'right' });
    const b = sub(c, p.s, 850, 3, w, 310); T(c, b.ls, b.fs, 68, 998 - Math.max(0, subH(b) - 300), { k: 's', col: K1, wt: 500, lh: 1.36 });
  },
  fbcover(c, p, g, cat, w, x) {
    const bg = hex(p.bg); c.fillStyle = bg || '#000'; c.fillRect(0, 0, W, H); const [A] = boxes(p); photo(c, g(0), ...A.slice(0, 4), p.f?.[0], A[4], A[5]);
    const b = sub(c, p.s, 960, 3, w, 330, 1.42), sh = b.ls.length ? (b.ls.length - 1) * b.fs * 1.42 + b.fs * 1.2 : 0, sy = Math.min(1120, 1316 - sh), t = grow(c, p.t, fit(c, p.t, 700, 960, 84, 58, 3), 700, 980, 4, 't', sy - (p.k === 'fbbrand' ? 640 : 420)), ty = sy - 22 - t.ls.length * t.fs * 1.24;
    const up = Math.max(0, 780 - ty), c0 = bg ? rgb(bg).join() : '0,0,0', gr = c.createLinearGradient(0, 470 - up, 0, 862 - up); [[0, 0], [.3, .22], [.6, .62], [.85, .93], [1, 1]].forEach(([a, v]) => gr.addColorStop(a, `rgba(${c0},${v})`)); c.fillStyle = gr; c.fillRect(0, 470 - up, W, 394 + up); shade(c, FADE.top, '0,0,0', 0, 1440); label(c, cat, 'word');
    if (p.k === 'fbbrand') {
      const q = x.seat('disc', 'วงกลมรูปแบรนด์', 70, 252, 356, 356), r = q.w / 2, X = q.x + r, Y = q.y + r, e = r * .933;
      if (x.marks?.length) disc(c, x.marks[0].im, X, Y, r);
      else { c.fillStyle = '#fff'; c.beginPath(); c.arc(X, Y, r, 0, 7); c.fill(); c.save(); c.beginPath(); c.arc(X, Y, e, 0, 7); c.clip(); photo(c, g(1), X - e, Y - e, e * 2, e * 2, p.f?.[1], .5, .5); c.restore(); }
    }
    if (x.logo) { const r = x.seat('logo', 'ตราเพนกวิน', 930, 42, 108, 108); c.drawImage(x.logo, r.x, r.y, r.w, r.h); }
    T(c, t.ls, t.fs, W / 2, ty, { k: 't', col: ink(bg, YEL), al: 'center' });
    T(c, b.ls, b.fs, W / 2, sy, { k: 's', col: ink(bg, '#ffffff', 4.5), wt: 500, lh: 1.42, al: 'center' });
  }
};
D.fbbrand = D.fbcover;
function left(c, p, cat, w, two) {
  const bg = hex(p.bg), b = sub(c, p.s, 850, 3, w), top = 1268 - subH(b), t = grow(c, p.t, fit(c, p.t, 700, 960, 80, 56, 3), 700, 960, 4, 't', top - 420), ty = top - 26 - t.ls.length * t.fs * 1.24;
  fade(c, FADE.text, '10,10,10', -90, 1440, bg, Math.max(0, 760 - ty)); if (!two) shade(c, FADE.top, '0,0,0', 0, 1440); label(c, cat, 'dark');
  if (p.num) { const q = times('num'); c.fillStyle = SEC[cat]; c.fillRect(66, ty - 16 - 112 * q, 104 * q, 112 * q); T(c, String(p.num), 80 * q, 66 + 52 * q, ty - 16 - 106 * q, { k: 'num', col: K, al: 'center' }); }
  T(c, t.ls, t.fs, 66, ty, { k: 't', col: ink(bg, '#ffffff') }); T(c, b.ls, b.fs, 68, top, { k: 's', col: ink(bg, OFF, 4.5), wt: 500, lh: 1.36 });
}
/** The nearest place for a piece's middle that keeps it in the picture. */
export const within = (v, size, all, k) => { const e = k === 'tor' ? 0 : Math.min(size, all) / 2; return Math.min(all - e, Math.max(e, v)); };
/** draw(canvas, page, {cat, get, tor, logo, marks, arrow, w, hits, full, spots}) คืนคำเตือนเรื่องข้อความยาว */
export function draw(cv, p, o) {
  const s = (o.w || W) / W, c = cv.getContext('2d'), warn = [], hits = [];
  // Where a piece sits: its usual place, plus how far staff moved it and how much bigger they made it (p.o[key] = [dx, dy, scale]). It stays inside the picture; only Tor's cut-out may run over the edge.
  o = { ...o, seat(k, n, x, y, w, h) { const [dx = 0, dy = 0, z = 1] = p.o?.[k] || [], q = Math.min(4, Math.max(.3, z)), X = within(x + w / 2 + dx, w * q, W, k), Y = within(y + h / 2 + dy, h * q, H, k), r = { k, n, x: X - w * q / 2, y: Y - h * q / 2, w: w * q, h: h * q }; hits.push(r); return r; } }; cv.width = W * s; cv.height = H * s; c.setTransform(s, 0, 0, s, 0, 0); c.imageSmoothingQuality = 'high';
  Z = p.z && typeof p.z === 'object' ? p.z : {}; FULL = new Set(); SPOTS = o.spots || null; SCALE = s; try { (D[p.k] || D.point)(c, p, i => o.get(p.ph?.[i]), o.cat, warn, o); } finally { Z = {}; SPOTS = null; }
  const fb = KINDS[p.k]?.fb, M = (o.marks || []).slice(p.k === 'fbbrand' ? 1 : 0);
  if (fb) marks(c, M, 66, 104, 104, 'left', 560, o.seat); else if (['text', 'list', 'visual', 'slip'].includes(p.k)) marks(c, M, 1012, 22, 68, 'right', 480, o.seat); else marks(c, M, 1012, 34, 104, 'right', 560, o.seat);
  if (o.arrow) arrow(c, ['text', 'list', 'visual', 'slip'].includes(p.k) ? ink(hex(p.bg), K) : ink(hex(p.bg), SEC[o.cat]));
  if (o.full) FULL.forEach(k => o.full.add(k)); // sizes that stopped at the space there is
  if (o.hits) o.hits.push(...hits);
  return [...new Set(warn)];
}
/** The word torpenguin on a photo that goes out as it is, the same share of its width as on the 1080 layouts. */
export function stamp(c, w) {
  const k = w / W; c.save(); c.scale(k, k); const g = c.createLinearGradient(0, 0, 0, 170); g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 170); label(c, '', 'word'); c.restore();
}
export const ready = () => Promise.all([500, 600, 700, 800].map(w => document.fonts.load(`${w} 40px Prompt`, 'กTorpenguin123')));
