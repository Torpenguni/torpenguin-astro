// Step 1 as a conversation: staff tell the story in their own words, the AI asks for what is missing and throws angles.
// The story kept for drafting is always the staff's own messages, word for word, never what the AI said back.
import { SEC } from './render.js';
import { readIdeas } from './ideas.js';
import { shelf, story, card } from './news.js';
import { formName } from './forms.js';
const str = (v, n) => typeof v === 'string' ? v.replace(/\\n/g, '\n').trim().slice(0, n) : '';
export function readTurn(d, chat) {
  const say = str(d?.say, 1500); let ideas = []; try { if (d?.ideas?.length) ideas = readIdeas(d); } catch { /* an answer without angles is fine */ }
  if (!say && !ideas.length) throw new Error('AI ตอบไม่ครบ กดส่งอีกครั้ง');
  const mine = chat.map((m, i) => [m, i + 1]).filter(([m]) => m.me && !m.pick), said = Array.isArray(d.use) ? d.use.map(Number) : null;
  const use = mine.filter(([m, n]) => said ? said.includes(n) : m.t.length >= 20).map(([m]) => m.t);
  return { turn: { me: false, t: say, ideas, chips: (Array.isArray(d.chips) ? d.chips : []).map(x => str(x, 40)).filter(Boolean).slice(0, 3) }, brief: use.join('\n\n'), cat: Object.hasOwn(SEC, d.cat) ? d.cat : '' };
}
const START = ['มีข่าวมาให้ อยากได้มุมเล่า', 'มีแค่หัวข้อ ช่วยคิดต่อ', 'อยากเล่าร้านที่ดีต่อคนอื่น'];

