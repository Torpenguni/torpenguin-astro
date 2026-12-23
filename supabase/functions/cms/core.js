// Everything the content team is allowed to change, and how it is checked.
// The browser never names a repository path outside these rules, so page layouts,
// menus, styles and scripts cannot be edited from /admin.
import YAML from 'yaml';
import sanitizeHtml from 'sanitize-html';

export class UserError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

const CATEGORIES = ['news', 'start-business', 'operations', 'cost-profit', 'marketing', 'mindset', 'case-studies', 'events', 'supplier-guides'];
const POST_DIR = 'src/content/post/';
export const FILES = { promo: 'src/data/promo/home.json', site: 'src/data/site.json' };

export function postPath(id) {
  if (typeof id !== 'string' || id.length > 200 || !/^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N}._-]*\.md$/u.test(id) || id.includes('..')) throw new UserError('ชื่อไฟล์บทความไม่ถูกต้อง');
  return POST_DIR + id;
}

export function slugify(text) {
  return String(text).normalize('NFC').trim().toLowerCase()
    .replace(/[/\\\s_]+/g, '-').replace(/[^\p{L}\p{M}\p{N}-]+/gu, '').replace(/-+/g, '-')
    .slice(0, 70).replace(/^-|-$/g, '');
}

const str = (v, name, max, required = false) => {
  const s = v == null ? '' : String(v).trim();
  if (required && !s) throw new UserError(`ยังไม่ได้กรอก${name}`);
  if (s.length > max) throw new UserError(`${name}ยาวเกิน ${max} ตัวอักษร`);
  return s;
};
const url = (v, name, { local = false, required = false } = {}) => {
  const s = str(v, name, 1000, required);
  if (!s) return '';
  if (local && /^\/(?!\/)[^\s"'<>\\]*$/.test(s) && !s.includes('..')) return s;
  try { if (new URL(s).protocol === 'https:') return s; } catch { /* falls through */ }
  throw new UserError(`${name}ต้องเป็นลิงก์ที่ขึ้นต้นด้วย https://`);
};
const email = (v, name) => {
  const s = str(v, name, 200, true);
  if (!/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(s)) throw new UserError(`${name}ไม่ถูกต้อง`);
  return s;
};
const list = (v, name, max, fn) => {
  if (v == null) return [];
  if (!Array.isArray(v)) throw new UserError(`${name}ไม่ถูกต้อง`);
  if (v.length > max) throw new UserError(`${name}มีได้ไม่เกิน ${max} รายการ`);
  return v.map(fn);
};
const date = (v) => {
  const s = str(v, 'วันที่เผยแพร่', 40, true);
  if (!/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?)?$/.test(s) || Number.isNaN(Date.parse(s))) throw new UserError('วันที่เผยแพร่ไม่ถูกต้อง');
  return s.length === 16 ? `${s}:00` : s;
};

/** Thai clock time, in the same zone-less format as the existing posts. */
export const nowThai = (d = new Date()) => new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 19);

