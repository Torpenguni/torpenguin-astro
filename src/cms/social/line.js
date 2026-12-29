// Work alerts on LINE: each person links their own account once, with a code sent to the LINE Official Account.
export function liner({ h, btn, say, show, api }) {
  let st = null, code = null, wait = false, timer; // code: { code, oa, until }
  const check = async () => { try { st = await api.line(); } catch { /* not worth a message: alerts still go by email */ } };
  const stop = () => { clearInterval(timer); code = null; };
  async function start() {
    if (wait) return; wait = true; show();
    try { const c = await api.lineCode(); code = { ...c, until: Date.now() + c.minutes * 60e3 }; clearInterval(timer); timer = setInterval(watch, 4000); } catch (e) { say(e.message, 8000); }
    wait = false; show();
  }
  async function watch() {
    if (!code) return clearInterval(timer);
    if (Date.now() > code.until) { stop(); say('รหัสหมดอายุแล้ว กดขอใหม่ได้'); return show(); }
    if (document.hidden) return; await check(); if (code && st?.linked) { stop(); say('เชื่อม LINE แล้ว งานใหม่จะแจ้งทาง LINE', 6000); show(); }
  }
  async function off() { try { await api.lineOff(); st.linked = false; say('เลิกเชื่อม LINE แล้ว จะแจ้งทางอีเมลแทน', 6000); } catch (e) { say(e.message); } show(); }
  return {
    load: () => check().then(show),
    pane() {
      if (!st?.on) return null;
      if (st.linked) return h('p.mute.ln', null, 'แจ้งเตือนงานทาง LINE เปิดอยู่ ', h('button.link', { type: 'button', onclick: off }, 'เลิกเชื่อม'));
      if (!code) return h('.note.row.between.ln', null, h('span', null, 'ตอนนี้แจ้งเตือนงานทางอีเมล'), btn(wait ? 'กำลังขอรหัส' : 'รับแจ้งเตือนทาง LINE', start, { off: wait }));
      const id = encodeURIComponent(code.oa);
      return h('.note.ln', null, h('b', null, 'เชื่อม LINE ของคุณ'),
        h('ol', null, h('li', null, 'เพิ่มเพื่อน ', h('a', { href: `https://line.me/R/ti/p/${id}`, target: '_blank', rel: 'noopener' }, code.oa), ' ในแอป LINE'), h('li', null, 'ส่งรหัสนี้ในแชต'), h('li', null, 'รอข้อความตอบกลับว่า เชื่อมแล้ว')),
        h('p.code', { 'aria-label': 'รหัส ' + code.code.split('').join(' ') }, code.code),
        h('.row', null, h('a.btn', { href: `https://line.me/R/oaMessage/${id}/?${code.code}`, target: '_blank', rel: 'noopener' }, 'เปิด LINE พร้อมรหัส (บนมือถือ)'), btn('คัดลอกรหัส', () => navigator.clipboard.writeText(code.code).then(() => say('คัดลอกแล้ว'), () => say('คัดลอกไม่ได้ พิมพ์รหัสตามที่เห็น'))), h('button.link', { type: 'button', onclick: () => { stop(); show(); } }, 'ยกเลิก')),
        h('small.mute', null, `ใช้ได้ ${code.minutes} นาที ครั้งเดียว อย่าส่งให้คนอื่น`));
    },
  };
}
