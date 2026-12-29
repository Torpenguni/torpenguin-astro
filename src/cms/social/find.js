// "No photo yet": the AI reads the story and says what to look for, staff choose, and the photo goes into the post like any other.
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
const words = q => [...new Set([q, ...q.split(/[\s,]+/), ...(seg ? [...seg.segment(q)].filter(x => x.isWordLike).map(x => x.segment) : [])].map(w => w.trim().toLowerCase()).filter(w => w.length > 2))];
/** Articles whose title has the most of the words, longest words counting most. */
export function match(list, keys) {
  return list.map((p, i) => { const t = p.title.toLowerCase(); return [keys.reduce((s, k) => s + (t.includes(k) ? k.length : 0), 0) - (p.cover ? .5 : 0), i, p]; }).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(x => x[2]);
}
const str = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : '';
export function readPlan(d) {
  const shots = (Array.isArray(d?.shots) ? d.shots : []).map(s => ({ what: str(s?.what, 60), en: str(s?.en, 60), th: (Array.isArray(s?.th) ? s.th : []).map(x => str(x, 30).toLowerCase()).filter(x => x.length > 1).slice(0, 5) })).filter(s => s.what && s.en).slice(0, 4);
  if (!shots.length) throw new Error('AI ตอบไม่ครบ กดอีกครั้ง');
  return { real: str(d.real, 80), msg: str(d.msg, 900), shots };
}

