import { categories } from '../../../data/categories';
import { h } from '../../ui';
import type { Brand } from '../types';

const when = (d: string | null) => (d ? new Date(d).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }) : '');
const STAGE: Record<string, string> = { own: 'มีร้านแล้ว', plan: 'กำลังจะเปิด' };
const label = Object.fromEntries(categories.map((c) => [c.slug, c.label]));

export const torpenguin: Brand = {
  id: 'torpenguin', name: 'Torpenguin', place: 'torpenguin.com', origin: '', own: /^https?:\/\/(www\.)?torpenguin\.com/, media: 'cms-media', backup: 'tp-admin-backup', social: true,
  logo: () => h('span.lg', {}, h('img', { src: '/penguin.png', alt: '', width: 32, height: 32 }), h('b', {}, 'torpenguin')),
  pic: (s) => s, page: (u) => u,
  cats: categories.map((c) => [c.slug, c.label]),
  item: ({ post: s, data: d }) => { const cat = d ? d.category : s!.category; return { title: (d ?? s)!.title, cat, about: label[cat] ?? '', date: (d ? d.publishedAt : s!.date) ?? '', image: (d ?? s)!.image }; },
  extra: [{ path: '/promo', label: 'โปสเตอร์', open: async (ctx) => { await ctx.reload(); return (await import('./promo')).promoView(ctx); } }],
  article: async () => (await import('./article')).article,
  people: [
    { key: 'subscribers', title: 'สมัครรับข่าว', file: 'torpenguin-subscribers', empty: 'ยังไม่มีคนสมัครรับข่าว', cols: [['created_at', 'เมื่อ', when], ['email', 'อีเมล'], ['source', 'มาจาก']] },
    { key: 'leads', title: 'ขอไฟล์ฟรี', file: 'torpenguin-file-requests', empty: 'ยังไม่มีคนขอไฟล์', cols: [['created_at', 'เมื่อ', when], ['name', 'ชื่อ'], ['email', 'อีเมล'], ['company', 'ร้าน'], ['role', 'สถานะ', (v) => STAGE[v ?? ''] ?? v ?? ''], ['location', 'จังหวัด'], ['message', 'ไฟล์'], ['page', 'หน้า']] },
  ],
  help: {
    details: 'เลือกหมวด เขียนเกริ่น และใส่รูปปกทางขวามือ ระบบจะบอกว่ายังขาดอะไร',
    more: [['กฎการเขียน', [
      'ไม่ใช้คำลงท้าย เช่น ครับ ค่ะ นะคะ จ้า ระบบหาให้ และกด "ตัดคำลงท้ายให้" ได้ในครั้งเดียว',
      'ไม่ขึ้นต้นหัวข้อ ย่อหน้า หรือข้อในรายการ ด้วยสรรพนามแทนตัวคนเขียน เช่น ผม ดิฉัน ฉัน เรา ข้อนี้ต้องเรียบเรียงประโยคใหม่เอง',
      'คำพูดของคนที่สัมภาษณ์ใช้ได้ ใส่เครื่องหมายคำพูดหรือปุ่ม "คำพูด" แล้วระบบจะไม่นับ',
      'บทความใหม่ต้องแก้ให้หมดก่อนจึงเผยแพร่ได้ บทความที่อยู่บนเว็บแล้วจะเตือนอย่างเดียว',
    ]]],
  },
  publishHelp: { text: 'ต้องใส่รหัส GitHub ชื่อ GH_DISPATCH_TOKEN ก่อน', links: [
    ['1. สร้างรหัสใน GitHub', 'https://github.com/settings/personal-access-tokens/new?name=torpenguin-admin-publish&target_name=Torpenguni&expires_in=365&actions=write'],
    ['2. วางรหัสใน Supabase', 'https://supabase.com/dashboard/project/pqxbieixljqfqjhycmxw/functions/secrets'],
  ] },
};
