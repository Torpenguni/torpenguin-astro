// House style for posts: nobody refers to themselves, no polite endings, none of the stock phrases AI falls back on.
// What someone else said, inside quotation marks, is left alone.
const SELF = new Set(['ผม', 'กระผม', 'เรา', 'พวกเรา', 'ทางเรา', 'ฉัน', 'ดิฉัน', 'ข้าพเจ้า']);
/** Hair, not a person: the word before or after decides. */
const HAIR_AFTER = /^(?:ร่วง|หงอก|ยาว|สั้น|เปีย|เผ้า|หล่น|ตก)/, HAIR_BEFORE = /(?:เส้น|ตัด|สระ|ทรง|ทำ|ร้าน|ช่าง|หมวกคลุม|รวบ|เก็บ|คลุม)\s?$/;
const STOCK = [
  [/ไม่ใช่(?:แค่|เพียง)[^\n]{1,60}?แต่(?:คือ|เป็น|ยัง|ยังเป็น)?/g, 'ไม่ใช่แค่ … แต่'],
  [/ไม่เพียง(?:แต่|แค่)?[^\n]{1,60}?แต่ยัง/g, 'ไม่เพียงแต่ … แต่ยัง'],
  ...['ในยุคที่', 'ในโลกที่', 'ปฏิเสธไม่ได้', 'แต่ความจริงคือ', 'สิ่งสำคัญคือ', 'สิ่งที่สำคัญที่สุดคือ', 'หัวใจสำคัญ', 'กุญแจสู่', 'กุญแจสำคัญ', 'พลิกโฉม', 'ปลดล็อก', 'ตอกย้ำ', 'สะท้อนให้เห็นถึง', 'ก้าวไปข้างหน้า', 'สุดปัง', 'ต้องรู้!', 'คุณคิดว่ายังไง', 'คุณคิดว่าอย่างไร', 'คอมเมนต์บอก', '—'].map((w) => [new RegExp(w, 'g'), w]),
  [/(?:^|\n)\s*(?:แต่)?อีก(?:มุม|ด้าน)/g, 'ขึ้นต้นด้วย อีกมุม หรือ อีกด้าน']
];
const plain = (s) => String(s || '').replace(/“[^”]*”|"[^"\n]*"|‘[^’]*’/g, ' ');
const seg = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
export function self(text) {
  const t = plain(text), out = new Set(); if (!seg) return out;
  for (const { segment: w, index: i } of seg.segment(t)) if (SELF.has(w) && !t.startsWith('เราเตอร์', i) && !(w === 'ผม' && (HAIR_AFTER.test(t.slice(i + 2)) || HAIR_BEFORE.test(t.slice(0, i))))) out.add(w);
  return out;
}
export const polite = (text) => new Set([...plain(text).matchAll(/ครับ|ค่ะ|นะคะ/g)].map((m) => m[0]));
export const stock = (text) => new Set(STOCK.filter(([re]) => (re.lastIndex = 0, re.test(plain(text)))).map(([, name]) => name));
/** Lines for the "check before sending" box. */
export function style(texts) {
  const all = (fn) => [...new Set(texts.filter(Boolean).flatMap((t) => [...fn(t)]))], q = (a) => a.map((w) => '"' + w + '"').join(', ');
  const s = all(self), p = all(polite), k = all(stock);
  return [s.length && 'มีคำเรียกตัวเอง ' + q(s) + ' ให้ตัดออก หรือเปลี่ยนเป็น เจ้าของร้าน คนทำร้าน', p.length && 'มีคำลงท้าย ' + q(p) + ' ในข้อความ', k.length && 'อ่านแล้วเหมือน AI เขียน แก้ตรง ' + q(k)].filter(Boolean);
}
/** Thai has no spaces between words, so count them the way the browser segments them. Hashtags are left out. */
export const words = (text) => seg ? [...seg.segment(String(text || '').replace(/#[^\s#]+/g, ' '))].filter((x) => x.isWordLike).length : 0;
export function length(name, text, lo, hi) {
  const n = words(text); if (!n || (n >= lo * .85 && n <= hi * 1.15)) return null;
  return 'แคปชัน ' + name + ' ยาว ' + n + ' คำ เป้าคือ ' + lo + '–' + hi + ' คำ';
}
