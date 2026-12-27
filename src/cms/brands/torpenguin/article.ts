// The details of a Torpenguin article.
import { postSchema } from '../../../lib/post-schema.mjs';
import { categories } from '../../../data/categories';
import { h } from '../../ui';
import type { Article } from '../types';
import { rulesBox } from './rules';

const LABEL: Record<string, string> = { title: 'หัวข้อ', category: 'หมวด', excerpt: 'เกริ่น', publishedAt: 'วันที่', youtubeUrl: 'ลิงก์ YouTube', youtubeDate: 'วันที่ลงคลิป', sources: 'แหล่งที่มา', faq: 'คำถามที่พบบ่อย', image: 'รูปปก' };

export const article: Article = {
  keys: { date: 'publishedAt', updated: 'updatedAt', lead: 'excerpt' },
  slugFrom: 'category', linkExample: '/cost-profit/…',
  notProse: ['youtubeUrl', 'youtubeTitle', 'sponsorName', 'disclosure'],
  blank: () => ({ data: { author: 'torpenguin' } }),
  wrong(data) { const r = postSchema.safeParse(data); if (r.success) return; const k = String(r.error.issues[0].path[0]); return LABEL[k] ?? k; },
  // Loaded when first used: it brings the site's own text clean-up with it.
  preview: async (d, next) => (await import('./preview').catch(() => { throw new Error('เปิดตัวอย่างไม่ได้ บันทึกงานก่อน แล้วรีเฟรชหน้านี้'); })).preview(d, next),
  form(f) {
    const { data, site, side, title, set, text, lines, check, choose, pairs, group } = f;
    const rules = rulesBox({ editor: f.editor, code: f.code, fields: () => [title, ...side.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-prose]')] }, f.checks);
    const moveNote = h('small');
    const noteMove = () => { moveNote.textContent = site && !site.draft && data.category !== site.category ? 'ย้ายหมวดแล้วที่อยู่จะเปลี่ยน ลิงก์เดิมจะพามาที่ใหม่เอง' : ''; };
    noteMove();
    return {
      needs: [
        { label: 'หมวด', done: () => !!data.category, at: () => side.querySelector('[data-key=category]') },
        { label: 'เกริ่น', done: () => !!data.excerpt, at: () => side.querySelector('[data-key=excerpt]') },
        { label: 'รูปปก', done: () => !!data.image, at: () => side.querySelector('.cover button'), advised: 'ควรมี' },
        // Hundreds of older articles break the style: there it is advice, so a typo can still be fixed quickly.
        { label: 'กฎการเขียน', done: () => !rules.count(), at: () => rules.first(), advised: f.wasLive ? 'ควรแก้' : undefined, say: () => `แก้ตามกฎการเขียนอีก ${rules.count()} จุด` },
      ],
      top: rules.el,
      parts: [
        choose('category', 'หมวด', [['', 'เลือกหมวด'], ...categories.map((c) => [c.slug, `${c.label} (${c.menuLabel})`] as [string, string])], noteMove), moveNote,
        text('excerpt', 'เกริ่น', { rows: 4, count: [60, 155], help: 'แสดงใต้หัวข้อ บนการ์ด และใน Google' }),
        f.pull(),
        f.cover('แนวนอน 16:9 กว้างอย่างน้อย 1200 พิกเซล'),
        group('ตั้งค่าเพิ่มเติม (ไม่บังคับ)', false,
          h('label.field', {}, h('span', {}, 'แท็ก'), h('input', { value: (data.tags ?? []).join(', '), placeholder: 'ต้นทุน, ร้านกาแฟ', oninput: (e: Event) => set('tags', [...new Set((e.target as HTMLInputElement).value.split(',').map((s) => s.trim()).filter(Boolean))]) }), h('small', {}, 'คั่นด้วยจุลภาค')),
          f.date(),
          f.address('ระบบตั้งให้เอง ถ้าอยากตั้งเอง ใช้คำอังกฤษสั้นๆ เช่น coffee-cost-per-cup'),
          f.freshen('เปลี่ยนวันที่ "อัปเดต" เป็นวันนี้'),
          group('สรุปและมุมมอง', false,
            text('whyItMatters', 'ทำไมเจ้าของร้านต้องรู้', { rows: 3, help: 'ขึ้นต้นบทความ 1–2 ประโยค' }), lines('keyPoints', 'สรุปสั้นๆ', 'ข้อละบรรทัด'),
            text('torTake', 'มุมของต่อเพนกวิน', { rows: 3, help: 'ใส่เฉพาะความเห็นของต่อเองเท่านั้น' }), text('otherSide', 'มุมที่เห็นต่าง', { rows: 3 }), lines('actions', 'ร้านควรทำอะไรต่อ', 'ข้อละบรรทัด')),
          group('คำถามที่พบบ่อย', false, pairs('faq', ['q', 'คำถาม'], ['a', 'คำตอบ'], '+ เพิ่มคำถาม')),
          group('แหล่งที่มา', false, pairs('sources', ['label', 'ชื่อแหล่งที่มา'], ['url', 'ลิงก์'], '+ เพิ่มแหล่งที่มา')),
          group('คลิป YouTube ท้ายบทความ', false, text('youtubeUrl', 'ลิงก์คลิป', { type: 'url' }), text('youtubeTitle', 'ชื่อคลิป'), h('label.field', {}, h('span', {}, 'วันที่ลงคลิป'), h('input', { type: 'date', value: (data.youtubeDate ?? '').slice(0, 10), oninput: (e: Event) => set('youtubeDate', (e.target as HTMLInputElement).value) }))),
          group('ผู้สนับสนุน', false, check('isSponsored', 'เป็นเนื้อหาสนับสนุน', 'จะมีป้ายกำกับด้านบนบทความ'), text('sponsorName', 'ชื่อผู้สนับสนุน'), text('disclosure', 'แจ้งผลประโยชน์ทับซ้อน', { rows: 3 })),
          group('Google และการแสดงผล', false, text('metaTitle', 'หัวข้อใน Google', { help: 'เว้นว่างไว้ = ใช้หัวข้อบทความ' }), text('metaDescription', 'คำอธิบายใน Google', { rows: 3, help: 'เว้นว่างไว้ = ใช้เกริ่น' }),
            check('featured', 'เรื่องเด่นหน้าแรก', 'ถ้าเปิดหลายบทความ ใช้เรื่องที่ใหม่ที่สุด'),
            choose('format', 'รูปแบบ', [['', 'บทความทั่วไป'], ['interview', 'บทสัมภาษณ์'], ['trend', 'เทรนด์']]), choose('author', 'ผู้เขียน', [['torpenguin', 'ทีม Torpenguin'], ['desk', 'กองบรรณาธิการ']])),
          (data.guide || data.resource) && h('p.note', {}, 'บทความนี้มีตารางเลือกซัพพลายเออร์หรือกล่องแจกไฟล์ ซึ่งแก้จากหน้านี้ไม่ได้ ข้อมูลเดิมยังอยู่ครบเมื่อบันทึก')),
      ],
      missing: () => [rules.count() > 0 && `ยังผิดกฎการเขียน ${rules.count()} จุด`, !data.image && 'ยังไม่มีรูปปก'],
      changed: rules.soon, look: rules.look, stop: rules.stop,
    };
  },
};
