// Articles for SpoonAsia, Restech and Cafcon: list, writing screen and approval. Each site keeps its own fields and categories.
// Torpenguin's articles have a screen of their own (article.ts), because its site works differently.
import { marked } from 'marked';
import { ApiError, call, siteRows, upload, type Member, type SiteRow } from './api';
import type { Site } from './sites';
import { ask, h, job, toast } from './ui';

type Options = [string, string][];
interface Field { k: string; n: string; t: 'text' | 'area' | 'lines' | 'links' | 'faq' | 'select' | 'date' | 'image'; d?: string; max?: number; o?: (d: Record<string, any>) => Options; again?: boolean; key?: 'label' | 'title' }
const NEWS: Options = ['Market outlook', 'Retail property', 'Brand entry', 'Operators', 'Suppliers', 'M&A', 'Events'].map((t) => [t, t]);
const ANALYSIS: Options = [['market-entry', 'Market Entry'], ['neighborhood-alpha', 'Neighborhood Alpha'], ['markets', 'Markets'], ['operators', 'Operators'], ['unit-economics', 'Unit Economics'], ['supplier-intel', 'Supplier Intel'], ['investment', 'Investment']];
/** Photos that are already on Cafcon's site (public/img/photo in its repository). */
const COVERS: Options = [['entrance', 'คนต่อคิวเข้างาน'], ['pour', 'เทกาแฟดริป'], ['brewbar', 'บาร์กาแฟ'], ['aroma', 'เมล็ดกาแฟ'], ['tasting', 'ชิมกาแฟ'], ['machines', 'เครื่องชง'], ['booth', 'บูธ'], ['food-booth', 'บูธขนม'], ['workshop', 'เวิร์กช็อป'], ['stage', 'เวที'], ['speaker', 'ผู้พูด'], ['audience', 'ผู้ฟังสัมมนา'], ['community', 'พูดคุยในงาน'], ['floor', 'บรรยากาศงาน'], ['register', 'จุดลงทะเบียน']];
const FIELDS: Record<string, { top: Field[]; more: Field[] }> = {
  spoonasia: {
    top: [{ k: 'section', n: 'Section', t: 'select', again: true, o: () => [['news', 'News'], ['analysis', 'Analysis']] }, { k: 'topic', n: 'Topic', t: 'select', o: (d) => (d.section === 'analysis' ? ANALYSIS : NEWS) }, { k: 'dek', n: 'คำโปรยใต้หัวข้อ (ภาษาอังกฤษ)', t: 'area', max: 400 }],
    more: [{ k: 'points', n: 'สรุปสั้น ๆ ก่อนเนื้อหา', t: 'lines', d: 'บรรทัดละข้อ ไม่เกิน 6 ข้อ' }, { k: 'image', n: 'ภาพปก', t: 'image' }, { k: 'imageAlt', n: 'อธิบายภาพ', t: 'text' }, { k: 'imageCredit', n: 'เครดิตภาพ', t: 'text', d: 'เช่น Chainwit. · CC BY 4.0 ต้องมีทุกครั้งที่ใช้ภาพ' }, { k: 'sources', n: 'ที่มา', t: 'links', key: 'label', d: 'บรรทัดละแหล่ง: ชื่อ | https://…' }, { k: 'date', n: 'วันที่', t: 'date' }, { k: 'author', n: 'ผู้เขียน', t: 'text' }, { k: 'seoTitle', n: 'หัวข้อใน Google', t: 'text', d: 'ใส่เมื่อหัวข้อยาวเกิน 60 ตัวอักษร' }],
  },
  cafcon: {
    top: [{ k: 'category', n: 'หมวด', t: 'select', o: () => [['open-a-cafe', 'เริ่มต้นเปิดคาเฟ่'], ['cost-profit', 'ต้นทุนและกำไร'], ['marketing-ai', 'การตลาดและ AI'], ['events', 'งานและเทรนด์']] }, { k: 'description', n: 'คำโปรย', t: 'area', max: 155 }, { k: 'answer', n: 'คำตอบสั้น', t: 'area', max: 800, d: '2–3 ประโยค อ่านจบในตัว Google และ AI ใช้ส่วนนี้ตอบคนค้น' }],
    more: [{ k: 'cover', n: 'ภาพปก', t: 'select', o: () => COVERS, d: 'เลือกจากรูปที่มีบนเว็บ Cafcon แล้ว' }, { k: 'coverAlt', n: 'อธิบายภาพ', t: 'text' }, { k: 'faq', n: 'คำถามที่พบบ่อย', t: 'faq', d: 'บรรทัดละข้อ: คำถาม | คำตอบ' }, { k: 'sources', n: 'ที่มา', t: 'links', key: 'title', d: 'บรรทัดละแหล่ง: ชื่อ | https://…' }, { k: 'date', n: 'วันที่เผยแพร่', t: 'date' }, { k: 'author', n: 'ผู้เขียน', t: 'text' }, { k: 'seoTitle', n: 'หัวข้อใน Google', t: 'text' }],
  },
  restech: {
    top: [{ k: 'category', n: 'หมวด', t: 'select', o: () => [['world-tech', 'World Tech'], ['know-how', 'Know-how'], ['ingredient-tips', 'Ingredient Tips'], ['machine-tips', 'Machine Tips'], ['thai-supply', 'Thai Supply'], ['supplier', 'Supplier Talk'], ['interview', 'Interview'], ['review', 'Review']] }, { k: 'description', n: 'คำโปรย', t: 'area', max: 155 }],
    more: [{ k: 'sponsor', n: 'สปอนเซอร์', t: 'text', d: 'ใส่ชื่อเมื่อได้เงินหรือได้ของฟรี ขึ้นบอกคนอ่านในบทความ' }, { k: 'image', n: 'ภาพปก', t: 'image' }, { k: 'imageAlt', n: 'อธิบายภาพ', t: 'text' }, { k: 'sources', n: 'ที่มา', t: 'links', key: 'title', d: 'บรรทัดละแหล่ง: ชื่อและวันที่ | https://… ต้องมีอย่างน้อย 1' }, { k: 'date', n: 'วันที่', t: 'date' }, { k: 'author', n: 'ผู้เขียน', t: 'text' }],
  },
};
const STATE: Record<SiteRow['status'], [string, string]> = { draft: ['ฉบับร่าง', 'draft'], back: ['ให้แก้', 'bad'], lead: ['รอหัวหน้าทีมตรวจ', 'wait'], ready: ['อนุมัติแล้ว', 'wait'], sent: ['ส่งขึ้นเว็บแล้ว', 'live'] };
const state = (site: Site, r: SiteRow): [string, string] => r.status === 'sent' && site.route === 'pull' ? ['รอทีมกด Merge', 'wait'] : r.status === 'ready' && site.route === 'none' ? ['อนุมัติแล้ว รอเว็บมีหน้าบทความ', 'wait'] : STATE[r.status];
const category = (r: SiteRow) => { const f = FIELDS[r.site].top.find((x) => x.k === 'topic' || x.k === 'category')!; return f.o!(r.data).find(([v]) => v === r.data[f.k])?.[1]; };
const ago = (d: string) => new Date(d).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' });