export function cleanFields(f) {
  if (!f || typeof f !== 'object') throw new UserError('ข้อมูลบทความไม่ถูกต้อง');
  if (!CATEGORIES.includes(f.category)) throw new UserError('ยังไม่ได้เลือกหมวด');
  if (f.format && !['trend', 'interview'].includes(f.format)) throw new UserError('ประเภทบทความไม่ถูกต้อง');
  const sponsored = f.isSponsored === true;
  return {
    title: str(f.title, 'ชื่อบทความ', 250, true),
    category: f.category,
    format: f.format || '',
    tags: [...new Set(list(f.tags, 'แท็ก', 30, (t) => str(t, 'แท็ก', 80)).filter(Boolean))],
    excerpt: str(f.excerpt, 'คำโปรย', 500),
    keyPoints: list(f.keyPoints, 'สรุปประเด็น', 10, (t) => str(t, 'สรุปประเด็น', 400)).filter(Boolean),
    metaTitle: str(f.metaTitle, 'ชื่อบน Google', 200),
    metaDescription: str(f.metaDescription, 'คำอธิบายบน Google', 400),
    author: ['torpenguin', 'desk'].includes(f.author) ? f.author : 'torpenguin',
    publishedAt: date(f.publishedAt),
    featured: f.featured === true,
    youtubeUrl: url(f.youtubeUrl, 'ลิงก์ YouTube'),
    isSponsored: sponsored,
    sponsorName: sponsored ? str(f.sponsorName, 'ชื่อผู้สนับสนุน', 200, true) : '',
    image: url(f.image, 'รูปปก', { local: true }),
    sources: list(f.sources, 'แหล่งข้อมูล', 30, (s) => ({ label: str(s?.label, 'ชื่อแหล่งข้อมูล', 300, true), url: str(s?.url, 'ลิงก์แหล่งข้อมูล', 1000, true).replace(/^(?!https?:\/\/).*/s, () => { throw new UserError('ลิงก์แหล่งข้อมูลต้องขึ้นต้นด้วย https://'); }) })),
    faq: list(f.faq, 'คำถามที่พบบ่อย', 20, (q) => ({ q: str(q?.q, 'คำถาม', 300, true), a: str(q?.a, 'คำตอบ', 3000, true) })),
    whyItMatters: str(f.whyItMatters, 'ทำไมเจ้าของร้านต้องรู้', 2000),
    torTake: str(f.torTake, 'มุมของต่อเพนกวิน', 3000),
    otherSide: str(f.otherSide, 'อีกมุม', 3000),
    actions: list(f.actions, 'ร้านควรทำอะไรต่อ', 15, (t) => str(t, 'ร้านควรทำอะไรต่อ', 500)).filter(Boolean),
    disclosure: str(f.disclosure, 'หมายเหตุผลประโยชน์', 1000),
    draft: f.draft === true,
  };
}

const VIDEO_HOSTS = ['www.youtube.com', 'youtube.com', 'www.youtube-nocookie.com', 'player.vimeo.com', 'www.facebook.com', 'www.google.com', 'open.spotify.com', 'www.tiktok.com'];
export const isHtml = (body) => /^\s*</.test(body) || !body.trim();

