// Step 1 as a conversation: staff tell the story in their own words, the AI asks for what is missing and throws angles.
// The story kept for drafting is always the staff's own messages, word for word, never what the AI said back.
import { rules, colours } from './site.js';
import { readIdeas } from './ideas.js';
import { shelf, story, card, when } from './news.js';
import { formName } from './forms.js';
const str = (v, n) => typeof v === 'string' ? v.replace(/\\n/g, '\n').trim().slice(0, n) : '';
export function readTurn(d, chat, site) {
  const say = str(d?.say, 1500); let ideas = []; try { if (d?.ideas?.length) ideas = readIdeas(d, site); } catch { /* an answer without angles is fine */ }
  if (!say && !ideas.length) throw new Error('AI ตอบไม่ครบ กดส่งอีกครั้ง');
  const mine = chat.map((m, i) => [m, i + 1]).filter(([m]) => m.me && !m.pick), said = Array.isArray(d.use) ? d.use.map(Number) : null;
  const use = mine.filter(([m, n]) => said ? said.includes(n) : m.t.length >= 20).map(([m]) => m.t);
  return { turn: { me: false, t: say, ideas, chips: (Array.isArray(d.chips) ? d.chips : []).map(x => str(x, 40)).filter(Boolean).slice(0, 3), dig: str(d.search, 80) }, brief: use.join('\n\n'), cat: rules(site).cats.includes(d.cat) ? d.cat : '' };
}
const http = u => /^https?:\/\//.test(u);
export function readFinds(d) {
  const finds = (Array.isArray(d?.finds) ? d.finds : []).map(x => ({ t: str(x?.t, 600), source: str(x?.source, 120) || 'แหล่งข่าว', url: str(x?.url, 1000), date: /^\d{4}-\d{2}-\d{2}$/.test(x?.date) ? x.date : '', kind: x?.kind === 'view' ? 'view' : 'fact', on: false })).filter(x => x.t && http(x.url)).slice(0, 8);
  return { finds, say: finds.length ? str(d.say, 600) || 'เจอข้อมูลเพิ่ม เลือกที่จะใช้ได้' : 'ยังไม่เจอข้อมูลที่มีลิงก์ยืนยันได้ ลองพิมพ์สิ่งที่อยากหาให้เจาะจงขึ้น แล้วกดค้นอีกครั้ง' };
}
/** What staff chose, as their own message, so it counts as part of the story. */
const webText = L => ['ข้อมูลเพิ่มจากเว็บที่จะใช้ในเรื่อง', ...L.map(x => `- ${x.kind === 'view' ? 'ความเห็นหรือบทวิเคราะห์: ' : ''}${x.t} (ที่มา: ${x.source}${x.date ? ' ' + x.date : ''} ${x.url})`), 'ช่วยเสนอมุมเล่าใหม่ที่ใช้ข้อมูลนี้ด้วย'].join('\n');

