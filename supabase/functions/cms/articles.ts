// Articles, and the homepage posters (one row with the special slug @promo): save, publish, discard, old versions.
import { db, member, adminOnly, Stop, str, ok, log, REPO, WORKFLOW, type Action, type Member, type Row } from './core.ts';

const PROMO = '@promo';
const CATEGORIES = ['start-business', 'operations', 'cost-profit', 'marketing', 'mindset', 'case-studies', 'news', 'events', 'supplier-guides'];
const RESERVED = [...CATEGORIES, 'trends', 'interviews', 'how-to', 'feasibility', 'about', 'partner', 'contact', 'privacy', 'terms', 'search', 'watch', 'tag', 'author', 'admin', 'imported', 'page', 'newsletter', 'editorial-policy', 'index'];
const UNSAFE = /<\s*(script|style|object|embed|form|base|meta|link)\b|<[^>]*\son\w+\s*=|(?:href|src)\s*=\s*["']?\s*(?:javascript|data|vbscript):/i;

const SAFE_URL = /^(https:\/\/[^\s"'<>]+|\/(?!\/)[^\s"'<>]*)$/;
function promo(b: Row) {
  const items = b.data?.items;
  if (!Array.isArray(items) || items.length > 12) throw new Stop('incomplete');
  return { slug: PROMO, body: '', data: { items: items.map((x: Row) => {
    const o: Row = { kind: str(x.kind, 60), title: str(x.title, 120), detail: str(x.detail, 200), poster: str(x.poster, 400), image: str(x.image, 400), url: str(x.url, 500), showUntil: str(x.showUntil, 10), active: x.active === true };
    if (!o.kind || !o.title || !SAFE_URL.test(o.url)) throw new Stop('promo_incomplete');
    if ([o.poster, o.image].some((s) => s && !SAFE_URL.test(s)) || (o.showUntil && !/^\d{4}-\d\d-\d\d$/.test(o.showUntil))) throw new Stop('promo_incomplete');
    return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== ''));
  }) } };
}

/** A draft may still lack its category; it is needed to publish. */
function article(b: Row, publish: boolean) {
  if (b.slug === PROMO) return promo(b);
  const slug = str(b.slug, 200);
  if (!/^[\p{L}\p{N}][\p{L}\p{M}\p{N}%._-]*$/u.test(slug) || slug.includes('..') || RESERVED.includes(slug)) throw new Stop('bad_slug');
  const data = b.data, body = String(b.body ?? '');
  if (!data || typeof data !== 'object' || Array.isArray(data) || !str(data.title, 500)) throw new Stop('no_title');
  if ((publish || data.category) && !CATEGORIES.includes(data.category)) throw new Stop('no_category');
  if (JSON.stringify(data).length > 200_000 || body.length > 600_000) throw new Stop('too_long');
  if (UNSAFE.test(body)) throw new Stop('unsafe_html');
  return { slug, data, body, ...('ai' in b ? { ai: helped(b.ai) } : {}) };
}
/** How the AI helped, and what a person has checked since. Only sent for articles it helped with. */
const helped = (v: Row | null) => (v && ['plan', 'draft'].includes(v.mode) && Array.isArray(v.checks)
  ? { mode: v.mode, checks: v.checks.slice(0, 30).map((x: Row) => ({ t: str(x?.t, 400), done: x?.done === true })).filter((x: Row) => x.t) } : null);

// One row per article. `version` is the one the editor opened; if it moved on, someone else saved first.
async function save(m: Member, b: Row, extra: Row = {}) {
  const a = article(b, extra.status === 'queued');
  const now = new Date().toISOString();
  const row = { ...a, status: 'draft', publish_at: null, error: null, updated_by: m.user_id, updated_by_name: m.name, updated_at: now, ...extra };
  if (b.id) {
    const old = ok(await db.from('cms_posts').select('*').eq('id', b.id).maybeSingle()) as Row | null;
    if (!old) throw new Stop('gone', 409);
    if (old.version !== b.version) throw new Stop('changed', 409);
    if (old.slug !== a.slug && (old.base_hash || old.live_hash)) throw new Stop('slug_locked');
    const patch: Row = { ...row, version: old.version + 1 };
    if ('base_hash' in b) patch.base_hash = b.base_hash || null;
    const { data, error } = await db.from('cms_posts').update(patch).eq('id', b.id).eq('version', old.version).select().maybeSingle();
    if (error?.code === '23505') throw new Stop('slug_taken', 409);
    if (error) throw error;
    if (!data) throw new Stop('changed', 409);
    return data;
  }
  const { data, error } = await db.from('cms_posts').insert({ ...row, base_hash: b.base_hash || null, created_by_name: m.name }).select().single();
  if (error?.code === '23505') throw new Stop(b.base_hash ? 'changed' : 'slug_taken', 409);
  if (error) throw error;
  return data;
}

// Secret GH_DISPATCH_TOKEN: a fine-grained GitHub token for this repository only, Actions: read and write.
// Without it, articles wait for the workflow's own timer, which GitHub can run hours late.
async function startWorkflow() {
  const token = Deno.env.get('GH_DISPATCH_TOKEN');
  if (!token) return false;
  const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${WORKFLOW}/dispatches`, {
    method: 'POST', headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'user-agent': 'torpenguin-cms' }, body: JSON.stringify({ ref: 'main' }),
  }).catch(() => null);
  if (!r?.ok) console.error('dispatch', r?.status);
  await log('system', r?.ok ? 'dispatch' : 'dispatch failed', String(r?.status ?? 'no answer'));
  return !!r?.ok;
}

/** Can articles go live at once? Asks GitHub, so an expired token is noticed before someone publishes. */
async function publishHealth() {
  const token = Deno.env.get('GH_DISPATCH_TOKEN');
  if (!token) return 'missing';
  const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${WORKFLOW}`, { headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'user-agent': 'torpenguin-cms' } }).catch(() => null);
  return r?.ok ? 'ok' : r && [401, 403, 404].includes(r.status) ? 'refused' : 'unknown';
}

