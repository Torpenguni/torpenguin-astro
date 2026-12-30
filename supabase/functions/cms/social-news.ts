// The news shelf: takes in the Content Board sheet, and keeps two people from writing the same story.
import { db, member, Stop, str, ok, hash, type Action, type Member, type Row } from './core.ts';

export const CHECKED = 'ตรวจต้นทางแล้ว';
const ID = /^\d{8}-\d{2,3}$/, DAY = /^\d{4}-\d{2}-\d{2}$/;
const day = (v: unknown) => (DAY.test(String(v)) && !Number.isNaN(Date.parse(String(v))) ? String(v) : null);

/** One line of the sheet, or null when it cannot be used. */
export function line(r: Row): Row | null {
  const url = str(r?.url, 1000);
  if (!ID.test(r?.id) || !str(r.head, 400) || !/^https?:\/\//.test(url)) return null;
  return {
    id: r.id, kind: str(r.kind, 20), head: str(r.head, 400), country: str(r.country, 120), news_date: day(r.date), until: day(r.until), source: str(r.source, 200), url,
    sum: str(r.sum, 4000), hook: str(r.hook, 1500), angles: str(r.angles, 3000), score: Math.min(5, Math.max(0, Math.round(Number(r.score)) || 0)), note: str(r.note, 3000),
    verdict: str(r.verdict, 60), checks: str(r.checks, 1500), open: r.open !== false, updated_at: new Date().toISOString(),
  };
}

/** Puts a story back on the shelf. Admins may do it for anyone. */
export async function release(m: Member, id: unknown) {
  if (!ID.test(String(id))) return;
  let q = db.from('social_news').update({ used_by: null, used_name: null, used_at: null }).eq('id', id);
  if (m.role !== 'admin') q = q.eq('used_by', m.user_id);
  ok(await q);
}
/** A story whose figures nobody has compared with the source needs the writer's word that they did. */
export async function needsCheck(id: unknown) {
  if (!ID.test(String(id))) return false;
  const r = ok(await db.from('social_news').select('verdict').eq('id', id).maybeSingle()) as Row | null;
  return r?.verdict !== CHECKED;
}

export const news: Record<string, Action> = {
  /** From the sheet, up to 300 lines at a time. Answers with every story taken, so the sheet can mark them. */
  async news_push(req, b) {
    const key = Deno.env.get('NEWS_SYNC_KEY'), got = req.headers.get('x-news-key') ?? '';
    if (!key || key.length < 24 || (await hash(got)) !== (await hash(key))) throw new Stop('forbidden', 403);
    const rows = (Array.isArray(b.rows) ? b.rows.slice(0, 300) : []).map(line).filter(Boolean) as Row[];
    const once = [...new Map(rows.map((r) => [r.id, r])).values()];
    if (once.length) ok(await db.from('social_news').upsert(once));
    const used = ok(await db.from('social_news').select('id').not('used_name', 'is', null).order('used_at', { ascending: false }).limit(1000)) as Row[];
    return { saved: once.length, skipped: (b.rows?.length ?? 0) - once.length, used: used.map((r) => r.id) };
  },
  async social_news_use(req, b) {
    const m = await member(req, 'torpenguin');
    if (!ID.test(String(b.id))) throw new Stop('gone', 404);
    const mark = { used_by: m.user_id, used_name: m.name, used_at: new Date().toISOString() };
    const won = ok(await db.from('social_news').update(mark).eq('id', b.id).eq('open', true).is('used_name', null).select().maybeSingle()) as Row | null;
    if (won) return { news: won };
    const r = ok(await db.from('social_news').select('*').eq('id', b.id).maybeSingle()) as Row | null;
    if (r?.open && r.used_by === m.user_id) return { news: r };
    throw new Stop(r ? 'news_taken' : 'gone', 409);
  },
  async social_news_release(req, b) { await release(await member(req, 'torpenguin'), b.id); return {}; },
};
