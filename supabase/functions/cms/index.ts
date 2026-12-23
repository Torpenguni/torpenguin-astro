// Back office API for torpenguin.com/admin. Checks who is signed in, checks the
// change against core.js, then commits it to GitHub. Railway rebuilds from there.
// Secret needed: GITHUB_TOKEN (fine-grained, this repository only, Contents: read and write).
import { createClient } from '@supabase/supabase-js';
import { UserError, FILES, postPath, slugify, parsePost, buildPost, cleanFile, checkImage, checkPending, isHtml, nowThai } from './core.js';

const REPO = 'Torpenguni/torpenguin-astro';
const ORIGINS = ['https://torpenguin-astro-production.up.railway.app', 'https://torpenguin.com', 'https://www.torpenguin.com'];
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

const toB64 = (s: string) => { const b = new TextEncoder().encode(s); let o = ''; for (let i = 0; i < b.length; i += 8192) o += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(o); };
const fromB64 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), (c) => c.charCodeAt(0)));

async function gh(path: string, body?: unknown, method = body ? 'POST' : 'GET') {
  const token = Deno.env.get('GITHUB_TOKEN');
  if (!token) throw new UserError('ยังไม่ได้ใส่กุญแจ GitHub ในระบบ แจ้งผู้ดูแล', 503);
  return await fetch(`https://api.github.com/repos/${REPO}/${path}`, {
    method, body: body ? JSON.stringify(body) : undefined,
    headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'user-agent': 'torpenguin-cms' },
  });
}
async function ok(r: Response) {
  if (r.ok) return await r.json();
  console.error('github', r.status, await r.text());
  throw new UserError('ติดต่อ GitHub ไม่ได้ ลองใหม่อีกครั้ง', 502);
}
async function read(path: string, ref = 'main') {
  const r = await gh(`contents/${path.split('/').map(encodeURIComponent).join('/')}?ref=${ref}`);
  if (r.status === 404) return null;
  const j = await ok(r);
  return { sha: j.sha as string, text: fromB64(j.content) };
}
const must = <T>(f: T | null): T => { if (!f) throw new UserError('ไม่พบไฟล์นี้', 404); return f; };

type Img = { path: string; sha: string };
/**
 * One commit per save (text file + the images added with it), so the site rebuilds once.
 * `make` gets the file as it stands at the tip of main and returns the new text, or null when the name is taken.
 */
async function commit(path: string, images: Img[], message: string, make: (cur: { sha: string; text: string } | null) => string | null) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const head = (await ok(await gh('git/ref/heads/main'))).object.sha as string;
    const text = make(await read(path, head));
    if (text === null) return null;
    const base = (await ok(await gh(`git/commits/${head}`))).tree.sha;
    const blob = (await ok(await gh('git/blobs', { content: toB64(text), encoding: 'base64' }))).sha as string;
    const entry = (p: string, sha: string) => ({ path: p, mode: '100644', type: 'blob', sha });
    const tree = await ok(await gh('git/trees', { base_tree: base, tree: [entry(path, blob), ...images.map((i) => entry(`public${i.path}`, i.sha))] }));
    const c = await ok(await gh('git/commits', { message, tree: tree.sha, parents: [head] }));
    const r = await gh('git/refs/heads/main', { sha: c.sha, force: false }, 'PATCH');
    if (r.ok) return blob;
    if (r.status !== 422 && r.status !== 409) await ok(r); // someone else committed in between: go round again
  }
  throw new UserError('มีคนบันทึกพร้อมกันหลายคน ลองกดบันทึกอีกครั้ง', 409);
}

