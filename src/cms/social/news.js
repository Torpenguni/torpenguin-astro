// The news shelf: stories the daily scout already found. Staff take one, choose how to tell it, and carry on in the chat.
import { FORMS, STYLES, formName } from './forms.js';
export const CHECKED = 'ตรวจต้นทางแล้ว';
const GOOD = 'แหล่งน่าเชื่อ', LABEL = { [CHECKED]: 'เทียบตัวเลขหลักแล้ว', [GOOD]: 'แหล่งน่าเชื่อ ยังไม่เทียบตัวเลข' }, TODO = 'ต้องเปิดต้นทางก่อน';
export const label = v => LABEL[v] || TODO;
const bkk = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' });
export const age = (d, now = bkk()) => d ? Math.max(0, Math.round((Date.parse(now) - Date.parse(d)) / 864e5)) : null;
/** The date of the story itself and how old that makes it. */
export function when(d, now) {
  const n = age(d, now); if (n == null) return 'ไม่ทราบวันที่ข่าว';
  const t = new Date(d + 'T12:00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
  return `ข่าววันที่ ${t} (${n === 0 ? 'วันนี้' : n === 1 ? 'เมื่อวาน' : n + ' วันก่อน'})`;
}
export const land = c => String(c || '').split(/[\/(,+]/)[0].trim() || 'อื่น ๆ';
/** "Style B: ... / Style D: ..." and the older "... (B) / ... (Style: C)", each with the way it is told. */
export const angles = s => String(s || '').split(/ \/ | \| (?=\d+[.)] )/).map(x => {
  const v = x.replace(/^\s*\d+[.)]\s*/, ''), m = v.match(/^(?:Style\s*:?\s*)?([A-F])\s*:\s*/i) || v.match(/\s*\((?:Style\s*:?\s*)?([A-F])\)\s*$/i), [form, sub] = STYLES[m?.[1].toUpperCase()] || ['', ''];
  return { t: (m ? v.replace(m[0], '') : v).trim(), form, sub };
}).filter(x => x.t.length > 5).slice(0, 4);
/** The scout never offers the plain report, so it is always added. */
const PLAIN = { t: '', form: 'news', sub: '' };
const points = (x, now) => { const n = age(x.news_date, now); return x.score * 10 + (x.verdict === CHECKED ? 15 : x.verdict === GOOD ? 8 : 0) + (n == null ? -10 : n <= 7 ? 6 : n <= 14 ? 3 : 0); };
export const rank = (L, now) => [...L].sort((a, b) => !!a.used_name - !!b.used_name || points(b, now) - points(a, now) || (b.news_date || '').localeCompare(a.news_date || '') || b.id.localeCompare(a.id));
/** Ten to start from, no more than three from one country. */
export function best(L, now, n = 10) {
  const per = {}, out = []; for (const x of rank(L.filter(y => !y.used_name), now)) { const c = land(x.country); if ((per[c] = (per[c] || 0) + 1) > 3) continue; out.push(x); if (out.length === n) break; } return out;
}
/** What goes into the chat as the staff's own message: the story, where it came from, and how to tell it. */
export const story = (x, a) => [x.head, x.sum, x.note && 'ข้อควรระวังของข้อมูล: ' + x.note, `${when(x.news_date).replace(/ \(.*/, '')} ที่มา: ${x.source} ${x.url}`,
  a?.form && `รูปแบบ: ${formName(a.form, a.sub)} (${FORMS[a.form].d})`, a?.t ? 'อยากเล่ามุมนี้: ' + a.t : a ? '' : 'ช่วยเสนอมุมเล่าจากข่าวนี้'].filter(Boolean).join('\n\n');
export const card = (x, a) => ({ id: x.id, head: x.head, url: x.url, source: x.source, date: x.news_date || '', until: x.until || '', verdict: x.verdict, checks: x.checks, form: a?.form || '', sub: a?.sub || '', ok: false });

