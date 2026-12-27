// For the "cms-publish" GitHub workflow only. It proves who it is with GitHub's own signed token, so no shared secret is stored.
import { createRemoteJWKSet, jwtVerify } from 'npm:jose@5.9.6';
import { db, Stop, str, ok, WORKFLOW, type Action, type Row } from './core.ts';
import { BRANDS } from './brands.ts';

const jwks = createRemoteJWKSet(new URL('https://token.actions.githubusercontent.com/.well-known/jwks'));

/** Which brand's repository is asking. It only ever gets that brand's articles. */
async function workflow(req: Request): Promise<string> {
  try {
    const { payload: p } = await jwtVerify((req.headers.get('authorization') ?? '').replace(/^Bearer /, ''), jwks, { issuer: 'https://token.actions.githubusercontent.com' });
    const [brand, B] = Object.entries(BRANDS).find(([, x]) => x.repoId === p.repository_id) ?? [];
    if (brand && B && p.aud === B.audience && p.ref === 'refs/heads/main' && String(p.job_workflow_ref).startsWith(`${B.repo}/.github/workflows/${WORKFLOW}@`) && ['schedule', 'workflow_dispatch'].includes(String(p.event_name))) return brand;
  } catch (e) { console.error('workflow token', String(e)); }
  throw new Stop('workflow_only', 403);
}

export const publishing: Record<string, Action> = {
  async queue(req) {
    const brand = await workflow(req);
    return { posts: ok(await db.from('cms_posts').select('id,slug,data,body,version,base_hash,live_hash,updated_by_name').eq('brand', brand).eq('status', 'queued').lte('publish_at', new Date().toISOString()).order('publish_at').limit(20)) };
  },
  async done(req, b) {
    const brand = await workflow(req);
    for (const r of (b.results ?? []) as Row[]) {
      if (r.ok) {
        // Keep both texts, the replaced one and the new one, so an editor can go back.
        const keep = [r.before && { slug: r.slug, hash: r.before.hash, data: r.before.data, body: r.before.body, who: null, at: null }, r.after && { slug: r.slug, hash: r.hash, data: r.after.data, body: r.after.body, who: str(r.who, 80), at: new Date().toISOString() }].filter(Boolean);
        for (const v of keep) { const { error } = await db.from('cms_versions').insert({ ...v, brand }); if (error && error.code !== '23505') console.error('version', error); }
        const old = ok(await db.from('cms_posts').select('base_hash').eq('id', r.id).eq('brand', brand).maybeSingle()) as Row | null;
        if (!old) continue;
        const sent = { ...(old.base_hash === r.hash ? {} : { prev_hash: old.base_hash }), base_hash: r.hash, live_hash: r.hash, live_at: new Date().toISOString() };
        const hit = ok(await db.from('cms_posts').update({ ...sent, status: 'live', error: null }).eq('id', r.id).eq('brand', brand).eq('version', r.version).eq('status', 'queued').select('id')) as Row[];
        // Edited again while this was being sent: keep the newer draft, but note what is on the site now.
        if (!hit.length) ok(await db.from('cms_posts').update(sent).eq('id', r.id).eq('brand', brand));
      } else ok(await db.from('cms_posts').update({ status: 'failed', error: str(r.error, 500) }).eq('id', r.id).eq('brand', brand).eq('version', r.version).eq('status', 'queued'));
    }
    return {};
  },
};
