// Work alerts: LINE for members who linked their account, email for everyone else and whenever LINE fails.
// Needs the secrets LINE_CHANNEL_ID and LINE_CHANNEL_SECRET (LINE Official Account Manager > Settings > Messaging API).
import { db, member, Stop, str, ok, hash, SITE, sees, type Action, type Member, type Row } from './core.ts';
import { sendNote } from './mail.ts';
import { LOOKS, isSite } from './sites.ts';

const API = Deno.env.get('LINE_BASE_URL') ?? 'https://api.line.me';
const ID = (Deno.env.get('LINE_CHANNEL_ID') ?? '').trim(), SECRET = (Deno.env.get('LINE_CHANNEL_SECRET') ?? '').trim();
const ON = !!(ID && SECRET);
const MINUTES = 15; // how long a code works
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // none that look alike
const CODE = new RegExp(`(?:^|\\s)([${LETTERS}]{8})$`);

// ---------- talking to LINE
let key: { t: string; until: number } | null = null;
/** A short-lived token, so there is no long-lived one to store or leak. */
async function token() {
  if (key && key.until > Date.now()) return key.t;
  const r = await fetch(`${API}/oauth2/v3/token`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'client_credentials', client_id: ID, client_secret: SECRET }), signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`line token ${r.status} ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  key = { t: j.access_token, until: Date.now() + (Number(j.expires_in) - 60) * 1000 };
  return key.t;
}
async function line(path: string, body?: Row, headers: Record<string, string> = {}): Promise<Row> {
  const r = await fetch(API + path, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${await token()}`, 'content-type': 'application/json', ...headers }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(8000) });
  if (r.status === 401) key = null;
  if (!r.ok) throw new Error(`line ${path} ${r.status} ${(await r.text()).slice(0, 200)}`);
  return await r.json().catch(() => ({}));
}
let oa = '';
/** The account's own @name, to link to it. */
const account = async () => (oa ||= str((await line('/v2/bot/info')).basicId, 40));

// ---------- alerts
type Note = { subject: string; lead: string; about: string; more?: string; link: string; button: string };
async function tell(to: Member, n: Note) {
  const l = ON ? ok(await db.from('cms_line').select('line_id').eq('user_id', to.user_id).maybeSingle()) as Row | null : null;
  if (l) {
    const text = [n.lead, `“${n.about}”`, n.more, `${n.button}\n${n.link}`].filter(Boolean).join('\n\n');
    try { await line('/v2/bot/message/push', { to: l.line_id, messages: [{ type: 'text', text }] }, { 'x-line-retry-key': crypto.randomUUID() }); return; } catch (e) { console.error(String(e)); } // e.g. this month's free messages are used up
  }
  if (!await sendNote(to.email, to.name, n)) console.error('alert not delivered', to.user_id);
}

const title = (d: Row) => {
  const t = [d.pages?.[0]?.t, d.fb?.t, d.pages?.[0]?.q, d.brief].find((x) => typeof x === 'string' && x.trim()) ?? '';
  const s = t.replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
  return s.length > 80 ? s.slice(0, 79) + '…' : s;
};
/** Who hears about a step: leads when a post is sent to them (admins if there is no lead), its writer when it comes back or is approved. Never the person who did it. */
export async function announce(by: Member, r: Row, step: string) {
  if (!['submit', 'back', 'approve'].includes(step)) return;
  const all = ok(await db.from('cms_members').select('*').eq('active', true)) as Member[], others = all.filter((m) => m.user_id !== by.user_id && sees(m, r.site));
  const brand = isSite(r.site) ? LOOKS[r.site].n : 'Torpenguin';
  const leads = others.filter((m) => m.role === 'lead' && m.user_id !== r.created_by);
  const to = step === 'submit' ? (leads.length ? leads : others.filter((m) => m.role === 'admin')) : others.filter((m) => m.user_id === r.created_by);
  const about = title(r.data), link = `${SITE}/admin/social?job=${r.id}&openExternalBrowser=1`; // LINE's own browser has no login
  const n: Note = step === 'submit' ? { subject: `${brand} รอตรวจ: ${about}`, lead: `${by.name} ส่งโพสต์ ${brand} มาให้ตรวจ`, about, link, button: 'เปิดตรวจ' }
    : step === 'back' ? { subject: `${brand} ให้แก้: ${about}`, lead: `${by.name} ส่งโพสต์ ${brand} กลับมาให้แก้`, about, more: `ให้แก้: ${r.note}`, link, button: 'เปิดแก้' }
    : { subject: `${brand} อนุมัติแล้ว: ${about}`, lead: `${by.name} อนุมัติโพสต์ ${brand} แล้ว ดาวน์โหลดไปโพสต์ได้`, about, link, button: 'เปิดโพสต์' };
  await Promise.all(to.map((m) => tell(m, n).catch((e) => console.error('alert', String(e)))));
}

