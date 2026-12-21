// Refresh src/data/videos.json from the Torpenguin YouTube channel feed (Shorts removed).
// Run by .github/workflows/update-videos.yml every few hours. The file only changes
// when the channel has new or edited videos, and each change to main makes Railway
// redeploy, so the homepage's "คลิปล่าสุด" stays current without anyone touching it.
import { writeFileSync, readFileSync } from 'node:fs';

const CHANNEL_ID = 'UCIKlfqLMGweE09ypj58pyYQ';
const OUT = new URL('../src/data/videos.json', import.meta.url);
const KEEP = 12;

const decode = (s) => s
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));

async function isShort(id) {
  try {
    const res = await fetch(`https://www.youtube.com/shorts/${id}`, {
      redirect: 'manual', headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(8000),
    });
    return res.status === 200;
  } catch { return false; }
}

const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`, { signal: AbortSignal.timeout(15000) });
if (!res.ok) { console.error(`feed HTTP ${res.status}; leaving videos.json unchanged`); process.exit(0); }
const xml = await res.text();
const items = xml.split('<entry>').slice(1).map((e) => {
  const id = e.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1];
  const title = e.match(/<title>([^<]+)<\/title>/)?.[1];
  const published = e.match(/<published>([^<]+)<\/published>/)?.[1] ?? '';
  return id && title ? { id, title: decode(title), published } : null;
}).filter(Boolean);

const flags = await Promise.all(items.map((v) => isShort(v.id)));
const videos = items.filter((_, i) => !flags[i]).slice(0, KEEP);
if (videos.length === 0) { console.error('no long videos found; leaving videos.json unchanged'); process.exit(0); }

const next = JSON.stringify(videos, null, 2) + '\n';
let prev = '';
try { prev = readFileSync(OUT, 'utf8'); } catch {}
if (prev === next) console.log('videos.json already current');
else { writeFileSync(OUT, next); console.log(`videos.json updated (${videos.length} videos, newest: ${videos[0].title})`); }
