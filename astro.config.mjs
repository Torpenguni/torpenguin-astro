// @ts-check
import { defineConfig } from 'astro/config';

import sitemap from '@astrojs/sitemap';
import rehypeRaw from 'rehype-raw';
import rehypeNormalizeHeadings from './src/lib/rehype-normalize-headings.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// The sitemap is written after the pages are built, so it reads each page's own HTML:
// noindex pages (thin tags, search, empty categories) stay out, and articles get the
// date they were last changed.
const headOf = (pageUrl) => {
  const path = decodeURIComponent(new URL(pageUrl).pathname).replace(/^\/+|\/+$/g, '');
  const html = readFileSync(join('dist', path, 'index.html'), 'utf8');
  return html.slice(0, html.indexOf('</head>'));
};
const isNoindex = (head) => /<meta name="robots" content="noindex/.test(head);
const lastChanged = (head) =>
  (head.match(/property="article:modified_time" content="([^"]+)"/) ??
    head.match(/property="article:published_time" content="([^"]+)"/))?.[1];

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
      // Match the canonical URLs: no trailing slash, except the homepage.
      serialize: (item) => {
        const url = new URL(item.url);
        if (url.pathname !== '/') url.pathname = url.pathname.replace(/\/+$/, '');
        const lastmod = lastChanged(headOf(item.url));
        return { ...item, url: url.href, ...(lastmod ? { lastmod } : {}) };
      },
      filter: (page) => !isNoindex(headOf(page)),
    }),
  ],
});
