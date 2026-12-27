// "ดูตัวอย่าง": the article roughly as readers will see it, on a phone or a computer, before it goes live.
import { toHtml } from '../../body';
import { showPage } from '../../show-page';
import type { Draft } from '../types';
import { spoonasia as brand } from '.';
import { SECTIONS, topicLabel } from './post-schema.mjs';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function preview({ data, body }: Draft, next?: string) {
  const cat = [(SECTIONS as any)[data.section]?.label, topicLabel(data.section, data.topic)].filter(Boolean).join(' · ');
  const date = new Date(`${(data.date || new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Bangkok' })).slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const styles = [...document.querySelectorAll<HTMLLinkElement | HTMLStyleElement>('link[rel=stylesheet],style')].map((e) => (e instanceof HTMLLinkElement ? `<link rel="stylesheet" href="${esc(e.href)}">` : e.outerHTML)).join('');
  const sources = (data.sources ?? []) as { label: string; url: string }[];
  const page = `<!doctype html><html lang="${esc(data.lang ?? 'en')}" data-brand="spoonasia"><head><meta charset="utf-8"><base href="${brand.origin}/" target="_blank"><meta name="viewport" content="width=device-width">${styles}</head><body><article class="pre">
<p class="pre-cat">${esc(cat)}</p><h1>${esc(data.title || 'ยังไม่มีหัวข้อ')}</h1>${data.dek ? `<p class="pre-lead">${esc(data.dek)}</p>` : ''}<p class="pre-date">${esc(date)}</p>
${data.image ? `<img class="pre-cover" src="${esc(brand.pic(data.image))}" alt="">` : ''}${data.imageCredit ? `<p class="pre-date">Photo: ${esc(data.imageCredit)}</p>` : ''}${data.points?.length ? `<ul class="pre-points">${data.points.map((x: string) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
<div class="prose">${toHtml(body, brand)}</div>${(data.faq ?? []).map((f: any) => `<h4>${esc(f.q)}</h4><p>${esc(f.a)}</p>`).join('')}${sources.length ? `<h4>Sources</h4><ul>${sources.map((s) => `<li>${esc(s.label)}</li>`).join('')}</ul>` : ''}</article></body></html>`;
  return showPage(page, next);
}
