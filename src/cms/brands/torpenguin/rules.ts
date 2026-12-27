// The "กฎการเขียน" box: shows where an article breaks the house style (src/lib/writing-rules.ts) and removes the endings.
import type { Editor } from '@tiptap/core';
import { cut, slips, withoutEndings, type Slip } from '../../../lib/writing-rules';
import { h, toast } from '../../ui';

interface Found extends Slip { near: string; go: () => void }
type Field = HTMLInputElement | HTMLTextAreaElement;

/** `fields`: the boxes that hold article text. `change`: called when the number of slips changes. */
export function rulesBox(get: { editor: () => Editor | null; code: () => HTMLTextAreaElement | null; fields: () => Field[] }, change: () => void) {
  const el = h('div.rules', { hidden: true });
  let found: Found[] = [];

  /** Every paragraph of the text with its place in the editor; quotations are someone else's words. */
  const paragraphs = (editor: Editor) => {
    const out: { text: string; at: number }[] = [];
    editor.state.doc.descendants((n, pos) => {
      if (n.type.name === 'blockquote') return false;
      if (n.isTextblock) out.push({ text: n.textBetween(0, n.content.size, undefined, '\ufffc'), at: pos + 1 });
      return !n.isTextblock;
    });
    return out;
  };
  const near = (text: string, s: Slip) => `${s.from > 14 ? '…' : ''}${text.slice(Math.max(0, s.from - 14), s.to)}${s.kind === 'open' ? text.slice(s.to, s.to + 14) : ''}${s.kind === 'open' && text.length > s.to + 14 ? '…' : ''}`.replace(/[\n\ufffc]/g, ' ');

  const look = () => {
    const editor = get.editor(), code = get.code();
    found = get.fields().flatMap((f) => slips(f.value).map((s) => ({ ...s, near: near(f.value, s), go: () => {
      for (let d = f.closest('details'); d; d = d.parentElement!.closest('details')) d.open = true;
      f.scrollIntoView({ block: 'center' }); f.focus({ preventScroll: true }); f.setSelectionRange(s.from, s.to);
    } })));
    if (editor) for (const p of paragraphs(editor)) for (const s of slips(p.text)) found.push({ ...s, near: near(p.text, s), go: () => {
      editor.commands.setTextSelection({ from: p.at + s.from, to: p.at + s.to });
      editor.view.focus();
      (editor.view.domAtPos(p.at).node as HTMLElement).scrollIntoView?.({ block: 'center' });
    } });
    if (code) {
      const root = new DOMParser().parseFromString(code.value, 'text/html').body;
      root.querySelectorAll('blockquote').forEach((q) => q.remove());
      root.querySelectorAll('br').forEach((b) => b.replaceWith('\n'));
      root.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,td,th').forEach((e) => { if (e.querySelector('p,li')) return; const t = e.textContent ?? ''; for (const s of slips(t)) found.push({ ...s, near: near(t, s), go: () => { const at = code.value.indexOf(s.word); code.focus(); if (at >= 0) code.setSelectionRange(at, at + s.word.length); } }); });
    }
    draw(); change();
    return found.length;
  };

  /** Takes out the endings everywhere at once. In the text it is one step, so Ctrl+Z brings them back. */
  const clean = () => {
    const editor = get.editor(), before = found.length;
    for (const f of get.fields()) { const v = withoutEndings(f.value); if (v !== f.value) { f.value = v; f.dispatchEvent(new Event('input')); } }
    if (editor) {
      const tr = editor.state.tr;
      for (const p of paragraphs(editor).reverse()) for (const s of slips(p.text).filter((x) => x.kind === 'end').reverse()) { const c = cut(p.text, s); tr.insertText(c.put, p.at + c.from, p.at + c.to); }
      if (tr.docChanged) editor.view.dispatch(tr);
    }
    look();
    toast(`ตัดคำลงท้ายแล้ว ${before - found.length} จุด อ่านทวนอีกรอบก่อนเผยแพร่`);
  };

  const draw = () => {
    el.hidden = !found.length;
    if (!found.length) return;
    const ends = found.filter((f) => f.kind === 'end').length;
    el.replaceChildren(...[
      h('b', {}, `กฎการเขียน: แก้อีก ${found.length} จุด`),
      ends > 0 && h('button.plain.small', { type: 'button', onclick: clean }, `ตัดคำลงท้ายให้ (${ends})`),
      h('ul', {}, [...found.filter((f) => f.kind === 'open'), ...found.filter((f) => f.kind === 'end')].slice(0, 8).map((f) => h('li', {}, h('button.link', { type: 'button', onclick: f.go }, f.near), h('small', {}, f.kind === 'end' ? `คำลงท้าย "${f.word}"` : `ขึ้นต้นด้วย "${f.word}"`)))),
      found.length > 8 && h('small', {}, `และอีก ${found.length - 8} จุด`),
      h('small', {}, 'คำพูดของคนอื่น ใส่เครื่องหมายคำพูดแล้วจะไม่นับ'),
    ].filter(Boolean) as Node[]);
  };

  let timer = 0;
  return { el, look, count: () => found.length, first: () => el.querySelector('button'), soon: () => { clearTimeout(timer); timer = window.setTimeout(look, 400); }, stop: () => clearTimeout(timer) };
}
