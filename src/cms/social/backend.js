// Everything the social screen asks of the server. A preview build swaps this file for an in-memory one.
import { call, db, myself, ApiError } from '../api';

const row = r => ({ ...r.data, id: r.id, site: r.site ?? 'torpenguin', version: r.version, status: r.status, note: r.note, by: r.created_by, who: r.created_by_name, ok: r.approved_by_name, at: +new Date(r.updated_at) });

/** The person logged in, or null. The login screen itself is at /admin. */
export async function me() {
  const { data } = await db.auth.getSession(); if (!data.session) return null;
  const { data: m, error } = await myself(data.session.user.id); if (error) throw new Error('ต่อระบบไม่ได้ ลองใหม่อีกครั้ง');
  return m?.active ? { id: m.user_id, name: m.name, role: m.role, sites: m.sites ?? ['torpenguin'] } : null;
}
export const login = () => location.replace('/admin#/social');
export async function logout() { await db.auth.signOut({ scope: 'local' }); location.replace('/admin'); }

export async function jobs() {
  const { data, error } = await db.from('social_jobs').select('id,site,data,status,version,note,created_by,created_by_name,approved_by_name,updated_at').order('updated_at', { ascending: false }).limit(400);
  if (error) throw new Error('โหลดงานไม่ได้ ลองใหม่อีกครั้ง'); return data.map(row);
}
export const save = async (id, version, job) => row((await call('social_save', { id, version, job })).job);
export const move = async (id, version, step, note) => row((await call('social_move', { id, version, move: step, note })).job);
/** Alerts on LINE: { on, linked }. */
export const line = () => call('line_status');
export const lineCode = () => call('line_code');
export const lineOff = () => call('line_unlink');
export const remove = id => call('social_delete', { id });

/** Each brand has its own writing instructions. Torpenguin's keys have no brand in them: they were here first. */
export async function rules(site) {
  const at = k => site === 'torpenguin' ? k : `${k}:${site}`, { data, error } = await db.from('social_settings').select('key,data').in('key', [at('ai'), at('ai_default')]); if (error) throw new Error('โหลดคำสั่งไม่ได้');
  const get = k => data.find(r => r.key === at(k))?.data; return { now: get('ai') ?? get('ai_default') ?? {}, first: get('ai_default') ?? null };
}
export const saveRules = async (rules, site) => (await call('social_rules', { rules, site })).rules;
export const usage = () => call('social_usage');

/** Aborting only stops waiting: the request itself runs to its end. */
const until = (signal, p) => signal ? Promise.race([p, new Promise((_, no) => signal.addEventListener('abort', () => no({ code: 'cancelled' }), { once: true }))]) : p;
export const draft = (job, ask, images, signal) => until(signal, call('social_draft', { job, ask, images }));
export const facts = async job => (await call('social_facts', { job })).fixes;

/** One turn of the conversation. */
export const chat = async (job, images) => (await call('social_chat', { job: { ...job, photos: [] }, images })).turn;
/** Looks for more on the web: { say, finds }. */
export const search = (job, ask) => call('social_search', { job: { ...job, photos: [] }, ask });
/** Angles on the story. `not` holds the ones already seen. */
export const ideas = async (job, ask, not) => (await call('social_ideas', { job, ask, not })).ideas;
/** Stories on the shelf that are still fresh enough to use, without the long texts. Unknown dates are included and marked. */
export async function news() {
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' });
  const { data, error } = await db.from('social_news').select('id,kind,head,country,news_date,until,source,score,verdict,checks,used_by,used_name').eq('open', true).neq('verdict', 'ไม่แนะนำ').or(`until.gte.${today},until.is.null`).order('id', { ascending: false }).limit(1000);
  if (error) throw new Error('โหลดคลังข่าวไม่ได้ ลองใหม่อีกครั้ง'); return data;
}
export async function newsOne(id) { const { data, error } = await db.from('social_news').select('*').eq('id', id).maybeSingle(); if (error || !data) throw new Error('เปิดข่าวนี้ไม่ได้ ลองใหม่อีกครั้ง'); return data; }
/** Takes a story, so nobody else writes it too. */
export const takeNews = async id => (await call('social_news_use', { id })).news;
export const dropNews = id => call('social_news_release', { id });

/** Three photo-composite covers as ideas, each with its image prompt. `own` = how many of our photos will be used. */
export const covers = async (job, not, own) => (await call('social_covers', { job: { ...job, photos: [] }, not, own })).covers;
/** Makes one cover from a prompt, or changes one: { p, ask, from, fine }. fine = the detailed version. */
export const makeCover = async b => (await call('social_cover', b)).photo;
/** What to look for, read from the story. */
export const plan = async job => (await call('social_find', { job })).plan;
export const stock = (q, page) => call('social_photos', { q, page });
export const takeStock = async (pid, site) => (await call('social_take', { pid, site })).photo;

const box = db.storage.from('social-media');
/** Each brand's photos sit in its own folder, so people of one brand cannot open another's. Two sizes: the photo itself, and a small one for the board. */
export async function upload(big, small, png, made, site) {
  const month = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Bangkok' }).slice(0, 7), id = `${site && site !== 'torpenguin' ? site + '/' : ''}${month}/${made ? 'ai-' : ''}${crypto.randomUUID()}.${png ? 'png' : 'jpg'}`, o = { cacheControl: '31536000' };
  const r = await Promise.all([box.upload(id, big, { ...o, contentType: big.type }), box.upload(thumb(id), small, { ...o, contentType: 'image/jpeg' })]);
  if (r.some(x => x.error)) throw new Error('upload'); return id;
}
/** A brand logo that is already on the site. */
export const mark = k => `/partner/logos/${k}.webp`;
const thumb = id => id.replace(/\.(jpg|png)$/, '-s.jpg');
export async function photo(id, small) { const { data, error } = await box.download(small ? thumb(id) : id); if (error) throw error; return URL.createObjectURL(data); }
export { ApiError };
