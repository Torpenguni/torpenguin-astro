// Everything the social screen asks of the server. A preview build swaps this file for an in-memory one.
import { call, db, myself, ApiError } from '../api';

const row = r => ({ ...r.data, id: r.id, version: r.version, status: r.status, note: r.note, by: r.created_by, who: r.created_by_name, ok: r.approved_by_name, at: +new Date(r.updated_at) });

/** The person logged in, or null. The login screen itself is at /admin. */
export async function me() {
  const { data } = await db.auth.getSession(); if (!data.session) return null;
  const { data: m, error } = await myself(data.session.user.id); if (error) throw new Error('ต่อระบบไม่ได้ ลองใหม่อีกครั้ง');
  return m?.active ? { id: m.user_id, name: m.name, role: m.role } : null;
}
export const login = () => location.replace('/admin#/social');
export async function logout() { await db.auth.signOut({ scope: 'local' }); location.replace('/admin'); }

export async function jobs() {
  const { data, error } = await db.from('social_jobs').select('id,data,status,version,note,created_by,created_by_name,approved_by_name,updated_at').order('updated_at', { ascending: false }).limit(400);
  if (error) throw new Error('โหลดงานไม่ได้ ลองใหม่อีกครั้ง'); return data.map(row);
}
export const save = async (id, version, job) => row((await call('social_save', { id, version, job })).job);
export const move = async (id, version, step, note) => row((await call('social_move', { id, version, move: step, note })).job);
export const remove = id => call('social_delete', { id });

export async function rules() {
  const { data, error } = await db.from('social_settings').select('key,data').in('key', ['ai', 'ai_default']); if (error) throw new Error('โหลดคำสั่งไม่ได้');
  const get = k => data.find(r => r.key === k)?.data; return { now: get('ai') ?? get('ai_default') ?? {}, first: get('ai_default') ?? null };
}
export const saveRules = async rules => (await call('social_rules', { rules })).rules;
export const usage = () => call('social_usage');

/** Aborting only stops waiting: the request itself runs to its end. */
const until = (signal, p) => signal ? Promise.race([p, new Promise((_, no) => signal.addEventListener('abort', () => no({ code: 'cancelled' }), { once: true }))]) : p;
export const draft = (job, ask, images, signal) => until(signal, call('social_draft', { job, ask, images }));
export const facts = async job => (await call('social_facts', { job })).fixes;

const box = db.storage.from('social-media');
/** Two sizes: the photo itself, and a small one for the board. */
export async function upload(big, small, png) {
  const month = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Bangkok' }).slice(0, 7), id = `${month}/${crypto.randomUUID()}.${png ? 'png' : 'jpg'}`, o = { cacheControl: '31536000' };
  const r = await Promise.all([box.upload(id, big, { ...o, contentType: big.type }), box.upload(thumb(id), small, { ...o, contentType: 'image/jpeg' })]);
  if (r.some(x => x.error)) throw new Error('upload'); return id;
}
const thumb = id => id.replace(/\.(jpg|png)$/, '-s.jpg');
export async function photo(id, small) { const { data, error } = await box.download(small ? thumb(id) : id); if (error) throw error; return URL.createObjectURL(data); }

// ---------- Buffer: accounts and queue
const send = r => ({ id: r.id, job: r.job_id, slot: r.slot, status: r.status, due: r.due_at, error: r.error, link: r.link, by: r.by_name });
/** Newest first. Empty while the tables are not there yet, so the rest of the screen keeps working. */
export async function sends() {
  const { data, error } = await db.from('social_sends').select('id,job_id,slot,status,due_at,error,link,by_name').order('created_at', { ascending: false }).limit(1000);
  if (error) console.warn('social_sends', error.message); return (data ?? []).map(send);
}
export const channels = look => call('social_channels', { look });
export const link = (slot, buffer_id) => call('social_link', { slot, buffer_id });
/** Hands over the finished pictures, then asks for the post to be queued. The server removes the pictures again. */
export async function enqueue(id, version, slot, at, files) {
  const dir = `out/${id}/${crypto.randomUUID()}`, images = files.map((_, i) => `${dir}/${i + 1}.jpg`);
  const r = await Promise.all(files.map((f, i) => box.upload(images[i], f, { contentType: 'image/jpeg' })));
  if (r.some(x => x.error)) throw new Error('เก็บรูปขึ้นระบบไม่ได้ ลองใหม่อีกครั้ง');
  const a = await call('social_send', { id, version, slot, at, images }); return { job: row(a.job), send: send(a.send) };
}
export const unsend = async id => send((await call('social_unsend', { id })).send);
export const checkSend = async id => send((await call('social_check', { id })).send);
export { ApiError };
