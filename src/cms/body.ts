// The article text editor. Articles are stored as HTML or Markdown; here they are edited visually and saved as clean HTML.
import { Editor, Node, mergeAttributes } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { Table, TableRow, TableCell, TableHeader } from '@tiptap/extension-table';
import { marked } from 'marked';
import type { Brand } from './brands';

const parse = (html: string) => new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html').body;

/** Pictures are stored as /images/…, which only works on the brand's own site. While editing elsewhere they get its address in front. */
const near = (root: HTMLElement, brand?: Brand) => { if (brand?.origin) root.querySelectorAll('img[src^="/"]').forEach((i) => i.setAttribute('src', brand.pic(i.getAttribute('src')!))); };
const far = (root: HTMLElement, brand: Brand) => { if (brand.origin) root.querySelectorAll(`img[src^="${brand.origin}/"]`).forEach((i) => i.setAttribute('src', i.getAttribute('src')!.slice(brand.origin.length))); };

/** Stored text → HTML for the editor. Heading levels follow src/lib/rehype-normalize-headings.mjs: the levels used become h2, h3, h4. */
export function toHtml(body: string, brand?: Brand): string {
  const root = parse(marked.parse(body, { async: false, gfm: true }) as string);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_COMMENT);
  const comments: ChildNode[] = [];
  while (w.nextNode()) comments.push(w.currentNode as ChildNode);
  comments.forEach((c) => c.remove());
  const heads = [...root.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter((h) => {
    if (h.textContent?.trim() || h.querySelector('img,iframe')) return true;
    h.remove(); return false;
  });
  const levels = [...new Set(heads.map((h) => h.tagName))].sort();
  for (const h of heads) {
    const n = document.createElement(`h${Math.min(4, levels.indexOf(h.tagName) + 2)}`);
    n.append(...h.childNodes); h.replaceWith(n);
  }
  near(root, brand);
  return root.innerHTML;
}

const safeSrc = (s: string | null) => (s && !/^(data|blob|file|javascript):/i.test(s) ? s : null);

const Figure = Node.create({
  name: 'figure', group: 'block', atom: true, draggable: true, selectable: true,
  addAttributes: () => ({ src: { default: null }, alt: { default: '' }, caption: { default: '' }, width: { default: null }, height: { default: null }, href: { default: null } }),
  parseHTML: () => {
    const read = (img: Element | null, caption = '') => (safeSrc(img?.getAttribute('src') ?? null)
      ? { src: img!.getAttribute('src'), alt: img!.getAttribute('alt') ?? '', caption, width: img!.getAttribute('width'), height: img!.getAttribute('height'), href: img!.closest('a')?.getAttribute('href') ?? null }
      : false);
    return [
      { tag: 'figure', getAttrs: (el) => (el.querySelectorAll('img').length === 1 ? read(el.querySelector('img'), el.querySelector('figcaption')?.textContent?.trim() ?? '') : false) },
      { tag: 'img[src]', getAttrs: (el) => read(el) },
    ];
  },
  renderHTML: ({ node: { attrs: a } }) => {
    const img = ['img', { src: a.src, alt: a.alt || a.caption || '', ...(a.width && a.height ? { width: a.width, height: a.height } : {}), loading: 'lazy' }];
    return ['figure', {}, a.href ? ['a', { href: a.href }, img] : img, ...(a.caption ? [['figcaption', {}, a.caption]] : [])] as any;
  },
  addNodeView: () => ({ node, editor, getPos }) => {
    const dom = document.createElement('figure'); dom.className = 'fig';
    const img = document.createElement('img'); img.src = node.attrs.src; img.alt = '';
    const field = (key: string, label: string) => {
      const i = document.createElement('input'); i.value = node.attrs[key] ?? ''; i.placeholder = label; i.setAttribute('aria-label', label);
      i.addEventListener('input', () => {
        const pos = getPos(); if (pos === undefined) return;
        editor.view.dispatch(editor.state.tr.setNodeAttribute(pos, key, i.value));
      });
      return i;
    };
    const cap = field('caption', 'คำบรรยายใต้รูป (ถ้ามี)'), alt = field('alt', 'รูปนี้คืออะไร (ช่วยให้ค้นเจอใน Google)');
    const del = document.createElement('button'); del.type = 'button'; del.textContent = 'ลบรูป';
    del.addEventListener('click', () => { const pos = getPos(); if (pos !== undefined) editor.chain().focus().deleteRange({ from: pos, to: pos + 1 }).run(); });
    const bar = document.createElement('div'); bar.className = 'fig-bar'; bar.append(alt, del);
    dom.append(img, cap, bar);
    return {
      dom,
      update: (n) => {
        if (n.type.name !== 'figure') return false;
        if (img.getAttribute('src') !== n.attrs.src) img.src = n.attrs.src;
        if (cap.value !== (n.attrs.caption ?? '')) cap.value = n.attrs.caption ?? '';
        if (alt.value !== (n.attrs.alt ?? '')) alt.value = n.attrs.alt ?? '';
        return true;
      },
      stopEvent: (e) => ['INPUT', 'BUTTON'].includes((e.target as HTMLElement).tagName),
      ignoreMutation: () => true,
    };
  },
});

