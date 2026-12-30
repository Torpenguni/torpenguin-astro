// "ให้ AI ช่วย" on the writing screen: a first draft from the team's own notes, polishing, the boxes around the text, a fact check.
// Nothing it says reaches the article until the writer presses a button, except a draft, which can be taken back in one press.
import type { Editor } from '@tiptap/core';
import { Fragment, type Node as PMNode, type Schema } from '@tiptap/pm/model';
import { call, sitePosts, type SitePost } from './api';
import { toHtml } from './body';
import { ask, h, job, toast } from './ui';

export interface Host {
  editor: () => Editor | null;
  posts: SitePost[];
  slug: () => string;
  data: () => Record<string, any>;
  /** The whole text, for reading. */
  text: () => string;
  /** Put a new text and new boxes on the screen; undefined leaves the text alone. */
  put: (data: Record<string, any>, html?: string) => void;
  html: () => string;
}
interface Fields { [k: string]: any }
interface Edit { i: number; z: string; y: string; x: string; links: string[]; italic: boolean; k: string; risky?: string; done?: 'yes' | 'no' | 'gone' }
interface Fix { x: string; y: string; z: string; done?: boolean }

const NAMES: Record<string, string> = { title: 'หัวข้อ', category: 'หมวด', excerpt: 'เกริ่น', tags: 'แท็ก', whyItMatters: 'ทำไมเจ้าของร้านต้องรู้', keyPoints: 'สรุปสั้นๆ', faq: 'คำถามที่พบบ่อย', actions: 'ร้านควรทำอะไรต่อ', sources: 'แหล่งที่มา', metaTitle: 'หัวข้อใน Google', metaDescription: 'คำอธิบายใน Google' };
const HOW: [string, string][] = [['voice', 'เกลาให้เป็นเสียงต่อเพนกวิน'], ['short', 'ให้สั้นลง'], ['easy', 'ให้อ่านง่ายขึ้น'], ['typo', 'แก้คำผิดอย่างเดียว']];
const empty = (v: any) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);

// ---- the team's notes: kept in this browser only. They may hold things that are not for the public, and articles are.
const STORE = 'tp-ai-notes';
const notes = {
  all: (): Record<string, { t: string; at: number }> => { try { return JSON.parse(localStorage.getItem(STORE) ?? '{}'); } catch { return {}; } },
  get: (slug: string) => notes.all()[slug || 'new']?.t ?? '',
  set: (slug: string, t: string) => { const a = notes.all(); if (t.trim()) a[slug || 'new'] = { t, at: Date.now() }; else delete a[slug || 'new'];
    try { localStorage.setItem(STORE, JSON.stringify(Object.fromEntries(Object.entries(a).sort((x, y) => y[1].at - x[1].at).slice(0, 8)))); } catch { /* full or blocked: the box still has the text */ } },
};

// ---- numbers: the one kind of slip code can find by itself
const arabic = (s: string) => s.replace(/[๐-๙]/g, (c) => String(c.charCodeAt(0) - 3664));
export const numbers = (s: string) => [...arabic(s).matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => m[0].replace(/,/g, ''));
/** Numbers in the article that the notes do not have. A count of one digit ("3 ข้อ") is left alone. */
export const strange = (text: string, from: string) => { const have = new Set(numbers(from)); return [...new Set(numbers(text).filter((n) => n.length > 1 && !have.has(n)))]; };
const sameNumbers = (a: string, b: string) => numbers(a).sort().join() === numbers(b).sort().join();

