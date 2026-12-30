// The photo-composite cover: AI makes three, staff tick one, and may ask for changes until it is right.
import { KINDS } from './render.js';
import { rules } from './site.js';
const str = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : '';
export const isMade = p => /\/ai-[\w-]+\.jpg$/.test(p?.id || '');
export function readCovers(d) {
  const L = (Array.isArray(d) ? d : []).map(c => ({ n: str(c?.n, 60), see: str(c?.see, 200), mean: str(c?.mean, 160), p: str(c?.p, 5000), v: [], f: [], i: 0 })).filter(c => c.n && c.p).slice(0, 3);
  if (!L.length) throw new Error('AI ตอบไม่ครบ กดอีกครั้ง'); return L;
}
/** Puts photo n on the cover pages. The picture keeps its subject in the upper half, so Facebook's shorter frame shows the top. */
export const seat = (S, n) => [S.pages[0], S.fb].forEach((q, i) => { if (q?.ph?.length && q.k !== 'fbphotos') { q.ph[0] = n; (q.f ||= [])[0] = [.5, i ? .28 : .4, 1]; } });
/** What the detailed version costs, as shown to staff. Measured at about 2 baht (Dec 2026, 33.9 baht to the dollar), shown as 3 to leave room. */
const FINE = '3 บาทต่อรูป';
const QUICK = ['ตัวเอกใหญ่ขึ้น', 'พื้นหลังเรียบลง', 'ภาพสว่างขึ้น', 'เปลี่ยนสีพื้นหลัง'];

