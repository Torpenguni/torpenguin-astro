// torpenguin.com/admin/social: staff tell a story, AI drafts the posts, a team lead approves, Tor watches.
import { draw, ready, stamp, ground, KINDS, SEC, boxes, inB, lines } from './render.js';
import { SAMPLE, SAMPLE_NP, take, check, has, swapText, readFix, isStock } from './draft.js';
import { edit, TONES } from './edit.js';
import { finder } from './find.js';
import { coverer, isMade, seat } from './cover.js';
import { thinker } from './ideas.js';
import { talker } from './chat.js';
import { CHECKED, label, when } from './news.js';
import { formName } from './forms.js';
import { liner } from './line.js';
import { placer } from './place.js';
import { typist } from './type.js';
import { LOOKS, CUTS, suggest, canWhite, cut } from './logo.js';
import * as brands from './brands.js';
import * as api from './backend.js';

const IMG = import.meta.glob('./img/*', { eager: true, query: '?url', import: 'default' }), im_ = n => IMG['./img/' + n];

const $ = s => document.querySelector(s), view = $('#view');
function h(tag, a, ...kids) {
  const [t, ...c] = tag.split('.'), e = document.createElement(t || 'div'); if (c.length) e.className = c.join(' ');
  for (const k in a || {}) { const v = a[k]; if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'value') e.value = v; else if (k === 'checked') e.checked = v; else if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v === true ? '' : v); }
  e.append(...kids.flat(9).filter(x => x != null && x !== false)); return e;
}
let sayT; const say = (m, ms = 3600) => { $('#say').textContent = m; clearTimeout(sayT); sayT = setTimeout(() => $('#say').textContent = '', ms); };
const LS = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

// ---------- ข้อมูล
const blank = () => ({ id: null, step: 1, brief: '', cat: 'news', ch: { ig: true, fb: true }, ig: { k: 'bar', album: false }, fbk: 'fbcover', fba: false, np: false, news: null, idea: null, talk: true, chat: [], catBy: false, photos: [], cover: null, brands: [], heads: [], pages: [], cap: '', fb: null, fcap: '', ask: [], dirty: false, fx: [], fxs: '', when: '', rights: false, webOk: false, status: 'draft', version: 0, tab: 'ig', pi: 0, note: '', by: null, who: '', ok: '' });
let S = blank(), rules = null, first = null, jobs = null, jobErr = '', busy = null, me = null, on = true, art = {};
const isAdmin = () => me.role === 'admin', isLead = () => me.role !== 'editor', mine = j => j.by === me.id;
// งานที่กำลังทำ ทุกคนดูได้ แต่แก้ได้เฉพาะคนทำ หัวหน้าทีม และแอดมิน ส่งตรวจแล้วแก้ได้เฉพาะคนที่กำลังตรวจ
const canEdit = (j = S) => (['draft', 'back'].includes(j.status) && (!j.id || mine(j) || isLead())) || isAdmin() || (j.status === 'lead' && me.role === 'lead' && !mine(j));
const DRAFT = () => 'tp-draft-' + me.id;
const hold = () => { clearTimeout(keep.t); if (!S.id) LS.set(DRAFT(), !some(S) ? null : { ...S, photos: S.photos.filter(p => !p.id.startsWith('l:')), brands: S.brands.map(b => b.id.startsWith('l:') ? { ...b, id: '' } : b) }); };
const keep = () => { S.dirty = true; clearTimeout(keep.t); keep.t = setTimeout(hold, 400); };
/** The new post not yet stored on the server. It lives in this browser only and the board shows it, so it is never out of sight. */
const some = d => !!(d?.photos && d.ch && (d.brief?.trim() || d.photos.length || d.pages?.length || d.chat?.length));
const back = d => ({ ...blank(), talk: false, ...d, brands: d.brands || [], fba: d.fba ?? d.fbk === 'fbphotos' });
const loose = () => { if (!S.id && some(S)) return S; const d = LS.get(DRAFT()); return some(d) ? back(d) : null; };
/** Clear the editor. A new post left unsaved comes back into it, so typing never writes over it. */
const empty = () => { S = blank(); S = loose() || S; };
/** A post as the board should show it: with the edits still open in the editor. */
const jobOf = id => id === 'new' ? loose() : S.id === id && S.dirty ? S : jobs?.find(x => x.id === id);

const pics = new Map();
function pic(id, small) { // รูปที่โหลดแล้ว หรือ null แล้ววาดใหม่เมื่อโหลดเสร็จ
  if (!id) return null; const key = small ? 't:' + id : id, v = pics.get(key); if (v) return v.ok ? v.im : null;
  const im = new Image(), o = { im, ok: false }; pics.set(key, o);
  o.p = (id.startsWith('s:') ? Promise.resolve(im_(id.slice(2))) : id.startsWith('b:') ? Promise.resolve(api.mark(id.slice(2))) : api.photo(id, small)).then(u => new Promise(r => { im.onload = () => { o.ok = true; r(im); paintAll(); }; im.onerror = () => r(null); im.src = u; }), () => { pics.delete(key); return null; }); return null;
}
const photo = (id, alt) => h('img', { 'data-pic': id, src: pic(id)?.src, alt });
const getter = (job, small) => i => i == null ? null : edit(pic(job.photos[i]?.id, small), job.photos[i]);
const opts = (job, p, i, w) => ({ cat: job.cat, get: getter(job, job !== S), tor: art.tor, logo: art.logo, marks: p === job.pages[0] || p === job.fb ? brands.shown(job).map(b => ({ k: brands.keyOf(b), n: b.n, look: b.look, im: brands.face(pic(b.id), b) })).filter(m => m.im) : [], w, arrow: !p.k.startsWith('fb') && job.pages.length > 1 && i < job.pages.length - 1 });

async function addFiles(fl) {
  const fs = [...fl].filter(f => /^image\/(jpe?g|png|webp|gif)$/.test(f.type)); if (fs.length < fl.length) say('ใช้ได้เฉพาะรูป JPG PNG หรือ WebP');
  for (const f of fs.slice(0, 10 - S.photos.length)) {
    try { await addFile(f); } catch { say('เปิดรูป ' + f.name + ' ไม่ได้ ลองบันทึกเป็น JPG แล้วใส่ใหม่'); }
  }
}
async function addFile(f, more) {
      const bm = await createImageBitmap(f, { imageOrientation: 'from-image' }), k = Math.min(1, 2160 / Math.max(bm.width, bm.height)), cv = document.createElement('canvas'); cv.width = Math.round(bm.width * k); cv.height = Math.round(bm.height * k); cv.getContext('2d').drawImage(bm, 0, 0, cv.width, cv.height);
      const png = f.type === 'image/png' && hasAlpha(cv), bl = await new Promise(r => cv.toBlob(r, png ? 'image/png' : 'image/jpeg', .9)), id = 'l:' + Math.random().toString(36).slice(2), im = new Image(); im.src = URL.createObjectURL(bl); await im.decode(); pics.set(id, { im, ok: true });
      const ph = { id, w: cv.width, h: cv.height, ...more }; S.photos.push(ph); keep(); render(); upload(ph, bl, im, png);
}
/** Takes a photo out of the post and renumbers the ones after it on every page. */
function dropPhoto(i) {
  S.photos.splice(i, 1); const fx = q => { if (q?.ph) { const ix = q.ph.map((x, j) => [x === i ? null : x > i ? x - 1 : x, q.f?.[j]]).filter(x => x[0] != null); q.ph = ix.map(x => x[0]); q.f = ix.map(x => x[1]); } };
  S.pages.forEach(fx); fx(S.fb); if (S.fb?.xs) S.fb.xs = S.fb.xs.filter(x => x !== i).map(x => x > i ? x - 1 : x); keep(); render();
}
/** Puts a logo file on a brand. */
async function addLogo(b, f) {
  if (!f || !/^image\/(jpe?g|png|webp)$/.test(f.type)) return say('โลโก้ใช้ไฟล์ PNG JPG หรือ WebP');
  try {
    const cv = brands.trim(await createImageBitmap(f)), bl = await new Promise(r => cv.toBlob(r, 'image/png')), id = 'l:' + Math.random().toString(36).slice(2), im = new Image(); im.src = URL.createObjectURL(bl); await im.decode();
    const w = suggest(im); Object.assign(b, { id, off: false, cut: w.cut, look: w.look }); pics.set(id, { im, ok: true }); keep(); render(); tune(b); say(w.say || 'ใส่โลโก้แล้ว ปรับได้ใต้ภาพ', w.say ? 8000 : 4000); upload(b, bl, im, true);
  } catch { say('เปิดไฟล์โลโก้ไม่ได้ ลองบันทึกเป็น PNG แล้วใส่ใหม่'); }
}
const hasAlpha = cv => { const c = document.createElement('canvas'); c.width = c.height = 40; const x = c.getContext('2d'); x.drawImage(cv, 0, 0, 40, 40); return x.getImageData(0, 0, 40, 40).data.some((v, i) => i % 4 === 3 && v < 250); };
const ups = new Set();
function upload(ph, bl, im, png) {
  const job = (async () => { const id = await api.upload(bl, await small(im, 480), png); pics.set(id, pics.get(ph.id)); ph.id = id; keep(); })().catch(() => say('เก็บรูปขึ้นระบบไม่ได้ ลบรูปนั้นแล้วใส่ใหม่', 7000)).finally(() => ups.delete(job)); ups.add(job);
}