export const articles: Record<string, Action> = {
  async health(req) { adminOnly(await member(req)); return { publish: await publishHealth(), mail: !!Deno.env.get('RESEND_API_KEY') }; },

  // Called every 5 minutes by the database (supabase/migrations/20261224_cms_timer.sql). Anyone may call it:
  // it only starts the workflow, only when something is due, and at most once every 4 minutes.
  async tick() {
    const now = new Date();
    const due = ok(await db.from('cms_posts').select('id').eq('status', 'queued').lte('publish_at', now.toISOString()).limit(1)) as Row[];
    if (!due.length) return { started: false };
    const recent = ok(await db.from('cms_log').select('id').in('action', ['dispatch', 'dispatch failed']).gt('at', new Date(+now - 240e3).toISOString()).limit(1)) as Row[];
    return { started: recent.length ? false : await startWorkflow() };
  },

  async save(req, b) { const m = await member(req); return { post: await save(m, b) }; },

  async publish(req, b) {
    const m = await member(req);
    const at = b.publish_at ? new Date(b.publish_at) : new Date();
    if (isNaN(+at)) throw new Stop('bad_date');
    // Taking a live article off the site breaks its links, so that needs an admin.
    if (b.data?.draft === true) adminOnly(m);
    const post = await save(m, b, { status: 'queued', publish_at: at.toISOString() });
    await log(m.name, b.data?.draft === true ? 'unpublish' : 'publish', post.slug);
    const now = +at <= Date.now() + 60_000 ? await startWorkflow() : false;
    return { post, instant: now };
  },

  async discard(req, b) {
    const m = await member(req);
    const r = ok(await db.from('cms_posts').delete().eq('id', b.id).eq('version', b.version).in('status', ['draft', 'failed']).select('slug')) as Row[];
    if (!r.length) throw new Stop('changed', 409);
    await log(m.name, 'discard', r[0].slug);
    return {};
  },
};
