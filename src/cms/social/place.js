// Move, shrink and enlarge the pieces laid over a picture: brand logos, the round brand photo, Tor's cut-out, the penguin badge.
// A piece remembers how far it is from its usual place, so new text or another layout does not throw it off. The photo underneath is dragged on the canvas itself.
import { within } from './render.js';
export const LEAST = .3, MOST = 4;
const clip = (v, a, b) => Math.min(b, Math.max(a, v));

/** `extra(key)` adds a piece's own controls to its panel. */
export function placer({ h, btn, keep, redraw, extra }) {
  let page = null, stage = null, panel = null, sel = '', els = new Map(), hits = [], on = false, slide = null, label = null;
  const val = k => page.o?.[k] || [0, 0, 1], hit = k => hits.find(x => x.k === k);
  /** Never let the stored distance run past what the picture allows, or dragging back would seem stuck. */
  function set(k, dx, dy, z) {
    const r = hit(k), v = val(k), q = clip(z, LEAST, MOST); if (!r) return;
    const cx = r.x + r.w / 2 - v[0], cy = r.y + r.h / 2 - v[1]; // its usual middle
    const w = r.w / v[2] * q, hh = r.h / v[2] * q; (page.o ||= {})[k] = [Math.round(within(cx + dx, w, 1080, k) - cx), Math.round(within(cy + dy, hh, 1350, k) - cy), Math.round(q * 100) / 100]; keep(); redraw();
  }
  const reset = k => { if (page.o) { delete page.o[k]; if (!Object.keys(page.o).length) delete page.o; } keep(); redraw(); };
  const pick = k => { if (sel === k) return; sel = k; mark(); fill(); };
  const mark = () => els.forEach((e, k) => e.classList.toggle('on', k === sel));

  function piece(k) {
    const grip = h('i.grip', { 'aria-hidden': 'true' }), e = h('div.pc', { tabindex: 0, role: 'button', onfocus: () => pick(k) }, grip); let d = null;
    e.addEventListener('pointerdown', ev => {
      ev.preventDefault(); ev.stopPropagation(); e.focus({ preventScroll: true }); pick(k); const b = stage.getBoundingClientRect(), r = hit(k), v = val(k), u = 1080 / b.width, mx = b.left + (r.x + r.w / 2) / u, my = b.top + (r.y + r.h / 2) / u;
      d = { x: ev.clientX, y: ev.clientY, v: [...v], u, mx, my, size: ev.target === grip, far: Math.max(8, Math.hypot(ev.clientX - mx, ev.clientY - my)) }; e.setPointerCapture(ev.pointerId);
    });
    e.addEventListener('pointermove', ev => { if (!d) return; if (d.size) set(k, d.v[0], d.v[1], d.v[2] * Math.hypot(ev.clientX - d.mx, ev.clientY - d.my) / d.far); else set(k, d.v[0] + (ev.clientX - d.x) * d.u, d.v[1] + (ev.clientY - d.y) * d.u, d.v[2]); });
    const up = () => { d = null; }; e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up);
    e.addEventListener('keydown', ev => {
      const n = ev.shiftKey ? 40 : 8, v = val(k), m = { ArrowLeft: [-n, 0], ArrowRight: [n, 0], ArrowUp: [0, -n], ArrowDown: [0, n] }[ev.key], z = { '+': 1.05, '=': 1.05, '-': 1 / 1.05 }[ev.key];
      if (m) { ev.preventDefault(); set(k, v[0] + m[0], v[1] + m[1], v[2]); } else if (z && !ev.metaKey && !ev.ctrlKey) { ev.preventDefault(); set(k, v[0], v[1], v[2] * z); }
    });
    return e;
  }
  /** The controls of the chosen piece. Rebuilt only when another one is chosen, so a slider is not pulled from under a finger. */
  function fill() {
    slide = null; if (!panel) return; const r = hit(sel);
    if (!on || !hits.length) return panel.replaceChildren();
    if (!r) return panel.replaceChildren(h('p.mute', null, 'กดที่ ' + [...new Set(hits.map(x => x.k.startsWith('m:') ? 'โลโก้' : x.n))].join(' หรือ ') + ' บนภาพ เพื่อเลื่อน ย่อ หรือขยาย'));
    slide = h('input', { type: 'range', id: 'pc-size', min: LEAST * 100, max: MOST * 100, step: 5, value: val(r.k)[2] * 100, oninput: e => { const v = val(r.k); set(r.k, v[0], v[1], e.target.value / 100); } });
    panel.replaceChildren(h('.row.between', null, h('b', null, r.n), h('button.link', { type: 'button', onclick: () => reset(r.k) }, 'คืนที่เดิม')), h('label', null, h('span.mute', null, 'ขนาด ', label = h('span')), slide), ...[extra(r.k)].flat().filter(Boolean)); size();
  }
  const size = () => { const r = hit(sel); if (!r || !slide) return; const v = Math.round(val(sel)[2] * 100); label.textContent = v + '%'; if (document.activeElement !== slide) slide.value = v; };

  return {
    /** Wraps the canvas. Returns [stage, panel]. */
    stage(cv, p, can) { if (page !== p) sel = ''; page = p; on = can; hits = []; els = new Map(); stage = h('.stage', { onpointerdown: e => { if (e.target === cv && sel) { sel = ''; mark(); fill(); } } }, cv); panel = h('.pcp', { 'aria-live': 'off' }); return [stage, panel]; },
    /** Called after every repaint with where the pieces ended up. */
    sync(list) {
      if (!stage) return; hits = on ? list : []; const now = hits.map(x => x.k).join('|'), was = [...els.keys()].join('|');
      if (now !== was) { els.forEach(e => e.remove()); els = new Map(hits.map(x => [x.k, piece(x.k)])); stage.append(...els.values()); if (!hit(sel)) sel = ''; mark(); fill(); }
      hits.forEach(r => { const e = els.get(r.k), s = e.style; s.left = r.x / 10.8 + '%'; s.top = r.y / 13.5 + '%'; s.width = r.w / 10.8 + '%'; s.height = r.h / 13.5 + '%'; e.setAttribute('aria-label', r.n + ' ลากเพื่อเลื่อน หรือใช้ปุ่มลูกศร กด + หรือ - เพื่อปรับขนาด'); }); size();
    },
    pick(k) { if (hit(k)) { pick(k); stage.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); els.get(k)?.focus({ preventScroll: true }); } },
    /** Lets go of the chosen piece. */
    clear() { if (sel) { sel = ''; mark(); fill(); } },
    refill: fill, has: k => !!hit(k),
  };
}
