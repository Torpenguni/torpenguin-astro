// torpenguin.com/admin: log in, choose a brand, list of articles, writing screen, team.
// Addresses: #/<brand>/… for one brand, #/all for all of them together.
import { call, db, members, myself, Offline, rows, sitePosts, useBrand, type Me, type Row, type SitePost } from './api';
import { BRANDS, type Brand } from './brands';
import { articleView, isOpen, onTheWay, type Ctx, type View } from './article';
import { header, last, mine } from './head';
import { overview } from './overview';
import { peopleView } from './people';
import { helpView } from './help';
import { ask, h, job, toast } from './ui';

const root = document.getElementById('app')!;
let me: Me | null = null;
let brand: Brand = BRANDS[0];
const role = () => me!.roles[brand.id]!;
let posts: SitePost[] = [];
let list: Row[] = [];
let view: Omit<View, 'el'> | null = null;
let current = '';
let filter = { q: '', cat: '', tab: 'all', show: 40 };

const screen = (...kids: any[]) => root.replaceChildren(h('div.door', {}, h('img', { src: '/penguin.png', alt: '', width: 64, height: 64 }), ...kids));
const passwordField = (name: string, label: string, auto: string) => h('label.field', {}, h('span', {}, label), h('input', { type: 'password', name, autocomplete: auto, required: true, minLength: auto === 'new-password' ? 10 : 1, maxLength: 72 }));

