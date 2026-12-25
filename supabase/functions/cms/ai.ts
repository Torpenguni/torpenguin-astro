// The AI writer: helps to plan an article, writes a first draft, or fills in the boxes around a finished text.
// It only answers; nothing is saved or published here. Secrets:
//   ANTHROPIC_API_KEY  without it the AI buttons are off and the back office works as before
//   AI_MONTHLY_USD     most it may cost in a calendar month (default 10)
//   AI_MODEL           default claude-sonnet-5-6
import { db, member, ok, str, Stop, type Action, type Member, type Row } from './core.ts';
import { JOBS } from './ai-prompt.ts';
import { isQuoted, newNumbers, onlyLinks } from './ai-check.ts';

const key = () => Deno.env.get('ANTHROPIC_API_KEY');
const model = () => Deno.env.get('AI_MODEL') || 'claude-sonnet-5-6';
const cap = () => { const n = Number(Deno.env.get('AI_MONTHLY_USD') || 10); return n >= 0 ? n : 10; };
// USD per million tokens, in and out (platform.claude.com/docs/en/about-claude/pricing). A model not listed counts at the highest price.
const PRICES: Record<string, [number, number]> = { 'claude-sonnet-5-6': [2, 10], 'claude-opus-5-6': [4, 20], 'claude-haiku-5-5': [0.5, 2.5] };
const cost = (inn: number, out: number) => { const [i, o] = PRICES[model()] ?? [8, 40]; return (inn * i + out * o) / 1e6; };
const PER_HOUR = 30;     // requests per person
const PATIENCE = 135e3;  // the platform stops a function after 150 seconds on the free plan

const spent = async () => Number(ok(await db.rpc('cms_ai_month')) ?? 0);

async function write(m: Member, kind: keyof typeof JOBS, text: string) {
  if (!key()) throw new Stop('ai_off');
  const { count, error } = await db.from('cms_ai').select('id', { count: 'exact', head: true }).eq('user_id', m.user_id).gt('at', new Date(Date.now() - 3600e3).toISOString());
  if (error) throw error;
  if ((count ?? 0) >= PER_HOUR) throw new Stop('ai_often', 429);
  if (await spent() >= cap()) throw new Stop('ai_cap', 429);

  const job = JOBS[kind];
  const note = async (inn: number, out: number) => { const { error: e } = await db.from('cms_ai').insert({ user_id: m.user_id, who: m.name, kind, model: model(), input_tokens: inn, output_tokens: out, usd: cost(inn, out) }); if (e) console.error('cms_ai', e); };
  let r: Response;
  try {
    r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: AbortSignal.timeout(PATIENCE),
      headers: { 'content-type': 'application/json', 'x-api-key': key()!, 'anthropic-version': '2026-10-21' },
      body: JSON.stringify({ model: model(), max_tokens: job.max, system: job.system, messages: [{ role: 'user', content: text }], output_config: { effort: job.effort, format: { type: 'json_schema', schema: job.schema } } }),
    });
  } catch (e) {
    console.error('ai', e);
    await note(text.length, job.max); // it may still be charged: count the most it can be
    throw new Stop('ai_slow', 504);
  }
  const j = await r.json().catch(() => ({})) as Row;
  if (!r.ok) {
    console.error('ai', r.status, j.error?.type, j.error?.message);
    throw new Stop([401, 403].includes(r.status) ? 'ai_key' : r.status === 400 && /credit|billing/i.test(j.error?.message ?? '') ? 'ai_credit' : [429, 529, 503].includes(r.status) ? 'ai_busy' : 'ai_failed', 502);
  }
  await note((j.usage?.input_tokens ?? 0) + (j.usage?.cache_creation_input_tokens ?? 0) + (j.usage?.cache_read_input_tokens ?? 0), j.usage?.output_tokens ?? 0);
  if (j.stop_reason !== 'end_turn') { console.error('ai stopped', j.stop_reason); throw new Stop(j.stop_reason === 'max_tokens' ? 'ai_long' : 'ai_failed', 502); }
  try { return JSON.parse((j.content as Row[]).filter((c) => c.type === 'text').map((c) => c.text).join('')) as Row; } catch { throw new Stop('ai_failed', 502); }
}

