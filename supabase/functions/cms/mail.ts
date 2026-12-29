// Emails: one-time links, and alerts for people without LINE. Needs the secret RESEND_API_KEY and a sender (MAIL_FROM) on a domain verified in Resend.
import { SITE } from './core.ts';

export const MAIL_KEY = Deno.env.get('RESEND_API_KEY');
const MAIL_FROM = Deno.env.get('MAIL_FROM') ?? 'Torpenguin <info@torpenguin.com>';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export async function sendLink(to: string, name: string, token: string, kind: 'invite' | 'reset') {
  if (!MAIL_KEY) return false;
  const link = `${SITE}/admin#invite=${token}`;
  const c = kind === 'invite'
    ? { subject: 'เข้าใช้หลังบ้าน Torpenguin', lead: 'คุณได้รับสิทธิ์เข้าหลังบ้านเว็บ Torpenguin กดปุ่มเพื่อยืนยันอีเมลและตั้งรหัสผ่าน', button: 'ยืนยันอีเมลและตั้งรหัสผ่าน', foot: 'ลิงก์ใช้ได้ครั้งเดียว ภายใน 7 วัน ถ้าไม่ได้ทำงานกับ Torpenguin ไม่ต้องทำอะไร' }
    : { subject: 'ตั้งรหัสผ่านใหม่ หลังบ้าน Torpenguin', lead: 'มีการขอตั้งรหัสผ่านใหม่ของบัญชีนี้ กดปุ่มเพื่อยืนยันว่าเป็นคุณ แล้วตั้งรหัสใหม่', button: 'ยืนยันและตั้งรหัสใหม่', foot: 'ลิงก์ใช้ได้ครั้งเดียว ภายใน 1 ชั่วโมง ถ้าไม่ได้เป็นคนขอ ไม่ต้องทำอะไร รหัสเดิมยังใช้ได้' };
  return await send(to, name, { ...c, link });
}

/** One of the alerts in line.ts, for people without LINE. */
export const sendNote = async (to: string, name: string, n: { subject: string; lead: string; about: string; more?: string; link: string; button: string }) =>
  !!MAIL_KEY && await send(to, name, { ...n, lead: `${n.lead}\n“${n.about}”${n.more ? `\n\n${n.more}` : ''}`, foot: 'อยากให้แจ้งทาง LINE แทนอีเมล เปิดหลังบ้าน > โพสต์โซเชียล > งานทั้งหมด แล้วกด "รับแจ้งเตือนทาง LINE"' });

async function send(to: string, name: string, c: { subject: string; lead: string; button: string; foot: string; link: string }) {
  const html = `<!doctype html><html lang="th"><body style="margin:0;background:#f4f4f5;padding:24px 12px;font-family:'IBM Plex Sans Thai',Sarabun,Tahoma,sans-serif;color:#0a0a0a"><table role="presentation" width="100%" style="max-width:500px;margin:auto;background:#fff;border-radius:10px"><tr><td style="padding:28px"><p style="margin:0 0 18px;font-weight:700;font-size:18px">torpenguin</p><p style="margin:0 0 8px;font-size:16px;line-height:1.7">สวัสดี ${esc(name)}</p><p style="margin:0 0 22px;font-size:16px;line-height:1.7">${esc(c.lead).replace(/\n/g, '<br>')}</p><a href="${esc(c.link)}" style="display:inline-block;background:#E9A714;color:#0a0a0a;font-weight:700;font-size:16px;text-decoration:none;border-radius:6px;padding:12px 22px">${c.button}</a><p style="margin:24px 0 0;font-size:13px;line-height:1.7;color:#5c5c63">${c.foot}</p></td></tr></table></body></html>`;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { authorization: `Bearer ${MAIL_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: MAIL_FROM, to: [to], subject: c.subject.replace(/\s+/g, ' '), html, text: `สวัสดี ${name}\n\n${c.lead}\n${c.link}\n\n${c.foot}` }),
  }).catch((e) => { console.error('resend', String(e)); return null; });
  if (r && !r.ok) console.error('resend', r.status, await r.text());
  return !!r?.ok;
}
