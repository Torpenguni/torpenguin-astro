// Cover images made by AI: a photo composite from a prompt, from our own photos, or a change to one made earlier.
// The key is the secret OPENAI_API_KEY (or OPENAI_API_KE). Without it staff can still copy the prompt and use it in ChatGPT.
import { db, Stop, type Row } from './core.ts';

export const COVER_MODEL = Deno.env.get('COVER_MODEL') ?? 'gpt-image-2.5-sunburst';
/** USD per million tokens, Dec 2026. Text in costs less than pictures in, so this is the ceiling. */
export const COVER_PRICE: [number, number] = [8, 30];
/** The key was saved with the last letter of the name missing. Both names work; the full one wins. */
const openai = () => Deno.env.get('OPENAI_API_KEY') || Deno.env.get('OPENAI_API_KE');
export const coverReady = () => !!openai();
const SIZE = [1088, 1360]; // 4:5, both sides a multiple of 16
const box = () => db.storage.from('social-media');

async function source(id: string) {
  const { data, error } = await box().download(id); if (error || !data) throw new Stop('bad_photo');
  const a = new Uint8Array(await data.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192));
  return { image_url: `data:${id.endsWith('.png') ? 'image/png' : 'image/jpeg'};base64,${btoa(s)}` };
}
/** Makes one picture and keeps it. `from` holds the pictures to start from. `fine` = the detailed version, which costs about four times as much. The turn is given back if nothing was made. */
export async function make(usage: number, prompt: string, from: string[], fine = false, at = '') {
  const back = () => db.from('social_usage').delete().eq('id', usage), key = openai()?.trim();
  let r: Response, j: any;
  try {
    const images = await Promise.all(from.map(source));
    r = await fetch(`${Deno.env.get('OPENAI_BASE_URL') ?? 'https://api.openai.com'}/v1/images/${images.length ? 'edits' : 'generations'}`, {
      method: 'POST', signal: AbortSignal.timeout(140_000), headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: COVER_MODEL, prompt, size: SIZE.join('x'), quality: fine ? 'high' : Deno.env.get('COVER_QUALITY') ?? 'medium', output_format: 'jpeg', output_compression: 90, ...(images.length ? { images } : {}) }),
    });
    j = await r.json().catch(() => ({}));
  } catch (e) { await back(); if (e instanceof Stop) throw e; console.error('cover', (e as Error)?.name); throw new Stop('cover_slow', 504); }
  if (!r.ok || !j.data?.[0]?.b64_json) {
    await back(); const code = j.error?.code ?? ''; console.error('cover', r.status, code, String(j.error?.message ?? '').slice(0, 200));
    if (code === 'moderation_blocked') throw new Stop('cover_blocked', 422);
    if (r.status === 401 || r.status === 403) throw new Stop('cover_key', 502);
    if (/quota|billing/.test(code)) throw new Stop('cover_money', 502);
    throw new Stop(r.status === 429 || r.status >= 500 ? 'cover_busy' : 'cover_bad', 502);
  }
  await db.from('social_usage').update({ input_tokens: j.usage?.input_tokens ?? 0, output_tokens: j.usage?.output_tokens ?? 0 } as Row).eq('id', usage);
  const big = Uint8Array.from(atob(j.data[0].b64_json), (c) => c.charCodeAt(0)), id = `${at}${new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 7)}/ai-${crypto.randomUUID()}.jpg`, o = { contentType: 'image/jpeg', cacheControl: '31536000' };
  const put = await Promise.all([box().upload(id, big, o), box().upload(id.replace('.jpg', '-s.jpg'), big, o)]), bad = put.find((v) => v.error); if (bad) throw bad.error;
  return { id, w: SIZE[0], h: SIZE[1] };
}
