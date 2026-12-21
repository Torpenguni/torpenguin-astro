// @ts-check
import { defineConfig } from 'astro/config';

import sitemap from '@astrojs/sitemap';
import rehypeRaw from 'rehype-raw';
import rehypeNormalizeHeadings from './src/lib/rehype-normalize-headings.mjs';
import { readdirSync, readFileSync } from 'node:fs';

// Category pages with no posts are noindex, so keep them out of the sitemap too.
const CATEGORY_SLUGS = ['news', 'case-studies', 'trends', 'interviews', 'how-to', 'feasibility', 'supplier-guides'];
const usedCategories = new Set(
  readdirSync('./src/content/post')
    .filter((f) => f.endsWith('.md') || f.endsWith('.mdx'))
    .map((f) => readFileSync(`./src/content/post/${f}`, 'utf8'))
    .filter((src) => !/^draft:\s*true/m.test(src))
    .map((src) => src.match(/^category:\s*["']?([\w-]+)/m)?.[1]),
);
const emptyCategories = CATEGORY_SLUGS.filter((c) => !usedCategories.has(c));

// https://astro.build/config
export default defineConfig({
  site: 'https://torpenguin.com',

  build: {
    inlineStylesheets: 'auto',
  },

  vite: {
    preview: {
      allowedHosts: true,
    },
  },

  markdown: {
    // Imported posts are raw HTML with h5/h6 section headings and empty spacer
    // headings. Parse the HTML first, then normalize headings to h2/h3/...
    rehypePlugins: [rehypeRaw, rehypeNormalizeHeadings],
  },

  integrations: [
    sitemap({
      filter: (page) => {
        const path = new URL(page).pathname;
        if (emptyCategories.some((c) => path === `/${c}/`)) return false;
        // Newsletter page is noindex until an email service is configured.
        if (path === '/newsletter/' && !process.env.PUBLIC_NEWSLETTER_ACTION) return false;
        return true;
      },
    }),
  ],
});