export function finder({ h, btn, say, steps, go, render, keep, api, addFile, dropPhoto, blobOf, pickFiles, job, send }) {
  const fresh = brief => ({ brief, plan: null, wait: false, err: '', tab: 'stock', q: '', own: [], res: new Map() });
  let from = { name: 'Pixabay', site: 'https://pixabay.com' }, F = fresh(null); const taking = new Map();
  const show = () => { if (job().step === 1.5) render(); };
  const idx = k => job().photos.findIndex(p => p.k === k);

  async function plan() {
    const G = F; G.wait = true; G.err = ''; show();
    try { G.plan = readPlan(await api.plan(send())); } catch (e) { G.err = e?.message || 'AI ขัดข้อง ลองกดอีกครั้ง'; }
    G.wait = false; if (F === G) show();
  }
  /** One search, kept while the story stays the same. */
  function results(s) {
    const G = F, key = G.tab + ':' + (G.tab === 'stock' ? s.en : s.th.join()), had = G.res.get(key); if (had) return had;
    const r = { list: [], page: 0, more: false, wait: true, err: '', key }; G.res.set(key, r); load(G, s, r); return r;
  }
  async function load(G, s, r) {
    r.wait = true; r.err = '';
    try {
      if (G.tab === 'stock') {
        const d = await api.stock(s.en, r.page + 1); r.list.push(...d.photos.map(p => ({ k: (d.from?.tag || 'px') + ':' + p.pid, thumb: p.thumb, alt: p.alt || s.what, by: p.by, pid: p.pid })).filter(p => !r.list.some(x => x.k === p.k))); r.more = d.more; if (d.from) from = d.from;
      } else {
        r.all ||= match(await api.library(), s.th); const n = 12; r.list = r.all.slice(0, (r.page + 1) * n).map(p => ({ k: 'lib:' + p.src, thumb: p.src, alt: p.title, by: p.title, src: p.src })); r.more = r.all.length > r.list.length;
      }
      r.page++;
    } catch (e) { r.err = e?.message || 'ค้นรูปไม่ได้ ลองใหม่อีกครั้ง'; }
    r.wait = false; if (F === G) show();
  }
  async function toggle(p) {
    const i = idx(p.k); if (i >= 0) return dropPhoto(i); if (taking.has(p.k)) return;
    const J = job(); if (J.photos.length + taking.size >= 10) return say('ใส่ได้ไม่เกิน 10 รูป เอารูปที่ไม่ใช้ออกก่อน');
    const run = (async () => {
      if (p.pid) { const x = await api.takeStock(p.pid); if (job() === J) { J.photos.push({ ...x, k: p.k, auto: true }); keep(); } }
      else { const b = await blobOf(p.src); if (job() === J) await addFile(new File([b], 'photo', { type: b.type }), { k: p.k, auto: true }); }
    })().catch(e => say(e?.message || 'เอารูปนี้มาใช้ไม่ได้ เลือกรูปอื่น', 6000)).finally(() => { taking.delete(p.k); show(); });
    taking.set(p.k, run); show(); return run;
  }

  const tile = p => { const n = idx(p.k), w = taking.has(p.k); return h('button.tile', { type: 'button', 'aria-pressed': String(n >= 0), 'aria-label': (n >= 0 ? 'เอาออก ' : 'เลือก ') + p.alt, 'aria-busy': w ? 'true' : null, onclick: () => toggle(p) }, h('img', { src: p.thumb, alt: '', loading: 'lazy' }), (n >= 0 || w) && h('i', null, w ? '…' : String(n + 1)), h('small', null, p.by)); };
  const shelf = s => { const r = results(s), G = F; return h('section.shelf', null, h('h2', null, s.what),
    r.list.length > 0 && h('.tiles', null, r.list.map(tile)),
    r.wait ? h('p.mute', { role: 'status' }, 'กำลังค้นรูป') : r.err ? h('p.err', null, r.err, ' ', h('button.link', { type: 'button', onclick: () => { load(G, s, r); show(); } }, 'ลองใหม่')) : !r.list.length ? h('p.mute', null, F.tab === 'stock' ? 'ไม่เจอรูป ลองคำอื่นในช่องค้นหา' : 'คลัง Torpenguin ยังไม่มีเรื่องนี้ ลองคำอื่น หรือดูรูปสต็อก') : r.more && h('button.link', { type: 'button', onclick: () => { load(G, s, r); show(); } }, 'ดูเพิ่ม')); };

  return function StepF() {
    const S = job(); const about = S.brief + '\n' + (S.idea?.head || ''); if (F.brief !== about) { F = fresh(about); queueMicrotask(plan); F.wait = true; }
    const P = F.plan, shots = [...F.own, ...(P?.shots || [])], n = S.photos.length, back = S.pages.length || S.fb;
    const q = h('input', { type: 'text', id: 'q', 'aria-label': 'ค้นรูปเอง', placeholder: 'ค้นเอง เช่น ก๋วยเตี๋ยวเรือ', value: F.q, oninput: e => { F.q = e.target.value; }, onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) look(); } });
    const look = () => { const t = F.q.trim(); if (t.length < 2) return q.focus(); F.own = [{ what: t, en: t, th: words(t) }, ...F.own.filter(x => x.what !== t)].slice(0, 3); F.q = ''; render(); };
    const next = async g => { if (taking.size) { say('กำลังเก็บรูป รอสักครู่'); await Promise.all(taking.values()); } go(g); };
    const auto = async () => { for (const s of shots) { const r = results(s), p = r.list.find(x => idx(x.k) < 0 && !taking.has(x.k)); if (p) await toggle(p); } }; // one at a time, so the cover photo stays first
    return [steps(), h('h1', null, 'เลือกรูปที่จะใช้'),
      F.wait && h('p.mute', { style: 'margin-top:10px', role: 'status' }, 'AI กำลังอ่านเรื่องและคิดว่าควรใช้รูปอะไร'),
      F.err && h('.note.row.between', { style: 'margin-top:14px' }, h('span', null, F.err + ' ระหว่างนี้พิมพ์คำค้นเองได้'), btn('ให้ AI ลองใหม่', plan)),
      P?.real && h('.note', { style: 'margin-top:14px' }, h('b', null, 'เรื่องนี้ควรมีรูปจริงของ ' + P.real), h('p', null, 'รูปสต็อกใช้เสริมได้ แต่ปกควรเป็นของจริง'), h('.row', { style: 'margin-top:8px' }, P.msg && btn('คัดลอกข้อความขอรูป', () => navigator.clipboard.writeText(P.msg).then(() => say('คัดลอกแล้ว ส่งให้เจ้าของเรื่องได้เลย'), () => say(P.msg, 12000))), btn('ใส่รูปจริง', pickFiles))),
      h('.row.find', { style: 'margin-top:18px' }, h('.seg', { role: 'group', 'aria-label': 'ค้นจากไหน' }, [['stock', 'รูปสต็อกฟรี'], ['lib', 'คลัง Torpenguin']].map(([v, t]) => h('button', { type: 'button', 'aria-pressed': String(F.tab === v), onclick: () => { F.tab = v; render(); } }, h('b', null, t)))), h('.row.q', null, q, btn('ค้น', look))),
      h('p.mute', { style: 'margin-top:10px' }, F.tab === 'stock' ? ['รูปจาก ', h('a', { href: from.site, target: '_blank', rel: 'noopener' }, from.name), ' ใช้ในงานได้ฟรีและตัดแต่งได้'] : 'รูปจากบทความในเว็บเรา บางรูปขอมาใช้เฉพาะบทความนั้น เช็กสิทธิ์ก่อนใช้'),
      ...shots.map(shelf),
      h('.bar', null, h('span', null, n ? `เลือกแล้ว ${n} รูป` : h('span.mute', null, 'ยังไม่ได้เลือก')), h('.row', null, shots.length > 0 && !n && btn('เลือกให้เลย', auto), back ? btn('กลับไปที่ร่าง', () => next(3), { pri: 1 }) : btn(n ? 'เลือกรูปแบบ' : 'ไปต่อโดยไม่ใช้รูป', () => next(2), { pri: 1 })))];
  };
}