export function coverer({ h, btn, say, steps, go, render, keep, api, job, send, photo, keepFile, isStock }) {
  let off = false; const wait = new WeakMap(), err = new WeakMap(), text = new WeakMap(); let plan = false, planErr = '';
  const show = () => { if (job().step === 1.6) render(); };
  const dots = t => h('p.think.mute', { role: 'status' }, h('span', null, t), h('span.dots', { 'aria-hidden': 'true' }, h('i', null, '.'), h('i', null, '.'), h('i', null, '.')));
  const mine = S => S.photos.filter(p => !isStock(p) && !isMade(p) && !p.id.startsWith('s:') && !p.id.startsWith('l:')).slice(0, 2).map(p => p.id);

  const isFine = c => !!c.f?.includes(c.v[c.i]);
  /** A new picture, a change (`ask`), or the detailed version (`up`) of the one on screen. Changing a detailed picture keeps it detailed. */
  async function paint(c, ask, up) {
    const S = job(), from = ask || up ? [c.v[c.i]] : S.cover.own ? mine(S) : [], fine = !!up || (!!ask && isFine(c)); if (wait.get(c)) return; wait.set(c, ask ? 'กำลังแก้ภาพ' : up ? 'กำลังทำแบบละเอียด' : 'กำลังทำภาพ'); err.delete(c); show();
    try { const x = await api.makeCover({ site: S.site, p: c.p, ask, from, fine }); c.v = [...c.v, x.id].slice(-6); if (fine) c.f = [...(c.f || []), x.id].slice(-6); c.i = c.v.length - 1; if (ask) text.delete(c); if (job() === S) keep(); }
    catch (e) { if (e?.code === 'cover_off') off = true; else err.set(c, e?.message || 'ทำภาพไม่สำเร็จ ลองอีกครั้ง'); }
    wait.delete(c); show();
  }
  async function start() {
    const S = job(), not = [...(S.cover?.not || []), ...(S.cover?.list || []).map(c => c.n)].slice(-9), own = S.cover ? S.cover.own : mine(S).length > 0; plan = true; planErr = ''; show();
    try { const list = readCovers(await api.covers(send(), not, own ? mine(S).length : 0)); if (job() === S) { S.cover = { list, not, own, pick: 0 }; keep(); if (!off) list.forEach(c => paint(c)); } }
    catch (e) { planErr = e?.message || 'AI ขัดข้อง ลองกดอีกครั้ง'; }
    plan = false; show();
  }
  /** Puts the ticked picture on the cover pages. Choosing another one later replaces it. */
  function use() {
    const S = job(), c = S.cover.list[S.cover.pick], id = c.v[c.i], had = S.photos.findIndex(isMade), ph = { id, w: 1088, h: 1360 };
    if (had >= 0) { S.photos[had] = ph; seat(S, had); }
    else if (S.photos.length >= 10) return say('ใส่ได้ไม่เกิน 10 รูป เอารูปที่ไม่ใช้ออกก่อน');
    else if (!S.pages.length && !S.fb) S.photos.unshift(ph);
    else { S.photos.push(ph); const n = S.photos.length - 1; seat(S, n); }
    if (!S.pages.length && !KINDS[S.ig.k].ph) S.ig.k = rules(S.site).cover;
    keep(); go(S.pages.length || S.fb ? 3 : 2);
  }
  const copy = c => navigator.clipboard.writeText(c.p).then(() => say('คัดลอก prompt แล้ว วางใน ChatGPT ได้เลย'), () => say('คัดลอกไม่ได้ ลองอีกครั้ง'));
  /** Opens ChatGPT with the prompt filled in. It is copied too, in case the link is cut short or a sign-in page drops it. */
  const gpt = c => { navigator.clipboard?.writeText(c.p).catch(() => {}); job().cover.pick = job().cover.list.indexOf(c); keep(); open('https://chatgpt.com/?hints=image&q=' + encodeURIComponent(c.p), '_blank', 'noopener'); say('เปิด ChatGPT แล้ว ถ้าช่องข้อความว่าง ให้วางได้เลย prompt คัดลอกไว้แล้ว', 7000); render(); };
  const put = async (c, f) => { if (wait.get(c)) return; wait.set(c, 'กำลังเก็บภาพ'); show(); try { c.v = [...c.v, await keepFile(f)].slice(-6); c.i = c.v.length - 1; job().cover.pick = job().cover.list.indexOf(c); keep(); } catch { say('เปิดไฟล์นี้ไม่ได้ ลองบันทึกเป็น JPG แล้วใส่ใหม่'); } wait.delete(c); show(); };
  const paste = e => { const S = job(); if (S.step !== 1.6 || !S.cover) return; const f = [...(e.clipboardData?.files || [])].find(f => /^image\/(png|jpeg|webp)$/.test(f.type)); if (f) { e.preventDefault(); put(S.cover.list[S.cover.pick], f); } };
  addEventListener('paste', paste);
  const drop = c => ({ ondragover: e => e.preventDefault(), ondrop: e => { e.preventDefault(); const f = [...e.dataTransfer.files].find(f => /^image\//.test(f.type)); if (f) put(c, f); } });
  const file = c => h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', onchange: e => { const f = e.target.files[0]; if (f) put(c, f); } }).click();

  const Card = (c, i, C) => { const on = C.pick === i, w = wait.get(c), id = c.v[c.i]; return h('div.cv' + (on ? '.on' : ''), drop(c),
    h('button.cvim', { type: 'button', 'aria-pressed': String(on), 'aria-label': 'เลือกแบบ ' + c.n, onclick: () => { C.pick = i; keep(); render(); } }, id && photo(id, c.see), w ? h('span.cvw', null, dots(w)) : !id && h('span.cvw', null, err.get(c) || 'ยังไม่มีภาพ'), h('i.tick', { 'aria-hidden': 'true' }, on ? '✓' : '')),
    h('b', null, c.n), h('p', null, c.see), h('p.mute', null, c.mean), id && err.get(c) && h('p.err', null, err.get(c)),
    h('.row', null, !w && !id && !off && btn('ทำภาพนี้', () => paint(c), { cls: 'sm' }), off && btn('ทำใน ChatGPT', () => gpt(c), { cls: 'sm' }), h('button.link', { type: 'button', onclick: () => copy(c) }, 'คัดลอก prompt'), !w && h('button.link', { type: 'button', onclick: () => file(c) }, 'ใส่ภาพ'))); };
  const Edit = c => { const w = wait.get(c), box = h('textarea', { id: 'cv-ask', rows: 2, placeholder: 'เช่น ขยับจานขึ้นอีกนิด เอาไอน้ำออก', value: text.get(c) || '', oninput: e => text.set(c, e.target.value) }), run = t => t.trim() ? paint(c, t.trim()) : box.focus();
    return h('section.cvedit', null, h('h2', null, 'แก้แบบที่เลือก: ' + c.n),
      c.v.length > 1 && h('.thumbs', { role: 'group', 'aria-label': 'ภาพที่แก้มาแล้ว' }, c.v.map((id, i) => h('button', { type: 'button', 'aria-label': 'ภาพครั้งที่ ' + (i + 1) + (c.f?.includes(id) ? ' แบบละเอียด' : ''), 'aria-pressed': String(i === c.i), onclick: () => { c.i = i; keep(); render(); } }, photo(id, '')))),
      off ? h('p.mute', null, 'สั่งแก้ต่อในแชทเดิมของ ChatGPT แล้ววางภาพใหม่ที่นี่ ภาพเก่ายังย้อนกลับได้') : w ? dots(w) : [h('label', { for: 'cv-ask', style: 'display:block;margin:8px 0' }, 'บอกว่าอยากแก้อะไร ส่วนที่ไม่ได้พูดถึงจะคงไว้'), box, h('.row', { style: 'margin-top:10px' }, btn('แก้ภาพ', () => run(box.value)), QUICK.map(t => btn(t, () => run(t), { cls: 'sm' }))),
        h('.fine', null, isFine(c) ? h('p', null, h('b', null, 'ภาพนี้เป็นแบบละเอียดแล้ว'), ` สั่งแก้ต่อจะคิด ${FINE}`) : [btn(`ทำแบบละเอียด (${FINE})`, () => paint(c, '', true)), h('p.mute', null, 'วาดภาพเดิมซ้ำให้พื้นผิวคมขึ้น ขนาดไฟล์เท่าเดิม เหมาะกับงานลูกค้าหรือภาพอาหารใกล้ ๆ ถ้ารูปทรงผิด ให้ใช้ แก้ภาพ แทน')])]); };

  return function StepC() {
    const S = job(), C = S.cover, c = C?.list[C.pick], own = mine(S).length, busy = C?.list.some(x => wait.get(x));
    return [steps(), h('h1', null, 'ภาพปกแบบตัดต่อ'), h('p.mute', { style: 'margin-top:6px' }, 'AI ทำให้ 3 แบบจากเรื่องนี้ ติ๊กแบบที่ชอบ แล้วสั่งแก้ต่อได้ หัวข้อและโลโก้ระบบใส่ให้ทีหลัง'),
      off && h('.note', { style: 'margin-top:14px' }, h('b', null, 'ทำภาพในหน้านี้ยังไม่ได้'), h('p', null, 'กด ทำใน ChatGPT ที่แบบที่ชอบ พอได้ภาพแล้วคัดลอกภาพ กลับมาหน้านี้ แล้วกด Ctrl+V หรือ Cmd+V ภาพจะเข้าแบบที่ติ๊กไว้')),
      planErr && h('.note.row.between', { style: 'margin-top:14px' }, planErr, btn('ลองใหม่', start)),
      !C && !plan && !planErr && h('.row', { style: 'margin-top:18px' }, btn('ให้ AI ทำ 3 แบบ', start, { pri: 1 })),
      plan && h('div', { style: 'margin-top:18px' }, dots('AI กำลังอ่านเรื่องและคิดภาพ')),
      C && !plan && own > 0 && h('label.ck', null, h('input', { type: 'checkbox', id: 'cv-own', checked: C.own, onchange: e => { C.own = e.target.checked; keep(); } }), 'รอบหน้าใช้รูปที่ใส่ไว้เป็นตัวเอกของภาพ'),
      C && !plan && h('.cvs', { role: 'group', 'aria-label': 'แบบภาพปก' }, C.list.map((x, i) => Card(x, i, C))),
      C && !plan && c?.v.length > 0 && Edit(c),
      h('.bar', null, C ? btn('ขอ 3 แบบใหม่', start, { off: plan || busy }) : h('span'), h('.row', null, btn(S.pages.length || S.fb ? 'กลับไปที่ร่าง' : 'ไม่ใช้', () => go(S.pages.length || S.fb ? 3 : S.np ? 1.5 : 2)), C && btn('ใช้ภาพที่ติ๊ก', use, { pri: 1, off: plan || !c?.v.length || !!wait.get(c) })))];
  };
}
