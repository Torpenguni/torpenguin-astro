// Social posts (/admin/social): save, move along the approval steps, and the AI that drafts and fact-checks.
// draft -> lead (waiting for a team lead) -> ready -> done, or back to the writer with a note. Admins watch, and may do any step.
import { db, member, adminOnly, Stop, str, ok, log, type Action, type Member, type Row } from './core.ts';
import { build, verify, shots, angles, talk, dig, covers, coverPrompt, coverEdit, coverFine, SPEC, type Job } from './social-prompt.ts';
import type { Art } from './article-prompt.ts';
import { search, keep, ready, STOCK, SOURCE } from './social-photos.ts';
import { make, coverReady, COVER_MODEL, COVER_PRICE } from './social-cover.ts';
import { release, needsCheck } from './social-news.ts';
import { announce, forget } from './line.ts';

const CATS = ['news', 'interview', 'knowledge', 'case study', 'event', 'good tables'];
const IG = ['bar', 'white', 'split', 'text', 'visual', 'clip', 'quote', 'list'], FB = ['fbcover', 'fbbrand', 'fbphotos'];
const MODEL = Deno.env.get('SOCIAL_MODEL') ?? 'claude-sonnet-5-6';
const PRICE: Record<string, [number, number]> = { 'claude-sonnet-5-6': [2, 10], 'claude-opus-5-6': [4, 20], [COVER_MODEL]: COVER_PRICE }; // USD per million tokens, Dec 2026
const FORM = (v: unknown) => (['news', 'story', 'view'].includes(v as string) ? (v as string) : ''); // how a story is told: src/cms/social/forms.js
const DAILY = 30, TONES = ['warm', 'cool', 'bw'];

