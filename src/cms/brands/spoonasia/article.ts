// The details of a SpoonAsia article.
import { h } from '../../ui';
import type { Article } from '../types';
import { LANGS, MARKETS, SECTIONS, schemaOf, toFile } from './post-schema.mjs';
import { PLAN } from './search-plan';
import { LENGTH, seoChecks, snippet } from './seo';

const LABEL: Record<string, string> = { title: 'หัวข้อ', headline: 'หัวข้อ', category: 'หัวข้อย่อย', tag: 'หัวข้อย่อย', dek: 'เกริ่น', date: 'วันที่', sources: 'แหล่งที่มา', image: 'รูปปก', imageCreditUrl: 'ลิงก์เครดิตรูป', faq: 'คำถามที่พบบ่อย', points: 'สรุปคำตอบ', markets: 'ประเทศผู้อ่าน', lang: 'ภาษา' };

export const article: Article = {
  keys: { date: 'date', updated: 'updated', lead: 'dek' },
  slugFrom: 'section', linkExample: '/locations/',
  notProse: [],
  blank(id) {
    const data = { section: 'news', author: 'SpoonAsia Desk' }, wish = PLAN.find((t) => t.id === id);
    if (!wish) return { data };
    return { slug: wish.slug, data: { ...data, section: wish.section, topic: wish.topic, markets: [...wish.markets], question: wish.question, plan: wish.id, ...(wish.lang !== 'en' ? { lang: wish.lang } : {}) } };
  },
  wrong(data) { const r = schemaOf(data.section).safeParse(toFile(data as any)); if (r.success) return; const k = String(r.error.issues[0].path[0]); return LABEL[k] ?? k; },
  preview: async (d, next) => (await import('./preview')).preview(d, next),
  form(f) {
    const { data, wasLive, side, set, touch, show, text, lines, check, choose, pairs, group } = f;

    /** Section and topic: the topics offered depend on the section, and the section is fixed once the article is live. */
    const placing = h('div');
    const drawPlacing = () => placing.replaceChildren(
      h('label.field', {}, h('span', {}, 'หมวด'), h('select', { 'data-key': 'section', disabled: wasLive, onchange: (e: Event) => { data.section = (e.target as HTMLSelectElement).value; delete data.topic; touch(); drawPlacing(); } }, Object.entries(SECTIONS).map(([k, s]) => h('option', { value: k, selected: data.section === k }, s.label))), wasLive && h('small', {}, 'ขึ้นเว็บแล้ว ย้ายหมวดไม่ได้')),
      choose('topic', 'หัวข้อย่อย', [['', 'เลือกหัวข้อย่อย'], ...(SECTIONS as any)[data.section].topics.map((t: { value: string; label: string }) => [t.value, t.label] as [string, string])]));

    /** Language and readers. The language decides the address, so it is fixed once the article is live. */
    const lang = () => (data.lang ?? 'en') as keyof typeof LANGS;
    const reach = h('div');
    const drawReach = () => reach.replaceChildren(
      h('label.field', {}, h('span', {}, 'ภาษาของบทความ'), h('select', { 'data-key': 'lang', disabled: wasLive, onchange: (e: Event) => { const v = (e.target as HTMLSelectElement).value; set('lang', v === 'en' ? '' : v); if (v === 'en') set('pair', ''); drawReach(); } }, Object.entries(LANGS).map(([k, l]) => h('option', { value: k, selected: lang() === k }, `${l.th} (${l.label})`))),
        h('small', {}, wasLive ? 'ขึ้นเว็บแล้ว เปลี่ยนภาษาไม่ได้' : lang() === 'en' ? 'ใช้กับผู้อ่านสิงคโปร์ มาเลเซีย และประเทศอื่น' : `ขึ้นที่ ${LANGS[lang()].path}/ เขียนใหม่เพื่อคนอ่านประเทศนั้น ไม่ใช่แปลทั้งบทความ และให้เจ้าของภาษาอ่านก่อนเผยแพร่`)),
      h('div.field', { 'data-key': 'markets', tabIndex: -1 }, h('span', {}, 'ประเทศผู้อ่าน'), h('div.picks', {}, Object.entries(MARKETS).map(([k, m]) => h('label.pick', {}, h('input', { type: 'checkbox', checked: !!data.markets?.includes(k), onchange: (e: Event) => { const now = new Set<string>(data.markets ?? []); if ((e.target as HTMLInputElement).checked) now.add(k); else now.delete(k); set('markets', Object.keys(MARKETS).filter((x) => now.has(x))); } }), m.th)))));

    // ---- being found ----
    const seoBox = h('div.seo');
    let seoTimer = 0;
    const seoDraw = () => {
      if (!f.live()) return;
      const list = seoChecks(data, f.body(), f.slug()), left = list.filter((c) => !c.ok), look = snippet(data, f.slug());
      seoBox.replaceChildren(
        h('div.snip', { lang: lang() }, h('small', {}, look.url), h('b', {}, look.title), h('p', {}, look.dek)),
        h('p.seo-score', {}, h('b', {}, `ผ่าน ${list.length - left.length} จาก ${list.length} ข้อ`), left.length ? '' : ' พร้อมให้คนค้นเจอ'),
        left.length ? h('ul.seo-left', {}, left.map((c) => h('li', {}, c.key ? h('button.link', { type: 'button', onclick: () => { const t = side.querySelector<HTMLElement>(`[data-key=${c.key}]`); t?.closest('details')?.setAttribute('open', ''); show(t); } }, c.label) : h('b', {}, c.label), h('span', {}, c.how)))) : '');
    };
    const seoSoon = () => { clearTimeout(seoTimer); seoTimer = window.setTimeout(seoDraw, 400); };
    drawPlacing(); drawReach(); seoDraw();

    return {
      needs: [
        { label: 'หัวข้อย่อย', done: () => !!data.topic, at: () => side.querySelector('[data-key=topic]') },
        { label: 'เกริ่น', done: () => !!data.dek, at: () => side.querySelector('[data-key=dek]') },
        { label: 'แหล่งที่มา', done: () => !!data.sources?.length, at: () => side.querySelector('.sources button'), advised: 'ควรมี' },
        { label: 'รูปปก', done: () => !!data.image, at: () => side.querySelector('.cover button'), advised: 'ควรมี' },
      ],
      parts: [
          placing,
          reach,
          text('dek', 'เกริ่น', { rows: 4, count: () => LENGTH[lang()].dek, help: 'ภาษาเดียวกับบทความ แสดงใต้หัวข้อ บนการ์ด และในผลค้นหา' }),
          f.pull(),
          f.cover('แนวนอน 16:9 กว้างอย่างน้อย 1200 พิกเซล ใช้รูปที่ได้รับอนุญาตเท่านั้น'),
          text('imageCredit', 'เครดิตรูป', { placeholder: 'ชื่อเจ้าของรูป · CC BY 4.0' }),
        group('ให้คนค้นเจอ (Google, Naver, AI)', true,
          text('question', 'คำถามหลักที่บทความนี้ตอบ', { rows: 2, help: 'ใช้ในทีมเท่านั้น ไม่แสดงบนเว็บ' }),
          text('seoTitle', 'ชื่อในผลค้นหา (ไม่บังคับ)', { count: () => LENGTH[lang()].title, help: 'เว้นว่างไว้ = ใช้หัวข้อบทความ' }),
          lines('points', 'สรุปคำตอบ', 'บรรทัดละ 1 ข้อ รวม 2–5 ข้อ แสดงใต้รูปปก'),
          seoBox),
        group('คำถามที่พบบ่อย', !!data.faq?.length, h('p.note', {}, '2–4 คำถามที่ผู้อ่านจะถามต่อ ตอบสั้นๆ ด้วยข้อมูลที่มีในบทความเท่านั้น แสดงท้ายบทความ'), pairs('faq', ['q', 'คำถาม'], ['a', 'คำตอบ'], '+ เพิ่มคำถาม')),
        group('แหล่งที่มา', true, h('div.sources', {}, pairs('sources', ['label', 'ชื่อแหล่งที่มา'], ['url', 'https://'], '+ เพิ่มแหล่งที่มา'))),
        group('ตั้งค่าเพิ่มเติม (ไม่บังคับ)', false,
          text('imageAlt', 'รูปปกคืออะไร', { help: 'เช่น Atrium of ICONSIAM, Bangkok' }),
          text('imageCreditUrl', 'ลิงก์เครดิตรูป', { type: 'url' }),
          data.lang && text('pair', 'บทความอังกฤษที่เป็นเรื่องเดียวกัน', { help: 'ใส่ที่อยู่หน้าเว็บของฉบับอังกฤษ เฉพาะเมื่อเนื้อหาตรงกันจริง' }),
          text('author', 'ผู้เขียน', { help: 'ใช้ชื่อคนเมื่อคนนั้นเขียนหรืออนุมัติเอง' }),
          f.date(),
          f.address('ระบบตั้งให้จากหัวข้อ ถ้าอยากตั้งเอง ใช้คำอังกฤษสั้นๆ เช่น bangkok-mall-rent-2027'),
          f.freshen('แสดงว่า "Updated" วันนี้'),
          data.sample && check('sample', 'เนื้อหาทดสอบ', 'ไม่ให้ Google เก็บ และขึ้นคำว่า Sample บนหน้าแรก')),
      ],
      missing: () => [data.sample && 'บทความนี้เป็นเนื้อหาทดสอบ ติ๊กออกก่อนใน "ตั้งค่าเพิ่มเติม" ถ้าเขียนใหม่แล้ว', !data.image && 'ยังไม่มีรูปปก', data.image && !data.imageCredit && 'รูปปกยังไม่มีเครดิต', !data.sources?.length && 'ยังไม่ได้ใส่แหล่งที่มา', data.lang && `บทความภาษา${LANGS[lang()].th} ให้เจ้าของภาษาอ่านก่อนเผยแพร่`],
      changed: seoSoon, look: () => {}, stop: () => clearTimeout(seoTimer),
    };
  },
};
