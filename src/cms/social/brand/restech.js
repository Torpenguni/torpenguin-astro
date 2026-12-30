// Restech: know before you buy. Navy, orange, warm paper, Prompt light and bold (Canva: IG Posts pages 67–86).
import { W, H, face, lines, cells, T, one, head, rich, photo, shade, box, rule, num, stack, pair, width, warnings } from './kit.js';
const N = '#0b0f24', O = '#e95a18', A = '#f2a93b', P = '#faf6ef', G = '#5d6072', SOFT = '#efece6';
export const CATS = { 'World Tech': '#7fa8d9', 'Know-how': '#f2a93b', 'Ingredient Tips': '#a9c97e', 'Machine Tips': '#8fc3cf', 'Thai Supply': '#9cc7a0', 'Supplier Talk': '#e8b9a2', Interview: '#e95a18', Review: '#c3b7dd' };
const EDGE = { n: 'แถบสีข้างภาพ', o: [['', 'ไม่มี'], ['l', 'ส้ม ซ้าย'], ['r', 'เหลือง ขวา'], ['b', 'เหลือง ล่าง']] }, TONE = { n: 'สีหัวข้อบรรทัดหนา', o: [['', 'ขาว'], ['y', 'เหลือง']] }, SIDE = { n: 'ตำแหน่งข้อความ', o: [['', 'ชิดซ้าย'], ['c', 'กลางภาพ']] };
export const KINDS = {
  'rs-photo': { n: 'รูปเต็ม หัวข้อล่าง', d: 'ข่าว ของใหม่ ปกสัมภาษณ์', ph: 1, f: ['t', 's', 'src'], opts: { v: TONE, e: EDGE, a: SIDE } },
  'rs-big': { n: 'ตัวเลขใหญ่บนรูป', d: 'ตัวเลขเดียวที่ต้องจำ', ph: 1, f: ['big', 't', 's', 'src'], opts: { e: EDGE } },
  'rs-spec': { n: 'แผ่นสเปก', d: 'เทียบรุ่น เทียบต้นทุน แกะสเปก', ph: 0, f: ['t', 'rows', 's', 'src'], opts: { g: { n: 'กราฟแท่งใต้ตาราง', o: [['', 'ไม่มี'], ['y', 'มี']] } }, rows: 'ชื่อ | รายละเอียด | ค่า ใส่ * หน้าชื่อแถวที่อยากเน้น' },
  'rs-price': { n: 'ตารางราคาประจำสัปดาห์', d: 'ราคาวัตถุดิบ ค่าไฟ', ph: 0, f: ['t', 'date', 'rows', 's', 'src'], rows: 'ชื่อ | หน่วย | ราคา | ขึ้น 2 หรือ ลง 0.20 หรือ ทรงตัว' },
  'rs-parts': { n: 'ภาพชี้จุด', d: 'สินค้าพื้นเรียบ กับ 3 จุดเด่น', ph: 1, f: ['t', 'rows', 's', 'src'], rows: 'หัวข้อ | คำอธิบาย ไม่เกิน 3 จุด' },
  'rs-ask': { n: 'กล่องคำถามซ้อน', d: 'คำถามหรือเงื่อนไข 4 ข้อ', ph: 0, f: ['t', 'rows', 's', 'src'], rows: 'บรรทัดละข้อ ไม่เกิน 4 ข้อ' },
  'rs-mid': { n: 'รูปกลาง เล่าเรื่อง', d: 'Supplier Talk เบื้องหลัง', ph: 1, f: ['t', 's', 'src'], opts: { a: { n: 'รูปอยู่ตรงไหน', o: [['', 'ใต้หัวข้อ'], ['t', 'เหนือหัวข้อ']] } } },
  'rs-quote': { n: 'คำพูดบนแถบส้ม', d: 'คำพูดจริงของเจ้าของบริษัท', ph: 1, f: ['q', 'n', 'r', 'src'], say: 1 },
  'rs-qa': { n: 'ถามตอบ 3 ข้อ', d: 'หน้าปิดอัลบั้มสัมภาษณ์', ph: 1, f: ['t', 'r', 'rows', 'src'], rows: 'คำถาม | คำตอบ ไม่เกิน 3 ข้อ' },
  'rs-steps': { n: 'ทำตามทีละขั้น', d: 'เทคนิควัตถุดิบ วิธีใช้เครื่อง', ph: 1, f: ['t', 'rows', 's', 'src'], rows: 'ทำอะไร | ทำอย่างไร ไม่เกิน 4 ขั้น' },
  'rs-fix': { n: 'ที่มักทำ กับ ที่ควรทำ', d: 'แก้วิธีใช้ผิด บอกเหตุผล', ph: 0, f: ['t', 'rows', 's', 'src'], rows: 'ที่มักทำ | ทำแบบนี้แทน | เพราะอะไร ไม่เกิน 3 ข้อ' },
  'rs-check': { n: 'เช็กลิสต์บนรูป', d: 'ก่อนซื้อต้องตอบอะไรบ้าง', ph: 1, f: ['t', 'rows', 'src'], rows: 'หัวข้อ | คำอธิบาย ไม่เกิน 3 ข้อ' },
};
export const boxes = p => p.k === 'rs-mid' ? [p.a === 't' ? [72, 150, 936, 600, .5, .5] : [72, 498, 936, 514, .5, .5]]  : p.k === 'rs-steps' ? [[0, 0, W, 500, .5, .5]] : p.k === 'rs-qa' ? [[748, 150, 260, 300, .5, .4]] : p.k === 'rs-parts' ? [[0, 0, W, H, .5, .5]] : KINDS[p.k]?.ph ? [[0, 0, W, H, .5, p.k === 'rs-check' ? .3 : .34]] : [];
const top = (c, x, cat, dark, dx = 0, dy = 0) => { const im = dark ? x.logos?.light : x.logos?.dark; if (im) c.drawImage(im, 72 + dx, 74 + dy, 172, 34); T(c, cat, 1008 - dx, 73 + dy, { fs: 27, wt: 500, al: 'right', col: dark ? '#fff' : O }); };
const src = (c, p, y, col, x = 72, al) => p.src && T(c, lines(p.src).slice(0, 2), x, y, { fs: 21, lh: 1.45, col, al });
const edge = (c, e) => { if (e === 'l') box(c, O, 0, 0, 30, H); if (e === 'r') box(c, A, 1050, 0, 30, H); if (e === 'b') box(c, A, 0, 1334, W, 16); };
const chev = (c, x, y, w, col, down) => { c.save(); c.translate(x + w / 2, y + w * .37); if (down) c.rotate(Math.PI); c.fillStyle = col; c.beginPath(); c.moveTo(-w / 2, w * .2); c.lineTo(0, -w * .37); c.lineTo(w / 2, w * .2); c.lineTo(w * .28, w * .37); c.lineTo(0, w * .1); c.lineTo(-w * .28, w * .37); c.closePath(); c.fill(); c.restore(); };
const BODY = { bar: O, on: '#fff' }, S = 'ข้อความเล็กยาวเกินไป ภาพแสดงได้ไม่ครบ', TT = 'หัวข้อยาวเกินไป ภาพแสดงได้ไม่ครบ';
function cover(c, p, g, w, x, cat, y0 = 560) {
  photo(c, g(0), ...boxes(p)[0].slice(0, 4), p.f?.[0], .5, boxes(p)[0][5]); shade(c, '11,15,36', 0, 210, [[0, .62], [1, 0]]); shade(c, '11,15,36', y0, H, [[0, 0], [.22, .5], [.4, .86], [.56, .96], [1, 1]]); edge(c, p.e); top(c, x, cat, true);
}
const pairOf = (c, s, fs, max) => pair(c, s, fs, 500, max);
export const D = {
  'rs-photo'(c, p, g, cat, w, x) {
    cover(c, p, g, w, x, cat); const C = p.a === 'c', X = C ? W / 2 : 72, al = C ? 'center' : 'left', b = rich(c, p.s, 936), y = 1201 + 28 - b.h - (b.n > 3 ? 8 : 0), t = head(c, p.t, 936, { fs: 78, lh: 1.28 }); warnings(w, [[b.cut, S], [t.cut, TT]]);
    b.draw(X, y, { ...BODY, ...(p.v === 'y' ? { bar: C ? O : O } : {}), al }); t.draw(X, y - 34 - t.h, { al, last: p.v === 'y' ? A : 0 }); src(c, p, 1262, '#c9cad3', X, al); x.mk = C ? [1008, 66, 84, 'right', 44] : [72, y - 34 - t.h - 98, 78, 'left'];
  },
  'rs-big'(c, p, g, cat, w, x) {
    cover(c, p, g, w, x, cat, 500); const b = rich(c, p.s, 930), y = 1184 + 28 - b.h, t = one(c, p.t, 936, 60, 38, 700), B = one(c, p.big, 936, 230, 90, 700, -.015); warnings(w, [[b.cut, S], [t.cut, TT]]);
    b.draw(72, y, { bar: A, on: N }); const ls = lines(p.t); if (ls.length > 1) { const f = head(c, ls.slice(0, 2).join('\n'), 936, { fs: 60, lh: 1.22, n: 2 }); f.draw(72, y - 28 - f.h); T(c, B.l, 66, y - 20 - f.h - B.fs * 1.06, { fs: B.fs, wt: 700, sp: -.015 }); } else { T(c, t.l, 72, y - 32 - t.fs * 1.18, { fs: t.fs, wt: 700 }); T(c, B.l, 66, y - 24 - t.fs * 1.2 - B.fs * 1.06, { fs: B.fs, wt: 700, sp: -.015 }); }
    src(c, p, 1263, '#c9cad3'); x.mk = [1008, 124, 84, 'right'];
  },
  'rs-spec'(c, p, g, cat, w, x) {
    const gr = c.createLinearGradient(0, 0, W, H); [[0, '#b6b9bd'], [.3, '#d3d5d8'], [.55, '#b3b6ba'], [1, '#cfd1d4']].forEach(s => gr.addColorStop(...s)); c.fillStyle = gr; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,255,255,.12)'; for (let y = 0; y < H; y += 5) c.fillRect(0, y, W, 1 + (y * 7 % 3)); // brushed steel
    c.save(); c.shadowColor = 'rgba(11,15,36,.28)'; c.shadowBlur = 26; c.shadowOffsetY = 8; box(c, P, 66, 60, 948, 1230, 16); c.restore(); [[88, 82], [88, 1250], [974, 82], [974, 1250]].forEach(([a, b]) => { c.fillStyle = '#b9b4aa'; c.beginPath(); c.arc(a + 9, b + 9, 9, 0, 7); c.fill(); }); top(c, x, cat, false, 62, 50);
    const t = head(c, p.t, 812, { fs: 66, lh: 1.28, n: 2 }); t.draw(134, 207, { col: N }); let y = 207 + t.h + 34;
    const R = cells(p.rows), max = p.g === 'y' ? 4 : 6, rs = R.slice(0, max); if (R.length > max) w.push('แผ่นสเปกใส่ได้ ' + max + ' แถว'); const b = rich(c, p.s, 812, { fs: 30 }), foot = 1230 - (p.src ? 30 * lines(p.src).slice(0, 2).length + 14 : 0), bars = p.g === 'y' ? rs.length * 58 + 24 : 0, pit = Math.min(118, (foot - b.h - 40 - bars - y) / Math.max(1, rs.length)), k = Math.min(1, pit / 112); warnings(w, [[b.cut, S], [t.cut, TT]]);
    rule(c, N, y, 134, 946); rs.forEach((r, i) => { const hot = r[0].startsWith('*'), col = hot ? O : N, two = r.length > 2, v = r[two ? 2 : 1] || '', vv = one(c, v, 360, 56 * k, 26, 600), yy = y + i * pit, nm = one(c, r[0].replace(/^\*\s*/, ''), 430, 40 * k, 24, 600); T(c, nm.l, 134, yy + (two ? 19 : 32) * k, { fs: nm.fs, wt: 600, col }); if (two) T(c, one(c, r[1], 480, 26 * k, 18, 400).l, 134, yy + 69 * k, { fs: 26 * k, col: G }); T(c, vv.l, 946, yy + (pit - vv.fs * 1.25) / 2, { fs: vv.fs, wt: 600, al: 'right', col }); rule(c, N, yy + pit, 134, 946); });
    y += rs.length * pit; if (bars) { const top1 = Math.max(...rs.map(r => num(r[2] ?? r[1])), 1); rs.forEach((r, i) => { const hot = r[0].startsWith('*'), bw = Math.max(20, 560 * num(r[2] ?? r[1]) / top1), yy = y + 28 + i * 58; box(c, hot ? O : N, 134, yy, bw, 42); const nm = r[0].replace(/^\*\s*/, ''), room = 946 - 150 - bw, lab = [r.length > 2 && nm + ' ' + r[1], r.length > 2 && r[1], nm].find(q => q && width(c, q, 26, 400) <= room) || nm; T(c, lab, 150 + bw, yy + 5, { fs: 26, col: hot ? O : N }); }); y += bars; }
    b.draw(134, y + 34, { ...BODY, col: N }); if (p.src) { const L = lines(p.src).slice(0, 2); T(c, L, 134, 1236 - L.length * 31, { fs: 21, lh: 1.45, col: G }); } x.mk = [946, 190, 84, 'right'];
  },
  'rs-price'(c, p, g, cat, w, x) {
    c.fillStyle = P; c.fillRect(0, 0, W, H); top(c, x, cat); const t = head(c, p.t, 640, { fs: 84, lh: 1.25, n: 2 }); t.draw(72, 168, { col: N }); T(c, p.date || '', 1008, 301, { fs: 30, al: 'right', col: G }); const R = cells(p.rows); if (R.length > 5) w.push('ตารางราคาใส่ได้ 5 รายการ'); const rs = R.slice(0, 5), b = rich(c, p.s, 936), pit = Math.min(150, (1190 - b.h - 404) / Math.max(1, rs.length)), k = Math.min(1, pit / 140); warnings(w, [[b.cut, S], [t.cut, TT]]);
    rule(c, N, 404, 72, 1008, 3); rs.forEach((r, i) => { const y = 404 + i * pit, way = /ขึ้น|\+/.test(r[3]) ? 1 : /ลง|-/.test(r[3]) ? -1 : 0, m = y + pit / 2, nm = one(c, r[0], 380, 44 * k, 26, 600); T(c, nm.l, 72, m - 42 * k, { fs: nm.fs, wt: 600, col: N }); T(c, one(c, r[1], 380, 26 * k, 18, 400).l, 72, m + 14 * k, { fs: 26 * k, col: G }); const v = one(c, r[2], 310, 68 * k, 34, 600, -.01); T(c, v.l, 760, m - v.fs * .6, { fs: v.fs, wt: 600, sp: -.01, al: 'right', col: N }); if (way) chev(c, 808, m - 11, 30, way < 0 ? O : N, way < 0); T(c, one(c, r[3], 150, 32, 22, 500).l, 1008, m - 19, { fs: 32, wt: 500, al: 'right', col: way < 0 ? O : way ? N : G }); rule(c, N, y + pit, 72, 1008); });
    b.draw(72, 404 + rs.length * pit + 40, { ...BODY, col: N }); src(c, p, 1242, G); x.mk = [1008, 170, 90, 'right'];
  },
  'rs-parts'(c, p, g, cat, w, x) {
    photo(c, g(0), 0, 0, W, H, p.f?.[0], .5, .5); shade(c, '250,246,239', 0, 470, [[0, .92], [.7, .8], [1, 0]]); shade(c, '250,246,239', 985, H, [[0, 0], [.2, .9], [1, .97]]); top(c, x, cat); const t = head(c, p.t, 936, { fs: 88, lh: 1.25, n: 2 }); t.draw(72, 162, { col: N });
    const R = cells(p.rows).slice(0, 3), b = rich(c, p.s, 936, { n: 3 }), y = 1057 - Math.max(0, b.n - 2) * 46; warnings(w, [[b.cut, S], [t.cut, TT]]); R.forEach((r, i) => { const X = 72 + i * 320; chev(c, X, y + 13, 28, O); const h = one(c, r[0], 262, 38, 24, 600); T(c, h.l, X + 40, y, { fs: h.fs, wt: 600, col: N }); T(c, one(c, r[1], 306, 26, 18, 400).l, X, y + 51, { fs: 26, col: G }); });
    b.draw(72, y + 120, { ...BODY, col: N }); src(c, p, 1283, G); x.mk = [1008, 170, 90, 'right'];
  },
  'rs-ask'(c, p, g, cat, w, x) {
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); top(c, x, cat); const t = head(c, p.t, 936, { fs: 74, lh: 1.28, n: 2 }); t.draw(72, 167, { col: N }); const R = cells(p.rows); if (R.length > 4) w.push('กล่องคำถามใส่ได้ 4 ข้อ'); const rs = R.slice(0, 4), b = rich(c, p.s, 936); warnings(w, [[b.cut, S], [t.cut, TT]]);
    stack(c, rs, 410, { pit: 126, h: 150, lw: 470, rw: 540, fs: 35, wt: 500, right: { bg: SOFT, ink: N }, left: [{ bg: O, ink: '#fff' }, { bg: A, ink: N }] }); b.draw(72, 410 + rs.length * 126 + 85, { ...BODY, col: N }); src(c, p, 1242, G); x.mk = [1008, 124, 84, 'right'];
  },
  'rs-mid'(c, p, g, cat, w, x) {
    c.fillStyle = P; c.fillRect(0, 0, W, H); top(c, x, cat); const B = boxes(p)[0], up = p.a === 't'; photo(c, g(0), ...B.slice(0, 4), p.f?.[0], .5, .5); const n = up ? 2 : 3, t = head(c, p.t, x.marks?.length ? 640 : 936, { fs: up ? 78 : 86, lh: 1.25, n }), b = rich(c, p.s, 936); warnings(w, [[b.cut, S], [t.cut, TT]]);
    if (up) { t.draw(72, 780, { col: N }); b.draw(72, 780 + t.h + 26, { ...BODY, col: N }); x.mk = [1008, 850, 100, 'right']; } else { t.draw(72, 152 + (3 - t.ls.length) * 36, { col: N }); b.draw(72, 1045, { ...BODY, col: N }); x.mk = [1008, 236, 150, 'right']; } src(c, p, 1242, G);
  },
  'rs-quote'(c, p, g, cat, w, x) {
    cover(c, p, g, w, x, cat, 520); let L = lines(p.q), fs = 54; const over = () => L.some((l, i) => width(c, l, fs, i === L.length - 1 ? 700 : 500) > 892); while (fs > 36 && over()) fs -= 2; if (over()) w.push('คำพูดยาวเกินไป แบ่งบรรทัดให้สั้นลง'); if (L.length > 4) { w.push('คำพูดใส่ได้ 4 บรรทัด'); L = L.slice(0, 4); }
    const pit = fs * 1.7, h = fs * 1.52, y = 1110 - L.length * pit + (pit - h); L.forEach((l, i) => { const wt = i === L.length - 1 ? 700 : 500, bw = width(c, l, fs, wt) + 44; box(c, O, 72, y + i * pit, bw, h); T(c, l, 94, y + i * pit + fs * .11, { fs, wt }); });
    T(c, p.n || '', 72, 1148, { fs: 31, wt: 600 }); T(c, one(c, p.r, 640, 31, 22, 400).l, 72, 1193, { fs: 31 }); src(c, p, 1262, '#c9cad3'); x.mk = [1008, 1146, 84, 'right'];
  },
  'rs-qa'(c, p, g, cat, w, x) {
    c.fillStyle = P; c.fillRect(0, 0, W, H); top(c, x, cat); const im = g(0); if (im) photo(c, im, 748, 150, 260, 300, p.f?.[0], .5, .4); const t = head(c, p.t, im ? 640 : 936, { fs: 78, lh: 1.25, n: 2 }); t.draw(72, 160, { col: N }); T(c, lines(p.r).slice(0, 2), 72, 372, { fs: 28, lh: 1.4, col: G }); const R = cells(p.rows); if (R.length > 3) w.push('ถามตอบใส่ได้ 3 ข้อ');
    R.slice(0, 3).forEach((r, i) => { const y = 500 + i * 236; rule(c, N, y, 72, 1008); T(c, String(i + 1), 72, y + 24, { fs: 42, wt: 700, col: O }); const q = one(c, r[0], 868, 40, 26, 600); T(c, q.l, 140, y + 26, { fs: q.fs, wt: 600, col: N }); const a = rich(c, r[1], 868, { n: 3 }); a.draw(140, y + 92, { ...BODY, col: N }); if (a.cut) w.push('คำตอบข้อ ' + (i + 1) + ' ยาวเกินไป'); }); rule(c, N, 500 + Math.min(3, R.length) * 236, 72, 1008); src(c, p, 1242, G); x.mk = [726, 382, 66, 'right', 230]; warnings(w, [[t.cut, TT]]);
  },
  'rs-steps'(c, p, g, cat, w, x) {
    c.fillStyle = P; c.fillRect(0, 0, W, H); photo(c, g(0), 0, 0, W, 500, p.f?.[0], .5, .5); shade(c, '11,15,36', 0, 200, [[0, .66], [1, 0]]); top(c, x, cat, true);
    const R = cells(p.rows); if (R.length > 4) w.push('ขั้นตอนใส่ได้ 4 ขั้น'); const rs = R.slice(0, 4), t = head(c, p.t, 892, { fs: 70, lh: 1.24, n: 2 }), b = rich(c, p.s, 936, { n: 2, fs: 29 }); warnings(w, [[b.cut, S], [t.cut, TT]]);
    // The headline sits on a sheet that overlaps the photo.
    const y0 = 500 - 96; box(c, P, 0, y0, 980, 140); t.draw(72, y0 + 26, { col: N }); let y = y0 + 26 + t.h + 30; const foot = 1228 - (p.s ? b.h + 26 : 0), pit = Math.min(158, (foot - y) / Math.max(1, rs.length)), k = Math.min(1, pit / 128);
    rs.forEach((r, i) => { const yy = y + i * pit; rule(c, N, yy, 72, 1008); T(c, String(i + 1), 72, yy + 12 * k, { fs: 74 * k, wt: 700, col: O }); const h = one(c, r[0], 844, 39 * k, 24, 600), a = rich(c, r[1], 844, { n: 2, fs: 28 * k, least: 22, lh: 1.38 }); if (a.cut) w.push('ขั้นที่ ' + (i + 1) + ' ยาวเกินไป'); const all = h.fs * 1.3 + a.h, at = yy + (pit - all) / 2; T(c, h.l, 164, at, { fs: h.fs, wt: 600, col: N }); a.draw(164, at + h.fs * 1.34, { ...BODY, col: G, key: N }); });
    rule(c, N, y + rs.length * pit, 72, 1008); if (p.s) b.draw(72, y + rs.length * pit + 24, { ...BODY, col: N }); src(c, p, 1256, G); x.mk = [1008, y0 - 104, 84, 'right'];
  },
  'rs-fix'(c, p, g, cat, w, x) {
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); top(c, x, cat); const t = head(c, p.t, x.marks?.length ? 700 : 936, { fs: 74, lh: 1.26, n: 2 }); t.draw(72, 158, { col: N }); const R = cells(p.rows); if (R.length > 3) w.push('ใส่ได้ 3 ข้อ'); const rs = R.slice(0, 3), b = rich(c, p.s, 936, { n: 2 }); warnings(w, [[b.cut, S], [t.cut, TT]]);
    let y = 158 + t.h + 34; T(c, 'ที่มักทำ', 72, y, { fs: 27, wt: 500, col: G }); T(c, 'ทำแบบนี้แทน', 1008, y, { fs: 27, wt: 500, al: 'right', col: O }); y += 52; const pit = Math.min(278, (1222 - (p.s ? b.h + 44 : 0) - y) / Math.max(1, rs.length)), h = Math.min(112, pit * .4);
    const put = (s, X, yy, W2, bg, ink, al) => { box(c, bg, X, yy, W2, h); let fs = 34, L = pairOf(c, s, fs, W2 - 60); while (L.length > 2 && fs > 26) { fs--; L = pairOf(c, s, fs, W2 - 60); } if (L.length > 2) w.push('ข้อความในกล่องยาวเกินไป'); L = L.slice(0, 2); T(c, L, al ? X + W2 - 30 : X + 30, yy + (h - L.length * fs * 1.34) / 2, { fs, wt: 500, lh: 1.34, al, col: ink }); };
    rs.forEach((r, i) => { const yy = y + i * pit; put(r[0], 72, yy, 520, SOFT, G); put(r[1] || '', 440, yy + h - 14, 568, O, '#fff', 'right'); if (r[2]) { const a = rich(c, r[2], 936, { n: 1, fs: 27, least: 21 }); if (a.cut) w.push('เหตุผลข้อ ' + (i + 1) + ' ยาวเกินไป'); a.draw(1008, yy + h * 2 - 2, { ...BODY, col: N, al: 'right' }); } });
    if (p.s) b.draw(72, y + rs.length * pit + 18, { ...BODY, col: N }); src(c, p, 1250, G); x.mk = [1008, 160, 90, 'right'];
  },
  'rs-check'(c, p, g, cat, w, x) {
    cover(c, p, g, w, x, cat, 440); const R = cells(p.rows); if (R.length > 3) w.push('เช็กลิสต์ใส่ได้ 3 ข้อ'); const rs = R.slice(0, 3), y0 = 1250 - rs.length * 112, t = head(c, p.t, x.marks?.length ? 670 : 936, { fs: 78, lh: 1.28, n: 2 }); warnings(w, [[t.cut, TT]]); t.draw(72, y0 - 30 - t.h, { last: A });
    rs.forEach((r, i) => { const y = y0 + i * 112; T(c, String(i + 1), 72, y, { fs: 40, wt: 700, col: O }); const h = one(c, r[0], 868, 35, 24, 600), a = one(c, r[1], 868, 30, 22, 400); T(c, h.l, 140, y, { fs: h.fs, wt: 600 }); T(c, a.l, 140, y + 49, { fs: a.fs }); }); src(c, p, 1262, '#c9cad3'); x.mk = [1008, y0 - 118, 78, 'right'];
  },
};
export const more = (c, p) => { const dark = ['rs-photo', 'rs-big', 'rs-quote', 'rs-check'].includes(p.k); c.save(); c.translate(p.k === 'rs-spec' ? 924 : 986, 1254); c.rotate(Math.PI / 2); chev(c, -19, -14, 38, dark ? A : O); c.restore(); };
export const setup = () => face('prompt');

/** The brand's name on a photo that goes out as it is. */
export const stamp = (c, x) => { if (x.logos?.light) c.drawImage(x.logos.light, 72, 74, 172, 34); };
