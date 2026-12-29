// Talks to Buffer (developers.buffer.com), which posts to Instagram and Facebook at the set time.
// Needs the secret BUFFER_API_KEY, with the scopes account:read, posts:read, posts:write, assets:read and assets:write.
import { Stop, str, type Row } from './core.ts';

const API = Deno.env.get('BUFFER_API_URL') ?? 'https://api.buffer.com';
const UPLOADS = Deno.env.get('BUFFER_UPLOAD_URL') ?? 'https://uploads.buffer.com';
export const bufferOn = () => !!Deno.env.get('BUFFER_API_KEY');
const auth = () => { const k = Deno.env.get('BUFFER_API_KEY'); if (!k) throw new Stop('buffer_off', 503); return { authorization: `Bearer ${k}` }; };

/** Buffer said no, in its own words. Fixing the post and sending it again is safe. */
export class Refused extends Error {}
/** Buffer did not answer a request that may have gone through. Sending again could post twice. */
export class Unsure extends Error {}

const wait = (s: number) => AbortSignal.timeout(s * 1000);
/** What an unsuccessful answer means. `write`: the request may have been carried out. */
function fault(status: number, code: string, write: boolean): Error {
  if (status === 401 || status === 403 || code === 'UNAUTHORIZED' || code === 'FORBIDDEN') return new Stop('buffer_key', 502);
  if (status === 429 || code === 'RATE_LIMIT_EXCEEDED') return new Stop('buffer_busy', 503);
  if (code === 'NOT_FOUND') return new Stop('buffer_gone', 404);
  if (status >= 500 || code === 'UNEXPECTED') return write ? new Unsure() : new Stop('buffer_down', 502);
  return new Stop('buffer_bad', 502);
}

async function ask(query: string, variables: Row, write = false): Promise<Row> {
  const headers = { ...auth(), 'content-type': 'application/json' };
  let r: Response, j: Row;
  try {
    const body = JSON.stringify({ query, variables });
    // Deno quietly repeats a request when a kept-open connection drops, which would post twice. It cannot repeat a stream.
    r = await fetch(API, { method: 'POST', headers, body: write ? new Blob([body]).stream() : body, signal: wait(30) });
    j = await r.json();
  } catch (e) { console.error('buffer', String(e)); throw write ? new Unsure() : new Stop('buffer_down', 502); }
  const e = j.errors?.[0];
  if (r.ok && !e && j.data) return j.data;
  // The message can repeat the post, so only the codes are logged.
  console.error('buffer', r.status, e?.extensions?.code ?? 'no code');
  throw fault(r.status, String(e?.extensions?.code ?? ''), write);
}

export type Channel = { id: string; org: string; slot: 'ig' | 'fb'; name: string; ok: boolean };
const SLOT: Record<string, 'ig' | 'fb'> = { instagram: 'ig', facebook: 'fb' };

/** The Instagram and Facebook accounts connected in Buffer. */
export async function channels(): Promise<Channel[]> {
  const orgs = (await ask('query { account { organizations { id } } }', {})).account.organizations as Row[];
  const all = await Promise.all(orgs.map(async (o) => ((await ask('query($input: ChannelsInput!) { channels(input: $input) { id service name displayName isDisconnected isLocked } }', { input: { organizationId: o.id } })).channels as Row[]).map((c) => ({ ...c, org: o.id }) as Row)));
  return all.flat().filter((c) => SLOT[c.service]).map((c) => ({ id: c.id, org: c.org, slot: SLOT[c.service], name: str(c.displayName || c.name, 120), ok: !c.isDisconnected && !c.isLocked }));
}

