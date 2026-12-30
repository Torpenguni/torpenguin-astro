// People: invite, new-password links, roles, forgot password, and using a one-time link.
import { db, member, adminOnly, Stop, str, ok, hash, log, EMAIL, type Action, type Member, type Row } from './core.ts';
import { SITES } from './sites.ts';
import { MAIL_KEY, sendLink } from './mail.ts';

const MIN_PASSWORD = 10;
const ROLES = ['admin', 'lead', 'editor'];
const FORGOT_PER_EMAIL = 3, FORGOT_ALL = 20; // per hour

/** The brands someone may work on. Admins work on all of them, so theirs are not stored as a choice. */
const brands = (v: unknown, role: string) => (role === 'admin' ? [...SITES] : SITES.filter((s) => Array.isArray(v) && v.includes(s)));

async function makeLink(by: Member | null, email: string, name: string, role: string, sites: string[], hours = 24 * 7) {
  const token = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  ok(await db.from('cms_invites').update({ used_at: new Date().toISOString() }).eq('email', email).is('used_at', null)); // only the newest link works
  ok(await db.from('cms_invites').insert({ token_hash: await hash(token), email, name, role, sites, created_by: by?.user_id ?? null, expires_at: new Date(Date.now() + hours * 3600e3).toISOString() }));
  return token;
}

export const team: Record<string, Action> = {
  async invite(req, b) {
    const m = await member(req); adminOnly(m);
    const email = str(b.email, 254).toLowerCase(), name = str(b.name, 80), sites = brands(b.sites, b.role);
    if (!EMAIL.test(email) || !name || !ROLES.includes(b.role) || !sites.length) throw new Stop('incomplete');
    if (ok(await db.from('cms_members').select('user_id').eq('email', email).maybeSingle())) throw new Stop('already_member', 409);
    // Opening the emailed link is what proves the address, so an invitation is only ever sent by email.
    if (!MAIL_KEY) throw new Stop('mail_needed');
    const token = await makeLink(m, email, name, b.role, sites);
    if (!await sendLink(email, name, token, 'invite')) {
      ok(await db.from('cms_invites').update({ used_at: new Date().toISOString() }).eq('token_hash', await hash(token)));
      throw new Stop('mail_failed', 502);
    }
    await log(m.name, 'invite', `${email} (${b.role}: ${sites.join(' ')})`);
    return {};
  },

  async reset(req, b) {
    const m = await member(req); adminOnly(m);
    const t = ok(await db.from('cms_members').select('*').eq('user_id', b.user_id).maybeSingle()) as Member | null;
    if (!t?.active) throw new Stop('gone', 404);
    const token = await makeLink(m, t.email, t.name, t.role, t.sites ?? ['torpenguin']);
    await log(m.name, 'reset link', t.email);
    return { token };
  },

  async member(req, b) {
    const m = await member(req); adminOnly(m);
    if (b.user_id === m.user_id) throw new Stop('not_self');
    const patch: Row = {};
    if (ROLES.includes(b.role)) patch.role = b.role;
    if (Array.isArray(b.sites)) { patch.sites = brands(b.sites, b.role); if (!patch.sites.length) throw new Stop('incomplete'); }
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
      if (t?.active) await sendLink(t.email, t.name, await makeLink(null, t.email, t.name, t.role, t.sites ?? ['torpenguin'], 1), 'reset');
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
        ok(await db.from('cms_members').insert({ user_id: id, email: i.email, name: i.name, role: i.role, sites: i.sites ?? ['torpenguin'] }));
      }
    } catch (e) {
      await db.from('cms_invites').update({ used_at: null }).eq('id', i.id); // let them try again
      if ((e as Row)?.code === 'weak_password') throw new Stop('weak_password');
      throw e;
    }
    await log(i.name, 'password set', i.email);
    return { email: i.email };
  },
};
