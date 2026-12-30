// SpoonAsia: the Thai restaurant market for readers abroad. English only, white paper, one red number or word (Canva: IG Posts pages 46–54, redrawn at 4:5).
import { W, H, face, lines, cells, T, one, head, rich, photo, shade, box, rule, num, width, warnings } from './kit.js';
const R0 = '#c4161c', K = '#121110', G = '#5b5953', S = -.045, FOOT = 1204;
export const CATS = { 'Market data': '#e2a3a5', Locations: '#d8c3a5', 'Entry playbook': '#c7cbd1', 'Operators & deals': '#b7c4b1', 'Brand entry': '#e9cf9a' };
export const KINDS = {
  'sa-stat': { n: 'One number', d: 'ตัวเลขเดียว กับกราฟแท่ง', ph: 0, f: ['big', 't', 'rows', 's'], rows: 'ชื่อ | ค่า ไม่เกิน 4 แท่ง แท่งแรกเป็นสีแดง' },
  'sa-place': { n: 'Place', d: 'รูปทำเล กับป้ายราคา', ph: 1, f: ['t', 'rows', 's'], rows: 'ชื่อ | ค่า ไม่เกิน 2 ป้าย เว้นว่างได้' },
  'sa-file': { n: 'Project file', d: 'แฟ้มโครงการหรือแบรนด์', ph: 1, f: ['t', 'rows', 's'], rows: 'หัวข้อ | ข้อมูล ไม่เกิน 4 แถว' },
  'sa-open': { n: 'New opening', d: 'แบรนด์ใหม่ พร้อมโลโก้ในวงกลม', ph: 1, f: ['t', 's'], opts: { o2: { n: 'วงกลมมุมรูป', o: [['', 'โลโก้แบรนด์'], ['x', 'ไม่ใส่']] } } },
  'sa-rank': { n: 'Ranking', d: 'จัดอันดับ 3–5 ราย', ph: 0, f: ['t', 'rows', 's'], rows: 'ชื่อ | จำนวน ไม่เกิน 5 แถว แถวแรกเป็นสีแดง' },
  'sa-types': { n: 'Three types', d: 'เทียบอาคาร 3 แบบ', ph: 0, f: ['t', 'rows', 's'], rows: 'จำนวน | ชื่อแบบ 3 แถว: ห้างใหญ่ คอมมูนิตี้มอลล์ มิกซ์ยูส' },
  'sa-shift': { n: 'From, to', d: 'สถานะเปลี่ยน กับเส้นเวลา', ph: 0, f: ['was', 'now', 'rows', 't', 's'], rows: 'ปี บรรทัดละปี ไม่เกิน 5 ปี' },
  'sa-sign': { n: 'Before you sign', d: 'ข้อสัญญาที่ต้องอ่าน พื้นแดง', ph: 0, f: ['t', 'doc', 'q', 's'] },
};
export const boxes = p => p.k === 'sa-place' ? [[0, 0, W, H, .5, .35]] : p.k === 'sa-file' ? [[0, 0, W, 570, .5, .5]] : p.k === 'sa-open' ? [[0, 0, W, 740, .5, .5]] : [];
function logo(c, light) { const o = { fs: 43, sp: -.03, col: light ? '#fff' : K }; T(c, 'Spoon', 66, 58, { ...o, wt: 800 }); let x = 66 + width(c, 'Spoon', 43, 800, -.03); T(c, 'Asia', x, 58, { ...o, wt: 400 }); x += width(c, 'Asia', 43, 400, -.03); T(c, '.', x, 58, { ...o, wt: 800, col: light === 2 ? '#fff' : light ? '#ff7f76' : R0 }); }
const H1 = (c, s, fs, max = 950, n = 3, lh = 1.05) => head(c, s, max, { fs, least: 48, n, lh, sp: S, first: 800, rest: 800 });
function foot(c, p, w, col = G, y = FOOT) { const b = rich(c, p.s, 950, { fs: 28, lh: 1.46, n: 2, wt: 500 }); b.draw(66, y, { col, key: col, bar: R0 }); if (b.cut) w.push('The small text shows two lines only'); }
const LONG = 'หัวข้อยาวเกินไป ภาพแสดงได้ไม่ครบ';
export const D = {
  'sa-stat'(c, p, g, cat, w, x) {
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); logo(c); const B = one(c, p.big, 960, 400, 130, 800, -.075), t = H1(c, p.t, 66, 950, 2, 1.12), R = cells(p.rows); if (R.length > 4) w.push('กราฟใส่ได้ 4 แท่ง'); if (t.cut) w.push(LONG); T(c, B.l, 46, 300 - B.fs * .56, { fs: B.fs, wt: 800, sp: -.075, col: R0 }); const ty = 560; t.draw(64, ty, { col: K });
    const rs = R.slice(0, 4), m = Math.max(...rs.map(r => num(r[1])), 1), y0 = ty + t.h + 60, pit = Math.min(84, (FOOT - 40 - y0) / Math.max(1, rs.length)); rs.forEach((r, i) => { const y = y0 + i * pit, h = pit * .71, lab = one(c, r[0], 700, 30, 22, 600), bw = Math.max(width(c, lab.l, lab.fs, 600) + 50, 800 * num(r[1]) / m); box(c, i ? K : R0, 66, y, bw, h); T(c, lab.l, 88, y + h / 2 - lab.fs * .62, { fs: lab.fs, wt: 600 }); T(c, r[1] || '', 66 + bw + 20, y + h / 2 - 24, { fs: 38, wt: 800, col: i ? K : R0 }); }); foot(c, p, w); x.mk = [1014, 42, 84, 'right'];
  },
  'sa-place'(c, p, g, cat, w, x) {
    const [q] = boxes(p); photo(c, g(0), ...q.slice(0, 4), p.f?.[0], q[4], q[5]); const t = H1(c, p.t, 98, 950, 3, 1.02), ty = 1164 - t.h; if (t.cut) w.push(LONG); shade(c, '18,17,16', 0, 230, [[0, .5], [1, 0]]); shade(c, '18,17,16', ty - 330, H, [[0, 0], [.35, .55], [.6, .92], [1, 1]]); logo(c, 1);
    let X = 66; const R = cells(p.rows).slice(0, 2); R.forEach((r, i) => { const v = one(c, r[1], 420, 47, 30, 800, -.03), bw = Math.max(width(c, r[0], 27, 600), width(c, v.l, v.fs, 800, -.03)) + 62; box(c, i ? '#fff' : R0, X, ty - 142, Math.max(284, bw), 112); T(c, r[0], X + 22, ty - 126, { fs: 27, wt: 600, col: i ? K : '#fff' }); T(c, v.l, X + 22, ty - 91, { fs: v.fs, wt: 800, sp: -.03, col: i ? K : '#fff' }); X += Math.max(284, bw); }); t.draw(63, ty); foot(c, p, w, '#d4d4d3'); x.mk = [1014, 42, 84, 'right'];
  },
  'sa-file'(c, p, g, cat, w, x) {
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); const [q] = boxes(p); photo(c, g(0), ...q.slice(0, 4), p.f?.[0], .5, .5); shade(c, '18,17,16', 0, 200, [[0, .5], [1, 0]]); logo(c, 1); const t = H1(c, p.t, 88, 950, 2, 1.02); if (t.cut) w.push(LONG); t.draw(62, 602, { col: K }); const R = cells(p.rows); if (R.length > 4) w.push('แฟ้มใส่ได้ 4 แถว'); const y0 = 602 + t.h + 26, rs = R.slice(0, 4), pit = Math.min(78, (FOOT - 24 - y0) / Math.max(1, rs.length));
    rule(c, K, y0, 64, 1016, 3); rs.forEach((r, i) => { const y = y0 + i * pit, v = one(c, r[1], 640, 34, 22, 700, -.02); T(c, r[0], 64, y + pit / 2 - 20, { fs: 32, wt: 500, col: '#686661' }); T(c, v.l, 1016, y + pit / 2 - v.fs * .62, { fs: v.fs, wt: 700, sp: -.02, al: 'right', col: K }); if (i < rs.length - 1) rule(c, '#cfcdc8', y + pit, 64, 1016, 1.5); }); foot(c, p, w); x.mk = [1016, 454, 92, 'right'];
  },
  'sa-open'(c, p, g, cat, w, x) {
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); const [q] = boxes(p); photo(c, g(0), ...q.slice(0, 4), p.f?.[0], .5, .5); shade(c, '18,17,16', 0, 200, [[0, .4], [1, 0]]); logo(c, 1); box(c, R0, 0, 740, W, 24); const m = x.marks?.[0];
    if (p.o2 !== 'x' && m) { const r = x.seat('disc', 'วงกลม', 680, 520, 330, 330), cx = r.x + r.w / 2, cy = r.y + r.h / 2, rr = r.w / 2; c.fillStyle = '#fff'; c.beginPath(); c.arc(cx, cy, rr, 0, 7); c.fill(); x.used = 1; x.disc(c, m.im, cx, cy, rr); c.strokeStyle = K; c.lineWidth = 6; c.beginPath(); c.arc(cx, cy, rr * .94, 0, 7); c.stroke(); }
    const t = H1(c, p.t, 82, 950, 3, 1.04); if (t.cut) w.push(LONG); t.draw(64, 862 + (3 - t.ls.length) * 30, { col: K }); foot(c, p, w); x.mk = [1014, 42, 84, 'right'];
  },
  'sa-rank'(c, p, g, cat, w, x) {
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); logo(c); const t = H1(c, p.t, 82, 950, 3, 1.06); if (t.cut) w.push(LONG); t.draw(63, 156, { col: K }); const R = cells(p.rows); if (R.length > 5) w.push('จัดอันดับใส่ได้ 5 แถว'); const rs = R.slice(0, 5), y0 = 156 + t.h + 44, pit = Math.min(136, (FOOT - 30 - y0) / Math.max(1, rs.length)), h = pit * .81, m = Math.max(...rs.map(r => num(r[1])), 1);
    rs.forEach((r, i) => { const y = y0 + i * pit, v = one(c, r[1], 300, 72 * Math.min(1, h / 100), 34, 800, -.05), n = one(c, r[0], 620, 40, 26, 700, -.03), bw = Math.max(64 + width(c, n.l, n.fs, 700, -.03) + 40 + width(c, v.l, v.fs, 800, -.05) + 30, 940 * num(r[1]) / m); box(c, i ? K : R0, 0, y, Math.min(1016, bw), h); T(c, n.l, 64, y + h / 2 - n.fs * .6, { fs: n.fs, wt: 700, sp: -.03 }); T(c, v.l, Math.min(1016, bw) - 30, y + h / 2 - v.fs * .6, { fs: v.fs, wt: 800, sp: -.05, al: 'right' }); }); foot(c, p, w); x.mk = [1014, 42, 84, 'right'];
  },
  'sa-types'(c, p, g, cat, w, x) {
    c.fillStyle = K; c.fillRect(0, 0, W, H); logo(c, 1); const t = H1(c, p.t, 82, 700, 3, 1.06); if (t.cut) w.push(LONG); t.draw(63, 156);
    c.save(); c.translate(0, -84); c.strokeStyle = '#fff'; c.lineWidth = 6; c.lineJoin = 'miter'; const s = (a, b, ww, hh) => c.strokeRect(a, b, ww, hh), win = (a, b, nx, ny, dx, dy, ww = 24, hh = 27) => { c.fillStyle = '#fff'; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) c.fillRect(a + i * dx, b + j * dy, ww, hh); }, path = (...q) => { c.beginPath(); q.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.stroke(); };
    s(50, 780, 330, 276); path([50, 780], [96, 738], [336, 738], [380, 780]); s(94, 696, 246, 42); path([50, 858], [380, 858]); path([50, 940], [380, 940]); win(76, 806, 6, 1, 51, 0); win(76, 886, 6, 1, 51, 0); s(148, 976, 132, 80); path([214, 976], [214, 1056]); // regional mall
    s(442, 918, 246, 138); path([442, 918], [462, 864], [668, 864], [688, 918]); s(500, 976, 60, 80); s(584, 976, 72, 50); c.beginPath(); c.ellipse(722, 970, 28, 34, 0, 0, 7); c.stroke(); path([722, 1004], [722, 1056]); // community mall
    s(822, 488, 170, 430); path([822, 566], [992, 566]); path([907, 488], [907, 440]); win(848, 594, 4, 6, 36, 52); box(c, R0, 780, 918, 256, 138); win(806, 954, 5, 1, 46, 0, 22, 38); rule(c, '#fff', 1057, 0, W, 4); c.restore(); // mixed use: tower on a red podium
    const R = cells(p.rows); if (R.length > 3) w.push('แบบนี้เทียบได้ 3 อย่าง'); R.slice(0, 3).forEach((r, i) => { const X = [52, 440, 780][i], v = one(c, r[0], 280, 74, 36, 800, -.05); T(c, v.l, X, 992, { fs: v.fs, wt: 800, sp: -.05, col: i === 2 ? '#ff7f76' : '#fff' }); T(c, one(c, r[1], i === 1 ? 320 : 290, 28, 20, 600).l, X, 1090, { fs: 28, wt: 600 }); }); foot(c, p, w, '#d4d4d3'); x.mk = [1014, 42, 84, 'right'];
  },
  'sa-shift'(c, p, g, cat, w, x) {
    c.fillStyle = '#eff1f2'; c.fillRect(0, 0, W, H); logo(c); const a = one(c, p.was, 900, 124, 60, 800, S), b = one(c, p.now, 950, 186, 80, 800, -.06); T(c, a.l, 62, 186, { fs: a.fs, wt: 800, sp: S, col: '#9c9a95' }); c.strokeStyle = R0; c.lineWidth = 17; c.lineCap = 'round'; c.beginPath(); c.moveTo(46, 186 + a.fs * .73); c.lineTo(66 + width(c, a.l, a.fs, 800, S) + 40, 186 + a.fs * .6); c.stroke(); T(c, b.l, 57, 318, { fs: b.fs, wt: 800, sp: -.06, col: R0 });
    const Y = lines(p.rows).slice(0, 5); if (Y.length) { const v = Y.map(num), lo = Math.min(...v), hi = Math.max(...v), at = i => Y.length < 2 ? 540 : 78 + 900 * (hi > lo ? (v[i] - lo) / (hi - lo) : i / (Y.length - 1)); rule(c, K, 610, 78, 978, 6); Y.forEach((s, i) => { const last = i === Y.length - 1, X = at(i); c.fillStyle = last ? R0 : K; c.beginPath(); c.arc(X, 610, last ? 24 : 14, 0, 7); c.fill(); T(c, s, last ? 1014 : Math.max(62, X - 16), 648, { fs: 34, wt: last ? 800 : 700, al: last ? 'right' : 'left', col: last ? R0 : K }); }); }
    const t = H1(c, p.t, 80, 950, 3, 1.06); if (t.cut || a.cut || b.cut) w.push(LONG); t.draw(63, 1140 - t.h, { col: K }); foot(c, p, w); x.mk = [1014, 42, 84, 'right'];
  },
  'sa-sign'(c, p, g, cat, w, x) {
    c.fillStyle = R0; c.fillRect(0, 0, W, H); logo(c, 2); const t = H1(c, p.t, 106, 950, 3, 1.02); if (t.cut) w.push(LONG); t.draw(63, 150); c.save(); c.beginPath(); c.rect(0, 0, W, 1164); c.clip(); c.translate(520, 900); c.rotate(-4.2 * Math.PI / 180); c.shadowColor = 'rgba(0,0,0,.25)'; c.shadowBlur = 30; c.shadowOffsetY = 12; box(c, '#fff', -410, -350, 820, 900); c.shadowColor = 'transparent';
    const d = one(c, p.doc, 690, 48, 28, 700, -.03); T(c, d.l, -335, -290, { fs: d.fs, wt: 700, sp: -.03, col: K }); rule(c, K, -212, -335, 330, 5); [[-160, 640], [-118, 600], [-76, 660]].forEach(([y, ww]) => box(c, '#cfcdc6', -335, y, ww, 11)); const Q = lines(p.q).slice(0, 2); Q.forEach((l, i) => { const f = one(c, l, 540, 38, 24, 600, -.02); if (i === Q.length - 1) box(c, '#f8d3d4', -345, -30 + i * 58, width(c, f.l, f.fs, 600, -.02) + 50, 56); T(c, f.l, -335, -24 + i * 58, { fs: f.fs, wt: 600, sp: -.02, col: K }); }); box(c, '#cfcdc6', -335, 108, 520, 11);
    c.strokeStyle = R0; c.lineWidth = 8; c.beginPath(); c.moveTo(-330, 168); c.lineTo(-306, 192); c.moveTo(-306, 168); c.lineTo(-330, 192); c.stroke(); rule(c, K, 214, -335, 40, 5); c.translate(110, 172); c.rotate(-.62); box(c, K, 46, -30, 330, 60, 10); box(c, R0, 220, -44, 110, 14, 4); c.fillStyle = '#fff'; c.fillRect(38, -30, 14, 60); c.fillStyle = '#e8c98e'; c.beginPath(); c.moveTo(38, -28); c.lineTo(38, 28); c.lineTo(-18, 0); c.closePath(); c.fill(); c.fillStyle = K; c.beginPath(); c.moveTo(-4, -7); c.lineTo(-4, 7); c.lineTo(-18, 0); c.closePath(); c.fill(); c.restore();
    box(c, K, 0, 1164, W, 186); foot(c, p, w, '#fff', 1210); x.mk = [1014, 42, 84, 'right'];
  },
};
export const more = (c, p) => { const dark = ['sa-place', 'sa-types', 'sa-sign'].includes(p.k); c.strokeStyle = dark ? '#fff' : R0; c.lineWidth = 6; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(962, 1312); c.lineTo(1010, 1312); c.moveTo(994, 1296); c.lineTo(1011, 1312); c.lineTo(994, 1328); c.stroke(); };
export const setup = () => face('inter');

/** The brand's name on a photo that goes out as it is. */
export const stamp = c => logo(c, 1);
