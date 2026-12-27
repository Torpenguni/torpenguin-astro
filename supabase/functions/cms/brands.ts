// What differs between brands. Everything else in the back office is the same for all of them.
// A new brand: add it here, in src/cms/brands and in the checks on "brand" in the database.
import { Stop, str, type Row } from './core.ts';

export interface Brand {
  name: string;
  site: string;                 // where its articles are read; also where its current files are fetched from
  repo: string; repoId: string; // GitHub repository that builds the site
  audience: string;             // name its publishing workflow uses when it asks for a token
  token: () => string | undefined; // GitHub token that may start that workflow
  promo?: boolean;              // has the rotating posters on its homepage
  social?: boolean;             // has layouts for social posts
  slug: RegExp; reserved: string[];
  fixed: string[];              // front matter that is part of the address, so it cannot change once live
  check: (data: Row, publish: boolean) => void;
}

const shared = () => Deno.env.get('GH_DISPATCH_TOKEN');
const CATEGORIES = ['start-business', 'operations', 'cost-profit', 'marketing', 'mindset', 'case-studies', 'news', 'events', 'supplier-guides'];
// Keep in step with src/cms/brands/spoonasia/schema.ts, and with SECTIONS in src/lib/post-schema.mjs of the SpoonAsia site.
const TOPICS: Record<string, string[]> = {
  news: ['Market outlook', 'Retail property', 'Brand entry', 'Operators', 'Suppliers', 'M&A', 'Events'],
  analysis: ['market-entry', 'neighborhood-alpha', 'markets', 'operators', 'unit-economics', 'supplier-intel', 'investment'],
};

export const BRANDS: Record<string, Brand> = {
  torpenguin: {
    name: 'Torpenguin', site: 'https://torpenguin.com', repo: 'Torpenguni/torpenguin-astro', repoId: '1253444295', audience: 'torpenguin-cms', token: shared,
    promo: true, social: true,
    slug: /^[\p{L}\p{N}][\p{L}\p{M}\p{N}%._-]*$/u,
    reserved: [...CATEGORIES, 'trends', 'interviews', 'how-to', 'feasibility', 'about', 'partner', 'contact', 'privacy', 'terms', 'search', 'watch', 'tag', 'author', 'admin', 'imported', 'page', 'newsletter', 'editorial-policy', 'index'],
    fixed: [],
    check(data, publish) { if ((publish || data.category) && !CATEGORIES.includes(data.category)) throw new Stop('no_category'); },
  },
  spoonasia: {
    // Set SPOON_SITE to https://spoonasia.com once the domain points at the site.
    name: 'SpoonAsia', site: Deno.env.get('SPOON_SITE') ?? 'https://spoonasia-astro-production.up.railway.app', repo: 'Torpenguni/spoonasia-astro', repoId: '1237889296', audience: 'spoonasia-cms',
    token: () => Deno.env.get('SPOON_GH_DISPATCH_TOKEN') ?? shared(),
    slug: /^[a-z0-9][a-z0-9-]*$/,
    reserved: [...TOPICS.analysis, 'manufacturing', 'founder-stories', 'deals', 'torpenguin', 'daily', 'weekly', 'index', 'admin'],
    fixed: ['section'],
    check(data, publish) {
      if (!Object.hasOwn(TOPICS, String(data.section))) throw new Stop('no_section');
      if ((publish || data.topic) && !TOPICS[data.section].includes(data.topic)) throw new Stop('no_topic');
    },
  },
};
export const brandOf = (v: unknown): string => { const b = str(v, 40) || 'torpenguin'; if (!Object.hasOwn(BRANDS, b)) throw new Stop('no_brand'); return b; };
