// "ขอไฟล์ฟรี" on torpenguin.com: saves the request, then emails the file link.
// Secret needed: RESEND_API_KEY. Sender domain must be verified in Resend.
// Open to the public, so it only ever sends this fixed message, and it is rate limited.
import { createClient } from 'npm:@supabase/supabase-js@2.47.10';

const FROM = Deno.env.get('MAIL_FROM') ?? 'Torpenguin <hello@mail.torpenguin.com>';
const ORIGINS = ['https://torpenguin-astro-production.up.railway.app', 'https://torpenguin.com', 'https://www.torpenguin.com'];
const TOOLS: Record<string, { title: string; path: string }> = {
  'cost-structure': { title: 'ไฟล์คำนวณต้นทุนร้านอาหาร', path: '/downloads/restaurant-cost-structure-template.xlsx' },
};
const PER_EMAIL_DAY = 3;
const ALL_HOUR = 150;
const EMAIL = /^[^@\s,;<>"]+@[^@\s,;<>"]+\.[^@\s,;<>"]+$/;
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

const mail = (title: string, link: string) => `<!doctype html><html lang="th"><body style="margin:0;background:#f7f5f0;padding:24px 12px;font-family:'IBM Plex Sans Thai',Sarabun,Tahoma,sans-serif;color:#0a0a0a">
<table role="presentation" width="100%" style="max-width:520px;margin:auto;background:#fff;border-radius:14px"><tr><td style="padding:30px 28px">
<p style="margin:0 0 18px;font-weight:700;font-size:18px">torpenguin</p>
<h1 style="margin:0 0 10px;font-size:23px;line-height:1.4">${title}</h1>
<p style="margin:0 0 22px;font-size:16px;line-height:1.7">กรอกรายได้กับต้นทุนเดือนนี้ ไฟล์จะขึ้นสีบอกเองว่าหมวดไหนต้องรีบแก้ เปิดได้ทั้ง Excel และ Google Sheets</p>
<a href="${link}" style="display:inline-block;background:#E9A714;color:#0a0a0a;font-weight:700;font-size:16px;text-decoration:none;border-radius:999px;padding:13px 26px">ดาวน์โหลดไฟล์</a>
<p style="margin:26px 0 0;font-size:13px;line-height:1.7;color:#5c5c63">ได้เมลนี้เพราะมีคนกรอกอีเมลนี้ขอไฟล์ที่เว็บ Torpenguin และยินดีรับข่าวสาร ถ้าไม่ใช่คุณ หรือไม่อยากรับข่าวแล้ว ตอบกลับเมลนี้ว่า ยกเลิก</p>
</td></tr></table></body></html>`;

Deno.serve(async (req) => {
  const origin = req.headers.get('origin') ?? '';
  const allowed = ORIGINS.includes(origin);
  const headers = { 'content-type': 'application/json', vary: 'Origin', ...(allowed ? { 'access-control-allow-origin': origin, 'access-control-allow-headers': 'apikey, content-type, prefer', 'access-control-allow-methods': 'POST' } : {}) };
  const reply = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (req.method !== 'POST' || !allowed) return reply({ error: 'forbidden' }, 403);
  try {
    const b = await req.json();
    const s = (v: unknown, n: number) => String(v ?? '').trim().slice(0, n);
    const email = s(b.email, 254).toLowerCase(), name = s(b.name, 120), province = s(b.province, 160);
    const tool = Object.hasOwn(TOOLS, b.tool) ? TOOLS[b.tool] : null;
    if (!tool || !EMAIL.test(email) || !name || !province || b.consent !== true || !['own', 'plan'].includes(b.stage)) return reply({ error: 'incomplete' }, 400);

    const since = (h: number) => new Date(Date.now() - h * 3600e3).toISOString();
    const count = (q: PromiseLike<{ count: number | null; error: unknown }>) => q.then((r) => { if (r.error) throw r.error; return r.count ?? 0; });
    const base = () => db.from('site_leads').select('id', { count: 'exact', head: true }).eq('site', 'torpenguin').eq('kind', 'tool');
    if (await count(base().eq('email', email).gte('created_at', since(24))) >= PER_EMAIL_DAY) return reply({ error: 'too_many' }, 429);
    const busy = await count(base().gte('created_at', since(1))) >= ALL_HOUR;

    const { error } = await db.from('site_leads').insert({ site: 'torpenguin', kind: 'tool', email, name, company: s(b.business, 160) || null, location: province, role: b.stage, message: b.tool, page: s(b.page, 300) });
    if (error) throw error;
    const { error: dup } = await db.from('newsletter_subscribers').insert({ email, source: `tool:${b.tool}` });
    if (dup && dup.code !== '23505') console.error('newsletter', dup);

    const key = Deno.env.get('RESEND_API_KEY');
    if (!key || busy) { console.error(key ? 'hourly limit reached' : 'RESEND_API_KEY missing'); return reply({ saved: true, sent: false }); }
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: FROM, to: [email], reply_to: 'info@penguinx.co', subject: `${tool.title}ที่ขอไว้`, html: mail(tool.title, origin + tool.path), text: `${tool.title}\n\nดาวน์โหลด: ${origin + tool.path}\n\nไม่อยากรับข่าวแล้ว ตอบกลับเมลนี้ว่า ยกเลิก` }),
    }).catch((e) => { console.error('resend', e); return null; });
    if (r && !r.ok) console.error('resend', r.status, await r.text());
    return reply({ saved: true, sent: !!r?.ok });
  } catch (e) {
    console.error(e);
    return reply({ error: 'server' }, 500);
  }
});
