// What the article page works out from an article's text: summary, reading time, author, tag addresses.
// No Astro imports, so the back office preview (src/cms/preview.ts) shows exactly what the site will.
interface Text { body?: string; data: { title: string; excerpt?: string } }

export interface Author {
  slug: string;
  name: string;
  bio: string;
}

export const authors: Record<string, Author> = {
  torpenguin: {
    slug: 'torpenguin',
    name: 'ทีม Torpenguin',
    bio: 'ทีมคอนเทนต์ของ Torpenguin นำโดยต่อเพนกวิน เราเล่าเรื่องธุรกิจอาหารแบบเจาะลึก จากคนที่ลงมือทำจริงและคุยกับเจ้าของร้านตัวจริงทั่วประเทศ',
  },
  desk: {
    slug: 'desk',
    name: 'กองบรรณาธิการ',
    bio: 'โต๊ะข่าวธุรกิจอาหารของ Torpenguin คัดและตรวจสอบเรื่องที่ส่งผลกับคนทำร้านจริง',
  },
};

export const getAuthor = (slug: string): Author =>
  authors[slug] ?? authors.torpenguin;

// URL-safe tag slug. Keeps Thai/word chars, replaces everything else (slashes,
// spaces, punctuation) with a hyphen so /tag/[tag] never breaks routing.
export function tagSlug(tag: string): string {
  return tag
    .trim()
    .toLowerCase()
    .replace(/[/\\\s]+/g, '-')
    .replace(/[^\p{L}\p{M}\p{N}-]+/gu, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'tag';
}

// Thai reading-time estimate from the raw markdown body (~400 chars/min).
export function readingTime(entry: Pick<Text, 'body'>): number {
  const chars = (entry.body ?? '').replace(/\s+/g, '').length;
  return Math.max(1, Math.round(chars / 400));
}

// Posts imported from WordPress carry an excerpt cut at 30 characters, often
// mid-word ("5 ตัวเลขที่เจ้าของร้านต้องรู้ท"). When the stored excerpt is that short
// stub, build a readable one from the article's opening paragraph instead.
const EXCERPT_MAX = 160;

function plainText(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\?{4,}/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&rsquo;|&lsquo;/g, "'")
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function trimToLength(text: string, max = EXCERPT_MAX): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

export function excerptOf(entry: Text): string {
  const stored = (entry.data.excerpt ?? '').trim();
  if (stored.length >= 60) return stored;
  const body = entry.body ?? '';
  // First paragraph with real text; fall back to the whole body.
  const paragraphs = [...body.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
    .map((m) => plainText(m[1]))
    .filter((t) => t.length >= 40);
  // Markdown posts (written in Markdown): first plain paragraph, markup stripped.
  const mdParagraph = body
    .split(/\n\s*\n/)
    .map((block) =>
      plainText(
        block
          .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
          .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
          .replace(/^[#>\-*\s]+/gm, '')
          .replace(/[*_`]/g, ''),
      ),
    )
    .find((t) => t.length >= 40);
  // Many posts open by repeating the headline: skip that, and join short paragraphs
  // until there is enough to describe the article.
  const norm = (t: string) => t.replace(/[^\p{L}\p{M}\p{N}]+/gu, '');
  const title = norm(entry.data.title);
  let lead = '';
  for (const p of paragraphs) {
    if (norm(p) === title) continue;
    lead = lead ? `${lead} ${p}` : p;
    if (lead.length >= 100) break;
  }
  const source = (lead || paragraphs[0]) ?? mdParagraph ?? plainText(body);
  return source ? trimToLength(source) : stored;
}