function loginScreen(email = '') {
  const form = h<HTMLFormElement>('form', { onsubmit: job(async () => {
    const f = new FormData(form);
    const { error } = await db.auth.signInWithPassword({ email: String(f.get('email')).trim(), password: String(f.get('password')) });
    if (error) throw new Error(error.status === 429 ? 'ลองหลายครั้งเกินไป รอสักครู่แล้วลองใหม่' : error.code === 'invalid_credentials' || error.code === 'user_banned' ? 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' : 'เข้าสู่ระบบไม่ได้ ลองใหม่อีกครั้ง');
    await start();
  }) },
  h('label.field', {}, h('span', {}, 'อีเมล'), h('input', { type: 'email', name: 'email', value: email, autocomplete: 'username', required: true })),
  passwordField('password', 'รหัสผ่าน', 'current-password'),
  h('button.primary', { type: 'submit' }, 'เข้าสู่ระบบ'));
  screen(h('h1', {}, 'หลังบ้าน'), form, h('p.hint', {}, h('button.link', { type: 'button', onclick: () => forgotScreen(String(new FormData(form).get('email') ?? '')) }, 'ลืมรหัสผ่าน')));
}

function forgotScreen(email = '') {
  const back = () => h('p.hint', {}, h('button.link', { type: 'button', onclick: () => loginScreen(email) }, '← กลับไปเข้าสู่ระบบ'));
  const form = h<HTMLFormElement>('form', { onsubmit: job(async () => {
    email = String(new FormData(form).get('email')).trim();
    await call('forgot', { email });
    screen(h('h1', {}, 'เช็กอีเมล'), h('p', {}, `ถ้า ${email} อยู่ในทีม จะได้ลิงก์ยืนยันตัวตนในไม่กี่นาที กดลิงก์นั้นเพื่อตั้งรหัสใหม่ ลิงก์ใช้ได้ 1 ชั่วโมง`), h('p', {}, 'ไม่เจอเมล ให้ดูในกล่องสแปมด้วย'), back());
  }) },
  h('label.field', {}, h('span', {}, 'อีเมล'), h('input', { type: 'email', name: 'email', value: email, autocomplete: 'username', required: true })),
  h('button.primary', { type: 'submit' }, 'ส่งลิงก์ยืนยันตัวตน'));
  screen(h('h1', {}, 'ลืมรหัสผ่าน'), h('p', {}, 'เราจะส่งลิงก์ไปที่อีเมล เพื่อยืนยันว่าเป็นคุณก่อนตั้งรหัสใหม่'), form, back());
}

async function inviteScreen(token: string) {
  screen(h('p', {}, 'กำลังเปิดลิงก์'));
  let who: { email: string; name: string };
  try { who = (await call('peek', { token })).invite; } catch (e) { screen(h('h1', {}, 'เปิดลิงก์ไม่ได้'), h('p', {}, (e as Error).message), h('a.link', { href: '#/' }, 'ไปหน้าเข้าสู่ระบบ')); return; }
  const form = h<HTMLFormElement>('form', { onsubmit: job(async () => {
    const f = new FormData(form); const p = String(f.get('p1'));
    if (p !== f.get('p2')) throw new Error('รหัสผ่านสองช่องไม่ตรงกัน');
    await db.auth.signOut({ scope: 'local' });
    await call('accept', { token, password: p });
    history.replaceState(null, '', '#/');
    const { error } = await db.auth.signInWithPassword({ email: who.email, password: p });
    if (error) { loginScreen(who.email); toast('ตั้งรหัสแล้ว เข้าสู่ระบบได้เลย'); return; }
    await start();
  }) },
  h('label.field', {}, h('span', {}, 'อีเมล'), h('input', { type: 'email', value: who.email, autocomplete: 'username', readOnly: true })),
  passwordField('p1', 'รหัสผ่านใหม่ (10 ตัวขึ้นไป)', 'new-password'), passwordField('p2', 'พิมพ์รหัสผ่านอีกครั้ง', 'new-password'),
  h('button.primary', { type: 'submit' }, 'ตั้งรหัสและเข้าใช้งาน'));
  screen(h('h1', {}, `สวัสดี ${who.name}`), h('p', {}, 'ตั้งรหัสผ่านสำหรับเข้าหลังบ้าน ใช้รหัสเดียวได้ทุกแบรนด์ที่คุณมีสิทธิ์'), form);
}

const reload = async () => { [posts, list] = await Promise.all([sitePosts(), rows()]); };
const to = (path: string) => `#/${brand.id}${path}`;
const go = (path: string) => { const hash = to(path); if (location.hash === hash) route(); else location.hash = hash; };
const ctx = (): Ctx => ({ brand, me: { user_id: me!.user_id, name: me!.name, role: role() }, posts, rows: list, reload, go, to, at: (hash) => { current = hash; } });

const logout = job(async () => { if (view && !view.leave() && !(await view.flush?.()) && !(await sure())) return; view?.destroy(); view = null; me = null; await db.auth.signOut({ scope: 'local' }); loginScreen(); });
/** `tab`: the screen's path, or null for the overview of all brands. */
function shell(tab: string | null, body: Node) {
  document.documentElement.dataset.brand = tab === null ? '' : brand.id;
  root.replaceChildren(header(me!, tab === null ? null : brand, tab ?? '', logout), h('main.page', {}, body));
}
const sure = () => ask('ยังไม่ได้บันทึก', { text: 'ถ้าออกตอนนี้ ส่วนที่แก้จะค้างอยู่ในเครื่องนี้เท่านั้น', ok: 'ออกโดยไม่บันทึก', cancel: 'กลับไปบันทึก' });

interface Item { slug: string; title: string; cat: string; about: string; date: string; image?: string; state: [string, string]; tab: string; by?: string; sort: string }
function items(): Item[] {
  const bySlug = new Map(list.filter((r) => !r.slug.startsWith('@')).map((r) => [r.slug, r]));
  const site = new Map(posts.map((p) => [p.slug, p]));
  const make = (slug: string): Item | null => {
    const s = site.get(slug), r = bySlug.get(slug);
    const open = isOpen(r, s);
    if (!s && !open) return null; // sent, then removed from the site in code
    let state: [string, string] = s?.draft ? ['ซ่อนอยู่', 'grey'] : ['อยู่บนเว็บ', 'live'], tab = 'live';
    if (open) {
      tab = 'work';
      if (r!.status === 'failed') state = ['ขึ้นเว็บไม่สำเร็จ', 'bad'];
      else if (onTheWay(r!, s)) state = ['กำลังขึ้นเว็บ', 'wait'];
      else if (r!.status === 'queued' && Date.now() - Math.max(+new Date(r!.publish_at!), +new Date(r!.updated_at)) > 30 * 60e3) state = ['รอนานผิดปกติ', 'bad'];
      else if (r!.status === 'queued') state = +new Date(r!.publish_at!) > Date.now() ? [`ตั้งเวลา ${new Date(r!.publish_at!).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`, 'wait'] : ['รอขึ้นเว็บ', 'wait'];
      else state = s ? ['มีฉบับแก้ค้างอยู่', 'draft'] : ['ฉบับร่าง', 'draft'];
    }
    return { slug, ...brand.item(open ? { data: r!.data } : { post: s }), state, tab, by: open ? r!.updated_by_name ?? undefined : undefined, sort: open ? r!.updated_at : '' };
  };
  const all = [...new Set([...bySlug.keys(), ...site.keys()])].map(make).filter(Boolean) as Item[];
  // Work in progress first, newest edit on top; then the site's articles by date.
  return all.sort((a, b) => b.sort.localeCompare(a.sort) || b.date.localeCompare(a.date));
}
const day = (d: string) => (d ? new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit', timeZone: 'UTC' }) : 'ยังไม่กำหนดวัน');

function listView() {
  const all = items();
  const box = h('div.items'), count = h('p.count-line');
  const norm = (s: string) => s.toLowerCase().normalize('NFC');
  const draw = () => {
    const q = norm(filter.q.trim());
    const hit = all.filter((i) => (filter.tab === 'all' || i.tab === filter.tab) && (!filter.cat || i.cat === filter.cat) && (!q || norm(i.title).includes(q) || norm(i.slug).includes(q)));
    count.textContent = `${hit.length.toLocaleString('th-TH')} บทความ`;
    box.replaceChildren(...hit.slice(0, filter.show).map((i) => h('a.item', { href: to(`/post/${encodeURIComponent(i.slug)}`) },
      i.image ? h('img', { src: brand.pic(i.image), alt: '', loading: 'lazy' }) : h('span.noimg'),
      h('span.item-main', {}, h('b', {}, i.title), h('small', {}, [i.about, day(i.date), i.by && `แก้โดย ${i.by}`].filter(Boolean).join(' · '))),
      h(`span.chip.${i.state[1]}`, {}, i.state[0]))),
      ...(hit.length > filter.show ? [h('button.plain', { type: 'button', onclick: () => { filter.show += 40; draw(); } }, 'แสดงเพิ่ม')] : []),
      ...(hit.length ? [] : [h('p.none', {}, filter.tab === 'work' && !q && !filter.cat ? 'ไม่มีงานค้าง' : 'ไม่พบบทความที่ค้นหา')]));
  };
  const work = all.filter((i) => i.tab === 'work').length;
  const tabs = [['all', 'ทั้งหมด'], ['work', `กำลังทำ${work ? ` (${work})` : ''}`], ['live', 'อยู่บนเว็บ']].map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(filter.tab === k), onclick: (e: Event) => { filter.tab = k; filter.show = 40; tabs.forEach((t) => t.setAttribute('aria-pressed', String(t === e.currentTarget))); draw(); } }, l));
  shell('/', h('div', {},
    h('div.list-head', {}, h('h1', {}, 'บทความ'), h('a.button.primary', { href: to('/new') }, 'เขียนบทความใหม่')),
    h('div.filters', {}, h('div.tabs', {}, tabs),
      h('input', { type: 'search', value: filter.q, placeholder: 'ค้นหาหัวข้อ', 'aria-label': 'ค้นหาหัวข้อ', oninput: (e: Event) => { filter.q = (e.target as HTMLInputElement).value; filter.show = 40; draw(); } }),
      h('select', { 'aria-label': 'หมวด', onchange: (e: Event) => { filter.cat = (e.target as HTMLSelectElement).value; filter.show = 40; draw(); } }, h('option', { value: '' }, 'ทุกหมวด'), brand.cats.map(([k, l]) => h('option', { value: k, selected: filter.cat === k }, l)))),
    setupNote(), count, box));
  draw();
}

