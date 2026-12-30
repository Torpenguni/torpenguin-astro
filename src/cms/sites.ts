// The brands this back office works for. Each has its own posts, articles, AI instructions and people; nothing is shared between them.
// The server keeps the same list (supabase/functions/cms/sites.ts) and is the one that enforces who sees what.
export interface Site {
  id: string; n: string; host: string; about: string; color: string; ink: string;
  /** How an approved article reaches the website. */
  route: 'own' | 'queue' | 'pull' | 'none'; how: string;
}
export const SITES: Site[] = [
  { id: 'torpenguin', n: 'Torpenguin', host: 'torpenguin.com', about: 'เจ้าของร้านอาหารในไทย', color: '#fcc917', ink: '#111', route: 'own', how: '' },
  { id: 'spoonasia', n: 'SpoonAsia', host: 'spoonasia.com', about: 'แบรนด์และนักลงทุนต่างชาติ ภาษาอังกฤษทั้งหมด', color: '#c4161c', ink: '#fff', route: 'queue', how: 'อนุมัติแล้วเข้าคิวขึ้นเว็บ SpoonAsia เอง ปกติไม่เกิน 10 นาที' },
  { id: 'restech', n: 'Restech', host: 'restechexpo.com', about: 'คนทำร้านที่กำลังเลือกซื้ออุปกรณ์และวัตถุดิบ', color: '#e85a17', ink: '#fff', route: 'none', how: 'เว็บ Restech ยังไม่มีหน้าบทความ เขียนและอนุมัติเก็บไว้ก่อนได้' },
  { id: 'cafcon', n: 'Cafcon', host: 'cafcon.co', about: 'คนมีคาเฟ่ และคนกำลังจะเปิด', color: '#0a4fd6', ink: '#fff', route: 'pull', how: 'อนุมัติแล้วระบบเปิดคำขอแก้เว็บใน GitHub ทีมกด Merge แล้วบทความจึงขึ้นเว็บ' },
];
export const siteOf = (id?: string | null): Site => SITES.find((s) => s.id === id) ?? SITES[0];
type Who = { role: string; sites?: string[] | null };
/** Admins work on every brand. Everyone else only on the ones they were given; Torpenguin, for people who joined before there were four. */
export const sitesOf = (m: Who): Site[] => m.role === 'admin' ? SITES : SITES.filter((s) => (m.sites ?? ['torpenguin']).includes(s.id));

const KEY = 'tp-site';
let now: string | null = null;
const kept = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
/** The brand on screen: the one in the address, else the last one used, else the first this person has. */
export function current(m: Who): Site {
  const mine = sitesOf(m), ask = new URLSearchParams(location.search).get('site');
  return mine.find((s) => s.id === now) ?? mine.find((s) => s.id === ask) ?? mine.find((s) => s.id === kept()) ?? mine[0] ?? SITES[0];
}
export function choose(id: string) {
  now = id; const q = new URLSearchParams(location.search); if (q.has('site')) { q.delete('site'); history.replaceState(null, '', location.pathname + (q.size ? `?${q}` : '') + location.hash); }
  try { localStorage.setItem(KEY, id); } catch { /* remembered for this visit only */ } }

/** The row of brands at the very top of every page. Hidden for people who have only one. */
export function strip(m: Who, pick: (id: string) => unknown): HTMLElement {
  const mine = sitesOf(m), at = current(m), nav = document.createElement('nav');
  nav.className = 'sites'; nav.setAttribute('aria-label', 'แบรนด์'); nav.hidden = mine.length < 2;
  for (const s of mine) {
    const b = document.createElement('button'), t = document.createElement('b'), u = document.createElement('span');
    b.type = 'button'; b.style.setProperty('--c', s.color); b.style.setProperty('--i', s.ink); b.setAttribute('aria-pressed', String(s.id === at.id));
    t.textContent = s.n; u.textContent = s.host; b.append(t, u); b.addEventListener('click', () => { if (s.id !== current(m).id) pick(s.id); }); nav.append(b);
  }
  return nav;
}
/** The brand's name at the left of the header. */
export function badge(s: Site): Node[] {
  const b = document.createElement('b'), k = document.createElement('span'), dot = document.createElement('i'); k.textContent = 'หลังบ้าน';
  if (s.id === 'torpenguin') { const i = document.createElement('img'); i.src = '/penguin.png'; i.alt = ''; i.width = i.height = 32; b.textContent = 'torpenguin'; return [i, b, k]; }
  dot.className = 'dotc'; dot.style.background = s.color; b.textContent = s.n; return [dot, b, k];
}
