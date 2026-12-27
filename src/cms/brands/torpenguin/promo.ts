// The rotating posters on the homepage.
import { call, row, sitePromo, upload, type Row, type SitePost } from '../../api';
import { isOpen, onTheWay, sentText, type Ctx } from '../../article';
import { ask, h, job, toast } from '../../ui';

const SLUG = '@promo';
type Item = Record<string, any>;

export async function promoView(ctx: Ctx): Promise<{ el: HTMLElement; leave: () => boolean; destroy: () => void }> {
  const site = await sitePromo();
  const asSite = { hash: site.hash } as SitePost;
  let saved: Row | undefined = ctx.rows.find((r) => r.slug === SLUG);
  let items: Item[] = structuredClone(site.data.items);
  let base: string | undefined = site.hash;
  if (isOpen(saved, asSite)) { saved = await row(saved.id); items = structuredClone(saved.data.items); base = undefined; }
  let dirty = false;
  const state = h('span.state', { 'aria-live': 'polite' }, !base ? (saved!.status === 'failed' ? 'ขึ้นเว็บไม่สำเร็จ' : onTheWay(saved!, asSite) ? 'กำลังขึ้นเว็บ' : saved!.status === 'queued' ? 'รอขึ้นเว็บ' : 'ฉบับร่าง') : '');
  const touch = () => { dirty = true; state.textContent = 'ยังไม่ได้บันทึก'; paint(); };
  const box = h('div.posters');

  const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' });
  const shows = (x: Item) => x.active !== false && (!x.showUntil || String(x.showUntil).slice(0, 10) >= today());
  /** Which ones the homepage will really show: the first three that are on and not past their date. */
  const labels: HTMLElement[] = [];
  const paint = () => { let n = 0; items.forEach((x, i) => { const on = shows(x) && n < 3; if (on) n++; labels[i].className = `chip ${on ? 'live' : 'grey'}`; labels[i].textContent = on ? `แสดงอยู่ ลำดับ ${n}` : x.active === false ? 'ปิดไว้' : !shows(x) ? 'เลยวันแล้ว' : 'รอคิว (แสดงได้ 3 รายการ)'; }); };

  const field = (x: Item, key: string, label: string, o: { type?: string; placeholder?: string; help?: string } = {}) => h('label.field', {}, h('span', {}, label),
    h('input', { type: o.type ?? 'text', value: String(x[key] ?? '').slice(0, o.type === 'date' ? 10 : undefined), placeholder: o.placeholder, oninput: (e: Event) => { x[key] = (e.target as HTMLInputElement).value.trim(); touch(); } }), o.help && h('small', {}, o.help));
  const picture = (x: Item) => {
    const wrap = h('div.poster-pic');
    const pick = h<HTMLInputElement>('input', { type: 'file', accept: 'image/*', hidden: true });
    let target = 'poster';
    const show = () => wrap.replaceChildren(
      x.poster || x.image ? h('img', { src: x.poster || x.image, alt: '' }) : h('div.cover-empty', {}, 'ยังไม่มีรูป'),
      h('small', {}, x.poster ? 'โปสเตอร์สำเร็จรูป แสดงเต็มช่อง' : x.image ? 'รูปประกอบ ระบบวางชื่อและรายละเอียดทับให้' : 'ใส่โปสเตอร์สำเร็จรูป หรือรูปประกอบอย่างใดอย่างหนึ่ง'),
      h('div.row', {}, h('button.link', { type: 'button', onclick: () => { target = 'poster'; pick.click(); } }, 'ใส่โปสเตอร์ 1200x800'), h('button.link', { type: 'button', onclick: () => { target = 'image'; pick.click(); } }, 'ใส่รูปประกอบ'),
        x.poster && h('button.link', { type: 'button', onclick: () => { delete x.poster; touch(); show(); } }, 'เอาโปสเตอร์ออก')), pick);
    pick.addEventListener('change', () => { const f = pick.files?.[0]; pick.value = ''; if (f) job(async () => { state.textContent = 'กำลังอัปโหลดรูป'; try { const up = await upload(f); if (target === 'poster' && Math.abs(up.width / up.height - 1.5) > 0.06) toast('รูปนี้ไม่ใช่สัดส่วน 3:2 ขอบบางส่วนจะถูกตัด'); if (target === 'image') delete x.poster; x[target] = up.src; touch(); show(); } finally { if (!dirty) state.textContent = ''; } })(); });
    show();
    return wrap;
  };
  const move = (i: number, by: number) => { const [x] = items.splice(i, 1); items.splice(i + by, 0, x); draw(); touch(); };
  const draw = () => {
    labels.length = 0;
    box.replaceChildren(...items.map((x, i) => {
      const chip = h('span'); labels.push(chip);
      return h('section.poster', {}, picture(x), h('div', {},
        h('div.poster-head', {}, chip,
          h('button.link', { type: 'button', disabled: i === 0, onclick: () => move(i, -1) }, 'เลื่อนขึ้น'), h('button.link', { type: 'button', disabled: i === items.length - 1, onclick: () => move(i, 1) }, 'เลื่อนลง'),
          h('button.link.red', { type: 'button', onclick: () => { items.splice(i, 1); draw(); touch(); } }, 'ลบ')),
        h('div.two', {}, field(x, 'kind', 'ประเภท', { placeholder: 'งานอีเวนต์ / หลักสูตร' }), field(x, 'title', 'ชื่อ')),
        field(x, 'detail', 'วันที่ สถานที่ หรือคำอธิบายสั้น'),
        h('div.two', {}, field(x, 'url', 'ลิงก์', { placeholder: 'https://' }), field(x, 'showUntil', 'แสดงถึงวันที่', { type: 'date', help: 'เว้นว่าง = ไม่มีกำหนด' })),
        h('label.check', {}, h('input', { type: 'checkbox', checked: x.active !== false, onchange: (e: Event) => { x.active = (e.target as HTMLInputElement).checked; touch(); } }), h('span', {}, 'เปิดแสดง'))));
    }));
    paint();
  };
  draw();

  const payload = () => ({ slug: SLUG, data: { items: items.map((x) => ({ ...x, active: x.active !== false })) }, body: '', ...(saved ? { id: saved.id, version: saved.version } : {}), ...(base ? { base_hash: base } : {}) });
  const publish = async () => {
    const yes = await ask('เปลี่ยนโปสเตอร์บนหน้าแรก', { text: 'ทุกคนจะเห็นบน torpenguin.com', ok: 'อัปเดตขึ้นเว็บ' });
    if (!yes) return;
    const { post, instant } = await call<{ post: Row; instant: boolean }>('publish', payload());
    saved = post; base = undefined; dirty = false; state.textContent = 'รอขึ้นเว็บ';
    toast(sentText(instant, 'ส่งแล้ว โปสเตอร์จะเปลี่ยนในราว 5 นาที'), !instant);
  };
  const reset = async () => {
    if (!await ask('ทิ้งฉบับที่แก้ไว้', { text: 'กลับไปใช้โปสเตอร์ชุดที่อยู่บนเว็บตอนนี้', ok: 'ทิ้งฉบับแก้', danger: true })) return;
    await call('discard', { id: saved!.id, version: saved!.version }); dirty = false; ctx.go('/promo');
  };
  const el = h('div', {},
    h('div.list-head', {}, h('h1', {}, 'โปสเตอร์หน้าแรก'), h('div.row', {}, state, h('button.plain', { type: 'button', onclick: () => { items.unshift({ kind: '', title: '', url: '', active: true }); draw(); touch(); } }, 'เพิ่มรายการ'), h('button.primary', { type: 'button', onclick: job(publish) }, 'อัปเดตขึ้นเว็บ'))),
    saved?.status === 'failed' && !base && h('div.warn', {}, h('p', {}, h('b', {}, 'ขึ้นเว็บไม่สำเร็จ '), saved.error === 'conflict' ? 'โปสเตอร์บนเว็บถูกแก้จากที่อื่นไปแล้ว' : saved.error ?? ''), h('div.row', {}, h('button.plain.small', { type: 'button', onclick: job(reset) }, 'เริ่มใหม่จากชุดบนเว็บ'))),
    h('p.count-line', {}, 'หน้าแรกวนแสดง 3 รายการแรกที่เปิดอยู่ รายการละ 15 วินาที'), box);
  const onUnload = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
  addEventListener('beforeunload', onUnload);
  return { el, leave: () => !dirty, destroy: () => removeEventListener('beforeunload', onUnload) };
}