/** Hands Buffer a picture. Nothing is posted by this, so it may be repeated. Returns the id to attach. */
export async function upload(org: string, name: string, jpeg: Uint8Array): Promise<string> {
  let r: Response, j: Row;
  try {
    r = await fetch(`${UPLOADS}/uploads`, {
      method: 'POST', body: jpeg as BodyInit, signal: wait(60),
      headers: { ...auth(), 'tus-resumable': '1.0.0', 'content-type': 'application/offset+octet-stream', 'upload-length': String(jpeg.length), 'upload-metadata': `filename ${btoa(name)},organizationId ${btoa(org)}` },
    });
    j = await r.json().catch(() => ({}));
  } catch (e) { console.error('buffer upload', String(e)); throw new Stop('buffer_down', 502); }
  if (r.ok && j.id && j.status !== 'failed') return ready(org, j);
  console.error('buffer upload', r.status);
  if (r.status === 400 || r.status === 413 || r.status === 415 || r.status === 422) throw new Refused(str(j.error ?? j.message, 300) || 'Buffer ไม่รับรูป');
  throw fault(r.status, '', false);
}
async function ready(org: string, a: Row): Promise<string> {
  for (let n = 0; a.status === 'processing'; n++) {
    if (n === 4) throw new Stop('buffer_down', 502);
    await new Promise((r) => setTimeout(r, 5000));
    a = (await ask('query($input: AssetsInput!) { assets(input: $input) { edges { node { id status } } } }', { input: { organizationId: org, ids: [a.id] } })).assets.edges[0]?.node ?? a;
  }
  if (a.status === 'failed') throw new Refused('Buffer เปิดรูปไม่ได้');
  return a.id;
}

export type Post = { id: string; status: string; due: string | null; link: string | null; error: string };
const FIELDS = 'id status text dueAt externalLink error { message }';
const post = (p: Row): Post => ({ id: p.id, status: p.status, due: p.dueAt ?? null, link: /^https:\/\//.test(p.externalLink ?? '') ? p.externalLink : null, error: str(p.error?.message, 300) });

/** Puts a post in the queue, to go out by itself at `due`. */
export async function create(channel: string, slot: 'ig' | 'fb', text: string, due: string, assets: string[]): Promise<Post> {
  const input = {
    channelId: channel, text, schedulingType: 'automatic', mode: 'customScheduled', dueAt: due,
    assets: assets.map((id) => ({ image: { id } })),
    metadata: slot === 'ig' ? { instagram: { type: 'post', shouldShareToFeed: true } } : { facebook: { type: 'post' } },
  };
  const a = (await ask(`mutation($input: CreatePostInput!) { createPost(input: $input) { __typename ... on PostActionSuccess { post { ${FIELDS} } } ... on MutationError { message } } }`, { input }, true)).createPost;
  if (a?.post?.id) return post(a.post);
  if (a?.__typename === 'UnexpectedError' || a?.__typename === 'RestProxyError' || !a?.message) throw new Unsure();
  throw new Refused(str(a.message, 300));
}

export const read = async (id: string): Promise<Post> => post((await ask(`query($input: PostInput!) { post(input: $input) { ${FIELDS} } }`, { input: { id } })).post);

/** Posts on a channel that match what we sent, for when Buffer's answer never arrived. */
export async function find(org: string, channel: string, text: string, due: string): Promise<Post[]> {
  const near = (ms: number) => new Date(+new Date(due) + ms).toISOString();
  const d = await ask(`query($input: PostsInput!) { posts(first: 50, input: $input) { edges { node { ${FIELDS} } } } }`, { input: { organizationId: org, filter: { channelIds: [channel], startDate: near(-60e3), endDate: near(60e3) } } });
  return (d.posts.edges as Row[]).map((e) => e.node).filter((p) => p.text === text && Math.abs(+new Date(p.dueAt) - +new Date(due)) < 1000).map(post);
}

/** Takes a post out of the queue. Fine when it was gone already. */
export async function remove(id: string): Promise<void> {
  try {
    const a = (await ask('mutation($input: DeletePostInput!) { deletePost(input: $input) { __typename ... on DeletePostSuccess { id } ... on MutationError { message } } }', { input: { id } }, true)).deletePost;
    if (a?.__typename !== 'DeletePostSuccess') throw new Refused(str(a?.message, 300) || 'Buffer ไม่ยอมยกเลิก');
  } catch (e) { if (!(e instanceof Stop && e.code === 'buffer_gone')) throw e; }
}