export async function siteList(site: Site): Promise<HTMLElement> {
  const rows = await siteRows(site.id), box = h('div.items'), count = h('p.count-line'); let tab = 'all', q = '';
  const draw = () => {
    const hit = rows.filter((r) => (tab === 'all' || (tab === 'sent') === (r.status === 'sent')) && (!q || `${r.data.title} ${r.slug}`.toLowerCase().includes(q)));
    count.textContent = `${hit.length} บทความ`;
    box.replaceChildren(...hit.map((r) => { const [t, c] = state(site, r); return h('a.item', { href: `#/site/${r.id}` }, r.data.image ? h('img', { src: r.data.image, alt: '', loading: 'lazy' }) : h('span.noimg'), h('span.item-main', {}, h('b', {}, r.data.title), h('small', {}, [category(r), `${r.created_by_name} แก้ล่าสุด ${ago(r.updated_at)}`].filter(Boolean).join(' · ')), r.status === 'back' && h('small.bad-note', {}, `ให้แก้: ${r.note}`)), h(`span.chip.${c}`, {}, t)); }),
      ...(hit.length ? [] : [h('p.none', {}, rows.length ? 'ไม่พบบทความ' : `ยังไม่มีบทความของ ${site.n} ที่เขียนจากที่นี่`)]));
  };
  const tabs = [['all', 'ทั้งหมด'], ['work', 'กำลังทำ'], ['sent', 'ส่งขึ้นเว็บแล้ว']].map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(tab === k), onclick: (e: Event) => { tab = k; tabs.forEach((t) => t.setAttribute('aria-pressed', String(t === e.currentTarget))); draw(); } }, l));
  draw();
  return h('div', {}, h('div.list-head', {}, h('h1', {}, `บทความ ${site.n}`), h('a.button.primary', { href: '#/new' }, 'เขียนบทความใหม่')), h('p.site-how', {}, site.how, site.id === 'spoonasia' && [' บทความที่อยู่บนเว็บก่อนหน้านี้ แก้ใน', h('a.link', { href: 'https://spoonasia.com/admin', target: '_blank', rel: 'noopener' }, 'หลังบ้านเดิมของ SpoonAsia')]),
    h('div.filters', {}, h('div.tabs', {}, tabs), h('input', { type: 'search', placeholder: 'ค้นหาหัวข้อ', 'aria-label': 'ค้นหาหัวข้อ', oninput: (e: Event) => { q = (e.target as HTMLInputElement).value.trim().toLowerCase(); draw(); } })), count, box);
}

