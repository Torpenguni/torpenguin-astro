import type { APIRoute } from 'astro';
import { existsSync } from 'node:fs';
import sharp from 'sharp';
import { sourcePosts } from '../../lib/cms-source';

// Photos already used in our articles, for the social post screen to search. Banners and small pictures are left out.
// Chef Mee has left the team, so articles about him are not offered.
/** Drawn graphics have large areas of exactly one colour; photos do not. */
async function drawn(path: string) {
  const W = 400, H = 300, d = await sharp(path).resize(W, H, { fit: 'fill' }).removeAlpha().toColourspace('srgb').raw().toBuffer();
  let flat = 0;
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const i = (y * W + x) * 3, near = (j: number) => Math.abs(d[i] - d[j]) < 3 && Math.abs(d[i + 1] - d[j + 1]) < 3 && Math.abs(d[i + 2] - d[j + 2]) < 3;
    if (near(i + 3) && near(i + W * 3)) flat++;
  }
  return flat / (W * H) > 0.66;
}

export const GET: APIRoute = async () => {
  const seen = new Set<string>(), out: Record<string, unknown>[] = [];
  const posts = sourcePosts().filter((p) => !p.data.draft && p.data.category !== 'events' && !/เชฟหมี/.test(`${p.data.title} ${p.body}`))
    .sort((a, b) => String(b.data.publishedAt).localeCompare(String(a.data.publishedAt)));
  for (const { data: d, body } of posts) {
    // Pictures inside an article come first: most covers have a logo in the middle.
    const inside = [...body.matchAll(/(?:!\[[^\]]*\]\(|src=")(\/[^)\s"]+\.(?:webp|jpe?g|png))/g)].map((m) => m[1]);
    for (const src of [...inside, d.image]) {
      if (!src?.startsWith('/') || seen.has(src) || !existsSync('public' + src)) continue;
      seen.add(src);
      const m = await sharp('public' + src).metadata().catch(() => null);
      if (!m?.width || !m.height || m.width < 900 || m.height < 600 || await drawn('public' + src).catch(() => true)) continue;
      out.push({ src, w: m.width, h: m.height, title: d.title, cover: src === d.image || undefined });
    }
  }
  return new Response(JSON.stringify(out), { headers: { 'content-type': 'application/json' } });
};