// ---------- หน้าหลัก
const NAV = ['new', 'jobs', 'rules'], here = () => NAV.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'new';
let last = '';
function render(top) {
  const v = here(), key = v + S.step + (S.id || '') + !!busy; document.querySelectorAll('.sub a').forEach(a => a.hash === '#' + (v === 'new' && S.id ? 'jobs' : v) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  const y = scrollY; view.replaceChildren(...[v === 'jobs' ? Jobs() : v === 'rules' ? Rules() : busy ? Wait() : ({ 1: S.talk ? Talk : Step1, 1.2: StepI, 1.5: StepF, 1.6: StepC, 2: Step2, 3: Step3 })[S.step]()].flat().filter(Boolean)); paintAll();
  scrollTo(0, top || key !== last ? 0 : y); last = key;
}
addEventListener('hashchange', () => render(true));
const go = n => { S.step = n; keep(); render(true); };
const steps = () => h('.steps', null, [[1, S.talk ? 'คุยกับ AI' : 'เรื่องและช่องทาง'], !S.talk && [1.2, 'เลือกมุม'], S.np && [1.5, 'หารูป'], (S.cover || S.step === 1.6) && [1.6, 'ภาพปก'], [2, 'รูปแบบ'], [3, 'ตรวจและแก้']].filter(Boolean).map(([n, t], i) => { const x = i + 1 + ' ' + t, can = n < S.step || (S.pages.length || S.fb); return n === S.step ? h('b', { 'aria-current': 'step' }, x) : can ? h('button', { onclick: () => go(n) }, x) : h('span', null, x); }));
const btn = (t, on, a = {}) => h('button.btn' + (a.pri ? '.pri' : '') + (a.cls ? '.' + a.cls : ''), { type: 'button', onclick: on, 'aria-pressed': a.on == null ? null : String(!!a.on), disabled: a.off, style: a.style }, t);

const isA = k => k === 'ig' ? S.ig.album : S.fba;
const setA = (k, v) => { if (k === 'ig') S.ig.album = v; else { S.fba = v; if (!v && S.fbk === 'fbphotos') S.fbk = 'fbcover'; } keep(); render(); };
const kindOf = (k, t) => h('.seg', { role: 'group', 'aria-label': 'ชนิดโพสต์ ' + t }, [[false, 'Single post', '1 ภาพ'], [true, 'Photo album', k === 'ig' ? '5–7 หน้า' : 'หลายภาพ']].map(([v, a, b]) => h('button', { type: 'button', 'aria-pressed': String(isA(k) === v), onclick: () => setA(k, v) }, h('b', null, a), h('span', null, b))));
const way = () => h('.seg.way', { role: 'group', 'aria-label': 'วิธีเริ่ม' }, [[true, 'คุยกับ AI'], [false, 'กรอกเอง']].map(([v, t]) => h('button', { type: 'button', 'aria-pressed': String(S.talk === v), onclick: () => { S.talk = v; keep(); render(true); } }, h('b', null, t))));
const Talk = () => TalkPane([h('.row.between', null, steps(), S.chat.length || S.brief || S.photos.length ? h('button.link', { type: 'button', onclick: reset }, 'เริ่มใหม่') : null), h('.row.between', null, h('h1', null, 'วันนี้จะเล่าเรื่องอะไร'), way())]);
/** One choice for both channels, so at least one is always on. */
const where = () => { const v = S.ch.ig && S.ch.fb ? 'both' : S.ch.fb ? 'fb' : 'ig'; return h('.seg.where', { role: 'group', 'aria-label': 'ลงช่องทางไหน' }, [['both', 'ทั้งสองช่องทาง'], ['ig', 'Instagram'], ['fb', 'Facebook']].map(([k, t]) => h('button', { type: 'button', 'aria-pressed': String(v === k), onclick: () => { S.ch = { ig: k !== 'fb', fb: k !== 'ig' }; if (!S.ch[S.tab]) S.tab = S.ch.ig ? 'ig' : 'fb'; keep(); render(); } }, h('b', null, t)))); };
function Step1() {
  let msg; const fi = h('input', { type: 'file', id: 'files', accept: 'image/jpeg,image/png,image/webp', multiple: true, hidden: true, onchange: e => { addFiles(e.target.files); e.target.value = ''; } });
  const dz = h('.drop' + (S.photos.length ? '' : '.none'), { ondragover: e => { e.preventDefault(); dz.classList.add('over'); }, ondragleave: () => dz.classList.remove('over'), ondrop: e => { e.preventDefault(); dz.classList.remove('over'); addFiles(e.dataTransfer.files); } },
    S.photos.map((p, i) => h('.ph', null, photo(p.id, 'รูปที่ ' + (i + 1)), h('button', { type: 'button', 'aria-label': 'ลบรูปที่ ' + (i + 1), onclick: () => dropPhoto(i) }, '×'))),
    S.photos.length < 10 && h('button.add', { type: 'button', onclick: () => fi.click() }, S.photos.length ? 'เพิ่มรูป' : 'เพิ่มรูป หรือลากมาวาง'), fi);
  const ch = (k, t, d, im) => S.ch[k] && h('div', null, h('.card.still', null, h('.im', null, h('img', { src: im_(im), alt: '' })), h('.tx', null, h('b', null, t), h('span', null, d))), kindOf(k, t));
  const next = () => { msg.textContent = S.brief.trim().length < 20 ? 'เล่าเรื่องอีกนิด อย่างน้อยหนึ่งประโยค' : !S.ch.ig && !S.ch.fb ? 'เลือกช่องทางอย่างน้อย 1 ช่อง' : ''; if (!msg.textContent) go(1.2); };
  const has = v => { S.np = v; keep(); render(); };
  const photos = h('div', null, h('.seg.has', { role: 'group', 'aria-label': 'มีรูปหรือยัง' }, h('button', { type: 'button', 'aria-pressed': String(!S.np), onclick: () => has(false) }, h('b', null, 'มีรูปแล้ว')), h('button', { type: 'button', 'aria-pressed': String(!!S.np), onclick: () => has(true) }, h('b', null, 'ยังไม่มีรูป'))),
    S.np && h('p.mute', { style: 'margin:10px 2px' }, S.photos.length ? `เลือกไว้แล้ว ${S.photos.length} รูป หาเพิ่มหรือเปลี่ยนได้หลังเลือกมุม` : 'หลังเลือกมุม AI หารูปมาให้เลือก แล้วตัดและแต่งให้เข้ากับโพสต์'), (!S.np || S.photos.length > 0) && dz);
  return [steps(), h('.row.between', null, h('h1', null, 'วันนี้จะเล่าเรื่องอะไร'), h('.row', { style: 'gap:18px' }, way(), S.brief || S.photos.length ? h('button.link', { type: 'button', onclick: reset }, 'เริ่มใหม่') : h('button.link', { type: 'button', onclick: () => { const x = S.np ? SAMPLE_NP : SAMPLE; S = { ...blank(), talk: false, np: S.np, brief: x.brief, cat: x.cat, photos: x.photos.map(id => ({ id })) }; keep(); render(); } }, 'ลองด้วยเรื่องตัวอย่าง'))),
    h('.brief', null, h('textarea', { id: 'brief', 'aria-label': 'เรื่องที่จะเล่า', placeholder: 'วางข่าว ข้อมูล บทสัมภาษณ์ หรือพิมพ์สรุปสั้น ๆ\nใส่ตัวเลข ชื่อคน และที่มาให้ครบ AI จะใช้เฉพาะข้อมูลตรงนี้', value: S.brief, oninput: e => { S.brief = e.target.value; keep(); } }), photos),
    h('section', null, h('h2', null, 'หมวด'), h('.row', null, Object.keys(SEC).map(c => btn(c, () => { S.cat = c; keep(); render(); }, { on: S.cat === c, cls: 'cat', style: '--c:' + SEC[c] }))), HINT[S.cat] && h('p.mute', { style: 'margin-top:10px' }, HINT[S.cat])),
    h('section', null, h('h2', null, 'ลงช่องทางไหน'), where(), h('.pick.two', { style: 'margin-top:14px' }, ch('ig', 'Instagram', 'สีตามหมวด แคปชันสั้น', 'ig1.jpg'), ch('fb', 'Facebook', 'หัวข้อเหลือง แคปชันยาว', 'fb1.jpg'))),
    h('.bar', null, msg = h('span.err', { role: 'alert' }), btn('ให้ AI คิดมุม', next, { pri: 1 }))];
}
/** From the board: a post still unsaved is opened, not thrown away. "เริ่มใหม่" in the editor is where it is cleared. */
async function fresh() { const d = loose(); if (d) { await open(d); say('มีโพสต์ทำค้างไว้ ทำต่อได้เลย ถ้าไม่ใช้แล้วกด "เริ่มใหม่" ในขั้นแรก', 7000); } else if (await leave()) reset(); }
function reset() { if (S.news && !S.id) api.dropNews(S.news.id).catch(() => {}); const talk = S.talk; if (!S.id) LS.set(DRAFT(), null); empty(); if (!some(S)) S.talk = talk; location.hash = '#new'; render(true); }

const TIP = { news: ['bar', 'list', 'quote'], interview: ['bar', 'white', 'quote'], knowledge: ['text', 'visual', 'list'], 'case study': ['split', 'bar', 'list'], event: ['white', 'bar', 'list'], 'good tables': ['white', 'quote', 'split'] };
const HINT = { 'good tables': 'ร้านที่ดีต่อคนอื่น เล่าให้ครบว่าดีกับใคร ทำอะไรจริง และเห็นผลอย่างไร เช่น พนักงาน เกษตรกร ชุมชน หรือสิ่งแวดล้อม' };
function Step2() {
  let msg; const card = (k, on, set, tip) => { const K = KINDS[k], lack = K.ph > S.photos.length; return h('button.card', { type: 'button', 'aria-pressed': String(on), onclick: () => { set(k); keep(); render(); } }, h('.im', null, h('img', { src: im_(K.img), alt: 'ตัวอย่าง ' + K.n })), h('.tx', null, h('b', null, K.n, tip && h('em', null, 'แนะนำ')), h('span', null, lack ? 'ใช้ ' + K.ph + ' รูป ตอนนี้มี ' + S.photos.length : K.d))); };
  const ig = ['bar', 'white', 'split', 'text', 'visual', 'clip', 'quote', 'list'], tip = S.idea?.k ? [S.idea.k] : TIP[S.cat]; ig.sort((a, b) => (tip.includes(b) - tip.includes(a)));
  const run = () => {
    const a = S.ch.ig ? KINDS[S.ig.k].ph : 0, b = S.ch.fb ? KINDS[S.fbk].ph + (S.fba ? 1 : 0) : 0, need = Math.max(a, b), who = a === need ? KINDS[S.ig.k].n : (S.fba ? 'Photo album ของ Facebook' : KINDS[S.fbk].n);
    msg.replaceChildren(); if (need > S.photos.length) return msg.append(`${who} ใช้อย่างน้อย ${need} รูป ตอนนี้มี ${S.photos.length} `, h('button.link', { type: 'button', onclick: () => go(S.np ? 1.5 : 1) }, S.np ? 'หารูปเพิ่ม' : 'กลับไปเพิ่มรูป'));
    ai();
  };
  return [steps(), h('.note.row.between', { style: 'margin-bottom:22px' }, h('span', null, S.photos.some(isMade) ? 'ปกใช้ภาพตัดต่อที่ AI ทำไว้แล้ว' : 'อยากได้ปกแบบตัดต่อภาพ ให้ AI ทำ 3 แบบมาเลือก'), btn(S.cover ? 'เปิดดูหรือแก้ภาพ' : 'ทำภาพปก', () => go(1.6))),
    S.ch.ig && h('div', null, h('.row.between', null, h('h1', null, 'เลือกหน้าตาโพสต์ Instagram'), kindOf('ig', 'Instagram')), h('p.mute', { style: 'margin:6px 0 16px' }, S.ig.album ? 'แบบที่เลือกใช้เป็นหน้าปก AI จัดหน้าในให้' : 'ทุกแบบใช้สีของหมวด ' + S.cat), h('.pick', null, ig.map(k => card(k, S.ig.k === k, x => S.ig.k = x, tip.includes(k))))),
    S.ch.fb && h('section', null, h('.row.between', null, h(S.ch.ig ? 'h2' : 'h1', null, 'หน้าตาโพสต์ Facebook'), kindOf('fb', 'Facebook')), S.fba && h('p.mute', { style: 'margin-top:6px' }, 'ปก 1 ภาพ ตามด้วยภาพจริง หรือลงภาพจริงล้วน'), h('.pick.three', { style: 'margin-top:14px' }, (S.fba ? ['fbcover', 'fbbrand', 'fbphotos'] : ['fbcover', 'fbbrand']).map(k => card(k, S.fbk === k, x => S.fbk = x)))),
    h('.bar', null, msg = h('span.err', { role: 'alert' }), btn(S.pages.length || S.fb ? 'ให้ AI ร่างใหม่ทั้งหมด' : 'ให้ AI ร่าง', run, { pri: 1 }))];
}

// ---------- AI
async function ai(ask) {
  if (ups.size) { say('กำลังเก็บรูป รอสักครู่'); await Promise.all(ups); } if ([...S.photos, ...S.brands].some(p => p.id.startsWith('l:'))) return say('มีรูปที่เก็บขึ้นระบบไม่ได้ ใส่รูปหรือโลโก้นั้นใหม่', 7000);
  const ctl = new AbortController(), t0 = Date.now(); busy = { ctl, ask, t: ask ? 'AI กำลังแก้ร่าง' : 'AI กำลังร่างโพสต์' }; render(true); const tick = setInterval(() => { const e = $('#sec'); if (e) e.textContent = Math.round((Date.now() - t0) / 1000) + ' วินาที'; }, 1000);
  let e1 = '';
  try {
    const images = await Promise.all(S.photos.map(async p => { pic(p.id); const o = pics.get(p.id), im = o && (o.ok ? o.im : await o.p); if (!im) throw new Error('เปิดรูปบางรูปไม่ได้ ลบแล้วใส่ใหม่'); return b64(await small(edit(im, p), 900)); }));
    const { draft, left } = await api.draft(send(), ask, images, ctl.signal);
    const before = JSON.stringify(S); try { take(S, draft, KINDS); S.brands = brands.merge(S.brands, draft.brands, jobs); const mk = S.photos.findIndex(isMade); if (mk >= 0 && !ask) seat(S, mk); } catch { S = JSON.parse(before); throw new Error('AI ตอบไม่ครบ กดอีกครั้ง ถ้ายังไม่ได้ให้ย่อเรื่องลง'); }
    S.step = 3; S.tab = S.ch.ig ? (ask ? S.tab : 'ig') : 'fb'; S.fx = []; keep(); facts(); if (left <= 5) e1 = `วันนี้ใช้ AI ร่างได้อีก ${left} ครั้ง`;
  } catch (e) { if (e?.code !== 'cancelled') e1 = e?.message || 'AI ขัดข้อง ลองกดอีกครั้ง'; }
  clearInterval(tick); busy = null; render(true); if (e1) say(e1, 9000);
}
const send = () => { const { step, tab, pi, id, version, status, note, by, who, ok, dirty, at, ...d } = S; return JSON.parse(JSON.stringify(d)); };
const b64 = bl => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(bl); });
async function facts() { // ตรวจข้อเท็จจริงเองทันทีหลังได้ร่าง
  const J = S; J.fxs = 'run'; J.fx = []; paintAll();
  try { J.fx = readFix(J, await api.facts(send())); J.fxs = 'ok'; } catch (e) { J.fxs = 'err'; }
  if (S === J) { keep(); paintAll(); }
}
const fixOne = (v, all) => { if (all) S.fx.forEach(f => swapText(S, f.x, f.z)); else swapText(S, v.x, v.z); S.fx = all ? [] : S.fx.filter(f => f !== v && has(S, f.x)); keep(); render(); };
function Facts() {
  if (S.fxs === 'run') return h('.note.row', { style: 'margin-bottom:14px', role: 'status' }, 'AI กำลังตรวจข้อเท็จจริงเทียบกับเรื่องต้นทาง');
  if (S.fxs === 'err') return h('.note.row.between', { style: 'margin-bottom:14px' }, 'ตรวจข้อเท็จจริงไม่สำเร็จ', btn('ตรวจอีกครั้ง', facts));
  if (!S.fxs) return null; if (!S.fx.length) return h('.row.between.okay', { style: 'margin-bottom:14px' }, h('span', null, '✓ AI ตรวจข้อเท็จจริงแล้ว'), h('button.link', { type: 'button', onclick: facts }, 'ตรวจอีกครั้ง'));
  return h('.note', { style: 'margin-bottom:14px' }, h('.row.between', null, h('b', null, `ไม่ตรงกับต้นทาง ${S.fx.length} จุด`), btn('แก้ทั้งหมด', () => fixOne(null, true))), S.fx.map(v => h('.fx', null, h('p', null, h('del', null, v.x), ' ', h('ins', null, v.z || 'ตัดออก')), h('small', null, v.y), h('.row', null, h('button.link', { type: 'button', onclick: () => fixOne(v) }, 'แก้จุดนี้'), h('button.link', { type: 'button', onclick: () => { S.fx = S.fx.filter(f => f !== v); keep(); paintAll(); } }, 'คงไว้')))));
}
const small = (im, max) => { const w = im.naturalWidth || im.width, hh = im.naturalHeight || im.height, k = Math.min(1, max / Math.max(w, hh)), c = document.createElement('canvas'); c.width = w * k; c.height = hh * k; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); return new Promise(r => c.toBlob(r, 'image/jpeg', .82)); };
const Wait = () => h('.wait', null, h('img.dot', { src: im_('penguin.png'), alt: '' }), h('h1', { id: 'doing', role: 'status' }, busy.t), h('p.mute', { style: 'margin:8px 0 20px' }, 'ปกติไม่เกิน 1 นาที ผ่านไปแล้ว ', h('span', { id: 'sec' }, '0 วินาที')), btn('หยุด', () => busy.ctl.abort()));

