// วาดภาพโพสต์ลง canvas 1080 × 1350 ตามเทมเพลต Torpenguin IG 4:5 และปก Facebook
import { marks, disc } from './brands.js';
import * as spoonasia from './brand/spoonasia.js';
import * as restech from './brand/restech.js';
import * as cafcon from './brand/cafcon.js';
/** The other brands draw with their own code. A layout's name says whose it is: sa- SpoonAsia, rs- Restech, cf- Cafcon, none Torpenguin. */
const PACKS = { sa: spoonasia, rs: restech, cf: cafcon };
export const packOf = k => PACKS[/^(sa|rs|cf)-/.exec(k || '')?.[1]] || null;
const W = 1080, H = 1350, K = '#0a0a0a', OFF = '#f2f2f2', YEL = '#e9a714', PAPER = '#f7f3ea', RED = '#d93a1e';
export const SEC = { news: '#9bcbe8', interview: '#ffb3c7', knowledge: '#e9a714', 'case study': '#c9b6f2', event: '#a8d98a', 'good tables': '#ff9f80', ...spoonasia.CATS, ...restech.CATS, ...cafcon.CATS };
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
  fbphotos: { n: 'อัลบั้มภาพจริง', d: 'รูปล้วน มีแค่คำว่า torpenguin', ph: 1, f: [], img: 'fb3.jpg', fb: 1 },
  ...spoonasia.KINDS, ...restech.KINDS, ...cafcon.KINDS
};
for (const p of Object.values(PACKS)) for (const k in p.KINDS) KINDS[k].img = k + '.jpg';
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
const words = s => seg ? [...seg.segment(s)].map(x => x.segment) : s.split(/(?<=\s)/);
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
  (Array.isArray(ls) ? ls : [ls]).forEach((l, i) => c.fillText(l, x, y + fs * 0.934 + i * fs * lh));
}
// หาขนาดที่ใส่ได้พอดี ไม่ตัดคำถ้าไม่จำเป็น
function fit(c, s, wt, max, big, small, maxLines) {
  let ls = lines(s), fs = big;
  const over = f => Math.max(0, ...ls.map(l => width(c, l, f, wt))) > max;
  while (fs > small && over(fs)) fs -= 2;
  if (over(fs) || ls.length > maxLines) { fs = small; ls = wrap(c, ls.join(ls.length > maxLines ? ' ' : '\n'), fs, wt, max); }
  return { ls: ls.slice(0, maxLines), fs, cut: ls.length > maxLines };
}
function sub(c, s, max, n, warn) {
  let fs = 42, ls = wrap(c, s, fs, 500, max);
  while (ls.length > n && fs > 34) { fs -= 2; ls = wrap(c, s, fs, 500, max); }
  if (ls.length > n) warn.push('ข้อความเล็กยาวเกินไป ภาพแสดงได้ ' + n + ' บรรทัด');
  return { ls: ls.slice(0, n), fs };
}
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
  const own = packOf(p.k); if (own) return own.boxes(p);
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
const arrow = (c, col, y = 1250) => { c.save(); c.translate(930, y); c.fillStyle = col; c.fill(new Path2D('M0 18.5L69 18.5L54.5 4L59.5 0L84 22L59.5 44L54.5 40L69 25.5L0 25.5Z')); c.restore(); };
function label(c, cat, mode) {
  const a = 'torpenguin', b = ' / ', o = { wt: 600 };
  if (mode === 'plain') return T(c, a, 30, 71, 40, { ...o, col: K });
  if (mode === 'word') { c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 12; T(c, a, 30, 71, 40, o); c.restore(); return; }
  const w = width(c, a + b, 30, 600);
  if (mode === 'tag') { const n = width(c, cat, 30, 600); c.fillStyle = SEC[cat]; c.fillRect(71 + w - 7, 35, n + 14, 43); }
  if (mode === 'dark') { c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 12; } // readable on a bright photo
  T(c, a + b, 30, 71, 40, { ...o, col: mode === 'dark' ? '#fff' : K });
  T(c, cat, 30, 71 + w, 40, { ...o, col: mode === 'dark' ? SEC[cat] : K }); if (mode === 'dark') c.restore();
}
// แถบสีทีละบรรทัด คืนความสูงรวม
function bars(c, ls, fs, col, y, al, x) {
  const h = Math.round(fs * 1.424), step = h + 8;
  ls.forEach((l, i) => {
    const tw = width(c, l, fs, 600), w = tw + fs * .475, bx = al === 'center' ? (W - w) / 2 : al === 'right' ? x - w : x, by = y + i * step;
    c.fillStyle = col; c.fillRect(bx, by, w, h); T(c, l, fs, bx + w / 2, by + fs * .113, { col: K, wt: 600, al: 'center' });
  });
  return ls.length * step - 8;
}
const barH = (n, fs) => n * (Math.round(fs * 1.424) + 8) - 8;