const obj = (v: any): Row => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const list = (v: any, n: number): any[] => (Array.isArray(v) ? v.slice(0, n) : []);
const SEARCHES = 4, SEARCH_USD = 0.01; // at most this many searches for one press; price per search, Dec 2026
const plainUrl = (u: unknown) => String(u ?? '').replace(/#.*$/, '').replace(/\/$/, '');
/** Things found on the web. `on` = staff chose it. */
const finds = (v: any): Row[] => list(v, 8).map((x) => ({ t: str(x?.t, 600), source: str(x?.source, 120), url: /^https?:\/\//.test(x?.url) ? str(x.url, 1000) : '', date: /^\d{4}-\d{2}-\d{2}$/.test(x?.date) ? x.date : '', kind: x?.kind === 'view' ? 'view' : 'fact', on: x?.on === true })).filter((x) => x.t && x.url);
/** Links whose content went into the story: the writer must have opened them before the post is sent. */
const fromWeb = (d: Row) => list(d.chat, 60).some((m) => m.done && m.finds?.some((x: Row) => x.on));

const OWN = /^\d{4}-\d{2}\/[\w-]+\.(jpg|png)$/, MADE = /^\d{4}-\d{2}\/ai-[\w-]+\.jpg$/; // a file in our storage; one made by AI
/** Keeps only the fields a post has, within sane sizes. */
export function clean(b: any): Job {
  const d = obj(b), ch = obj(d.ch), ig = obj(d.ig);
  const photos = list(d.photos, 10).map((p) => ({
    id: str(obj(p).id, 120), w: Number(p?.w) || undefined, h: Number(p?.h) || undefined,
    k: str(p?.k, 200) || undefined, by: str(p?.by, 80) || undefined, url: SOURCE.test(p?.url) ? str(p.url, 300) : undefined, // where it came from
    auto: p?.auto === true || undefined, flip: p?.flip === true || undefined, tone: TONES.includes(p?.tone) ? p.tone : undefined, // how it is edited
  }));
  if (photos.some((p) => !/^(s:[\w.-]+|\d{4}-\d{2}\/[\w-]+\.(jpg|png))$/.test(p.id))) throw new Stop('bad_photo');
  const part = (v: any) => { const k = obj(v).k; return typeof k === 'string' && Object.hasOwn(SPEC, k) ? v : null; };
  const job: Job = {
    brief: str(d.brief, 15000), cat: CATS.includes(d.cat) ? d.cat : 'news', ch: { ig: !!ch.ig, fb: !!ch.fb },
    ig: { k: IG.includes(ig.k) ? ig.k : 'bar', album: !!ig.album }, fbk: FB.includes(d.fbk) ? d.fbk : 'fbcover', fba: !!d.fba,
    talk: !!d.talk, catBy: !!d.catBy, chat: list(d.chat, 60).map((m) => ({ me: !!m?.me, t: str(m?.t, 12000), ...(m?.me ? {} : { ideas: list(m?.ideas, 4).map((x) => ({ head: str(x?.head, 120), why: str(x?.why, 400), k: IG.includes(x?.k) ? x.k : '', gap: str(x?.gap, 200), form: FORM(x?.form) })), chips: list(m?.chips, 3).map((x) => str(x, 40)), ...(m?.finds ? { finds: finds(m.finds), done: m.done === true } : {}), dig: str(m?.dig, 80) }) })),
    photos, brands: list(d.brands, 6).map((b) => ({ n: str(b?.n, 60), id: /^(b:[a-z-]+|\d{4}-\d{2}\/[\w-]+\.(jpg|png))$/.test(b?.id) ? b.id : '', off: b?.off === true, own: b?.own === true || undefined, cut: ['edge', 'all'].includes(b?.cut) ? b.cut : undefined, look: ['auto', 'none', 'white'].includes(b?.look) ? b.look : undefined })).filter((b) => b.n), heads: list(d.heads, 3).map((x) => str(x, 200)), pages: list(d.pages, 8).map(part).filter(Boolean), fb: d.fb ? part(d.fb) : null,
    cap: str(d.cap, 5000), fcap: str(d.fcap, 10000), ask: list(d.ask, 3).map((x) => str(x, 400)),
    fx: list(d.fx, 8).map((v) => ({ x: str(v?.x, 600), y: str(v?.y, 400), z: str(v?.z, 600) })), fxs: ['ok', 'err'].includes(d.fxs) ? d.fxs : '',
    when: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(d.when) ? d.when : '', rights: !!d.rights, webOk: !!d.webOk, np: !!d.np,
    news: /^\d{8}-\d{2,3}$/.test(obj(d.news).id) ? { id: d.news.id, head: str(d.news.head, 400), url: /^https?:\/\//.test(d.news.url) ? str(d.news.url, 1000) : '', source: str(d.news.source, 200), date: /^\d{4}-\d{2}-\d{2}$/.test(d.news.date) ? d.news.date : '', until: /^\d{4}-\d{2}-\d{2}$/.test(d.news.until) ? d.news.until : '', verdict: str(d.news.verdict, 60), checks: str(d.news.checks, 1500), form: FORM(d.news.form), sub: str(d.news.sub, 30), ok: d.news.ok === true } : null, // the story taken from the shelf
    cover: list(obj(d.cover).list, 3).length ? { pick: Math.min(2, Math.max(0, Number(d.cover.pick) || 0)), own: d.cover.own === true, not: list(d.cover.not, 9).map((x) => str(x, 60)), list: list(d.cover.list, 3).map((c) => ({ n: str(c?.n, 60), see: str(c?.see, 200), mean: str(c?.mean, 160), p: str(c?.p, 5000), v: list(c?.v, 6).filter((x) => MADE.test(x)), f: list(c?.f, 6).filter((x) => MADE.test(x)), i: Math.min(5, Math.max(0, Number(c?.i) || 0)) })) } : null, // the three covers AI made
    idea: str(obj(d.idea).head, 120) ? { head: str(d.idea.head, 120), why: str(d.idea.why, 400), k: IG.includes(d.idea.k) ? d.idea.k : '', form: FORM(d.idea.form) } : null,
  };
  if (JSON.stringify(job).length > 120_000) throw new Stop('too_long');
  return job;
}

const get = async (id: unknown) => {
  if (!/^[0-9a-f-]{36}$/.test(String(id))) throw new Stop('gone', 404);
  const r = ok(await db.from('social_jobs').select('*').eq('id', id).maybeSingle()) as Row | null;
  if (!r) throw new Stop('gone', 404);
  return r;
};
/** Writes only if nobody saved in between. */
const put = async (r: Row, version: unknown, patch: Row) => {
  const n = ok(await db.from('social_jobs').update({ ...patch, version: r.version + 1, updated_at: new Date().toISOString() }).eq('id', r.id).eq('version', Number(version)).eq('status', r.status).select().maybeSingle()) as Row | null;
  if (!n) throw new Stop('changed_job', 409);
  return n;
};
const note = async (m: Member, id: string, action: string, text = '') => ok(await db.from('social_log').insert({ job_id: id, who: m.name, action, note: text }));
/** A team lead checks other people's posts, never their own. */
const checks = (m: Member, r: Row) => m.role === 'admin' || (m.role === 'lead' && r.created_by !== m.user_id);
/** Whose work it is while it is being made. Everyone may look. */
const owns = (m: Member, r: Row) => r.created_by === m.user_id || m.role !== 'editor';
/** Once sent, only the one checking changes a post; once approved, only an admin. */
const mayEdit = (m: Member, r: Row) => (['draft', 'back'].includes(r.status) && owns(m, r)) || m.role === 'admin' || (r.status === 'lead' && checks(m, r));

/** Who may do what at each step. */
const MOVES: Record<string, { from: string[]; to: string; may: (m: Member, r: Row) => boolean }> = {
  submit: { from: ['draft', 'back'], to: 'lead', may: owns },
  recall: { from: ['lead'], to: 'draft', may: (m, r) => r.created_by === m.user_id },
  approve: { from: ['lead'], to: 'ready', may: checks },
  back: { from: ['lead', 'ready'], to: 'back', may: checks },
  done: { from: ['ready'], to: 'done', may: () => true },
};

async function rules(): Promise<Art> {
  const r = ok(await db.from('social_settings').select('data').eq('key', 'ai').maybeSingle()) as Row | null;
  return obj(r?.data);
}

/** Counts a request against today's limit (Bangkok days) before it is made. */
async function count(m: Member, kind: 'draft' | 'facts' | 'find' | 'idea' | 'chat' | 'search' | 'cover', limit: number, model = MODEL): Promise<{ id: number; left: number }> {
  const day = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const { count: n, error } = await db.from('social_usage').select('id', { count: 'exact', head: true }).eq('user_id', m.user_id).eq('kind', kind).gte('at', `${day}T00:00:00+07:00`);
  if (error) throw error;
  if ((n ?? 0) >= limit) throw new Stop('ai_limit', 429);
  const u = ok(await db.from('social_usage').insert({ user_id: m.user_id, who: m.name, kind, model }).select('id').single()) as Row;
  return { id: u.id, left: limit - (n ?? 0) - 1 };
}

type Block = Record<string, any>;
/** One request. Tokens and searches are added to this turn's line; a request nobody was charged for is taken off it. */
async function request(usage: number, messages: Block[], effort: 'low' | 'medium', tools?: Block[], spent = { i: 0, o: 0, s: 0 }): Promise<Block> {
  const key = Deno.env.get('ANTHROPIC_API_KEY')!;
  let r: Response;
  try {
    r = await fetch(`${Deno.env.get('ANTHROPIC_BASE_URL') ?? 'https://api.anthropic.com'}/v1/messages`, {
      method: 'POST', signal: AbortSignal.timeout(140_000),
      headers: { 'x-api-key': key, 'anthropic-version': '2026-10-21', 'content-type': 'application/json' },
      body: JSON.stringify({ model: MODEL, max_tokens: 16000, output_config: { effort }, messages, ...(tools ? { tools } : {}) }),
    });
  } catch (e) { console.error('claude', String(e)); throw new Stop('ai_slow', 504); }
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok) {
    if (!spent.i) await db.from('social_usage').delete().eq('id', usage); // nothing was used: give the turn back
    console.error('claude', r.status, JSON.stringify(j.error ?? j).slice(0, 500));
    if (r.status === 401 || r.status === 403) throw new Stop('ai_key', 502);
    if (r.status === 402 || j.error?.details?.error_code === 'enforced_spend_limit_reached') throw new Stop('ai_money', 502);
    if (r.status === 429 || r.status >= 500) throw new Stop('ai_busy', 503);
    if (tools && /web search/i.test(j.error?.message ?? '')) throw new Stop('search_off', 502);
    throw new Stop(tools ? 'search_bad' : 'ai_bad', 502);
  }
  spent.i += j.usage?.input_tokens ?? 0; spent.o += j.usage?.output_tokens ?? 0; spent.s += j.usage?.server_tool_use?.web_search_requests ?? 0;
  await db.from('social_usage').update({ input_tokens: spent.i, output_tokens: spent.o, ...(tools ? { searches: spent.s } : {}) }).eq('id', usage);
  if (j.stop_reason === 'refusal') throw new Stop('ai_refused', 422);
  return j;
}
const said = (content: Block[]) => content.filter((c) => c.type === 'text').map((c) => c.text).join('');
const answer = (content: Block[]) => read(said(content));
function read(out: string) {
  const at = out.search(/[[{]/), end = Math.max(out.lastIndexOf('}'), out.lastIndexOf(']'));
  try { return JSON.parse(out.slice(at, end + 1)); } catch { throw new Stop('ai_answer', 502); }
}
async function claude(usage: number, text: string, images: string[], effort: 'low' | 'medium') {
  const content = [...images.flatMap((data, i) => [{ type: 'text', text: `รูป ${i}` }, { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } }]), { type: 'text', text }];
  return answer((await request(usage, [{ role: 'user', content }], effort)).content ?? []);
}
/** Looks things up on the web. A find is kept only when its address was really among the search results. */
async function lookUp(usage: number, text: string) {
  const messages: Block[] = [{ role: 'user', content: text }], seen = new Set<string>(), spent = { i: 0, o: 0, s: 0 };
  const tools = [{ type: 'web_search_20250305', name: 'web_search', max_uses: SEARCHES }]; // no user_location: Anthropic answers 400 "Country code TH is not supported"
  for (let n = 0; ; n++) {
    const j = await request(usage, messages, 'low', tools, spent), content: Block[] = j.content ?? [];
    for (const c of content) if (c.type === 'web_search_tool_result' && Array.isArray(c.content)) for (const x of c.content) seen.add(plainUrl(x.url));
    if (j.stop_reason === 'pause_turn' && n < 3) { messages.push({ role: 'assistant', content }); continue; }
    // Only what was said after the last search is the answer.
    const last = content.map((c) => c.type).lastIndexOf('web_search_tool_result'), d = obj(answer(content.slice(last + 1)));
    return { say: str(d.say, 600), finds: finds(d.finds).filter((x) => seen.has(plainUrl(x.url))) };
  }
}
const needKey = () => { if (!Deno.env.get('ANTHROPIC_API_KEY')) throw new Stop('ai_off', 503); };

/** The same key, limits and price list serve the articles (article-ai.ts). */
export const ai = {
  DAILY, needKey, rules, count, read,
  async say(usage: number, text: string, effort: 'low' | 'medium') {
    const j = await request(usage, [{ role: 'user', content: text }], effort);
    if (j.stop_reason === 'max_tokens') throw new Stop('ai_answer', 502);
    return said(j.content ?? []);
  },
};

export const social: Record<string, Action> = {
  async social_save(req, b) {
    const m = await member(req), data = clean(b.job);
    const post_at = data.when ? `${data.when}:00+07:00` : null;
    if (!b.id) {
      if (!data.brief) throw new Stop('incomplete');
      const r = ok(await db.from('social_jobs').insert({ data, post_at, created_by: m.user_id, created_by_name: m.name, updated_by_name: m.name }).select().single()) as Row;
      await note(m, r.id, 'new');
      return { job: r };
    }
    const r = await get(b.id);
    if (!mayEdit(m, r)) throw new Stop(['draft', 'back'].includes(r.status) ? 'not_owner' : 'locked_job', 403);
    return { job: await put(r, b.version, { data, post_at, updated_by_name: m.name }) };
  },

  async social_move(req, b) {
    const m = await member(req), r = await get(b.id), step = Object.hasOwn(MOVES, b.move) ? MOVES[b.move as string] : null, text = str(b.note, 1000);
    if (!step) throw new Stop('unknown_action');
    if (!step.from.includes(r.status)) throw new Stop('changed_job', 409);
    if (!step.may(m, r)) throw new Stop(b.move === 'submit' ? 'not_owner' : 'not_yours', 403);
    if (b.move === 'back' && !text) throw new Stop('incomplete');
    if (b.move === 'submit' && (!(r.data.pages.length || r.data.fb) || (r.data.photos.some((p: Row) => !STOCK.test(p.id) && !MADE.test(p.id)) && !r.data.rights))) throw new Stop('incomplete');
    if (b.move === 'submit' && r.data.news && !r.data.news.ok && (await needsCheck(r.data.news.id))) throw new Stop('news_check');
    if (b.move === 'submit' && fromWeb(r.data) && !r.data.webOk) throw new Stop('web_check');
    const n = await put(r, b.version, { status: step.to, note: b.move === 'back' ? text : '', updated_by_name: m.name, ...(b.move === 'done' ? {} : { approved_by_name: b.move === 'approve' ? m.name : null, approved_at: b.move === 'approve' ? new Date().toISOString() : null }) });
    await note(m, r.id, b.move as string, text);
    // Answer first, alert after: a slow or broken LINE never holds up the work.
    const pic = (v: unknown) => (typeof v === 'string' && v.length < 900_000 && /^\/9j\/[A-Za-z0-9+/]+=*$/.test(v) ? v : ''), cv = obj(b.covers); // JPEG files, drawn by the screen
    const told = announce(m, n, b.move as string, { ig: pic(cv.ig), fb: pic(cv.fb) }).catch((e) => console.error('announce', e));
    (globalThis as Row).EdgeRuntime?.waitUntil(told);
    return { job: n };
  },

  /** The day it goes out: also open to leads after the post is approved and everything else is locked. */
  async social_when(req, b) {
    const m = await member(req), r = await get(b.id), when = str(b.when, 16);
    if (when && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(when)) throw new Stop('incomplete');
    if (!((r.status === 'ready' && m.role !== 'editor') || (r.status === 'lead' && checks(m, r)))) throw new Stop('locked_job', 403);
    const n = await put(r, b.version, { data: { ...r.data, when }, post_at: when ? `${when}:00+07:00` : null, updated_by_name: m.name });
    await note(m, r.id, 'when', when);
    return { job: n };
  },

  async social_delete(req, b) {
    const m = await member(req), r = await get(b.id);
    if (m.role !== 'admin' && !(r.created_by === m.user_id && ['draft', 'back'].includes(r.status))) throw new Stop('not_yours', 403);
    ok(await db.from('social_jobs').delete().eq('id', r.id)); await forget(r.id).catch((e) => console.error('alert covers', String(e)));
    if (r.data.news && r.status !== 'done') await release(m, r.data.news.id);
    await log(m.name, 'social delete', `${r.id} ${str(r.data.brief, 80)}`);
    return {};
  },

  async social_rules(req, b) {
    const m = await member(req); adminOnly(m);
    const d = obj(b.rules), was = await rules(), limit = Math.round(Number(d.limit));
    const data = { all: str(d.all, 6000), ig: str(d.ig, 4000), fb: str(d.fb, 4000), ex: str(d.ex, 20000), art: str(d.art ?? was.art, 6000), limit: limit >= 1 && limit <= 500 ? limit : DAILY };
    ok(await db.from('social_settings').upsert({ key: 'ai', data, updated_by_name: m.name, updated_at: new Date().toISOString() }));
    await log(m.name, 'social rules');
    return { rules: data };
  },

  async social_draft(req, b) {
    const m = await member(req); needKey();
    const job = clean(b.job), images = list(b.images, 10);
    if (job.brief.length < 20 || (!job.ch.ig && !job.ch.fb)) throw new Stop('incomplete');
    if (images.length !== job.photos.length || images.some((x) => typeof x !== 'string' || x.length > 900_000 || !/^[A-Za-z0-9+/]+=*$/.test(x))) throw new Stop('bad_photo');
    const R = await rules(), u = await count(m, 'draft', R.limit ?? DAILY);
    return { draft: await claude(u.id, build(job, R, str(b.ask, 2000)), images, 'medium'), left: u.left };
  },

  async social_facts(req, b) {
    const m = await member(req); needKey();
    const job = clean(b.job), R = await rules(), u = await count(m, 'facts', (R.limit ?? DAILY) * 3);
    return { fixes: await claude(u.id, verify(job), [], 'low') };
  },

  /** One turn of the conversation that starts a post. */
  async social_chat(req, b) {
    const m = await member(req); needKey();
    const job = clean(b.job), images = list(b.images, 6);
    if (!job.chat.length || !job.chat.at(-1).me) throw new Stop('incomplete');
    if (images.some((x) => typeof x !== 'string' || x.length > 500_000 || !/^[A-Za-z0-9+/]+=*$/.test(x))) throw new Stop('bad_photo');
    const R = await rules(), u = await count(m, 'chat', (R.limit ?? DAILY) * 5);
    return { turn: await claude(u.id, talk(job, R, images.length), images, 'low') };
  },
  /** Looks for more on the web. What it finds is only offered: nothing enters the story until staff choose it. */
  async social_search(req, b) {
    const m = await member(req); needKey();
    const job = clean(b.job);
    if (job.brief.length < 20) throw new Stop('incomplete');
    const R = await rules(), u = await count(m, 'search', R.limit ?? DAILY);
    return await lookUp(u.id, dig(job, str(b.ask, 300)));
  },
  /** A few angles to choose from before anything is drafted. */
  async social_ideas(req, b) {
    const m = await member(req); needKey();
    const job = clean(b.job);
    if (job.brief.length < 20) throw new Stop('incomplete');
    const R = await rules(), u = await count(m, 'idea', (R.limit ?? DAILY) * 2);
    return { ideas: await claude(u.id, angles(job, R, str(b.ask, 500), list(b.not, 12).map((x) => str(x, 120))), [], 'low') };
  },
  /** Reads the story and says which photos it needs. */
  async social_find(req, b) {
    const m = await member(req); needKey();
    const job = clean(b.job);
    if (job.brief.length < 20) throw new Stop('incomplete');
    const R = await rules(), u = await count(m, 'find', (R.limit ?? DAILY) * 2);
    return { plan: await claude(u.id, shots(job), [], 'low') };
  },
  /** Three ideas for a photo-composite cover, each with its image prompt. */
  async social_covers(req, b) {
    const m = await member(req); needKey();
    const job = clean(b.job), own = Math.min(2, Math.max(0, Number(b.own) || 0));
    if (job.brief.length < 20) throw new Stop('incomplete');
    const R = await rules(), u = await count(m, 'find', (R.limit ?? DAILY) * 2), d = obj(await claude(u.id, covers(job, list(b.not, 9).map((x) => str(x, 60)), own), [], 'low'));
    return { covers: list(d.covers, 3).map((c) => ({ n: str(c?.n, 60), see: str(c?.see, 200), mean: str(c?.mean, 160), p: coverPrompt({ line: str(c?.line, 300), back: str(c?.back, 700), hero: str(c?.hero, 900), twist: str(c?.twist, 900), color: str(c?.color, 300) }, own) })).filter((c) => c.n) };
  },
  /** Makes one cover, or changes one made earlier. */
  async social_cover(req, b) {
    const m = await member(req), ask = str(b.ask, 600), p = str(b.p, 5000), from = list(b.from, 2), fine = b.fine === true;
    if (!coverReady()) throw new Stop('cover_off', 503);
    if (p.length < 100 || (ask && !MADE.test(from[0]))) throw new Stop('incomplete');
    if (from.some((x) => typeof x !== 'string' || !OWN.test(x))) throw new Stop('bad_photo');
    const R = await rules(), u = await count(m, 'cover', R.limit ?? DAILY, COVER_MODEL);
    return { photo: await make(u.id, ask ? coverEdit(ask) : fine && MADE.test(from[0]) ? coverFine() : p, from, fine) };
  },
  /** Stock photos for a search. */
  async social_photos(req, b) { await member(req); return await search(str(b.q, 100), Number(b.page)); },
  /** Copies one stock photo into our own storage, so the post still works if the photo is taken down there. */
  async social_take(req, b) { await member(req); return { photo: await keep(b.pid) }; },

  /** This month's use, by person. Everyone may know whether the AI is switched on. */
  async social_usage(req) {
    const m = await member(req), on = !!Deno.env.get('ANTHROPIC_API_KEY'), stock = ready(), cover = coverReady();
    if (m.role !== 'admin') return { on, stock, cover };
    const month = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 7), by = new Map<string, { who: string; drafts: number; usd: number }>();
    for (let from = 0; ; from += 1000) {
      const rows = ok(await db.from('social_usage').select('who,kind,model,input_tokens,output_tokens,searches').gte('at', `${month}-01T00:00:00+07:00`).order('id').range(from, from + 999)) as Row[];
      for (const r of rows) {
        const v = by.get(r.who) ?? { who: r.who, drafts: 0, usd: 0 }, [i, o] = PRICE[r.model] ?? [4, 20];
        if (r.kind === 'draft') v.drafts++;
        v.usd += (r.input_tokens * i + r.output_tokens * o) / 1e6 + (r.searches ?? 0) * SEARCH_USD;
        by.set(r.who, v);
      }
      if (rows.length < 1000) break;
    }
    return { on, stock, cover, month, people: [...by.values()].sort((a, b) => b.usd - a.usd) };
  },
};
