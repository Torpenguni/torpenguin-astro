// Approved social posts, on to Instagram and Facebook through Buffer: pick the accounts, put a post in the queue,
// take it out again, and follow what became of it. Every attempt is a line in social_sends.
import { db, member, adminOnly, Stop, str, ok, log, type Action, type Member, type Row } from './core.ts';
import * as buffer from './buffer.ts';

type Slot = 'ig' | 'fb';
const NAME = { ig: 'Instagram', fb: 'Facebook' };
const MAX = { ig: 2200, fb: 5000 };
const OPEN = ['sending', 'unsure', 'queued'];
const MIN = 60e3, SOON = 5 * MIN, YEAR = 365 * 24 * 60 * MIN;
const now = (ms = 0) => new Date(Date.now() + ms).toISOString();
// One brand today. With one back office for every brand, member() also looks at the brand named in the request.
const who: (req: Request, b: Row) => Promise<Member> = member;
const brand = (m: Member): string => (m as Row).brand ?? 'torpenguin';
const slotOf = (v: unknown): Slot => { if (v !== 'ig' && v !== 'fb') throw new Stop('incomplete'); return v; };

/** Buffer counts a line break on Instagram as two. */
export const size = (slot: Slot, t: string) => t.length + (slot === 'ig' ? t.split('\n').length - 1 : 0);

/** A post that is in the queue must stay as it was approved: take it out before changing, moving or deleting it. */
export async function idle(job: string) {
  if (ok(await db.from('social_sends').select('id').eq('job_id', job).in('status', OPEN).limit(1))!.length) throw new Stop('in_queue', 409);
}

const update = async (id: string, patch: Row, from = OPEN) => ok(await db.from('social_sends').update(patch).eq('id', id).in('status', from).select().maybeSingle()) as Row | null;
const jobNote = async (job: string, who: string, action: string, note = '') => { const { error } = await db.from('social_log').insert({ job_id: job, who, action, note }); if (error) console.error('social log', error); };

const SAY: Record<string, string> = {
  buffer_key: 'รหัส Buffer ใช้ไม่ได้ แจ้งแอดมินให้เปลี่ยนรหัส', buffer_busy: 'ใช้ Buffer ครบโควตาแล้ว รอสักพักแล้วส่งใหม่',
  buffer_down: 'ต่อ Buffer ไม่ได้ ลองส่งใหม่', buffer_gone: 'ไม่พบบัญชีนี้ใน Buffer แจ้งแอดมินให้เลือกบัญชีใหม่', bad_photo: 'เปิดรูปที่จะส่งไม่ได้ ลองส่งใหม่',
};
const UNSURE = 'Buffer ไม่ตอบกลับ กำลังเช็กว่าโพสต์เข้าคิวแล้วหรือยัง อย่าเพิ่งส่งซ้ำ';

/** What Buffer says about a post, as our own status. */
function state(p: buffer.Post): Row {
  const s: Row = { buffer_id: p.id, checked_at: now(), error: '' };
  if (p.due) s.due_at = p.due;
  if (p.status === 'sent') return { ...s, status: 'sent', link: p.link };
  if (p.status === 'error') return { ...s, status: 'failed', error: p.error || 'โพสต์ไม่สำเร็จ ดูสาเหตุใน Buffer' };
  return { ...s, status: 'queued', error: p.status === 'draft' || p.status === 'needs_approval' ? 'ค้างรออนุมัติใน Buffer จะยังไม่โพสต์จนกว่าจะกดอนุมัติที่นั่น' : '' };
}

