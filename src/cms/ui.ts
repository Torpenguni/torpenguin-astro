type Child = Node | string | null | undefined | false | Child[];
/** Small element builder: h('button.primary', { onclick }, 'บันทึก') */
export function h<T extends HTMLElement = HTMLElement>(spec: string, props: Record<string, any> = {}, ...kids: Child[]): T {
  const [tag, ...cls] = spec.split('.');
  const el = document.createElement(tag || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && k !== 'list' && typeof v !== 'object') (el as any)[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  const add = (c: Child) => { if (Array.isArray(c)) c.forEach(add); else if (c !== null && c !== undefined && c !== false) el.append(c); };
  add(kids);
  return el as T;
}

let timer = 0;
export function toast(text: string, bad = false) {
  document.querySelector('.toast')?.remove();
  document.body.append(h(`div.toast${bad ? '.bad' : ''}`, { role: bad ? 'alert' : 'status' }, text));
  clearTimeout(timer);
  timer = window.setTimeout(() => document.querySelector('.toast')?.remove(), bad ? 8000 : 4000);
}

/** Runs a button's job: the button is off while it runs, and a failure is shown in words. */
export const job = (fn: () => Promise<unknown>) => async (e?: Event) => {
  e?.preventDefault();
  const b = (e as SubmitEvent)?.submitter ?? (e?.currentTarget as HTMLElement | null);
  document.querySelector('.toast')?.remove();
  if (b instanceof HTMLButtonElement) b.disabled = true;
  try { await fn(); } catch (x) { toast((x as Error).message, true); } finally { if (b instanceof HTMLButtonElement) b.disabled = false; }
};

export interface Ask { name: string; label: string; value?: string; type?: string; placeholder?: string; options?: [string, string][]; required?: boolean; /** Several may be ticked. The answer is the values with spaces between. */ checks?: [string, string][] }
/** A dialog with a few fields. Gives the values, or null when closed. */
export function ask(title: string, opts: { text?: Child; fields?: Ask[]; ok?: string; danger?: boolean; cancel?: string | false }): Promise<Record<string, string> | null> {
  return new Promise((done) => {
    const inputs = (opts.fields ?? []).map((f) => {
      if (f.checks) { const on = new Set((f.value ?? '').split(' ')); return h('fieldset.field.checks', {}, h('legend', {}, f.label), f.checks.map(([v, l]) => h('label', {}, h('input', { type: 'checkbox', name: f.name, value: v, checked: on.has(v) }), l))); }
      const input = f.options
        ? h<HTMLSelectElement>('select', { name: f.name }, f.options.map(([v, l]) => h('option', { value: v, selected: v === f.value }, l)))
        : h<HTMLInputElement>('input', { name: f.name, type: f.type ?? 'text', value: f.value ?? '', placeholder: f.placeholder, required: f.required !== false });
      return h('label.field', {}, h('span', {}, f.label), input);
    });
    const form = h<HTMLFormElement>('form', { method: 'dialog', onsubmit: (e: Event) => { e.preventDefault(); const got = new FormData(form), v = Object.fromEntries(got) as Record<string, string>; opts.fields?.forEach((f) => { if (f.checks) v[f.name] = got.getAll(f.name).join(' '); }); d.close(); done(v); } },
      h('h2', {}, title), opts.text && h('div.ask-text', {}, opts.text), inputs,
      h('div.row.end', {}, opts.cancel !== false && h('button.plain', { type: 'button', onclick: () => { d.close(); done(null); } }, opts.cancel ?? 'ยกเลิก'), h(`button.${opts.danger ? 'danger' : 'primary'}`, { type: 'submit' }, opts.ok ?? 'ตกลง')));
    const d = h<HTMLDialogElement>('dialog', { onclose: () => d.remove(), oncancel: () => done(null) }, form);
    document.body.append(d);
    d.showModal();
    (d.querySelector('input,select') as HTMLElement | null)?.focus();
  });
}
