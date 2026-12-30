// Before anything is drafted: the AI throws a few angles on the story, staff pick one, push back, or write their own.
import { KINDS } from './render.js';
import { fits } from './site.js';
import { formOf, formName } from './forms.js';
const str = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : '';
export function readIdeas(d, site) {
  const L = (Array.isArray(d?.ideas) ? d.ideas : []).map(x => ({ head: str(x?.head, 120).replace(/\\n|\n/g, ' '), why: str(x?.why, 400), k: fits(site, x?.k) ? x.k : '', gap: str(x?.gap, 200), form: formOf(x?.form) })).filter(x => x.head && x.why).slice(0, 4);
  if (!L.length) throw new Error('AI ตอบไม่ครบ กดอีกครั้ง'); return L;
}
export function thinker({ h, btn, steps, go, render, keep, api, job, send }) {
  const fresh = brief => ({ brief, list: [], old: [], wait: false, err: '', ask: '', own: false });
  let F = fresh(null);
  const show = () => { if (job().step === 1.2) render(); };
  async function think(ask) {
    const G = F; if (G.wait) return; G.wait = true; G.err = ''; show();
    try { const L = readIdeas(await api.ideas(send(), ask, [...G.old, ...G.list].map(x => x.head).slice(-12)), job().site); G.old.push(...G.list); G.list = L; G.ask = ''; } catch (e) { G.err = e?.message || 'AI ขัดข้อง ลองกดอีกครั้ง'; }
    G.wait = false; if (F === G) show();
  }
  const pick = x => { const S = job(); S.idea = S.idea?.head === x.head ? null : { head: x.head, why: x.why, k: x.k, form: x.form }; if (S.idea?.k) S.ig.k = S.idea.k; keep(); render(); };
  return function StepI() {
    const S = job(); if (F.brief !== S.brief || F.site !== S.site) { F = { ...fresh(S.brief), site: S.site }; if (S.idea) F.list = [{ ...S.idea, gap: '' }]; else queueMicrotask(() => think('')); }
    const on = S.idea, next = () => go(S.np ? 1.5 : 2), mine = on && !F.list.some(x => x.head === on.head);
    const card = x => h('button.idea', { type: 'button', 'aria-pressed': String(on?.head === x.head), onclick: () => pick(x) }, x.form && h('span.fm.' + x.form, null, formName(x.form)), h('b', null, x.head), h('span', null, x.why), (x.k && S.ch.ig || x.gap) && h('small', null, [x.k && S.ch.ig && 'เหมาะกับแบบ ' + KINDS[x.k].n, x.gap && 'ข้อมูลที่ควรหาเพิ่ม: ' + x.gap].filter(Boolean).map(t => h('span', null, t))));
    const a = h('input', { type: 'text', id: 'push', 'aria-label': 'บอก AI ว่าอยากได้มุมแบบไหน', placeholder: 'เช่น อยากได้มุมร้านเล็ก หรือเน้นตัวเลข', value: F.ask, oninput: e => { F.ask = e.target.value; }, onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) think(F.ask.trim()); } });
    const own = h('input', { type: 'text', id: 'own', 'aria-label': 'มุมที่คิดเอง', placeholder: 'พิมพ์มุมหรือหัวข้อที่อยากเล่า', value: mine ? on.head : '', oninput: e => { const v = e.target.value.trim(); S.idea = v ? { head: v.slice(0, 120), why: '', k: '' } : null; keep(); paint(); } });
    let go_; const paint = () => { go_.textContent = S.idea ? (S.np ? 'หารูปให้มุมนี้' : 'เลือกรูปแบบ') : 'ข้าม ใช้เรื่องตามที่ให้'; document.querySelectorAll('.idea').forEach((b, i) => b.setAttribute('aria-pressed', String(S.idea?.head === F.list[i]?.head))); };
    go_ = btn('', next, { pri: 1 }); queueMicrotask(paint);
    return [steps(), h('h1', null, 'จะเล่ามุมไหนดี'),
      F.wait && h('p.mute', { style: 'margin-top:12px', role: 'status' }, F.list.length ? 'AI กำลังคิดมุมใหม่' : 'AI กำลังอ่านเรื่องและคิดมุมให้เลือก'),
      F.err && h('.note.row.between', { style: 'margin-top:14px' }, h('span', null, F.err), btn('ลองใหม่', () => think(F.ask.trim()))),
      F.list.length > 0 && h('.ideas' + (F.wait ? '.dim' : ''), null, F.list.map(card)),
      h('.two-in', null, h('.f', null, h('b', null, 'ยังไม่ใช่'), h('.row.q', null, a, btn('ขอมุมใหม่', () => think(F.ask.trim()), { off: F.wait }))), h('.f', null, h('b', null, 'คิดเอง'), own)),
      h('.bar', null, h('span'), go_)];
  };
}
