// Cafcon: cafés and the people who run them. Real photos first, IBM Plex Sans Thai, blue and yellow only as accents (Canva: IG Posts pages 19–38, 65–66).
import { W, H, face, lines, cells, T, one, head, rich, photo, shade, box, rule, num, stack, width, warnings } from './kit.js';
const K = '#0b0a0e', B = '#0054d4', Y = '#facd45', G = '#35333d', DIM = '#6a6258', PAPER = '#f6f5f2';
export const CATS = { 'เรื่องของร้าน': '#facd45', 'ร้านใหม่': '#9cc3f5', 'Cafe 101': '#7fa9ee', 'คำพูดเจ้าของร้าน': '#f6dd8d', 'งาน Cafcon': '#c9c6bd' };
const SP = -.028, BAR = { n: 'สีแถบเน้น', o: [['', 'น้ำเงิน'], ['y', 'เหลือง']] };
const EDGE = { n: 'แถบสีขอบภาพ', o: [['', 'ไม่มี'], ['l', 'น้ำเงิน ซ้าย'], ['r', 'น้ำเงิน ขวา'], ['t', 'เหลือง บน'], ['b', 'เหลือง ล่าง']] };
export const KINDS = {
  'cf-story': { n: 'แม็กกาซีน', d: 'รูปเต็ม หัวข้อสั้นกลางภาพ', ph: 1, f: ['t', 's', 'src'], opts: { v: { n: 'สีบรรทัดล่างของหัวข้อ', o: [['', 'ขาว'], ['y', 'เหลือง']] }, m: BAR, e: EDGE } },
  'cf-person': { n: 'คนกับวงแหวน', d: 'เจ้าของร้าน บาริสต้า', ph: 1, f: ['t', 's'], opts: { m: BAR } },
  'cf-price': { n: 'กี่บาท ภาพชี้จุด', d: 'แก้วเดียวพื้นเรียบ แยกต้นทุน', ph: 1, f: ['t', 'rows', 's', 'src'], rows: 'ราคา | คืออะไร | ปริมาณ ไม่เกิน 5 จุด สลับซ้ายขวา' },
  'cf-label': { n: 'ฉลากถุงกาแฟ', d: 'ตารางต้นทุน จุดคุ้มทุน', ph: 0, f: ['t', 'big', 'rows', 's', 'cap2'], rows: 'รายการ | ค่า ใส่ * หน้าแถวสุดท้ายที่เป็นคำตอบ', opts: { g: { n: 'แถบด้านล่าง', o: [['', 'แท่งสัดส่วน'], ['b', 'บาร์โค้ด']] } } },
  'cf-ask': { n: 'กล่องคำถามซ้อน', d: 'คำถามก่อนตัดสินใจ', ph: 0, f: ['t', 'rows', 's'], rows: 'บรรทัดละข้อ ไม่เกิน 4 ข้อ' },
  'cf-half': { n: 'คำพูดกับรูปครึ่งล่าง', d: 'ประโยคเดียวจากสัมภาษณ์', ph: 1, f: ['q', 'n', 's'], say: 1 },
  'cf-bars': { n: 'คำพูดบนแถบสี', d: 'รูปคนเต็มภาพ', ph: 1, f: ['q', 'n'], say: 1, opts: { m: BAR } },
  'cf-big': { n: 'ตัวเลขใหญ่กับคน', d: 'เปิดร้านด้วยเงินเท่าไร', ph: 1, f: ['t', 'big', 'tag', 'rows', 's'], rows: 'ของที่ใช้ | ใช้ทำอะไร ไม่เกิน 2 แถว' },
  'cf-lap': { n: 'หัวข้อเหลื่อมรูป', d: 'หัวข้อยาว 3 บรรทัด', ph: 1, f: ['t', 'r'] },
  'cf-front': { n: 'คนบังแถบหัวข้อ', d: 'ต้องมีรูปคนไดคัต (PNG พื้นใส)', ph: 2, f: ['t', 'r', 's'], opts: { m: BAR } },
};
export const boxes = p => ({ 'cf-half': [[0, 726, W, 624, .5, .3]], 'cf-lap': [[72, 488, 936, 779, .5, .4]], 'cf-big': [[500, 226, 565, 565, .5, .35]], 'cf-price': [[0, 0, W, H, .5, .55]], 'cf-front': [[0, 0, W, H, .5, .4]] })[p.k] || (KINDS[p.k]?.ph ? [[0, 0, W, H, .5, .32]] : []);
const logo = (c, x, light, w = 164, X = 72, y = 76) => { const im = light ? x.logos?.light : x.logos?.dark; if (im) c.drawImage(im, X, y, w, w * .2075); };
const tag = (c, cat, light, X = 1008, y = 77) => T(c, cat, X, y, { fs: 28, wt: 500, al: 'right', col: light ? '#fff' : B });
const bar = p => p.m === 'y' ? { bar: Y, on: K } : { bar: B, on: '#fff' };
const S = 'ข้อความเล็กยาวเกินไป ภาพแสดงได้ไม่ครบ', TT = 'หัวข้อยาวเกินไป ภาพแสดงได้ไม่ครบ';
/** The shade sits under the words only, so the photo stays bright. */
function full(c, p, g, from) { const [q] = boxes(p); photo(c, g(0), ...q.slice(0, 4), p.f?.[0], q[4], q[5]); shade(c, '11,10,14', 0, 200, [[0, .42], [1, 0]]); shade(c, '11,10,14', from, H, [[0, 0], [.32, .5], [.62, .78], [1, .88]]); }
export const D = {
  'cf-story'(c, p, g, cat, w, x) {
    const b = rich(c, p.s, 900, { fs: 32, lh: 1.4 }), t = head(c, p.t, 940, { fs: 88, lh: 1.24, sp: -.03, first: 700, n: 2 }), y = 1258 - b.h - (p.src ? 16 : 0), ty = y - 18 - t.h; warnings(w, [[b.cut, S], [t.cut, TT]]);
    full(c, p, g, ty - 200); const e = { l: [B, 0, 0, 34, H], r: [B, 1046, 0, 34, H], t: [Y, 0, 0, W, 18], b: [Y, 0, 1332, W, 18] }[p.e]; if (e) box(c, ...e); logo(c, x, true, 130, 475, 60); t.draw(W / 2, ty, { al: 'center', last: p.v === 'y' ? Y : 0 }); b.draw(W / 2, y, { ...bar(p), al: 'center', r: 4 }); if (p.src) T(c, p.src, W / 2, 1284, { fs: 21, al: 'center', col: '#d8d6d0' }); x.mk = [1008, 48, 80, 'right', 380];
  },
  'cf-person'(c, p, g, cat, w, x) {
    const im = g(0), [q] = boxes(p), at = photo(c, im, ...q.slice(0, 4), p.f?.[0], q[4], q[5]) || [600, 335]; const b = rich(c, p.s, 840, { fs: 34, lh: 1.42 }), t = head(c, p.t, 900, { fs: 104, lh: 1.3, sp: -.025, n: 3 }), y = 1276 - b.h, ty = Math.min(462 + (3 - t.ls.length) * 70, y - 60 - t.h); warnings(w, [[b.cut, S], [t.cut, TT]]);
    const r = x.seat('ring', 'วงแหวน', at[0] - 285, Math.max(20, at[1] - 300), 570, 570); c.save(); c.strokeStyle = Y; c.lineWidth = 9; c.beginPath(); c.arc(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, 0, 7); c.stroke(); c.restore(); shade(c, '11,10,14', 0, 200, [[0, .42], [1, 0]]); shade(c, '11,10,14', ty - 160, H, [[0, 0], [.3, .42], [.7, .72], [1, .85]]); logo(c, x, true); tag(c, cat, true); t.draw(72, ty, { last: t.ls.length > 2 ? Y : 0 }); box(c, Y, 72, y, 6, b.h + 6); b.draw(102, y, { ...bar(p), r: 4 }); x.mk = [1008, 124, 80, 'right'];
  },
  'cf-price'(c, p, g, cat, w, x) {
    c.fillStyle = '#ddd2c4'; c.fillRect(0, 0, W, H); photo(c, g(0), 0, 0, W, H, p.f?.[0], .5, .55); shade(c, '221,210,196', 0, 520, [[0, .96], [.72, .86], [1, 0]]); shade(c, '221,210,196', 1040, H, [[0, 0], [.4, .85], [1, .96]]); logo(c, x); tag(c, cat); const t = head(c, p.t, 936, { fs: 104, lh: 1.22, sp: -.03, n: 2 }); t.draw(72, 166, { col: K });
    const R = cells(p.rows); if (R.length > 5) w.push('ภาพชี้จุดใส่ได้ 5 จุด'); let L = 0, Q = 0; R.slice(0, 5).forEach((r, i) => { const left = i % 2 === 0, n = left ? L++ : Q++, y = left ? 656 + n * 200 : 700 + n * 200, dot = left ? [395, 420, 430][n] : [685, 665, 640][n]; rule(c, K, y, left ? 72 : dot, left ? dot : 1008); c.fillStyle = K; c.beginPath(); c.arc(dot, y, 7, 0, 7); c.fill(); const X = left ? 72 : 1008, al = left ? 'left' : 'right', v = one(c, r[0], 270, 60, 34, 600, -.03); T(c, v.l, X, y + 8, { fs: v.fs, wt: 600, sp: -.03, al, col: K }); T(c, one(c, r[1], 290, 29, 20, 400).l, X, y + 84, { fs: 29, al, col: K }); if (r[2]) T(c, r[2], X, y + 123, { fs: 29, al, col: DIM }); });
    const b = rich(c, p.s, 900, { fs: 35, n: 2 }); b.draw(72, p.src ? 1172 : 1190, { col: G, key: K, bar: B, r: 4 }); if (p.src) T(c, p.src, 72, 1278, { fs: 22, col: DIM }); warnings(w, [[b.cut, S], [t.cut, TT]]); x.mk = [1008, 124, 84, 'right'];
  },
  'cf-label'(c, p, g, cat, w, x) {
    c.fillStyle = p.g === 'b' ? '#cfc4b2' : '#d3d5d6'; c.fillRect(0, 0, W, H); c.save(); c.shadowColor = 'rgba(11,10,14,.16)'; c.shadowBlur = 30; c.shadowOffsetY = 8; box(c, '#fbfaf7', 72, 60, 936, 1230, 22); c.restore(); logo(c, x, false, 164, 134, 121); tag(c, cat, false, 946, 121);
    const bg = one(c, p.big, 320, 190, 70, 700, -.055), bw = p.big ? width(c, bg.l, bg.fs, 700, -.055) : 0, t = head(c, p.t, 790 - bw, { fs: 64, lh: 1.24, sp: -.03, n: 2, least: 38 }); t.draw(134, 206, { col: K }); if (p.big) T(c, bg.l, 946, 270 - bg.fs * .5, { fs: bg.fs, wt: 700, sp: -.055, al: 'right', col: K });
    const R = cells(p.rows); if (R.length > 6) w.push('ฉลากใส่ได้ 6 แถว'); const rs = R.slice(0, 6), b = rich(c, p.s, 812, { fs: 31, n: 2 }), pit = Math.min(128, (900 - 396 - b.h) / Math.max(1, rs.length)), k = Math.min(1, pit / 118); rule(c, K, 396, 134, 946); warnings(w, [[b.cut, S], [t.cut, TT]]);
    rs.forEach((r, i) => { const hot = r[0].startsWith('*'), col = hot ? B : K, m = 396 + i * pit + pit / 2, mid = r.length > 2, n = one(c, r[0].replace(/^\*\s*/, ''), mid ? 320 : 560, 48 * k, 24, 600), v = one(c, r[mid ? 2 : 1], 300, 52 * k, 26, 600); T(c, n.l, 134, m - n.fs * .6, { fs: n.fs, wt: 600, col }); if (mid) T(c, r[1], 470, m - 18 * k, { fs: 30 * k, col: DIM }); T(c, v.l, 946, m - v.fs * .6, { fs: v.fs, wt: 600, al: 'right', col }); rule(c, K, 396 + (i + 1) * pit, 134, 946); });
    b.draw(134, 396 + rs.length * pit + 24, { col: '#6a6871', key: K, bar: B, r: 4 });
    if (p.g === 'b') { const n = 74, st = 812 / n; for (let i = 0; i < n; i++) box(c, i === n - 1 ? B : K, 134 + i * st, 930, st * .55, 206); } else { const v = rs.map(r => num(r[r.length > 2 ? 2 : 1])), all = v.reduce((a, q) => a + q, 0) || 1, wide = 812 - 7 * (rs.length - 1); let X = 134; rs.forEach((r, i) => { const bw = wide * v[i] / all; box(c, r[0].startsWith('*') ? B : K, X, 930, Math.max(3, bw), 236); X += bw + 7; }); }
    const [a = '', z = ''] = String(p.cap2 || '').split('|').map(s => s.trim()); rich(c, a, 400, { fs: 33, n: 1 }).draw(134, 1184, { col: K }); rich(c, z, 520, { fs: 33, n: 1 }).draw(946, 1184, { col: B, al: 'right' }); x.mk = [946, 1224, 50, 'right'];
  },
  'cf-ask'(c, p, g, cat, w, x) {
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); logo(c, x); tag(c, cat); const L = lines(p.t), a = one(c, L[0], 936, 112, 60, 700, -.025), z = one(c, L.slice(1).join(' '), 936, 66, 40, 300, -.042); T(c, a.l, 72, 201, { fs: a.fs, wt: 700, sp: -.025, col: K }); T(c, z.l, 72, 362, { fs: z.fs, wt: 300, sp: -.042, col: K });
    const R = cells(p.rows); if (R.length > 4) w.push('กล่องคำถามใส่ได้ 4 ข้อ'); stack(c, R.slice(0, 4), 476, { pit: 146, h: 175, lw: 500, rw: 530, fs: 46, wt: 600, right: { bg: '#efede8', ink: K }, left: [{ bg: Y, ink: K }] }); const b = rich(c, p.s, 860, { fs: 35, lh: 1.4, n: 3 }); b.draw(72, 1132, { col: G, key: B, bar: B, r: 4 }); warnings(w, [[b.cut, S], [a.cut || z.cut, TT]]); x.mk = [1008, 124, 80, 'right'];
  },
  'cf-half'(c, p, g, cat, w, x) {
    c.fillStyle = PAPER; c.fillRect(0, 0, W, H); const [q] = boxes(p); photo(c, g(0), ...q.slice(0, 4), p.f?.[0], q[4], q[5]); shade(c, '11,10,14', 880, H, [[0, 0], [.45, .62], [1, .86]]); logo(c, x); tag(c, cat); T(c, '“', 62, 140, { fs: 250, wt: 700, col: B });
    // The key phrase (**…**) is bold with a yellow line under it.
    let fs = 96, L; const lay = () => { let bold = 0; return lines(p.q).map(l => l.split('**').map((s, i, a) => { const r = [s, bold, width(c, s, fs, bold ? 700 : 300, -.025)]; if (i < a.length - 1) bold ^= 1; return r; })); }; L = lay(); while (fs > 50 && (L.some(r => r.reduce((a, z) => a + z[2], 0) > 936) || L.length * fs * 1.34 > 400)) { fs -= 2; L = lay(); }
    if (L.length > 4) w.push('คำพูดใส่ได้ 4 บรรทัด'); L.slice(0, 4).forEach((r, i) => { let X = 72; const y = 304 + i * fs * 1.34; r.forEach(([s, b, ww]) => { if (b && s) box(c, Y, X, y + fs * 1.03, ww, 18); X += ww; }); X = 72; r.forEach(([s, b, ww]) => { T(c, s, X, y, { fs, wt: b ? 700 : 300, sp: -.025, col: K }); X += ww; }); });
    const b = rich(c, p.s, 936, { fs: 34, lh: 1.4, n: 3 }), y = 1270 - b.h; b.draw(72, y, { bar: Y, on: K, r: 4 }); T(c, p.n || '', 72, y - 48, { fs: 34, wt: 600 }); warnings(w, [[b.cut, S]]); x.mk = [1008, 748, 84, 'right'];
  },
  'cf-bars'(c, p, g, cat, w, x) {
    full(c, p, g, 760); let L = lines(p.q), fs = 66; const over = () => L.some(l => width(c, l, fs, 400, -.025) > 890); while (fs > 40 && over()) fs -= 2; if (over()) w.push('คำพูดยาวเกินไป แบ่งบรรทัดให้สั้นลง'); if (L.length > 5) { w.push('คำพูดใส่ได้ 5 บรรทัด'); L = L.slice(0, 5); }
    const pit = fs * 1.655, h = fs * 1.56, y = 1153 - L.length * pit + (pit - h), k = bar(p); L.forEach((l, i) => { box(c, k.bar, 72, y + i * pit, width(c, l, fs, 400, -.025) + 28, h); T(c, l, 86, y + i * pit + fs * .14, { fs, wt: 400, sp: -.025, col: k.on }); }); T(c, p.n ? '— ' + p.n : '', 80, 1194, { fs: 34, wt: 500 }); logo(c, x, true, 130, 878, 1262); x.mk = [1008, 60, 84, 'right'];
  },
  'cf-big'(c, p, g, cat, w, x) {
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); logo(c, x); tag(c, cat); c.save(); c.fillStyle = Y; c.beginPath(); c.arc(782, 508, 282, 0, 7); c.fill(); const im = g(0); c.beginPath(); c.rect(440, 150, 640, 358); c.arc(782, 508, 282, 0, 7); c.clip(); if (im) { const [fx = .5, fy = .4, z = 1] = p.f?.[0] || [], iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, cutout = x.clear?.(im), s = (cutout ? Math.min(640 / iw, 635 / ih) : Math.max(565 / iw, 565 / ih)) * z; if (!cutout) { c.beginPath(); c.arc(782, 508, 282, 0, 7); c.clip(); } c.filter = 'grayscale(1) contrast(1.08)'; const w1 = iw * s, h1 = ih * s, ox = cutout ? 782 - w1 / 2 : Math.min(500, Math.max(1065 - w1, 782 - fx * w1)), oy = cutout ? 790 - h1 : Math.min(226, Math.max(791 - h1, 440 - fy * h1)); c.drawImage(im, ox, oy, w1, h1); } else photo(c, null, 500, 226, 565, 565); c.restore();
    const t = head(c, p.t, 430, { fs: 84, lh: 1.3, sp: -.025, first: 300, rest: 300, n: 2, least: 46 }); t.draw(72, 310, { col: K }); const B1 = one(c, p.big, 640, 262, 110, 700, -.055); T(c, B1.l, 62, 640 - B1.fs * .47, { fs: B1.fs, wt: 700, sp: -.055, col: K }); if (p.tag) { const X = Math.min(960, 62 + width(c, B1.l, B1.fs, 700, -.055) + 96); c.save(); c.translate(X, 670); c.rotate(-8 * Math.PI / 180); c.fillStyle = B; c.beginPath(); c.arc(0, 0, 80, 0, 7); c.fill(); const g1 = one(c, p.tag, 132, 40, 22, 600); T(c, g1.l, 0, -g1.fs * .62, { fs: g1.fs, wt: 600, al: 'center' }); c.restore(); }
    rule(c, K, 791, 72, 1008, 3); const R = cells(p.rows).slice(0, 2); R.forEach((r, i) => { const y = 822 + i * 124, n = one(c, r[0], 520, 52, 30, 600); T(c, n.l, 72, y, { fs: n.fs, wt: 600, col: K }); T(c, one(c, r[1], 400, 40, 24, 400).l, 1008, y + 7, { fs: 40, al: 'right', col: G }); if (i < R.length - 1) rule(c, K, y + 94, 72, 1008, 3); }); const b = rich(c, p.s, 936, { fs: 35, lh: 1.4, n: R.length > 1 ? 4 : 5 }); b.draw(72, 834 + R.length * 124, { col: G, key: B, bar: B, r: 4 }); warnings(w, [[b.cut, S], [t.cut, TT]]);
  },
  'cf-lap'(c, p, g, cat, w, x) {
    c.fillStyle = '#fffdf7'; c.fillRect(0, 0, W, H); const [q] = boxes(p); photo(c, g(0), ...q.slice(0, 4), p.f?.[0], q[4], q[5]); T(c, cat, 72, 50, { fs: 27, wt: 500, col: K }); T(c, p.r || '', 1008, 50, { fs: 27, wt: 500, al: 'right', col: K }); logo(c, x, false, 148, 466, 44);
    const L = lines(p.t).slice(0, 3); let fs = 120; const wt = i => i === L.length - 1 && L.length > 2 ? 300 : 700; while (fs > 64 && L.some((l, i) => width(c, l, fs, wt(i), -.04) > 960)) fs -= 2; const y = 546 - L.length * fs * 1.24 + (120 - fs) * .4; L.forEach((l, i) => T(c, l, 68, y + i * fs * 1.24, { fs, wt: wt(i), sp: -.04, col: K })); if (lines(p.t).length > 3) w.push('หัวข้อใส่ได้ 3 บรรทัด'); x.mk = [984, 1156, 88, 'right'];
  },
  'cf-front'(c, p, g, cat, w, x) {
    const [q] = boxes(p); photo(c, g(0), ...q.slice(0, 4), p.f?.[0], q[4], q[5]); shade(c, '11,10,14', 0, H, [[0, .5], [.3, .22], [1, .3]]); logo(c, x, true, 140, 72, 72); T(c, p.r || '', 120, 146, { fs: 42, wt: 600 }); let L = lines(p.t).slice(0, 3), fs = 84; while (fs > 48 && L.some(l => width(c, l, fs, 700, -.03) > 880)) fs -= 2; const k = bar(p), pit = fs * 1.585; L.forEach((l, i) => { box(c, k.bar, 116, 200 + i * pit, width(c, l, fs, 700, -.03) + 26, fs * 1.51); T(c, l, 128, 200 + i * pit + fs * .2, { fs, wt: 700, sp: -.03, col: k.on }); });
    const im = g(1); if (im) { const z = p.f?.[1]?.[2] || 1, iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, s = Math.min(1000 / iw, (H - 200 - pit * L.length + fs * .55) / ih), r = x.seat('cut', 'รูปคนไดคัต', 540 - iw * s * z / 2, H - ih * s * z, iw * s * z, ih * s * z); c.drawImage(im, r.x, r.y, r.w, r.h); if (x.clear && !x.clear(im)) w.push('รูปที่สองต้องเป็นรูปคนไดคัตพื้นใส (PNG) ตอนนี้ยังมีพื้นหลัง'); } if (p.s) T(c, '// ' + lines(p.s)[0], 1008, 1254, { fs: 36, wt: 500, al: 'right' }); x.mk = [1008, 48, 84, 'right'];
  },
};
export const more = (c, p) => { const X = 956, y = p.k === 'cf-label' ? 1230 : 1222; if (p.k === 'cf-label' || p.k === 'cf-bars') return; box(c, Y, X, y, 52, 52, 12); c.strokeStyle = K; c.lineWidth = 4.5; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(X + 14, y + 26); c.lineTo(X + 37, y + 26); c.moveTo(X + 28, y + 16); c.lineTo(X + 38, y + 26); c.lineTo(X + 28, y + 36); c.stroke(); };
export const setup = () => face('plex');

/** The brand's name on a photo that goes out as it is. */
export const stamp = (c, x) => logo(c, x, true);