/** Tells admins, in the list, what still has to be set up for publishing and e-mail to work. */
type Health = { publish: 'ok' | 'missing' | 'refused' | 'unknown'; mail: boolean };
const health: Partial<Record<Brand['id'], Health>> = {};
function setupNote() {
  const box = h('div'), b = brand;
  const draw = () => {
    const now = health[b.id]!;
    if (now.publish === 'missing' || now.publish === 'refused') box.append(h('div.warn.setup', {}, h('p', {}, h('b', {}, now.publish === 'missing' ? 'บทความยังขึ้นเว็บทันทีไม่ได้ ' : 'รหัส GitHub ใช้กับเว็บนี้ไม่ได้หรือหมดอายุ '), `กดเผยแพร่แล้วอาจต้องรอหลายชั่วโมง ${b.publishHelp.text}`),
      h('div.row', {}, b.publishHelp.links.map(([label, href]) => h('a.button.plain.small', { href, target: '_blank', rel: 'noopener' }, label)))));
    if (!now.mail) box.append(h('p.setup-small', {}, 'ยังเพิ่มคนใหม่เข้าทีมไม่ได้ เพราะระบบยังส่งอีเมลยืนยันไม่ได้ ต้องใส่รหัส Resend ชื่อ RESEND_API_KEY ก่อน'));
  };
  if (role() === 'admin') { if (health[b.id]) draw(); else call<Health>('health').then((r) => { health[b.id] = r; draw(); }).catch(() => { /* only a hint: the list works without it */ }); }
  return box;
}

