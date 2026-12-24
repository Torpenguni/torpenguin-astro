import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import { categories, type Category } from '../data/categories';
import { excerptOf, readingTime, tagSlug } from './post-text';

export * from './post-text';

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
  imageAlt?: string;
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
    imageAlt: entry.data.imageAlt,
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
