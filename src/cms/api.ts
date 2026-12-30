import { createClient } from '@supabase/supabase-js';
import { NEWSLETTER } from '../data/brand';

const URL_ = new URL(NEWSLETTER.endpoint).origin;
export const db = createClient(URL_, NEWSLETTER.publishableKey, { auth: { storageKey: 'tp-admin', detectSessionInUrl: false } });
export const MEDIA = `${URL_}/storage/v1/object/public/cms-media/`;

export interface SitePost { slug: string; key: string; hash: string; url: string; title: string; category: string; date?: string; image?: string; draft: boolean }
export interface Row {
  id: string; slug: string; data: Record<string, any>; body: string; status: 'draft' | 'queued' | 'live' | 'failed'; version: number;
  base_hash: string | null; live_hash: string | null; prev_hash: string | null; publish_at: string | null; error: string | null;
  updated_by_name: string | null; updated_at: string; live_at: string | null;
}
export interface Member { user_id: string; email: string; name: string; role: 'admin' | 'lead' | 'editor'; active: boolean; sites?: string[] | null }

const MESSAGES: Record<string, string> = {
  login: 'หมดเวลาใช้งาน เข้าสู่ระบบอีกครั้ง',
  not_member: 'บัญชีนี้ยังไม่มีสิทธิ์เข้าหลังบ้าน',
  admin_only: 'เรื่องนี้ต้องให้แอดมินทำ',
  bad_slug: 'ที่อยู่หน้าเว็บใช้ไม่ได้ ใช้ตัวอักษรอังกฤษพิมพ์เล็ก ตัวเลข และขีดกลาง',
  slug_taken: 'มีบทความใช้ที่อยู่นี้แล้ว',
  slug_locked: 'บทความขึ้นเว็บแล้ว เปลี่ยนที่อยู่ไม่ได้',
  no_title: 'ยังไม่ได้ใส่หัวข้อ',
  no_category: 'ยังไม่ได้เลือกหมวด',
  too_long: 'บทความยาวเกินที่ระบบรับได้',
  unsafe_html: 'เนื้อหามีโค้ดที่ไม่อนุญาต เช่น script หรือ form',
  changed: 'มีคนบันทึกบทความนี้ไปก่อนแล้ว คัดลอกส่วนที่แก้เก็บไว้ แล้วเปิดบทความใหม่',
  gone: 'ไม่พบรายการนี้แล้ว',
  not_site: 'บัญชีนี้ยังไม่ได้ดูแลแบรนด์นี้ ขอสิทธิ์จากแอดมิน',
  no_topic: 'ยังไม่ได้เลือกหัวเรื่อง (Topic)',
  no_dek: 'ยังไม่ได้ใส่คำโปรย',
  no_answer: 'ยังไม่ได้ใส่คำตอบสั้น',
  no_cover: 'ยังไม่ได้เลือกภาพปก หรือยังไม่ได้อธิบายภาพ',
  no_credit: 'ภาพต้องมีเครดิต',
  no_source: 'ใส่ที่มาอย่างน้อย 1 แหล่ง',
  no_body: 'เนื้อหายังสั้นเกินกว่าจะส่งตรวจ',
  changed_there: 'บทความนี้ถูกแก้ในหลังบ้านเดิมของ SpoonAsia หลังส่งไป แก้ต่อที่นั่นเพื่อไม่ให้ทับกัน',
  site_off: 'ยังไม่ได้ใส่รหัส GitHub ของเว็บ Cafcon อนุมัติแล้วเก็บไว้ก่อน แอดมินใส่รหัสแล้วกดส่งอีกครั้ง',
  site_key: 'รหัส GitHub ของเว็บ Cafcon ใช้ไม่ได้ แจ้งแอดมินให้เปลี่ยน',
  site_down: 'ส่งไปที่เว็บไม่สำเร็จ บทความยังอนุมัติอยู่ กดส่งอีกครั้ง',
  already_member: 'อีเมลนี้อยู่ในทีมแล้ว',
  incomplete: 'กรอกข้อมูลไม่ครบ',
  bad_link: 'ลิงก์นี้หมดอายุหรือใช้ไปแล้ว ขอลิงก์ใหม่จากแอดมิน',
  weak_password: 'รหัสผ่านต้องยาว 12 ตัวขึ้นไป มีตัวพิมพ์เล็ก ตัวพิมพ์ใหญ่ ตัวเลข และสัญลักษณ์',
  unverified: 'อีเมลนี้ยังไม่ได้ยืนยัน เปิดลิงก์ในอีเมลเชิญก่อน',
  mail_needed: 'เชิญคนเข้าทีมต้องส่งอีเมลยืนยัน แต่ระบบยังส่งอีเมลไม่ได้ ใส่รหัส Resend ก่อน',
  mail_failed: 'ส่งอีเมลเชิญไม่สำเร็จ เช็กที่อยู่อีเมลแล้วลองใหม่',
  mail_off: 'ระบบยังส่งอีเมลไม่ได้ ให้แอดมินส่งลิงก์ตั้งรหัสใหม่ให้',
  too_many: 'ขอหลายครั้งเกินไป รอ 1 ชั่วโมงแล้วลองใหม่',
  promo_incomplete: 'ใส่ประเภท ชื่อ และลิงก์ (ขึ้นต้นด้วย https:// หรือ /) ให้ครบทุกรายการ',
  not_self: 'แก้สิทธิ์ของตัวเองไม่ได้',
  changed_job: 'มีคนแก้หรือส่งงานนี้ไปแล้ว เปิดใหม่จากงานทั้งหมด',
  locked_job: 'งานนี้ส่งตรวจแล้ว แก้ได้เฉพาะคนตรวจ',
  not_owner: 'งานนี้แก้หรือส่งตรวจได้เฉพาะคนทำ หัวหน้าทีม และแอดมิน',
  not_yours: 'ขั้นนี้ต้องให้คนอื่นตรวจ',
  news_taken: 'มีคนหยิบข่าวนี้ไปแล้ว เลือกข่าวอื่น',
  web_check: 'เปิดลิงก์ที่ค้นเพิ่ม เทียบตัวเลข แล้วติ๊กยืนยันก่อนส่ง',
  search_off: 'บัญชี AI ของบริษัทยังปิดการค้นเว็บอยู่ ให้แอดมินเปิดใน Claude Console',
  news_check: 'เปิดข่าวต้นทาง เทียบตัวเลข แล้วติ๊กยืนยันก่อนส่ง',
  bad_photo: 'มีรูปที่ใช้ไม่ได้ ลบแล้วใส่ใหม่',
  cover_off: 'ยังไม่ได้เปิดทำภาพด้วย AI ต้องให้แอดมินใส่รหัส OpenAI ก่อน',
  cover_key: 'รหัส OpenAI ใช้ไม่ได้ แจ้งแอดมินให้เช็กรหัสและการยืนยันองค์กร',
  cover_money: 'วงเงิน OpenAI หมดหรือบัตรมีปัญหา แจ้งแอดมิน',
  cover_blocked: 'AI ไม่รับทำภาพนี้ ลองขอแบบใหม่หรือเปลี่ยนคำสั่งแก้',
  cover_busy: 'AI ทำภาพมีคนใช้เยอะ รอสักครู่แล้วกดใหม่',
  cover_slow: 'ทำภาพนานเกินไป กดอีกครั้ง',
  cover_bad: 'ทำภาพไม่สำเร็จ ลองอีกครั้ง',
  stock_off: 'ยังไม่ได้เปิดใช้คลังรูปฟรี ต้องให้แอดมินใส่รหัส Pixabay ก่อน',
  stock_key: 'รหัสคลังรูปฟรีใช้ไม่ได้ แจ้งแอดมินให้เปลี่ยนรหัส',
  stock_busy: 'ค้นรูปถี่เกินไป รอสักครู่แล้วลองใหม่',
  stock_gone: 'รูปนี้ถูกลบจากคลังแล้ว เลือกรูปอื่น',
  stock_broken: 'รูปนี้โหลดจากคลังไม่ได้ เลือกรูปอื่น',
  stock_down: 'ต่อคลังรูปฟรีไม่ได้ ลองใหม่อีกครั้ง',
  line_off: 'ยังไม่ได้เปิดแจ้งเตือนทาง LINE ต้องให้แอดมินใส่รหัส LINE ก่อน',
  line_key: 'ต่อ LINE ไม่ได้ ลองใหม่อีกครั้ง ถ้ายังไม่ได้ให้แอดมินเช็กรหัส LINE',
  ai_off: 'AI ยังไม่เปิดใช้ ต้องให้แอดมินใส่รหัส API ก่อน',
  ai_limit: 'วันนี้ใช้ AI ครบจำนวนแล้ว พรุ่งนี้ใช้ได้ใหม่ หรือขอแอดมินเพิ่มจำนวน',
  ai_key: 'รหัส API ใช้ไม่ได้ แจ้งแอดมินให้เปลี่ยนรหัส',
  ai_money: 'วงเงิน AI ของเดือนนี้หมดหรือบัตรมีปัญหา แจ้งแอดมิน',
  ai_busy: 'AI มีคนใช้เยอะ รอสักครู่แล้วกดใหม่',
  ai_slow: 'AI ใช้เวลานานเกินไป กดอีกครั้ง',
  ai_refused: 'AI ไม่รับเรื่องนี้ ลองปรับเนื้อหา',
  ai_answer: 'AI ตอบไม่ครบ กดอีกครั้ง ถ้ายังไม่ได้ให้ย่อเรื่องลง',
  ai_long: 'ข้อความยาวเกินที่ AI อ่านได้ในครั้งเดียว แบ่งหรือตัดส่วนที่ไม่ใช้ออก',
  ai_short: 'ข้อมูลสั้นเกินไป ใส่เรื่อง ตัวเลข ชื่อ และที่มาเพิ่ม',
  ai_bad: 'AI ไม่รับคำขอนี้ ลองเอารูปออกบางรูป ถ้ายังไม่ได้ให้แอดมินเช็กวงเงิน API',
};
export class ApiError extends Error { constructor(public code: string) { super(MESSAGES[code] ?? 'ระบบขัดข้อง ลองใหม่อีกครั้ง'); } }