export function talker({ h, btn, say, go, render, keep, api, job, send, pickFiles, addFiles, dropPhoto, photo, kindOf, where, images, sample, me }) {
  let shop = false, wait = false, err = '', text = '', G = null;
  const show = () => { if (job().step === 1) { render(); toEnd(); } };
  const toEnd = () => requestAnimationFrame(() => { const e = document.querySelector('.thread')?.lastElementChild; e?.scrollIntoView({ block: 'end', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); });
  async function ask() {
    const S = job(); wait = true; err = ''; G = S; show();
    try { const x = readTurn(await api.chat(send(), await images()), S.chat); if (job() !== S) return; S.chat.push(x.turn); S.brief = x.brief; if (x.cat && !S.catBy) S.cat = x.cat; keep(); }
    catch (e) { if (job() === S) err = e?.message || 'AI ขัดข้อง ลองกดอีกครั้ง'; }
    finally { if (G === S) { wait = false; show(); } }
  }
  const post = t => { t = t.trim(); if (!t || wait) return; job().chat.push({ me: true, t: t.slice(0, 12000) }); text = ''; keep(); ask(); };
  // A story taken from the shelf goes in as the staff's own message. Changing to another one puts the first back.
  const Shelf = shelf({ h, btn, say, api, me, close: () => { shop = false; render(true); }, take: async (x, a) => { const S = job(), had = S.news; S.news = card(x, a); S.idea = null; if (a?.form === 'news') { S.cat = 'news'; S.catBy = true; } shop = false; if (had && had.id !== x.id) api.dropNews(had.id).catch(() => {}); S.chat.push({ me: true, t: story(x, a) }); keep(); ask(); } });
  const pick = x => { const S = job(); if (S.idea?.head === x.head) S.idea = null; else { S.idea = { head: x.head, why: x.why, k: x.k, form: x.form }; if (x.k) S.ig.k = x.k; } keep(); render(); if (S.idea) toEnd(); };

  const bubble = (m, i, a) => h('.msg' + (m.me ? '.me-say' : ''), null, m.t && h('p', null, m.t), m.ideas?.length > 0 && h('.ideas', null, m.ideas.map(x => h('button.idea', { type: 'button', 'aria-pressed': String(job().idea?.head === x.head), onclick: () => pick(x) }, x.form && h('span.fm.' + x.form, null, formName(x.form)), h('b', null, x.head), h('span', null, x.why), x.gap && h('small', null, 'ข้อมูลที่ควรหาเพิ่ม: ' + x.gap)))),
    i === a.length - 1 && !wait && m.chips?.length > 0 && h('.row.chips', null, m.chips.map(c => btn(c, () => post(c), { cls: 'sm' }))));
  function Ready() { // what will be made, once an angle is chosen
    const S = job(), n = S.photos.length; let msg;
    const next = () => { msg.textContent = S.brief.trim().length < 20 ? 'ข้อมูลยังน้อย เล่าเพิ่มในแชทอีกนิด แล้ว AI จะร่างจากข้อมูลนั้น' : ''; if (msg.textContent) return; if (!n) S.np = true; go(n ? 2 : 1.5); };
    const ch = (k, t) => S.ch[k] && h('.f', null, h('b', null, t), kindOf(k, t));
    return h('.ready', null, h('small.mute', null, 'มุมที่เลือก'), S.idea.form && h('span.fm.' + S.idea.form, null, formName(S.idea.form)), h('h2', null, S.idea.head),
      h('.row', { style: 'margin:4px 0 6px' }, Object.keys(SEC).map(c => btn(c, () => { S.cat = c; S.catBy = true; keep(); render(); }, { on: S.cat === c, cls: 'cat.sm', style: '--c:' + SEC[c] }))),
      where(), h('.two-in', { style: 'margin-top:14px' }, ch('ig', 'Instagram'), ch('fb', 'Facebook')),
      h('.row.between', { style: 'margin-top:16px' }, h('div', null, h('span.mute', null, n ? `ใช้รูปที่ส่งมา ${n} รูป` : 'ยังไม่มีรูป ขั้นต่อไปช่วยหาให้'), msg = h('div.err', { role: 'alert' })), btn(n ? 'เลือกรูปแบบ' : 'หารูปให้มุมนี้', next, { pri: 1 })));
  }
  return function Chat(head) {
    if (shop) return [Shelf()];
    const S = job(), L = S.chat, on = wait && G === S;
    const box = h('textarea', { id: 'say-box', rows: 1, 'aria-label': 'พิมพ์คุยกับ AI', placeholder: L.length ? 'ตอบ ถาม หรือขอมุมอื่น' : 'วางข่าว บทสัมภาษณ์ หรือพิมพ์หัวข้อสั้น ๆ', value: text, oninput: e => { text = e.target.value; grow(); }, onkeydown: e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); post(text); } } });
    const grow = () => { box.style.height = 'auto'; box.style.height = Math.min(220, box.scrollHeight + 2) + 'px'; }; queueMicrotask(grow);
    const pane = h('.chat', { ondragover: e => e.preventDefault(), ondrop: e => { e.preventDefault(); addFiles(e.dataTransfer.files); } },
      !L.length && h('.hello', null, h('p.mute', null, 'เล่ามาแบบไหนก็ได้ AI จะถามส่วนที่ขาดและเสนอมุมให้เลือก โพสต์จะใช้เฉพาะข้อมูลที่คุณพิมพ์'), h('.row.chips', null, btn('ยังไม่มีข่าว ขอเลือกจากคลัง', () => { shop = true; render(true); }, { cls: 'sm.shop' }), START.map(t => btn(t, () => { text = t + ' '; render(); document.querySelector('#say-box').focus(); }, { cls: 'sm' })), h('button.link', { type: 'button', onclick: () => post(sample) }, 'ลองด้วยเรื่องตัวอย่าง'))),
      h('.thread', { 'aria-live': 'polite' }, L.map(bubble), on && h('.msg', null, h('p.mute', null, 'กำลังคิด')), err && h('.note.row.between', null, err, btn('ลองใหม่', ask)), S.idea && !on && Ready()));
    return [...head, pane, h('.bar.composer', null, S.photos.length > 0 && h('.thumbs', null, S.photos.map((p, i) => h('.mini', null, photo(p.id, 'รูปที่ ' + (i + 1)), h('button', { type: 'button', 'aria-label': 'ลบรูปที่ ' + (i + 1), onclick: () => dropPhoto(i) }, '×')))), h('.row.q', null, btn('ใส่รูป', pickFiles), L.length > 0 && !S.news && btn('คลังข่าว', () => { shop = true; render(true); }), box, btn('ส่ง', () => post(text), { pri: 1, off: on })))];
  };
}
