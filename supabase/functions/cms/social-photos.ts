// Stock photos from Pexels: search, and copy the chosen one into the private bucket.
import { db, Stop } from './core.ts';

/** A stock photo is known by its file name, so nobody has to say where it came from. */
export const STOCK = /^\d{4}-\d{2}\/px-\d+\.jpg$/;
const API = () => Deno.env.get('PEXELS_BASE_URL') ?? 'https://api.pexels.com/v1';

async function ask(path: string): Promise<any> {
  const key = Deno.env.get('PEXELS_API_KEY'); if (!key) throw new Stop('stock_off', 503);
  let r: Response;
  try { r = await fetch(API() + path, { headers: { authorization: key }, signal: AbortSignal.timeout(15_000) }); } catch (e) { console.error('pexels', String(e)); throw new Stop('stock_down', 504); }
  if (r.ok) return await r.json();
  console.error('pexels', r.status);
  throw new Stop(r.status === 401 || r.status === 403 ? 'stock_key' : r.status === 429 ? 'stock_busy' : r.status === 404 ? 'stock_gone' : 'stock_down', 502);
}

export async function search(q: string, page = 1) {
  if (q.length < 2) throw new Stop('incomplete');
  // Thai words are looked up in Thai, everything else in English.
  const p = new URLSearchParams({ query: q, per_page: '12', page: String(Math.min(20, Math.max(1, page || 1))), size: 'small', locale: /[ก-๙]/.test(q) ? 'th-TH' : 'en-US' });
  const j = await ask('/search?' + p);
  return { more: !!j.next_page, photos: (j.photos ?? []).map((x: any) => ({ pid: x.id, w: x.width, h: x.height, alt: x.alt ?? '', by: x.photographer, url: x.url, thumb: x.src.medium })) };
}

export async function keep(pid: unknown) {
  if (!Number.isSafeInteger(pid) || (pid as number) < 1) throw new Stop('bad_photo');
  const x = await ask('/photos/' + pid), k = Math.min(1, 1800 / x.width, 2160 / x.height), w = Math.round(x.width * k), h = Math.round(x.height * k);
  const src = new URL(x.src.original); if (src.hostname !== 'images.pexels.com' && !Deno.env.get('PEXELS_BASE_URL')) throw new Stop('bad_photo');
  const get = async (q: string) => { const r = await fetch(`${src.origin}${src.pathname}?auto=compress&cs=tinysrgb&fm=jpg&${q}`, { signal: AbortSignal.timeout(30_000) }); if (!r.ok) throw new Stop('stock_down', 502); return await r.arrayBuffer(); };
  const [big, small] = await Promise.all([get(`w=${w}`), get('w=480')]);
  const id = `${new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 7)}/px-${pid}.jpg`, box = db.storage.from('social-media'), o = { contentType: 'image/jpeg', cacheControl: '31536000', upsert: true };
  const r = await Promise.all([box.upload(id, big, o), box.upload(id.replace('.jpg', '-s.jpg'), small, o)]);
  const bad = r.find((v) => v.error); if (bad) throw bad.error;
  return { id, w, h, by: x.photographer, url: x.url };
}
