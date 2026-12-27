// What a SpoonAsia article holds. The site's own copy (src/lib/post-schema.mjs in spoonasia-astro) decides what gets built;
// this one lets the back office say what is wrong before anything is sent. Keep the two the same.
import { z } from 'astro/zod';

/** Sections an editor can write in: where the files live, and the topics each one offers. */
export const SECTIONS = {
  news: {
    label: 'News', dir: 'src/content/market-watch', path: '/market-watch',
    topics: ['Market outlook', 'Retail property', 'Brand entry', 'Operators', 'Suppliers', 'M&A', 'Events'].map((t) => ({ value: t, label: t })),
  },
  analysis: {
    label: 'Analysis', dir: 'src/content/articles', path: '/analysis',
    topics: [
      { value: 'market-entry', label: 'Market Entry' },
      { value: 'neighborhood-alpha', label: 'Neighborhood Alpha' },
      { value: 'markets', label: 'Markets' },
      { value: 'operators', label: 'Operators' },
      { value: 'unit-economics', label: 'Unit Economics' },
      { value: 'supplier-intel', label: 'Supplier Intel' },
      { value: 'investment', label: 'Investment' },
    ],
  },
};
/** Languages an article can be written in. Japanese and Korean pieces are written for those readers, under their own address. */
export const LANGS = {
  en: { label: 'English', th: 'อังกฤษ', path: '', locale: 'en_US' },
  ja: { label: '日本語', th: 'ญี่ปุ่น', path: '/ja', locale: 'ja_JP' },
  ko: { label: '한국어', th: 'เกาหลี', path: '/ko', locale: 'ko_KR' },
};
/** Countries we write for first. A country gets its own page once enough articles name it (src/pages/for). */
export const MARKETS = {
  singapore: { label: 'Singapore', th: 'สิงคโปร์' },
  malaysia: { label: 'Malaysia', th: 'มาเลเซีย' },
  japan: { label: 'Japan', th: 'ญี่ปุ่น' },
  'south-korea': { label: 'South Korea', th: 'เกาหลีใต้' },
};
/** Where an article lives on the site. */
export const urlOf = (section, slug, lang = 'en') => `${lang === 'en' ? SECTIONS[section].path : LANGS[lang].path}/${slug}/`;
export const topicLabel = (section, value) => SECTIONS[section]?.topics.find((t) => t.value === value)?.label;

const shared = {
  dek: z.string(),
  author: z.string().default('SpoonAsia Desk'),
  date: z.coerce.date(),
  updated: z.coerce.date().optional(),
  image: z.string().optional(),
  imageAlt: z.string().optional(),
  imageCredit: z.string().optional(), // "Name · CC BY 4.0"
  imageCreditUrl: z.string().url().optional(),
  sources: z.array(z.object({ label: z.string(), url: z.string().url() })).default([]),
  // Being found: who the piece is for and the question it answers. All optional.
  lang: z.enum(['en', 'ja', 'ko']).default('en'),
  markets: z.array(z.enum(['singapore', 'malaysia', 'japan', 'south-korea'])).default([]),
  question: z.string().optional(), // for the writers; not shown
  seoTitle: z.string().optional(), // the title in search results, when the headline is too long for it
  points: z.array(z.string()).default([]), // the answer in short, shown above the text
  faq: z.array(z.object({ q: z.string(), a: z.string() })).default([]),
  pair: z.string().optional(), // file name of the English article this one is a version of
  plan: z.string().optional(), // id in search-plan.ts
  draft: z.boolean().default(false),
  // Test content: tagged on homepage cards and kept out of search.
  sample: z.boolean().default(false),
};

export const articleSchema = z.object({
  title: z.string(),
  category: z.enum(['unit-economics', 'neighborhood-alpha', 'market-entry', 'supplier-intel', 'manufacturing', 'markets', 'operators', 'investment', 'founder-stories', 'deals', 'torpenguin']),
  tag: z.string(),
  readTime: z.string().optional(), // worked out from the text when empty
  ...shared,
});
export const newsSchema = z.object({ headline: z.string(), tag: z.string(), ...shared });
export const schemaOf = (section) => (section === 'news' ? newsSchema : articleSchema);

/** The back office knows one kind of article: { section, title, topic, … }. These two turn it into a file's front matter and back. */
export function toFile({ section, title, topic, ...rest }) {
  if (rest.sources) rest.sources = rest.sources.map(({ label, url }) => ({ label, url })); // always in this order
  return section === 'news' ? { headline: title, tag: topic, ...rest } : { title, category: topic, tag: topicLabel('analysis', topic) ?? topic, ...rest };
}
export function fromFile(section, data) {
  if (section === 'news') { const { headline, tag, ...rest } = data; return { section, title: headline, topic: tag, ...rest }; }
  const { title, category, tag: _tag, ...rest } = data;
  return { section, title, topic: category, ...rest };
}
