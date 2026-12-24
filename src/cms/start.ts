// "เขียนบทความใหม่": the writer chooses to write alone, to get help finding the story, or to have a first draft written.
import { categories } from '../data/categories';
import { call, type SitePost } from './api';
import { plant, type Ctx, type View } from './article';
import { h, job, toast } from './ui';

export type Way = 'plan' | 'draft';
interface Status { on: boolean; spent: number; cap: number }
interface Angle { title: string; angle: string; why: string; category: string; outline: string[] }
interface Plan { question: string; angles: Angle[]; numbers: { number: string; meaning: string }[]; missing: string[] }
interface Draft { title: string; category: string; body: string; torTake: string; checks: string[] }
export interface Fields { excerpt: string; metaTitle: string; metaDescription: string; whyItMatters: string; keyPoints: string[]; faq: { q: string; a: string }[]; actions: string[]; tags: string[] }

const SECRETS = 'https://supabase.com/dashboard/project/pqxbieixljqfqjhycmxw/functions/secrets';
const ENOUGH = 400; // same as the server: less than this is a topic, not material

/** Is the AI writer switched on? A server that does not know the question yet counts as off. */
export const aiStatus = (): Promise<Status> => call<Status>('ai_status').then((s) => ({ on: !!s.on, spent: Number(s.spent) || 0, cap: Number(s.cap) || 0 })).catch(() => ({ on: false, spent: 0, cap: 0 }));
export const askFields = async (title: string, text: string) => (await call<{ fields: Fields }>('ai_fields', { title, text })).fields;

const catLabel = Object.fromEntries(categories.map((c) => [c.slug, c.label]));

export async function startView(ctx: Ctx): Promise<HTMLElement> {
  const s = await aiStatus();
  const way = (href: string, name: string, what: string, when: string, on = true) => h(on ? 'a.way' : 'div.way.off', on ? { href } : { 'aria-disabled': 'true' }, h('b', {}, name), h('span', {}, what), h('small', {}, when));
  const admin = ctx.me.role === 'admin';
  return h('div.start', {},
    h('a.back', { href: '#/' }, '← บทความทั้งหมด'),
    h('h1', {}, 'อยากเริ่มแบบไหน'),
    h('div.ways', {},
      way('#/new', 'เขียนเอง', 'เปิดหน้าเปล่า เขียนหรือวางจาก Google Docs', 'มีเรื่องและโครงในหัวแล้ว'),
      way('#/ai/plan', 'ให้ AI ช่วยคิด', 'ได้มุมเล่า 3 แบบ โครงเรื่อง และข้อมูลที่ต้องหาเพิ่ม แล้วเขียนเอง', 'มีแค่หัวข้อ หรือยังไม่รู้จะเล่ายังไง', s.on),
      way('#/ai/draft', 'ให้ AI ร่างให้', 'ได้ร่างทั้งบทความพร้อมช่องสำหรับ Google แล้วคนตรวจและแก้', 'มีสคริปต์คลิปหรือโน้ตแล้ว', s.on)),
    h('p.hint', {}, s.on ? 'เปลี่ยนใจได้ตลอด ในหน้าเขียนมีปุ่มให้ AI เติมช่องที่ยังว่าง และทุกบทความต้องมีคนกดเผยแพร่เอง' : 'AI ยังไม่เปิดใช้งาน เขียนเองได้ตามปกติ'),
    !s.on && admin && h('div.note', {}, h('p', {}, 'เปิดใช้ AI: ใส่ Claude API key ในช่องชื่อ ANTHROPIC_API_KEY ที่ Supabase'), h('div.row', {}, h('a.button.plain.small', { href: SECRETS, target: '_blank', rel: 'noopener' }, 'เปิดหน้าใส่ key'))),
    s.on && admin && h('p.hint', {}, `เดือนนี้ใช้ AI ไป $${s.spent.toFixed(2)} จากเพดาน $${s.cap}`));
}

/** The site's articles that share most wording with the material, for links that really exist. */
export function related(posts: SitePost[], text: string) {
  const grams = (s: string) => { const t = s.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, ''); const out = new Set<string>(); for (let i = 0; i + 5 <= t.length; i++) out.add(t.slice(i, i + 5)); return out; };
  const all = grams(text);
  return posts.filter((p) => !p.draft).map((p) => { const g = grams(p.title); let n = 0; g.forEach((x) => { if (all.has(x)) n++; }); return { p, n: n / Math.sqrt(g.size || 1) }; })
    .filter((x) => x.n > 0.6).sort((a, b) => b.n - a.n).slice(0, 25).map(({ p }) => ({ title: p.title, url: p.url }));
}

const BOX = 'tp-admin-ai';
interface Input { source: string; clip: string; focus: string; sponsored: boolean; sponsor: string }
const recall = (): Input => { const none = { source: '', clip: '', focus: '', sponsored: false, sponsor: '' }; try { return { ...none, ...JSON.parse(localStorage.getItem(BOX) ?? '{}') }; } catch { return none; } };
const clipId = (s: string) => s.match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/)([\w-]{11})/)?.[1];