/** Material goes in its own tags; a closing tag inside it cannot end it early. */
const tag = (name: string, text: string) => (text ? `<${name}>\n${text.replaceAll(`</${name}`, `< /${name}`)}\n</${name}>\n\n` : '');
const list = (v: unknown, most: number, each: number) => (Array.isArray(v) ? v.map((x) => str(x, each)).filter(Boolean).slice(0, most) : []);

function brief(b: Row, least: number) {
  const source = str(b.source, 80_001);
  if (source.length > 80_000) throw new Stop('ai_source_long');
  if (source.length < least) throw new Stop(least > 100 ? 'ai_source_short' : 'ai_source_none');
  const related = (Array.isArray(b.related) ? b.related : []).slice(0, 30).map((x: Row) => ({ title: str(x?.title, 200), url: str(x?.url, 300) })).filter((x: Row) => x.title && /^\/(?!\/)[^\s()]+$/.test(x.url));
  const text = tag('material', source) + tag('focus', str(b.focus, 1000)) + tag('chosen_angle', str(b.angle, 3000))
    + tag('sponsor', str(b.sponsor, 200)) + tag('related_articles', related.map((x: Row) => `${x.title} | ${x.url}`).join('\n'))
    + `Today is ${new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10)} in Bangkok.`;
  return { source, related, text };
}

export const ai: Record<string, Action> = {
  async ai_status(req) {
    await member(req);
    return { on: !!key(), spent: key() ? await spent() : 0, cap: cap() };
  },

  async ai_plan(req, b) {
    const m = await member(req);
    const p = await write(m, 'plan', brief(b, 5).text);
    return { plan: { question: p.question, angles: p.angles.slice(0, 3), numbers: p.numbers.slice(0, 12), missing: p.missing.slice(0, 6) } };
  },

  async ai_draft(req, b) {
    const m = await member(req);
    const { source, related, text } = brief(b, 400); // from a topic alone it would have to make things up
    const d = await write(m, 'draft', text);
    const body = onlyLinks(String(d.body), related.map((x: Row) => x.url));
    const checks = list(d.confirm, 8, 300);
    // Tor's box carries his name. Without words of his in the material it is only a suggestion, and the article cannot go live until he has confirmed it.
    const view = str(d.tor_view, 800);
    const real = !!view && isQuoted(String(d.tor_quote), source);
    if (view && !real) checks.unshift('มุมของต่อเพนกวิน รอต่อยืนยัน: ข้อความนี้ AI ร่างจากจุดยืนในคู่มือ ไม่มีในต้นฉบับ ติ๊กได้เมื่อต่ออนุมัติแล้วเท่านั้น');
    if (real) checks.unshift(`มุมของต่อเพนกวิน มาจากช่วงนี้ในต้นฉบับ ดูว่าต่อเป็นคนพูดจริง: “${str(d.tor_quote, 180)}”`);
    const odd = newNumbers(`${d.title}\n${body}`, source);
    checks.push(...odd.slice(0, 10).map((n) => `ตัวเลขนี้ไม่มีในต้นฉบับ เช็กว่าคิดถูกหรือเป็นตัวเลขสมมติ: “${n}”`));
    if (odd.length > 10) checks.push(`ยังมีตัวเลขที่ไม่มีในต้นฉบับอีก ${odd.length - 10} จุด`);
    return { draft: { title: str(d.title, 300), category: d.category, body, torTake: view, checks } };
  },

  async ai_fields(req, b) {
    const m = await member(req);
    const article = str(b.text, 60_000);
    if (article.length < 400) throw new Stop('ai_text_short');
    const f = await write(m, 'fields', tag('title', str(b.title, 500)) + tag('article', article));
    return { fields: {
      excerpt: str(f.excerpt, 400), metaTitle: str(f.metaTitle, 200), metaDescription: str(f.metaDescription, 400), whyItMatters: str(f.whyItMatters, 600),
      keyPoints: list(f.keyPoints, 5, 300), actions: list(f.actions, 4, 300), tags: list(f.tags, 6, 40),
      faq: f.faq.slice(0, 5).map((x: Row) => ({ q: str(x.q, 300), a: str(x.a, 1000) })).filter((x: Row) => x.q && x.a),
    } };
  },
};
/** These take a minute or two, so the answer is kept open with blanks until it is ready (see index.ts). */
export const slow = (action: string) => ['ai_plan', 'ai_draft', 'ai_fields'].includes(action);
