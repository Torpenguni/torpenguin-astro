// Edit on the picture itself: click a text and type, click a photo to swap it, click the plain background to recolour it.
// The words on screen are always the ones render.js draws. A hidden textarea takes the keys; the caret and the selection are laid over the picture from where each text was drawn.
import { boxes, inB, ruler } from './render.js';
const graphemes = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'grapheme' }) : null, wordy = graphemes && new Intl.Segmenter('th', { granularity: 'word' });
const blank = c => /\s/.test(c), NEAR = 14;
/** For each piece of drawn text, the place in the raw text of every letter. Breaks, spaces and ** that are not drawn are stepped over. */
export function places(raw, pieces) {
  let r = 0; return pieces.map(p => {
    const at = []; for (const c of p.t.split('')) { let q = r; while (q < raw.length && !(raw[q] === c || (blank(raw[q]) && blank(c)))) q++; if (q >= raw.length) { at.push(r); continue; } at.push(q); r = q + 1; }
    return { ...p, at, end: r };
  });
}
const stops = t => graphemes ? [...[...graphemes.segment(t)].map(x => x.index), t.length] : [...Array(t.length + 1).keys()];
const wide = (p, n) => ruler(p.t.slice(0, n), p.fs, p.wt) * p.u;
/** The caret for a place in the raw text. */
export function caret(raw, P, r) {
  if (!P.length) return null; let p = P[0]; for (const q of P) if (q.at[0] <= r) p = q;
  if (r <= p.end) { const n = p.at.findIndex(a => a >= r); return { x: p.x + (n < 0 ? p.w : wide(p, n)), y: p.y, h: p.h }; }
  const tail = raw.slice(p.end, r).replace(/\*/g, ''), nl = tail.split('\n').length - 1, line = p.fs * p.lh * p.u; // typed but not drawn yet: spaces and new lines at the end
  return nl ? { x: p.al === 'center' ? p.x + p.w / 2 : p.al === 'right' ? p.x + p.w : p.x, y: p.y + line * nl, h: p.h } : { x: p.x + p.w + ruler(tail, p.fs, p.wt) * p.u, y: p.y, h: p.h };
}
/** The place in the raw text nearest to a point. */
export function nearest(P, x, y) {
  let best = null, far = Infinity; for (const p of P) { const d = Math.max(0, p.y - y, y - p.y - p.h) * 4 + Math.max(0, p.x - x, x - p.x - p.w); if (d < far) { far = d; best = p; } }
  if (!best) return 0; let n = 0, gap = Infinity; for (const s of stops(best.t)) { const d = Math.abs(best.x + wide(best, s) - x); if (d < gap) { gap = d; n = s; } }
  return n >= best.at.length ? best.at[best.at.length - 1] + 1 : best.at[n];
}
/** Reads and writes one text: a whole field, or one cell of a field that has rows and columns. */
export function field(page, { k, i, j }) {
  if (i == null) return { get: () => String(page[k] ?? ''), set: v => { page[k] = v; } };
  const L = String(page[k] ?? '').split('\n').map(x => x.trim()).filter(Boolean), cell = (L[i] || '').split('|').map(x => x.trim());
  return { get: () => cell[j] || '', set: v => { while (cell.length <= j) cell.push(''); cell[j] = v.replace(/[|\n]/g, ' '); L[i] = cell.join(' | '); page[k] = L.join('\n'); } };
}

