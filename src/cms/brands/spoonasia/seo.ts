// "ให้คนค้นเจอ": checks an article against what Google, Bing, Naver and AI answers need. Advice only; it never blocks publishing.
import { LANGS, SECTIONS } from './post-schema.mjs';
import { toHtml } from '../../body';

type Lang = keyof typeof LANGS;
/** Good lengths. Japanese and Korean letters are about twice as wide in search results, so fewer fit. */
export const LENGTH: Record<Lang, { title: [number, number]; dek: [number, number]; opening: number }> = {
  en: { title: [30, 60], dek: [70, 155], opening: 420 },
  ja: { title: [15, 32], dek: [40, 80], opening: 180 },
  ko: { title: [15, 35], dek: [40, 85], opening: 220 },
};
export interface Check { label: string; ok: boolean; how: string; key?: string }

export function seoChecks(data: Record<string, any>, body: string, slug: string): Check[] {
  const lang: Lang = data.lang ?? 'en';
  const size = LENGTH[lang];
  const doc = new DOMParser().parseFromString(toHtml(body), 'text/html');
  const text = doc.body.textContent ?? '';
  const len = (s?: string) => [...(s ?? '')].length;
  const within = (s: string | undefined, [a, b]: [number, number]) => len(s) >= a && len(s) <= b;
  const first = doc.body.querySelector('p')?.textContent?.trim() ?? '';
  const inside = [...doc.querySelectorAll('a[href]')].filter((a) => /^(\/(?!\/)|https?:\/\/(www\.)?spoonasia\.)/.test(a.getAttribute('href')!)).length;
  const pictures = [...doc.querySelectorAll('img')];
  const local = lang === 'ja' ? /[\u3040-\u30ff\u4e00-\u9fff]/g : /[\uac00-\ud7af]/g;
  return [
    { label: 'คำถามหลัก', ok: !!data.question, key: 'question', how: 'เขียนคำถามที่ผู้อ่านจะพิมพ์หรือถาม AI 1 ข้อ บทความต้องตอบข้อนี้' },
    { label: 'ประเทศผู้อ่าน', ok: !!data.markets?.length, key: 'markets', how: 'เลือกประเทศที่เรื่องนี้มีประโยชน์จริง' },
    ...(lang !== 'en' ? [{ label: `เนื้อหาเป็นภาษา${LANGS[lang].th}`, ok: (text.match(local)?.length ?? 0) > text.replace(/\s/g, '').length * 0.3, how: 'หน้านี้ตั้งเป็นภาษาอื่นไว้ แต่เนื้อหายังไม่ใช่ภาษานั้น' }] : []),
    { label: 'ชื่อในผลค้นหา', ok: within(data.seoTitle || data.title, size.title), key: 'seoTitle', how: `ควรยาว ${size.title[0]}–${size.title[1]} ตัวอักษร ถ้าหัวข้อยาวกว่านี้ให้เขียนชื่อสั้นในช่องนี้` },
    { label: 'คำอธิบายในผลค้นหา', ok: within(data.dek, size.dek), key: 'dek', how: `ช่องเกริ่นควรยาว ${size.dek[0]}–${size.dek[1]} ตัวอักษร` },
    { label: 'ตอบตั้งแต่ย่อหน้าแรก', ok: len(first) > 40 && len(first) <= size.opening, how: `ย่อหน้าแรกควรเป็นคำตอบสั้นๆ ไม่เกิน ${size.opening} ตัวอักษร` },
    { label: 'สรุปคำตอบ', ok: (data.points?.length ?? 0) >= 2 && data.points.length <= 5, key: 'points', how: 'ใส่ 2–5 ข้อ ขึ้นใต้รูปปกให้คนอ่านรู้คำตอบทันที' },
    { label: 'คำถามที่พบบ่อย', ok: (data.faq?.length ?? 0) >= 2, how: 'ใส่ 2–4 คำถามที่ผู้อ่านจะถามต่อ ตอบด้วยข้อมูลที่มีในบทความเท่านั้น' },
    { label: 'หัวข้อย่อยในเนื้อหา', ok: doc.querySelectorAll('h2').length >= 2, how: 'แบ่งเนื้อหาด้วย H2 อย่างน้อย 2 หัวข้อ' },
    { label: 'แหล่งที่มา 2 แห่ง', ok: (data.sources?.length ?? 0) >= 2, how: 'ใส่แหล่งที่มาที่เปิดดูได้อย่างน้อย 2 แห่ง' },
    { label: 'ลิงก์ไปหน้าอื่นในเว็บ', ok: inside >= 2, how: 'ลิงก์ไปหน้า Locations, Operators หรือบทความอื่นอย่างน้อย 2 จุด' },
    { label: 'รูปมีคำบอก', ok: pictures.every((i) => i.getAttribute('alt')?.trim()) && (!data.image || !!data.imageAlt), how: 'บอกว่าทุกรูปคืออะไร รวมรูปปก (อยู่ในตั้งค่าเพิ่มเติม)' },
    { label: 'ที่อยู่หน้าเว็บอ่านรู้เรื่อง', ok: !!slug && !/-\d{10}(-\d+)?$/.test(slug), key: 'slug', how: 'ใช้คำอังกฤษสั้นๆ เช่น thailand-minimum-wage-restaurant (อยู่ในตั้งค่าเพิ่มเติม)' },
  ];
}
/** Roughly how the page looks in Google. */
export function snippet(data: Record<string, any>, slug: string) {
  const lang: Lang = data.lang ?? 'en', size = LENGTH[lang];
  const cut = (s: string, n: number) => { const c = [...s]; return c.length > n ? `${c.slice(0, n).join('').trimEnd()}…` : s; };
  const path = lang === 'en' ? (SECTIONS as any)[data.section].path : LANGS[lang].path;
  return { title: cut(data.seoTitle || data.title || 'ยังไม่มีหัวข้อ', size.title[1]), url: `spoonasia${path.replace(/\//g, ' › ')} › ${slug || '…'}`, dek: cut(data.dek || 'ยังไม่มีเกริ่น', size.dek[1]) };
}