export async function call<T = any>(action: string, body: Record<string, unknown> = {}): Promise<T> {
  const { data } = await db.auth.getSession();
  const r = await fetch(`${URL_}/functions/v1/cms`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', apikey: NEWSLETTER.publishableKey, ...(data.session ? { authorization: `Bearer ${data.session.access_token}` } : {}) },
    body: JSON.stringify({ action, ...body }),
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

const siteJson = async (path: string) => {
  const r = await again(() => fetch(`${path}?t=${Date.now()}`, { cache: 'no-store' }));
  if (!r.ok) throw new Error('โหลดบทความจากเว็บไม่ได้ ลองใหม่อีกครั้ง');
  return r.json();
};
/** A page of the site, as text. */
export const page = async (path: string): Promise<string> => {
  const r = await again(() => fetch(path, { cache: 'no-cache' }));
  if (!r.ok) throw new Error('เปิดตัวอย่างไม่ได้ ลองใหม่อีกครั้ง');
  return r.text();
};
export const sitePosts = (): Promise<SitePost[]> => siteJson('/admin/posts.json');
export const siteContent = (key: string): Promise<{ slug: string; hash: string; data: Record<string, any>; body: string }> => siteJson(`/admin/content/${key}.json`);

export const sitePromo = (): Promise<{ hash: string; data: { items: Record<string, any>[] } }> => siteJson('/admin/promo.json');
export interface Version { id: number; slug: string; hash: string; who: string | null; at: string | null }
export async function versions(slug: string): Promise<Version[]> {
  const { data, error } = await db.from('cms_versions').select('id,slug,hash,who,at').eq('slug', slug).order('id', { ascending: false }).limit(50);
  if (error) throw new Error('โหลดประวัติไม่ได้');
  return data as Version[];
}
export async function version(id: number): Promise<{ data: Record<string, any>; body: string }> {
  const { data, error } = await db.from('cms_versions').select('data,body').eq('id', id).single();
  if (error) throw new Error('เปิดฉบับนี้ไม่ได้');
  return data;
}

export async function rows(): Promise<Row[]> {
  const { data, error } = await again(() => db.from('cms_posts').select('id,slug,data,status,version,base_hash,live_hash,prev_hash,publish_at,error,updated_by_name,updated_at,live_at').order('updated_at', { ascending: false }).limit(1000), lost);
  if (error) throw new Error('โหลดรายการไม่ได้ ลองใหม่อีกครั้ง');
  return data as Row[];
}
export async function row(id: string): Promise<Row> {
  const { data, error } = await again(() => db.from('cms_posts').select('*').eq('id', id).single(), lost);
  if (error) throw new ApiError('gone');
  return data as Row;
}
export const myself = (id: string) => again(() => db.from('cms_members').select('*').eq('user_id', id).maybeSingle(), lost);
export async function members(): Promise<Member[]> {
  const { data, error } = await again(() => db.from('cms_members').select('*').order('created_at'), lost);
  if (error) throw new Error('โหลดรายชื่อทีมไม่ได้');
  return data as Member[];
}

/** Shrinks a picture to at most 1600px wide, then uploads it. Returns its temporary address and size. */
/** SpoonAsia's site collects its pictures from a bucket of its own. */
export async function upload(file: File, bucket: 'cms-media' | 'spoon-cms-media' = 'cms-media'): Promise<{ src: string; width: number; height: number }> {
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
  const { error } = await db.storage.from(bucket).upload(path, blob, { contentType: blob.type, cacheControl: '31536000' });
  if (error) throw new Error('อัปโหลดรูปไม่สำเร็จ ลองใหม่อีกครั้ง');
  return { src: MEDIA.replace('/cms-media/', `/${bucket}/`) + path, width: c.width, height: c.height };
}

/** The site writes every date as Bangkok time without a zone: 2026-12-24T09:30:00 */
export const bangkokNow = () => new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Bangkok' }).replace(' ', 'T');

/** Articles of the brands other than Torpenguin. */
export interface SiteRow { id: string; site: string; slug: string; data: Record<string, any>; body: string; status: 'draft' | 'back' | 'lead' | 'ready' | 'sent'; version: number; note: string; link: string | null; sent_id: string | null; approved_by_name: string | null; created_by: string | null; created_by_name: string; updated_by_name: string; updated_at: string }
export async function siteRows(site: string): Promise<SiteRow[]> {
  const { data, error } = await again(() => db.from('site_posts').select('*').eq('site', site).order('updated_at', { ascending: false }).limit(500), lost);
  if (error) throw new Error('โหลดรายการไม่ได้ ลองใหม่อีกครั้ง');
  return data as SiteRow[];
}
