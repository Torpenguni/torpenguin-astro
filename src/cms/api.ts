import { createClient } from '@supabase/supabase-js';
import { NEWSLETTER } from '../data/brand';
import { BRANDS, type Brand } from './brands';

const URL_ = new URL(NEWSLETTER.endpoint).origin;
export const db = createClient(URL_, NEWSLETTER.publishableKey, { auth: { storageKey: 'tp-admin', detectSessionInUrl: false } });

/** The brand being worked on. Everything below reads and writes that brand only. */
let brand: Brand = BRANDS[0];
export const useBrand = (b: Brand) => { brand = b; };

export interface SitePost { slug: string; key: string; hash: string; url: string; title: string; date?: string; image?: string; draft: boolean; /** Torpenguin */ category?: string; /** SpoonAsia */ section?: string; topic?: string; updated?: string; lang?: string; plan?: string }
export interface Row {
  id: string; slug: string; data: Record<string, any>; body: string; status: 'draft' | 'queued' | 'live' | 'failed'; version: number;
  base_hash: string | null; live_hash: string | null; prev_hash: string | null; publish_at: string | null; error: string | null;
  updated_by_name: string | null; updated_at: string; live_at: string | null;
}
export type Role = 'admin' | 'lead' | 'editor';
/** Someone in this brand's team; the role and "active" are about this brand. */
export interface Member { user_id: string; email: string; name: string; role: Role; active: boolean }

const MESSAGES: Record<string, string> = {
  login: 'หมดเวลาใช้งาน เข้าสู่ระบบอีกครั้ง',
  not_member: 'บัญชีนี้ไม่มีสิทธิ์ในแบรนด์นี้',
  admin_only: 'เรื่องนี้ต้องให้แอดมินทำ',
  bad_slug: 'ที่อยู่หน้าเว็บใช้ไม่ได้ ใช้ตัวอักษรอังกฤษพิมพ์เล็ก ตัวเลข และขีดกลาง',
  slug_taken: 'มีบทความใช้ที่อยู่นี้แล้ว',
  slug_locked: 'บทความขึ้นเว็บแล้ว เปลี่ยนที่อยู่ไม่ได้',
  no_title: 'ยังไม่ได้ใส่หัวข้อ',
  no_category: 'ยังไม่ได้เลือกหมวด',
  no_section: 'ยังไม่ได้เลือกหมวด',
  no_topic: 'ยังไม่ได้เลือกหัวข้อย่อย',
  no_brand: 'ไม่รู้จักแบรนด์นี้ รีเฟรชหน้าแล้วลองใหม่',
  no_social: 'แบรนด์นี้ยังไม่มีแบบโพสต์โซเชียล',
  site_down: 'เปิดบทความจากเว็บของแบรนด์นี้ไม่ได้ รอสักครู่แล้วลองใหม่',
  shared_login: 'คนนี้ทำงานในแบรนด์ที่คุณไม่ได้เป็นแอดมินด้วย ให้เจ้าตัวกด "ลืมรหัสผ่าน" ที่หน้าเข้าสู่ระบบ',
  too_long: 'บทความยาวเกินที่ระบบรับได้',
  unsafe_html: 'เนื้อหามีโค้ดที่ไม่อนุญาต เช่น script หรือ form',
  changed: 'มีคนบันทึกบทความนี้ไปก่อนแล้ว คัดลอกส่วนที่แก้เก็บไว้ แล้วเปิดบทความใหม่',
  gone: 'ไม่พบรายการนี้แล้ว',
  already_member: 'อีเมลนี้อยู่ในทีมแล้ว',
  incomplete: 'กรอกข้อมูลไม่ครบ',
  bad_link: 'ลิงก์นี้หมดอายุหรือใช้ไปแล้ว ขอลิงก์ใหม่จากแอดมิน',
  weak_password: 'รหัสผ่านต้องยาว 10 ตัวขึ้นไป และเดายาก',
  unverified: 'อีเมลนี้ยังไม่ได้ยืนยัน เปิดลิงก์ในอีเมลเชิญก่อน',
  mail_needed: 'เชิญคนเข้าทีมต้องส่งอีเมลยืนยัน แต่ระบบยังส่งอีเมลไม่ได้ ใส่รหัส Resend ก่อน',
  mail_failed: 'ส่งอีเมลเชิญไม่สำเร็จ เช็กที่อยู่อีเมลแล้วลองใหม่',
  mail_off: 'ระบบยังส่งอีเมลไม่ได้ ให้แอดมินส่งลิงก์ตั้งรหัสใหม่ให้',
  too_many: 'ขอหลายครั้งเกินไป รอ 1 ชั่วโมงแล้วลองใหม่',
  promo_incomplete: 'ใส่ประเภท ชื่อ และลิงก์ (ขึ้นต้นด้วย https:// หรือ /) ให้ครบทุกรายการ',
  not_self: 'แก้สิทธิ์ของตัวเองไม่ได้',
  changed_job: 'มีคนแก้หรือส่งงานนี้ไปแล้ว เปิดใหม่จากงานทั้งหมด',
  locked_job: 'งานนี้ส่งตรวจแล้ว แก้ได้เฉพาะคนตรวจ',
  not_yours: 'ขั้นนี้ต้องให้คนอื่นตรวจ',
  bad_photo: 'มีรูปที่ใช้ไม่ได้ ลบแล้วใส่ใหม่',
  ai_off: 'AI ยังไม่เปิดใช้ ต้องให้แอดมินใส่รหัส API ก่อน',
  ai_limit: 'วันนี้ใช้ AI ครบจำนวนแล้ว พรุ่งนี้ใช้ได้ใหม่ หรือขอแอดมินเพิ่มจำนวน',
  ai_key: 'รหัส API ใช้ไม่ได้ แจ้งแอดมินให้เปลี่ยนรหัส',
  ai_money: 'วงเงิน AI ของเดือนนี้หมดหรือบัตรมีปัญหา แจ้งแอดมิน',
  ai_busy: 'AI มีคนใช้เยอะ รอสักครู่แล้วกดใหม่',
  ai_slow: 'AI ใช้เวลานานเกินไป กดอีกครั้ง',
  ai_refused: 'AI ไม่รับเรื่องนี้ ลองปรับเนื้อหา',
  ai_answer: 'AI ตอบไม่ครบ กดอีกครั้ง ถ้ายังไม่ได้ให้ย่อเรื่องลง',
  ai_bad: 'AI ไม่รับคำขอนี้ ลองเอารูปออกบางรูป ถ้ายังไม่ได้ให้แอดมินเช็กวงเงิน API',
};
export class ApiError extends Error { constructor(public code: string) { super(MESSAGES[code] ?? 'ระบบขัดข้อง ลองใหม่อีกครั้ง'); } }

