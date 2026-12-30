// Shared by every part of the back office: database, who is asking, errors.
import { createClient } from 'npm:@supabase/supabase-js@2.47.10';

export const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

export class Stop extends Error { constructor(public code: string, public status = 400) { super(code); } }
export type Row = Record<string, any>;
export type Member = { user_id: string; email: string; name: string; role: string; active: boolean; sites?: string[] | null };

export const str = (v: unknown, n: number) => String(v ?? '').trim().slice(0, n);
export const ok = <T>(r: { data: T; error: any }): T => { if (r.error) throw r.error; return r.data; };
export const hash = async (t: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');
export const log = async (who: string, action: string, detail = '') => { const { error } = await db.from('cms_log').insert({ who, action, detail: detail.slice(0, 300) }); if (error) console.error('log', error); };

/** Which brands someone works on. Admins: all. People who joined before there were four: Torpenguin. */
export const sees = (m: Member, site: string) => m.role === 'admin' || (m.sites ?? ['torpenguin']).includes(site);
/** Who is asking. With `site`, only someone who works on that brand. */
export async function member(req: Request, site?: string): Promise<Member> {
  const jwt = (req.headers.get('authorization') ?? '').replace(/^Bearer /, '');
  const { data } = await db.auth.getUser(jwt);
  if (!data?.user) throw new Stop('login', 401);
  if (!data.user.email_confirmed_at) throw new Stop('unverified', 403);
  const m = ok(await db.from('cms_members').select('*').eq('user_id', data.user.id).maybeSingle()) as Member | null;
  if (!m?.active) throw new Stop('not_member', 403);
  if (site && !sees(m, site)) throw new Stop('not_site', 403);
  return m;
}
export const adminOnly = (m: Member) => { if (m.role !== 'admin') throw new Stop('admin_only', 403); };

export type Action = (req: Request, b: Row) => Promise<unknown>;
export const EMAIL = /^[^@\s,;<>"]+@[^@\s,;<>"]+\.[^@\s,;<>"]+$/;
export const SITE = 'https://torpenguin.com';
export const REPO = 'Torpenguni/torpenguin-astro';
export const WORKFLOW = 'cms-publish.yml';