// ---------- ตรวจและแก้
const LAB = { t: ['หัวข้อบนภาพ', 2], s: ['ข้อความเล็ก', 3], src: ['ที่มา', 1], q: ['คำพูด', 4, 'ใส่ ** หน้าและหลังคำที่อยากให้หนา'], n: ['ชื่อคนพูด', 1], r: ['ตำแหน่ง', 1], rows: ['รายการ', 5, 'บรรทัดละข้อ ใช้ | คั่นสองช่อง'], tot: ['บรรทัดรวม', 1, 'ใช้ | คั่นชื่อกับค่า'], hd: ['หัวใบเสร็จ', 1, 'ใช้ | คั่นซ้ายกับขวา'], b: ['ข้อสรุปตัวหนา', 1], st: ['คำอธิบายใต้หัวข้อ', 1], num: ['เลขข้อ', 1], tag: ['ป้ายมุมสลิป', 1], p0: ['คำพูดช่อง 1', 2], p1: ['คำพูดช่อง 2', 2], p2: ['คำพูดช่อง 3', 2] };
const cur = () => S.tab === 'fb' ? S.fb : S.pages[S.pi];
const input = (id, v, on, rows) => rows > 1 ? h('textarea', { id, rows, value: v || '', oninput: e => on(e.target.value) }) : h('input', { type: 'text', id, value: v || '', oninput: e => on(e.target.value) });
const touch = () => { keep(); clearTimeout(touch.t); touch.t = setTimeout(paintAll, 60); };
function Step3() {
  const P = cur(), fb = S.tab === 'fb', K = KINDS[P?.k]; if (!P) { S.step = 2; return Step2(); }
  const rev = Review(), raw = P.k === 'fbphotos';
  const swap = (i, dx) => { const a = S.pages, j = i + dx; if (j < 0 || j >= a.length) return;[a[i], a[j]] = [a[j], a[i]]; S.pi = j; keep(); render(); };
  const cvs = h('canvas.big' + (K.ph ? '.drag' : ''), { id: 'big', role: 'img', 'aria-label': 'ภาพโพสต์ ' + lines(P.t || P.q || P.p0).join(' '), tabindex: K.ph ? 0 : null }); if (K.ph && !raw && canEdit()) dragger(cvs, P); const cv = raw ? null : Place.stage(cvs, P, canEdit());
  const prev = h('.prev', null, raw ? h('.drop', { style: 'border:0;padding:0' }, P.ph.map(i => h('.ph.wm', null, photo(S.photos[i]?.id, 'รูปที่ ' + (i + 1))))) : [cv[0], Type.stage(cv[0], cvs, P, canEdit(), cv[1])],
    !fb && S.pages.length > 1 && h('.strip', { role: 'group', 'aria-label': 'หน้าในอัลบั้ม' }, S.pages.map((p, i) => h('button', { type: 'button', 'aria-label': 'หน้า ' + (i + 1), 'aria-pressed': String(i === S.pi), onclick: () => { S.pi = i; render(); } }, h('canvas', { 'data-p': i })))),
    !fb && S.pages.length > 1 && h('.row.between', null, h('span', null, `หน้า ${S.pi + 1} จาก ${S.pages.length}`), canEdit() && h('.row', null, S.pi > 1 && h('button.link', { type: 'button', onclick: () => swap(S.pi, -1) }, 'เลื่อนขึ้นก่อน'), S.pi > 0 && S.pi < S.pages.length - 1 && h('button.link', { type: 'button', onclick: () => swap(S.pi, 1) }, 'เลื่อนไปหลัง'), S.pi > 0 && S.pages.length > 2 && h('button.link', { type: 'button', onclick: () => { S.pages.splice(S.pi, 1); S.pi--; keep(); render(); } }, 'ลบหน้านี้'))),
    !raw && canEdit() && h('p.mute', { style: 'font-size:14px;margin-top:8px' }, K.ph ? 'กดตัวหนังสือเพื่อพิมพ์แก้ กดรูปเพื่อเปลี่ยน ลากรูปเพื่อเลื่อน' : 'กดตัวหนังสือเพื่อพิมพ์แก้ กดพื้นหลังเพื่อเปลี่ยนสี'), cv?.[1],
    fb && S.fba && !raw && h('.after', null, (P.xs || []).map(i => S.photos[i] && h('.wm', null, photo(S.photos[i].id, 'ภาพต่อจากปก')))));
  const al = fb && S.fba ? (raw ? P.ph : P.xs ||= []) : null, slots = ['รูป'], names = P.k === 'split' ? ['รูปซ้ายบน', 'รูปขวาล่าง'] : P.k === 'clip' ? ['รูปช่อง 1', 'รูปช่อง 2', 'รูปช่อง 3'] : P.k === 'fbbrand' ? ['รูปร้าน', 'โลโก้'] : slots, slotN = P.k === 'fbbrand' && brands.shown(S)[0]?.id ? 1 : K.ph;
  const photos = K.ph > 0 && !raw && S.photos.length > 0 && Array.from({ length: slotN }, (_, j) => h('.f', { style: 'margin-top:16px' }, h('b', null, names[j]), h('.thumbs', null, S.photos.map((p, i) => h('button', { type: 'button', 'aria-label': names[j] + ' ใช้รูปที่ ' + (i + 1), 'aria-pressed': String(P.ph[j] === i), onclick: () => { P.ph[j] = i; (P.f ||= [])[j] = [.5, .4, 1]; keep(); render(); } }, photo(p.id, ''))), j === 0 && (fb || S.pi === 0) && brands.shown(S).filter(b => b.id).map(b => h('button.lgt', { type: 'button', 'aria-label': 'ปรับโลโก้ ' + b.n, onclick: () => tune(b) }, photo(b.id, '')))), h('label', { style: 'display:block' }, h('span.mute', { style: 'font-size:14px' }, 'ขยายรูป'), h('input', { type: 'range', id: 'z' + j, min: 1, max: 2.5, step: .05, value: P.f?.[j]?.[2] || 1, oninput: e => { ((P.f ||= [])[j] ||= [.5, .4, 1])[2] = +e.target.value; touch(); } })), P.k === 'fbbrand' && j === 1 && [['ซ้ายขวา', 0], ['ขึ้นลง', 1]].map(([t, n]) => h('label', { style: 'display:block' }, h('span.mute', { style: 'font-size:14px' }, 'เลื่อนรูปในวงกลม ' + t), h('input', { type: 'range', id: 'c' + n, min: 0, max: 1, step: .02, value: P.f?.[j]?.[n] ?? .5, oninput: e => { ((P.f ||= [])[j] ||= [.5, .4, 1])[n] = +e.target.value; touch(); } }))), Tools(S.photos[P.ph[j]], P.ph[j])));
  const album = al && h('.f', { style: 'margin-top:18px' }, h('b', null, raw ? 'ภาพในอัลบั้ม' : 'ภาพที่ลงต่อจากปก'), h('.thumbs', null, S.photos.map((p, i) => { const n = al.indexOf(i); return h('button.num', { type: 'button', 'aria-label': 'รูปที่ ' + (i + 1), 'aria-pressed': String(n >= 0), onclick: () => { if (n < 0) al.push(i); else if (al.length > 1) al.splice(n, 1); else return say('อัลบั้มต้องมีภาพอย่างน้อย 1 ภาพ'); keep(); render(); } }, photo(p.id, ''), n >= 0 && h('i', null, String(n + 1 + (raw ? 0 : 1)))); })), h('small.mute', null, 'กดเพื่อใส่หรือเอาออก เลขคือลำดับในอัลบั้ม'));
  const showHeads = S.heads.length > 1 && P.t != null && (fb || S.pi === 0) && !['visual', 'slip'].includes(P.k);
  const alt = !fb && S.pages.length > 1 && S.pi > 0 ? (S.photos.length ? ['point', 'white', 'bar', 'quote'] : []).concat('text', 'list', 'visual', 'slip') : null;
  const askB = h('textarea', { id: 'ask', rows: 2, placeholder: 'เช่น หัวข้อสั้นกว่านี้ หรือเปลี่ยนหน้า 3 เป็นตัวเลข' });
  const cap = fb ? 'fcap' : 'cap', cb = h('textarea', { id: cap, rows: fb ? 14 : 9, value: S[cap], oninput: e => { S[cap] = e.target.value; touch(); } });
  const lock = !canEdit(); queueMicrotask(() => { if (lock) document.querySelectorAll('.ed :is(textarea,input,select,.heads button,.thumbs button,.edit)').forEach(e => { e.disabled = true; }); });
  return [S.id && (S.status !== 'draft' || lock) ? h('.steps', null, h('button', { onclick: () => location.hash = '#jobs' }, 'กลับไปงานทั้งหมด')) : steps(), lock && ['draft', 'back'].includes(S.status) && h('.note', { style: 'margin-bottom:16px' }, `งานของ ${S.who} ดูได้ แต่แก้ได้เฉพาะคนทำ หัวหน้าทีม และแอดมิน`), rev, ...News(),
    S.ch.ig && S.ch.fb && S.pages.length && S.fb && h('.row', null, btn('Instagram', () => { S.tab = 'ig'; render(); }, { on: !fb }), btn('Facebook', () => { S.tab = 'fb'; render(); }, { on: fb })),
    h('.ed' + (lock ? '.locked' : ''), null, h('div', null, prev, h('.row', { style: 'margin-top:14px' }, btn(al ? `ดาวน์โหลด ${al.length + (raw ? 0 : 1)} ภาพ` : !fb && S.pages.length > 1 ? `ดาวน์โหลด ${S.pages.length} หน้า` : 'ดาวน์โหลดรูป', save), btn('คัดลอกแคปชัน', () => navigator.clipboard.writeText(S[cap]).then(() => say('คัดลอกแคปชันแล้ว'), () => { cb.focus(); cb.select(); say('กด Ctrl+C หรือ Cmd+C เพื่อคัดลอก'); })))),
      h('div', null, h('div', { id: 'checks' }),
        showHeads && h('div', { style: 'margin-top:4px' }, h('h2', null, 'เลือกหัวข้อที่ใช่'), h('.heads', null, S.heads.map(t => h('button', { type: 'button', 'aria-pressed': String(lines(t).join() === lines(P.t).join()), onclick: () => { P.t = t; keep(); render(); } }, lines(t).join(' '))))),
        alt && h('label.f', null, h('b', null, 'รูปแบบของหน้านี้'), h('select', { id: 'kind', onchange: e => { P.k = e.target.value; const n = KINDS[P.k].ph; P.ph = (P.ph || []).slice(0, n); while (P.ph.length < n) P.ph.push(0); P.f = P.ph.map((_, i) => P.f?.[i] || [.5, .4, 1]); keep(); render(); } }, alt.map(k => h('option', { value: k, selected: k === P.k }, KINDS[k].n)))),
        K.f.map(f => f === 'tor' ? art.tor && h('label.ck', { style: 'margin-top:10px' }, h('input', { type: 'checkbox', id: 'tor', checked: P.tor, onchange: e => { P.tor = e.target.checked; touch(); } }), 'ใส่รูปต่อเพนกวิน') : h('label.f', null, h('b', null, LAB[f][0]), input('f-' + f, P[f], v => { P[f] = v; touch(); }, LAB[f][1]), LAB[f][2] && h('small', null, LAB[f][2]))),
        !raw && !lock && Looks(P, fb), !raw && (fb || S.pi === 0) && Brands(), photos, !lock && K.ph > 0 && h('div', { style: 'margin-top:10px' }, h('button.link', { type: 'button', onclick: () => { S.np = true; go(1.5); } }, 'หารูปเพิ่ม'), (fb || S.pi === 0) && h('button.link', { type: 'button', style: 'margin-left:18px', onclick: () => go(1.6) }, S.cover ? 'แก้ภาพปกที่ AI ทำ' : 'ให้ AI ทำภาพปก 3 แบบ')), album, !timed() && When(), h('label.f', null, h('b', null, 'แคปชัน ' + (fb ? 'Facebook' : 'Instagram')), cb),
        !lock && h('.f', { style: 'margin-top:22px' }, h('label', { for: 'ask' }, h('b', { style: 'font-weight:600' }, 'บอก AI ให้แก้')), h('div', { style: 'margin:6px 0 8px' }, askB), btn('ให้ AI แก้', () => askB.value.trim() ? ai(askB.value.trim()) : askB.focus())),
        S.id && (isAdmin() || (mine(S) && ['draft', 'back'].includes(S.status))) && Del())), Send()];
}
/** The colour behind the words and the size of every text on this page. Kept on the page itself: bg, and z = { all, <field>: times the usual size }. */
const COLOURS = [['#0a0a0a', 'ดำ'], ['#ffffff', 'ขาว'], ['#f7f3ea', 'ครีม'], [SEC.news, 'ฟ้า'], [SEC.interview, 'ชมพู'], [SEC.knowledge, 'เหลือง'], [SEC['case study'], 'ม่วง'], [SEC.event, 'เขียว'], [SEC['good tables'], 'ส้ม']];
const paint = () => { keep(); requestAnimationFrame(big); clearTimeout(touch.t); touch.t = setTimeout(paintAll, 150); };
const setColour = (P, v) => { if (v) P.bg = v; else delete P.bg; syncForm(P); paint(); };
const setSize = (P, k, v) => { if (v === 100) { if (P.z) { delete P.z[k]; if (!Object.keys(P.z).length) delete P.z; } } else (P.z ||= {})[k] = v / 100; syncForm(P); paint(); };
const sizeOf = (P, k) => Math.round((P.z?.[k] || 1) * 100);
/** The same page can be changed on the picture and in the form: this brings every control in line with it. */
function syncForm(P) {
  const put = (e, v) => { if (e && e !== document.activeElement && e.value !== v) e.value = v; };
  KINDS[P.k].f.forEach(f => put($('#f-' + f), P[f] == null ? '' : String(P[f])));
  document.querySelectorAll('[data-sz]').forEach(e => { const v = sizeOf(P, e.dataset.sz); put(e, String(v)); e.nextSibling.textContent = v + '%'; });
  document.querySelectorAll('.sws').forEach(w => { const b = [...w.querySelectorAll('button')], own = w.querySelector('.own'); b.forEach(x => x.setAttribute('aria-pressed', String(x.dataset.v === (P.bg || '')))); own.classList.toggle('on', !!P.bg && !b.some(x => x.dataset.v === P.bg)); put(own.firstChild, P.bg || ground(P.k, S.cat)); });
}
function Swatches(P) {
  const usual = ground(P.k, S.cat);
  return h('.sws', { role: 'group', 'aria-label': 'สีพื้นหลัง' }, [[null, 'สีเดิม'], ...COLOURS.filter(([v]) => v !== usual && !(usual === '#000000' && v === '#0a0a0a'))].map(([v, n]) => h('button', { type: 'button', style: '--c:' + (v || usual), 'data-v': v || '', title: n, 'aria-pressed': String((v || '') === (P.bg || '')), 'aria-label': 'พื้นหลังสี' + (v ? n : 'เดิม'), onclick: () => setColour(P, v) })),
    h('label.own' + (P.bg && !COLOURS.some(([v]) => v === P.bg) ? '.on' : ''), { title: 'เลือกสีเอง' }, h('input', { type: 'color', value: P.bg || usual, 'aria-label': 'เลือกสีพื้นหลังเอง', oninput: e => setColour(P, e.target.value) }), h('span', null, 'เลือกเอง')));
}
const SizeRow = (P, k, n) => h('label.sz' + (k === 'all' ? '.all' : ''), null, h('span', null, n), h('input', { type: 'range', 'data-sz': k, min: 50, max: 200, step: 5, value: sizeOf(P, k), oninput: e => { setSize(P, k, +e.target.value); e.target.nextSibling.textContent = e.target.value + '%'; } }), h('output', null, sizeOf(P, k) + '%'), h('small', { 'data-full': k, hidden: true }, 'เต็มพื้นที่แล้ว'));
const labelName = (P, fb) => fb || ['visual', 'slip'].includes(P.k) ? 'คำว่า torpenguin' : 'torpenguin และหมวด';
function Looks(P, fb) {
  return h('.f.looks', { style: 'margin-top:22px' }, h('b', null, 'สีพื้นหลัง'), Swatches(P),
    KINDS[P.k].ph > 0 && h('small.mute', null, 'สีจะอยู่ส่วนที่มีตัวหนังสือ รูปยังเหมือนเดิม'), h('.row.between', { style: 'margin-top:18px' }, h('b', null, 'ขนาดตัวหนังสือ'), h('button.link', { type: 'button', onclick: () => { delete P.z; syncForm(P); paint(); } }, 'คืนขนาดเดิม')),
    [['all', 'ทุกข้อความ'], ...KINDS[P.k].f.filter(f => f !== 'tor').map(f => [f, LAB[f][0]]), ['lb', labelName(P, fb)]].map(([k, n]) => SizeRow(P, k, n)),
    !fb && S.pages.length > 1 && h('button.link', { type: 'button', onclick: () => { S.pages.forEach(q => { if (q === P) return; for (const k of ['bg', 'z']) if (P[k]) q[k] = JSON.parse(JSON.stringify(P[k])); else delete q[k]; }); keep(); paintAll(); say('ใช้สีและขนาดนี้กับทุกหน้าแล้ว'); } }, 'ใช้สีและขนาดนี้กับทุกหน้า'));
}
/** Editing on the picture itself. What is shown under the picture for the thing that was clicked. */
const Type = typist({ h, redraw: () => requestAnimationFrame(big), leave: () => Place.clear(), lines: k => LAB[k]?.[1] || 1, changed: () => { syncForm(cur()); keep(); clearTimeout(touch.t); touch.t = setTimeout(paintAll, 250); },
  panel: {
    text: (k, typing) => { const P = cur(); return [h('b', null, k === 'lb' ? labelName(P, S.tab === 'fb') : LAB[k][0]), typing && h('small.mute', null, k === 'q' ? 'พิมพ์บนภาพได้เลย ใส่ ** หน้าและหลังคำที่อยากให้หนา' : 'พิมพ์บนภาพได้เลย'), SizeRow(P, k, 'ขนาด')]; },
    photo: j => { const P = cur(), pickIt = i => { P.ph[j] = i; (P.f ||= [])[j] = [.5, .4, 1]; keep(); render(); };
      return [h('b', null, P.k === 'split' ? ['รูปซ้ายบน', 'รูปขวาล่าง'][j] : P.k === 'clip' ? 'รูปช่อง ' + (j + 1) : 'รูป'), h('.thumbs', { style: 'margin-top:8px' }, S.photos.map((p, i) => h('button', { type: 'button', 'aria-label': 'ใช้รูปที่ ' + (i + 1), 'aria-pressed': String(P.ph[j] === i), onclick: () => pickIt(i) }, photo(p.id, '')))),
        h('label', { style: 'display:block' }, h('span.mute', { style: 'font-size:14px' }, 'ขยายรูป'), h('input', { type: 'range', min: 1, max: 2.5, step: .05, value: P.f?.[j]?.[2] || 1, oninput: e => { ((P.f ||= [])[j] ||= [.5, .4, 1])[2] = +e.target.value; const z = $('#z' + j); if (z) z.value = e.target.value; paint(); } })),
        btn('ใส่รูปใหม่จากเครื่อง', () => h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', onchange: async e => { const f = e.target.files[0]; if (!f) return; if (S.photos.length >= 10) return say('ใส่รูปได้ไม่เกิน 10 รูป ลบรูปที่ไม่ใช้ก่อน'); try { await addFile(f); pickIt(S.photos.length - 1); } catch { say('เปิดรูปนี้ไม่ได้ ลองบันทึกเป็น JPG แล้วใส่ใหม่'); } } }).click(), { cls: 'sm' })]; },
    ground: () => [h('b', null, 'สีพื้นหลัง'), Swatches(cur())],
  } });
/** The brands in the story, each with its logo on the cover. */
function Brands() {
  const lock = !canEdit(), n = brands.shown(S).length, box = h('input', { type: 'text', id: 'brand', placeholder: 'ชื่อแบรนด์', 'aria-label': 'ชื่อแบรนด์' });
  const add = () => { const v = box.value.trim().slice(0, 60); if (!v) return box.focus(); if (S.brands.some(b => brands.same(b.n, v))) return say('มีแบรนด์นี้อยู่แล้ว'); if (n >= 3 || S.brands.length >= 6) return say('ปกใส่ได้ไม่เกิน 3 โลโก้'); S.brands.push({ n: v, ...brands.find(v, jobs), off: false, own: true }); keep(); render(); };
  const file = b => h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', onchange: e => addLogo(b, e.target.files[0]) }).click();
  if (lock && !n) return null;
  return h('.f.brands', { style: 'margin-top:18px' }, h('b', null, 'โลโก้แบรนด์บนปก'),
    S.brands.map(b => h('.bl' + (b.off ? '.off' : ''), null, h('.lg', null, b.id ? photo(b.id, '') : h('span', null, '?')), h('span', null, b.n, !b.id && !b.off && h('small', null, 'ยังไม่มีไฟล์โลโก้')),
      !lock && h('.row', null, !b.off && b.id && btn('ปรับ', () => tune(b), { cls: 'sm' }), !b.off && btn(b.id ? 'เปลี่ยน' : 'ใส่โลโก้', () => file(b), { cls: 'sm' }), h('button.link', { type: 'button', onclick: () => { if (b.off && n >= 3) return say('ปกใส่ได้ไม่เกิน 3 โลโก้'); b.off = !b.off; keep(); render(); } }, b.off ? 'ใส่บนปก' : 'ไม่ใส่')))),
    !lock && h('.row.addb', null, box, btn('เพิ่มแบรนด์', add, { cls: 'sm' })), !lock && h('small.mute', null, 'ใช้ไฟล์จากเว็บทางการหรือชุดสื่อของแบรนด์ ใส่ครั้งเดียว งานหน้าที่พูดถึงแบรนด์เดิมระบบใส่ให้'));
}
/** Light, tone and direction. They belong to the photo, so every page that uses it changes together. */
function Tools(p, i) {
  if (!p) return null; const set = v => { Object.assign(p, v); keep(); render(); };
  const flip = () => { [...S.pages, S.fb].forEach(q => q?.ph?.forEach((x, j) => { if (x === i && q.f?.[j]) q.f[j][0] = 1 - q.f[j][0]; })); set({ flip: !p.flip }); };
  return h('.tools', null, h('.row', { role: 'group', 'aria-label': 'แต่งรูป' }, btn('ปรับแสง', () => set({ auto: !p.auto }), { on: p.auto, cls: 'sm' }), btn('กลับซ้ายขวา', flip, { on: p.flip, cls: 'sm' }), h('select.sm', { 'aria-label': 'โทนสี', onchange: e => set({ tone: e.target.value }) }, TONES.map(([v, t]) => h('option', { value: v, selected: (p.tone || '') === v }, t))),
    S.photos.length > 1 && h('button.link', { type: 'button', onclick: () => { S.photos.forEach(q => { q.auto = p.auto; q.tone = p.tone; }); keep(); render(); say('ใช้แสงและโทนเดียวกันทุกรูปแล้ว'); } }, 'ใช้กับทุกรูป')),
    isStock(p) && h('small.mute', null, 'รูปสต็อกโดย ', h('a', { href: p.url || (/pb-/.test(p.id) ? 'https://pixabay.com' : 'https://www.pexels.com'), target: '_blank', rel: 'noopener' }, (p.by || 'ช่างภาพ') + (/pb-/.test(p.id) ? ' จาก Pixabay' : ' จาก Pexels'))));
}
const pickFiles = () => h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: true, onchange: e => addFiles(e.target.files) }).click();
const TalkPane = talker({ h, btn, say, go, render, keep, api, job: () => S, send, pickFiles, addFiles, dropPhoto, photo, kindOf, where, me: () => me, sample: SAMPLE_NP.brief,
  images: () => Promise.all(S.photos.slice(0, 6).map(async p => { pic(p.id); const o = pics.get(p.id), im = o && (o.ok ? o.im : await o.p); if (!im) throw new Error('เปิดรูปบางรูปไม่ได้ ลบแล้วใส่ใหม่'); return b64(await small(im, 600)); })) });
const StepI = thinker({ h, btn, steps, go, render, keep, api, job: () => S, send });
const StepF = finder({ h, btn, say, steps, go, render, keep, api, dropPhoto, pickFiles, job: () => S, send });
const StepC = coverer({ h, btn, say, steps, go, render, keep, api, job: () => S, send, photo, isStock, keepFile: async f => {
  const bm = await createImageBitmap(f), k = Math.min(1, 2160 / Math.max(bm.width, bm.height)), cv = document.createElement('canvas'); cv.width = Math.round(bm.width * k); cv.height = Math.round(bm.height * k); cv.getContext('2d').drawImage(bm, 0, 0, cv.width, cv.height);
  return api.upload(await new Promise(r => cv.toBlob(r, 'image/jpeg', .9)), await small(cv, 480), false, true);
} });
function dragger(cv, P) {
  const B = boxes(P); let d = null; const mv = (j, dx, dy) => { const id = S.photos[P.ph[j]]?.id, im = pics.get(id)?.im; if (!im || !B[j]) return; const f = (P.f ||= [])[j] ||= [.5, .4, 1], [, , w, hh, tx, ty] = B[j], s = Math.max(w / im.naturalWidth, hh / im.naturalHeight) * f[2], sw = im.naturalWidth * s, sh = im.naturalHeight * s, cl = (v, bs, t, z) => { const o = Math.min(0, Math.max(bs - z, bs * t - v * z)); return (bs * t - o) / z; }; f[0] = cl(cl(f[0], w, tx, sw) - dx / sw, w, tx, sw); f[1] = cl(cl(f[1], hh, ty, sh) - dy / sh, hh, ty, sh); };
  const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 1080, (e.clientY - r.top) / r.height * 1350]; };
  cv.addEventListener('pointerdown', e => { const [x, y] = at(e), j = P.k === 'split' ? +inB(x, y) : P.k === 'clip' ? Math.min(2, Math.floor(y / 372)) : 0; d = { j, x, y }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!d) return; const [x, y] = at(e); mv(d.j, x - d.x, y - d.y); d.x = x; d.y = y; requestAnimationFrame(big); });
  const up = () => { if (d) { d = null; touch(); } }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('keydown', e => { const k = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key]; if (k) { e.preventDefault(); mv(0, ...k); touch(); } });
}
/** Opens the controls of a logo on the picture. */
const tune = b => { const k = 'm:' + brands.keyOf(b); Place.pick(Place.has(k) ? k : 'disc'); };
/** A logo's own controls: what goes behind it, and whether its plain background is cut away. Both follow the logo to every cover. */
function logoTools(k) {
  const b = k.startsWith('m:') && S.brands.find(b => !b.off && b.id && 'm:' + brands.keyOf(b) === k), im = b && pic(b.id); if (!im) return null; const cuts = CUTS.filter(([v]) => !v || cut(im, v) !== im), set = v => { Object.assign(b, v); keep(); big(); Place.refill(); };
  return [h('.row', null, h('select.sm', { 'aria-label': 'พื้นหลังของโลโก้', onchange: e => set({ look: e.target.value }) }, LOOKS.filter(([v]) => v !== 'white' || canWhite(brands.face(im, b))).map(([v, t]) => h('option', { value: v, selected: (b.look || 'box') === v }, t))),
    cuts.length > 1 && h('select.sm', { 'aria-label': 'ลบพื้นของไฟล์โลโก้', onchange: e => set({ cut: e.target.value }) }, cuts.map(([v, t]) => h('option', { value: v, selected: (b.cut || '') === v }, t)))),
    b.look === 'white' && h('p.mute', { style: 'margin-top:6px' }, 'เปลี่ยนสีโลโก้แล้ว เช็กกับแบรนด์ก่อนว่าอนุญาต')];
}
const Place = placer({ h, btn, keep, redraw: () => requestAnimationFrame(big), extra: logoTools });
const big = () => { const c = $('#big'), p = cur(), hits = [], full = new Set(), spots = []; if (!c || !p) return []; const w = draw(c, p, { ...opts(S, p, S.pi, 1080), hits, full, spots }); Place.sync(hits); Type.sync(spots); document.querySelectorAll('[data-full]').forEach(e => { const k = e.dataset.full; e.hidden = k === 'all' || !full.has(k); }); return w; };
function paintAll() {
  document.querySelectorAll('img[data-pic]:not([src])').forEach(e => { const im = pic(e.dataset.pic); if (im) e.src = im.src; });
  if (!art.ok) return; const w = big();
  document.querySelectorAll('.strip canvas').forEach(c => { const i = +c.dataset.p; if (S.pages[i]) draw(c, S.pages[i], opts(S, S.pages[i], i, 200)).forEach(x => w.push(`หน้า ${i + 1}: ${x}`)); });
  document.querySelectorAll('canvas[data-job]').forEach(c => { const j = jobOf(c.dataset.job), p = j && (c.dataset.ch === 'fb' ? j.fb : j.pages[0] || j.fb); if (p) p.k === 'fbphotos' ? raw(c, pic(j.photos[p.ph[0]]?.id, true)) : draw(c, p, opts(j, p, 0, 200)); });
  document.querySelectorAll('#cap,#fcap').forEach(e => { e.style.height = 'auto'; e.style.height = e.scrollHeight + 6 + 'px'; });
  const b = $('#checks'); if (b) { const L = !canEdit() ? [] : check(S).concat(S.pages.length > 1 ? w.filter(x => x.startsWith('หน้า ')) : w), q = canEdit() ? S.ask : []; b.replaceChildren(...[canEdit() && Facts(), L.length && h('.note', { style: 'margin-bottom:14px' }, h('b', null, 'เช็กก่อนส่ง'), h('ul', null, [...new Set(L)].map(x => h('li', null, x)))), q.length && h('.note', { style: 'margin-bottom:14px' }, h('b', null, 'AI ถามกลับ'), h('ul', null, q.map(x => h('li', null, x))), h('button.link', { type: 'button', onclick: () => { S.ask = []; keep(); paintAll(); } }, 'รับทราบ'))].filter(Boolean)); }
}
const raw = (c, im) => { c.width = 200; c.height = 250; if (!im) return; const s = Math.max(200 / im.naturalWidth, 250 / im.naturalHeight), w = im.naturalWidth * s, hh = im.naturalHeight * s; c.getContext('2d').drawImage(im, (200 - w) / 2, (250 - hh) / 2, w, hh); };