// ---- a paragraph as one line of text for the AI, and back. A link's address is never sent, so it cannot come back wrong.
const md = (n: PMNode) => {
  const links: string[] = []; let out = '', ok = true, italic = false;
  n.forEach((c) => {
    if (!c.isText) { ok = false; return; }
    let t = c.text!; const m = (name: string) => c.marks.find((x) => x.type.name === name);
    if (c.marks.some((x) => !['bold', 'italic', 'link'].includes(x.type.name))) ok = false;
    if (m('italic')) { t = `*${t}*`; italic = true; } if (m('bold')) t = `**${t}**`;
    const l = m('link'); if (l) { links.push(l.attrs.href); t = `[${t}](L${links.length})`; }
    out += t;
  });
  // Text that itself looks like these signs would not survive the way back.
  return { t: out, links, italic, ok: ok && plain(out, italic) === n.textContent };
};
const TOKEN = /\*\*(.+?)\*\*|\[([^\]]+)\]\(L(\d+)\)|\*([^*]+)\*/g;
const walk = (s: string, italic: boolean, on: (t: string, marks: string[], link: number) => void, marks: string[] = [], link = 0) => {
  let at = 0;
  for (const m of s.matchAll(TOKEN)) {
    if (m[4] !== undefined && !italic) continue;
    if (m.index! > at) on(s.slice(at, m.index), marks, link);
    if (m[1] !== undefined) walk(m[1], italic, on, [...marks, 'bold'], link); else if (m[2] !== undefined) walk(m[2], italic, on, marks, +m[3]); else walk(m[4], italic, on, [...marks, 'italic'], link);
    at = m.index! + m[0].length;
  }
  if (at < s.length) on(s.slice(at), marks, link);
};
const plain = (s: string, italic: boolean) => { let o = ''; walk(s, italic, (t) => { o += t; }); return o; };
const nodes = (schema: Schema, e: Edit) => { const out: PMNode[] = []; walk(e.z, e.italic, (t, marks, link) => out.push(schema.text(t, [...marks.map((m) => schema.marks[m].create()), ...(link ? [schema.marks.link.create({ href: e.links[link - 1] })] : [])]))); return Fragment.fromArray(out); };

interface Part { at: number; node: PMNode; k: string }
/** Every paragraph with its place; `picked`: only those the selection touches. */
const parts = (ed: Editor, picked = false) => {
  const out: Part[] = [], { from, to } = ed.state.selection;
  const visit = (n: PMNode, at: number, k: string) => {
    if (n.isTextblock) { if (n.textContent.trim() && (!picked || (at < to && at + n.nodeSize > from))) out.push({ at, node: n, k: k || (n.type.name === 'heading' ? 'h' : 'p') }); return; }
    const deeper = n.type.name === 'blockquote' ? 'quote' : n.type.name === 'listItem' ? 'li' : /^table(Cell|Header)$/.test(n.type.name) ? 'td' : k;
    n.forEach((c, o) => visit(c, at + 1 + o, deeper));
  };
  ed.state.doc.forEach((n, o) => visit(n, o, ''));
  return out;
};

// ---- old and new side by side, word by word
const seg = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
const split = (s: string) => (seg ? [...seg.segment(s)].map((x) => x.segment) : s.split(/(\s+)/));
export function diff(a: string, b: string) {
  const x = split(a), y = split(b), n = x.length, m = y.length;
  if (n * m > 1_500_000) return h('p.ai-diff', {}, h('del', {}, a), h('ins', {}, b));
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out: [string, string][] = []; const add = (k: string, t: string) => { const l = out.at(-1); if (l && l[0] === k) l[1] += t; else out.push([k, t]); };
  let i = 0, j = 0;
  while (i < n || j < m) if (i < n && j < m && x[i] === y[j]) { add('', x[i]); i++; j++; } else if (i < n && (j >= m || L[i + 1][j] >= L[i][j + 1])) add('del', x[i++]); else add('ins', y[j++]);
  return h('p.ai-diff', {}, out.map(([k, t]) => (k ? h(k, {}, t) : t)));
}

/** Articles already on the site whose titles share words with the notes: to link to, and not to write twice. */
export function related(posts: SitePost[], text: string, not: string) {
  const w = (s: string) => new Set(split(s.toLowerCase()).filter((x) => [...x].length > 2 && /[\p{L}]/u.test(x))), have = w(text);
  const all = posts.filter((p) => !p.draft && p.slug !== not).map((p) => ({ p, w: [...w(p.title)] })), seen = new Map<string, number>();
  for (const x of all) for (const y of x.w) seen.set(y, (seen.get(y) ?? 0) + 1);
  // A shared word counts for more the fewer titles have it: "ร้าน" is in half of them.
  return all.map(({ p, w }) => { const both = w.filter((x) => have.has(x)); return { p, k: both.length, n: both.reduce((a, x) => a + Math.log(all.length / seen.get(x)!), 0) }; })
    .filter((x) => x.k > 1).sort((a, b) => b.n - a.n).slice(0, 25).map(({ p }) => ({ t: p.title, u: p.url.replace(/^https?:\/\/(www\.)?torpenguin\.com/, '') }));
}

