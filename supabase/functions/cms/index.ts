// Back office of torpenguin.com (/admin). Every write happens here:
//   - members: save, publish, unpublish and discard articles
//   - admins: invite people, make a new-password link, change a role, switch an account off
//   - anyone holding a one-time link: set a password
//   - anyone: ask for a new-password link; it is emailed, and only to an address already in the team
//   - members: social posts and the AI that drafts them (social.ts)
//   - members of a brand: articles for SpoonAsia, Restech and Cafcon (site-posts.ts)
//   - members: AI help with an article; it answers the screen and saves nothing (article-ai.ts)
//   - members: take a story from the news shelf; the Content Board sheet: fill that shelf (social-news.ts)
//   - members: link their LINE for work alerts; LINE itself: calls in when someone writes to the account (line.ts)
//   - the "cms-publish" GitHub workflow: collect queued articles, report the result
//   - the database timer: start that workflow when a scheduled article is due
import { Stop, type Action } from './core.ts';
import { articles } from './articles.ts';
import { team } from './team.ts';
import { people } from './people.ts';
import { publishing } from './publishing.ts';
import { social } from './social.ts';
import { articleAi } from './article-ai.ts';
import { news } from './social-news.ts';
import { sitePosts } from './site-posts.ts';
import { lineActions, webhook } from './line.ts';

const actions: Record<string, Action> = { ...articles, ...team, ...people, ...publishing, ...social, ...articleAi, ...news, ...sitePosts, ...lineActions };
const ORIGINS = ['https://torpenguin.com', 'https://www.torpenguin.com', 'https://torpenguin-astro-production.up.railway.app'];

Deno.serve(async (req) => {
  const origin = req.headers.get('origin') ?? '';
  const allowed = !origin || ORIGINS.includes(origin) || /^http:\/\/localhost:\d+$/.test(origin);
  const headers = { 'content-type': 'application/json', 'cache-control': 'no-store', vary: 'Origin', ...(origin && allowed ? { 'access-control-allow-origin': origin, 'access-control-allow-headers': 'authorization, apikey, content-type', 'access-control-allow-methods': 'POST' } : {}) };
  const reply = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (req.method !== 'POST' || !allowed) return reply({ error: 'forbidden' }, 403);
  try {
    if (req.headers.has('x-line-signature')) return await webhook(req);
    const b = await req.json().catch(() => ({}));
    if (!Object.hasOwn(actions, b.action)) throw new Stop('unknown_action');
    return reply(await actions[b.action](req, b));
  } catch (e) {
    if (e instanceof Stop) return reply({ error: e.code }, e.status);
    console.error(e);
    return reply({ error: 'server' }, 500);
  }
});
