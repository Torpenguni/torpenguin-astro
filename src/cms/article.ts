// The writing screen: one article, its text and its details.
import type { Editor } from '@tiptap/core';
import { postSchema } from '../lib/post-schema.mjs';
import { categories } from '../data/categories';
import { call, row, siteContent, upload, bangkokNow, version, versions, ApiError, type Helped, type Member, type Row, type SitePost } from './api';
import { createEditor, getHtml, losesContent, toHtml } from './body';
import { ask, h, job, toast } from './ui';
import type { Draft } from './preview';
import { rulesBox } from './rules';
import { aiStatus, askFields, filled } from './start';

export interface Ctx { me: Member; posts: SitePost[]; rows: Row[]; reload: () => Promise<void>; go: (hash: string) => void; at: (hash: string) => void }
/** A screen that can hold unsaved work. `flush` saves it when that needs no decision from the writer; false = ask them. */
export interface View { el: HTMLElement; leave: () => boolean; flush?: () => Promise<boolean>; destroy: () => void }

const LABEL: Record<string, string> = { title: 'หัวข้อ', category: 'หมวด', excerpt: 'เกริ่น', publishedAt: 'วันที่', youtubeUrl: 'ลิงก์ YouTube', youtubeDate: 'วันที่ลงคลิป', sources: 'แหล่งที่มา', faq: 'คำถามที่พบบ่อย', image: 'รูปปก' };

/** Is this article still on its way to the site? (sent, but the site we are looking at was built before it) */
export const onTheWay = (r: Row, s?: SitePost) => r.status === 'live' && (s ? s.hash !== r.live_hash && s.hash === r.prev_hash : !r.prev_hash && Date.now() - +new Date(r.live_at ?? 0) < 3600e3);
/** Does the back office hold something newer than the site? */
export const isOpen = (r: Row | undefined, s?: SitePost): r is Row => !!r && (r.status !== 'live' || onTheWay(r, s));
/** What to tell someone who just published. `instant` is false when the publishing job could not be started. */
export const sentText = (instant: boolean, done: string) => (instant ? done : 'เข้าคิวแล้ว แต่ระบบเริ่มส่งเองไม่ได้ อาจช้าเป็นชั่วโมง แจ้งแอดมินให้เช็กรหัส GitHub');
// Loaded when first used: it brings the site's own text clean-up with it.
const preview = async (d: Draft, next?: string) => (await import('./preview').catch(() => { throw new Error('เปิดตัวอย่างไม่ได้ บันทึกงานก่อน แล้วรีเฟรชหน้านี้'); })).preview(d, next);
const thaiTime = (at: string) => new Date(at).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bangkok' });
/** A plan or draft from the AI writer, waiting to be opened as a new article. */
let planted: { data: Record<string, any>; body: string; ai: Helped } | null = null;
export const plant = (p: NonNullable<typeof planted>) => { planted = p; };
let restoring: { slug: string; data: Record<string, any>; body: string; from: string } | null = null;

