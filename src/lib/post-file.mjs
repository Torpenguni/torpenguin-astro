// Reads and writes an article file (front matter + body) the same way everywhere.
// Dates stay as they are written, "2026-12-24T09:30:00", which this site means as Bangkok time.
import yaml from 'js-yaml';
import { createHash } from 'node:crypto';

export const hashOf = (text) => createHash('sha256').update(text, 'utf8').digest('hex');

const plain = (v) => {
  if (v instanceof Date) return v.toISOString().replace(/\.\d+Z$/, '');
  if (Array.isArray(v)) return v.map(plain);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)]));
  return v;
};

export function parsePost(text) {
  const m = text.replace(/^\uFEFF/, '').match(/^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)([\s\S]*)$/);
  if (!m) throw new Error('no front matter');
  return { data: plain(yaml.load(m[1])), body: m[2].trim() };
}

const ORDER = ['title', 'category', 'format', 'featured', 'draft', 'tags', 'excerpt', 'metaTitle', 'metaDescription', 'author', 'publishedAt', 'updatedAt', 'image', 'imageAlt'];
const DATE = /^\d{4}-\d\d-\d\d(T\d\d:\d\d(:\d\d)?)?$/;
const isDateKey = (k) => /(At|Date|Reviewed|Until)$/.test(k);

const empty = (v) => v === undefined || v === null || v === '' || v === false || (Array.isArray(v) && !v.length);

function write(key, v, pad = '') {
  if (typeof v === 'string') return `${pad}${key}: ${(isDateKey(key) && DATE.test(v)) || (['category', 'format', 'author'].includes(key) && /^[a-z][a-z-]*$/.test(v)) ? v : JSON.stringify(v)}`;
  if (Array.isArray(v)) {
    // One line: scripts/gen-redirects.mjs reads tags with a regular expression.
    if (key === 'tags') return `${pad}${key}: ${JSON.stringify(v)}`;
    return `${pad}${key}:\n${v.map((x) => {
      if (typeof x === 'string') return `${pad}  - ${JSON.stringify(x)}`;
      if (Array.isArray(x)) return `${pad}  - ${JSON.stringify(x)}`;
      const lines = Object.entries(x).filter(([, y]) => !empty(y)).map(([k, y]) => write(k, y, `${pad}    `));
      return `${pad}  - ${lines.join('\n').trimStart()}`;
    }).join('\n')}`;
  }
  if (v && typeof v === 'object') return `${pad}${key}:\n${Object.entries(v).filter(([, y]) => !empty(y)).map(([k, y]) => write(k, y, `${pad}  `)).join('\n')}`;
  return `${pad}${key}: ${v}`;
}

export function stringifyPost(data, body) {
  const keys = [...ORDER.filter((k) => k in data), ...Object.keys(data).filter((k) => !ORDER.includes(k))].filter((k) => /^\w+$/.test(k) && !empty(data[k]));
  return `---\n${keys.map((k) => write(k, data[k])).join('\n')}\n---\n\n${body.trim()}\n`;
}
