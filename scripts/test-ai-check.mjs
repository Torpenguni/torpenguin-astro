// node scripts/test-ai-check.mjs — the checks that keep an AI draft honest (supabase/functions/cms/ai-check.ts).
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const { outputFiles } = await build({ entryPoints: ['supabase/functions/cms/ai-check.ts'], bundle: true, format: 'esm', write: false });
const { numbers, newNumbers, isQuoted, onlyLinks } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);

assert.deepEqual(numbers('ขายได้ 1 ล้าน ซื้อ 300,000 บาท ๓๕%').map((n) => n.value), [1e6, 3e5, 35]);
const source = 'จ่ายออกไป 300,000 บาทแล้วได้ยอดขาย 1 ล้านบาท Food cost 35 -45% เปิดมา 35 ปี';
assert.deepEqual(newNumbers('ซื้อ 3 แสนบาท ขายได้ 1,000,000 บาท อยู่ที่ 35% มี 3 วิธี', source), []);
assert.equal(newNumbers('มีร้านปิดไป 80% ใน 12 เดือน และอีก 80%', source).length, 2);
assert.deepEqual(newNumbers('[อ่านต่อ](/cost-profit/5-numbers-2569)', source), []);
assert.ok(isQuoted('เราจะไม่จัดการตามความรู้สึก', 'ธุรกิจ มันต้องมีการจัดการ เราจะไม่จัดการ ตามความรู้สึกนะครับ'));
assert.ok(!isQuoted('ร้านอาหารต้องมีครัวกลางเสมอ', source));
assert.ok(!isQuoted('35 ปี', source)); // too short to prove anything
assert.equal(onlyLinks('ดู [นี่](/a/b) และ [นั่น](https://x.com) ![รูป](/p.png)', ['/a/b']), 'ดู [นี่](/a/b) และ นั่น ');
console.log('ai-check ok');
