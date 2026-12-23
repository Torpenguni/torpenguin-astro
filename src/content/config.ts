import { defineCollection, z } from 'astro:content';

// Torpenguin posts. Editable via TinaCMS (/admin) — schema mirrors tina/config.ts.
const post = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    category: z.enum([
      'start-business',
      'operations',
      'cost-profit',
      'marketing',
      'mindset',
      'case-studies',
      'news',
      'events',
      'supplier-guides',
    ]),
    // Kind of piece inside a merged category: trends live in news, interviews in case-studies.
    format: z.enum(['trend', 'interview']).optional(),
    tags: z.array(z.string()).default([]),
    excerpt: z.string().default(''),
    keyPoints: z.array(z.string()).default([]),
    metaTitle: z.string().optional(),
    metaDescription: z.string().optional(),
    author: z.string().default('torpenguin'),
    publishedAt: z.coerce.date(),
    updatedAt: z.coerce.date().optional(),
    isPillar: z.boolean().default(false),
    featured: z.boolean().default(false), // lead story on the homepage; newest featured post wins
    youtubeUrl: z.string().url().optional(),
    youtubeTitle: z.string().optional(), // with youtubeDate: lets Google and AI read the clip as a video
    youtubeDate: z.coerce.date().optional(),
    isSponsored: z.boolean().default(false),
    sponsorName: z.string().optional(),
    image: z.string().optional(),
    sources: z
      .array(z.object({ label: z.string(), url: z.string() }))
      .default([]),
    faq: z
      .array(z.object({ q: z.string(), a: z.string() }))
      .default([]),
    // Article brief (Semafor/Axios-style labeled sections). All optional.
    whyItMatters: z.string().optional(), // "ทำไมเจ้าของร้านต้องรู้" — top of article
    torTake: z.string().optional(), // "มุมของต่อเพนกวิน" — only Tor's own view
    otherSide: z.string().optional(), // "อีกมุม" — the case against / a different view
    actions: z.array(z.string()).default([]), // "ร้านคุณควรทำอะไรต่อ"
    // Downloadable template/tool that goes with the article (Toast-style resource box).
    resource: z
      .object({
        title: z.string(),
        description: z.string().optional(),
        url: z.string(),
        label: z.string().optional(),
        gate: z.string().optional(), // short id; set it to ask for an email before the download
        ask: z.string().optional(), // headline: the question the tool answers
        // Paper bill drawn beside the form: rows of label + value, then the line everyone wants to know.
        bill: z.object({ head: z.string(), rows: z.array(z.tuple([z.string(), z.string()])), total: z.string() }).optional(),
      })
      .optional(),
    // Conflict-of-interest note shown at the top of the article.
    disclosure: z.string().optional(),
    // Supplier Guide structure — only used by the supplier-guides category.
    guide: z
      .object({
        productCategory: z.string(),
        lastReviewed: z.coerce.date().optional(),
        criteria: z
          .array(z.object({ name: z.string(), why: z.string(), check: z.string() }))
          .default([]),
        questions: z.array(z.string()).default([]),
        options: z
          .array(
            z.object({
              name: z.string(),
              url: z.string().optional(),
              bestFor: z.string(),
              notes: z.string().optional(),
              // How Penguin X is connected to this option. Shown as a badge.
              relationship: z
                .enum(['none', 'sponsored', 'affiliate', 'penguinx'])
                .default('none'),
            }),
          )
          .default([]),
      })
      .optional(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { post };