export function shelf({ h, btn, say, api, me, take, close }) {
  let L = null, err = '', q = '', kind = '', from = '', sure = false, open = '', full = {}, more = 20, busy = false, box = null, lands = null;
  const load = () => { err = ''; api.news().then(d => { L = d; fill(); }, e => { err = e.message; fill(); }); };
  const use = async (x, a) => { if (busy) return; busy = true; try { await take(await api.takeNews(x.id), a); L = null; open = ''; } catch (e) { say(e.message, 7000); if (e.code === 'news_taken') load(); } finally { busy = false; } };
  const badge = x => h('span.vd' + (x.verdict === CHECKED ? '.yes' : x.verdict === GOOD ? '' : '.todo'), null, label(x.verdict));
  function Item(x) {
    const on = open === x.id, f = full[x.id], n = age(x.news_date), mine = x.used_by === me().id;
    const toggle = () => { open = on ? '' : x.id; if (!on && !f) api.newsOne(x.id).then(d => { full[x.id] = d; if (open === x.id) fill(); }, e => { open = ''; fill(); say(e.message); }); fill(); document.getElementById('n-' + x.id)?.focus(); };
    return h('li.nw' + (on ? '.on' : '') + (x.used_name ? '.used' : ''), null,
      h('button', { type: 'button', id: 'n-' + x.id, 'aria-expanded': String(on), onclick: toggle }, h('b', null, x.head), h('span.meta', null, h('span' + (n != null && n <= 7 ? '.new' : ''), null, when(x.news_date)), h('span', null, land(x.country)), h('span', null, x.source)), h('span.row', null, h('span.vd', null, x.kind === 'Evergreen' ? 'ความรู้' : 'ข่าว'), badge(x), x.used_name && h('span.vd', null, mine ? 'คุณหยิบไว้' : 'มีคนใช้แล้ว โดย ' + x.used_name))),
      on && h('.nb', null, !f ? h('p.mute', null, 'กำลังเปิด') : [
        h('p', null, f.sum), f.hook && h('p.mute', null, f.hook),
        (f.checks || f.verdict !== CHECKED) && h('.note', null, h('b', null, f.verdict === CHECKED ? 'ผลเทียบต้นทาง' : 'ก่อนใช้ตัวเลข'), h('p', null, [f.checks.replace(/^เทียบแล้ว: /, ''), f.verdict !== CHECKED && 'เปิดข่าวต้นทางเทียบตัวเลขก่อนส่งงาน'].filter(Boolean).join(' / '))), f.note && h('p.mute.sm', null, 'หมายเหตุ: ' + f.note),
        h('a.link', { href: f.url, target: '_blank', rel: 'noopener noreferrer' }, 'เปิดข่าวต้นทาง'),
        x.used_name && !mine ? h('p.err', null, `${x.used_name} หยิบข่าวนี้ไปแล้ว`) : [h('h3', null, 'เลือกว่าจะเล่าแบบไหน'), h('.angs', null, [PLAIN, ...angles(f.angles)].map(a => h('button.ang', { type: 'button', onclick: () => use(x, a) }, a.form && h('span.fm.' + a.form, null, formName(a.form, a.sub)), h('span', null, a.t || FORMS.news.d)))), btn('ให้ AI เสนอมุมอื่น', () => use(x, null))]]));
  }
  function fill() {
    if (!box) return;
    if (err) return box.replaceChildren(h('.empty', null, h('p', { style: 'margin-bottom:12px' }, err), btn('ลองใหม่', () => { err = ''; fill(); load(); })));
    if (!L) return box.replaceChildren(h('p.mute', { role: 'status' }, 'กำลังโหลดคลังข่าว'));
    if (lands.length === 1) { const c = {}; L.forEach(x => { const k = land(x.country); c[k] = (c[k] || 0) + 1; }); lands.append(...Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, n]) => h('option', { value: k, selected: k === from }, `${k} (${n})`))); }
    const w = q.trim().toLowerCase().split(/\s+/).filter(Boolean), all = !w.length && !kind && !from && !sure;
    const F = L.filter(x => (!kind || x.kind === kind) && (!from || land(x.country) === from) && (!sure || x.verdict === CHECKED) && w.every(t => (x.head + ' ' + x.country + ' ' + x.source).toLowerCase().includes(t)));
    const top = all ? best(L) : [], rest = rank(F).filter(x => !top.includes(x)), ul = X => h('ul.nws', null, X.map(Item));
    box.replaceChildren(...[top.length > 0 && h('h2', null, `แนะนำ ${top.length} ข่าว`), top.length > 0 && ul(top),
      rest.length > 0 && h('h2', { style: top.length ? 'margin-top:28px' : '' }, all ? `ข่าวอื่นที่ยังใช้ได้ ${rest.length} ข่าว` : `พบ ${rest.length} ข่าว`), rest.length > 0 && ul(rest.slice(0, more)),
      rest.length > more && h('div', { style: 'margin-top:14px' }, btn('ดูเพิ่ม', () => { more += 20; fill(); })),
      !top.length && !rest.length && h('.empty', null, L.length ? 'ไม่พบข่าวที่ตรง ลองคำอื่นหรือล้างตัวกรอง' : 'คลังยังไม่มีข่าวที่ใช้ได้')].filter(Boolean));
  }
  return function Shelf() {
    box = h('div', { 'aria-live': 'off' }); if (!L && !err) load();
    const set = f => e => { f(e.target.value); more = 20; fill(); };
    lands = h('select.sm', { 'aria-label': 'ประเทศ', onchange: set(v => from = v) }, h('option', { value: '' }, 'ทุกประเทศ'));
    fill();
    return h('.newsbox', null, h('.row.between', null, h('h1', null, 'เลือกข่าวจากคลัง'), h('button.link', { type: 'button', onclick: close }, 'กลับไปคุยกับ AI')),
      h('.row.filt', null, h('input', { type: 'text', id: 'news-q', 'aria-label': 'ค้นหาข่าว', placeholder: 'ค้นหา เช่น กาแฟ แฟรนไชส์ บุฟเฟต์', value: q, oninput: set(v => q = v) }),
        h('select.sm', { 'aria-label': 'ประเภท', onchange: set(v => kind = v) }, [['', 'ทุกประเภท'], ['Topical', 'ข่าว'], ['Evergreen', 'ความรู้']].map(([v, t]) => h('option', { value: v, selected: v === kind }, t))), lands,
        h('label.ck', null, h('input', { type: 'checkbox', checked: sure, onchange: e => { sure = e.target.checked; more = 20; fill(); } }), 'เฉพาะที่เทียบตัวเลขแล้ว')), box);
  };
}
