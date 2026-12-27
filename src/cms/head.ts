// The bar at the top of every back office page: which brand, its screens, who is logged in.
import { BRANDS, type Brand } from './brands';
import type { Me } from './api';
import { h } from './ui';

export const mine = (me: Me) => BRANDS.filter((b) => me.roles[b.id]);
/** The brand used last in this browser, so the social page and the next visit open on the same one. */
export const last = { get: () => { try { return localStorage.getItem('tp-admin-brand'); } catch { return null; } }, set: (id: string) => { try { localStorage.setItem('tp-admin-brand', id); } catch { /* then it starts on the overview */ } } };

/** `brand` null: the overview of all brands. `tab`: the path of the open screen. */
export function header(me: Me, brand: Brand | null, tab: string, out: (e: Event) => void) {
  const here = location.pathname.startsWith('/admin/social') ? '/admin' : ''; // from the social page these are other pages
  const all = mine(me), many = all.length > 1, admin = brand && me.roles[brand.id] === 'admin';
  const to = (path: string) => `${here}#/${brand!.id}${path}`;
  const link = (href: string, label: string, path: string) => h('a', { href, 'aria-current': tab === path ? 'page' : null }, label);
  const now = brand ? brand.logo() : h('span.lg', {}, h('b', {}, 'ทุกแบรนด์'));
  const menu = many && h<HTMLDetailsElement>('details.switch', { onfocusout: (e: FocusEvent) => { if (!menu || !e.relatedTarget || !menu.contains(e.relatedTarget as Node)) setTimeout(() => { if (menu && !menu.contains(document.activeElement)) menu.open = false; }, 150); }, onkeydown: (e: KeyboardEvent) => { if (menu && e.key === 'Escape') { menu.open = false; menu.querySelector('summary')!.focus(); } } },
    h('summary', { 'aria-label': `แบรนด์ที่กำลังทำ: ${brand?.name ?? 'ทุกแบรนด์'} กดเพื่อสลับ` }, now),
    h('div.switch-list', {}, all.map((b) => h('a', { href: `${here}#/${b.id}/`, 'aria-current': b === brand ? 'true' : null, onclick: () => { (menu as HTMLDetailsElement).open = false; } }, b.logo())),
      h('a.every', { href: `${here}#/all`, 'aria-current': brand ? null : 'true', onclick: () => { (menu as HTMLDetailsElement).open = false; } }, 'ทุกแบรนด์')));
  return h('header.head', {}, h('div.head-in', {},
    menu || h('a.brand', { href: brand ? to('/') : `${here || '#/'}` }, now, h('span', {}, 'หลังบ้าน')),
    h('nav', {}, brand && [
      link(to('/'), 'บทความ', '/'),
      brand.social && link('/admin/social', 'โพสต์โซเชียล', '/social'),
      brand.extra.map((x) => link(to(x.path), x.label, x.path)),
      admin && link(to('/people'), 'รายชื่อ', '/people'), admin && link(to('/team'), 'ทีม', '/team'),
      link(to('/help'), 'วิธีใช้', '/help')]),
    h('span.me', {}, me.name), h('button.link.out', { type: 'button', onclick: out }, 'ออกจากระบบ')));
}