export function cleanBody(body) {
  if (typeof body !== 'string') throw new UserError('เนื้อหาไม่ถูกต้อง');
  if (body.length > 400_000) throw new UserError('เนื้อหายาวเกินไป');
  if (/src=["']?(data|blob):/i.test(body)) throw new UserError('มีรูปที่ยังไม่ได้อัปโหลด ลบออกแล้วใช้ปุ่มแทรกรูป');
  if (!isHtml(body)) {
    if (/<\s*(script|style|iframe|object|embed|form|link|meta|base|svg|math)|<[^>]*\son\w+\s*=|javascript:|vbscript:/i.test(body)) throw new UserError('เนื้อหามีโค้ดที่ไม่อนุญาต');
    return `${body.trim()}\n`;
  }
  const html = sanitizeHtml(body, {
    allowedTags: ['p', 'br', 'h2', 'h3', 'h4', 'h5', 'h6', 'strong', 'b', 'em', 'i', 'u', 's', 'a', 'ul', 'ol', 'li', 'blockquote', 'img', 'figure', 'figcaption', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption', 'iframe', 'div', 'span', 'hr', 'sup', 'sub', 'code', 'pre'],
    allowedAttributes: {
      '*': ['class'], a: ['href', 'target', 'rel', 'title'], img: ['src', 'alt', 'width', 'height', 'title', 'loading', 'decoding'],
      iframe: ['src', 'width', 'height', 'title', 'allow', 'allowfullscreen', 'frameborder', 'loading'], th: ['colspan', 'rowspan', 'scope'], td: ['colspan', 'rowspan'],
      p: ['style'], h2: ['style'], h3: ['style'], figure: ['style'], div: ['style'],
    },
    allowedStyles: { '*': { 'text-align': [/^(left|right|center|justify)$/] } },
    allowedSchemes: ['https', 'http', 'mailto', 'tel'],
    allowProtocolRelative: false,
    allowedIframeHostnames: VIDEO_HOSTS,
    exclusiveFilter: (f) => (f.tag === 'iframe' && !f.attribs.src) || (f.tag === 'img' && !f.attribs.src),
  });
  // A blank line would end the HTML block and hand the rest to the Markdown parser.
  return `${html.replace(/\r/g, '').replace(/\n\s*\n+/g, '\n').replace(/^[ \t]+/gm, '').trim()}\n`;
}

export function parsePost(src) {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) throw new UserError('อ่านไฟล์บทความไม่ได้', 500);
  return { data: YAML.parse(m[1]) ?? {}, body: m[2].replace(/^\s*\n/, '') };
}

/** Merge the edited fields into the stored ones. Fields the editor does not show (guide, resource) stay as they are. */
export function buildPost(old, fields, body, now = nowThai()) {
  const next = { ...(old?.data ?? {}) };
  const f = cleanFields(fields);
  const live = old && old.data.draft !== true;
  if (live && f.category !== old.data.category) throw new UserError('บทความที่เผยแพร่แล้วเปลี่ยนหมวดไม่ได้ เพราะลิงก์เดิมจะเสีย');
  if (!f.draft && !(body ?? old?.body ?? '').trim()) throw new UserError('ยังไม่มีเนื้อหา');
  if (f.category === 'supplier-guides' && !next.guide && !f.draft) throw new UserError('Supplier Guides ต้องทำโครงคู่มือก่อน เลือกหมวดอื่นหรือเก็บเป็นฉบับร่าง');
  for (const [k, v] of Object.entries(f)) {
    if (v === '' || v === false || (Array.isArray(v) && !v.length)) delete next[k]; else next[k] = v;
  }
  if (old) next.updatedAt = now; else delete next.updatedAt;
  const text = body == null ? old?.body ?? '' : cleanBody(body);
  return `---\n${YAML.stringify(next, { lineWidth: 0 })}---\n\n${text.replace(/^\n+/, '')}`;
}

export function cleanFile(name, d) {
  if (name === 'promo') {
    return { items: list(d?.items, 'กล่องโปรโมต', 12, (i) => ({
      kind: str(i?.kind, 'ประเภท', 40, true), title: str(i?.title, 'ชื่อ', 120, true), detail: str(i?.detail, 'รายละเอียด', 300),
      image: url(i?.image, 'รูป', { local: true, required: true }), url: url(i?.url, 'ลิงก์', { local: true, required: true }), active: i?.active === true,
    })) };
  }
  if (name === 'site') {
    const stats = list(d?.stats, 'ตัวเลข', 4, (i) => ({ value: str(i?.value, 'ตัวเลข', 30, true), label: str(i?.label, 'คำอธิบายตัวเลข', 120, true) }));
    if (stats.length !== 4) throw new UserError('ตัวเลขต้องมี 4 ช่อง');
    return {
      statsAsOf: str(d.statsAsOf, 'เดือนที่อัปเดต', 40, true), followersText: str(d.followersText, 'จำนวนผู้ติดตาม', 40, true), stats,
      contactEmail: email(d.contactEmail, 'อีเมลติดต่อ'), torEmail: email(d.torEmail, 'อีเมลต่อเพนกวิน'),
      ...Object.fromEntries([['youtubeUrl', 'YouTube'], ['facebookUrl', 'Facebook'], ['instagramUrl', 'Instagram'], ['lineUrl', 'LINE'], ['bookShopUrl', 'ร้านหนังสือ']].map(([k, n]) => [k, url(d[k], `ลิงก์ ${n}`, { required: true })])),
    };
  }
  throw new UserError('ไม่มีข้อมูลชุดนี้', 404);
}

export function checkImage(b64) {
  if (typeof b64 !== 'string' || !/^[A-Za-z0-9+/]+=*$/.test(b64)) throw new UserError('ไฟล์รูปไม่ถูกต้อง');
  if (b64.length > 2_800_000) throw new UserError('รูปใหญ่เกิน 2 MB');
  const h = atob(b64.slice(0, 24));
  if (h.startsWith('RIFF') && h.slice(8, 12) === 'WEBP') return 'webp';
  if (h.startsWith('\xff\xd8\xff')) return 'jpg';
  if (h.startsWith('\x89PNG')) return 'png';
  throw new UserError('ใช้ได้เฉพาะไฟล์รูป JPG, PNG หรือ WebP');
}

/** Images uploaded with this save: they can only land in public/uploads. */
export function checkPending(v) {
  return list(v, 'รูป', 60, (i) => {
    if (!/^\/uploads\/\d{4}\/\d{2}\/[0-9a-f-]{13}\.(webp|jpg|png)$/.test(i?.path) || !/^[0-9a-f]{40}$/.test(i?.sha)) throw new UserError('รูปที่แนบไม่ถูกต้อง');
    return { path: i.path, sha: i.sha };
  });
}
