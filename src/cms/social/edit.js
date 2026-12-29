// Edits a photo before it goes into a layout: evens out the light, shifts the tone, turns it round. The stored photo stays as it was.
const MAX = 1800, cache = new Map();
export const TONES = [['', 'สีเดิม'], ['warm', 'อุ่น'], ['cool', 'เย็น'], ['bw', 'ขาวดำ']];
const size = im => [im.naturalWidth || im.width, im.naturalHeight || im.height];

/** Curve that brings a dark or washed-out photo to an even brightness. Photos that are already fine barely change. */
function curve(im) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 64, 64);
  const d = x.getImageData(0, 0, 64, 64).data, l = []; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) l.push(.299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]);
  if (l.length < 400) return null; l.sort((a, b) => a - b);
  const lo = Math.min(28, l[Math.floor(l.length * .01)]), hi = Math.max(215, l[Math.floor(l.length * .99)]), mid = Math.min(.95, Math.max(.05, (l.reduce((a, b) => a + b, 0) / l.length - lo) / (hi - lo)));
  const g = Math.min(1.22, Math.max(.72, Math.log(.46) / Math.log(mid)));
  return Uint8ClampedArray.from({ length: 256 }, (_, v) => 255 * Math.pow(Math.min(1, Math.max(0, (v - lo) / (hi - lo))), g));
}
const TINT = { warm: [1.05, 1.0, .88], cool: [.93, 1.0, 1.07] };

/** The photo as the layouts should draw it. */
export function edit(im, p) {
  if (!im || !p || !(p.auto || p.tone || p.flip)) return im;
  const [w0, h0] = size(im), key = [p.id, w0, p.auto, p.tone, p.flip].join(), had = cache.get(key); if (had) { cache.delete(key); cache.set(key, had); return had; }
  const k = Math.min(1, MAX / Math.max(w0, h0)), c = document.createElement('canvas'); c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
  const x = c.getContext('2d', { willReadFrequently: true }); if (p.flip) { x.translate(c.width, 0); x.scale(-1, 1); } x.drawImage(im, 0, 0, c.width, c.height);
  if (p.auto || p.tone) {
    const cv = p.auto ? curve(im) : null, t = TINT[p.tone], bw = p.tone === 'bw', px = x.getImageData(0, 0, c.width, c.height), d = px.data;
    for (let i = 0; i < d.length; i += 4) {
      let r = d[i], g = d[i + 1], b = d[i + 2]; if (cv) { r = cv[r]; g = cv[g]; b = cv[b]; }
      if (bw) r = g = b = .299 * r + .587 * g + .114 * b; else if (t) { r *= t[0]; g *= t[1]; b *= t[2]; }
      d[i] = r; d[i + 1] = g; d[i + 2] = b;
    }
    x.putImageData(px, 0, 0);
  }
  cache.set(key, c); if (cache.size > 14) cache.delete(cache.keys().next().value); // canvases are heavy on a phone
  return c;
}
