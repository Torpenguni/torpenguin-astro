// "ดูตัวอย่าง": the article on the real article page, before anyone else can see it.
// It starts from an empty copy of that page (src/pages/admin/preview) and fills in what is being written.
import { fromHtml } from 'hast-util-from-html';
import { toHtml } from 'hast-util-to-html';
import { marked } from 'marked';
import normalizeHeadings from '../lib/rehype-normalize-headings.mjs';
import { excerptOf, getAuthor, readingTime, tagSlug } from '../lib/post-text';
import { fmt, isLongTitle, tagLabel } from '../lib/article-labels';
import { getOffer } from '../data/next-steps';
import { page } from './api';
import { h } from './ui';

export interface Draft { data: Record<string, any>; body: string; slug: string; liveUrl?: string }

const videoId = (u: string) => u.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/)?.[1];
const doc = (html: string) => new DOMParser().parseFromString(html, 'text/html');

/** The text goes through the same clean-up as on the site (heading levels, empty lines). */
function bodyHtml(body: string, title: string) {
  const tree = fromHtml(marked.parse(body, { async: false, gfm: true }) as string, { fragment: true });
  normalizeHeadings()(tree, { data: { astro: { frontmatter: { title } } } });
  return toHtml(tree);
}

async function build({ data: d, body, slug, liveUrl }: Draft): Promise<string> {
  // Without a category yet, borrow any page and say so.
  const [p, live] = await Promise.all([
    page(`/admin/preview/${d.category || 'news'}${d.isSponsored ? '-sponsored' : ''}`).then(doc),
    // An article already on the site can hold parts that are not edited here; they are copied from the live page.
    liveUrl ? page(liveUrl).then(doc).catch(() => null) : null,
  ]);
  const one = (sel: string, from: ParentNode = p) => { const e = from.querySelector<HTMLElement>(sel); if (!e) throw new Error(`ตัวอย่างไม่ครบ (${sel}) แจ้งผู้ดูแลเว็บ`); return e; };
  const text = (sel: string, v: string) => { one(sel).textContent = v; };
  /** Fills a part, or takes it off the page when the article does not have it. */
  const part = (sel: string, on: unknown, fill: (e: HTMLElement) => void) => { const e = one(sel); if (on) fill(e); else e.remove(); };
  const repeat = <T,>(first: HTMLElement, list: T[], fill: (e: HTMLElement, x: T) => void) => { const all = list.map((x) => { const e = first.cloneNode(true) as HTMLElement; fill(e, x); return e; }); first.replaceWith(...all); };
  const points = (v: unknown): string[] => (Array.isArray(v) ? v : []);
  const entry = { body, data: { title: d.title ?? '', excerpt: d.excerpt } };

  if (!d.category) { text('.art-cat', 'ยังไม่ได้เลือกหมวด'); one('.breadcrumb li:nth-child(2) a').textContent = 'ยังไม่ได้เลือกหมวด'; }
  text('.breadcrumb [aria-current]', d.title || 'ยังไม่มีหัวข้อ');
  text('.art-h1', d.title || 'ยังไม่มีหัวข้อ');
  one('.art-h1').classList.toggle('art-h1--long', isLongTitle(d.title ?? ''));
  text('.art-excerpt', excerptOf(entry));

  // โดย … · วันที่ · อ่าน … นาที · อัปเดต …
  const author = getAuthor(d.author ?? 'torpenguin');
  const meta = [...one('.art-meta').children];
  const day = (v: string) => fmt(new Date(v));
  meta[0].textContent = `โดย ${author.name}`;
  meta[2].textContent = day(d.publishedAt || new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Bangkok' }).slice(0, 10));
  meta[4].textContent = `อ่าน ${readingTime(entry)} นาที`;
  if (d.updatedAt) meta[6].textContent = `อัปเดต ${day(d.updatedAt)}`; else { meta[5].remove(); meta[6].remove(); }
  if (d.guide?.lastReviewed) {
    const at = meta[4].cloneNode() as HTMLElement; at.textContent = `ตรวจข้อมูลล่าสุด ${day(d.guide.lastReviewed)}`;
    one('.art-meta').append(meta[3].cloneNode(true), at);
  }
  text('.author-name', author.name);
  one('.author-name').setAttribute('href', `/author/${author.slug}`);

  // Who paid, and conflicts of interest.
  const disc = one('.disc');
  if (d.isSponsored) text('.disc strong', `เนื้อหาสนับสนุน${d.sponsorName ? ` โดย ${d.sponsorName}` : ''}`);
  const note = disc.querySelectorAll('p')[disc.querySelectorAll('p').length - 1];
  if (d.disclosure) note.lastChild!.textContent = d.disclosure; else note.remove();
  if (!disc.querySelector('p')) disc.remove();
  const liveNote = d.guide && !d.isSponsored && live?.querySelector('.disc p');
  if (liveNote) disc.querySelector('p')?.replaceWith(p.importNode(liveNote, true));

  part('.art-tags', points(d.tags).length, (e) => repeat(one('.art-tag', e), points(d.tags), (a, t) => { a.textContent = tagLabel(t); a.setAttribute('href', `/tag/${tagSlug(t)}`); }));

  const cover = one('.art-cover-img');
  if (d.image) { cover.setAttribute('src', d.image); cover.setAttribute('alt', d.imageAlt || (d.title ?? '')); } else {
    const empty = p.createElement('div');
    for (const a of cover.attributes) if (a.name.startsWith('data-astro-cid')) empty.setAttribute(a.name, a.value);
    empty.className = 'art-cover'; cover.replaceWith(empty);
  }

  const [why, short] = one('.brief').querySelectorAll<HTMLElement>('.brief-sec');
  if (d.whyItMatters) text('.brief-why', d.whyItMatters); else why.remove();
  if (points(d.keyPoints).length) repeat(one('li', short), points(d.keyPoints), (e, t) => { e.textContent = t; }); else short.remove();
  if (!p.querySelector('.brief-sec')) one('.brief').remove();

  const prose = one('.prose');
  prose.innerHTML = bodyHtml(body, d.title ?? '');
  if (live && (d.guide || d.resource)) for (const e of [...(live.querySelector('.prose')?.parentElement?.children ?? [])]) { if (e.matches('.prose')) break; if (!e.matches('.brief')) prose.before(p.importNode(e, true)); }
  // Clips need scripts to play, and the preview runs none: show their picture, which opens the clip.
  prose.querySelectorAll('iframe').forEach((f) => {
    const id = videoId(f.src); if (!id) return;
    const a = p.createElement('a'); a.href = `https://www.youtube.com/watch?v=${id}`; a.className = 'pv-clip';
    a.innerHTML = `<img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt=""><span>▶</span>`; f.replaceWith(a);
  });

  const views = [...p.querySelectorAll<HTMLElement>('.views .view')];
  if (d.torTake) one('.view-text', views[0]).textContent = d.torTake; else views[0].remove();
  if (d.otherSide) one('.view-text', views[1]).textContent = d.otherSide; else views[1].remove();
  if (points(d.actions).length) repeat(one('li', views[2]), points(d.actions), (e, t) => { e.textContent = t; }); else views[2].remove();
  if (!p.querySelector('.view')) one('.views').remove();

  const clip = d.youtubeUrl && videoId(d.youtubeUrl);
  part('.yt-facade', clip, (e) => { const i = one('img', e); i.setAttribute('src', `https://i.ytimg.com/vi/${clip}/hqdefault.jpg`); i.setAttribute('alt', d.youtubeTitle ?? ''); });
  part('.art-faq', d.faq?.length, (e) => repeat(one('.faq-item', e), d.faq, (x, f: any) => { one('dt', x).textContent = f.q; one('dd', x).textContent = f.a; }));
  part('.source-box', d.sources?.length, (e) => repeat(one('li', e), d.sources, (x, s: any) => { const a = one('a', x); a.textContent = s.label; a.setAttribute('href', s.url); }));

  // Articles about a store's numbers end with their own reading path instead of the category's box.
  if (live && !d.isSponsored && getOffer(slug)) {
    const box = one('.art-cta');
    const from = live.querySelector('.author-box');
    const known = '.prose,.brief,.views,.yt-facade,.art-faq,.source-box,script,style';
    const own: Element[] = [];
    for (let e = from?.previousElementSibling; e && !e.matches(known); e = e.previousElementSibling) own.unshift(e);
    if (own.length) box.replaceWith(...own.map((e) => p.importNode(e, true)));
  }

  // Related: what the live page shows now, or the newest of the category; never the article itself.
  const shown = live && live.querySelector('.art-cat')?.getAttribute('href') === `/${d.category}` && live.querySelector('.related');
  if (shown) one('.related').replaceWith(p.importNode(shown, true)); else {
    const cards = [...one('.related .post-grid').children];
    const name = (c: Element) => decodeURIComponent(c.querySelector('a')?.getAttribute('href') ?? '').split('/').pop()!.normalize('NFC');
    (cards.find((c) => name(c) === slug.normalize('NFC')) ?? cards[4])?.remove();
  }

  p.querySelectorAll('script, noscript, [data-cookie-consent]').forEach((e) => e.remove());
  p.head.prepend(Object.assign(p.createElement('base'), { href: `${location.origin}/`, target: '_blank' }));
  p.head.append(Object.assign(p.createElement('style'), { textContent: '.pv-clip{display:block;position:relative;margin:24px 0}.prose .pv-clip img{width:100%;aspect-ratio:16/9;object-fit:cover;margin:0}.pv-clip span{position:absolute;inset:0;margin:auto;width:68px;height:48px;border-radius:12px;background:#f00;color:#fff;display:grid;place-items:center}' }));
  return `<!doctype html>${p.documentElement.outerHTML}`;
}

/** Shows the page. With `next`, it asks to go on (before publishing) and answers true or false. */
export async function preview(draft: Draft, next?: string): Promise<boolean> {
  const html = await build(draft);
  return new Promise((done) => {
    // A frame of its own, without scripts and cut off from the back office: nothing in the text can reach the login.
    const frame = h<HTMLIFrameElement>('iframe', { title: 'ตัวอย่างบทความ', sandbox: 'allow-popups allow-popups-to-escape-sandbox' });
    frame.srcdoc = html;
    const stage = h('div.pre-stage.phone', {}, frame);
    const sizes = [['phone', 'มือถือ'], ['wide', 'คอม']].map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(k === 'phone'), onclick: (e: Event) => { stage.className = `pre-stage ${k}`; sizes.forEach((s) => s.setAttribute('aria-pressed', String(s === e.currentTarget))); } }, l));
    let go = false;
    const d = h<HTMLDialogElement>('dialog.pre-dialog', { onclose: () => { d.remove(); done(go); }, 'aria-label': 'ตัวอย่างบทความ' },
      h('div.pre-head', {}, h('div.tabs', {}, sizes), h('small', {}, next ? 'ดูให้ครบก่อนไปต่อ' : 'ยังไม่ขึ้นเว็บ'),
        h('span.row', {}, h('button.plain', { type: 'button', onclick: () => d.close() }, next ? 'กลับไปแก้' : 'ปิด'), next && h('button.primary', { type: 'button', onclick: () => { go = true; d.close(); } }, next))), stage);
    document.body.append(d);
    d.showModal();
  });
}