/** panel: { text(k), photo(j), ground() } give the controls shown under the picture. */
export function typist({ h, redraw, changed, panel, lines, leave }) {
  let page = null, stage = null, cv = null, layer = null, box = null, other = null, on = false, spots = [], sel = null, f = null, typing = false, press = null, drag = null, over = null, last = null;
  const ta = h('textarea', { class: 'typer', 'aria-label': 'แก้ข้อความบนภาพ', autocapitalize: 'off', spellcheck: 'false' });
  const same = (a, b) => a && b && a.k === b.k && a.i === b.i && a.j === b.j, many = () => sel.i == null && lines(sel.k) > 1;
  const mine = () => sel?.k && (!f || ta.value.trim()) ? spots.filter(s => same(s, sel)) : [], map = () => places(ta.value, mine());
  const put = (c, x, y, w, hh) => h('i.' + c, { style: `left:${x / 10.8}%;top:${y / 13.5}%;width:${w / 10.8}%;height:${hh / 13.5}%` });
  const around = L => { const x = Math.min(...L.map(s => s.x)), y = Math.min(...L.map(s => s.y)); return [x - 10, y - 4, Math.max(...L.map(s => s.x + s.w)) - x + 20, Math.max(...L.map(s => s.y + s.h)) - y + 8]; };
  const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 1080, (e.clientY - r.top) / r.height * 1350]; };
  const hit = (x, y) => { let b = null, far = NEAR; for (const s of spots) { const d = Math.max(0, s.x - x, x - s.x - s.w, s.y - y, y - s.y - s.h); if (d < far) { far = d; b = s; } } return b; };
  /** Which photo is under a point, or -1 for the plain background. */
  const photoAt = (x, y) => { const B = boxes(page); if (!B.length) return -1; const j = page.k === 'split' ? +inB(x, y) : page.k === 'clip' ? Math.min(2, Math.floor(y / 372)) : 0, b = B[j]; return b && y >= b[1] && y <= b[1] + b[3] && page.ph?.[j] != null ? j : -1; };

  function paint() {
    if (!layer) return; const L = [];
    if (over && !same(over, sel)) { const q = spots.filter(s => same(s, over)); if (q.length) L.push(put('hv', ...around(q))); }
    if (sel?.k) {
      const P = f ? map() : mine(); if (P.length) last = { box: around(P), c: f ? caret(ta.value, P, 0) : last?.c };
      if (last) L.push(put('sl', ...last.box));
      if (f && typing) {
        const a = ta.selectionStart, b = ta.selectionEnd; if (b > a) for (const p of P) { const n = p.at.findIndex(v => v >= a), m = p.at.findIndex(v => v >= b); if (n < 0 || p.at[0] >= b) continue; const x = wide(p, n), w = (m < 0 ? p.w : wide(p, m)) - x; if (w > 0) L.push(put('hl', p.x + x, p.y, w, p.h)); }
        const c = P.length ? caret(ta.value, P, ta.selectionDirection === 'backward' ? a : b) : last?.c; if (c) { if (b === a) L.push(put('ct', c.x - 2, c.y, 5, c.h)); ta.style.left = Math.min(96, Math.max(0, c.x / 10.8)) + '%'; ta.style.top = Math.min(96, Math.max(0, c.y / 13.5)) + '%'; }
      }
    } else if (sel?.photo != null) { const b = boxes(page)[sel.photo]; if (b) L.push(put('sl', b[0] + 4, b[1] + 4, b[2] - 8, b[3] - 8)); }
    const cut = box?.querySelector('.cutoff'); if (cut && f) { const P = map(); cut.hidden = !P.length || !ta.value.slice(P[P.length - 1].end).replace(/[\s*]/g, ''); }
    layer.replaceChildren(...L); cv.style.cursor = over ? 'text' : '';
  }
  function fill() {
    if (!box) return; other.hidden = !!sel; if (!sel) return box.replaceChildren();
    box.replaceChildren(...[sel.k ? panel.text(sel.k, !!f) : sel.photo != null ? panel.photo(sel.photo) : panel.ground()].flat().filter(Boolean), sel.k && h('p.err.cutoff', { hidden: true, role: 'status' }, 'ยาวเกินพื้นที่ ส่วนท้ายไม่ขึ้นบนภาพ ตัดให้สั้นลง') || '', h('button.link.done', { type: 'button', onclick: clear }, 'เสร็จ'));
  }
  function clear() { if (!sel && !typing) return; sel = f = last = null; typing = false; ta.blur(); ta.remove(); fill(); paint(); }
  function choose(s) { clear(); leave(); sel = s; fill(); paint(); }
  /** Starts typing at the point that was clicked. */
  function begin(s, x, y) {
    if (!same(s, sel)) { choose({ k: s.k, i: s.i, j: s.j }); if (s.k !== 'lb') { f = field(page, sel); ta.value = f.get(); ta.rows = many() ? 3 : 1; fill(); } last = { box: around([s]), c: { x: s.x, y: s.y, h: s.h } }; }
    if (!f) return paint(); stage.append(ta); ta.focus({ preventScroll: true }); const n = nearest(map(), x, y); ta.setSelectionRange(n, n); typing = true; paint();
  }
  const write = () => { if (!many() && /\n/.test(ta.value)) { const n = ta.selectionStart; ta.value = ta.value.replace(/\n/g, ' '); ta.setSelectionRange(n, n); } f.set(ta.value); changed(sel.k); redraw(); };
  /** Up and down follow the lines as they are drawn, not those of the hidden box. */
  function climb(e, dir) {
    const P = map(), back = ta.selectionDirection === 'backward', r = back ? ta.selectionStart : ta.selectionEnd, c = caret(ta.value, P, r); if (!c) return; e.preventDefault();
    const row = P.filter(p => dir < 0 ? p.y < c.y - p.h * .5 : p.y > c.y + p.h * .5).sort((a, b) => dir * (a.y - b.y))[0], n = row ? nearest(P.filter(p => Math.abs(p.y - row.y) < 4), c.x, row.y + row.h / 2) : dir < 0 ? 0 : ta.value.length;
    if (!e.shiftKey) return ta.setSelectionRange(n, n); const fix = back ? ta.selectionEnd : ta.selectionStart; ta.setSelectionRange(Math.min(n, fix), Math.max(n, fix), n < fix ? 'backward' : 'forward');
  }
  ta.addEventListener('input', write); ta.addEventListener('focus', () => { typing = true; paint(); }); ta.addEventListener('blur', () => { typing = false; paint(); });
  ta.addEventListener('keydown', e => {
    if (e.isComposing) return; if (e.key === 'Escape' || (e.key === 'Enter' && !many())) { e.preventDefault(); return clear(); }
    if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !e.metaKey && !e.altKey) climb(e, e.key === 'ArrowUp' ? -1 : 1); requestAnimationFrame(paint);
  });
  ta.addEventListener('keyup', paint); ta.addEventListener('select', paint);
  document.addEventListener('pointerdown', e => { if (sel && stage && !stage.contains(e.target) && !box.contains(e.target)) clear(); }, true);

  function down(e) {
    if (!on || e.button > 0) return; press = drag = null; if (e.target !== cv) { if (e.target !== ta) clear(); return; } // a logo or another piece has its own controls
    const [x, y] = at(e), s = hit(x, y); press = { cx: e.clientX, cy: e.clientY, x, y, s };
    if (!s) { if (sel?.k) clear(); return; } e.stopPropagation(); // not a drag of the photo underneath
    if (e.pointerType === 'mouse') { e.preventDefault(); press.done = true; begin(s, x, y); if (f) { drag = ta.selectionStart; stage.setPointerCapture(e.pointerId); } }
  }
  function move(e) {
    if (!on) return; if (drag != null) { const n = nearest(map(), ...at(e)); ta.setSelectionRange(Math.min(n, drag), Math.max(n, drag), n < drag ? 'backward' : 'forward'); return paint(); }
    if (e.pointerType !== 'mouse' || e.buttons) return; const s = e.target === cv ? hit(...at(e)) : null; if (!same(s, over) && (s || over)) { over = s; paint(); }
  }
  function click(e) {
    drag = null; const p = press; press = null; if (!on || !p || p.done || Math.hypot(e.clientX - p.cx, e.clientY - p.cy) > 6) return;
    if (p.s) return begin(p.s, p.x, p.y); const j = photoAt(p.x, p.y); choose(j < 0 ? { ground: 1 } : { photo: j });
  }
  function twice() { // a double click takes the word
    if (!f || !typing) return; const n = ta.selectionStart; let w = null; for (const s of wordy ? wordy.segment(ta.value) : []) if (s.index <= n && s.segment.trim()) w = s; if (w) { ta.setSelectionRange(w.index, w.index + w.segment.length); paint(); }
  }
  return {
    /** Takes over the stage place.js made. `pcp` = the controls of the other pieces, hidden while something here is chosen. Returns the panel. */
    stage(st, canvas, p, can, pcp) {
      const keepIt = page === p && sel && !sel.k; page = p; stage = st; cv = canvas; on = can; other = pcp; spots = []; over = press = drag = null; f = last = null; typing = false; ta.remove(); if (!keepIt || !can) sel = null;
      layer = h('.tl', { 'aria-hidden': 'true' }); st.append(layer); box = h('.pcp.ty'); if (can) { st.addEventListener('pointerdown', down, true); st.addEventListener('pointermove', move); st.addEventListener('pointerup', () => { drag = null; }); st.addEventListener('click', click); st.addEventListener('dblclick', twice); st.addEventListener('pointerleave', () => { if (over) { over = null; paint(); } }); }
      fill(); return box;
    },
    sync(list) { if (stage && on) { spots = list; paint(); } }, clear,
  };
}
