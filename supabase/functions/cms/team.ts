// People: invite, new-password links, roles, forgot password, and using a one-time link.
// One person has one login. What they may do is set per brand (cms_access), by the admins of that brand.
import { db, member, adminOnly, Stop, str, ok, hash, log, EMAIL, type Action, type Member, type Row } from './core.ts';
import { BRANDS } from './brands.ts';
import { MAIL_KEY, sendLink } from './mail.ts';

const MIN_PASSWORD = 10;
const ROLES = ['admin', 'lead', 'editor'];
const FORGOT_PER_EMAIL = 3, FORGOT_ALL = 20; // per hour
const now = () => new Date().toISOString();

/** With a brand: an invitation to it. Without: a link to set a new password. */
async function makeLink(by: Member | null, to: { email: string; name: string; role?: string; brand?: string }, hours = 24 * 7) {
  const token = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  // Only the newest link of a kind works.
  const old = db.from('cms_invites').update({ used_at: now() }).eq('email', to.email).is('used_at', null);
  ok(await (to.brand ? old.eq('brand', to.brand) : old.is('brand', null)));
  ok(await db.from('cms_invites').insert({ token_hash: await hash(token), email: to.email, name: to.name, role: to.role ?? 'editor', brand: to.brand ?? null, created_by: by?.user_id ?? null, expires_at: new Date(Date.now() + hours * 3600e3).toISOString() }));
  return token;
}

const person = async (by: 'email' | 'user_id', v: unknown) => ok(await db.from('cms_members').select('user_id,email,name').eq(by, v).maybeSingle()) as { user_id: string; email: string; name: string } | null;
const accessOf = async (user_id: string) => ok(await db.from('cms_access').select('brand,role,active').eq('user_id', user_id)) as { brand: string; role: string; active: boolean }[];
/** Someone who may work on no brand at all cannot log in either. */
async function setLogin(user_id: string) {
  const all = await accessOf(user_id), on = (b: string) => all.some((a) => a.active && (!b || a.brand === b));
  const { error } = await db.auth.admin.updateUserById(user_id, { ban_duration: on('') ? 'none' : '876000h' });
  if (error) throw error;
  // Read only by the version from before brands: keeps it right if that one ever has to come back.
  ok(await db.from('cms_members').update({ active: on('torpenguin') }).eq('user_id', user_id));
}

