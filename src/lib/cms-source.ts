// Article files as they are in this build, for the back office (/admin).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { slug as urlSlug } from 'github-slugger';
import { parsePost, hashOf } from './post-file.mjs';

const DIR = 'src/content/post';

export interface SourcePost { slug: string; key: string; hash: string; url: string; data: Record<string, any>; body: string }

let cache: SourcePost[] | undefined;
export function sourcePosts(): SourcePost[] {
  if (cache && import.meta.env.PROD) return cache;
  cache = readdirSync(DIR).filter((f) => f.endsWith('.md')).map((f) => {
    const text = readFileSync(join(DIR, f), 'utf8');
    const slug = f.slice(0, -3);
    const { data, body } = parsePost(text);
    // `key` names the JSON file: long Thai names would not fit a file name with a longer ending.
    return { slug, key: hashOf(slug).slice(0, 20), hash: hashOf(text), url: `/${data.category}/${slug.split('/').map((s) => urlSlug(s)).join('/')}`, data, body };
  });
  return cache;
}
