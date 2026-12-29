/**
 * ส่งคลังข่าวจากชีต Content Board เข้าหลังบ้าน torpenguin.com/admin/social
 *
 * วิธีติดตั้ง (ครั้งเดียว)
 * 1. ในชีต Content Board เปิด ส่วนขยาย > Apps Script แล้ววางไฟล์นี้
 * 2. การตั้งค่าโปรเจกต์ > คุณสมบัติของสคริปต์ เพิ่ม NEWS_URL (ที่อยู่ edge function cms) และ NEWS_SYNC_KEY (ค่าเดียวกับใน Supabase)
 * 3. เรียก setup หนึ่งครั้งและอนุญาตสิทธิ์ จากนั้นข่าวจะเข้าทุกชั่วโมง
 *
 * สคริปต์เปลี่ยนในชีตที่เดียวคือคอลัมน์สถานะ: BANKED หรือ NEW เป็น "ทีมใช้แล้ว" เมื่อมีคนหยิบข่าว และเปลี่ยนกลับเมื่อคืนข่าว
 * ไม่ใช้ SELECTED เพราะสถานะนั้นสั่งให้ระบบค้นคว้าเริ่มทำงาน
 */
const TAKEN = 'ทีมใช้แล้ว', FREE = ['NEW', 'BANKED'];

function setup() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'sync').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sync').timeBased().everyHours(1).create();
  sync();
}

function sync() {
  const lock = LockService.getScriptLock(); if (!lock.tryLock(1000)) return;
  try {
    const p = PropertiesService.getScriptProperties(), url = p.getProperty('NEWS_URL'), key = p.getProperty('NEWS_SYNC_KEY');
    if (!url || !key) throw new Error('ยังไม่ได้ใส่ NEWS_URL หรือ NEWS_SYNC_KEY');
    const book = SpreadsheetApp.getActive(), board = book.getSheetByName('Board'), last = board.getLastRow(); if (last < 2) return;
    const B = board.getRange(2, 1, last - 1, 16).getValues(), audit = {};
    book.getSheetByName('ตรวจข่าว').getDataRange().getDisplayValues().slice(1).forEach(r => { if (r[0]) audit[r[0]] = r; });
    const day = v => /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '';
    const rows = B.filter(r => r[0] && audit[r[0]]).map(r => { const a = audit[r[0]]; return {
      id: String(r[0]), head: String(r[3]), country: String(r[4]), source: String(r[6]), url: String(r[7]), sum: String(r[8]), hook: String(r[9]), angles: String(r[10]), score: Number(r[11]), note: String(r[14]), kind: String(r[15]),
      verdict: a[2], checks: a[4], date: day(a[5]), until: day(a[7]), open: FREE.concat(TAKEN).includes(String(r[12])) }; });
    let used = [];
    for (let i = 0; i < rows.length; i += 200) {
      const res = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', headers: { 'x-news-key': key }, payload: JSON.stringify({ action: 'news_push', rows: rows.slice(i, i + 200) }), muteHttpExceptions: true });
      if (res.getResponseCode() !== 200) throw new Error('ส่งข่าวไม่สำเร็จ ' + res.getResponseCode() + ' ' + res.getContentText().slice(0, 200));
      used = JSON.parse(res.getContentText()).used;
    }
    const taken = new Set(used);
    B.forEach((r, i) => {
      const now = String(r[12]), want = taken.has(String(r[0])) ? (FREE.includes(now) ? TAKEN : now) : (now === TAKEN ? 'BANKED' : now); if (want === now) return;
      if (String(board.getRange(i + 2, 1).getValue()) === String(r[0])) board.getRange(i + 2, 13).setValue(want);
    });
  } finally { lock.releaseLock(); }
}