export async function call<T = any>(action: string, body: Record<string, unknown> = {}): Promise<T> {
  const { data } = await db.auth.getSession();
  const r = await fetch(`${URL_}/functions/v1/cms`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', apikey: NEWSLETTER.publishableKey, ...(data.session ? { authorization: `Bearer ${data.session.access_token}` } : {}) },
    body: JSON.stringify({ action, brand: brand.id, ...body }),
  }).catch(() => { throw new Error('ต่ออินเทอร์เน็ตไม่ได้ งานที่เขียนยังอยู่ในหน้านี้'); });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(j.error ?? 'server');
  return j;
}

/** The connection dropped (as opposed to an answer we did not like). Screens offer to try again and do so by themselves. */
export class Offline extends Error { constructor() { super('ต่ออินเทอร์เน็ตไม่ได้ กำลังลองใหม่ให้'); } }
/** Reading is safe to repeat, so a short drop in the connection is tried again before anyone sees it. */
const again = async <T>(read: () => PromiseLike<T>, dropped: (r: T) => boolean = () => false): Promise<T> => {
  for (let n = 0; ; n++) {
    try { const r = await read(); if (!dropped(r)) return r; } catch { /* no connection */ }
    if (n === 2) throw new Offline();
    await new Promise((r) => setTimeout(r, 800 * (n + 1)));
  }
};
/** supabase-js reports a lost connection as an error with status 0. */
const lost = (r: { error: unknown; status: number }) => !!r.error && r.status === 0;

/** What is on the brand's site now. Another site's files cannot be read from here, so the server fetches those. */
const siteJson = async (file: string) => {
  if (brand.origin) return (await call('site', { file })).json;
  const r = await again(() => fetch(`/admin/${file}.json?t=${Date.now()}`, { cache: 'no-store' }));
  if (!r.ok) throw new Error('โหลดบทความจากเว็บไม่ได้ ลองใหม่อีกครั้ง');
  return r.json();
};
/** A page of the site, as text. */
export const page = async (path: string): Promise<string> => {
  const r = await again(() => fetch(path, { cache: 'no-cache' }));
  if (!r.ok) throw new Error('เปิดตัวอย่างไม่ได้ ลองใหม่อีกครั้ง');
  return r.text();
};
export const sitePosts = (): Promise<SitePost[]> => siteJson('posts');
export const siteContent = (key: string): Promise<{ slug: string; hash: string; data: Record<string, any>; body: string }> => siteJson(`content/${key}`);

export const sitePromo = (): Promise<{ hash: string; data: { items: Record<string, any>[] } }> => siteJson('promo');
export interface Version { id: number; slug: string; hash: string; who: string | null; at: string | null }
export async function versions(slug: string): Promise<Version[]> {
  const { data, error } = await db.from('cms_versions').select('id,slug,hash,who,at').eq('brand', brand.id).eq('slug', slug).order('id', { ascending: false }).limit(50);
  if (error) throw new Error('โหลดประวัติไม่ได้');
  return data as Version[];
}
export async function version(id: number): Promise<{ data: Record<string, any>; body: string }> {
  const { data, error } = await db.from('cms_versions').select('data,body').eq('id', id).single();
  if (error) throw new Error('เปิดฉบับนี้ไม่ได้');
  return data;
}