export function talker({ h, btn, say, go, render, keep, api, job, send, pickFiles, addFiles, dropPhoto, photo, kindOf, where, images, me }) {
  let shop = false, wait = false, look = false, redo = null, err = '', text = '', G = null;
  const show = () => { if (job().step === 1) { render(); toEnd(); } };
  const toEnd = () => requestAnimationFrame(() => { const e = document.querySelector('.thread')?.lastElementChild; e?.scrollIntoView({ block: 'end', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); });
  async function ask() {
    const S = job(); wait = true; look = false; err = ''; redo = ask; G = S; show();
    try { const x = readTurn(await api.chat(send(), await images()), S.chat, S.site); if (job() !== S) return; S.chat.push(x.turn); S.brief = x.brief; if (x.cat && !S.catBy) S.cat = x.cat; keep(); }
    catch (e) { if (job() === S) err = e?.message || 'AI ขัดข้อง ลองกดอีกครั้ง'; }
    finally { if (G === S) { wait = false; show(); } }
  }
  /** Offers what the web has on the story. Nothing goes into the story until staff choose it. */
  async function hunt(what) {
    const S = job(); if (wait) return; wait = look = true; err = ''; redo = () => hunt(what); G = S; text = ''; show();
    try { const r = readFinds(await api.search(send(), what)); if (job() !== S) return; S.chat.push({ me: false, t: r.say, finds: r.finds }); keep(); }
    catch (e) { if (job() === S) err = e?.message || 'ค้นเว็บไม่สำเร็จ ลองกดอีกครั้ง'; }
    finally { if (G === S) { wait = look = false; show(); } }
  }
  const useFinds = m => { m.done = true; job().webOk = false; post(webText(m.finds.filter(x => x.on))); };
  function Finds(m) {
    const n = m.finds.filter(x => x.on).length;
    return h('.finds', null, m.finds.map(x => h('.fd', null, h('label.ck', null, h('input', { type: 'checkbox', checked: x.on, disabled: m.done, onchange: e => { x.on = e.target.checked; keep(); render(); } }), h('span', null, h('span.fm' + (x.kind === 'view' ? '.view' : ''), null, x.kind === 'view' ? 'บทวิเคราะห์' : 'ข้อมูล'), h('span', null, x.t))), h('small', null, h('a', { href: x.url, target: '_blank', rel: 'noopener noreferrer' }, 'เปิด ' + x.source), ' ' + when(x.date).replace('ข่าว', 'เผยแพร่')))),
      m.done ? h('p.mute', null, `ใส่ในเรื่องแล้ว ${n} รายการ`) : btn(n ? `ใส่ ${n} รายการในเรื่อง` : 'ติ๊กรายการที่จะใช้', () => useFinds(m), { off: !n || wait, pri: n > 0 }));
  }
  const post = t => { t = t.trim(); if (!t || wait) return; job().chat.push({ me: true, t: t.slice(0, 12000) }); text = ''; keep(); ask(); };
  // A story taken from the shelf goes in as the staff's own message. Changing to another one puts the first back.
  const Shelf = shelf({ h, btn, say, api, me, close: () => { shop = false; render(true); }, take: async (x, a) => { const S = job(), had = S.news; S.news = card(x, a); S.idea = null; if (a?.form === 'news') { S.cat = 'news'; S.catBy = true; } shop = false; if (had && had.id !== x.id) api.dropNews(had.id).catch(() => {}); S.chat.push({ me: true, t: story(x, a) }); keep(); ask(); } });
  const pick = x => { const S = job(); if (S.idea?.head === x.head) S.idea = null; else { S.idea = { head: x.head, why: x.why, k: x.k, form: x.form }; if (x.k) S.ig.k = x.k; } keep(); render(); if (S.idea) toEnd(); };

  const bubble = (m, i, a) => h('.msg' + (m.me ? '.me-say' : ''), null, m.t && h('p', null, m.t), m.ideas?.length > 0 && h('.ideas', null, m.ideas.map(x => h('button.idea', { type: 'button', 'aria-pressed': String(job().idea?.head === x.head), onclick: () => pick(x) }, x.form && h('span.fm.' + x.form, null, formName(x.form)), h('b', null, x.head), h('span', null, x.why), x.gap && h('small', null, 'ข้อมูลที่ควรหาเพิ่ม: ' + x.gap)))),
    m.finds?.length > 0 && Finds(m),
    i === a.length - 1 && !wait && !m.me && h('.row.chips', null, (m.chips || []).map(c => btn(c, () => post(c), { cls: 'sm' })), job().brief.length >= 20 && btn(m.dig ? 'ค้นเว็บ: ' + m.dig : 'ค้นข้อมูลเพิ่มจากเว็บ', () => hunt(text.trim() || m.dig || ''), { cls: 'sm.web' })));
  function Ready() { // what will be made, once an angle is chosen
    const S = job(), n = S.photos.length; let msg;
    const next = () => { msg.textContent = S.brief.trim().length < 20 ? 'ข้อมูลยังน้อย เล่าเพิ่มในแชทอีกนิด แล้ว AI จะร่างจากข้อมูลนั้น' : ''; if (msg.textContent) return; if (!n) S.np = true; go(n ? 2 : 1.5); };
    const ch = (k, t) => S.ch[k] && h('.f', null, h('b', null, t), kindOf(k, t));
    return h('.ready', null, h('small.mute', null, 'มุมที่เลือก'), S.idea.form && h('span.fm.' + S.idea.form, null, formName(S.idea.form)), h('h2', null, S.idea.head),
      h('.row', { style: 'margin:4px 0 6px' }, Object.entries(colours(S.site)).map(([c, col]) => btn(c, () => { S.cat = c; S.catBy = true; keep(); render(); }, { on: S.cat === c, cls: 'cat.sm', style: '--c:' + col }))),
      where(), h('.two-in', { style: 'margin-top:14px' }, ch('ig', 'Instagram'), ch('fb', 'Facebook')),
      h('.row.between', { style: 'margin-top:16px' }, h('div', null, h('span.mute', null, n ? `ใช้รูปที่ส่งมา ${n} รูป` : 'ยังไม่มีรูป ขั้นต่อไปช่วยหาให้'), msg = h('div.err', { role: 'alert' })), btn(n ? 'เลือกรูปแบบ' : 'หารูปให้มุมนี้', next, { pri: 1 })));
  }
  return function Chat(head) {
    if (shop) return [Shelf()];
    const S = job(), L = S.chat, on = wait && G === S;
    const box = h('textarea', { id: 'say-box', rows: 1, 'aria-label': 'พิมพ์คุยกับ AI', placeholder: L.length ? 'ตอบ ถาม หรือขอมุมอื่น' : 'วางข่าว บทสัมภาษณ์ หรือพิมพ์หัวข้อสั้น ๆ', value: text, oninput: e => { text = e.target.value; grow(); }, onkeydown: e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); post(text); } } });
    const grow = () => { box.style.height = 'auto'; box.style.height = Math.min(220, box.scrollHeight + 2) + 'px'; }; queueMicrotask(grow);
    const pane = h('.chat', { ondragover: e => e.preventDefault(), ondrop: e => { e.preventDefault(); addFiles(e.dataTransfer.files); } },
      !L.length && h('.hello', null, h('p.mute', null, 'เล่ามาแบบไหนก็ได้ AI จะถามส่วนที่ขาดและเสนอมุมให้เลือก โพสต์จะใช้เฉพาะข้อมูลที่คุณพิมพ์'), h('.row.chips', null, rules(S.site).shelf && btn('ยังไม่มีข่าว ขอเลือกจากคลัง', () => { shop = true; render(true); }, { cls: 'sm.shop' }), rules(S.site).start.map(t => btn(t, () => { text = t + ' '; render(); document.querySelector('#say-box').focus(); }, { cls: 'sm' })), h('button.link', { type: 'button', onclick: () => post(rules(S.site).noPhoto.brief) }, 'ลองด้วยเรื่องตัวอย่าง'))),
      h('.thread', { 'aria-live': 'polite' }, L.map(bubble), on && h('.msg', null, h('p.mute.think', { role: 'status' }, h('span', null, look ? 'กำลังค้นเว็บและอ่านผล' : 'กำลังคิด'), h('span.dots', { 'aria-hidden': 'true' }, h('i', null, '.'), h('i', null, '.'), h('i', null, '.')))), err && h('.note.row.between', null, err, btn('ลองใหม่', () => redo())), S.idea && !on && Ready()));
    return [...head, pane, h('.bar.composer', null, S.photos.length > 0 && h('.thumbs', null, S.photos.map((p, i) => h('.mini', null, photo(p.id, 'รูปที่ ' + (i + 1)), h('button', { type: 'button', 'aria-label': 'ลบรูปที่ ' + (i + 1), onclick: () => dropPhoto(i) }, '×')))), h('.row.q', null, btn('ใส่รูป', pickFiles), rules(S.site).shelf && L.length > 0 && !S.news && btn('คลังข่าว', () => { shop = true; render(true); }), box, btn('ส่ง', () => post(text), { pri: 1, off: on })))];
  };
}