/** The AI's text, without anything it has no business adding: pictures, embeds, links that were in neither the notes nor the list. */
function tidy(body: string, title: string, from: string, links: { u: string }[]) {
  // An article of ours is named by its place in the list (B1), so its address cannot be misspelt: most are in Thai.
  const root = new DOMParser().parseFromString(`<body>${toHtml(body)}</body>`, 'text/html').body;
  root.querySelectorAll('script,style,iframe,img,form,object,embed,svg,video,audio').forEach((e) => e.remove());
  root.querySelectorAll('a').forEach((a) => {
    const at = a.getAttribute('href') ?? '', u = links[+(at.match(/^B(\d+)$/)?.[1] ?? 0) - 1]?.u ?? at;
    if (u !== at || (/^https?:\/\//.test(u) && from.includes(u))) a.setAttribute('href', u); else a.replaceWith(...a.childNodes);
  });
  const first = root.firstElementChild; if (first && /^H\d$/.test(first.tagName) && first.textContent?.trim() === title.trim()) first.remove();
  return root.innerHTML;
}

export function aiPanel(host: Host) {
  let tab = 'draft', open = false, busy = '', gone = false;
  let text = notes.get(host.slug()), want = '', polishAsk = '', how = 'voice';
  let ideas: { head: string; why: string; gap: string }[] = [], pick = -1; const seen: string[] = [];
  let edits: Edit[] = [], looked = false, fixes: Fix[] | null = null, odd: string[] = [];
  let result: { ask: string[]; odd: string[]; filled: string[] } | null = null, filled: string[] | null = null, titles: string[] = [];
  let before: { data: Record<string, any>; html: string } | null = null;
  const mine: Record<string, string> = {}; // what the AI put in a box: it may replace its own words, never the writer's

  const el = h('aside.ai', { hidden: true, 'aria-label': 'ให้ AI ช่วย' });
  const run = (label: string, fn: () => Promise<void>) => job(async () => {
    if (busy) return; busy = label; draw();
    try { await fn(); } finally { busy = ''; if (!gone) draw(); }
  });
  // Opened straight at "new article", the screen has no list of the site's articles yet. Without it a draft only has no links.
  let posts = host.posts;
  const base = async () => { if (!posts.length) posts = await sitePosts().catch(() => []); return { source: text, ask: want, category: host.data().category ?? '', sponsor: host.data().isSponsored ? host.data().sponsorName ?? 'มีผู้สนับสนุน' : '', links: related(posts, text, host.slug()) }; };
  const sent = (b: Awaited<ReturnType<typeof base>>) => ({ ...b, links: b.links.map((l) => l.t) });
  /** Fills the boxes that are empty. A second draft (`again`) also replaces what the first one put there. */
  const merge = (f: Fields, again = false) => {
    const data = { ...host.data() }, done: string[] = [];
    for (const k of Object.keys(NAMES)) if (!empty(f[k]) && (empty(data[k]) || (again && JSON.stringify(data[k]) === mine[k]))) { data[k] = f[k]; mine[k] = JSON.stringify(f[k]); done.push(k); }
    return { data, done };
  };

  const think = run('กำลังคิดมุม', async () => {
    const r = await call<{ ideas: typeof ideas }>('article_ideas', { ...sent(await base()), not: seen });
    if (!r.ideas.length) throw new Error('AI คิดมุมไม่ออก ใส่ข้อมูลเพิ่มแล้วกดอีกครั้ง');
    ideas = r.ideas; seen.push(...ideas.map((x) => x.head)); pick = 0;
  });
  const write = run('กำลังร่างบทความ อาจใช้เวลา 1–2 นาที เขียนต่อหรือเลื่อนอ่านได้', async () => {
    const ed = host.editor(); if (!ed) return;
    const had = ed.getText();
    const sure = () => ask('แทนที่เนื้อหาที่มีอยู่', { text: 'ร่างของ AI จะมาแทนเนื้อหาในหน้านี้ กด "เอาของเดิมกลับมา" ได้หลังร่าง ช่องอื่นที่เขียนเองไว้แล้วจะไม่ถูกแตะ', ok: 'ใช้ร่างของ AI' });
    if (had.trim() && !(await sure())) return;
    const b = await base(), r = await call<{ body: string; fields: Fields; ask: string[] }>('article_draft', { ...sent(b), idea: ideas[pick] ?? null });
    if (gone) return;
    if (ed.getText() !== had && !(await sure())) return; // something was typed while waiting
    const was = { data: structuredClone(host.data()), html: host.html() }, { data, done } = merge(r.fields, true);
    const html = tidy(r.body, r.fields.title, text, b.links);
    before = was; host.put(data, html);
    result = { ask: r.ask, odd: strange(host.text(), text), filled: done }; edits = []; looked = false; fixes = null; filled = null; titles = [];
  });
  const back = () => { if (!before) return; host.put(before.data, before.html); before = null; result = null; for (const k of Object.keys(mine)) delete mine[k]; draw(); toast('เอาของเดิมกลับมาแล้ว'); };

  const polish = run('กำลังเกลา', async () => {
    const ed = host.editor()!; const list = parts(ed, picking()).map((p, i) => ({ p, i, m: md(p.node) })).filter((x) => x.m.ok);
    if (!list.some((x) => x.p.k !== 'quote')) throw new Error('ไม่มีข้อความให้เกลา');
    edits = []; looked = false; let part: typeof list = [], size = 0; const groups: (typeof list)[] = [];
    for (const x of list) { if (size + x.m.t.length > 9000 && part.length) { groups.push(part); part = []; size = 0; } part.push(x); size += x.m.t.length; } groups.push(part);
    for (const [n, g] of groups.entries()) {
      if (groups.length > 1) { busy = `กำลังเกลา ช่วงที่ ${n + 1} จาก ${groups.length}`; draw(); }
      const r = await call<{ edits: { i: number; z: string; y: string }[] }>('article_polish', { blocks: g.map((x) => ({ i: x.i, k: x.p.k, t: x.m.t })), title: host.data().title ?? '', how, ask: polishAsk });
      if (gone) return;
      for (const e of r.edits) {
        const x = g.find((v) => v.i === e.i); if (!x) continue;
        const used = [...e.z.matchAll(/\]\(L(\d+)\)/g)].map((v) => +v[1]).sort().join(), need = x.m.links.map((_, k) => k + 1).sort().join();
        if (used !== need || /\]\((?!L\d)/.test(e.z)) continue; // a link was lost or made up
        edits.push({ ...e, x: x.m.t, links: x.m.links, italic: x.m.italic, k: x.p.k, risky: sameNumbers(x.p.node.textContent, plain(e.z, x.m.italic)) ? undefined : 'ตัวเลขเปลี่ยนไปจากเดิม เช็กก่อนใช้' });
      }
    }
    looked = true;
  });
  const find = (e: Edit) => { const ed = host.editor(); return ed ? parts(ed).find((p) => { const m = md(p.node); return m.t === e.x && m.links.join() === e.links.join(); }) : undefined; };
  /** Changes go in as one step, from the end up, so places do not move and Ctrl+Z takes them all back. */
  const use = (list: Edit[]) => {
    const ed = host.editor()!, tr = ed.state.tr, at = list.map((e) => ({ e, p: find(e) }));
    for (const { e, p } of at.sort((a, b) => (b.p?.at ?? 0) - (a.p?.at ?? 0))) { if (!p) { e.done = 'gone'; continue; } tr.replaceWith(p.at + 1, p.at + p.node.nodeSize - 1, nodes(ed.schema, e)); e.done = 'yes'; }
    if (tr.docChanged) ed.view.dispatch(tr); draw();
  };
  const show = (at: number, size: number) => { const ed = host.editor()!; (ed.view.nodeDOM(at) as HTMLElement | null)?.scrollIntoView?.({ block: 'center', behavior: 'smooth' }); ed.commands.setTextSelection({ from: at + 1, to: at + size - 1 }); };

  const fillIn = run('กำลังอ่านบทความ', async () => {
    const r = await call<{ fields: Fields; titles: string[] }>('article_fill', { title: host.data().title ?? '', text: host.text() });
    if (gone) return;
    const { data, done } = merge(r.fields); if (done.length) host.put(data); filled = done.length || Object.keys(NAMES).some((k) => empty(data[k])) ? done : null; titles = r.titles.filter((t) => t !== host.data().title);
  });
  const checkUp = run('กำลังตรวจกับข้อมูลที่ให้ไว้', async () => {
    odd = strange(host.text(), text); const r = await call<{ fixes: Fix[] }>('article_facts', { text: host.text(), source: text }); fixes = r.fixes;
  });
  const spot = (x: string) => { const ed = host.editor(); if (!ed) return null; for (const p of parts(ed)) { const t = p.node.textBetween(0, p.node.content.size, undefined, '\ufffc'), i = t.indexOf(x); if (i >= 0) return { p, from: p.at + 1 + i, to: p.at + 1 + i + x.length }; } return null; };
  const repair = (f: Fix) => { const s = spot(f.x), ed = host.editor(); if (!s || !ed) { toast('หาประโยคนี้ไม่เจอ อาจแก้ไปแล้ว'); return; } ed.view.dispatch(f.z ? ed.state.tr.insertText(f.z, s.from, s.to) : ed.state.tr.delete(s.from, s.to)); f.done = true; draw(); };

  /** Is the writer polishing a selection, and not the whole article? */
  const picking = () => !!host.editor() && !host.editor()!.state.selection.empty;
  const btn = (cls: string, label: string, onclick: any, off = false) => h<HTMLButtonElement>(`button.${cls}`, { type: 'button', onclick, disabled: off || !!busy }, label);
  const area = (label: string, rows: number, value: string, placeholder: string, on: (v: string) => void, help?: string) => h('label.field', {}, h('span', {}, label), h('textarea', { rows, value, placeholder, oninput: (e: Event) => on((e.target as HTMLTextAreaElement).value) }), help && h('small', {}, help));
  const source = (rows: number) => area('ข้อมูลที่มี', rows, text, 'วางโน้ต ข่าว บทสัมภาษณ์ หรือข้อความที่ถอดจากคลิป\nใส่ตัวเลข ชื่อคน และลิงก์ที่มาให้ครบ', (v) => { text = v; notes.set(host.slug(), v); }, 'AI ใช้เฉพาะข้อมูลตรงนี้ ข้อความนี้ไม่ขึ้นเว็บ และจำไว้ในเครื่องนี้เท่านั้น');
  const names = (k: string[]) => k.map((x) => NAMES[x]).join(', ');
  const oddNote = (o: string[]) => o.length > 0 && h('div.warn', {}, h('b', {}, `เลขที่ไม่มีในข้อมูล: ${o.slice(0, 12).join(', ')}`), h('small', {}, 'อาจเป็นเลขที่ AI คิดต่อหรือสมมติ เช็กก่อนเผยแพร่'));

  const views: Record<string, () => any[]> = {
    draft: () => [
      source(9),
      area('อยากได้แบบไหน (ไม่บังคับ)', 2, want, 'เช่น เน้นร้านเล็ก ไม่เกิน 800 คำ', (v) => { want = v; }),
      ideas.length > 0 && h('div.ai-ideas', { role: 'radiogroup', 'aria-label': 'มุมของบทความ' }, ideas.map((x, i) => h('label.ai-idea', {}, h('input', { type: 'radio', name: 'ai-idea', checked: i === pick, onchange: () => { pick = i; } }), h('span', {}, h('b', {}, x.head), h('small', {}, x.why), x.gap && h('small.ai-gap', {}, `ยังขาด: ${x.gap}`))))),
      h('div.row', {}, ideas.length ? [btn('primary', 'ร่างจากมุมนี้', write), btn('plain', 'ขอมุมอื่น', think)] : [btn('primary', 'คิดมุมให้เลือกก่อน', think), btn('plain', 'ร่างเลย', write)]),
      result && h('div.ai-done', {}, h('b', {}, 'ร่างแล้ว อ่านทวนทุกบรรทัดก่อนเผยแพร่'), result.filled.length > 0 && h('p', {}, `เติมช่องให้ด้วย: ${names(result.filled)}`),
        result.ask.length > 0 && [h('p', {}, h('b', {}, 'AI ถามกลับ')), h('ul', {}, result.ask.map((x) => h('li', {}, x)))], oddNote(result.odd),
        empty(host.data().torTake) && h('p', {}, '"มุมของต่อเพนกวิน" เว้นว่างไว้ ต้องเป็นความเห็นของต่อเอง'), btn('link', 'เอาของเดิมกลับมา', back)),
    ],
    polish: () => {
      const on = picking(), n = on ? parts(host.editor()!, true).length : 0, left = edits.filter((e) => !e.done), safe = left.filter((e) => !e.risky);
      return [
        h('p.ai-scope', {}, on ? h('b', {}, `จะเกลา ${n} ย่อหน้าที่เลือกไว้`) : h('b', {}, 'จะเกลาทั้งบทความ'), h('small', {}, on ? 'ถ้าอยากเกลาทั้งบทความ กดที่ว่างในบทความเพื่อเลิกเลือก' : 'ถ้าอยากเกลาบางส่วน ลากเลือกข้อความในบทความก่อน')),
        h('div.ai-how', { role: 'group', 'aria-label': 'เกลาแบบไหน' }, HOW.map(([k, l]) => h('button.plain.small', { type: 'button', 'aria-pressed': String(how === k), onclick: () => { how = how === k ? '' : k; draw(); } }, l))),
        area('สั่งเพิ่ม (ไม่บังคับ)', 2, polishAsk, 'เช่น เปิดเรื่องให้ดึงกว่านี้', (v) => { polishAsk = v; }),
        btn('primary', 'เกลาให้ดู', polish),
        looked && !edits.length && h('p.note', {}, 'AI ไม่เห็นจุดที่ต้องแก้'),
        edits.length > 0 && h('div.ai-edits', {}, h('div.row.between', {}, h('b', {}, left.length ? `เสนอแก้ ${left.length} จุด` : 'ดูครบทุกจุดแล้ว'), safe.length > 1 && btn('plain.small', `ใช้ทั้งหมด (${safe.length})`, () => use(safe))),
          edits.map((e) => h(`div.ai-edit${e.done ? '.done' : ''}`, {}, e.y && h('small', {}, e.y), diff(plain(e.x, e.italic), plain(e.z, e.italic)), e.risky && !e.done && h('small.ai-gap', {}, e.risky),
            e.done ? h('small', {}, { yes: 'ใช้แล้ว', no: 'ไม่ใช้', gone: 'ย่อหน้านี้ถูกแก้ไปแล้ว จึงไม่ได้ใส่ให้' }[e.done]) : h('div.row', {}, btn('plain.small', 'ใช้', () => use([e])), btn('link', 'ไม่ใช้', () => { e.done = 'no'; draw(); }), btn('link', 'ดูในบทความ', () => { const p = find(e); if (p) show(p.at, p.node.nodeSize); else { e.done = 'gone'; draw(); } }))))),
      ];
    },
    check: () => {
      const lack = Object.keys(NAMES).filter((k) => empty(host.data()[k]));
      return [
        h('h3', {}, 'เติมช่องรอบบทความ'), h('p.ai-text', {}, lack.length ? `ช่องที่ยังว่าง: ${names(lack)}` : 'ช่องครบแล้ว ขอหัวข้อแบบอื่นได้'),
        btn('primary', lack.length ? 'เติมช่องที่ว่างให้' : 'คิดหัวข้อให้ 3 แบบ', fillIn),
        filled && h('p.note', {}, filled.length ? `เติมแล้ว: ${names(filled)} ปิดแผงนี้แล้วอ่านทวนในช่องข้างบทความ` : 'ไม่มีช่องที่เติมเพิ่มได้จากบทความนี้'),
        titles.length > 0 && h('div.ai-titles', {}, h('b', {}, 'หัวข้อแบบอื่น'), titles.map((t) => h('div.row.between', {}, h('span', {}, t), btn('plain.small', 'ใช้', () => { host.put({ ...host.data(), title: t }); titles = titles.filter((x) => x !== t); draw(); })))),
        h('h3', {}, 'ตรวจกับข้อมูลต้นทาง'), source(4), btn('plain', 'ตรวจตัวเลขและข้อเท็จจริง', checkUp),
        fixes && [oddNote(odd), !fixes.length && h('p.note', {}, 'AI ไม่พบจุดที่ขัดกับข้อมูล แต่ยังต้องอ่านทวนเอง'), fixes.map((f) => h(`div.ai-edit${f.done ? '.done' : ''}`, {}, h('small', {}, f.y), f.z ? diff(f.x, f.z) : h('p.ai-diff', {}, h('del', {}, f.x)),
          f.done ? h('small', {}, 'แก้แล้ว') : h('div.row', {}, host.editor() && btn('plain.small', f.z ? 'แก้ตามนี้' : 'ตัดออก', () => repair(f)), host.editor() && btn('link', 'ดูในบทความ', () => { const s = spot(f.x); if (s) show(s.p.at, s.p.node.nodeSize); else toast('หาประโยคนี้ไม่เจอ อาจแก้ไปแล้ว'); }))))],
      ];
    },
  };
  function draw() {
    if (!open) return;
    const y = el.scrollTop, code = !host.editor(), was = document.activeElement as HTMLTextAreaElement | null, spotAt = was && el.contains(was) && was.tagName === 'TEXTAREA' ? { n: [...el.querySelectorAll('textarea')].indexOf(was), a: was.selectionStart, b: was.selectionEnd } : null;
    if (code && tab !== 'check') tab = 'check';
    el.replaceChildren(...[
      h('div.ai-head', {}, h('b', {}, 'ให้ AI ช่วย'), h('button.link', { type: 'button', onclick: () => toggle(false) }, 'ปิด')),
      code ? h('p.note', {}, 'บทความนี้แก้แบบโค้ด AI ร่างหรือเกลาให้ไม่ได้ แต่เติมช่องและตรวจข้อเท็จจริงได้')
        : h('div.tabs', { role: 'group' }, [['draft', 'ร่าง'], ['polish', 'เกลา'], ['check', 'เติมช่องและตรวจ']].map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(tab === k), onclick: () => { tab = k; draw(); } }, l))),
      busy && h('p.ai-busy', { role: 'status' }, busy),
      h('div.ai-body', {}, views[tab]()),
    ].filter(Boolean) as Node[]);
    el.scrollTop = y;
    if (spotAt && spotAt.n >= 0) { const t = el.querySelectorAll('textarea')[spotAt.n]; t?.focus({ preventScroll: true }); t?.setSelectionRange(spotAt.a, spotAt.b); }
  }
  let scope = '';
  const toggle = (on = !open, to = '') => { open = on; el.hidden = !on; document.body.classList.toggle('with-ai', on); if (!on) return; if (to) tab = to; else if (!result && !edits.length) tab = host.text().trim() ? 'polish' : 'draft'; draw(); };
  return {
    el, toggle,
    /** The selection moved: the "what will be polished" line follows it. */
    moved: () => { if (!open || tab !== 'polish' || busy) return; const k = picking() ? String(parts(host.editor()!, true).length) : ''; if (k !== scope) { scope = k; draw(); } },
    /** A new article got its address: its notes follow. */
    named: (slug: string) => { if (!text || notes.get(slug)) return; notes.set(slug, text); notes.set('new', ''); },
    stop: () => { gone = true; document.body.classList.remove('with-ai'); },
  };
}