/** Asks Buffer about one line, and closes the post once it is out on every channel it was made for. */
async function check(s: Row): Promise<Row> {
  let patch: Row;
  if (s.buffer_id) {
    try { patch = state(await buffer.read(s.buffer_id)); }
    catch (e) { if (!(e instanceof Stop && e.code === 'buffer_gone')) throw e; patch = { status: 'cancelled', error: 'ถูกลบออกจากคิวใน Buffer', checked_at: now() }; }
  } else {
    const known = new Set((ok(await db.from('social_sends').select('buffer_id').eq('channel_id', s.channel_id).not('buffer_id', 'is', null).eq('due_at', s.due_at)) as Row[]).map((r) => r.buffer_id));
    const [hit, ...extra] = (await buffer.find(s.org_id, s.channel_id, s.text, new Date(s.due_at).toISOString())).filter((p) => !known.has(p.id)).sort((a, b) => +(b.status === 'sent') - +(a.status === 'sent'));
    // The same words at the same second: one request that arrived twice. Keep one.
    for (const p of extra) if (p.status === 'scheduled') await buffer.remove(p.id);
    // Give a slow request ten minutes to show up before calling it lost.
    patch = hit ? state(hit) : Date.now() - +new Date(s.created_at) > 10 * MIN ? { status: 'failed', error: 'โพสต์ไม่ได้เข้าคิว ส่งใหม่ได้', checked_at: now() } : { status: 'unsure', error: UNSURE, checked_at: now() };
  }
  const n = await update(s.id, patch) ?? s;
  if (n.status !== s.status && ['sent', 'failed', 'cancelled'].includes(n.status)) await jobNote(s.job_id, 'Buffer', n.status, `${NAME[s.slot as Slot]} ${n.error}`.trim());
  if (n.status === 'sent') await close(s.job_id);
  return n;
}
async function close(id: string) {
  const j = ok(await db.from('social_jobs').select('data,status,version').eq('id', id).maybeSingle()) as Row | null;
  if (j?.status !== 'ready') return;
  const out = new Set((ok(await db.from('social_sends').select('slot').eq('job_id', id).eq('status', 'sent')) as Row[]).map((r) => r.slot));
  if (!(['ig', 'fb'] as Slot[]).every((k) => !j.data.ch[k] || out.has(k))) return;
  const n = ok(await db.from('social_jobs').update({ status: 'done', version: j.version + 1, updated_by_name: 'Buffer', updated_at: now() }).eq('id', id).eq('status', 'ready').eq('version', j.version).select('id')) as Row[];
  if (n.length) await jobNote(id, 'Buffer', 'done');
}

/** Pictures drawn for this attempt. They are only passed on, so they are removed again whatever happens. */
async function pictures(paths: string[]): Promise<Uint8Array[]> {
  return await Promise.all(paths.map(async (p) => {
    const { data, error } = await db.storage.from('social-media').download(p);
    const b = data && !error ? new Uint8Array(await data.arrayBuffer()) : null;
    if (!b || b[0] !== 0xff || b[1] !== 0xd8) throw new Stop('bad_photo');
    return b;
  }));
}