export async function aiView(ctx: Ctx, first: Way): Promise<View> {
  const s = await aiStatus();
  if (!s.on) throw new Error('AI ยังไม่เปิดใช้งาน เขียนเองได้ตามปกติ');
  let way = first, gone = false, clock = 0;
  const input = recall();
  const keep = () => { try { localStorage.setItem(BOX, JSON.stringify(input)); } catch { /* full or blocked: the page still has it */ } };
  const el = h('div.ai-page');

  /** Shows that something is happening; it can take two minutes. */
  const wait = async <T,>(steps: string, run: () => Promise<T>): Promise<T> => {
    const time = h('span'), what = h('b', {}, steps), t0 = Date.now();
    const tick = () => { const n = Math.floor((Date.now() - t0) / 1000); time.textContent = n < 60 ? `${n} วินาที` : `${Math.floor(n / 60)} นาที ${n % 60} วินาที`; };
    const box = h('div.ai-wait', { role: 'status' }, what, time, h('small', {}, 'ปกติไม่เกิน 2 นาที เปิดหน้านี้ค้างไว้ ข้อมูลที่ใส่เก็บอยู่ในเครื่องนี้แล้ว'));
    const before = [...el.childNodes];
    el.replaceChildren(box); tick(); clock = window.setInterval(tick, 1000);
    try { return await run(); } catch (e) { if (!gone) el.replaceChildren(...before); throw e; } finally { clearInterval(clock); }
  };
  const sent = (angle = '') => ({ source: input.source.trim(), focus: input.focus.trim(), sponsor: input.sponsored ? input.sponsor.trim() || 'ไม่ได้ระบุชื่อ' : '', related: related(ctx.posts, `${input.source} ${input.focus}`), angle });
  const extras = () => {
    const id = clipId(input.clip);
    const url = id && `https://www.youtube.com/watch?v=${id}`;
    return { ...(url ? { youtubeUrl: url, sources: [{ label: 'คลิปต้นฉบับบน YouTube', url }] } : {}), ...(input.sponsored ? { isSponsored: true, ...(input.sponsor.trim() ? { sponsorName: input.sponsor.trim() } : {}) } : {}) };
  };
  const open = (data: Record<string, any>, body: string, mode: Way, checks: string[]) => {
    if (gone) return; // they went elsewhere while it was working
    plant({ data: { author: 'torpenguin', ...extras(), ...data }, body, ai: { mode, checks: checks.map((t) => ({ t, done: false })) } });
    ctx.go('#/new');
  };

  const draft = async (angle?: Angle) => {
    const { d, f } = await wait('กำลังอ่านต้นฉบับและร่างบทความ', async () => {
      const { draft: d } = await call<{ draft: Draft }>('ai_draft', sent(angle && `${angle.title}\n${angle.angle}\n${angle.outline.map((o) => `- ${o}`).join('\n')}`));
      if (gone) return { d, f: null };
      el.querySelector('.ai-wait b')!.textContent = 'ร่างเสร็จแล้ว กำลังเติมเกริ่น สรุป และช่องสำหรับ Google';
      return { d, f: await askFields(d.title, d.body).catch(() => null) };
    });
    if (!f && !gone) toast('ร่างเสร็จแล้ว แต่เติมช่องด้านขวาไม่สำเร็จ กด "ให้ AI เติมช่องที่ว่าง" ได้ในหน้าเขียน', true);
    const { torTake, title, category } = d;
    open({ title, category, ...(torTake ? { torTake } : {}), ...filled(f) }, d.body, 'draft', [...d.checks, 'อ่านทั้งบทความเทียบกับต้นฉบับแล้ว']);
  };

  const plan = async () => {
    const { plan: p } = await wait('กำลังหามุมเล่าเรื่อง', () => call<{ plan: Plan }>('ai_plan', sent()));
    if (gone) return;
    const enough = input.source.trim().length >= ENOUGH;
    el.replaceChildren(...[
      h('button.link.back', { type: 'button', onclick: form }, '← แก้ข้อมูล'),
      h('h1', {}, 'เลือกมุมที่อยากเล่า'),
      h('p.lead', {}, 'คำถามที่เจ้าของร้านน่าจะค้นหา: ', h('b', {}, p.question)),
      h('div.angles', {}, p.angles.map((a) => h('section.angle', {},
        h('small', {}, catLabel[a.category]), h('h2', {}, a.title), h('p', {}, a.angle), h('p.why', {}, a.why),
        h('ol', {}, a.outline.map((o) => h('li', {}, o))),
        h('div.row', {},
          h('button.primary', { type: 'button', onclick: () => open({ title: a.title, category: a.category }, a.outline.map((o) => `## ${o}`).join('\n\n'), 'plan', p.missing) }, 'เขียนเองจากโครงนี้'),
          enough && h('button.plain', { type: 'button', onclick: job(() => draft(a)) }, 'ให้ AI ร่างต่อ'))))),
      h('div.two-notes', {},
        p.missing.length > 0 && h('section', {}, h('h2', {}, 'ต้องหาเพิ่มก่อนเขียน'), h('ul', {}, p.missing.map((x) => h('li', {}, x)))),
        p.numbers.length > 0 && h('section', {}, h('h2', {}, 'ตัวเลขที่ใช้ได้'), h('ul', {}, p.numbers.map((n) => h('li', {}, h('b', {}, n.number), ` ${n.meaning}`))))),
      !enough && h('p.hint', {}, 'ให้ AI ร่างต่อได้เมื่อมีสคริปต์หรือโน้ต ถ้ามีแค่หัวข้อ AI จะต้องแต่งข้อมูลเอง'),
    ].filter(Boolean) as Node[]);
    scrollTo(0, 0);
  };

  const form = () => {
    const size = h('small'), go = h<HTMLButtonElement>('button.primary', { type: 'submit' });
    const paint = () => {
      const n = input.source.trim().length, least = way === 'draft' ? ENOUGH : 5;
      go.textContent = way === 'draft' ? 'ร่างบทความ' : 'ช่วยคิดมุมเล่า';
      size.textContent = way === 'draft' && n < ENOUGH ? `${n.toLocaleString('th-TH')} ตัวอักษร ต้องมีอย่างน้อย ${ENOUGH} ถ้ามีแค่หัวข้อ เลือก "ช่วยคิด" ก่อน` : `${n.toLocaleString('th-TH')} ตัวอักษร`;
      size.className = n && n < least ? 'count off' : 'count';
      go.disabled = n < least;
    };
    const tab = (w: Way, label: string) => h('button', { type: 'button', 'aria-pressed': String(way === w), onclick: () => { way = w; form(); } }, label);
    const source = h<HTMLTextAreaElement>('textarea', { rows: 14, value: input.source, placeholder: way === 'draft' ? 'วางสคริปต์คลิป บทสัมภาษณ์ หรือโน้ต' : 'หัวข้อ โน้ตสั้น ๆ หรือสคริปต์คลิป', oninput: () => { input.source = source.value; keep(); paint(); } });
    const sponsorRow = h('label.field', { hidden: !input.sponsored }, h('span', {}, 'ชื่อผู้สนับสนุน'), h('input', { value: input.sponsor, oninput: (e: Event) => { input.sponsor = (e.target as HTMLInputElement).value; keep(); } }));
    el.replaceChildren(
      h('a.back', { href: '#/start' }, '← เลือกวิธีเริ่ม'),
      h('div.list-head', {}, h('h1', {}, way === 'draft' ? 'ให้ AI ร่างให้' : 'ให้ AI ช่วยคิด'), h('div.tabs', {}, tab('plan', 'ช่วยคิด'), tab('draft', 'ร่างให้'))),
      h('form.ai-form', { onsubmit: job(() => (way === 'draft' ? draft() : plan())) },
        h('label.field', {}, h('span', {}, way === 'draft' ? 'สคริปต์หรือโน้ต' : 'หัวข้อ โน้ต หรือสคริปต์'), source, size),
        h('label.field', {}, h('span', {}, 'อยากเน้นเรื่องไหน (ไม่บังคับ)'), h('input', { value: input.focus, placeholder: 'เช่น เจ้าของร้านที่กำลังจะเปิดสาขา 2', oninput: (e: Event) => { input.focus = (e.target as HTMLInputElement).value; keep(); } })),
        h('label.field', {}, h('span', {}, 'ลิงก์คลิป YouTube (ไม่บังคับ)'), h('input', { value: input.clip, placeholder: 'https://www.youtube.com/watch?v=…', oninput: (e: Event) => { input.clip = (e.target as HTMLInputElement).value; keep(); } }), h('small', {}, 'ใส่คลิปไว้ท้ายบทความให้ แต่ AI อ่านจากลิงก์ไม่ได้ ให้เปิดคลิป กด "แสดงข้อความถอดเสียง" แล้วคัดลอกมาวางด้านบน')),
        h('label.check', {}, h('input', { type: 'checkbox', checked: input.sponsored, onchange: (e: Event) => { input.sponsored = (e.target as HTMLInputElement).checked; sponsorRow.hidden = !input.sponsored; keep(); } }), h('span', {}, 'เป็นเนื้อหาสนับสนุน')), sponsorRow,
        h('div.row', {}, go, (input.source || input.focus || input.clip) && h('button.link', { type: 'button', onclick: () => { Object.assign(input, { source: '', clip: '', focus: '', sponsored: false, sponsor: '' }); keep(); form(); } }, 'ล้างข้อมูล'))));
    paint();
  };
  form();
  return { el, leave: () => true, destroy: () => { gone = true; clearInterval(clock); } };
}

/** Only what came back with something in it, so empty boxes stay empty. */
export const filled = (f: Fields | null): Partial<Fields> => (f ? Object.fromEntries(Object.entries(f).filter(([, v]) => v?.length)) : {});
