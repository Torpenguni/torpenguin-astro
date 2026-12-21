import { getCollection, getEntry, type CollectionEntry } from 'astro:content';

export type PostEntry = CollectionEntry<'post'>;

// Flattened shape used by cards/lists (PostCard, PostGrid, archives).
export interface PostMeta {
  slug: string;
  title: string;
  category: string;
  tags: string[];
  excerpt: string;
  author: string;
  publishedAt: Date;
  updatedAt?: Date;
  readingTime: number;
  isSponsored: boolean;
  sponsorName?: string;
  image?: string;
}

export interface Author {
  slug: string;
  name: string;
  bio: string;
}

export const authors: Record<string, Author> = {
  torpenguin: {
    slug: 'torpenguin',
    name: 'กองบรรณาธิการ Torpenguin',
    bio: 'ทีมเขียนของ Torpenguin สื่อธุรกิจร้านอาหารของต่อเพนกวิน คนที่อยู่ในวงการร้านอาหารมากว่า 13 ปี และเขียนหนังสือธุรกิจร้านอาหารมาแล้ว 7 เล่ม',
  },
  desk: {
    slug: 'desk',
    name: 'กองบรรณาธิการ',
    bio: 'โต๊ะข่าวธุรกิจอาหารของ Torpenguin คัดและตรวจสอบเรื่องที่ส่งผลกับคนทำร้านจริง',
  },
};

export const getAuthor = (slug: string): Author =>
  authors[slug] ?? authors.torpenguin;

// URL-safe tag slug. Keeps letters, digits AND combining marks (\p{M}) — Thai
// vowels/tone marks are combining marks, so without \p{M} "ชีสเค้ก" became
// "ชสเคก" and different tags collided on one URL.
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
export function readingTime(entry: PostEntry): number {
  const chars = (entry.body ?? '').replace(/\s+/g, '').length;
  return Math.max(1, Math.round(chars / 400));
}

export function toMeta(entry: PostEntry): PostMeta {
  return {
    slug: entry.slug,
    title: entry.data.title,
    category: entry.data.category,
    tags: entry.data.tags,
    excerpt: describe(entry),
    author: entry.data.author,
    publishedAt: entry.data.publishedAt,
    updatedAt: entry.data.updatedAt,
    readingTime: readingTime(entry),
    isSponsored: entry.data.isSponsored,
    sponsorName: entry.data.sponsorName,
    image: entry.data.image,
  };
}

const byNewest = (a: PostEntry, b: PostEntry) =>
  b.data.publishedAt.getTime() - a.data.publishedAt.getTime();

// Memoised: Nav, Footer, sitemaps and every page ask for the full list, and
// rebuilding it 2,600+ times turned a 40-second build into several minutes.
let entriesCache: Promise<PostEntry[]> | null = null;
let postsCache: Promise<PostMeta[]> | null = null;

/** All published entries, newest first. */
export function getAllEntries(): Promise<PostEntry[]> {
  entriesCache ??= getCollection('post', ({ data }) => !data.draft).then((all) =>
    all.sort(byNewest),
  );
  return entriesCache;
}

export function getAllPosts(): Promise<PostMeta[]> {
  postsCache ??= getAllEntries().then((all) => all.map(toMeta));
  return postsCache;
}

export async function getPostsByCategory(slug: string): Promise<PostMeta[]> {
  return (await getAllPosts()).filter((p) => p.category === slug);
}

// Match posts whose any tag slugifies to the given slug.
export async function getPostsByTag(slug: string): Promise<PostMeta[]> {
  return (await getAllPosts()).filter((p) => p.tags.some((t) => tagSlug(t) === slug));
}

// All distinct tag slugs, each with a display label (first raw tag seen).
export async function getAllTagSlugs(): Promise<{ slug: string; label: string }[]> {
  const all = await getAllEntries();
  const map = new Map<string, string>();
  for (const e of all) for (const t of e.data.tags) {
    const s = tagSlug(t);
    if (!map.has(s)) map.set(s, t);
  }
  return [...map].map(([slug, label]) => ({ slug, label }));
}

export async function howToCount(tag: string): Promise<number> {
  return (await getPostsByCategory('how-to')).filter((p) =>
    p.tags.some((t) => tagSlug(t) === tagSlug(tag)),
  ).length;
}

export async function getPostsByAuthor(slug: string): Promise<PostMeta[]> {
  return (await getAllEntries()).filter((e) => e.data.author === slug).map(toMeta);
}

/** Single article entry (full data + .render()). */
export async function getPostEntry(slug: string): Promise<PostEntry | undefined> {
  return getEntry('post', slug);
}

/** Related: same category first, then shared tags; never the post itself. */
export async function getRelated(entry: PostEntry, n = 4): Promise<PostMeta[]> {
  const all = await getAllEntries();
  return all
    .filter((e) => e.slug !== entry.slug)
    .map((e) => {
      let score = e.data.category === entry.data.category ? 2 : 0;
      score += e.data.tags.filter((t) => entry.data.tags.includes(t)).length;
      return { e, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || byNewest(a.e, b.e))
    .slice(0, n)
    .map((x) => toMeta(x.e));
}

// ---------------------------------------------------------------------------
// Meta description. Most imported posts carry a WordPress excerpt that was cut
// at ~30 characters (often mid-word, often just the start of the title), which
// is useless as a search snippet. When that happens we build one from the first
// real paragraph of the body, cut on a Thai word boundary.
const stripHtml = (html: string) =>
  html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#8230;|&hellip;/g, '…')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#\d+;|&[a-z]+;/gi, ' ')
    .replace(/\?{2,}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const segmenter =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter('th', { granularity: 'word' })
    : null;

/** Cut text to at most `max` chars without breaking a Thai word. */
export function clip(text: string, max = 155): string {
  if (text.length <= max) return text;
  if (!segmenter) return text.slice(0, max).trim() + '…';
  let out = '';
  for (const { segment } of segmenter.segment(text)) {
    if ((out + segment).length > max) break;
    out += segment;
  }
  return out.trim().replace(/[,、:;–-]$/, '') + '…';
}

/** True when the stored excerpt is too thin to show or use as a snippet. */
export function isWeakExcerpt(excerpt: string, title: string): boolean {
  const e = excerpt.trim();
  return e.length < 60 || title.replace(/\s+/g, ' ').startsWith(e.replace(/…$/, ''));
}

export function describe(entry: PostEntry): string {
  const d = entry.data;
  if (d.metaDescription) return d.metaDescription;
  if (!isWeakExcerpt(d.excerpt, d.title)) return clip(stripHtml(d.excerpt));
  const paras = (entry.body ?? '').match(/<p[^>]*>[\s\S]*?<\/p>/gi) ?? [];
  for (const p of paras) {
    const text = stripHtml(p);
    // skip lines that are only the truncated title/excerpt or too short to say anything
    if (text.length >= 60 && !d.title.startsWith(text.slice(0, 20))) return clip(text);
  }
  const plain = stripHtml(entry.body ?? '');
  return plain ? clip(plain) : d.title;
}
