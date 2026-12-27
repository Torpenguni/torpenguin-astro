// People who signed up or wrote through the brand's site (admins only).
import { call } from './api';
import type { Brand } from './brands';
import { h, toast } from './ui';

type Rec = Record<string, string | null>;
type Set_ = Brand['people'][number];
/** Text typed by strangers: a cell starting with = + - @ would run as a formula in Excel, so it gets a quote in front. */
const cell = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;

export async function peopleView(brand: Brand): Promise<HTMLElement> {
  const data = await call<Record<string, Rec[]>>('people');
  const save = (s: Set_) => {
    const text = [s.cols.map((c) => cell(c[1])), ...data[s.key].map((r) => s.cols.map(([k, , f]) => cell(f ? f(r[k]) : r[k] ?? '')))].map((r) => r.join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff', text], { type: 'text/csv;charset=utf-8' })); // the mark at the front makes Excel read Thai
    h('a', { href: url, download: `${s.file}.csv` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    toast('ดาวน์โหลดแล้ว เปิดได้ใน Excel และ Google Sheets');
  };
  return h('div', {}, h('div.list-head', {}, h('h1', {}, 'รายชื่อ')), h('p.count-line', {}, 'ข้อมูลส่วนบุคคล เห็นเฉพาะแอดมิน และระบบบันทึกทุกครั้งที่เปิดดู'),
    brand.people.map((s) => h('section.people', {},
      h('div.list-head', {}, h('h2', {}, `${s.title} ${data[s.key].length.toLocaleString('th-TH')} คน`), data[s.key].length > 0 && h('button.plain', { type: 'button', onclick: () => save(s) }, 'ดาวน์โหลด CSV')),
      data[s.key].length ? h('div.scroll', {}, h('table', {}, h('thead', {}, h('tr', {}, s.cols.map((c) => h('th', {}, c[1])))), h('tbody', {}, data[s.key].slice(0, 200).map((r) => h('tr', {}, s.cols.map(([k, , f]) => h('td', {}, f ? f(r[k]) : r[k] ?? ''))))))) : h('p.none', {}, s.empty),
      data[s.key].length > 200 && h('small', {}, 'แสดง 200 รายการล่าสุด ดาวน์โหลดเพื่อดูทั้งหมด'))));
}