async function save() {
  try {
    const fb = S.tab === 'fb', L = fb ? [S.fb] : S.pages, fs = [], blob = c => new Promise(r => c.toBlob(r, 'image/jpeg', .94)); await Promise.all([...S.photos, ...brands.shown(S).filter(b => b.id)].map(p => { pic(p.id); return pics.get(p.id).ok || pics.get(p.id).p; }));
    if (!fb || S.fb.k !== 'fbphotos') for (const [i, p] of L.entries()) { const c = document.createElement('canvas'); draw(c, p, opts(S, p, i, 1080)); fs.push(await blob(c)); }
    if (fb && S.fba) for (const i of S.fb.k === 'fbphotos' ? S.fb.ph : S.fb.xs || []) { const im = edit(pics.get(S.photos[i].id).im, S.photos[i]), c = document.createElement('canvas'); c.width = im.naturalWidth || im.width; c.height = im.naturalHeight || im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0, c.width, c.height); stamp(x, c.width); fs.push(await blob(c)); }
    const n = 'torpenguin-' + (fb ? 'facebook' : 'instagram'); down(...(fs.length === 1 ? [n + '.jpg', fs[0]] : [n + '.zip', await zip(fs.map((b, i) => [`${n}-${i + 1}.jpg`, b]))])); say('บันทึกรูปแล้ว');
  } catch (e) { console.error(e); say('บันทึกรูปไม่ได้ ลองกดอีกครั้ง'); }
}
/** The covers as they look now, small enough for LINE (at most 1024 px a side). Without one the alert still goes. */
async function covers() {
  const out = {};
  try {
    await Promise.all([...S.photos, ...brands.shown(S).filter(b => b.id)].map(p => { pic(p.id); const o = pics.get(p.id); return o?.ok || o?.p; }));
    for (const [k, p] of [['ig', S.ch.ig && S.pages[0]], ['fb', S.ch.fb && S.fb]]) {
      if (!p) continue; const c = document.createElement('canvas');
      if (p.k === 'fbphotos') { const im = pics.get(S.photos[p.ph[0]]?.id)?.im; if (!im) continue; const e = edit(im, S.photos[p.ph[0]]), w = e.naturalWidth || e.width, hh = e.naturalHeight || e.height, s = Math.max(800 / w, 1000 / hh), x = c.getContext('2d'); c.width = 800; c.height = 1000; x.drawImage(e, (800 - w * s) / 2, (1000 - hh * s) / 2, w * s, hh * s); stamp(x, 800); }
      else draw(c, p, opts(S, p, 0, 800));
      out[k] = await b64(await new Promise(r => c.toBlob(r, 'image/jpeg', .82)));
    }
  } catch (e) { console.error(e); }
  return out;
}
function down(name, blob) { const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
async function zip(files) { // ไฟล์ zip แบบไม่บีบอัด
  const T = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n; }), out = [], dir = []; let off = 0;
  const hd = (sig, a) => { const v = new DataView(new ArrayBuffer(a.reduce((s, x) => s + x[1], 4))); v.setUint32(0, sig, true); let o = 4; a.forEach(([x, n]) => { n === 2 ? v.setUint16(o, x, true) : v.setUint32(o, x, true); o += n; }); return v.buffer; };
  for (const [n, b] of files) { const d = new Uint8Array(await b.arrayBuffer()); let c = -1; for (const x of d) c = T[(c ^ x) & 255] ^ c >>> 8; c = (c ^ -1) >>> 0; const nm = new TextEncoder().encode(n), base = [[20, 2], [0, 2], [0, 2], [0, 2], [23963, 2], [c, 4], [d.length, 4], [d.length, 4], [nm.length, 2], [0, 2]]; out.push(hd(0x04034b50, base), nm, d); dir.push(hd(0x02014b50, [[20, 2], ...base, [0, 2], [0, 2], [0, 2], [0, 4], [off, 4]]), nm); off += 30 + nm.length + d.length; }
  const sz = dir.reduce((s, x) => s + x.byteLength, 0); return new Blob([...out, ...dir, hd(0x06054b50, [[0, 2], [0, 2], [files.length, 2], [files.length, 2], [sz, 4], [off, 4], [0, 2]])], { type: 'application/zip' });
}