// deno-lint-ignore no-explicit-any
async function run(action: string, p: any, me: any, origin: string) {
  const log = (a: string, target: string) => db.from('cms_log').insert({ email: me.email, action: a, target });
  switch (action) {
    case 'me': return { email: me.email, name: me.name, role: me.role };
    case 'post.get': {
      const f = must(await read(postPath(p.id)));
      const { data, body } = parsePost(f.text);
      return { sha: f.sha, data, body, html: isHtml(body) };
    }
    case 'post.save': {
      const images = checkPending(p.images);
      const kind = p.fields?.draft ? 'post.draft' : 'post.publish';
      const now = nowThai();
      if (p.id) {
        const sha = await commit(postPath(p.id), images, `CMS: update ${p.id}`, (cur) => {
          if (must(cur).sha !== p.sha) throw new UserError('มีคนอื่นแก้บทความนี้ก่อนหน้า เปิดใหม่แล้วแก้อีกครั้ง', 409);
          return buildPost(parsePost(cur!.text), p.fields, p.body, now);
        });
        await log(kind, p.id);
        return { id: p.id, sha, updated: now };
      }
      const base = slugify(p.slug || p.fields?.title || '');
      if (!base) throw new UserError('ตั้งชื่อลิงก์ไม่ได้ กรอกชื่อบทความก่อน');
      const text = buildPost(null, p.fields, p.body ?? '');
      for (let n = 1; n < 10; n++) {
        const id = `${base}${n > 1 ? `-${n}` : ''}.md`;
        const sha = await commit(postPath(id), images, `CMS: add ${id}`, (cur) => (cur ? null : text));
        if (sha) { await log(kind, id); return { id, sha, updated: '' }; }
      }
      throw new UserError('ชื่อลิงก์นี้ถูกใช้แล้ว ตั้งชื่ออื่น');
    }
    case 'image.upload': {
      const ext = checkImage(p.data);
      const [y, m] = nowThai().split('-');
      const { sha } = await ok(await gh('git/blobs', { content: p.data, encoding: 'base64' }));
      return { path: `/uploads/${y}/${m}/${crypto.randomUUID().slice(0, 13)}.${ext}`, sha };
    }
    case 'file.get': {
      if (!Object.hasOwn(FILES, p.name)) throw new UserError('ไม่มีข้อมูลชุดนี้', 404);
      const f = must(await read(FILES[p.name as keyof typeof FILES]));
      return { sha: f.sha, data: JSON.parse(f.text) };
    }
    case 'file.save': {
      const clean = cleanFile(p.name, p.data);
      const sha = await commit(FILES[p.name as keyof typeof FILES], checkPending(p.images), `CMS: update ${p.name}`, (cur) => {
        if (must(cur).sha !== p.sha) throw new UserError('มีคนอื่นแก้ก่อนหน้านี้ เปิดใหม่แล้วแก้อีกครั้ง', 409);
        return JSON.stringify(clean, null, 2) + '\n';
      });
      await log('file.save', p.name);
      return { sha };
    }
  }
  if (!action.startsWith('member.')) throw new UserError('ไม่มีคำสั่งนี้', 404);
  if (me.role !== 'admin') throw new UserError('เฉพาะผู้ดูแลเท่านั้น', 403);
  if (action === 'member.list') {
    const { data: members } = await db.from('cms_members').select('user_id,email,name,role').order('created_at');
    const { data: recent } = await db.from('cms_log').select('at,email,action,target').order('id', { ascending: false }).limit(30);
    return { members, recent };
  }
  if (action === 'member.invite') {
    const email = String(p.email ?? '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new UserError('อีเมลไม่ถูกต้อง');
    const role = p.role === 'admin' ? 'admin' : 'editor';
    const { data: existing } = await db.from('cms_members').select('user_id').eq('email', email).maybeSingle();
    const { data, error } = await db.auth.admin.generateLink({ type: existing ? 'recovery' : 'invite', email });
    if (error || !data.user) { console.error('invite', error); throw new UserError('สร้างลิงก์ไม่ได้ อีเมลนี้อาจมีบัญชีอยู่แล้ว', 400); }
    if (!existing) {
      const { error: e } = await db.from('cms_members').insert({ user_id: data.user.id, email, name: String(p.name ?? '').slice(0, 80), role });
      if (e) throw new UserError('เพิ่มสมาชิกไม่ได้', 500);
    }
    await log('member.invite', email);
    return { link: `${origin}/admin#${existing ? 'recovery' : 'invite'}=${data.properties.hashed_token}` };
  }
  if (action === 'member.remove') {
    if (p.user_id === me.user_id) throw new UserError('ลบบัญชีตัวเองไม่ได้');
    const { data: m } = await db.from('cms_members').select('email').eq('user_id', p.user_id).maybeSingle();
    if (!m) throw new UserError('ไม่พบสมาชิก', 404);
    const { error } = await db.auth.admin.deleteUser(p.user_id);
    if (error) throw new UserError('ลบไม่ได้ ลองใหม่อีกครั้ง', 500);
    await log('member.remove', m.email);
    return {};
  }
  throw new UserError('ไม่มีคำสั่งนี้', 404);
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin') ?? '';
  const allowed = ORIGINS.includes(origin);
  const headers = { 'content-type': 'application/json', vary: 'Origin', ...(allowed ? { 'access-control-allow-origin': origin, 'access-control-allow-headers': 'authorization, apikey, content-type', 'access-control-allow-methods': 'POST' } : {}) };
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  const reply = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers });
  try {
    if (req.method !== 'POST' || !allowed) throw new UserError('ไม่อนุญาต', 403);
    const { data: { user } } = await db.auth.getUser((req.headers.get('authorization') ?? '').replace(/^Bearer /, ''));
    if (!user) throw new UserError('หมดเวลาเข้าระบบ เข้าใหม่อีกครั้ง', 401);
    const { data: me } = await db.from('cms_members').select('*').eq('user_id', user.id).maybeSingle();
    if (!me) throw new UserError('บัญชีนี้ยังไม่ได้รับสิทธิ์', 403);
    const { action, ...p } = await req.json();
    return reply(await run(String(action), p, me, origin));
  } catch (e) {
    if (e instanceof UserError) return reply({ error: e.message }, e.status);
    console.error(e);
    return reply({ error: 'ระบบขัดข้อง ลองใหม่อีกครั้ง' }, 500);
  }
});
