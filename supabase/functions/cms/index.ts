// Back office of torpenguin.com (/admin). Every write happens here:
//   - members: save, publish, unpublish and discard articles
//   - admins: invite people, make a new-password link, change a role, switch an account off
//   - anyone holding a one-time link: set a password
//   - anyone: ask for a new-password link; it is emailed, and only to an address already in the team
//   - the "cms-publish" GitHub workflow: collect queued articles, report the result
// The workflow proves who it is with GitHub's own signed token, so no shared secret is stored.
// Secret RESEND_API_KEY (and MAIL_FROM, a sender on a domain verified in Resend) turns on email.
// Optional secret GH_DISPATCH_TOKEN (fine-grained, this repo only, Actions: read and write) starts the
// workflow the moment someone publishes, instead of waiting for its timer.
import { createClient } from 'npm:@supabase/supabase-js@2.47.10';
import { createRemoteJWKSet, jwtVerify } from 'npm:jose@5.9.6';

const REPO = 'Torpenguni/torpenguin-astro';
const REPO_ID = '1253444295';
const WORKFLOW = 'cms-publish.yml';
const ORIGINS = ['https://torpenguin.com', 'https://www.torpenguin.com', 'https://torpenguin-astro-production.up.railway.app'];
const CATEGORIES = ['start-business', 'operations', 'cost-profit', 'marketing', 'mindset', 'case-studies', 'news', 'events', 'supplier-guides'];
const RESERVED = [...CATEGORIES, 'trends', 'interviews', 'how-to', 'feasibility', 'about', 'partner', 'contact', 'privacy', 'terms', 'search', 'watch', 'tag', 'author', 'admin', 'imported', 'page', 'newsletter', 'editorial-policy', 'index'];
const EMAIL = /^[^@\s,;<>"]+@[^@\s,;<>"]+\.[^@\s,;<>"]+$/;
const UNSAFE = /<\s*(script|style|object|embed|form|base|meta|link)\b|<[^>]*\son\w+\s*=|(?:href|src)\s*=\s*["']?\s*(?:javascript|data|vbscript):/i;
const MIN_PASSWORD = 10;
const SITE = 'https://torpenguin.com';
const MAIL_KEY = Deno.env.get('RESEND_API_KEY');
const MAIL_FROM = Deno.env.get('MAIL_FROM') ?? 'Torpenguin <info@torpenguin.com>';
const FORGOT_PER_EMAIL = 3, FORGOT_ALL = 20; // per hour

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const jwks = createRemoteJWKSet(new URL('https://token.actions.githubusercontent.com/.well-known/jwks'));

class Stop extends Error { constructor(public code: string, public status = 400) { super(code); } }
type Row = Record<string, any>;
type Member = { user_id: string; email: string; name: string; role: string; active: boolean };

const str = (v: unknown, n: number) => String(v ?? '').trim().slice(0, n);
const ok = <T>(r: { data: T; error: any }): T => { if (r.error) throw r.error; return r.data; };
const hash = async (t: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const log = async (who: string, action: string, detail = '') => { const { error } = await db.from('cms_log').insert({ who, action, detail: detail.slice(0, 300) }); if (error) console.error('log', error); };

async function member(req: Request): Promise<Member> {
  const jwt = (req.headers.get('authorization') ?? '').replace(/^Bearer /, '');
  const { data } = await db.auth.getUser(jwt);
  if (!data?.user) throw new Stop('login', 401);
  const m = ok(await db.from('cms_members').select('*').eq('user_id', data.user.id).maybeSingle()) as Member | null;
  if (!m?.active) throw new Stop('not_member', 403);
  return m;
}
const adminOnly = (m: Member) => { if (m.role !== 'admin') throw new Stop('admin_only', 403); };

async function workflow(req: Request) {
  try {
    const { payload: p } = await jwtVerify((req.headers.get('authorization') ?? '').replace(/^Bearer /, ''), jwks, { issuer: 'https://token.actions.githubusercontent.com', audience: 'torpenguin-cms' });
    if (p.repository_id === REPO_ID && p.ref === 'refs/heads/main' && String(p.job_workflow_ref).startsWith(`${REPO}/.github/workflows/${WORKFLOW}@`) && ['schedule', 'workflow_dispatch'].includes(String(p.event_name))) return;
  } catch (e) { console.error('workflow token', String(e)); }
  throw new Stop('workflow_only', 403);
}

async function invite(by: Member | null, email: string, name: string, role: string, hours = 24 * 7) {
  const token = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  ok(await db.from('cms_invites').update({ used_at: new Date().toISOString() }).eq('email', email).is('used_at', null)); // only the newest link works
  ok(await db.from('cms_invites').insert({ token_hash: await hash(token), email, name, role, created_by: by?.user_id ?? null, expires_at: new Date(Date.now() + hours * 3600e3).toISOString() }));
  return token;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
async function sendLink(to: string, name: string, token: string, kind: 'invite' | 'reset') {
  if (!MAIL_KEY) return false;
  const link = `${SITE}/admin#invite=${token}`;
  const c = kind === 'invite'
    ? { subject: 'เข้าใช้หลังบ้าน Torpenguin', lead: 'คุณได้รับสิทธิ์เข้าหลังบ้านเว็บ Torpenguin กดปุ่มเพื่อยืนยันอีเมลและตั้งรหัสผ่าน', button: 'ยืนยันอีเมลและตั้งรหัสผ่าน', foot: 'ลิงก์ใช้ได้ครั้งเดียว ภายใน 7 วัน ถ้าไม่ได้ทำงานกับ Torpenguin ไม่ต้องทำอะไร' }
    : { subject: 'ตั้งรหัสผ่านใหม่ หลังบ้าน Torpenguin', lead: 'มีการขอตั้งรหัสผ่านใหม่ของบัญชีนี้ กดปุ่มเพื่อยืนยันว่าเป็นคุณ แล้วตั้งรหัสใหม่', button: 'ยืนยันและตั้งรหัสใหม่', foot: 'ลิงก์ใช้ได้ครั้งเดียว ภายใน 1 ชั่วโมง ถ้าไม่ได้เป็นคนขอ ไม่ต้องทำอะไร รหัสเดิมยังใช้ได้' };
  const html = `<!doctype html><html lang="th"><body style="margin:0;background:#f4f4f5;padding:24px 12px;font-family:'IBM Plex Sans Thai',Sarabun,Tahoma,sans-serif;color:#0a0a0a"><table role="presentation" width="100%" style="max-width:500px;margin:auto;background:#fff;border-radius:10px"><tr><td style="padding:28px"><p style="margin:0 0 18px;font-weight:700;font-size:18px">torpenguin</p><p style="margin:0 0 8px;font-size:16px;line-height:1.7">สวัสดี ${esc(name)}</p><p style="margin:0 0 22px;font-size:16px;line-height:1.7">${c.lead}</p><a href="${link}" style="display:inline-block;background:#E9A714;color:#0a0a0a;font-weight:700;font-size:16px;text-decoration:none;border-radius:6px;padding:12px 22px">${c.button}</a><p style="margin:24px 0 0;font-size:13px;line-height:1.7;color:#5c5c63">${c.foot}</p></td></tr></table></body></html>`;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { authorization: `Bearer ${MAIL_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: MAIL_FROM, to: [to], subject: c.subject, html, text: `สวัสดี ${name}\n\n${c.lead}\n${link}\n\n${c.foot}` }),
  }).catch((e) => { console.error('resend', String(e)); return null; });
  if (r && !r.ok) console.error('resend', r.status, await r.text());
  return !!r?.ok;
}

function article(b: Row) {
  const slug = str(b.slug, 200);
  if (!/^[\p{L}\p{N}][\p{L}\p{M}\p{N}%._-]*$/u.test(slug) || slug.includes('..') || RESERVED.includes(slug)) throw new Stop('bad_slug');
  const data = b.data, body = String(b.body ?? '');
  if (!data || typeof data !== 'object' || Array.isArray(data) || !str(data.title, 500)) throw new Stop('no_title');
  if (!CATEGORIES.includes(data.category)) throw new Stop('no_category');
  if (JSON.stringify(data).length > 200_000 || body.length > 600_000) throw new Stop('too_long');
  if (UNSAFE.test(body)) throw new Stop('unsafe_html');
  return { slug, data, body };
}

// One row per article. `version` is the one the editor opened; if it moved on, someone else saved first.
async function save(m: Member, b: Row, extra: Row = {}) {
  const a = article(b);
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

async function startWorkflow() {
  const token = Deno.env.get('GH_DISPATCH_TOKEN');
  if (!token) return false;
  const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${WORKFLOW}/dispatches`, {
    method: 'POST', headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'user-agent': 'torpenguin-cms' }, body: JSON.stringify({ ref: 'main' }),
  }).catch(() => null);
  if (!r?.ok) console.error('dispatch', r?.status);
  return !!r?.ok;
}

const actions: Record<string, (req: Request, b: Row) => Promise<unknown>> = {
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

  async invite(req, b) {
    const m = await member(req); adminOnly(m);
    const email = str(b.email, 254).toLowerCase(), name = str(b.name, 80);
    if (!EMAIL.test(email) || !name || !['admin', 'editor'].includes(b.role)) throw new Stop('incomplete');
    if (ok(await db.from('cms_members').select('user_id').eq('email', email).maybeSingle())) throw new Stop('already_member', 409);
    const token = await invite(m, email, name, b.role);
    await log(m.name, 'invite', `${email} (${b.role})`);
    return { token, sent: await sendLink(email, name, token, 'invite') };
  },

  async reset(req, b) {
    const m = await member(req); adminOnly(m);
    const t = ok(await db.from('cms_members').select('*').eq('user_id', b.user_id).maybeSingle()) as Member | null;
    if (!t?.active) throw new Stop('gone', 404);
    const token = await invite(m, t.email, t.name, t.role);
    await log(m.name, 'reset link', t.email);
    return { token };
  },

  async member(req, b) {
    const m = await member(req); adminOnly(m);
    if (b.user_id === m.user_id) throw new Stop('not_self');
    const patch: Row = {};
    if (['admin', 'editor'].includes(b.role)) patch.role = b.role;
    if (typeof b.active === 'boolean') patch.active = b.active;
    if (!Object.keys(patch).length) throw new Stop('incomplete');
    const t = ok(await db.from('cms_members').update(patch).eq('user_id', b.user_id).select().maybeSingle()) as Member | null;
    if (!t) throw new Stop('gone', 404);
    if ('active' in patch) {
      const { error } = await db.auth.admin.updateUserById(t.user_id, { ban_duration: patch.active ? 'none' : '876000h' });
      if (error) throw error;
      if (!patch.active) ok(await db.from('cms_invites').update({ used_at: new Date().toISOString() }).eq('email', t.email).is('used_at', null));
    }
    await log(m.name, 'member', `${t.email} ${JSON.stringify(patch)}`);
    return { member: t };
  },

  // Forgot password. The answer is the same whether or not the address is in the team.
  async forgot(_req, b) {
    if (!MAIL_KEY) throw new Stop('mail_off');
    const email = str(b.email, 254).toLowerCase();
    if (!EMAIL.test(email)) throw new Stop('incomplete');
    const since = new Date(Date.now() - 3600e3).toISOString();
    const recent = ok(await db.from('cms_log').select('detail').eq('action', 'forgot').gt('at', since).limit(FORGOT_ALL)) as Row[];
    if (recent.length >= FORGOT_ALL || recent.filter((r) => r.detail === email).length >= FORGOT_PER_EMAIL) throw new Stop('too_many', 429);
    await log('login page', 'forgot', email);
    const work = (async () => {
      const t = ok(await db.from('cms_members').select('*').eq('email', email).maybeSingle()) as Member | null;
      if (t?.active) await sendLink(t.email, t.name, await invite(null, t.email, t.name, t.role, 1), 'reset');
    })().catch((e) => console.error('forgot', e));
    // Answer first, send after: the time taken does not tell whether the address exists.
    (globalThis as Row).EdgeRuntime?.waitUntil(work);
    return {};
  },

  // Holder of a one-time link: look at it, then set a password with it.
  async peek(_req, b) {
    const i = ok(await db.from('cms_invites').select('email,name').eq('token_hash', await hash(str(b.token, 100))).is('used_at', null).gt('expires_at', new Date().toISOString()).maybeSingle());
    if (!i) throw new Stop('bad_link', 404);
    return { invite: i };
  },
  async accept(_req, b) {
    const password = String(b.password ?? '');
    if (password.length < MIN_PASSWORD || password.length > 72) throw new Stop('weak_password');
    // Taking the link and marking it used is one step, so it cannot be used twice.
    const i = ok(await db.from('cms_invites').update({ used_at: new Date().toISOString() }).eq('token_hash', await hash(str(b.token, 100))).is('used_at', null).gt('expires_at', new Date().toISOString()).select().maybeSingle()) as Row | null;
    if (!i) throw new Stop('bad_link', 404);
    try {
      const old = ok(await db.from('cms_members').select('*').eq('email', i.email).maybeSingle()) as Member | null;
      if (old) {
        if (!old.active) throw new Stop('bad_link', 404);
        const { error } = await db.auth.admin.updateUserById(old.user_id, { password, email_confirm: true });
        if (error) throw error;
      } else {
        let { data, error } = await db.auth.admin.createUser({ email: i.email, password, email_confirm: true });
        let id = data?.user?.id;
        if (error) {
          // The address signed up here before without being a member: take that account over with the new password.
          if (error.code !== 'email_exists') throw error;
          const { data: l, error: e2 } = await db.auth.admin.listUsers({ perPage: 1000 });
          if (e2) throw e2;
          id = l.users.find((u) => u.email?.toLowerCase() === i.email)?.id;
          if (!id) throw error;
          const { error: e3 } = await db.auth.admin.updateUserById(id, { password, email_confirm: true });
          if (e3) throw e3;
        }
        ok(await db.from('cms_members').insert({ user_id: id, email: i.email, name: i.name, role: i.role }));
      }
    } catch (e) {
      await db.from('cms_invites').update({ used_at: null }).eq('id', i.id); // let them try again
      if ((e as Row)?.code === 'weak_password') throw new Stop('weak_password');
      throw e;
    }
    await log(i.name, 'password set', i.email);
    return { email: i.email };
  },

  // GitHub workflow.
  async queue(req) {
    await workflow(req);
    return { posts: ok(await db.from('cms_posts').select('id,slug,data,body,version,base_hash,live_hash,updated_by_name').eq('status', 'queued').lte('publish_at', new Date().toISOString()).order('publish_at').limit(20)) };
  },
  async done(req, b) {
    await workflow(req);
    for (const r of (b.results ?? []) as Row[]) {
      if (r.ok) {
        const old = ok(await db.from('cms_posts').select('base_hash').eq('id', r.id).maybeSingle()) as Row | null;
        if (!old) continue;
        const sent = { ...(old.base_hash === r.hash ? {} : { prev_hash: old.base_hash }), base_hash: r.hash, live_hash: r.hash, live_at: new Date().toISOString() };
        const hit = ok(await db.from('cms_posts').update({ ...sent, status: 'live', error: null }).eq('id', r.id).eq('version', r.version).eq('status', 'queued').select('id')) as Row[];
        // Edited again while this was being sent: keep the newer draft, but note what is on the site now.
        if (!hit.length) ok(await db.from('cms_posts').update(sent).eq('id', r.id));
      } else ok(await db.from('cms_posts').update({ status: 'failed', error: str(r.error, 500) }).eq('id', r.id).eq('version', r.version).eq('status', 'queued'));
    }
    return {};
  },
};

Deno.serve(async (req) => {
  const origin = req.headers.get('origin') ?? '';
  const allowed = !origin || ORIGINS.includes(origin) || /^http:\/\/localhost:\d+$/.test(origin);
  const headers = { 'content-type': 'application/json', 'cache-control': 'no-store', vary: 'Origin', ...(origin && allowed ? { 'access-control-allow-origin': origin, 'access-control-allow-headers': 'authorization, apikey, content-type', 'access-control-allow-methods': 'POST' } : {}) };
  const reply = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (req.method !== 'POST' || !allowed) return reply({ error: 'forbidden' }, 403);
  try {
    const b = await req.json().catch(() => ({}));
    if (!Object.hasOwn(actions, b.action)) throw new Stop('unknown_action');
    return reply(await actions[b.action](req, b));
  } catch (e) {
    if (e instanceof Stop) return reply({ error: e.code }, e.status);
    console.error(e);
    return reply({ error: 'server' }, 500);
  }
});
