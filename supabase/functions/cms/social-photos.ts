// Free stock photos: search, and copy the chosen one into the private bucket.
// Pixabay is used when its key is set, otherwise Pexels (which stopped giving out new keys in December 2026).
import { db, Stop } from './core.ts';

/** A stock photo is known by its file name, so nobody has to say where it came from. px = Pexels, pb = Pixabay. */
export const STOCK = /^(?:[a-z]+\/)?\d{4}-\d{2}\/p[xb]-\d+\.jpg$/;
/** Addresses a photo may be credited to. */
export const SOURCE = /^https:\/\/(www\.pexels|pixabay)\.com\//;
export const ready = () => !!(Deno.env.get('PIXABAY_API_KEY') || Deno.env.get('PEXELS_API_KEY'));

type Found = { pid: number; w: number; h: number; alt: string; by: string; url: string; thumb: string };
type Copy = { w: number; h: number; by: string; url: string; big: string; next?: string; small: string };
interface Library { name: string; site: string; tag: string; search(q: string, page: number): Promise<{ more: boolean; photos: Found[] }>; one(pid: number): Promise<Copy> }

async function ask(url: string, headers: Record<string, string> = {}): Promise<any> {
  let r: Response;
  // Never log the address: Pixabay takes its key there.
  try { r = await fetch(url, { headers, signal: AbortSignal.timeout(15_000) }); } catch (e) { console.error('stock', (e as Error)?.name); throw new Stop('stock_down', 504); }
  if (r.ok) return await r.json();
  const why = (await r.text()).slice(0, 120); console.error('stock', r.status, why);
  throw new Stop(r.status === 401 || r.status === 403 || /api key/i.test(why) ? 'stock_key' : r.status === 429 ? 'stock_busy' : r.status === 404 ? 'stock_gone' : 'stock_down', 502);
}
const thai = (q: string) => /[ก-๙]/.test(q);
const fit = (w: number, h: number, mw: number, mh: number) => { const k = Math.min(1, mw / w, mh / h); return [Math.round(w * k), Math.round(h * k)]; };

const pexels = (key: string): Library => {
  const get = (p: string) => ask((Deno.env.get('PEXELS_BASE_URL') ?? 'https://api.pexels.com/v1') + p, { authorization: key });
  return {
    name: 'Pexels', site: 'https://www.pexels.com', tag: 'px',
    async search(q, page) {
      const j = await get('/search?' + new URLSearchParams({ query: q, per_page: '12', page: String(page), size: 'small', locale: thai(q) ? 'th-TH' : 'en-US' }));
      return { more: !!j.next_page, photos: (j.photos ?? []).map((x: any) => ({ pid: x.id, w: x.width, h: x.height, alt: x.alt ?? '', by: x.photographer, url: x.url, thumb: x.src.medium })) };
    },
    async one(pid) {
      const x = await get('/photos/' + pid), [w, h] = fit(x.width, x.height, 1800, 2160), u = new URL(x.src.original), at = (n: number) => `${u.origin}${u.pathname}?auto=compress&cs=tinysrgb&fm=jpg&w=${n}`;
      return { w, h, by: x.photographer, url: x.url, big: at(w), small: at(480) };
    },
  };
};
const pixabay = (key: string): Library => {
  const get = (p: Record<string, string>) => ask((Deno.env.get('PIXABAY_BASE_URL') ?? 'https://pixabay.com/api/') + '?' + new URLSearchParams({ key, ...p }));
  const jpg = (x: any) => /\.jpe?g$/i.test(x?.largeImageURL ?? '');
  return {
    name: 'Pixabay', site: 'https://pixabay.com', tag: 'pb',
    async search(q, page) {
      const j = await get({ q, lang: thai(q) ? 'th' : 'en', image_type: 'photo', safesearch: 'true', min_width: '1200', per_page: '12', page: String(page) });
      return { more: page * 12 < (j.totalHits ?? 0), photos: (j.hits ?? []).filter(jpg).map((x: any) => ({ pid: x.id, w: x.imageWidth, h: x.imageHeight, alt: x.tags ?? '', by: x.user, url: x.pageURL, thumb: x.webformatURL })) };
    },
    async one(pid) {
      const x = (await get({ id: String(pid) })).hits?.[0]; if (!jpg(x)) throw new Stop('stock_gone', 404);
      const [w, h] = fit(x.imageWidth, x.imageHeight, 1280, 1280); // the largest size an ordinary key may use
      return { w, h, by: x.user, url: x.pageURL, big: x.largeImageURL, next: String(x.webformatURL).replace(/_640(\.\w+)$/, '_960$1'), small: x.webformatURL };
    },
  };
};
function library(): Library {
  const pb = Deno.env.get('PIXABAY_API_KEY'), px = Deno.env.get('PEXELS_API_KEY');
  if (pb) return pixabay(pb); if (px) return pexels(px); throw new Stop('stock_off', 503);
}

export async function search(q: string, n = 1) {
  if (q.length < 2) throw new Stop('incomplete');
  const L = library(), page = Math.min(20, Math.max(1, Math.floor(n) || 1)), key = `${L.tag}|${page}|${q.toLowerCase()}`, from = { name: L.name, site: L.site, tag: L.tag };
  // Pixabay asks that a search be kept for a day; its picture addresses last just as long, so leave an hour's margin.
  const had = await db.from('social_stock').select('data').eq('q', key).gte('at', new Date(Date.now() - 23 * 3600e3).toISOString()).maybeSingle();
  if (had.data) return { ...had.data.data, from };
  const found = await L.search(q, page);
  const put = await db.from('social_stock').upsert({ q: key, data: found, at: new Date().toISOString() }); if (put.error) console.error('stock cache', put.error.message);
  await db.from('social_stock').delete().lt('at', new Date(Date.now() - 48 * 3600e3).toISOString());
  return { ...found, from };
}

/** `at` = the folder of the brand it is for. */
export async function keep(pid: unknown, at = '') {
  if (!Number.isSafeInteger(pid) || (pid as number) < 1) throw new Stop('bad_photo');
  const L = library(), x = await L.one(pid as number);
  const get = async (u: string) => {
    const a = new URL(u), test = Deno.env.get('PEXELS_BASE_URL') || Deno.env.get('PIXABAY_BASE_URL');
    if (!test && (a.protocol !== 'https:' || !/^(images\.pexels|pixabay|cdn\.pixabay)\.com$/.test(a.hostname))) throw new Stop('bad_photo');
    const r = await fetch(a, { signal: AbortSignal.timeout(30_000) }).catch((e) => { console.error('stock file', (e as Error)?.name); return null; });
    if (!r?.ok) { if (r) console.error('stock file', L.tag, pid, r.status); throw new Stop('stock_broken', 502); }
    return await r.arrayBuffer();
  };
  // Now and then the library cannot hand over the large file of one photo; the next size down still does.
  const large = async () => { try { return await get(x.big); } catch (e) { if (!x.next) throw e; const b = await get(x.next); [x.w, x.h] = fit(x.w, x.h, 960, 720); return b; } };
  const [big, small] = await Promise.all([large(), get(x.small)]);
  const id = `${at}${new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 7)}/${L.tag}-${pid}.jpg`, box = db.storage.from('social-media'), o = { contentType: 'image/jpeg', cacheControl: '31536000', upsert: true };
  const r = await Promise.all([box.upload(id, big, o), box.upload(id.replace('.jpg', '-s.jpg'), small, o)]);
  const bad = r.find((v) => v.error); if (bad) throw bad.error;
  return { id, w: x.w, h: x.h, by: x.by, url: x.url };
}
