// Sending approved posts to Instagram and Facebook: the panel on a post, the line on its card, and the page where an admin picks the accounts.
const NAME = { ig: 'Instagram', fb: 'Facebook' }, OPEN = ['sending', 'unsure', 'queued'];
const local = iso => new Date(iso).toLocaleString('sv-SE', { timeZone: 'Asia/Bangkok' }).replace(' ', 'T').slice(0, 16); // same form as job.when
const SECRETS = 'https://supabase.com/dashboard/project/pqxbieixljqfqjhycmxw/functions/secrets';

export function Queue({ h, say, api, render, job, admin, btn, when, store, shots, took, reload }) {
  let sends = [], asked = false, on = null, linked = [], found = null, busy = '', err = '', at = null, atFor = null;
  const last = (id, slot) => sends.find(s => s.job === id && s.slot === slot);
  const slots = j => ['ig', 'fb'].filter(k => j.ch?.[k] && (k === 'ig' ? j.pages?.length : j.fb));
  const held = id => !!id && sends.some(s => s.job === id && OPEN.includes(s.status));
  const put = s => { sends = [s, ...sends.filter(x => x.id !== s.id)]; };
  const account = k => linked.find(c => c.slot === k);

  async function load() {
    sends = await api.sends();
    if (!asked) try { asked = true; ({ on, linked } = await api.channels()); } catch { /* the version on the server does not know Buffer yet: posting by hand still works */ }
  }

  // ---------- บนงาน
  const text = s => !s ? 'ยังไม่ได้ส่ง' : { sending: 'กำลังส่งเข้าคิว', queued: 'เข้าคิวแล้ว จะโพสต์ ' + when(local(s.due)), sent: 'โพสต์แล้ว', cancelled: 'เอาออกจากคิวแล้ว', failed: 'ส่งไม่สำเร็จ', unsure: 'รอ Buffer ยืนยัน' }[s.status];
  const act = async (name, f) => { if (busy) return; busy = name; render(); try { await f(); } catch (e) { say(e.message, 8000); } busy = ''; await reload(); render(); };
  async function send(list) {
    const j = job(), due = at; if (!at) return say('เลือกวันและเวลาที่จะโพสต์ก่อน');
    if (+new Date(at + ':00+07:00') < Date.now() + 5 * 60e3) return say('เวลาโพสต์ต้องห่างจากตอนนี้อย่างน้อย 5 นาที', 6000);
    await act('send', async () => {
      if (!await store()) return; let bad = 0, version = j.version; const files = {};
      // The pictures are drawn from the post on the screen: get all of them before anything is sent, and stop if another post was opened.
      for (const k of list) files[k] = await shots(k === 'fb');
      if (job() !== j) throw new Error('เปิดงานอื่นระหว่างเตรียมรูป งานเดิมยังไม่ได้ส่ง เปิดแล้วส่งใหม่');
      for (const k of list) { const r = await api.enqueue(j.id, version, k, due, files[k]); version = r.job.version; took(r.job, j); put(r.send); if (r.send.status !== 'queued') bad++; }
      say(bad ? 'มีช่องทางที่ยังไม่เข้าคิว ดูรายละเอียดในงาน' : 'ส่งเข้าคิวแล้ว', 6000);
    });
  }
  function panel() {
    const j = job(), K = slots(j); if (j.status === 'done' && !K.some(k => last(j.id, k))) return null;
    if (atFor !== j.id) { atFor = j.id; at = j.when || ''; }
    const todo = j.status === 'ready' ? K.filter(k => on && account(k) && ![...OPEN, 'sent'].includes(last(j.id, k)?.status)) : [];
    const line = k => { const s = last(j.id, k), a = account(k);
      return h('.q-line', null, h('div', null, h('b', null, NAME[k]), a && h('span.mute', null, ' ' + a.name),
        h('div', { class: s?.status === 'failed' ? 'err' : 'mute' }, !s && !(on && a) ? on ? 'ยังไม่ได้เลือกบัญชี' : 'ยังไม่ได้เชื่อม ต้องโพสต์เอง' : text(s)), s?.error && h('small', null, s.error)),
        s?.status === 'queued' && btn('เอาออกจากคิว', () => act('un' + s.id, async () => { const n = await api.unsend(s.id); put(n); say(n.status === 'cancelled' ? 'เอาออกจากคิวแล้ว' : 'โพสต์ออกไปแล้ว เอาออกไม่ทัน', 6000); }), { off: !!busy }),
        ['unsure', 'sending'].includes(s?.status) && btn('เช็กสถานะ', () => act('ck' + s.id, async () => put(await api.checkSend(s.id))), { off: !!busy }),
        s?.link && h('a.btn', { href: s.link, target: '_blank', rel: 'noopener' }, 'ดูโพสต์')); };
    return h('.queue', null, K.map(line),
      todo.length > 0 && h('.row', { style: 'margin-top:12px' }, h('input', { type: 'datetime-local', id: 'q-at', 'aria-label': 'วันเวลาที่จะโพสต์', value: at, disabled: !!busy, onchange: e => { at = e.target.value; } }),
        btn(busy === 'send' ? 'กำลังส่ง' : todo.length < K.length ? 'ส่ง ' + todo.map(k => NAME[k]).join(' และ ') + ' เข้าคิว' : 'ส่งเข้าคิว', () => send(todo), { pri: 1, off: !!busy })),
      admin() && j.status === 'ready' && !(on && K.every(account)) && h('a', { href: '#channels', style: 'display:inline-block;margin-top:10px' }, 'ตั้งค่าช่องทาง'));
  }
  /** One line per channel on the card, only when there is something to know. */
  const brief = j => ['ready', 'done'].includes(j.status) && slots(j).map(k => [k, last(j.id, k)]).filter(([, s]) => s && s.status !== 'cancelled').map(([k, s]) => h('small' + (s.status === 'failed' ? '.err' : ''), null, NAME[k] + ' ' + { sending: 'กำลังส่ง', unsure: 'รอยืนยัน', queued: 'เข้าคิวแล้ว', sent: 'โพสต์แล้ว', failed: 'ไม่สำเร็จ' }[s.status]));

  // ---------- หน้าช่องทาง
  let looking = false;
  async function look() { if (looking) return; looking = true; err = ''; render(); try { const r = await api.channels(true); on = r.on; linked = r.linked; found = r.found ?? null; } catch (e) { err = e.message; } looking = false; render(); }
  async function choose(k, id) { try { linked = (await api.link(k, id)).linked; say('บันทึกแล้ว'); } catch (e) { say(e.message, 8000); } render(); }
  function page() {
    if (!admin()) return [h('h1', null, 'ช่องทาง'), h('p.mute', null, 'หน้านี้ตั้งค่าได้เฉพาะแอดมิน')];
    if (on !== false && !found && !err && !looking) queueMicrotask(look);
    const a = (t, u) => h('a', { href: u, target: '_blank', rel: 'noopener' }, t), code = t => h('code', null, t);
    const head = [h('h1', null, 'ช่องทาง'), h('p.mute', { style: 'margin-top:6px' }, 'งานที่หัวหน้าทีมอนุมัติแล้วส่งเข้าคิวได้จากหน้างาน Buffer จะโพสต์ลง Instagram และ Facebook ให้ตามเวลา')];
    if (looking || (on === null && !err)) return [...head, h('.empty', { role: 'status' }, 'กำลังเช็กกับ Buffer')];
    if (err) return [...head, h('.note.row.between', { style: 'margin-top:20px' }, err, btn('ลองใหม่', look))];
    if (!on) return [...head, h('section', null, h('h2', null, 'ยังไม่ได้เชื่อม Buffer'), h('ol.set', null,
      h('li', null, 'เข้า ', a('Buffer', 'https://buffer.com'), ' ด้วยบัญชีของบริษัท แล้วเชื่อม Instagram แบบ Business และเพจ Facebook'),
      h('li', null, 'สร้างรหัสที่ ', a('Settings > API', 'https://publish.buffer.com/settings/api'), ' ให้สิทธิ์ ', ...['account:read', 'posts:read', 'posts:write', 'assets:read', 'assets:write'].flatMap((x, i) => [i ? ' ' : '', code(x)])),
      h('li', null, 'ใส่รหัสใน ', a('Supabase', SECRETS), ' ชื่อ ', code('BUFFER_API_KEY'), ' อย่าส่งรหัสในแชตหรืออีเมล'),
      h('li', null, 'กลับมาหน้านี้แล้วกดเช็ก จากนั้นเลือกบัญชี')), btn('เช็กการเชื่อมต่อ', look, { pri: 1 }))];
    const pick = k => { const L = (found ?? []).filter(c => c.slot === k), c = account(k), here = L.find(x => x.id === c?.buffer_id);
      return h('label.f', { style: 'max-width:520px' }, h('b', null, NAME[k]), h('select', { id: 'ch-' + k, onchange: e => choose(k, e.target.value) }, h('option', { value: '', selected: !c }, 'ไม่ส่งเข้าคิว โพสต์เอง'),
        c && !here && h('option', { value: c.buffer_id, selected: true }, c.name + ' (ไม่พบใน Buffer)'), L.map(x => h('option', { value: x.id, selected: x.id === c?.buffer_id, disabled: !x.ok }, x.name + (x.ok ? '' : ' (หลุดการเชื่อมต่อ)')))),
        !L.length && h('small', null, 'ใน Buffer ยังไม่มีบัญชี ' + NAME[k]), c && here && !here.ok && h('small.err', null, 'บัญชีนี้หลุดการเชื่อมต่อ เข้า Buffer แล้วเชื่อมใหม่')); };
    return [...head, h('section', null, h('h2', null, 'เชื่อม Buffer แล้ว เลือกบัญชีของแบรนด์นี้'), pick('ig'), pick('fb'), h('.row', { style: 'margin-top:18px' }, btn('โหลดรายชื่อบัญชีใหม่', look), a('เปิด Buffer', 'https://publish.buffer.com')))];
  }
  return { held, load, panel, brief, page };
}