const split = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);
const pair = (s: string): [string, string] => { const i = s.indexOf('|'); return i < 0 ? ['', s] : [s.slice(0, i).trim(), s.slice(i + 1).trim()]; };
const show = (f: Field, v: any): string => f.t === 'lines' ? (v ?? []).join('\n') : f.t === 'links' ? (v ?? []).map((x: any) => `${x[f.key!]} | ${x.url}`).join('\n') : f.t === 'faq' ? (v ?? []).map((x: any) => `${x.q} | ${x.a}`).join('\n') : v ?? '';
const read = (f: Field, s: string): any => f.t === 'lines' ? split(s) : f.t === 'links' ? split(s).map(pair).map(([a, url]) => ({ [f.key!]: a || url, url })) : f.t === 'faq' ? split(s).map(pair).map(([q, a]) => ({ q, a })) : s;

export interface SiteView { el: HTMLElement; leave(): boolean; flush?(): Promise<boolean>; destroy(): void }
export async function siteEdit(site: Site, me: Member, id: string | null, go: (hash: string) => void): Promise<SiteView> {
  let row: SiteRow | null = id ? (await siteRows(site.id)).find((r) => r.id === id) ?? null : null;
  if (id && !row) throw new ApiError('gone');
  const { top, more } = FIELDS[site.id], mine = !row || row.created_by === me.user_id, checks = me.role === 'admin' || (me.role === 'lead' && !mine);
  const can = !row || me.role === 'admin' || (['draft', 'back', 'sent'].includes(row.status) ? mine || me.role !== 'editor' : checks);
  const d: Record<string, any> = { ...(site.id === 'spoonasia' ? { section: 'news' } : {}), date: new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' }), ...(row ? JSON.parse(JSON.stringify(row.data)) : {}) };
  let body = row?.body ?? '', slug = row?.slug ?? '', dirty = false, looking = false, el = h('div');
  const touch = () => { dirty = true; };

  const text = h<HTMLTextAreaElement>('textarea.md', { value: body, rows: 22, readOnly: !can, 'aria-label': 'เนื้อหา', placeholder: '## หัวข้อย่อย\nย่อหน้าแรก\n\n- รายการ\n[ข้อความลิงก์](https://…)', oninput: () => { body = text.value; touch(); } });
  /** Puts marks around what is selected, or at the start of its line. */
  const mark = (a: string, b = '') => () => { const { selectionStart: s, selectionEnd: e, value: v } = text, at = b ? s : v.lastIndexOf('\n', s - 1) + 1; text.value = b ? v.slice(0, s) + a + (v.slice(s, e) || 'ข้อความ') + b + v.slice(e) : v.slice(0, at) + a + v.slice(at); body = text.value; touch(); text.focus(); };
  const tools = h('div.row.md-tools', {}, can && [['หัวข้อย่อย', '## '], ['ตัวหนา', '**', '**'], ['รายการ', '- '], ['ลิงก์', '[', '](https://)'], ['คำพูด', '> ']].map(([n, a, b]) => h('button.plain.small', { type: 'button', onclick: mark(a, b) }, n)), h('button.plain.small', { type: 'button', onclick: () => { looking = !looking; draw(); } }, looking ? 'กลับไปแก้' : 'ดูตัวอย่าง'));
  /** The text as readers will see it. In a frame with no rights at all, so nothing typed here can run. */
  const look = () => h('iframe.md-look', { sandbox: '', title: 'ตัวอย่างเนื้อหา', srcdoc: `<meta charset="utf-8"><style>body{font:17px/1.75 ${site.id === 'spoonasia' ? 'Inter,system-ui' : site.id === 'cafcon' ? '"IBM Plex Sans Thai",system-ui' : 'Prompt,system-ui'},sans-serif;max-width:680px;margin:0 auto;padding:22px;color:#111}h2{line-height:1.35}a{color:${site.color}}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:7px 10px;text-align:left}blockquote{border-left:4px solid ${site.color};margin:0;padding-left:16px}img{max-width:100%}</style>${marked.parse(body || '*ยังไม่มีเนื้อหา*', { async: false })}` });

  const field = (f: Field): HTMLElement => {
    const v = show(f, d[f.k]), left = h('small.hint', {}, f.max ? `${v.length}/${f.max}` : f.d ?? '');
    const set = (s: string) => { d[f.k] = read(f, s); if (f.max) left.textContent = `${s.length}/${f.max}`; touch(); if (f.again) { delete d.topic; draw(); } };
    if (f.t === 'select') return h('label.field', {}, h('span', {}, f.n), h('select', { disabled: !can, onchange: (e: Event) => set((e.target as HTMLSelectElement).value) }, !f.again && h('option', { value: '' }, 'เลือก'), f.o!(d).map(([a, b]) => h('option', { value: a, selected: d[f.k] === a }, b))), f.d && h('small.hint', {}, f.d));
    if (f.t === 'image') return h('div.field', {}, h('span', {}, f.n), d.image && h('img.cover', { src: d.image, alt: '' }), can && h('div.row', {}, h('button.plain.small', { type: 'button', onclick: () => h('input', { type: 'file', accept: 'image/*', onchange: job(async (e?: Event) => { const file = (e!.target as HTMLInputElement).files?.[0]; if (!file) return; d.image = (await upload(file, site.id === 'spoonasia' ? 'spoon-cms-media' : 'cms-media')).src; touch(); draw(); }) }).click() }, d.image ? 'เปลี่ยนรูป' : 'เลือกรูป'), d.image && h('button.link', { type: 'button', onclick: () => { delete d.image; touch(); draw(); } }, 'เอารูปออก')));
    const input = f.t === 'text' || f.t === 'date' ? h('input', { type: f.t, value: v, readOnly: !can, oninput: (e: Event) => set((e.target as HTMLInputElement).value) }) : h('textarea', { value: v, rows: f.t === 'area' ? 3 : 4, maxLength: f.max ?? 5000, readOnly: !can, oninput: (e: Event) => set((e.target as HTMLTextAreaElement).value) });
    return h('label.field', {}, h('span', {}, f.n), input, (f.max || f.d) && left, f.max && f.d && h('small.hint', {}, f.d));
  };

  async function save(): Promise<boolean> {
    if (!dirty && row) return true;
    const { post } = await call<{ post: SiteRow }>('site_save', { site: site.id, id: row?.id, version: row?.version, slug, data: d, body });
    const first = !row; row = post; dirty = false; if (first) history.replaceState(null, '', `#/site/${post.id}`);
    return true;
  }
  const move = (step: string, done: string, note = '') => job(async () => {
    if (can && dirty) await save(); if (!row) return;
    const r = await call<{ post: SiteRow; held?: string }>('site_move', { id: row.id, version: row.version, move: step, note }); row = r.post; dirty = false;
    toast(r.held ? new ApiError(r.held).message : done, !!r.held); go(r.held ? `#/site/${row.id}` : '#/');
  });
  const bar = () => {
    const s = row?.status ?? 'draft', send = site.route === 'none' ? 'อนุมัติ' : s === 'ready' ? 'ส่งขึ้นเว็บอีกครั้ง' : site.route === 'pull' ? 'อนุมัติและส่งให้ทีม Merge' : 'อนุมัติและส่งขึ้นเว็บ', done = site.route === 'none' ? 'อนุมัติแล้ว เก็บไว้จนกว่าเว็บมีหน้าบทความ' : site.route === 'pull' ? 'ส่งแล้ว ทีมกด Merge ใน GitHub เพื่อขึ้นเว็บ' : 'ส่งแล้ว ปกติขึ้นเว็บภายใน 10 นาที';
    return h('div.site-bar', {}, can && h('button.plain', { type: 'button', onclick: job(async () => { await save(); toast('บันทึกแล้ว'); draw(); }) }, 'บันทึก'),
      ['draft', 'back'].includes(s) && can && h('button.primary', { type: 'button', onclick: move('submit', 'ส่งให้หัวหน้าทีมแล้ว') }, 'ส่งให้หัวหน้าทีม'),
      s === 'lead' && mine && !checks && h('button.plain', { type: 'button', onclick: move('recall', 'ดึงกลับมาแก้แล้ว') }, 'ดึงกลับมาแก้'),
      ['lead', 'ready'].includes(s) && checks && [h('button.plain', { type: 'button', onclick: async () => { const v = await ask('ส่งกลับให้แก้', { fields: [{ name: 'note', label: 'ให้แก้ตรงไหน' }], ok: 'ส่งกลับ' }); if (v?.note.trim()) await move('back', 'ส่งกลับแก้แล้ว', v.note.trim())(); } }, 'ส่งกลับแก้'), !(s === 'ready' && site.route === 'none') && h('button.primary', { type: 'button', onclick: move('approve', done) }, send)],
      row && !row.sent_id && (me.role === 'admin' || (mine && ['draft', 'back'].includes(s))) && h('button.link.red', { type: 'button', onclick: job(async () => { if (!await ask('ลบบทความนี้ถาวร', { text: 'ลบแล้วเรียกคืนไม่ได้', ok: 'ลบ', danger: true })) return; await call('site_delete', { id: row!.id, version: row!.version }); dirty = false; toast('ลบแล้ว'); go('#/'); }) }, 'ลบ'));
  };
  function draw() {
    const [t, c] = row ? state(site, row) : ['บทความใหม่', 'grey'];
    const next = h('div.site-edit', {}, h('div.list-head', {}, h('a.link', { href: '#/' }, `← บทความ ${site.n}`), h(`span.chip.${c}`, {}, t)),
      row?.status === 'back' && h('p.warn', {}, h('b', {}, 'ให้แก้: '), row.note), row?.status === 'sent' && row.link && h('p.warn', {}, site.route === 'pull' ? 'ส่งแล้ว ยังไม่ขึ้นเว็บจนกว่าทีมกด Merge ' : 'ส่งขึ้นเว็บแล้ว ', h('a.link', { href: row.link, target: '_blank', rel: 'noopener' }, site.route === 'pull' ? 'เปิดใน GitHub' : 'เปิดหน้าเว็บ')), !can && h('p.warn', {}, row!.status === 'lead' ? 'รอหัวหน้าทีมตรวจ' : `งานของ ${row!.created_by_name} ดูได้อย่างเดียว`),
      h('label.field', {}, h('span', {}, site.id === 'spoonasia' ? 'หัวข้อ (ภาษาอังกฤษ)' : 'หัวข้อ'), h('input.title', { type: 'text', value: d.title ?? '', readOnly: !can, maxLength: 300, oninput: (e: Event) => { d.title = (e.target as HTMLInputElement).value; touch(); if (site.id === 'spoonasia' && !row) { const s = d.title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70).replace(/-$/, ''); slug = s; (el.querySelector('.slug') as HTMLInputElement).value = s; } } })),
      h('label.field', {}, h('span', {}, 'ที่อยู่หน้าเว็บ'), h('input.slug', { type: 'text', value: slug, readOnly: !can || !!row?.sent_id, placeholder: 'coffee-cost-per-cup', oninput: (e: Event) => { slug = (e.target as HTMLInputElement).value.trim(); touch(); } }), h('small.hint', {}, 'ตัวอักษรอังกฤษพิมพ์เล็ก ตัวเลข และขีดกลาง')),
      h('div.site-top', {}, top.filter((f) => f.t === 'select').map(field)), top.filter((f) => f.t !== 'select').map(field),
      h('div.field', {}, h('span', {}, 'เนื้อหา'), tools, looking ? look() : text), h('details.site-more', { open: more.some((f) => d[f.k] && !['date', 'author'].includes(f.k)) || !row }, h('summary', {}, 'ภาพ ที่มา และรายละเอียดอื่น'), more.map(field)), bar());
    (tools.lastElementChild as HTMLElement).textContent = looking ? 'กลับไปแก้' : 'ดูตัวอย่าง';
    el.replaceWith(next); el = next; holder.replaceChildren(next);
  }
  const holder = h('div'); draw();
  return { el: holder, leave: () => !dirty, flush: async () => { if (!can) return true; try { return await save(); } catch { return false; } }, destroy: () => {} };
}