const D = {
  bar(c, p, g, cat, w) {
    photo(c, g(0), ...boxes(p)[0].slice(0, 4), p.f?.[0], .5, .3); shade(c, FADE.full, '0,0,0', 0, H); label(c, cat, 'dark');
    const b = sub(c, p.s, 1000, 3, w), end = p.src ? 1207 : 1233, top = end - subH(b);
    let t = fit(c, p.t, 600, 800, 106, 90, 3); if (t.cut || Math.max(...t.ls.map(l => width(c, l, t.fs, 600)), 0) > 800 || t.ls.length > 2) t = fit(c, p.t, 600, 930, 90, 60, 3);
    bars(c, t.ls, t.fs, SEC[cat], top - (p.src ? 20 : 34) - barH(t.ls.length, t.fs), 'center');
    T(c, b.ls, b.fs, W / 2, top, { col: OFF, wt: 500, lh: 1.36, al: 'center' });
    if (p.src) T(c, p.src, 26, W / 2, 1252, { col: '#d0d0d0', wt: 500, al: 'center' });
  },
  white(c, p, g, cat, w) {
    photo(c, g(0), ...boxes(p)[0].slice(0, 4), p.f?.[0], .5, .3); shade(c, FADE.full, '0,0,0', 0, H); label(c, cat, 'dark');
    const b = sub(c, p.s, 1000, 3, w), top = 1257 - subH(b), t = fit(c, p.t, 700, 980, 98, 64, 3);
    T(c, t.ls, t.fs, W / 2, top - 51 - t.ls.length * t.fs * 1.24, { al: 'center' });
    c.fillStyle = '#fff'; c.fillRect(70, top - 26, 940, 8);
    T(c, b.ls, b.fs, W / 2, top, { col: OFF, wt: 500, lh: 1.36, al: 'center' });
  },
  split(c, p, g, cat, w) {
    c.fillStyle = K; c.fillRect(0, 0, W, H); const [A, B] = boxes(p);
    photo(c, g(0), ...A.slice(0, 4), p.f?.[0], A[4], A[5]);
    c.save(); c.beginPath(); c.moveTo(W, 90); c.lineTo(W, 1015); c.lineTo(0, 1015); c.lineTo(0, 852); c.closePath(); c.clip(); photo(c, g(1), ...B.slice(0, 4), p.f?.[1], B[4], B[5]); c.restore();
    left(c, p, cat, w, 1);
  },
  point(c, p, g, cat, w) {
    c.fillStyle = K; c.fillRect(0, 0, W, H); const [A] = boxes(p); photo(c, g(0), ...A.slice(0, 4), p.f?.[0], A[4], A[5]); left(c, p, cat, w);
  },
  text(c, p, g, cat, w, x) {
    c.fillStyle = PAPER; c.fillRect(0, 0, W, H); label(c, cat, 'tag');
    const im = p.tor ? x.tor : null; if (im) { const r = x.seat('tor', 'รูปต่อเพนกวิน', 520, 505, 540, 845); c.drawImage(im, r.x, r.y, r.w, r.h); }
    const b = sub(c, p.s, im ? 470 : 900, im ? 5 : 4, w), t = fit(c, p.t, 700, 940, im ? 92 : 112, 60, 4), f1 = t.ls.length > 1;
    let y = 112; if (f1) { T(c, t.ls[0], t.fs, 66, y, { col: K }); y += t.fs * 1.447; } bars(c, f1 ? t.ls.slice(1) : t.ls, t.fs, SEC[cat], y, 'left', 66);
    T(c, b.ls, b.fs, 68, 1239 - subH(b), { col: K, wt: 500, lh: 1.36 });
  },
  quote(c, p, g, cat, w) {
    c.fillStyle = K; c.fillRect(0, 0, W, H); const [A] = boxes(p); photo(c, g(0), ...A.slice(0, 4), p.f?.[0], A[4], A[5]);
    shade(c, FADE.quote, '10,10,10', -90, 1440); shade(c, FADE.top, '0,0,0', 0, 1440); label(c, cat, 'dark');
    let fs = 58, L; const role = wrap(c, p.r, 32, 500, 840).slice(0, 2);
    const runs = () => { // ตัดบรรทัดโดยจำช่วงตัวหนา
      const out = []; let bold = 0;
      for (const l of lines(p.q)) { let cur = [], cw = 0; for (const part of l.split('**').map((s, i) => { const r = [s, bold]; if (i < l.split('**').length - 1) bold ^= 1; return r; })) for (const wd of words(part[0])) { const n = width(c, wd, fs, part[1] ? 700 : 500); if (cw + n > 960 && cur.length) { out.push(cur); cur = []; cw = 0; } cur.push([wd, part[1], n]); cw += n; } if (cur.length) out.push(cur); }
      return out;
    };
    L = runs(); while (L.length > 4 && fs > 42) { fs -= 4; L = runs(); } if (L.length > 5) w.push('คำพูดยาวเกินไป ตัดให้เหลือไม่เกิน 5 บรรทัด'); L = L.slice(0, 5);
    const end = 1124 - (role.length > 1 ? 34 : 0), top = end - L.length * fs * 1.36;
    T(c, '“', 230, 56, top - 150, { col: SEC[cat] });
    L.forEach((r, i) => { let x = 66; r.forEach(([s, b, n]) => { T(c, s, fs, x, top + i * fs * 1.36, { wt: b ? 700 : 500 }); x += n; }); });
    T(c, p.n || '', 42, 68, end + 26, { col: SEC[cat] }); T(c, role, 32, 68, end + 86, { col: OFF, wt: 500, lh: 1.36 });
  },
  clip(c, p, g, cat, w) {
    c.fillStyle = K; c.fillRect(0, 0, W, H); const B = boxes(p);
    B.forEach((b, i) => { photo(c, g(i), ...b.slice(0, 4), p.f?.[i], b[4], b[5]); }); c.fillStyle = K; c.fillRect(0, 368, W, 8); c.fillRect(0, 740, W, 8); c.fillRect(0, 1114, W, 236);
    shade(c, FADE.top, '0,0,0', 0, 1440); label(c, cat, 'dark');
    [['left', 64, 352], ['right', 1016, 724], ['center', 0, 1082]].forEach(([al, x, end], i) => { const t = fit(c, p['p' + i], 600, i < 2 ? 520 : 760, i < 2 ? 56 : 66, 38, 2); if (t.ls.length) bars(c, t.ls, t.fs, SEC[cat], end - barH(t.ls.length, t.fs), al, x); });
    const b = sub(c, p.s, 950, 3, w); T(c, b.ls, b.fs, 68, 1146, { col: OFF, wt: 500, lh: 1.36 });
  },
  list(c, p, g, cat, w) {
    const col = SEC[cat]; c.fillStyle = col; c.fillRect(0, 0, W, H); label(c, cat, 'black');
    const t = fit(c, p.t, 700, 940, 104, 64, 2), R = cells(p.rows); T(c, t.ls, t.fs, 64, 104, { col: K });
    const y0 = 104 + t.ls.length * t.fs * 1.24 + 32, end = p.src ? 1225 : 1300;
    const num = R.length && R.every(r => r[1] && r[0].length <= 8), step = !num && R.some(r => r[1]);
    const max = num ? 6 : step ? 5 : 9; if (R.length > max) w.push('รายการแบบนี้ใส่ได้ ' + max + ' ข้อ'); const rs = R.slice(0, max), pit = Math.min(num ? 200 : step ? 260 : 112, (end - y0) / rs.length);
    rs.forEach((r, i) => {
      const y = y0 + i * pit;
      if (num) { c.fillStyle = K; c.fillRect(68, y, 944, 8); const v = fit(c, r[0], 700, 380, Math.min(104, pit * .52), 40, 1), m = y + 8 + (pit - 8) / 2; T(c, v.ls, v.fs, 64, m - v.fs * .62, { col: K }); const l = wrap(c, r[1], 42, 600, 540).slice(0, 2); T(c, l, 42, 470, m - 25 - (l.length - 1) * 26, { col: K, wt: 600, lh: 1.24 }); }
      else if (step) { c.fillStyle = K; c.fillRect(68, y, 944, 8); T(c, String(i + 1), 84, 66, y + 26, { col: K }); const h = fit(c, r[0], 700, 820, 56, 40, 1); T(c, h.ls, h.fs, 190, y + 34, { col: K }); T(c, wrap(c, r[1], 42, 500, 820).slice(0, pit > 230 ? 2 : 1), 42, 190, y + 112, { col: K, wt: 500, lh: 1.3 }); }
      else { const h = fit(c, r[0], 600, 840, 48, 34, 1); T(c, String(i + 1), 52, 66, y + pit * .16, { col: K }); T(c, h.ls, h.fs, 150, y + pit * .16 + 3, { col: K, wt: 600 }); if (i < rs.length - 1) { c.fillStyle = 'rgba(10,10,10,.18)'; c.fillRect(68, y + pit - 14, 944, 8); } }
    });
    if (p.src) T(c, p.src, 30, 68, 1240, { col: K, wt: 500 });
  },
  visual(c, p, g, cat, w) {
    const bg = SEC[cat]; c.fillStyle = bg; c.fillRect(0, 0, W, H); label(c, cat, 'plain');
    const t = fit(c, p.t, 800, 950, 104, 60, 1); if (t.cut) w.push('หัวข้อของแบบใบเสร็จใส่ได้ 1 บรรทัด'); T(c, t.ls, t.fs, 67, 82 + (104 - t.fs) * .7, { col: K, wt: 800 });
    // ใบเสร็จ
    // Few rows: taller rows on a shorter receipt, then the whole receipt grows to fill the space again.
    const R = cells(p.rows); if (R.length > 6) w.push('ใบเสร็จใส่ได้ 6 รายการ'); const N = Math.min(6, Math.max(1, R.length)), pit = Math.min(116, 434.4 / N), big = Math.min(1.28, pit / 72.4), dy = pit * N - 434.4;
    const x0 = 190, x1 = 890, y0 = 224, y1 = 1034 + dy, zoom = Math.min(1.2, 810 / (y1 - y0)), top = y0 + (810 - (y1 - y0) * zoom) / 2, foot = top + (y1 - y0) * zoom; c.save(); c.translate(540, top); c.scale(zoom, zoom); c.translate(-540, -y0);
    const n = 28, st = (x1 - x0) / n, P = new Path2D(); P.moveTo(x0, y1); P.lineTo(x0, y0 + 12); for (let i = 0; i < n; i++) { P.lineTo(x0 + st * (i + .5), y0); P.lineTo(x0 + st * (i + 1), y0 + 12); } P.lineTo(x1, y1); P.closePath();
    c.save(); c.shadowColor = 'rgba(90,55,0,.42)'; c.shadowBlur = 46; c.shadowOffsetY = 16; c.fillStyle = PAPER; c.fill(P); c.restore();
    c.save(); c.clip(P); let gr = c.createLinearGradient(x0, 0, x1, 0); [[0, .16], [.05, .03], [.12, 0], [.9, 0], [.97, .04], [1, .14]].forEach(([a, v]) => gr.addColorStop(a, `rgba(120,95,45,${v})`)); c.fillStyle = gr; c.fillRect(x0, y0, x1 - x0, y1 - y0);
    gr = c.createLinearGradient(0, 560, 0, 612); [[0, 0], [.45, .13], [.55, 0], [1, 0]].forEach(([a, v]) => gr.addColorStop(a, `rgba(120,95,45,${v})`)); c.fillStyle = gr; c.fillRect(x0, 560, x1 - x0, 52); c.restore();
    const hd = (cells(p.hd)[0] || []), dot = (y, d, lw, col) => { c.save(); c.setLineDash(d); c.lineWidth = lw; c.strokeStyle = col; c.beginPath(); c.moveTo(232, y); c.lineTo(850, y); c.stroke(); c.restore(); };
    T(c, hd[0] || '', 28, 232, 264, { col: '#5d564a', wt: 500 }); T(c, hd[1] || '', 28, 850, 264, { col: '#5d564a', wt: 500, al: 'right' }); dot(312, [8, 5], 5, K);
    for (let i = 0; i < N; i++) { const y = 332 + i * pit + (pit - 72.4) * .42, r = R[i]; dot(398 + (pit - 72.4) + i * pit, [2, 4], 2.5, '#8d8675'); if (!r) continue; const v = r[1] || '', l = fit(c, r[0], 500, 590 - width(c, v, 48 * big, 700), Math.round(45 * big), 28, 1); T(c, l.ls, l.fs, 232, y + (45 - l.fs) * .5, { col: K, wt: 500 }); T(c, v, 48 * big, 848, y - 2 + (48 - 48 * big) * .5, { col: K, al: 'right' }); }
    c.translate(0, dy); c.fillStyle = K; c.fillRect(232, 773, 618, 4); c.fillRect(232, 782, 618, 4);
    const tt = cells(p.tot)[0] || []; const tv = fit(c, tt[1] || '?', 800, 176, 120, 44, 1), tl = fit(c, tt[0] || '', 800, 420, 63, 36, 1);
    T(c, tl.ls, tl.fs, 230, 852 - tl.fs * .6, { col: RED, wt: 800 }); T(c, tv.ls, tv.fs, 778, 864 - tv.fs * .62, { col: RED, wt: 800, al: 'center' });
    c.save(); c.strokeStyle = RED; c.lineWidth = 9; c.lineCap = 'round'; c.stroke(new Path2D('M806 768C742 768 682 800 678 862C676 920 736 942 790 940C846 936 880 896 876 844C872 792 822 768 762 778C738 782 716 790 700 802')); c.restore();
    c.fillStyle = K; for (let x = 232, i = 0; x < 848; i++) { const b = [3, 5, 2, 7, 3, 2, 4][i * 5 % 7]; c.fillRect(x, 960, Math.min(b, 850 - x), 44); x += b + [3, 4, 2, 5][i * 3 % 4]; }
    c.restore(); gr = c.createLinearGradient(0, foot - 50, 0, foot + 16); gr.addColorStop(0, bg + '00'); gr.addColorStop(1, bg); c.fillStyle = gr; c.fillRect(0, foot - 50, W, H - foot + 50);
    const b = sub(c, p.s, 950, 3, w), bt = fit(c, p.b, 700, 950, 56, 38, 1); T(c, bt.ls, bt.fs, 70, 1058, { col: K }); T(c, b.ls, b.fs, 70, 1128, { col: K, wt: 500, lh: 1.36 });
  },
  slip(c, p, g, cat, w) {
    c.fillStyle = SEC[cat]; c.fillRect(0, 0, W, H); label(c, cat, 'plain');
    const t = fit(c, p.t, 700, 940, 104, 60, 1); T(c, t.ls, t.fs, 64, 92, { col: K }); const s = fit(c, p.st, 600, 940, 46, 32, 1); T(c, s.ls, s.fs, 68, 232, { col: K, wt: 600 });
    const x = 140, y = 342, h = 600, z = 20, st = 40, P = new Path2D(); P.moveTo(x, y + h); P.lineTo(x, y + 22); for (let i = 0; i < z; i++) { P.lineTo(x + st * (i + .5), y + 2); P.lineTo(x + st * (i + 1), y + 22); } P.lineTo(x + 800, y + h); P.closePath(); c.fillStyle = '#fffaf0'; c.fill(P); c.strokeStyle = K; c.lineWidth = 8; c.stroke(P);
    if (p.num) T(c, String(p.num), 120, x + 40, y + 40, { col: K }); if (p.tag) T(c, p.tag, 30, 900, y + 90, { col: '#6b665e', wt: 500, al: 'right' });
    const R = cells(p.rows).slice(0, 3), ry = y + (R.length < 3 ? 216 : 196), dy = R.length < 3 ? 76 : 68;
    R.forEach((r, i) => { T(c, r[0], 44, x + 44, ry + i * dy, { col: K, wt: 500 }); T(c, r[1] || '', 48, 898, ry + i * dy - 3, { col: K, al: 'right' }); });
    c.fillStyle = K; c.fillRect(x + 44, y + 428, 712, 8); const tt = cells(p.tot)[0] || [], v = fit(c, tt[1] || '', 700, 400, 88, 44, 1), l = fit(c, tt[0] || '', 700, 340, 50, 30, 1);
    T(c, l.ls, l.fs, x + 44, y + 468, { col: RED }); T(c, v.ls, v.fs, 898, y + 442 + (88 - v.fs) * .7, { col: RED, al: 'right' });
    const b = sub(c, p.s, 850, 3, w); T(c, b.ls, b.fs, 68, 998, { col: K, wt: 500, lh: 1.36 });
  },
  fbcover(c, p, g, cat, w, x) {
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H); const [A] = boxes(p); photo(c, g(0), ...A.slice(0, 4), p.f?.[0], A[4], A[5]);
    const gr = c.createLinearGradient(0, 470, 0, 862); [[0, 0], [.3, .22], [.6, .62], [.85, .93], [1, 1]].forEach(([a, v]) => gr.addColorStop(a, `rgba(0,0,0,${v})`)); c.fillStyle = gr; c.fillRect(0, 470, W, 394); shade(c, FADE.top, '0,0,0', 0, 1440); label(c, cat, 'word');
    if (p.k === 'fbbrand') {
      const q = x.seat('disc', 'วงกลมรูปแบรนด์', 70, 252, 356, 356), r = q.w / 2, X = q.x + r, Y = q.y + r, e = r * .933;
      if (x.marks?.length) disc(c, x.marks[0].im, X, Y, r);
      else { c.fillStyle = '#fff'; c.beginPath(); c.arc(X, Y, r, 0, 7); c.fill(); c.save(); c.beginPath(); c.arc(X, Y, e, 0, 7); c.clip(); photo(c, g(1), X - e, Y - e, e * 2, e * 2, p.f?.[1], .5, .5); c.restore(); }
    }
    if (x.logo) { const r = x.seat('logo', 'ตราเพนกวิน', 930, 42, 108, 108); c.drawImage(x.logo, r.x, r.y, r.w, r.h); }
    const t = fit(c, p.t, 700, 960, 84, 58, 3), ty = 1098 - t.ls.length * t.fs * 1.24, b = sub(c, p.s, 960, 3, w); T(c, t.ls, t.fs, W / 2, ty, { col: YEL, al: 'center' });
    T(c, b.ls, b.fs, W / 2, 1120, { col: '#fff', wt: 500, lh: 1.42, al: 'center' });
  }
};
D.fbbrand = D.fbcover;
function left(c, p, cat, w, one) {
  shade(c, FADE.text, '10,10,10', -90, 1440); if (!one) shade(c, FADE.top, '0,0,0', 0, 1440); label(c, cat, 'dark');
  const b = sub(c, p.s, 850, 3, w), top = 1268 - subH(b), t = fit(c, p.t, 700, 960, 80, 56, 3), ty = top - 26 - t.ls.length * t.fs * 1.24;
  if (p.num) { c.fillStyle = SEC[cat]; c.fillRect(66, ty - 128, 104, 112); T(c, String(p.num), 80, 118, ty - 122, { col: K, al: 'center' }); }
  T(c, t.ls, t.fs, 66, ty); T(c, b.ls, b.fs, 68, top, { col: OFF, wt: 500, lh: 1.36 });
}
/** The nearest place for a piece's middle that keeps it in the picture. */
export const within = (v, size, all, k) => { const e = k === 'tor' ? 0 : Math.min(size, all) / 2; return Math.min(all - e, Math.max(e, v)); };
const seen = new WeakMap();
/** A cut-out: a picture with nothing in its top corners. */
function clear(im) {
  if (!im) return false; if (seen.has(im)) return seen.get(im); const c = document.createElement('canvas'); c.width = c.height = 24; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 24, 24); const a = (i, j) => x.getImageData(i, j, 1, 1).data[3] < 40, v = a(1, 1) || a(22, 1); seen.set(im, v); return v;
}
/** draw(canvas, page, {cat, get, tor, logo, marks, arrow, w}) คืนคำเตือนเรื่องข้อความยาว */
export function draw(cv, p, o) {
  const s = (o.w || W) / W, c = cv.getContext('2d'), warn = [], hits = [];
  // Where a piece sits: its usual place, plus how far staff moved it and how much bigger they made it (p.o[key] = [dx, dy, scale]). It stays inside the picture; only Tor's cut-out may run over the edge.
  o = { ...o, seat(k, n, x, y, w, h) { const [dx = 0, dy = 0, z = 1] = p.o?.[k] || [], q = Math.min(4, Math.max(.3, z)), X = within(x + w / 2 + dx, w * q, W, k), Y = within(y + h / 2 + dy, h * q, H, k), r = { k, n, x: X - w * q / 2, y: Y - h * q / 2, w: w * q, h: h * q }; hits.push(r); return r; } }; cv.width = W * s; cv.height = H * s; c.setTransform(s, 0, 0, s, 0, 0); c.imageSmoothingQuality = 'high';
  const own = packOf(p.k);
  if (own) {
    own.setup(); const x = { ...o, disc, clear, mk: null, used: 0 }; own.D[p.k](c, p, i => o.get(p.ph?.[i]), o.cat, warn, x); c.letterSpacing = '0px';
    const L = (o.marks || []).slice(x.used), [mx, my, mh, al, max = 420] = x.mk || [1012, 34, 90, 'right']; marks(c, L, mx, my, mh, al, max, o.seat); if (o.arrow) own.more(c, p); if (o.hits) o.hits.push(...hits); return [...new Set(warn)];
  }
  (D[p.k] || D.point)(c, p, i => o.get(p.ph?.[i]), o.cat, warn, o);
  const fb = KINDS[p.k]?.fb, M = (o.marks || []).slice(p.k === 'fbbrand' ? 1 : 0);
  if (fb) marks(c, M, 66, 104, 104, 'left', 560, o.seat); else if (['text', 'list', 'visual', 'slip'].includes(p.k)) marks(c, M, 1012, 22, 68, 'right', 480, o.seat); else marks(c, M, 1012, 34, 104, 'right', 560, o.seat);
  if (o.arrow) arrow(c, ['text', 'list', 'visual', 'slip'].includes(p.k) ? K : SEC[o.cat]);
  if (o.hits) o.hits.push(...hits);
  return [...new Set(warn)];
}
/** The word torpenguin on a photo that goes out as it is, the same share of its width as on the 1080 layouts. */
export function stamp(c, w, site, logos) {
  const k = w / W; c.save(); c.scale(k, k); const g = c.createLinearGradient(0, 0, 0, 170); g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 170); const own = { spoonasia, restech, cafcon }[site]; if (own) { own.setup(); own.stamp(c, { logos }); } else label(c, '', 'word'); c.restore();
}
export const ready = () => Promise.all([500, 600, 700, 800].map(w => document.fonts.load(`${w} 40px Prompt`, 'กTorpenguin123')));
const TYPE = { spoonasia: [[400, 500, 600, 700, 800], 'Inter', 'Spoon฿1'], cafcon: [[300, 400, 500, 600, 700], '"IBM Plex Sans Thai"', 'กCaf1'], restech: [[300, 400, 500, 600, 700], 'Prompt', 'กRes1'] };
/** The typefaces of one of the other brands, fetched when that brand is first opened. */
export const readyFor = b => { const [ws, f, t] = TYPE[b] || [[]]; return Promise.all(ws.map(w => document.fonts.load(`${w} 40px ${f}`, t))); };