export const team: Record<string, Action> = {
  async invite(req, b) {
    const m = await member(req, b); adminOnly(m);
    const email = str(b.email, 254).toLowerCase(), name = str(b.name, 80), brand = m.brand;
    if (!EMAIL.test(email) || !name || !ROLES.includes(b.role)) throw new Stop('incomplete');
    const known = await person('email', email);
    if (known) {
      // Has a login from another brand, so the address is proven already.
      const { error } = await db.from('cms_access').insert({ user_id: known.user_id, brand, role: b.role });
      if (error?.code === '23505') throw new Stop('already_member', 409);
      if (error) throw error;
      await setLogin(known.user_id);
      await log(m.name, 'add', `${email} (${b.role})`, brand);
      return { added: true, name: known.name };
    }
    // Opening the emailed link is what proves the address, so an invitation is only ever sent by email.
    if (!MAIL_KEY) throw new Stop('mail_needed');
    const token = await makeLink(m, { email, name, role: b.role, brand });
    if (!await sendLink(email, name, token, BRANDS[brand].name)) {
      ok(await db.from('cms_invites').update({ used_at: now() }).eq('token_hash', await hash(token)));
      throw new Stop('mail_failed', 502);
    }
    await log(m.name, 'invite', `${email} (${b.role})`, brand);
    return {};
  },

  /** Whoever holds this link can log in as that person. So it is only for someone who is an admin everywhere that person works. */
  async reset(req, b) {
    const m = await member(req, b); adminOnly(m);
    const t = await person('user_id', b.user_id), theirs = t ? await accessOf(t.user_id) : [];
    if (!t || !theirs.some((a) => a.brand === m.brand && a.active)) throw new Stop('gone', 404);
    const mine = await accessOf(m.user_id);
    if (!theirs.every((a) => mine.some((x) => x.brand === a.brand && x.active && x.role === 'admin'))) throw new Stop('shared_login', 409);
    const token = await makeLink(m, t);
    await log(m.name, 'reset link', t.email, m.brand);
    return { token };
  },

  /** Role on this brand, or on and off for this brand. Other brands are not touched. */
  async member(req, b) {
    const m = await member(req, b); adminOnly(m);
    if (b.user_id === m.user_id) throw new Stop('not_self');
    const patch: Row = {};
    if (ROLES.includes(b.role)) patch.role = b.role;
    if (typeof b.active === 'boolean') patch.active = b.active;
    if (!Object.keys(patch).length) throw new Stop('incomplete');
    const a = ok(await db.from('cms_access').update(patch).eq('user_id', b.user_id).eq('brand', m.brand).select('user_id,role,active').maybeSingle()) as Row | null;
    if (!a) throw new Stop('gone', 404);
    const t = (await person('user_id', a.user_id))!;
    if ('active' in patch) {
      await setLogin(t.user_id);
      if (!(await accessOf(t.user_id)).some((x) => x.active)) ok(await db.from('cms_invites').update({ used_at: now() }).eq('email', t.email).is('used_at', null));
    }
    await log(m.name, 'member', `${t.email} ${JSON.stringify(patch)}`, m.brand);
    return { member: { ...t, role: a.role, active: a.active } };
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
      const t = await person('email', email);
      if (t && (await accessOf(t.user_id)).some((a) => a.active)) await sendLink(t.email, t.name, await makeLink(null, t, 1));
    })().catch((e) => console.error('forgot', e));
    // Answer first, send after: the time taken does not tell whether the address exists.
    (globalThis as Row).EdgeRuntime?.waitUntil(work);
    return {};
  },

  // Holder of a one-time link: look at it, then set a password with it.
  async peek(_req, b) {
    const i = ok(await db.from('cms_invites').select('email,name').eq('token_hash', await hash(str(b.token, 100))).is('used_at', null).gt('expires_at', now()).maybeSingle());
    if (!i) throw new Stop('bad_link', 404);
    return { invite: i };
  },
  async accept(_req, b) {
    const password = String(b.password ?? '');
    if (password.length < MIN_PASSWORD || password.length > 72) throw new Stop('weak_password');
    // Taking the link and marking it used is one step, so it cannot be used twice.
    const i = ok(await db.from('cms_invites').update({ used_at: now() }).eq('token_hash', await hash(str(b.token, 100))).is('used_at', null).gt('expires_at', now()).select().maybeSingle()) as Row | null;
    if (!i) throw new Stop('bad_link', 404);
    try {
      let t = await person('email', i.email);
      if (t) {
        if (!i.brand && !(await accessOf(t.user_id)).some((a) => a.active)) throw new Stop('bad_link', 404);
        const { error } = await db.auth.admin.updateUserById(t.user_id, { password, email_confirm: true });
        if (error) throw error;
      } else {
        if (!i.brand) throw new Stop('bad_link', 404);
        let { data, error } = await db.auth.admin.createUser({ email: i.email, password, email_confirm: true });
        let id = data?.user?.id;
        if (error) {
          // The address signed up here before without being a member: take that account over with the new password.
          if (error.code !== 'email_exists') throw error;
          const { data: l, error: e2 } = await db.auth.admin.listUsers({ perPage: 1000 });
          if (e2) throw e2;
          id = (l.users as Row[]).find((u) => u.email?.toLowerCase() === i.email)?.id;
          if (!id) throw error;
          const { error: e3 } = await db.auth.admin.updateUserById(id, { password, email_confirm: true });
          if (e3) throw e3;
        }
        t = { user_id: id!, email: i.email, name: i.name };
        ok(await db.from('cms_members').insert(t));
      }
      if (i.brand) {
        // The address is proven now, so any other brand's invitation to it counts too.
        const more = ok(await db.from('cms_invites').update({ used_at: now() }).eq('email', i.email).not('brand', 'is', null).is('used_at', null).gt('expires_at', now()).select('brand,role')) as Row[];
        ok(await db.from('cms_access').upsert([i, ...more].map((x) => ({ user_id: t!.user_id, brand: x.brand, role: x.role })), { onConflict: 'user_id,brand', ignoreDuplicates: true }));
        await setLogin(t.user_id);
      }
    } catch (e) {
      await db.from('cms_invites').update({ used_at: null }).eq('id', i.id); // let them try again
      if ((e as Row)?.code === 'weak_password') throw new Stop('weak_password');
      throw e;
    }
    await log(i.name, 'password set', i.email, i.brand);
    return { email: i.email };
  },
};
