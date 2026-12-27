// Shared by every part of the back office: database, who is asking, errors.
import { createClient } from 'npm:@supabase/supabase-js@2.47.10';
import { brandOf } from './brands.ts';

export const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

export class Stop extends Error { constructor(public code: string, public status = 400) { super(code); } }
export type Row = Record<string, any>;
/** The person asking, and what they are on the brand they are working on. */
export type Member = { user_id: string; email: string; name: string; brand: string; role: string };

export const str = (v: unknown, n: number) => String(v ?? '').trim().slice(0, n);
export const ok = <T>(r: { data: T; error: any }): T => { if (r.error) throw r.error; return r.data; };
export const hash = async (t: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');
export const log = async (who: string, action: string, detail = '', brand: string | null = null) => { const { error } = await db.from('cms_log').insert({ who, action, detail: detail.slice(0, 300), brand }); if (error) console.error('log', error); };

/** Checks the login, the e-mail and the role on the brand named in the request. */
export async function member(req: Request, b: Row): Promise<Member> {
  const brand = brandOf(b.brand);
  const jwt = (req.headers.get('authorization') ?? '').replace(/^Bearer /, '');
  const { data } = await db.auth.getUser(jwt);
  if (!data?.user) throw new Stop('login', 401);
  if (!data.user.email_confirmed_at) throw new Stop('unverified', 403);
  const a = ok(await db.from('cms_access').select('role,cms_members(email,name)').eq('user_id', data.user.id).eq('brand', brand).eq('active', true).maybeSingle()) as Row | null;
  if (!a) throw new Stop('not_member', 403);
  return { user_id: data.user.id, email: a.cms_members.email, name: a.cms_members.name, brand, role: a.role };
}
export const adminOnly = (m: Member) => { if (m.role !== 'admin') throw new Stop('admin_only', 403); };

export type Action = (req: Request, b: Row) => Promise<unknown>;
export const EMAIL = /^[^@\s,;<>"]+@[^@\s,;<>"]+\.[^@\s,;<>"]+$/;
/** The back office itself. */
export const HOME = 'https://torpenguin.com';
export const WORKFLOW = 'cms-publish.yml';
