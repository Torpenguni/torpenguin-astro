// Reads the AI's answer into a post, and checks it against the story the staff gave.
import { lines } from './render.js';
import { style, length } from './style.js';
import { missing } from './brands.js';
import { isMade } from './cover.js';
const TX = ['t', 's', 'src', 'q', 'n', 'r', 'rows', 'hd', 'tot', 'b', 'st', 'p0', 'p1', 'p2'];
const each = (S, fn) => { [...S.pages, ...(S.fb ? [S.fb] : [])].forEach(q => TX.forEach(k => { if (q[k]) q[k] = fn(q[k]); })); S.heads = S.heads.map(fn); S.cap = fn(S.cap); S.fcap = fn(S.fcap); };
export const has = (S, x) => { let y = false; each(S, v => (y ||= v.includes(x), v)); return y; };
export const swapText = (S, x, z) => each(S, v => v.split(x).join(z));
export const readFix = (S, d) => (Array.isArray(d) ? d : []).map(v => ({ x: str(v?.x), y: str(v?.y), z: str(v?.z) })).filter(v => v.x && v.y && v.x !== v.z && has(S, v.x)).slice(0, 8);
const pack = S => ({ heads: S.heads, pages: S.pages.map(({ f, o, ...p }) => ({ ...p, rows: p.rows ? lines(p.rows) : undefined })), cap: S.cap, fb: S.fb && { ...S.fb, f: undefined, o: undefined }, fcap: S.fcap });
const str = v => v == null ? '' : typeof v === 'string' ? v.replace(/\\n/g, '\n').trim() : typeof v === 'number' ? String(v) : '';
const F = ['t', 's', 'src', 'q', 'n', 'r', 'hd', 'tot', 'b', 'st', 'num', 'tag', 'p0', 'p1', 'p2'];
export function page(d, k, S, KINDS, foc) {
  const p = { k }, N = S.photos.length; d = d && typeof d === 'object' ? d : {};
  F.forEach(x => { const v = str(d[x]); if (v) p[x] = v; });
  const r = Array.isArray(d.rows) ? d.rows.map(x => Array.isArray(x) ? x.join(' | ') : str(x)).join('\n') : str(d.rows); if (r) p.rows = r;
  if (p.src && !/ที่มา|จาก/.test(p.src)) p.src = 'ที่มา: ' + p.src;
  if (k === 'text') p.tor = d.tor === true;
  let ph = (Array.isArray(d.ph) ? d.ph : [d.ph]).map(Number).filter(i => Number.isInteger(i) && i >= 0 && i < N);
  if (k === 'fbphotos') { ph = [...new Set(ph)]; for (let i = 0; i < N; i++) if (!ph.includes(i)) ph.push(i); }
  else { for (let i = 0; ph.length < Math.min(KINDS[k].ph, N) && i < N; i++) if (!ph.includes(i)) ph.push(i); ph = ph.slice(0, KINDS[k].ph); }
  p.ph = ph; p.f = ph.map(i => { const v = foc?.[i]; return Array.isArray(v) && v.length > 1 && v.every(x => x >= 0 && x <= 1) ? [+v[0], +v[1], 1] : [.5, .4, 1]; });
  return p;
}
export function take(S, d, KINDS) {
  if (!d || typeof d !== 'object') throw { code: 'invalid_json' };
  const foc = d.focus, old = S.pages;
  if (Array.isArray(d.heads)) S.heads = d.heads.map(str).filter(Boolean).slice(0, 3);
  /** A page that keeps its layout keeps what staff moved, coloured or resized on it, and its photo's framing if the photo is the same. */
  const stay = (p, q) => { if (q && q.k === p.k) { for (const k of ['o', 'bg', 'z']) if (q[k]) p[k] = q[k]; if (q.ph?.join() === p.ph.join() && q.f) p.f = q.f; } return p; }, fb = S.fb;
  if (S.ch.ig) {
    let a = (Array.isArray(d.pages) ? d.pages : []).filter(x => x && typeof x === 'object'); if (!a.length) throw { code: 'invalid_json' };
    a = S.ig.album ? a.slice(0, 8) : a.slice(0, 1);
    S.pages = a.map((x, i) => page(x, i === 0 ? S.ig.k : KINDS[x.k] && !KINDS[x.k].fb ? x.k : 'point', S, KINDS, foc)).map((p, i) => stay(p, old[i])); S.cap = str(d.cap) || S.cap;
  } else S.pages = [];
  if (S.ch.fb) { S.fb = stay(page(d.fb, S.fbk, S, KINDS, foc), fb);
    if (S.fba && S.fbk !== 'fbphotos') { const N = S.photos.length, ok = i => Number.isInteger(i) && i >= 0 && i < N && !S.fb.ph.includes(i); let xs = [...new Set((Array.isArray(d.fb?.xs) ? d.fb.xs : []).map(Number).filter(ok))]; if (!xs.length) for (let i = 0; i < N; i++) if (ok(i)) xs.push(i); S.fb.xs = xs; }
    S.fcap = str(d.fcap) || S.fcap; } else S.fb = null;
  S.ask = (Array.isArray(d.ask) ? d.ask : []).map(str).filter(Boolean).slice(0, 3); S.pi = Math.min(S.pi || 0, Math.max(0, S.pages.length - 1));
}
// ตรวจด้วยโค้ด: ตัวเลขและคำพูดต้องมีในเรื่องที่พนักงานให้
const th = s => String(s || '').replace(/[๐-๙]/g, c => c.charCodeAt(0) - 3664);
const nums = s => [...th(s).matchAll(/\d[\d,]*(?:\.\d+)?/g)].map(m => [m[0].replace(/,/g, '').replace(/\.$/, ''), th(s).slice(m.index + m[0].length, m.index + m[0].length + 12)]);
const flat = s => String(s || '').replace(/[\s“”"'*‘’]/g, '');
export function check(S) {
  const have = new Set(nums(S.brief).map(x => x[0])), bad = new Set(), out = [], P = [...S.pages, ...(S.fb ? [S.fb] : [])];
  const tx = P.flatMap(p => ['t', 's', 'src', 'q', 'r', 'rows', 'tot', 'b', 'st', 'p0', 'p1', 'p2'].filter(k => !(k === 'rows' && p.tag)).map(k => p[k])).concat(S.ch.ig ? S.cap : '', S.ch.fb ? S.fcap : '');
  tx.forEach(s => nums(s).forEach(([n, after]) => { if (!have.has(n) && !(n.length < 2 && /^\s*(ข้อ|เรื่อง|อย่าง|คำถาม|บทเรียน|วิธี|ตัวเลข|เทรนด์|หน้า|มุม|ด้าน|สิ่ง)/.test(after))) bad.add(n); }));
  if (bad.size) out.push('เลข ' + [...bad].join(', ') + ' ไม่มีในเรื่องที่ให้ไว้ เช็กกับต้นทางก่อน');
  const near = new Set([...th(S.brief).matchAll(/(กว่า|ราว|ประมาณ|เกือบ)\s*(\d[\d,]*)/g)].map(m => m[2])), lost = new Set();
  tx.concat(S.heads).forEach(v => near.forEach(n => { for (const m of th(v).matchAll(new RegExp('(.{0,9})(?<![\\d,])' + n + '(?![\\d,])(.?)', 'g'))) if (!/(กว่า|ราว|ประมาณ|เกือบ)\s*$/.test(m[1]) && m[2] !== '+') lost.add(n); }));
  if (lost.size) out.push('เลข ' + [...lost].join(', ') + ' ในเรื่องมีคำว่า กว่า หรือ ราว นำหน้า แต่ในร่างหายไป');
  const b = flat(S.brief); P.forEach(p => { if (p.k === 'quote' && p.q && !b.includes(flat(p.q))) out.push('คำพูดของ ' + (p.n || 'คนในเรื่อง') + ' ไม่ตรงกับเรื่องที่ให้ไว้คำต่อคำ'); if (p.k === 'clip' && ['p0', 'p1', 'p2'].some(k => p[k] && !b.includes(flat(p[k])))) out.push('คำพูดในคลิป 3 ช่องไม่ตรงกับเรื่องที่ให้ไว้คำต่อคำ'); });
  // A quote or a clip line is someone's own words.
  const own = P.flatMap(p => ['t', 's', ...(p.k === 'quote' ? [] : ['q']), 'rows', 'tot', 'b', 'st', 'hd'].map(k => p[k]));
  out.push(...style([...own, ...S.heads, S.ch.ig ? S.cap : '', S.ch.fb ? S.fcap : '']));
  out.push(...photosOk(S)); const no = S.fbk === 'fbphotos' && !S.ch.ig ? [] : missing(S); if (no.length) out.push('ยังไม่มีโลโก้ ' + no.join(', ') + ' ใส่ไฟล์จากแบรนด์ หรือกด ไม่ใส่');
  out.push(...[S.ch.ig && length('Instagram', S.cap, 60, 120), S.ch.fb && length('Facebook', S.fcap, 150, 300)].filter(Boolean));
  return [...new Set(out)];
}
/** Stock photos are known by their file name. */
export const isStock = p => /\/p[xb]-\d+\.jpg$/.test(p?.id || '');
function photosOk(S) {
  const st = i => isStock(S.photos[i]) || isMade(S.photos[i]), P = [...S.pages, ...(S.fb ? [S.fb] : [])], out = [];
  if (P.some(p => p.k === 'quote' && p.ph?.some(st))) out.push('หน้าคำพูดใช้ภาพประกอบ คนอ่านจะเข้าใจว่าเป็นคนพูด เปลี่ยนเป็นรูปจริงหรือเปลี่ยนรูปแบบ');
  if (P.some(p => p.k === 'clip' && p.ph?.some(st))) out.push('คลิป 3 ช่องใช้ภาพประกอบ ควรเป็นภาพจากคลิปจริง');
  if (S.fb && S.fba && (S.fbk === 'fbphotos' ? S.fb.ph : S.fb.xs || []).some(st)) out.push('อัลบั้ม Facebook มีภาพประกอบปนกับภาพจริง เอาออก หรือบอกไว้ในแคปชัน');
  return out;
}
export const SAMPLE = {
  brief: `SEOUL FOOD in Bangkok 2026 จัดเมื่อ 2–4 ธ.ค. 2569 ที่ศูนย์ประชุมแห่งชาติสิริกิติ์
บริษัทอาหารจากเกาหลีกว่า 150 ราย สินค้า 23 หมวด
บริษัทผู้ซื้อ 400 ราย ทั้งไทยและต่างประเทศ นัดเจรจาล่วงหน้ากว่า 1,500 นัด
คิม จงฮยอน ผู้อำนวยการ KOTRA ประจำกรุงเทพฯ บอกว่า “เราเชื่อว่าการตัดสินใจทางธุรกิจที่ดีเริ่มจากการได้เห็นและชิมสินค้าจริง”
ที่มา: KOTRA`,
  cat: 'news', photos: ['s:s1.jpg', 's:s2.jpg', 's:s3.jpg', 's:s4.jpg']
};
/** The same, for someone trying "no photo yet". */
export const SAMPLE_NP = {
  brief: `ร้านก๋วยเตี๋ยวขายชามละ 60 บาท วันละ 100 ชาม
ค่าวัตถุดิบเพิ่มชามละ 3 บาท เจ้าของร้านไม่กล้าขึ้นราคาเพราะกลัวลูกค้าหาย
ถ้าไม่ขึ้นราคา กำไรหายวันละ 300 บาท เปิดเดือนละ 26 วัน หายไป 7,800 บาท
ถ้าขึ้นราคา 5 บาท ได้เพิ่มวันละ 500 บาท ก่อนหักลูกค้าที่หายไป
ตัวเลขทั้งหมดเป็นตัวเลขสมมติ`,
  cat: 'knowledge', photos: []
};
