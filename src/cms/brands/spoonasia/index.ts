import { h } from '../../ui';
import type { Brand } from '../types';
import { LANGS, SECTIONS, topicLabel } from './post-schema.mjs';

/** Change to https://spoonasia.com once the domain points at the site, together with the secret SPOON_SITE in Supabase. */
const ORIGIN = 'https://spoonasia-astro-production.up.railway.app';
const abs = (s: string) => (/^\/(?!\/)/.test(s) ? ORIGIN + s : s);
const when = (d: string | null) => (d ? new Date(d).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }) : '');
const KIND: Record<string, string> = { shortlist: 'ขอ Location shortlist', briefing: 'ติดต่องาน' };

export const spoonasia: Brand = {
  id: 'spoonasia', name: 'SpoonAsia', place: 'เว็บ SpoonAsia', origin: ORIGIN, own: /^https?:\/\/((www\.)?spoonasia\.com|spoonasia-astro-production\.up\.railway\.app)/, media: 'spoon-cms-media', backup: 'sa-admin-backup', social: false,
  logo: () => h('span.lg.sa', {}, h('b', {}, 'Spoon'), 'Asia', h('i')),
  pic: abs, page: abs,
  cats: Object.entries(SECTIONS).map(([k, s]) => [k, s.label]),
  item: ({ post: s, data: d }) => {
    const x: Record<string, any> = d ?? s!;
    return { title: x.title, cat: x.section, date: x.date ?? '', image: x.image, about: [x.lang && x.lang !== 'en' && `ภาษา${(LANGS as any)[x.lang]?.th}`, (SECTIONS as any)[x.section]?.label, topicLabel(x.section, x.topic)].filter(Boolean).join(' / ') };
  },
  extra: [{ path: '/plan', label: 'แผนเนื้อหา', open: async (ctx) => { await ctx.reload(); return (await import('./plan')).planView(ctx); } }],
  article: async () => (await import('./article')).article,
  people: [
    { key: 'enquiries', title: 'ติดต่อเข้ามา', file: 'spoonasia-enquiries', empty: 'ยังไม่มีคนติดต่อเข้ามา', cols: [['created_at', 'เมื่อ', when], ['kind', 'เรื่อง', (v) => KIND[v ?? ''] ?? v ?? ''], ['name', 'ชื่อ'], ['email', 'อีเมล'], ['company', 'บริษัท'], ['country', 'ประเทศ'], ['role', 'เป็น'], ['location', 'ทำเลที่สนใจ'], ['message', 'ข้อความ'], ['page', 'หน้า']] },
    { key: 'subscribers', title: 'สมัครรับข่าว', file: 'spoonasia-subscribers', empty: 'ยังไม่มีคนสมัครรับข่าว', cols: [['created_at', 'เมื่อ', when], ['email', 'อีเมล'], ['country', 'ประเทศ'], ['page', 'มาจากหน้า']] },
  ],
  help: {
    details: 'เลือก News หรือ Analysis แล้วเลือกหัวข้อย่อย เขียนเกริ่น ใส่รูปปก และแหล่งที่มาทางขวามือ ระบบจะบอกว่ายังขาดอะไร',
    more: [['ก่อนกดเผยแพร่ข่าว', [
      'เขียนเป็นภาษาอังกฤษ ประโยคสั้น เอาข้อสรุปขึ้นก่อน',
      'ตัวเลขทุกตัวต้องมีแหล่งที่มา ถ้าหาไม่ได้ให้ตัดออก',
      'ห้ามคัดลอกหรือแปลทั้งข่าว ใช้ข้อเท็จจริงจากหลายแหล่งแล้วเขียนใหม่',
      'ปิดท้ายด้วยความหมายต่อแบรนด์ต่างชาติ และลิงก์ไปหน้า Locations หรือ Shortlist',
      'ใช้รูปที่ได้รับอนุญาต และใส่เครดิตทุกครั้ง',
    ]], ['ให้คนต่างประเทศค้นเจอ', [
      'เริ่มจาก "แผนเนื้อหา" เลือกประเทศ แล้วกด "เขียนเรื่องนี้" ระบบเติมคำถาม หมวด และประเทศให้',
      'ตอบคำถามหลักในย่อหน้าแรก แล้วค่อยอธิบาย ใส่ข้อมูลที่เรารู้จากการทำงานจริง ซึ่งเว็บอื่นไม่มี',
      'ผู้อ่านสิงคโปร์และมาเลเซียใช้ภาษาอังกฤษ ผู้อ่านญี่ปุ่นและเกาหลีเลือกภาษาในช่อง "ภาษาของบทความ"',
      'บทความญี่ปุ่นและเกาหลีเขียนใหม่ให้ตรงกับคนอ่าน ไม่แปลทั้งบทความ และให้เจ้าของภาษาอ่านก่อนเผยแพร่',
      'ดู "ให้คนค้นเจอ" ทางขวามือ ระบบบอกว่ายังขาดอะไร ไม่ต้องผ่านครบทุกข้อก็เผยแพร่ได้',
      'ไม่ต้องเขียนหลายบทความเพื่อคำค้นที่คล้ายกัน Google ถือเป็นสแปม บทความเดียวที่ตอบครบดีกว่า',
    ]]],
  },
  publishHelp: { text: 'ให้เปิดรหัส torpenguin-admin-publish ใน GitHub แล้วเพิ่ม spoonasia-astro ในรายการ Repository access', links: [['เปิดรายการรหัสใน GitHub', 'https://github.com/settings/personal-access-tokens']] },
};