// ---------- ส่งงานและตรวจ
const ST = { draft: 'กำลังทำ', back: 'กำลังทำ', lead: 'หัวหน้าทีมตรวจ', ready: 'พร้อมโพสต์', done: 'โพสต์แล้ว' };
async function store() { // เก็บส่วนที่แก้ แล้วคืน true
  if (ups.size) { say('กำลังเก็บรูป รอสักครู่'); await Promise.all(ups); } if ([...S.photos, ...S.brands].some(p => p.id.startsWith('l:'))) return say('มีรูปที่เก็บขึ้นระบบไม่ได้ ใส่รูปหรือโลโก้นั้นใหม่'), false;
  if (S.id && !S.dirty) return true;
  const J = S, fresh = !J.id; J.dirty = false; // พิมพ์ต่อระหว่างเก็บ ของที่พิมพ์ต้องไม่ถูกทับ
  try { const j = await api.save(J.id, J.version, send()); if (J.dirty) { const { id, version, status, by, who, at } = j; Object.assign(J, { id, version, status, by, who, at }); } else Object.assign(J, JSON.parse(JSON.stringify(j)), { dirty: false }); if (fresh) LS.set(DRAFT(), null); swapJob(j); return true; } catch (e) { J.dirty = true; say(e.message, 8000); return false; }
}
const swapJob = j => { if (jobs) jobs = [j, ...jobs.filter(x => x.id !== j.id)]; };
let moving = false;
async function stay() { // เก็บแล้วอยู่หน้าเดิม ออกเองเมื่อพร้อม
  if (moving) return; moving = true; const J = S;
  try { if (await store()) { clearTimeout(keep.t); say('เก็บงานแล้ว ทำต่อได้เลย กลับมาเปิดได้ที่ "งานทั้งหมด"', 6000); if (S === J && !J.dirty && here() === 'new') { const y = scrollY; render(); scrollTo(0, y); } } } finally { moving = false; }
}
async function move(step, note, msg) {
  if (moving) return; moving = true;
  try { if (!await flush() || !await store()) return; if (step) swapJob(await api.move(S.id, S.version, step, note, ['submit', 'back', 'approve'].includes(step) ? await covers() : undefined)); clearTimeout(keep.t); empty(); location.hash = '#jobs'; render(true); say(msg); } catch (e) { say(e.message, 8000); } finally { moving = false; }
}
const D2 = n => String(n).padStart(2, '0'), ymd = d => `${d.getFullYear()}-${D2(d.getMonth() + 1)}-${D2(d.getDate())}`;
const dt = w => { const [d, t] = w.split('T'), [y, m, x] = d.split('-').map(Number); return new Date(y, m - 1, x).toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short' }) + ' ' + t + ' น.'; };
/** Leads choose the day while checking and after approving. It is stored by itself at once, so it works while the rest of the post is locked. */
const timed = () => !!S.id && isLead() && (S.status === 'ready' || (S.status === 'lead' && (isAdmin() || !mine(S))));
let due = null, sent = Promise.resolve(true);
const plan = () => { clearTimeout(due?.t); due = { J: S, t: setTimeout(flush, 900) }; };
function flush() {
  if (!due) return sent; const { J, t } = due; clearTimeout(t); due = null;
  return sent = sent.then(async () => { try { const v = J.when, j = await api.when(J.id, J.version, v); J.version = j.version; J.at = j.at; swapJob(j); say(v ? 'ตั้งวันโพสต์แล้ว ' + dt(v) : 'เอาวันโพสต์ออกแล้ว'); return true; } catch (e) { say(e.message, 8000); return false; } });
}
const When = () => h('label.f', null, h('b', null, 'วันเวลาที่จะโพสต์'), h('input', { type: 'datetime-local', id: 'when', value: S.when || '', onchange: e => { const v = e.target.value; if (v && +v.slice(0, 4) < 2020) return; S.when = v; if (timed()) plan(); else keep(); const c = jobs?.filter(j => j.id !== S.id && j.when && j.when.slice(0, 10) === S.when.slice(0, 10)).length; if (c) say(`วันนี้มีงานอื่นลงอยู่แล้ว ${c} งาน`); } }), h('small', null, 'ใช้จัดคิวในปฏิทิน ยังไม่โพสต์ให้เอง'));
/** Where a story from the shelf came from and how old it is, for the writer and for the one checking. */
function News() {
  const web = S.chat.flatMap(m => m.done ? m.finds.filter(x => x.on) : []), links = web.length > 0 && h('.note', { style: 'margin-bottom:16px' }, h('b', null, `ข้อมูลเพิ่มจากเว็บ ${web.length} รายการ`), h('p', null, S.webOk ? 'คนทำยืนยันว่าเปิดลิงก์เทียบแล้ว' : 'ยังไม่ได้เปิดลิงก์เทียบ'), h('ul', null, web.map(x => h('li', null, h('a', { href: x.url, target: '_blank', rel: 'noopener noreferrer' }, x.source), ' ' + x.t))));
  const n = S.news; if (!n) return [links]; const sure = n.verdict === CHECKED, old = n.until && n.until < ymd(new Date());
  return [links, h('.note.row.between.from', { style: 'margin-bottom:16px' }, h('div', null, h('b', null, 'ข่าวจากคลัง'), (S.idea?.form || n.form) && h('p', null, 'เล่าแบบ ' + (S.idea?.form ? formName(S.idea.form, S.idea.form === n.form ? n.sub : '') : formName(n.form, n.sub))), h('p', null, `${when(n.date)} จาก ${n.source}`), h('p', null, sure ? label(n.verdict) : n.ok ? 'คนทำยืนยันว่าเทียบตัวเลขกับต้นทางแล้ว' : 'ยังไม่ได้เทียบตัวเลขกับต้นทาง'), n.checks && h('small', null, 'ต้องเช็ก: ' + n.checks), old && h('p.err', null, 'ข่าวนี้เก่าเกินช่วงที่แนะนำให้ใช้แล้ว')), n.url && h('a.btn', { href: n.url, target: '_blank', rel: 'noopener noreferrer' }, 'เปิดข่าวต้นทาง'))];
}
function Send() {
  if (!canEdit()) return null;
  if (!['draft', 'back'].includes(S.status)) return h('.bar', null, h('span.mute', null, 'แก้แล้วกดบันทึก งานยังอยู่ขั้นเดิม'), btn('บันทึกที่แก้', async () => { if (await flush() && await store()) { say('บันทึกแล้ว'); render(); } }));
  let msg; const own = S.photos.some(p => !isStock(p) && !isMade(p)), c = own && h('label.ck', null, h('input', { type: 'checkbox', id: 'rights', checked: S.rights, onchange: e => { S.rights = e.target.checked; msg.textContent = ''; keep(); } }), S.photos.some(isStock) ? 'มีสิทธิ์ใช้รูปที่ไม่ใช่รูปสต็อกแล้ว' : 'มีสิทธิ์ใช้รูปทุกรูปแล้ว');
  const must = S.news && S.news.verdict !== CHECKED, c2 = must && h('label.ck', null, h('input', { type: 'checkbox', id: 'compared', checked: S.news.ok, onchange: e => { S.news.ok = e.target.checked; msg.textContent = ''; keep(); } }), 'เปิดข่าวต้นทางและเทียบตัวเลขแล้ว');
  const web = S.chat.some(m => m.done && m.finds?.some(x => x.on)), c3 = web && h('label.ck', null, h('input', { type: 'checkbox', id: 'opened', checked: S.webOk, onchange: e => { S.webOk = e.target.checked; msg.textContent = ''; keep(); } }), 'เปิดลิงก์ที่ค้นเพิ่มและเทียบตัวเลขแล้ว');
  return h('.bar', null, h('div', null, c, c2, c3, msg = h('span.err', { role: 'alert' })), h('.row', null, btn('เก็บไว้ทำต่อ', stay), btn('ส่งให้หัวหน้าทีม', () => { if (own && !S.rights) { msg.textContent = 'ติ๊กเรื่องสิทธิ์ใช้รูปก่อนส่ง'; return; } if (must && !S.news.ok) { msg.textContent = 'เปิดข่าวต้นทาง เทียบตัวเลข แล้วติ๊กก่อนส่ง'; return; } if (web && !S.webOk) { msg.textContent = 'เปิดลิงก์ที่ค้นเพิ่ม เทียบตัวเลข แล้วติ๊กก่อนส่ง'; return; } move('submit', '', 'ส่งให้หัวหน้าทีมแล้ว'); }, { pri: 1 })));
}
function Review() {
  if (!S.id) return null; if (S.status === 'back' && S.note) return h('.note', { style: 'margin-bottom:16px' }, h('b', null, 'ให้แก้: '), S.note);
  if (!['lead', 'ready', 'done'].includes(S.status)) return null;
  const ready = S.status === 'ready', check = (isAdmin() || (me.role === 'lead' && !mine(S))) && S.status !== 'done', by = S.ok && h('p', null, 'อนุมัติโดย ' + S.ok);
  if (S.status === 'done') return h('.note', { style: 'margin-bottom:16px' }, h('b', null, 'โพสต์แล้ว'), by);
  if (!check && !ready) return h('.note.row.between', { style: 'margin-bottom:16px' }, h('span', null, mine(S) && isLead() ? 'รอหัวหน้าทีมคนอื่นตรวจ คนทำอนุมัติงานตัวเองไม่ได้' : 'รอหัวหน้าทีมตรวจ'), mine(S) && btn('ดึงกลับมาแก้', () => move('recall', '', 'ดึงงานกลับมาแล้ว')));
  const n = h('input', { type: 'text', id: 'back', 'aria-label': 'ให้แก้ตรงไหน', placeholder: 'ให้แก้ตรงไหน' });
  return h('.note', { style: 'margin-bottom:18px' }, h('.row.between', null, h('div', null, h('b', null, ready ? 'อนุมัติแล้ว ดาวน์โหลดรูปและคัดลอกแคปชันไปโพสต์ได้' : ST.lead), ready && by), ready && btn('โพสต์แล้ว', () => move('done', '', 'ย้ายไปโพสต์แล้ว'), { pri: 1 })), timed() && When(),
    check && h('.row', { style: 'margin-top:8px' }, h('div', { style: 'flex:1 1 240px' }, n), btn('ส่งกลับแก้', () => n.value.trim() ? move('back', n.value.trim(), 'ส่งกลับแก้แล้ว') : (n.focus(), say('พิมพ์ว่าให้แก้ตรงไหนก่อน'))), !ready && btn('อนุมัติ', () => S.fx.length ? say(`ยังมี ${S.fx.length} จุดที่ไม่ตรงกับต้นทาง กดแก้หรือคงไว้ให้ครบก่อนอนุมัติ`, 7000) : move('approve', '', 'อนุมัติแล้ว งานพร้อมโพสต์'), { pri: 1 })));
}
function Del() { const b = h('div', { style: 'margin-top:24px' }), a = () => b.replaceChildren(h('button.link', { type: 'button', onclick: () => b.replaceChildren(h('.row', null, 'ลบงานนี้ถาวร', btn('ลบ', async () => { try { await api.remove(S.id); jobs = jobs?.filter(x => x.id !== S.id); clearTimeout(keep.t); empty(); location.hash = '#jobs'; render(true); say('ลบงานแล้ว'); } catch (e) { say(e.message); } }), btn('ไม่ลบ', a))) }, 'ลบงานนี้')); a(); return b; }
async function open(j, tab) {
  if (j === S || (j.id && j.id === S.id && S.dirty)) { if (tab) S.tab = tab; return enter(); } // แก้ค้างอยู่ กลับไปที่เดิม
  if (!await leave()) return; if (!j.id) { S = j; if (tab) S.tab = tab; return enter(); }
  S = { ...blank(), talk: false, ...JSON.parse(JSON.stringify(j)), step: 3, tab: tab || (j.pages.length ? 'ig' : 'fb'), pi: 0, fba: j.fba ?? j.fbk === 'fbphotos' }; enter();
}
const enter = () => { if (here() === 'new') render(true); else location.hash = '#new'; };
/** Before another post takes the screen: store what was edited in this one. False means it could not be stored, so stay. */
async function leave() { await flush(); if (!S.id) { if (some(S)) hold(); return true; } if (!S.dirty || !canEdit()) return true; if (await store()) return true; enter(); return false; }
const Line = liner({ h, btn, say, api, show: () => { if (here() === 'jobs') render(); } });
function Jobs() {
  const top = h('div', null, h('.row.between', null, h('.row', { style: 'gap:18px' }, h('h1', null, 'งานทั้งหมด'), h('.row', null, btn('กระดาน', () => { board = 'b'; render(); }, { on: board === 'b' }), btn('ปฏิทิน', () => { board = 'c'; render(); }, { on: board === 'c' }))), btn('สร้างโพสต์ใหม่', fresh, { pri: 1 })), Line.pane()); if (jobErr) return [top, h('.empty', null, jobErr)]; if (!jobs) return [top, h('.empty', null, 'กำลังโหลดงาน')];
  if (!jobs.length && !loose()) return [top, h('.empty', null, h('h2', null, 'ยังไม่มีงาน'), h('p.mute', null, 'งานที่ส่งตรวจหรือเก็บไว้ทำต่อจะมาอยู่ที่นี่'))];
  if (board === 'c') return [top, Cal()];
  const pic2 = j => { const L = [j.pages[0] && 'ig', j.fb && 'fb'].filter(Boolean); return h('span.th' + (L.length > 1 ? '.two' : ''), null, (L.length ? L : ['']).map(t => h('span', { 'data-tab': t }, h('canvas', { 'data-job': j.id || 'new', 'data-ch': t, width: 200, height: 250 }), t && h('small', null, t === 'ig' ? 'Instagram' : 'Facebook')))); };
  const card = j0 => { const j = jobOf(j0.id || 'new') || j0, un = !j.id; return h('button.job' + (j.pages[0] && j.fb ? '.both' : ''), { type: 'button', onclick: e => open(j0, e.target.closest('[data-tab]')?.dataset.tab) }, pic2(j), h('span', null, h('span.tag', { style: '--c:' + SEC[j.cat] }, j.cat), h('b', null, name(j) || 'ยังไม่มีหัวข้อ'), h('small', null, [j.ch.ig && (j.pages.length > 1 ? 'Instagram album ' + j.pages.length + ' หน้า' : 'Instagram'), j.ch.fb && (j.fba ? 'Facebook album' : 'Facebook')].filter(Boolean).join(', ')), un && h('small.err', null, 'ยังไม่ได้เก็บ เห็นเฉพาะเครื่องนี้'), !un && j.dirty && h('small.err', null, 'มีที่แก้ยังไม่ได้เก็บ'), j.status === 'back' && h('small.err', null, 'ให้แก้: ' + j.note), j.when && h('small', null, dt(j.when)), h('small', null, 'โดย ' + (j.who || me.name) + (j.ok ? ' อนุมัติโดย ' + j.ok : '')))); };
  const col = (t, f, more) => { const L = [more, ...jobs.filter(f)].filter(Boolean); return h('.col', null, h('h2', null, t, h('span.mute', null, String(L.length))), L.map(card)); }, done = jobs.filter(j => j.status === 'done');
  return [top, h('.cols', null, col('กำลังทำ', j => ['draft', 'back'].includes(j.status), loose()), col('หัวหน้าทีมตรวจ', j => j.status === 'lead'), col('พร้อมโพสต์', j => j.status === 'ready'), h('.col', null, h('h2', null, 'โพสต์แล้ว', h('span.mute', null, String(done.length))), done.slice(0, 6).map(card))), done.length > 6 && h('details', { style: 'margin-top:20px' }, h('summary', { style: 'cursor:pointer;font-weight:600;padding:10px 0' }, 'โพสต์แล้วก่อนหน้านี้ ' + (done.length - 6)), h('.cols', { style: 'margin-top:0' }, done.slice(6).map(card)))].filter(Boolean);
}
let board = 'b', calAt = new Date();
const name = j => lines((j.pages[0]?.t || j.fb?.t || j.pages[0]?.q || j.brief).replace(/\*\*/g, '')).join(' ').slice(0, 60);
function Cal() {
  const y = calAt.getFullYear(), m = calAt.getMonth(), first = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate(), lead = (first.getDay() + 6) % 7, now = ymd(new Date()), mv = n => () => { calAt = new Date(y, m + n, 1); render(); }, none = jobs.filter(j => !j.when && j.status !== 'done');
  const chip = j => h('button.ev', { type: 'button', style: '--c:' + SEC[j.cat], onclick: () => open(j) }, h('b', null, j.when ? j.when.slice(11) : ''), ' ' + name(j), h('small', null, ST[j.status]));
  return h('div', null, h('.row', { style: 'margin:18px 0 12px;gap:12px' }, btn('‹', mv(-1)), h('h2', { style: 'margin:0;min-width:150px;text-align:center' }, first.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' })), btn('›', mv(1))),
    h('.cal', null, ['จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.', 'อา.'].map(d => h('.dow', null, d)), Array.from({ length: lead }, () => h('.day.off')), Array.from({ length: days }, (_, i) => { const k = ymd(new Date(y, m, i + 1)), L = jobs.filter(j => j.when?.startsWith(k)).sort((a, b) => a.when.localeCompare(b.when)); return h('.day' + (k === now ? '.now' : '') + (L.length ? '' : '.no'), null, h('span', null, new Date(y, m, i + 1).toLocaleDateString('th-TH', { day: 'numeric' }), h('i', null, ' ' + new Date(y, m, i + 1).toLocaleDateString('th-TH', { weekday: 'long' }))), L.map(chip)); })),
    none.length > 0 && h('div', { style: 'margin-top:22px' }, h('h2', null, `ยังไม่กำหนดวัน ${none.length}`), h('.evs', null, none.map(chip))));
}
// ---------- คำสั่ง AI
let use = null;
function Rules() {
  if (!rules) return [h('h1', null, 'คำสั่ง AI'), h('.empty', null, 'กำลังโหลด')];
  const D = { ...rules }, can = isAdmin(), f = (k, t, n, sm) => h('label.f', null, h('b', null, t), h('textarea', { id: 'r-' + k, rows: n, value: D[k] || '', readonly: !can, oninput: e => D[k] = e.target.value }), sm && h('small', null, sm));
  if (can && !use) api.usage().then(u => { use = u; if (here() === 'rules' && !document.activeElement?.id?.startsWith('r-')) render(); }, () => {});
  return [h('h1', null, 'คำสั่ง AI'), h('p.mute', { style: 'margin-top:6px' }, can ? 'แก้ตรงนี้ครั้งเดียว AI ใช้กับงานใหม่ของทุกคน' : 'ดูได้ แต่แก้ได้เฉพาะแอดมิน'),
    can && use && h('section', { style: 'margin-top:18px' }, h('h2', null, 'ใช้ AI เดือนนี้'), !use.on && h('p.err', null, 'ยังไม่ได้ใส่รหัส API ของบริษัท AI จึงยังไม่ทำงาน'), use.cover === false && h('p.err', null, 'ยังไม่ได้ใส่รหัส OpenAI จึงทำภาพปกในระบบไม่ได้ ทีมยังคัดลอก prompt ไปใช้ใน ChatGPT ได้'), use.stock === false && h('p.err', null, 'ยังไม่ได้ใส่รหัส Pixabay จึงค้นรูปสต็อกไม่ได้'), use.people?.length ? h('table.use', null, h('tr', null, ['ชื่อ', 'ร่างและแก้', 'ค่าใช้จ่ายโดยประมาณ'].map(x => h('th', null, x))), use.people.map(p => h('tr', null, h('td', null, p.who), h('td', null, p.drafts + ' ครั้ง'), h('td', null, '$' + p.usd.toFixed(2)))), use.people.length > 1 && h('tr', null, h('td', null, h('b', null, 'รวม')), h('td', null, use.people.reduce((s, p) => s + p.drafts, 0) + ' ครั้ง'), h('td', null, '$' + use.people.reduce((s, p) => s + p.usd, 0).toFixed(2)))) : use.on && h('p.mute', null, 'ยังไม่มีการใช้')),
    f('all', 'กติกาทุกช่องทาง', 8), f('ig', 'แคปชัน Instagram', 5), f('fb', 'แคปชัน Facebook', 5), f('art', 'บทความบนเว็บ', 5, 'โครงและความยาวของบทความที่ AI ร่างในหน้าเขียนบทความ เว้นว่าง = ใช้โครงเริ่มต้นของระบบ กติกาทุกช่องทางและตัวอย่างใช้กับบทความด้วย'), f('ex', 'ตัวอย่างโพสต์ที่ชอบ', 8, 'วางโพสต์เก่า 2–5 โพสต์ AI จะเขียนน้ำเสียงใกล้เคียง โดยไม่เอาข้อมูลมาใช้'),
    can && h('label.f', null, h('b', null, 'ให้ AI ร่างหรือแก้ได้กี่ครั้งต่อคนต่อวัน'), h('input', { type: 'number', id: 'r-limit', min: 1, max: 500, value: D.limit || 30, oninput: e => D.limit = +e.target.value })),
    can && h('.bar', null, first ? h('button.link', { type: 'button', onclick: () => { for (const k of ['all', 'ig', 'fb']) $('#r-' + k).value = D[k] = first[k]; } }, 'ใช้คำสั่งเริ่มต้น') : h('span'), btn('บันทึกคำสั่ง', async () => { try { rules = await api.saveRules(D); say('บันทึกแล้ว ใช้กับงานถัดไป'); } catch (e) { say(e.message); } }, { pri: 1 }))];
}

// ---------- เริ่ม
const img = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = s; });
async function load() { try { jobs = await api.jobs(); jobErr = ''; } catch (e) { if (!jobs) jobErr = e.message; } if (here() === 'jobs') render(); }
/** A link in an alert opens its post. It is kept through the login screen. */
const JOB = 'tp-open';
function wanted() {
  const q = new URLSearchParams(location.search).get('job'); if (q) history.replaceState(null, '', location.pathname + '#jobs');
  try { if (q) sessionStorage.setItem(JOB, q); return sessionStorage.getItem(JOB); } catch { return q; }
}
async function openWanted(id) {
  if (!id) return; try { sessionStorage.removeItem(JOB); } catch {}
  const j = jobs?.find(x => x.id === id); if (j) open(j); else if (jobs) say('ไม่พบงานนี้แล้ว อาจถูกลบไป', 7000);
}
async function boot() {
  const want = wanted();
  try { me = await api.me(); } catch (e) { view.replaceChildren(h('.empty', null, h('p', { style: 'margin-bottom:14px' }, e.message), btn('ลองใหม่', () => location.reload(), { pri: 1 }))); return; }
  if (!me) return api.login();
  $('.me').textContent = me.name; $('#out').addEventListener('click', () => api.logout()); document.querySelectorAll('[data-admin]').forEach(e => { e.hidden = !isAdmin(); });
  const d = LS.get(DRAFT()); if (d?.photos && d.ch) S = back(d);
  if (isAdmin() && !location.hash && !S.brief) history.replaceState(null, '', '#jobs'); // ต่อเพนกวินเข้ามาเพื่อดูงาน
  render();
  Promise.all([ready().catch(() => 0), img(im_('tor.png')), img(im_('penguin.png'))]).then(([, tor, logo]) => { art = { tor, logo, ok: true }; paintAll(); });
  load().then(() => openWanted(want)); Line.load(); api.rules().then(r => { rules = r.now; first = r.first; if (here() === 'rules') render(); }, e => say(e.message));
  setInterval(() => { if (!document.hidden && here() === 'jobs') load(); }, 20000); addEventListener('hashchange', () => { if (here() === 'jobs') load(); });
}
addEventListener('beforeunload', e => { if (me && S.id && S.dirty && canEdit()) e.preventDefault(); });
boot();