const showLink = (token: string, name: string) => {
  const url = `${location.origin}/admin#invite=${token}`;
  return ask(`ส่งลิงก์นี้ให้ ${name}`, { text: [h('p', {}, 'ใช้ตั้งรหัสผ่านได้ครั้งเดียว ภายใน 7 วัน ใครมีลิงก์นี้ก็ตั้งรหัสได้ ส่งให้เจ้าตัวโดยตรง'), h('input.copy', { value: url, readOnly: true, 'aria-label': 'ลิงก์', onfocus: (e: Event) => (e.target as HTMLInputElement).select() })], ok: 'คัดลอกลิงก์', cancel: 'ปิด' })
    .then(async (v) => { if (v) { try { await navigator.clipboard.writeText(url); toast('คัดลอกแล้ว วางส่งใน LINE ได้เลย'); } catch { toast('คัดลอกเองไม่ได้ เปิดลิงก์ใหม่แล้วกดค้างเพื่อคัดลอก', true); } } });
};
async function teamView() {
  const team = await members();
  const ROLES: [string, string][] = [['editor', 'Editor: ทำบทความและโพสต์'], ['lead', 'หัวหน้าทีม: อนุมัติโพสต์ของคนอื่น'], ['admin', 'แอดมิน: ดูทุกงาน จัดการทีม']];
  const NAME: Record<string, string> = { editor: 'Editor', lead: 'หัวหน้าทีม', admin: 'แอดมิน' };
  const again = async () => { await teamView(); };
  shell('/team', h('div', {},
    h('div.list-head', {}, h('h1', {}, `ทีม ${brand.name}`), h('button.primary', { type: 'button', onclick: job(async () => {
      const v = await ask(`เพิ่มคนในทีม ${brand.name}`, { fields: [{ name: 'name', label: 'ชื่อ' }, { name: 'email', label: 'อีเมล', type: 'email' }, { name: 'role', label: 'สิทธิ์', options: ROLES, value: 'editor' }], ok: 'เชิญเข้าทีม' });
      if (!v) return;
      const r = await call<{ added?: boolean; name?: string }>('invite', v);
      if (r.added) { toast(`${r.name} มีบัญชีอยู่แล้ว เข้า ${brand.name} ได้เลยด้วยรหัสเดิม`); await again(); return; }
      toast(`ส่งอีเมลยืนยันไปที่ ${v.email} แล้ว เข้าได้เมื่อกดลิงก์ในอีเมล`);
    }) }, 'เพิ่มคน')),
    h('div.items', {}, team.map((m) => h(`div.item.person${m.active ? '' : '.off'}`, {},
      h('span.item-main', {}, h('b', {}, m.name), h('small', {}, m.email)),
      h(`span.chip.${m.active ? (m.role === 'admin' ? 'live' : m.role === 'lead' ? 'draft' : 'grey') : 'bad'}`, {}, m.active ? NAME[m.role] : 'ปิดอยู่'),
      m.user_id === me!.user_id ? h('small.self', {}, 'คุณ') : h('span.row', {},
        m.active && h('button.link', { type: 'button', onclick: job(async () => { showLink((await call('reset', { user_id: m.user_id })).token, m.name); }) }, 'ลิงก์ตั้งรหัสใหม่'),
        m.active && h('button.link', { type: 'button', onclick: job(async () => { const v = await ask(`เปลี่ยนสิทธิ์ของ ${m.name}`, { fields: [{ name: 'role', label: 'สิทธิ์', options: ROLES, value: m.role }], ok: 'เปลี่ยน' }); if (v && v.role !== m.role) { await call('member', { user_id: m.user_id, role: v.role }); await again(); } }) }, 'เปลี่ยนสิทธิ์'),
        h(`button.link${m.active ? '.red' : ''}`, { type: 'button', onclick: job(async () => { if (!m.active || await ask(`ปิดสิทธิ์ ${m.name}`, { text: `จะเข้า ${brand.name} ไม่ได้ทันที แบรนด์อื่นไม่เปลี่ยน งานที่ทำไว้ยังอยู่ เปิดกลับได้ทีหลัง`, ok: 'ปิดสิทธิ์', danger: true })) { await call('member', { user_id: m.user_id, active: !m.active }); await again(); } }) }, m.active ? 'ปิดสิทธิ์' : 'เปิดสิทธิ์อีกครั้ง')))))));
}

