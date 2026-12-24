import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import { categories, type Category } from '../data/categories';

export type PostEntry = CollectionEntry<'post'>;

// Flattened shape used by cards/lists (PostCard, PostGrid, archives).
export interface PostMeta {
  slug: string;
  title: string;
  category: string;
  format?: 'trend' | 'interview';
  tags: string[];
  excerpt: string;
  author: string;
  publishedAt: Date;
  updatedAt?: Date;
  readingTime: number;
  isSponsored: boolean;
  featured: boolean;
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
export function readingTime(entry: PostEntry): number {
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

export function excerptOf(entry: PostEntry): string {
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

export function toMeta(entry: PostEntry): PostMeta {
  return {
    slug: entry.slug,
    title: entry.data.title,
    category: entry.data.category,
    format: entry.data.format,
    tags: entry.data.tags,
    excerpt: excerptOf(entry),
    author: entry.data.author,
    publishedAt: entry.data.publishedAt,
    updatedAt: entry.data.updatedAt,
    readingTime: readingTime(entry),
    isSponsored: entry.data.isSponsored,
    featured: entry.data.featured,
    sponsorName: entry.data.sponsorName,
    image: entry.data.image,
  };
}

const byNewest = (a: PostEntry, b: PostEntry) =>
  b.data.publishedAt.getTime() - a.data.publishedAt.getTime();

/** All published entries, newest first. */
export async function getAllEntries(): Promise<PostEntry[]> {
  const all = await getCollection('post', ({ data }) => !data.draft);
  return all.sort(byNewest);
}

export async function getAllPosts(): Promise<PostMeta[]> {
  return (await getAllEntries()).map(toMeta);
}

/** Categories that have at least one published post (empty ones are hidden from menus). */
export async function getActiveCategories(): Promise<Category[]> {
  const entries = await getAllEntries();
  const used = new Set<string>(entries.map((e) => e.data.category));
  // The supplier page also lists supplier stories filed under other categories.
  if (entries.some(isSupplierStory)) used.add('supplier-guides');
  return categories.filter((c) => used.has(c.slug));
}

const secondarySlugs = new Set(categories.filter((c) => c.secondary).map((c) => c.slug));

/** Active categories for the main menu (secondary ones are linked from the footer only). */
export async function getMenuCategories(): Promise<Category[]> {
  return (await getActiveCategories()).filter((c) => !c.secondary);
}

/** Editorial posts, newest first: everything except our own event announcements. */
export async function getEditorialPosts(): Promise<PostMeta[]> {
  return (await getAllPosts()).filter((p) => !secondarySlugs.has(p.category));
}

const isSupplierStory = (e: PostEntry) => e.data.isSponsored && !!e.data.sponsorName;

/** Stories made with a supplier, from every category: the "รู้จักซัพพลายเออร์" part of the supplier page. */
export async function getSupplierStories(): Promise<PostMeta[]> {
  return (await getAllEntries()).filter(isSupplierStory).map(toMeta);
}

export async function getPostsByCategory(slug: string): Promise<PostMeta[]> {
  return (await getAllEntries()).filter((e) => e.data.category === slug).map(toMeta);
}

// Match posts whose any tag slugifies to the given slug.
export async function getPostsByTag(slug: string): Promise<PostMeta[]> {
  return (await getAllEntries())
    .filter((e) => e.data.tags.some((t) => tagSlug(t) === slug))
    .map(toMeta);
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

export async function subTopicCount(tag: string): Promise<number> {
  return (await getPostsByTag(tagSlug(tag))).length;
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