export const socialQueue: Record<string, Action> = {
  /** Is Buffer switched on, and which accounts are chosen. `look` (admins): also what there is to choose from. */
  async social_channels(req, b) {
    const m = await who(req, b), on = buffer.bufferOn();
    const linked = ok(await db.from('social_channels').select('slot,buffer_id,name').eq('brand', brand(m))) as Row[];
    if (!b.look || !on) return { on, linked };
    adminOnly(m);
    return { on, linked, found: await buffer.channels() };
  },

  async social_link(req, b) {
    const m = await who(req, b); adminOnly(m);
    const slot = slotOf(b.slot), id = str(b.buffer_id, 100);
    if (!id) ok(await db.from('social_channels').delete().eq('brand', brand(m)).eq('slot', slot));
    else {
      const c = (await buffer.channels()).find((x) => x.id === id && x.slot === slot);
      if (!c) throw new Stop('buffer_gone', 404);
      if (!c.ok) throw new Stop('channel_off');
      const { error } = await db.from('social_channels').upsert({ brand: brand(m), slot, buffer_id: c.id, org_id: c.org, name: c.name, updated_by_name: m.name, updated_at: now() });
      if (error) throw error.code === '23505' ? new Stop('channel_used', 409) : error;
    }
    await log(m.name, 'social channel', `${slot} ${id || 'none'}`);
    return { linked: ok(await db.from('social_channels').select('slot,buffer_id,name').eq('brand', brand(m))) };
  },

  /** Puts an approved post in the queue of one channel. The words come from the approved post, never from the request. */
  async social_send(req, b) {
    const m = await who(req, b), slot = slotOf(b.slot);
    if (!/^[0-9a-f-]{36}$/.test(String(b.id))) throw new Stop('gone', 404);
    const r = ok(await db.from('social_jobs').select('*').eq('id', b.id).maybeSingle()) as Row | null;
    if (!r || ((r.brand ?? brand(m)) !== brand(m))) throw new Stop('gone', 404);
    const paths: string[] = Array.isArray(b.images) ? b.images : [];
    const mine = new RegExp(`^out/${r.id}/[\\w-]{8,64}/\\d{1,2}\\.jpg$`);
    if (!paths.length || paths.length > 10 || paths.some((p) => typeof p !== 'string' || !mine.test(p))) throw new Stop('bad_photo');
    try {
      if (!buffer.bufferOn()) throw new Stop('buffer_off', 503);
      if (r.status !== 'ready') throw new Stop('not_ready', 409);
      if (!r.data.ch[slot]) throw new Stop('incomplete');
      const at = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(b.at) ? new Date(`${b.at}:00+07:00`) : null;
      if (!at || isNaN(+at)) throw new Stop('no_time');
      if (+at < Date.now() + SOON || +at > Date.now() + YEAR) throw new Stop('bad_time');
      const text = String((slot === 'ig' ? r.data.cap : r.data.fcap) ?? '').trim();
      if (!text) throw new Stop('incomplete');
      if (size(slot, text) > MAX[slot]) throw new Stop('long_caption');
      const c = ok(await db.from('social_channels').select('*').eq('brand', brand(m)).eq('slot', slot).maybeSingle()) as Row | null;
      if (!c) throw new Stop('no_channel');
      const before = ok(await db.from('social_sends').select('id,buffer_id').eq('job_id', r.id).eq('slot', slot).eq('status', 'failed').not('buffer_id', 'is', null)) as Row[];

      const due = at.toISOString();
      const ins = await db.from('social_sends').insert({ job_id: r.id, slot, channel_id: c.buffer_id, org_id: c.org_id, text, due_at: due, by_name: m.name }).select().single();
      if (ins.error) throw ins.error.code === '23505' ? new Stop('in_queue', 409) : ins.error;
      const s = ins.data as Row;
      // From here the post is held. If someone changed it in between, its version moved on and nothing is sent.
      const j = ok(await db.from('social_jobs').update({ data: { ...r.data, when: b.at }, post_at: due, version: r.version + 1, updated_by_name: m.name, updated_at: now() }).eq('id', r.id).eq('version', Number(b.version)).eq('status', 'ready').select().maybeSingle()) as Row | null;
      if (!j) { ok(await db.from('social_sends').delete().eq('id', s.id)); throw new Stop('changed_job', 409); }

      let patch: Row;
      try {
        // An earlier attempt that Buffer still holds as failed could be retried there: take it away first.
        for (const o of before) await buffer.remove(o.buffer_id).catch((e) => { if (e instanceof buffer.Unsure) throw new Stop('buffer_down', 502); if (!(e instanceof buffer.Refused)) throw e; });
        const files = await pictures(paths), assets: string[] = [];
        for (let i = 0; i < files.length; i += 3) assets.push(...await Promise.all(files.slice(i, i + 3).map((f, k) => buffer.upload(c.org_id, `torpenguin-${slot}-${i + k + 1}.jpg`, f))));
        patch = state(await buffer.create(c.buffer_id, slot, text, due, assets));
      } catch (e) {
        if (e instanceof buffer.Unsure) patch = { status: 'unsure', error: UNSURE };
        else if (e instanceof buffer.Refused) patch = { status: 'failed', error: `Buffer ไม่รับ: ${e.message}` };
        else { if (!(e instanceof Stop)) console.error('send', e); patch = { status: 'failed', error: (e instanceof Stop && SAY[e.code]) || 'ส่งไม่สำเร็จ ลองใหม่ ถ้ายังไม่ได้แจ้งแอดมิน' }; }
      }
      const n = await update(s.id, patch) ?? s;
      await jobNote(r.id, m.name, n.status, `${NAME[slot]} ${n.error}`.trim());
      return { job: j, send: n };
    } finally {
      const { error } = await db.storage.from('social-media').remove(paths); if (error) console.error('remove', error);
    }
  },

  /** Out of the queue again. Too late once it is posted: then the answer says so. */
  async social_unsend(req, b) {
    const m = await who(req, b), s = await line(m, b.id);
    if (s.status !== 'queued') throw new Stop(s.status === 'sent' ? 'already_sent' : 'changed_job', 409);
    const p = await check(s);
    if (p.status !== 'queued') return { send: p };
    try { await buffer.remove(s.buffer_id); }
    catch (e) { if (e instanceof buffer.Unsure || e instanceof buffer.Refused) throw new Stop('not_cancelled', 502); throw e; }
    const n = await update(s.id, { status: 'cancelled', error: '', checked_at: now() }) ?? s;
    await jobNote(s.job_id, m.name, 'cancelled', NAME[s.slot as Slot]);
    return { send: n };
  },

  /** Asks Buffer now, for someone who does not want to wait for the timer. */
  async social_check(req, b) {
    const m = await who(req, b), s = await line(m, b.id);
    if (!OPEN.includes(s.status) || (s.status === 'sending' && Date.now() - +new Date(s.created_at) < SOON)) return { send: s };
    return { send: await check(s) };
  },

  // Called every 5 minutes by the database (supabase/migrations/20261229_social_queue_timer.sql). Anyone may call it:
  // it only asks about posts that are due, and about each at most once in 4 minutes, or once an hour when it is late.
  async social_tick() {
    if (!buffer.bufferOn()) return { checked: 0 };
    const open = ok(await db.from('social_sends').select('*').in('status', OPEN).gt('due_at', now(-3 * 24 * 60 * MIN)).order('checked_at', { ascending: true, nullsFirst: true }).limit(100)) as Row[];
    const t = Date.now(), age = (v: string | null) => v ? t - +new Date(v) : Infinity;
    const due = open.filter((s) => s.status === 'queued' ? +new Date(s.due_at) <= t && age(s.checked_at) > (t - +new Date(s.due_at) < 60 * MIN ? 4 : 55) * MIN : age(s.created_at) > SOON && age(s.checked_at) > 4 * MIN).slice(0, 10);
    let checked = 0;
    for (const s of due) {
      // Marked as asked before asking, so two timers at once do not both ask.
      const q = db.from('social_sends').update({ checked_at: now() }).eq('id', s.id).in('status', OPEN);
      if (!(ok(await (s.checked_at ? q.eq('checked_at', s.checked_at) : q.is('checked_at', null)).select('id')) as Row[]).length) continue;
      try { await check(s); checked++; } catch (e) { console.error('tick', e instanceof Stop ? e.code : e); if (e instanceof Stop && ['buffer_busy', 'buffer_key'].includes(e.code)) break; }
    }
    return { checked };
  },
};
async function line(m: Member, id: unknown): Promise<Row> {
  if (!/^[0-9a-f-]{36}$/.test(String(id))) throw new Stop('gone', 404);
  const s = ok(await db.from('social_sends').select('*, social_jobs(*)').eq('id', id).maybeSingle()) as Row | null;
  if (!s || (s.social_jobs.brand ?? brand(m)) !== brand(m)) throw new Stop('gone', 404);
  const { social_jobs: _, ...rest } = s;
  return rest;
}