let turn = 0;
/** After a lost connection: try again by itself, unless they have moved on. */
const whenBack = (mine: number) => { setTimeout(() => { if (mine === turn) { if (document.hidden) whenBack(mine); else route(); } }, 5000); };
async function route() {
  const hash = location.hash || '#/';
  const token = hash.match(/^#invite=([\w-]+)$/)?.[1];
  if (token) { view?.destroy(); view = null; await inviteScreen(token); return; }
  if (!me) return start();
  if (hash === '#/social') { location.replace('/admin/social'); return; } // sent here to log in
  const all = mine(me), known = BRANDS.find((b) => hash === `#/${b.id}` || hash.startsWith(`#/${b.id}/`));
  if (hash !== '#/all' && !known) {
    // No brand in the address: the one used last, or the overview. Links from before there were brands belong to Torpenguin.
    const old = hash.length > 2 && all.find((b) => b.id === 'torpenguin'), b = old || all.find((x) => x.id === last.get()) || (all.length > 1 ? null : all[0]);
    location.replace(b ? `#/${b.id}${hash.slice(1)}` : '#/all'); return;
  }
  if (view && !view.leave() && hash !== current) {
    history.replaceState(null, '', current); // stay until they decide
    if (!(await view.flush?.()) && !(await sure())) return;
    history.replaceState(null, '', hash);
  }
  const turned = ++turn;
  view?.destroy(); view = null; current = hash;
  const next = known && all.find((b) => b === known);
  if (known && !next) { location.replace('#/all'); toast(`บัญชีนี้ไม่มีสิทธิ์ใน ${known.name}`, true); return; }
  if (next && next !== brand) { posts = []; list = []; filter = { q: '', cat: '', tab: 'all', show: 40 }; }
  if (next) { brand = next; useBrand(next); last.set(next.id); }
  const path = next ? hash.slice(next.id.length + 2) || '/' : null;
  try {
    const slug = path?.match(/^\/post\/(.+)$/)?.[1], wish = path?.match(/^\/new\/([\w-]+)$/)?.[1], extra = brand.extra.find((x) => x.path === path), admin = path !== null && role() === 'admin';
    const wait = (tab: string | null, text = 'กำลังโหลด') => shell(tab, h('p.none', {}, text));
    if (path === null) { if (all.length < 2) { location.replace(`#/${all[0].id}/`); return; } wait(null); const el = await overview(me); if (turned === turn) shell(null, el); }
    else if (slug || wish || path === '/new') {
      wait('/', 'กำลังเปิดบทความ');
      if (slug || !posts.length) await reload();
      const v = await articleView(ctx(), slug ? decodeURIComponent(slug) : null, wish);
      if (turned !== turn) { v.destroy(); return; }
      view = v; shell('/', v.el);
    } else if (extra) {
      wait(extra.path);
      const v = await extra.open(ctx());
      if (turned !== turn) { if (!(v instanceof HTMLElement)) v.destroy(); return; }
      if (v instanceof HTMLElement) shell(extra.path, v); else { view = v; shell(extra.path, v.el); }
    } else if (path === '/people' && admin) { wait('/people'); const el = await peopleView(brand); if (turned === turn) shell('/people', el); }
    else if (path === '/help') shell('/help', helpView(brand, all.length > 1, to('/new')));
    else if (path === '/team' && admin) await teamView();
    else { await reload(); if (turned === turn) listView(); }
  } catch (e) {
    if (turned !== turn) return;
    shell(path === null ? null : '/', h('div.none', {}, h('p', {}, (e as Error).message), h('div.row', {}, h('button.primary', { type: 'button', onclick: () => route() }, 'ลองใหม่'), path !== '/' && path !== null && h('a.link', { href: to('/') }, 'กลับหน้ารายการ'))));
    if (e instanceof Offline) whenBack(turned);
  }
  scrollTo(0, 0);
}

async function start() {
  const noLine = () => { screen(h('p', {}, 'ต่ออินเทอร์เน็ตไม่ได้ กำลังลองใหม่ให้'), h('button.primary', { type: 'button', onclick: () => location.reload() }, 'ลองใหม่')); setTimeout(() => { if (!me) start(); }, 5000); };
  const { data, error: noSession } = await db.auth.getSession();
  // Renewing the login failed for lack of a connection: they are still logged in, so do not ask for the password.
  if (!data.session && noSession?.name === 'AuthRetryableFetchError') return noLine();
  if (!data.session) return loginScreen();
  const { data: m, error } = await myself(data.session.user.id).catch((error) => ({ data: null, error }));
  if (error instanceof Offline) return noLine();
  if (error) { screen(h('p', {}, 'ต่อระบบไม่ได้'), h('button.primary', { type: 'button', onclick: () => location.reload() }, 'ลองใหม่')); return; }
  if (!m) { await db.auth.signOut({ scope: 'local' }); loginScreen(); toast('บัญชีนี้ไม่มีสิทธิ์เข้าหลังบ้าน', true); return; }
  me = m;
  await route();
}

addEventListener('hashchange', route);
// Statuses move on by themselves while articles are being sent.
setInterval(async () => {
  if (!me || document.hidden || view || location.hash !== to('/') || !items().some((i) => i.state[1] === 'wait')) return;
  const then = turn;
  try { await reload(); if (then === turn && !document.querySelector('dialog') && !(document.activeElement instanceof HTMLInputElement)) listView(); } catch { /* try again next time */ }
}, 30000);
route();
