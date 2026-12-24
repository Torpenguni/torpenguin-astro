// Back office of torpenguin.com (/admin). Every write happens here:
//   - members: save, publish, unpublish and discard articles
//   - members: ask the AI writer for a plan, a draft or the boxes around a text (it saves nothing)
//   - admins: invite people, make a new-password link, change a role, switch an account off
//   - anyone holding a one-time link: set a password
//   - anyone: ask for a new-password link; it is emailed, and only to an address already in the team
//   - the "cms-publish" GitHub workflow: collect queued articles, report the result
//   - the database timer: start that workflow when a scheduled article is due
import { Stop, type Action } from './core.ts';
import { articles } from './articles.ts';
import { team } from './team.ts';
import { people } from './people.ts';
import { publishing } from './publishing.ts';
import { ai, slow } from './ai.ts';

const actions: Record<string, Action> = { ...articles, ...team, ...people, ...publishing, ...ai };
const ORIGINS = ['https://torpenguin.com', 'https://www.torpenguin.com', 'https://torpenguin-astro-production.up.railway.app'];

/** A slow answer: blanks every few seconds so no proxy hangs up, then the JSON. The status is 200 by then, so a failure is in `error`. */
function keepOpen(work: Promise<unknown>, headers: Record<string, string>) {
  const text = new TextEncoder();
  let beat = 0;
  return new Response(new ReadableStream({
    async start(c) {
      const send = (s: string) => { try { c.enqueue(text.encode(s)); } catch { /* the browser left */ } };
      send(' '); beat = setInterval(() => send(' '), 5000);
      try { send(JSON.stringify(await work)); } catch (e) { if (!(e instanceof Stop)) console.error(e); send(JSON.stringify({ error: e instanceof Stop ? e.code : 'server' })); }
      clearInterval(beat);
      try { c.close(); } catch { /* the browser left */ }
    },
    cancel() { clearInterval(beat); },
  }), { headers });
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin') ?? '';
  const allowed = !origin || ORIGINS.includes(origin) || /^http:\/\/localhost:\d+$/.test(origin);
  const headers = { 'content-type': 'application/json', 'cache-control': 'no-store', vary: 'Origin', ...(origin && allowed ? { 'access-control-allow-origin': origin, 'access-control-allow-headers': 'authorization, apikey, content-type', 'access-control-allow-methods': 'POST' } : {}) };
  const reply = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (req.method !== 'POST' || !allowed) return reply({ error: 'forbidden' }, 403);
  try {
    const b = await req.json().catch(() => ({}));
    if (!Object.hasOwn(actions, b.action)) throw new Stop('unknown_action');
    if (slow(b.action)) return keepOpen(actions[b.action](req, b), headers);
    return reply(await actions[b.action](req, b));
  } catch (e) {
    if (e instanceof Stop) return reply({ error: e.code }, e.status);
    console.error(e);
    return reply({ error: 'server' }, 500);
  }
});
