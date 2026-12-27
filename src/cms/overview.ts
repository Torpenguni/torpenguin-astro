// "ทุกแบรนด์": everything that is not finished, across the brands this person works on. For whoever keeps an eye on the whole.
import { openWork, type Me, type Open } from './api';
import { mine } from './head';
import { h } from './ui';

const time = (at: string) => new Date(at).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' });
const later = (w: Open) => !!w.at && +new Date(w.at) > Date.now();
/** What someone has to do next, most urgent first. */
const GROUPS: { title: string; has: (w: Open) => boolean; chip: (w: Open) => [string, string] }[] = [
  { title: 'รอหัวหน้าทีมอนุมัติ', has: (w) => w.status === 'lead', chip: () => ['รออนุมัติ', 'wait'] },
  { title: 'ต้องแก้', has: (w) => w.status === 'back' || w.status === 'failed', chip: (w) => (w.status === 'back' ? ['ส่งกลับแก้', 'bad'] : ['ขึ้นเว็บไม่สำเร็จ', 'bad']) },
  { title: 'รอขึ้นเว็บหรือรอโพสต์', has: (w) => w.status === 'queued' || w.status === 'ready', chip: (w) => (later(w) ? [`${w.kind === 'post' ? 'ขึ้นเว็บ' : 'โพสต์'} ${time(w.at!)}`, 'live'] : [w.kind === 'post' ? 'รอขึ้นเว็บ' : 'อนุมัติแล้ว รอโพสต์', 'live']) },
  { title: 'กำลังทำ', has: (w) => w.status === 'draft', chip: () => ['ฉบับร่าง', 'draft'] },
];

export async function overview(me: Me) {
  const brands = mine(me), work = (await openWork()).filter((w) => brands.some((b) => b.id === w.brand));
  const link = (w: Open) => (w.kind === 'social' ? '/admin/social#jobs' : `#/${w.brand}/${w.slug === '@promo' ? 'promo' : `post/${encodeURIComponent(w.slug!)}`}`);
  const line = (w: Open, chip: [string, string]) => h('a.item.across', { href: link(w) },
    h('span.whose', {}, brands.find((b) => b.id === w.brand)!.logo()),
    h('span.item-main', {}, h('b', {}, w.title), h('small', {}, [w.kind === 'post' ? 'บทความ' : 'โพสต์โซเชียล', w.by && `โดย ${w.by}`, `แก้ล่าสุด ${time(w.updated)}`].filter(Boolean).join(' · '))),
    h(`span.chip.${chip[1]}`, {}, chip[0]));
  return h('div', {},
    h('div.list-head', {}, h('h1', {}, 'ทุกแบรนด์')),
    h('div.brands', {}, brands.map((b) => { const n = work.filter((w) => w.brand === b.id).length; return h('a.brand-card', { href: `#/${b.id}/` }, b.logo(), h('span', {}, n ? `งานค้าง ${n} ชิ้น` : 'ไม่มีงานค้าง')); })),
    GROUPS.map((g) => { const list = work.filter(g.has); return list.length > 0 && h('section.group-of', {}, h('h2', {}, `${g.title} (${list.length})`), h('div.items', {}, list.slice(0, 60).map((w) => line(w, g.chip(w))))); }),
    !work.length && h('p.none', {}, 'ทุกแบรนด์ไม่มีงานค้าง'));
}
