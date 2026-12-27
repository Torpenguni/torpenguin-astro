// The preview window: a whole page as readers will see it, on a phone or a computer.
import { h } from './ui';

/** Shows the page. With `next`, it asks to go on (before publishing) and answers true or false. */
export async function showPage(html: string, next?: string): Promise<boolean> {
  return new Promise((done) => {
    // A frame of its own, without scripts and cut off from the back office: nothing in the text can reach the login.
    const frame = h<HTMLIFrameElement>('iframe', { title: 'ตัวอย่างบทความ', sandbox: 'allow-popups allow-popups-to-escape-sandbox' });
    frame.srcdoc = html;
    const stage = h('div.pre-stage.phone', {}, frame);
    const sizes = [['phone', 'มือถือ'], ['wide', 'คอม']].map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(k === 'phone'), onclick: (e: Event) => { stage.className = `pre-stage ${k}`; sizes.forEach((s) => s.setAttribute('aria-pressed', String(s === e.currentTarget))); } }, l));
    let go = false;
    const d = h<HTMLDialogElement>('dialog.pre-dialog', { onclose: () => { d.remove(); done(go); }, 'aria-label': 'ตัวอย่างบทความ' },
      h('div.pre-head', {}, h('div.tabs', {}, sizes), h('small', {}, next ? 'ดูให้ครบก่อนไปต่อ' : 'ยังไม่ขึ้นเว็บ'),
        h('span.row', {}, h('button.plain', { type: 'button', onclick: () => d.close() }, next ? 'กลับไปแก้' : 'ปิด'), next && h('button.primary', { type: 'button', onclick: () => { go = true; d.close(); } }, next))), stage);
    document.body.append(d);
    d.showModal();
  });
}