export async function rows(): Promise<Row[]> {
  const { data, error } = await again(() => db.from('cms_posts').select('id,slug,data,status,version,base_hash,live_hash,prev_hash,publish_at,error,updated_by_name,updated_at,live_at').eq('brand', brand.id).order('updated_at', { ascending: false }).limit(1000), lost);
  if (error) throw new Error('โหลดรายการไม่ได้ ลองใหม่อีกครั้ง');
  return data as Row[];
}
export async function row(id: string): Promise<Row> {
  const { data, error } = await again(() => db.from('cms_posts').select('*').eq('id', id).single(), lost);
  if (error) throw new ApiError('gone');
  return data as Row;
}
/** The person logged in, with their role on each brand they may work on. */
export interface Me { user_id: string; name: string; email: string; roles: Partial<Record<Brand['id'], Role>> }
export async function myself(id: string): Promise<{ data: Me | null; error: unknown }> {
  const { data: m, error } = await again(() => db.from('cms_members').select('user_id,name,email,cms_access(brand,role)').eq('user_id', id).eq('cms_access.active', true).maybeSingle(), lost);
  return { data: m?.cms_access.length ? { user_id: m.user_id, name: m.name, email: m.email, roles: Object.fromEntries(m.cms_access.map((a: any) => [a.brand, a.role])) } : null, error };
}
export async function members(): Promise<Member[]> {
  const { data, error } = await again(() => db.from('cms_access').select('user_id,role,active,cms_members(name,email)').eq('brand', brand.id).order('created_at'), lost);
  if (error) throw new Error('โหลดรายชื่อทีมไม่ได้');
  return data.map((a: any) => ({ user_id: a.user_id, role: a.role, active: a.active, name: a.cms_members.name, email: a.cms_members.email }));
}

/** Work that is not finished, for every brand this person may see. */
export interface Open { brand: string; kind: 'post' | 'social'; id: string; slug?: string; title: string; status: string; at: string | null; by: string; updated: string }
export async function openWork(): Promise<Open[]> {
  const [p, s] = await Promise.all([
    again(() => db.from('cms_posts').select('id,brand,slug,title:data->>title,status,publish_at,updated_by_name,updated_at').neq('status', 'live').order('updated_at', { ascending: false }).limit(500), lost),
    again(() => db.from('social_jobs').select('id,brand,brief:data->>brief,head:data->heads->>0,status,post_at,created_by_name,updated_at').neq('status', 'done').order('updated_at', { ascending: false }).limit(500), lost),
  ]);
  if (p.error || s.error) throw new Error('โหลดงานไม่ได้ ลองใหม่อีกครั้ง');
  return [
    ...p.data.map((r: any): Open => ({ brand: r.brand, kind: 'post', id: r.id, slug: r.slug, title: r.slug === '@promo' ? 'โปสเตอร์หน้าแรก' : r.title ?? r.slug, status: r.status, at: r.publish_at, by: r.updated_by_name ?? '', updated: r.updated_at })),
    ...s.data.map((r: any): Open => ({ brand: r.brand, kind: 'social', id: r.id, title: (r.head || r.brief || '').slice(0, 120), status: r.status, at: r.post_at, by: r.created_by_name, updated: r.updated_at })),
  ].sort((a, b) => b.updated.localeCompare(a.updated));
}

/** Shrinks a picture to at most 1600px wide, then uploads it. Returns its temporary address and size. */
export async function upload(file: File): Promise<{ src: string; width: number; height: number }> {
  if (!/^image\/(jpeg|png|webp|avif|heic|heif)$/.test(file.type)) throw new Error('ใช้ได้เฉพาะไฟล์รูป JPG, PNG หรือ WebP');
  const bmp = await createImageBitmap(file).catch(() => { throw new Error('เปิดไฟล์รูปนี้ไม่ได้ ลองบันทึกเป็น JPG ก่อน'); });
  const k = Math.min(1, 1600 / bmp.width);
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext('2d')!;
  const shrink = (type: string, q: number) => new Promise<Blob | null>((r) => c.toBlob(r, type, q));
  g.drawImage(bmp, 0, 0, c.width, c.height);
  let blob = await shrink('image/webp', 0.82);
  if (blob?.type !== 'image/webp') { // Safari cannot write WebP
    g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    blob = await shrink('image/jpeg', 0.85);
  }
  if (!blob || blob.size > 4_000_000) throw new Error('รูปใหญ่เกินไป ลองย่อก่อนอัปโหลด');
  const name = file.name.replace(/\.\w+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
  const id = crypto.randomUUID().replace(/-/g, '').slice(0, 10);
  const path = `${bangkokNow().slice(0, 7)}/${name ? `${name}-` : ''}${id}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`;
  const { error } = await db.storage.from(brand.media).upload(path, blob, { contentType: blob.type, cacheControl: '31536000' });
  if (error) throw new Error('อัปโหลดรูปไม่สำเร็จ ลองใหม่อีกครั้ง');
  return { src: `${URL_}/storage/v1/object/public/${brand.media}/${path}`, width: c.width, height: c.height };
}

/** The site writes every date as Bangkok time without a zone: 2026-12-24T09:30:00 */
export const bangkokNow = () => new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Bangkok' }).replace(' ', 'T');
