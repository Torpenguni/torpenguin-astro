// The AI that helps with articles (/admin): angles, a first draft, polishing, the boxes around the text, and a fact check.
// It never saves or publishes: the answer goes to the writer's screen. Turns are counted with the social posts' (same limits).
import { member, Stop, str, type Action, type Row } from './core.ts';
import { ai } from './social.ts';
import { angles, write, polish, fill, verify, HOW, type Block, type Source } from './article-prompt.ts';

const CATS = ['start-business', 'operations', 'cost-profit', 'marketing', 'mindset', 'case-studies', 'news', 'events', 'supplier-guides'];
const KINDS = ['p', 'h', 'li', 'td', 'quote'];
const SOURCE = 80_000, TEXT = 60_000; // characters: about an hour and a half of talk; the longest article
const obj = (v: any): Row => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const list = (v: any, n: number): any[] => (Array.isArray(v) ? v.slice(0, n) : []);
const words = (v: any, n: number, len: number) => list(v, n).map((x) => (typeof x === 'string' ? str(x, len) : '')).filter(Boolean);
/** Cut, and say so: half a source would give half an article without anyone noticing. */
const whole = (v: unknown, max: number) => { const s = String(v ?? '').trim(); if (s.length > max) throw new Stop('ai_long'); return s; };

const source = (b: Row): Source => {
  const text = whole(b.source, SOURCE); if (text.length < 80) throw new Stop('ai_short');
  return { text, ask: str(b.ask, 1000), category: CATS.includes(b.category) ? b.category : '', sponsor: str(b.sponsor, 120), links: list(b.links, 25).map((t) => str(t, 160)) }; // titles only: the answer names one as B1, B2 …
};
/** Only the fields an article has, within the sizes the screen expects. A link is kept only if it was in the text the AI was given. */
const fields = (v: any, from: string) => {
  const d = obj(v);
  return {
    title: str(d.title, 160), category: CATS.includes(d.category) ? d.category : '', excerpt: str(d.excerpt, 300), metaTitle: str(d.metaTitle, 120), metaDescription: str(d.metaDescription, 300),
    whyItMatters: str(d.whyItMatters, 600), tags: words(d.tags, 8, 40), keyPoints: words(d.keyPoints, 5, 300), actions: words(d.actions, 5, 300),
    faq: list(d.faq, 6).map((x) => ({ q: str(x?.q, 200), a: str(x?.a, 900) })).filter((x) => x.q && x.a),
    sources: list(d.sources, 10).map((x) => ({ label: str(x?.label, 160), url: str(x?.url, 1000) })).filter((x) => x.label && /^https?:\/\//.test(x.url) && from.includes(x.url)),
  };
};
const part = (out: string, name: string) => out.match(new RegExp(`<${name}>\\s*([\\s\\S]*?)\\s*(?:</${name}>|$)`))?.[1] ?? '';

export const articleAi: Record<string, Action> = {
  async article_ideas(req, b) {
    const m = await member(req, 'torpenguin'); ai.needKey();
    const s = source(b), R = await ai.rules(), u = await ai.count(m, 'idea', (R.limit ?? ai.DAILY) * 2);
    const d = obj(ai.read(await ai.say(u.id, angles(s, R, words(b.not, 12, 160)), 'low')));
    return { ideas: list(d.ideas, 4).map((x) => ({ head: str(x?.head, 160), why: str(x?.why, 400), gap: str(x?.gap, 200) })).filter((x) => x.head) };
  },
  async article_draft(req, b) {
    const m = await member(req, 'torpenguin'); ai.needKey();
    const s = source(b), R = await ai.rules(), u = await ai.count(m, 'draft', R.limit ?? ai.DAILY), idea = obj(b.idea);
    const out = await ai.say(u.id, write(s, R, { head: str(idea.head, 160), why: str(idea.why, 400) }), 'medium');
    const body = part(out, 'บทความ'), d = obj(ai.read(part(out, 'ช่อง')));
    if (body.length < 200) throw new Stop('ai_answer', 502);
    return { body, fields: fields(d, s.text), ask: words(d.ask, 5, 400), left: u.left };
  },
  async article_polish(req, b) {
    const m = await member(req, 'torpenguin'); ai.needKey();
    const blocks: Block[] = list(b.blocks, 400).map((x) => ({ i: Number(x?.i), k: KINDS.includes(x?.k) ? x.k : 'p', t: String(x?.t ?? '') })).filter((x) => Number.isInteger(x.i) && x.t.trim());
    const how = Object.hasOwn(HOW, b.how) ? b.how as string : '', ask = str(b.ask, 1000);
    if (!blocks.length || (!how && !ask)) throw new Stop('incomplete');
    whole(blocks.map((x) => x.t).join(''), TEXT);
    const R = await ai.rules(), u = await ai.count(m, 'chat', (R.limit ?? ai.DAILY) * 5), known = new Map(blocks.map((x) => [x.i, x]));
    const d = ai.read(await ai.say(u.id, polish(blocks, str(b.title, 200), R, how, ask), 'low'));
    return { edits: list(d, 400).map((x) => ({ i: Number(x?.i), z: String(x?.z ?? '').replace(/\s*\n\s*/g, ' ').trim(), y: str(x?.y, 160) })).filter((x) => x.z && known.has(x.i) && known.get(x.i)!.k !== 'quote' && known.get(x.i)!.t.trim() !== x.z) };
  },
  async article_fill(req, b) {
    const m = await member(req, 'torpenguin'); ai.needKey();
    const text = whole(b.text, TEXT); if (text.length < 200) throw new Stop('ai_short');
    const R = await ai.rules(), u = await ai.count(m, 'chat', (R.limit ?? ai.DAILY) * 5), d = obj(ai.read(await ai.say(u.id, fill(str(b.title, 200), text, R), 'low')));
    return { fields: fields(d, text), titles: words(d.titles, 3, 160) };
  },
  async article_facts(req, b) {
    const m = await member(req, 'torpenguin'); ai.needKey();
    const text = whole(b.text, TEXT), from = whole(b.source, SOURCE); if (text.length < 80 || from.length < 80) throw new Stop('ai_short');
    const R = await ai.rules(), u = await ai.count(m, 'facts', (R.limit ?? ai.DAILY) * 3);
    return { fixes: list(ai.read(await ai.say(u.id, verify(text, from), 'low')), 12).map((v) => ({ x: str(v?.x, 800), y: str(v?.y, 400), z: str(v?.z, 800) })).filter((v) => v.x && v.y && v.x !== v.z && text.includes(v.x)) };
  },
};
