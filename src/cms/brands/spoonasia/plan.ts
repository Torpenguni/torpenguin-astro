// "แผนเนื้อหา": what to write next for each country, and what is due for an update.
import { PLAN, CHECKED, type Topic } from './search-plan';
import { LANGS, MARKETS, SECTIONS, topicLabel } from './post-schema.mjs';
import type { SitePost } from '../../api';
import type { Ctx } from '../../article';
import { h } from '../../ui';

const RANK = { 1: 'เขียนก่อน', 2: 'รอบถัดไป', 3: 'เสริม' };
const REVIEW_DAYS = 180;
let country = '';

export function planView({ posts, rows, to, brand }: Ctx) {
  const state = (t: Topic): { text: string; chip: string; slug?: string } => {
    const site = posts.find((p) => p.plan === t.id), row = rows.find((r) => r.data.plan === t.id && r.status !== 'live');
    if (site && !site.draft) return { text: 'อยู่บนเว็บ', chip: 'live', slug: site.slug };
    if (row || site) return { text: 'กำลังเขียน', chip: 'draft', slug: (row ?? site)!.slug };
    return { text: 'ยังไม่มี', chip: 'grey' };
  };
  const list = h('div.plan-list'), count = h('p.count-line');
  const draw = () => {
    const show = PLAN.filter((t) => !country || t.markets.includes(country as any)).sort((a, b) => a.rank - b.rank);
    count.textContent = `${show.length} เรื่อง เสร็จแล้ว ${show.filter((t) => state(t).chip === 'live').length}`;
    list.replaceChildren(...show.map((t) => {
      const s = state(t);
      return h('article.plan', {},
        h('div.plan-main', {},
          h('p.plan-tags', {}, h(`span.rank.r${t.rank}`, {}, RANK[t.rank]), `${LANGS[t.lang].th} · ${t.markets.map((m) => MARKETS[m].th).join(', ')} · ${(SECTIONS as any)[t.section].label} / ${topicLabel(t.section, t.topic)}`),
          h('h2', { lang: t.lang }, t.question), h('p.plan-th', {}, t.th), h('p.plan-note', {}, t.note),
          t.page && h('p.plan-note', {}, 'มีหน้าเกี่ยวข้องอยู่แล้ว: ', h('a.link', { href: brand.page(t.page), target: '_blank', rel: 'noopener' }, t.page), ' ให้ลิงก์ถึงกัน')),
        h('table.plan-n', {}, h('tbody', {}, t.searches.map((x) => h('tr', {}, h('td', { lang: t.lang }, x.term), h('td', {}, MARKETS[x.market].th), h('td.n', {}, x.n === null ? 'น้อยมาก' : x.n.toLocaleString('th-TH')))))),
        h('div.plan-do', {}, h(`span.chip.${s.chip}`, {}, s.text), s.slug ? h('a.button.plain.small', { href: to(`/post/${encodeURIComponent(s.slug)}`) }, 'เปิด') : h('a.button.primary.small', { href: to(`/new/${t.id}`) }, 'เขียนเรื่องนี้')));
    }));
  };
  const tabs = [['', 'ทุกประเทศ'], ...Object.entries(MARKETS).map(([k, m]) => [k, m.th])].map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(country === k), onclick: (e: Event) => { country = k; tabs.forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); draw(); } }, l));
  const age = (p: SitePost) => Math.floor((Date.now() - +new Date(`${(p.updated ?? p.date ?? '').slice(0, 10)}T00:00:00Z`)) / 86400e3);
  const old = posts.filter((p) => !p.draft && age(p) >= REVIEW_DAYS).sort((a, b) => age(b) - age(a));
  draw();
  return h('div', {},
    h('div.list-head', {}, h('h1', {}, 'แผนเนื้อหา')),
    h('p.plan-intro', {}, `ตัวเลขคือจำนวนค้นหาเฉลี่ยต่อเดือนใน Google จาก Keyword Planner วันที่ ${new Date(`${CHECKED}T00:00:00Z`).toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })} คำธุรกิจมีคนค้นน้อย แต่คนที่ค้นมักใกล้ตัดสินใจ จึงเรียงตามโอกาสได้ลูกค้า ไม่ใช่ตามตัวเลข`),
    h('div.filters.plan-filter', {}, h('div.tabs', {}, tabs)), count, list,
    h('section.people', {}, h('h2', {}, 'ถึงเวลาทบทวน'), old.length
      ? h('div.items', {}, old.map((p) => h('a.item', { href: to(`/post/${encodeURIComponent(p.slug)}`) }, h('span.item-main', {}, h('b', {}, p.title), h('small', {}, `ไม่ได้แก้มา ${age(p)} วัน`)))))
      : h('p.none', {}, `ยังไม่มีบทความบนเว็บที่ค้างเกิน ${REVIEW_DAYS} วัน`)));
}