export async function articleView(ctx: Ctx, slug: string | null): Promise<View> {
  const site = slug ? ctx.posts.find((p) => p.slug === slug) : undefined;
  let saved = slug ? ctx.rows.find((r) => r.slug === slug) : undefined;
  if (slug && !site && !saved) throw new Error('ไม่พบบทความนี้');

  let data: Record<string, any> = { author: 'torpenguin' };
  let body = '';
  let baseHash: string | undefined; // sent only when starting from the site's version
  if (isOpen(saved, site)) { saved = await row(saved.id); data = saved.data; body = saved.body; }
  else if (site) { const c = await siteContent(site.key); data = c.data; body = c.body; baseHash = c.hash; }
  // An old version was picked from the history: put it in the editor, unsaved, on top of what is there now.
  const old_ = restoring?.slug === slug ? restoring : null; restoring = null;
  if (old_) { data = { ...old_.data }; if (site?.draft) data.draft = true; else delete data.draft; body = old_.body; }
  const seed = slug ? null : planted; planted = null;
  if (seed) { data = seed.data; body = seed.body; }
  let ai: Helped | null = seed?.ai ?? (isOpen(saved, site) ? saved.ai ?? null : null);
  const wasLive = !!site || !!saved?.live_hash;
  const moved = !!(saved && site && saved.status !== 'live' && saved.base_hash !== site.hash && saved.prev_hash !== site.hash);
  let slugValue = slug ?? '';

  // ---- unsaved work ----
  let dirty = false;
  const backupKey = `tp-admin-backup:${slug ?? (seed ? 'ai' : 'new')}`; // an unfinished article of their own is not overwritten by a draft
  const store = { get: () => { try { return JSON.parse(localStorage.getItem(backupKey) ?? 'null'); } catch { return null; } }, set: (v: unknown) => { try { localStorage.setItem(backupKey, JSON.stringify(v)); } catch { /* full or blocked: the page itself still has the text */ } }, clear: () => { try { localStorage.removeItem(backupKey); } catch { /* nothing to clear */ } } };
  let backupTimer = 0, autoTimer = 0;
  let edits = 0;      // goes up with every change, so a save knows whether more was typed while it was being sent
  let closed = false; // this screen was left
  let autoOff = false;
  // One save at a time: an automatic one must never overtake "publish".
  let chain: Promise<unknown> = Promise.resolve();
  const inTurn = <T,>(fn: () => Promise<T>): Promise<T> => { const p = chain.catch(() => {}).then(fn); chain = p; return p; };
  const state = h('span.state', { 'aria-live': 'polite' });
  const touch = () => {
    dirty = true; edits++; state.textContent = 'ยังไม่ได้บันทึก'; checks(); rules.soon();
    clearTimeout(autoTimer); if (canAuto()) autoTimer = window.setTimeout(auto, 2500);
    clearTimeout(backupTimer);
    backupTimer = window.setTimeout(() => store.set({ at: Date.now(), version: saved?.version ?? 0, base: baseHash ?? null, data, body: currentBody(), slug: slugValue, ai }), 1200);
  };
  const old = old_ || seed ? null : store.get();
  if (old_) { dirty = true; state.textContent = `ฉบับ ${old_.from} ยังไม่ได้บันทึก`; }
  if (old && old.version === (saved?.version ?? 0) && old.base === (baseHash ?? null) && (old.data?.title || old.body)) {
    const use = await ask('มีงานที่ยังไม่ได้บันทึกค้างอยู่', { text: `เขียนค้างไว้ในเครื่องนี้เมื่อ ${new Date(old.at).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })}`, ok: 'เขียนต่อจากที่ค้าง', cancel: 'ไม่ใช้' });
    if (use) { data = old.data; body = old.body; slugValue = old.slug || slugValue; ai = old.ai ?? ai; dirty = true; state.textContent = 'ยังไม่ได้บันทึก'; } else store.clear();
  }

  // ---- text ----
  let editor: Editor | null = null;
  let code: HTMLTextAreaElement | null = null;
  let textChanged = dirty && !!old && !old_;
  const currentBody = () => (code ? code.value : textChanged && editor ? getHtml(editor) : body);
  const holder = h('div.write-body');
  const bar = h('div.bar', { role: 'toolbar', 'aria-label': 'จัดรูปแบบ' });
  const picker = h<HTMLInputElement>('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true });
  const addFiles = async (files: File[]) => {
    for (const f of files) {
      state.textContent = 'กำลังอัปโหลดรูป';
      try { const i = await upload(f); editor!.chain().focus().insertContent({ type: 'figure', attrs: { ...i, alt: '', caption: '' } }).run(); } catch (e) { toast((e as Error).message, true); state.textContent = dirty ? 'ยังไม่ได้บันทึก' : ''; }
    }
  };
  picker.addEventListener('change', () => { addFiles([...picker.files!]); picker.value = ''; });

  const tools: [string, string, () => void, (() => boolean)?][] = [
    ['H2', 'หัวข้อใหญ่', () => editor!.chain().focus().toggleHeading({ level: 2 }).run(), () => editor!.isActive('heading', { level: 2 })],
    ['H3', 'หัวข้อย่อย', () => editor!.chain().focus().toggleHeading({ level: 3 }).run(), () => editor!.isActive('heading', { level: 3 })],
    ['หนา', 'ตัวหนา', () => editor!.chain().focus().toggleBold().run(), () => editor!.isActive('bold')],
    ['เอียง', 'ตัวเอียง', () => editor!.chain().focus().toggleItalic().run(), () => editor!.isActive('italic')],
    ['ลิงก์', 'ใส่หรือแก้ลิงก์', async () => {
      const now = editor!.getAttributes('link').href ?? '';
      if (editor!.state.selection.empty && !now) { toast('เลือกข้อความที่จะใส่ลิงก์ก่อน'); return; }
      const v = await ask('ลิงก์', { text: 'ลบช่องให้ว่างเพื่อเอาลิงก์ออก', fields: [{ name: 'href', label: 'ที่อยู่ลิงก์', value: now, placeholder: 'https:// หรือ /cost-profit/…', required: false }], ok: 'ใส่ลิงก์' });
      if (!v) return;
      const href = v.href.trim();
      const c = editor!.chain().focus().extendMarkRange('link');
      if (href) c.setLink({ href: /^(https?:|mailto:|tel:|\/|#)/.test(href) ? href : `https://${href}` }).run(); else c.unsetLink().run();
    }, () => editor!.isActive('link')],
    ['• รายการ', 'รายการแบบจุด', () => editor!.chain().focus().toggleBulletList().run(), () => editor!.isActive('bulletList')],
    ['1. ลำดับ', 'รายการแบบตัวเลข', () => editor!.chain().focus().toggleOrderedList().run(), () => editor!.isActive('orderedList')],
    ['คำพูด', 'ยกคำพูด', () => editor!.chain().focus().toggleBlockquote().run(), () => editor!.isActive('blockquote')],
    ['รูป', 'อัปโหลดรูป', () => picker.click()],
    ['YouTube', 'ใส่คลิป', async () => {
      const v = await ask('ใส่คลิป YouTube', { fields: [{ name: 'url', label: 'ลิงก์คลิป', placeholder: 'https://www.youtube.com/watch?v=…' }], ok: 'ใส่คลิป' });
      const id = v?.url.match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/)([\w-]{11})/)?.[1];
      if (v && !id) toast('ลิงก์นี้ไม่ใช่คลิป YouTube', true);
      if (id) editor!.chain().focus().insertContent({ type: 'embed', attrs: { src: `https://www.youtube-nocookie.com/embed/${id}` } }).run();
    }],
    ['ตาราง', 'ใส่ตาราง', () => editor!.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()],
  ];
  const tableTools: [string, () => void][] = [
    ['+ แถว', () => editor!.chain().focus().addRowAfter().run()], ['+ คอลัมน์', () => editor!.chain().focus().addColumnAfter().run()],
    ['ลบแถว', () => editor!.chain().focus().deleteRow().run()], ['ลบคอลัมน์', () => editor!.chain().focus().deleteColumn().run()], ['ลบตาราง', () => editor!.chain().focus().deleteTable().run()],
  ];
  const buttons = tools.map(([label, title, run, on]) => ({ on, el: h<HTMLButtonElement>('button', { type: 'button', title, 'aria-label': title, onmousedown: (e: Event) => e.preventDefault(), onclick: run }, label) }));
  const tableRow = h('span.table-tools', { hidden: true }, tableTools.map(([l, run]) => h('button', { type: 'button', onmousedown: (e: Event) => e.preventDefault(), onclick: run }, l)));
  const refresh = () => { if (!editor) return; buttons.forEach((b) => b.on && b.el.setAttribute('aria-pressed', String(b.on()))); tableRow.hidden = !editor.isActive('table'); };

  const html = toHtml(body);
  editor = createEditor(holder, html, {
    change: () => { textChanged = true; touch(); }, select: refresh, files: addFiles,
    stripped: () => toast('รูปที่วางมาจากที่อื่นไม่ติดมาด้วย กดปุ่ม "รูป" เพื่ออัปโหลด', true),
  });
  if (losesContent(html, getHtml(editor))) {
    // Some old articles use markup the visual editor would drop. Show the stored text instead.
    editor.destroy(); editor = null; holder.replaceChildren();
    code = h<HTMLTextAreaElement>('textarea.code', { value: body, spellcheck: false, 'aria-label': 'เนื้อหาบทความแบบโค้ด', oninput: () => { textChanged = true; touch(); } });
    holder.append(h('p.note', {}, 'บทความนี้มีรูปแบบพิเศษที่ตัวแก้แบบปกติจะทำหาย จึงแก้ผ่านโค้ดแทน ส่วนอื่นแก้ได้ตามปกติ'), code);
  } else { bar.append(...buttons.map((b) => b.el), tableRow, picker); refresh(); }

  // ---- details ----
  /** The parts an article needs. The first four are required; the picture is only advised. */
  const needs: { label: string; done: () => boolean; at: () => HTMLElement | null; advised?: string }[] = [
    { label: 'หัวข้อ', done: () => !!data.title, at: () => title },
    { label: 'เนื้อหา', done: () => (code ? !!code.value.trim() : !!editor && !editor.isEmpty), at: () => code ?? holder.querySelector<HTMLElement>('.prose') },
    { label: 'หมวด', done: () => !!data.category, at: () => side.querySelector('[data-key=category]') },
    { label: 'เกริ่น', done: () => !!data.excerpt, at: () => side.querySelector('[data-key=excerpt]') },
    { label: 'รูปปก', done: () => !!data.image, at: () => cover.querySelector('button'), advised: 'ควรมี' },
    // Hundreds of older articles break the style: there it is advice, so a typo can still be fixed quickly.
    ...(ai?.mode === 'draft' ? [{ label: 'เช็กร่างจาก AI', done: () => ai!.checks.every((c) => c.done), at: () => aiBox.querySelector<HTMLElement>('input:not(:checked)'), advised: wasLive ? 'ควรเช็ก' : undefined }] : []),
    { label: 'กฎการเขียน', done: () => !rules.count(), at: () => rules.first(), advised: wasLive ? 'ควรแก้' : undefined },
  ];
  const show = (el: HTMLElement | null) => { el?.scrollIntoView({ block: 'center' }); el?.focus({ preventScroll: true }); };
  const checkBox = h('div.checks');
  /** What a person still has to check in an AI draft (required), or find for an AI plan (a reminder). */
  const aiBox = h('div.ai-checks', { hidden: !ai?.checks.length });
  if (ai?.checks.length) aiBox.append(h('b', {}, ai.mode === 'draft' ? 'ร่างจาก AI ต้องเช็กก่อนเผยแพร่' : 'สิ่งที่ควรหาเพิ่ม'),
    ...ai.checks.map((c) => h('label.check', {}, h('input', { type: 'checkbox', checked: c.done, onchange: (e: Event) => { c.done = (e.target as HTMLInputElement).checked; touch(); } }), h('span', {}, c.t))));
  const rules = rulesBox({ editor: () => editor, code: () => code, fields: () => [title, ...side.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-prose]')] }, () => checks());
  let checkKey = '';
  const checks = () => {
    const done = needs.map((n) => n.done());
    if (done.join() === checkKey) return;
    checkKey = done.join();
    const left = needs.filter((n, i) => !done[i] && !n.advised).length;
    checkBox.classList.toggle('all', !left);
    checkBox.hidden = wasLive && done.every(Boolean); // nothing to say about a complete article that is already live
    checkBox.replaceChildren(h('b', {}, left ? `เหลืออีก ${left} อย่างก่อนเผยแพร่` : 'พร้อมเผยแพร่'),
      h('ul', {}, needs.map((n, i) => h(`li${done[i] ? '.done' : ''}`, {}, done[i] ? n.label : h('button.link', { type: 'button', onclick: () => show(n.at()) }, n.label, n.advised && ` (${n.advised})`)))));
  };
  const set = (key: string, v: any) => { if (v === '' || v === undefined || v === false || (Array.isArray(v) && !v.length)) delete data[key]; else data[key] = v; touch(); };
  const NOT_PROSE = ['youtubeUrl', 'youtubeTitle', 'sponsorName', 'disclosure'];
  const text = (key: string, label: string, o: { rows?: number; help?: string; count?: [number, number]; type?: string; placeholder?: string } = {}) => {
    const counter = o.count && h('small.count');
    const paint = (v: string) => { if (!counter) return; const n = [...v].length; counter.textContent = `${n} ตัวอักษร (ควรอยู่ที่ ${o.count![0]}–${o.count![1]})`; counter.classList.toggle('off', n > 0 && (n < o.count![0] || n > o.count![1])); };
    const oninput = (e: Event) => { const v = (e.target as HTMLInputElement).value; paint(v); set(key, v.trim() ? v : ''); };
    const input = o.rows ? h<HTMLTextAreaElement>('textarea', { 'data-key': key, 'data-prose': !NOT_PROSE.includes(key), rows: o.rows, value: data[key] ?? '', placeholder: o.placeholder, oninput }) : h<HTMLInputElement>('input', { 'data-prose': !NOT_PROSE.includes(key), type: o.type ?? 'text', value: data[key] ?? '', placeholder: o.placeholder, oninput });
    paint(data[key] ?? '');
    return h('label.field', {}, h('span', {}, label), input, counter, o.help && h('small', {}, o.help));
  };
  const lines = (key: string, label: string, help: string) => h('label.field', {}, h('span', {}, label), h('textarea', { 'data-prose': true, rows: 4, value: (data[key] ?? []).join('\n'), oninput: (e: Event) => set(key, (e.target as HTMLTextAreaElement).value.split('\n').map((s) => s.trim()).filter(Boolean)) }), h('small', {}, help));
  const check = (key: string, label: string, help?: string) => h('label.check', {}, h('input', { type: 'checkbox', checked: !!data[key], onchange: (e: Event) => set(key, (e.target as HTMLInputElement).checked) }), h('span', {}, label, help && h('small', {}, help)));
  const choose = (key: string, label: string, options: [string, string][], onchange?: () => void) => h('label.field', {}, h('span', {}, label), h('select', { 'data-key': key, onchange: (e: Event) => { set(key, (e.target as HTMLSelectElement).value); onchange?.(); } }, options.map(([v, l]) => h('option', { value: v, selected: (data[key] ?? '') === v }, l))));
  const pairs = (key: string, a: [string, string], b: [string, string], add: string) => {
    const box = h('div.pairs');
    const list: Record<string, string>[] = structuredClone(data[key] ?? []);
    const push = () => set(key, list.filter((x) => x[a[0]]?.trim() || x[b[0]]?.trim()).map((x) => ({ ...x })));
    const draw = () => box.replaceChildren(...list.map((x, i) => h('div.pair', {},
      h('input', { 'data-prose': key === 'faq', value: x[a[0]] ?? '', placeholder: a[1], 'aria-label': `${a[1]} ${i + 1}`, oninput: (e: Event) => { x[a[0]] = (e.target as HTMLInputElement).value; push(); } }),
      h('textarea', { 'data-prose': key === 'faq', rows: 2, value: x[b[0]] ?? '', placeholder: b[1], 'aria-label': `${b[1]} ${i + 1}`, oninput: (e: Event) => { x[b[0]] = (e.target as HTMLTextAreaElement).value; push(); } }),
      h('button.link', { type: 'button', onclick: () => { list.splice(i, 1); push(); draw(); } }, 'ลบข้อนี้'))),
      h('button.plain.small', { type: 'button', onclick: () => { list.push({ [a[0]]: '', [b[0]]: '' }); draw(); (box.querySelector('.pair:last-of-type input') as HTMLElement)?.focus(); } }, add));
    draw();
    return box;
  };
  const group = (title: string, open: boolean, ...kids: any[]) => h('details.group', { open }, h('summary', {}, title), ...kids);

  const cover = h('div.cover');
  const drawCover = () => cover.replaceChildren(...[
    data.image ? h('img', { src: data.image, alt: 'รูปปกปัจจุบัน' }) : h('div.cover-empty', {}, 'ยังไม่มีรูปปก'),
    h('div.row', {}, h('button.plain.small', { type: 'button', onclick: () => coverPick.click() }, data.image ? 'เปลี่ยนรูป' : 'อัปโหลดรูปปก'), data.image && h('button.link', { type: 'button', onclick: () => { set('image', ''); set('imageAlt', ''); drawCover(); } }, 'เอาออก')),
  ].filter(Boolean) as Node[]);
  const coverPick = h<HTMLInputElement>('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => { const f = coverPick.files?.[0]; coverPick.value = ''; if (f) job(async () => { state.textContent = 'กำลังอัปโหลดรูป'; try { set('image', (await upload(f)).src); set('imageAlt', ''); drawCover(); } finally { if (!dirty) state.textContent = ''; } })(); } });
  drawCover();

  const title = h<HTMLTextAreaElement>('textarea.title', { rows: 1, value: data.title ?? '', placeholder: 'หัวข้อบทความ', 'aria-label': 'หัวข้อบทความ', oninput: () => { title.value = title.value.replace(/\n/g, ' '); set('title', title.value.trim()); grow(); } });
  const grow = () => { title.style.height = 'auto'; title.style.height = `${title.scrollHeight}px`; };
  const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
  const titleSlug = () => { const s = slugify(data.title ?? ''); return (s.match(/[a-z]{2,}/g) ?? []).length >= 2 ? s : ''; };
  // Until it is published, an address the system chose keeps following the title and category.
  let slugAuto = !wasLive && (!slugValue || /^[a-z-]+-\d{10}(-\d+)?$/.test(slugValue) || slugValue.replace(/-\d+$/, '') === titleSlug().replace(/-\d+$/, ''));
  /** An address for an article whose writer did not choose one: the English words of the title, or its category and time. */
  const autoSlug = () => {
    const stamp = slugValue.match(/-(\d{10})(?:-\d+)?$/)?.[1] ?? bangkokNow().slice(2, 16).replace(/\D/g, '');
    const base = titleSlug() || `${data.category || 'article'}-${stamp}`;
    const taken = (s: string) => ctx.posts.some((p) => p.slug === s) || ctx.rows.some((r) => r.slug === s && r.id !== saved?.id);
    let s = base; for (let i = 2; taken(s); i++) s = `${base}-${i}`;
    return s;
  };
  const slugInput = h<HTMLInputElement>('input', { value: slugValue, placeholder: 'ระบบตั้งให้', disabled: wasLive, oninput: () => { slugValue = slugInput.value.trim(); slugAuto = !slugValue; touch(); }, onblur: () => { if (!wasLive) { slugValue = slugify(slugInput.value); slugInput.value = slugValue; } } });
  const moveNote = h('small');
  const noteMove = () => { moveNote.textContent = site && !site.draft && data.category !== site.category ? 'ย้ายหมวดแล้วที่อยู่จะเปลี่ยน ลิงก์เดิมจะพามาที่ใหม่เอง' : ''; };

  // ---- save and publish ----
  /** `n`: the number of changes that were sent. More typing since then stays marked as unsaved. */
  const keep = (post: Row, n: number) => {
    const first = !saved || saved.status !== post.status;
    saved = post; baseHash = undefined; textChanged = textChanged || !!code; body = post.body;
    if (n === edits) { dirty = false; clearTimeout(backupTimer); clearTimeout(autoTimer); store.clear(); }
    if (closed) return;
    // The address in the browser follows the article, so reloading the page finds it again.
    const here = `#/post/${encodeURIComponent(post.slug)}`;
    if (location.hash !== here) { history.replaceState(null, '', here); ctx.at(here); }
    if (first) paint();
    if (dirty) return;
    state.textContent = `บันทึกแล้ว ${new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}`;
  };
  const payload = () => ({ ...(saved ? { id: saved.id, version: saved.version } : {}), ...(baseHash ? { base_hash: baseHash } : {}), slug: slugValue, data, body: currentBody(), ...(ai ? { ai } : {}) });
  const ready = () => {
    if (!data.title) { show(title); throw new Error('ใส่หัวข้อก่อนบันทึก'); }
    if (!wasLive) {
      slugValue = slugify(slugValue); if (slugAuto || slugValue.length < 3) slugValue = autoSlug();
      slugInput.value = slugValue;
      if (ctx.posts.some((p) => p.slug === slugValue)) throw new ApiError('slug_taken');
    }
  };
  const send = () => inTurn(async () => { ready(); const n = edits; const { post } = await call<{ post: Row }>('save', payload()); keep(post, n); });
  const save = async () => {
    if (saved?.status === 'queued' && !(await ask('เก็บเป็นฉบับร่าง', { text: 'บทความนี้รอขึ้นเว็บอยู่ ถ้าเก็บเป็นฉบับร่าง จะยังไม่ขึ้นเว็บจนกว่าจะกดเผยแพร่อีกครั้ง', ok: 'เก็บเป็นฉบับร่าง' }))) return;
    await send();
  };
  // New articles and drafts save themselves. An article that is live or waiting to go live does not:
  // there, saving changes what happens on the site's side, so the writer presses the button.
  const canAuto = () => !closed && !autoOff && !!data.title && (saved ? saved.status === 'draft' : !wasLive);
  const auto = () => inTurn(async () => {
    if (!dirty || !canAuto()) return;
    state.textContent = 'กำลังบันทึก';
    try { ready(); const n = edits; const { post } = await call<{ post: Row }>('save', payload()); keep(post, n); } catch (e) {
      if (closed) return;
      if (e instanceof ApiError && e.code !== 'server') { autoOff = true; state.textContent = 'ยังไม่ได้บันทึก'; toast(e.message, true); } else { state.textContent = 'บันทึกไม่ได้ กำลังลองใหม่'; clearTimeout(autoTimer); autoTimer = window.setTimeout(auto, 15_000); }
    }
  });
  const freshen = h<HTMLInputElement>('input', { type: 'checkbox' });

  /** What the preview shows: the article exactly as it would be sent now. */
  const draft = (): Draft => ({ data: { ...data, ...(wasLive && freshen.checked ? { updatedAt: bangkokNow() } : {}) }, body: currentBody(), slug: slugValue, liveUrl: site && !site.draft ? site.url : undefined });

  const publish = async () => {
    rules.look();
    const lack = needs.filter((n) => !n.advised && !n.done());
    if (lack.length) { show(lack[0].at()); const parts = lack.filter((n) => n.label !== 'กฎการเขียน').map((n) => n.label);
      throw new Error([parts.length > 0 && `ยังขาด: ${parts.join(', ')}`, rules.count() > 0 && `แก้ตามกฎการเขียนอีก ${rules.count()} จุด`].filter(Boolean).join(' และ')); }
    ready();
    const b = currentBody();
    const back = data.draft;
    const result = postSchema.safeParse({ ...data, publishedAt: data.publishedAt || bangkokNow() });
    if (!result.success) { const i = result.error.issues[0]; throw new Error(`ข้อมูลช่อง "${LABEL[String(i.path[0])] ?? i.path[0]}" ยังไม่ถูกต้อง`); }
    const inBangkok = (s: string) => new Date(`${s.slice(0, 16)}:00+07:00`);
    const planned = !wasLive && data.publishedAt && +inBangkok(data.publishedAt) > Date.now() ? data.publishedAt.slice(0, 16) : '';
    const missing = [rules.count() > 0 && `ยังผิดกฎการเขียน ${rules.count()} จุด`, !data.image && 'ยังไม่มีรูปปก', editor && /<img(?![^>]*alt="[^"]+")/.test(b) && 'มีรูปที่ยังไม่ได้เขียนบอกว่าคือรูปอะไร'].filter(Boolean) as string[];
    // Everyone sees the whole page once before it goes out. If the preview itself fails, that is said, not hidden.
    let seen = true;
    try { seen = await preview(draft(), 'ไปต่อ'); } catch (e) { missing.unshift(`ดูตัวอย่างไม่ได้: ${(e as Error).message}`); }
    if (!seen) return;
    const name = back ? 'เอากลับขึ้นเว็บ' : wasLive ? 'อัปเดตขึ้นเว็บ' : 'เผยแพร่';
    const when = !wasLive && h('label.field', {}, h('span', {}, 'ตั้งเวลา (ไม่บังคับ)'),
      h('input', { type: 'datetime-local', name: 'when', value: planned, min: bangkokNow().slice(0, 16), oninput: (e: Event) => { const i = e.target as HTMLInputElement; i.form!.querySelector('[type=submit]')!.textContent = i.value ? 'ตั้งเวลา' : name; } }), h('small', {}, 'เว้นว่างไว้ = ขึ้นเว็บเลย'));
    const yes = await ask(back ? 'เอากลับขึ้นเว็บ' : wasLive ? 'อัปเดตบทความบนเว็บ' : 'เผยแพร่ขึ้นเว็บจริง', {
      text: [h('p', {}, 'ทุกคนจะเห็นบทความนี้บน torpenguin.com'), missing.length ? h('ul.missing', {}, missing.map((m) => h('li', {}, m))) : null, when],
      ok: planned ? 'ตั้งเวลา' : name,
    });
    if (!yes) return;
    const later = !!yes.when;
    if (later && +inBangkok(yes.when) < Date.now()) throw new Error('เวลาที่ตั้งไว้ผ่านไปแล้ว เลือกเวลาใหม่');
    const { post, instant } = await inTurn(async () => {
      if (later) data.publishedAt = `${yes.when}:00`; else if (!data.publishedAt || planned) data.publishedAt = bangkokNow();
      if (wasLive && freshen.checked) data.updatedAt = bangkokNow();
      const n = edits; const { draft: _hidden, ...shown } = data;
      const r = await call<{ post: Row; instant: boolean }>('publish', { ...payload(), data: shown, ...(later ? { publish_at: inBangkok(yes.when).toISOString() } : {}) });
      delete data.draft; keep(r.post, n); return r;
    });
    await ctx.reload(); toast(later ? `ตั้งเวลาแล้ว จะขึ้นเว็บ ${thaiTime(post.publish_at!)}` : sentText(instant, 'ส่งแล้ว บทความจะขึ้นเว็บในราว 5 นาที'), !later && !instant); ctx.go('#/');
  };
  const hide = async () => {
    const yes = await ask('ซ่อนบทความนี้จากเว็บ', { text: 'คนที่เปิดลิงก์นี้จะไม่เจอหน้า และ Google จะค่อยๆ ลบออกจากผลค้นหา เอากลับขึ้นมาทีหลังได้', ok: 'ซ่อนบทความ', danger: true });
    if (!yes) return;
    const { instant } = await inTurn(async () => { const n = edits; const r = await call<{ post: Row; instant: boolean }>('publish', { ...payload(), data: { ...data, draft: true } }); keep(r.post, n); return r; });
    await ctx.reload(); toast(sentText(instant, 'ส่งแล้ว บทความจะหายจากเว็บในราว 5 นาที'), !instant); ctx.go('#/');
  };
  const discard = async () => {
    const yes = await ask(wasLive ? 'ทิ้งฉบับที่แก้ไว้' : 'ลบฉบับร่างนี้', { text: wasLive ? 'บทความบนเว็บไม่เปลี่ยน แต่ส่วนที่แก้ไว้จะหายไป กู้คืนไม่ได้' : 'ฉบับร่างจะหายไป กู้คืนไม่ได้', ok: wasLive ? 'ทิ้งฉบับแก้' : 'ลบ', danger: true });
    if (!yes) return;
    clearTimeout(autoTimer); autoOff = true;
    await inTurn(() => call('discard', { id: saved!.id, version: saved!.version })).catch((e) => { autoOff = false; throw e; });
    dirty = false; store.clear(); await ctx.reload(); ctx.go('#/');
  };

  const history_ = async () => {
    const list = (await versions(slug!)).filter((v) => v.hash !== site?.hash);
    if (!list.length) { toast('ยังไม่มีฉบับเก่า ระบบเริ่มเก็บเมื่อเผยแพร่จากหลังบ้านครั้งแรก'); return; }
    const name = (v: (typeof list)[number]) => (v.at ? `${new Date(v.at).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })} โดย ${v.who}` : 'ก่อนเริ่มใช้หลังบ้าน');
    const pick = await ask('ย้อนกลับฉบับเก่า', { text: 'ฉบับที่เลือกจะเปิดขึ้นมาให้ดูก่อน เว็บจะเปลี่ยนเมื่อกดอัปเดตขึ้นเว็บ ส่วนที่แก้ค้างอยู่ในหน้านี้จะถูกแทนที่', fields: [{ name: 'id', label: 'ฉบับ', options: list.map((v) => [String(v.id), name(v)]) }], ok: 'เปิดฉบับนี้' });
    if (!pick) return;
    const v = list.find((x) => String(x.id) === pick.id)!;
    restoring = { slug: slug!, ...(await version(v.id)), from: name(v) };
    dirty = false; store.clear(); ctx.go(`#/post/${encodeURIComponent(slug!)}`);
  };

  const actions = h('div.actions');
  const paint = () => {
    const live = site && !site.draft;
    actions.replaceChildren(...[
      h('button.plain', { type: 'button', onclick: job(() => preview(draft())) }, 'ดูตัวอย่าง'),
      h('button.plain', { type: 'button', onclick: job(save) }, 'บันทึกร่าง'),
      h('button.primary', { type: 'button', onclick: job(publish) }, data.draft && wasLive ? 'เอากลับขึ้นเว็บ' : wasLive ? 'อัปเดตขึ้นเว็บ' : 'เผยแพร่'),
    ]);
    more.replaceChildren(...[
      live && h('a.link', { href: site!.url, target: '_blank', rel: 'noopener' }, 'ดูหน้านี้บนเว็บ'),
      slug && wasLive && h('button.link', { type: 'button', onclick: job(history_) }, 'ฉบับเก่า'),
      saved && ['draft', 'failed'].includes(saved.status) && h('button.link', { type: 'button', onclick: job(discard) }, wasLive ? 'ทิ้งฉบับที่แก้ไว้' : 'ลบฉบับร่าง'),
      live && ctx.me.role === 'admin' && h('button.link.red', { type: 'button', onclick: job(hide) }, 'ซ่อนจากเว็บ'),
    ].filter(Boolean) as Node[]);
  };
  const more = h('div.more');

  const warn = (moved || saved?.error) && h('div.warn', {},
    moved || saved?.error === 'conflict'
      ? [h('p', {}, h('b', {}, 'บทความบนเว็บถูกแก้ไปหลังจากเริ่มฉบับนี้ '), 'ถ้าเผยแพร่ฉบับนี้ทับ ส่วนที่แก้บนเว็บจะหาย'),
        site && h('div.row', {}, h('button.plain.small', { type: 'button', onclick: job(discard) }, 'ทิ้งฉบับนี้ เปิดฉบับบนเว็บ'), h('button.plain.small', { type: 'button', onclick: (e: Event) => { baseHash = site.hash; touch(); (e.target as HTMLElement).closest('.warn')!.remove(); toast('จะใช้ฉบับนี้ทับเมื่อกดเผยแพร่'); } }, 'ใช้ฉบับนี้ทับ'))]
      : h('p', {}, h('b', {}, 'ขึ้นเว็บไม่สำเร็จ '), saved!.error!));

  const waiting = saved?.status === 'queued' && saved.publish_at && +new Date(saved.publish_at) > Date.now()
    && h('div.note', {}, `ตั้งเวลาขึ้นเว็บไว้ ${thaiTime(saved.publish_at)} ถ้าแก้แล้วให้กดเผยแพร่อีกครั้ง ถ้าไม่อยากให้ขึ้นแล้ว กดบันทึกร่าง`);

  const firstLines = () => {
    const p = (code ? code.value.replace(/<[^>]+>/g, ' ') : editor!.getText({ blockSeparator: '\n' }).split('\n').find((s) => s.trim().length > 30) ?? editor!.getText()).replace(/\s+/g, ' ').trim();
    if (!p) { toast('เขียนเนื้อหาก่อน แล้วค่อยดึงมาเป็นเกริ่น'); return; }
    const cut = [...p].slice(0, 150).join('');
    const at = cut.lastIndexOf(' ');
    const input = side.querySelector<HTMLTextAreaElement>('[data-key=excerpt]')!;
    input.value = p.length <= cut.length ? p : at > 60 ? cut.slice(0, at) : cut;
    input.dispatchEvent(new Event('input')); show(input);
  };
  /** Fills only the boxes that are still empty, from the text as it stands. */
  const fill = async () => {
    const plain = code ? code.value.replace(/<[^>]+>/g, ' ') : editor!.getText({ blockSeparator: '\n' });
    if (!data.title) { show(title); throw new Error('ใส่หัวข้อก่อน'); }
    state.textContent = 'AI กำลังอ่านบทความ';
    try {
      const f = filled(await askFields(data.title, plain));
      if (closed) return;
      const added = Object.entries(f).filter(([k]) => !data[k]?.length);
      if (!added.length) { toast('ทุกช่องมีข้อมูลอยู่แล้ว ไม่มีอะไรถูกแก้'); return; }
      for (const [k, v] of added) data[k] = v;
      drawSide(true); touch(); rules.look();
      toast(`เติมให้ ${added.length} ช่อง อ่านทวนก่อนเผยแพร่`);
    } finally { if (!closed && !dirty) state.textContent = ''; }
  };
  const fillBox = h('div.ai-fill', { hidden: true }, h('button.plain.small', { type: 'button', onclick: job(fill) }, 'ให้ AI เติมช่องที่ว่าง'), h('small', {}, 'เกริ่น สรุป คำถามที่พบบ่อย และช่องสำหรับ Google ช่องที่เขียนแล้วไม่ถูกแก้'));
  aiStatus().then((s) => { fillBox.hidden = !s.on; });
  const side = h('aside.side');
  const el = h('div.article-view', {},
    h('div.top', {}, h('a.back', { href: '#/' }, '← บทความทั้งหมด'), state, actions),
    warn, waiting,
    h('div.cols', {},
      h('div.main', {}, title, bar, holder),
      side));
  const drawSide = (open = false) => side.replaceChildren(...[
        checkBox, aiBox, rules.el, more, fillBox,
          choose('category', 'หมวด', [['', 'เลือกหมวด'], ...categories.map((c) => [c.slug, `${c.label} (${c.menuLabel})`] as [string, string])], noteMove), moveNote,
          text('excerpt', 'เกริ่น', { rows: 4, count: [60, 155], help: 'แสดงใต้หัวข้อ บนการ์ด และใน Google' }),
          h('button.link.pull', { type: 'button', onclick: firstLines }, 'ดึงจากย่อหน้าแรก'),
          h('div.field', {}, h('span', {}, 'รูปปก'), cover, coverPick, h('small', {}, 'แนวนอน 16:9 กว้างอย่างน้อย 1200 พิกเซล')),
        group('ตั้งค่าเพิ่มเติม (ไม่บังคับ)', false,
          h('label.field', {}, h('span', {}, 'แท็ก'), h('input', { value: (data.tags ?? []).join(', '), placeholder: 'ต้นทุน, ร้านกาแฟ', oninput: (e: Event) => set('tags', [...new Set((e.target as HTMLInputElement).value.split(',').map((s) => s.trim()).filter(Boolean))]) }), h('small', {}, 'คั่นด้วยจุลภาค')),
          h('label.field', {}, h('span', {}, 'วันที่เผยแพร่'), h('input', { type: 'datetime-local', value: (data.publishedAt ?? '').slice(0, 16), oninput: (e: Event) => { const v = (e.target as HTMLInputElement).value; set('publishedAt', v ? `${v}:00` : ''); } }), h('small', {}, wasLive ? 'วันที่ที่แสดงบนบทความ' : 'เว้นว่างไว้ = ตอนกดเผยแพร่')),
          h('label.field', {}, h('span', {}, 'ที่อยู่หน้าเว็บ'), slugInput, h('small', {}, wasLive ? 'ขึ้นเว็บแล้ว เปลี่ยนไม่ได้' : 'ระบบตั้งให้เอง ถ้าอยากตั้งเอง ใช้คำอังกฤษสั้นๆ เช่น coffee-cost-per-cup')),
          wasLive && h('label.check', {}, freshen, h('span', {}, 'เปลี่ยนวันที่ "อัปเดต" เป็นวันนี้', h('small', {}, 'ติ๊กเมื่อแก้เนื้อหาจริง ไม่ใช่แค่คำผิด'))),
        group('สรุปและมุมมอง', open,
          text('whyItMatters', 'ทำไมเจ้าของร้านต้องรู้', { rows: 3, help: 'ขึ้นต้นบทความ 1–2 ประโยค' }), lines('keyPoints', 'สรุปสั้นๆ', 'ข้อละบรรทัด'),
          text('torTake', 'มุมของต่อเพนกวิน', { rows: 3, help: 'ใส่เฉพาะความเห็นของต่อเองเท่านั้น' }), text('otherSide', 'มุมที่เห็นต่าง', { rows: 3 }), lines('actions', 'ร้านควรทำอะไรต่อ', 'ข้อละบรรทัด')),
        group('คำถามที่พบบ่อย', open, pairs('faq', ['q', 'คำถาม'], ['a', 'คำตอบ'], '+ เพิ่มคำถาม')),
        group('แหล่งที่มา', false, pairs('sources', ['label', 'ชื่อแหล่งที่มา'], ['url', 'ลิงก์'], '+ เพิ่มแหล่งที่มา')),
        group('คลิป YouTube ท้ายบทความ', false, text('youtubeUrl', 'ลิงก์คลิป', { type: 'url' }), text('youtubeTitle', 'ชื่อคลิป'), h('label.field', {}, h('span', {}, 'วันที่ลงคลิป'), h('input', { type: 'date', value: (data.youtubeDate ?? '').slice(0, 10), oninput: (e: Event) => set('youtubeDate', (e.target as HTMLInputElement).value) }))),
        group('ผู้สนับสนุน', false, check('isSponsored', 'เป็นเนื้อหาสนับสนุน', 'จะมีป้ายกำกับด้านบนบทความ'), text('sponsorName', 'ชื่อผู้สนับสนุน'), text('disclosure', 'แจ้งผลประโยชน์ทับซ้อน', { rows: 3 })),
        group('Google และการแสดงผล', open, text('metaTitle', 'หัวข้อใน Google', { help: 'เว้นว่างไว้ = ใช้หัวข้อบทความ' }), text('metaDescription', 'คำอธิบายใน Google', { rows: 3, help: 'เว้นว่างไว้ = ใช้เกริ่น' }),
          check('featured', 'เรื่องเด่นหน้าแรก', 'ถ้าเปิดหลายบทความ ใช้เรื่องที่ใหม่ที่สุด'),
          choose('format', 'รูปแบบ', [['', 'บทความทั่วไป'], ['interview', 'บทสัมภาษณ์'], ['trend', 'เทรนด์']]), choose('author', 'ผู้เขียน', [['torpenguin', 'ทีม Torpenguin'], ['desk', 'กองบรรณาธิการ']])),
        (data.guide || data.resource) && h('p.note', {}, 'บทความนี้มีตารางเลือกซัพพลายเออร์หรือกล่องแจกไฟล์ ซึ่งแก้จากหน้านี้ไม่ได้ ข้อมูลเดิมยังอยู่ครบเมื่อบันทึก')),
  ].filter(Boolean) as Node[]);
  drawSide(!!seed && seed.ai.mode === 'draft');
  paint(); checks(); rules.look();
  if (seed) { textChanged = true; touch(); } // keep it at once: it took time and money to make
  if (dirty && !old_) touch(); // text recovered from this computer: save it like any other change
  requestAnimationFrame(grow);
  noteMove();

  const onUnload = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
  const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); job(save)(); } };
  addEventListener('beforeunload', onUnload); addEventListener('keydown', onKey);
  const flush = async () => {
    if (!dirty) return true;
    if (!canAuto()) return false;
    clearTimeout(autoTimer); await auto(); return !dirty;
  };
  return { el, leave: () => !dirty, flush, destroy: () => { closed = true; rules.stop(); editor?.destroy(); clearTimeout(backupTimer); clearTimeout(autoTimer); removeEventListener('beforeunload', onUnload); removeEventListener('keydown', onKey); } };
}
