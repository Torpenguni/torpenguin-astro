import { defineCollection } from 'astro:content';
import { postSchema } from '../lib/post-schema.mjs';

// Torpenguin posts. Editable at /admin (see src/cms and docs/cms.md).
const post = defineCollection({ type: 'content', schema: postSchema });

export const collections = { post };