const Embed = Node.create({
  name: 'embed', group: 'block', atom: true, draggable: true,
  addAttributes: () => ({ src: { default: null }, title: { default: '' } }),
  parseHTML: () => [{ tag: 'iframe[src]', getAttrs: (el) => (/^(https:)?\/\//.test(el.getAttribute('src')!) ? { src: el.getAttribute('src'), title: el.getAttribute('title') ?? '' } : false) }],
  renderHTML: ({ node }) => ['iframe', { src: node.attrs.src, title: node.attrs.title || 'วิดีโอ', style: 'width:100%;aspect-ratio:16/9;border:0', loading: 'lazy', allowfullscreen: 'true' }],
});

const keepClass = { addAttributes(this: any) { return { ...this.parent?.(), class: { default: null } }; } };

export function createEditor(element: HTMLElement, html: string, brand: Brand, on: { change: () => void; select: () => void; files: (f: File[]) => void; stripped: () => void }) {
  return new Editor({
    element,
    content: html,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3, 4] }, codeBlock: false, code: false, link: { openOnClick: false, defaultProtocol: 'https', HTMLAttributes: { target: null, rel: null } } }),
      Placeholder.configure({ placeholder: 'เริ่มเขียน หรือวางจาก Google Docs ได้เลย' }),
      Figure, Embed,
      Table.configure({ resizable: false }), TableRow, TableCell.extend(keepClass), TableHeader.extend(keepClass),
    ],
    editorProps: {
      attributes: { class: 'prose', 'aria-label': 'เนื้อหาบทความ', spellcheck: 'false' },
      // Pictures pasted from Google Docs or other sites stop working later, so they must be uploaded here.
      transformPastedHTML: (h) => {
        const root = parse(h);
        const out = [...root.querySelectorAll('img')].filter((i) => { const s = i.getAttribute('src') ?? ''; return !/^\/(?!\/)/.test(s) && !s.includes(`/public/${brand.media}/`) && !(brand.origin && s.startsWith(`${brand.origin}/`)); });
        out.forEach((i) => i.remove());
        if (out.length) on.stripped();
        near(root, brand);
        return root.innerHTML;
      },
      handlePaste: (_v, e) => { const f = [...(e.clipboardData?.files ?? [])].filter((x) => x.type.startsWith('image/')); if (!f.length || e.clipboardData?.getData('text/html').includes('<p')) return false; on.files(f); return true; },
      handleDrop: (_v, e, _s, moved) => { const f = [...((e as DragEvent).dataTransfer?.files ?? [])].filter((x) => x.type.startsWith('image/')); if (moved || !f.length) return false; e.preventDefault(); on.files(f); return true; },
    },
    onUpdate: on.change,
    onSelectionUpdate: on.select,
    onTransaction: on.select,
  });
}

/** Editor → clean HTML: one block per paragraph, blank line between, so Markdown leaves it alone. */
export function getHtml(editor: Editor, brand: Brand): string {
  const root = parse(editor.getHTML());
  far(root, brand);
  root.querySelectorAll('colgroup').forEach((e) => e.remove());
  root.querySelectorAll('table').forEach((t) => {
    t.removeAttribute('style');
    if (!t.parentElement?.classList.contains('tw')) { const d = document.createElement('div'); d.className = 'tw'; t.replaceWith(d); d.append(t); }
  });
  root.querySelectorAll('td,th').forEach((c) => ['colspan', 'rowspan'].forEach((a) => c.getAttribute(a) === '1' && c.removeAttribute(a)));
  root.querySelectorAll('td,th,li').forEach((c) => { const ps = [...c.children].filter((x) => x.tagName === 'P'); if (ps.length === 1) ps[0].replaceWith(...ps[0].childNodes); });
  root.querySelectorAll('a[href]').forEach((a) => {
    a.removeAttribute('class');
    const out = /^https?:\/\//.test(a.getAttribute('href')!) && !brand.own.test(a.getAttribute('href')!);
    if (out) { a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); } else { a.removeAttribute('target'); a.removeAttribute('rel'); }
  });
  return [...root.children].filter((e) => e.textContent?.trim() || e.matches('figure,iframe,hr') || e.querySelector('img,iframe')).map((e) => e.outerHTML.replace(/\n+/g, ' ')).join('\n\n');
}

/** True when the visual editor would lose something from this article; then it is edited as code instead. */
export function losesContent(before: string, after: string): boolean {
  const a = parse(before), b = parse(after);
  const text = (r: HTMLElement) => (r.textContent ?? '').replace(/[\s\u00a0\u200b\ufeff]+/g, '');
  const count = (r: HTMLElement, s: string) => r.querySelectorAll(s).length;
  return text(a) !== text(b) || ['img', 'iframe', 'table', 'video', 'audio'].some((s) => count(a, s) !== count(b, s)) || hrefs(a) !== hrefs(b);
}
const hrefs = (r: HTMLElement) => [...new Set([...r.querySelectorAll('a[href]')].filter((a) => a.textContent?.trim() || a.querySelector('img')).map((a) => a.getAttribute('href')!.trim()))].sort().join('\n');