// ---------- messages people send to the account
const bytes = (s: string) => new TextEncoder().encode(s);
async function signed(raw: string, sig: string) {
  try {
    const k = await crypto.subtle.importKey('raw', bytes(SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    return await crypto.subtle.verify('HMAC', k, Uint8Array.from(atob(sig), (c) => c.charCodeAt(0)), bytes(raw));
  } catch { return false; }
}
async function heard(e: Row) {
  const id = e.source?.type === 'user' ? str(e.source.userId, 60) : '';
  if (!id) return;
  if (e.type === 'unfollow') { ok(await db.from('cms_line').delete().eq('line_id', id)); return; } // blocked us: back to email
  const answer = (text: string) => line('/v2/bot/message/reply', { replyToken: e.replyToken, messages: [{ type: 'text', text }] }).catch((x) => console.error(String(x)));
  const how = 'บัญชีนี้ใช้แจ้งเตือนงานในทีม Torpenguin\nถ้าอยู่ในทีม เปิดหลังบ้าน > โพสต์โซเชียล > งานทั้งหมด กด "รับแจ้งเตือนทาง LINE" แล้วส่งรหัสที่ได้มาที่นี่';
  if (e.type === 'follow') return void await answer(how);
  if (e.type !== 'message' || e.message?.type !== 'text') return;
  const code = str(e.message.text, 200).toUpperCase().match(CODE)?.[1];
  const mine = async () => { const l = ok(await db.from('cms_line').select('user_id').eq('line_id', id).maybeSingle()) as Row | null; return !!l; };
  if (!code) return void await answer(await mine() ? 'บัญชีนี้ส่งแจ้งเตือนอย่างเดียว ตอบกลับหรือแก้งานได้ในหลังบ้าน' : how);
  // Taking the code and removing it is one step, so it cannot be used twice.
  const c = ok(await db.from('cms_line_codes').delete().eq('code_hash', await hash(code)).gt('expires_at', new Date().toISOString()).select('user_id').maybeSingle()) as Row | null;
  if (!c) return void await answer(await mine() ? 'LINE นี้เชื่อมกับหลังบ้านไว้แล้ว' : 'รหัสนี้หมดอายุหรือไม่ถูกต้อง ขอรหัสใหม่ในหลังบ้านแล้วส่งมาอีกครั้ง');
  const m = ok(await db.from('cms_members').select('*').eq('user_id', c.user_id).maybeSingle()) as Member | null;
  if (!m?.active) return;
  ok(await db.from('cms_line').delete().eq('line_id', id)); // one LINE account, one member
  ok(await db.from('cms_line').upsert({ user_id: m.user_id, line_id: id, linked_at: new Date().toISOString() }));
  await answer(`เชื่อมแล้ว ${m.name}\nมีงานรอตรวจ งานถูกส่งกลับ หรืองานได้รับอนุมัติ จะแจ้งที่นี่`);
}
/** What LINE calls. Anything not signed with our secret is turned away. */
export async function webhook(req: Request): Promise<Response> {
  const raw = await req.text();
  if (!ON || !await signed(raw, req.headers.get('x-line-signature') ?? '')) return new Response('forbidden', { status: 403 });
  for (const e of (JSON.parse(raw).events ?? []) as Row[]) await heard(e).catch((x) => console.error('line event', x));
  return new Response('ok');
}

// ---------- the back office
export const lineActions: Record<string, Action> = {
  async line_status(req) {
    const m = await member(req);
    if (!ON) return { on: false, linked: false };
    return { on: true, linked: !!ok(await db.from('cms_line').select('user_id').eq('user_id', m.user_id).maybeSingle()) };
  },
  async line_code(req) {
    const m = await member(req);
    if (!ON) throw new Stop('line_off', 503);
    let name: string; try { name = await account(); } catch (e) { console.error(String(e)); throw new Stop('line_key', 502); }
    const code = [...crypto.getRandomValues(new Uint32Array(8))].map((n) => LETTERS[n % LETTERS.length]).join('');
    ok(await db.from('cms_line_codes').upsert({ user_id: m.user_id, code_hash: await hash(code), expires_at: new Date(Date.now() + MINUTES * 60e3).toISOString() }));
    return { code, minutes: MINUTES, oa: name };
  },
  async line_unlink(req) {
    const m = await member(req);
    ok(await db.from('cms_line').delete().eq('user_id', m.user_id));
    return {};
  },
};
