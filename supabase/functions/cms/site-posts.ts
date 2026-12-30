// Articles for the other brands' websites: written and approved here, then handed to each site in its own way.
//   spoonasia  into the queue of SpoonAsia's own back office (table spoon_cms_posts), which builds and publishes it
//   cafcon     as a pull request in Torpenguni/cafcon-web; the team merging it is what puts it on the site
//   restech    nowhere yet: that site has no article pages, so approved articles wait here
// Torpenguin's own articles are in articles.ts and are not touched by any of this.
import { db, member, Stop, str, ok, log, type Action, type Member, type Row } from './core.ts';
import { isSite, sees } from './sites.ts';

const UNSAFE = /<\s*(script|style|object|embed|form|base|meta|link|iframe)\b|<[^>]*\son\w+\s*=|(?:href|src)\s*=\s*["']?\s*(?:javascript|data|vbscript):|\]\(\s*(?:javascript|data|vbscript):/i;
const LINK = /^https:\/\/[^\s"'<>]+$/, DAY = /^\d{4}-\d{2}-\d{2}$/, SLUG = /^[a-z0-9][a-z0-9-]{2,99}$/;
const list = (v: unknown, n: number): Row[] => (Array.isArray(v) ? v.slice(0, n) : []);
const texts = (v: unknown, n: number, len: number) => list(v, n).map((x) => str(x, len)).filter(Boolean);
const day = (v: unknown) => (DAY.test(String(v)) ? String(v) : new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10));
const drop = (o: Row) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && !(Array.isArray(v) && !v.length)));

// The sites' own lists. SpoonAsia: supabase/functions/spoon-cms/articles.ts in its repository. Cafcon: src/lib/articles.ts there.
const TOPICS: Record<string, string[]> = {
  news: ['Market outlook', 'Retail property', 'Brand entry', 'Operators', 'Suppliers', 'M&A', 'Events'],
  analysis: ['market-entry', 'neighborhood-alpha', 'markets', 'operators', 'unit-economics', 'supplier-intel', 'investment'],
};
const TAKEN = [...TOPICS.analysis, 'manufacturing', 'founder-stories', 'deals', 'torpenguin', 'daily', 'weekly', 'index', 'admin'];
const CAFCON = ['open-a-cafe', 'cost-profit', 'marketing-ai', 'events'];
const RESTECH = ['world-tech', 'know-how', 'ingredient-tips', 'machine-tips', 'thai-supply', 'supplier', 'interview', 'review'];

type Kind = { fields(d: Row): Row; lacks(d: Row): string | null; send?(m: Member, r: Row): Promise<string> };
const image = (v: unknown) => { const s = str(v, 400); return !s || LINK.test(s) ? s : ''; };
const KINDS: Record<string, Kind> = {
  spoonasia: {
    fields: (d) => drop({ section: Object.hasOwn(TOPICS, String(d.section)) ? d.section : 'news', topic: TOPICS[String(d.section)]?.includes(d.topic) ? d.topic : '', title: str(d.title, 300), seoTitle: str(d.seoTitle, 120), dek: str(d.dek, 400), author: str(d.author, 80) || 'SpoonAsia Desk', date: day(d.date), image: image(d.image), imageAlt: str(d.imageAlt, 300), imageCredit: str(d.imageCredit, 200), points: texts(d.points, 6, 300), sources: list(d.sources, 20).map((x) => ({ label: str(x?.label, 200), url: str(x?.url, 600) })).filter((x) => x.label && LINK.test(x.url)) }),
    lacks: (d) => (!d.topic ? 'no_topic' : !d.dek ? 'no_dek' : d.image && !d.imageCredit ? 'no_credit' : !d.sources?.length ? 'no_source' : null),
    async send(m, r) {
      if (TAKEN.includes(r.slug)) throw new Stop('bad_slug');
      const now = new Date().toISOString(), row = { data: r.data, body: r.body, status: 'queued', publish_at: now, error: null, updated_by: m.user_id, updated_by_name: r.created_by_name, updated_at: now };
      const old = ok(await db.from('spoon_cms_posts').select('id,version').eq('slug', r.slug).maybeSingle()) as Row | null;
      // Only an article first sent from here is replaced; any other with this address belongs to SpoonAsia's own back office.
      if (old && r.sent_id !== old.id) throw new Stop('slug_taken', 409);
      if (old && r.sent_version !== old.version) throw new Stop('changed_there', 409); // edited since, in SpoonAsia's own back office
      const p = ok(old ? await db.from('spoon_cms_posts').update({ ...row, version: old.version + 1 }).eq('id', old.id).eq('version', old.version).select('id,version').maybeSingle() : await db.from('spoon_cms_posts').insert({ ...row, slug: r.slug, created_by_name: r.created_by_name }).select('id,version').single()) as Row | null;
      if (!p) throw new Stop('changed', 409);
      ok(await db.from('site_posts').update({ sent_id: p.id, sent_version: p.version }).eq('id', r.id));
      return `https://spoonasia.com${r.data.section === 'news' ? '/market-watch' : '/analysis'}/${r.slug}/`;
    },
  },
  cafcon: {
    fields: (d) => drop({ title: str(d.title, 300), seoTitle: str(d.seoTitle, 120), description: str(d.description, 155), category: CAFCON.includes(d.category) ? d.category : '', author: str(d.author, 80) || 'ทีม Cafcon', date: day(d.date), cover: /^[a-z0-9-]{1,60}$/.test(d.cover) ? d.cover : '', coverAlt: str(d.coverAlt, 300), answer: str(d.answer, 800), faq: list(d.faq, 10).map((x) => ({ q: str(x?.q, 200), a: str(x?.a, 800) })).filter((x) => x.q && x.a), sources: list(d.sources, 20).map((x) => ({ title: str(x?.title, 200), url: str(x?.url, 600) })).filter((x) => x.title && LINK.test(x.url)) }),
    lacks: (d) => (!d.category ? 'no_category' : !d.description ? 'no_dek' : !d.answer ? 'no_answer' : !d.cover || !d.coverAlt ? 'no_cover' : null),
    send: pull,
  },
  restech: {
    fields: (d) => drop({ title: str(d.title, 300), description: str(d.description, 155), category: RESTECH.includes(d.category) ? d.category : '', author: str(d.author, 80) || 'ทีม Restech', date: day(d.date), sponsor: str(d.sponsor, 120), image: image(d.image), imageAlt: str(d.imageAlt, 300), sources: list(d.sources, 20).map((x) => ({ title: str(x?.title, 200), url: str(x?.url, 600) })).filter((x) => x.title && LINK.test(x.url)) }),
    lacks: (d) => (!d.category ? 'no_category' : !d.description ? 'no_dek' : !d.sources?.length ? 'no_source' : null),
  },
};

/** An article as Cafcon's site keeps it: front matter, then the text. Every value is quoted, so nothing typed here can add a field of its own. */
export const cafconFile = (d: Row, body: string) => `---\n${Object.entries({ ...d, status: 'published' }).map(([k, v]) => `${k}: ${k === 'date' ? v : JSON.stringify(v)}`).join('\n')}\n---\n${body.trim()}\n`;

// Secret CAFCON_GH_TOKEN: a fine-grained GitHub token for Torpenguni/cafcon-web only, Contents and Pull requests: read and write.
const CAFCON_REPO = 'Torpenguni/cafcon-web';
export const canPull = () => !!Deno.env.get('CAFCON_GH_TOKEN');
async function git(path: string, method = 'GET', body?: Row): Promise<{ status: number; j: any }> {
  const r = await fetch(`${Deno.env.get('GITHUB_BASE_URL') ?? 'https://api.github.com'}/repos/${CAFCON_REPO}${path}`, { method, signal: AbortSignal.timeout(20_000), headers: { authorization: `Bearer ${Deno.env.get('CAFCON_GH_TOKEN')}`, accept: 'application/vnd.github+json', 'user-agent': 'torpenguin-cms' }, body: body && JSON.stringify(body) }).catch(() => null);
  if (!r) throw new Stop('site_down', 502);
  if ([401, 403].includes(r.status)) throw new Stop('site_key', 502);
  return { status: r.status, j: await r.json().catch(() => ({})) };
}
/** One branch and one pull request for each article. Sent again after a change, the same pull request is updated. Nothing here merges it. */
async function pull(m: Member, r: Row): Promise<string> {
  if (!canPull()) throw new Stop('site_off', 503);
  const branch = `content/${r.slug}`, path = `/contents/content/articles/${r.slug}.md`;
  const need = (x: { status: number; j: any }, ...good: number[]) => { if (!good.includes(x.status)) { console.error('cafcon', x.status, String(x.j?.message ?? '').slice(0, 200)); throw new Stop('site_down', 502); } return x.j; };
  const live = await git(`${path}?ref=main`);
  if (live.status === 200 && !r.sent_id) throw new Stop('slug_taken', 409); // an article of the site's own, edited in its repository
  const open = need(await git(`/pulls?state=open&head=Torpenguni:${encodeURIComponent(branch)}`), 200)[0];
  if (!open) {
    const main = need(await git('/git/ref/heads/main'), 200).object.sha;
    const made = await git('/git/refs', 'POST', { ref: `refs/heads/${branch}`, sha: main });
    if (made.status === 422) need(await git(`/git/refs/heads/${branch}`, 'PATCH', { sha: main, force: true }), 200); // left over from an article already merged or closed
    else need(made, 201);
  }
  const old = await git(`${path}?ref=${encodeURIComponent(branch)}`), text = new TextEncoder().encode(cafconFile(r.data, r.body));
  let bin = ''; for (const b of text) bin += String.fromCharCode(b);
  need(await git(path, 'PUT', { branch, message: `บทความ: ${r.data.title}`, content: btoa(bin), ...(old.status === 200 ? { sha: old.j.sha } : {}) }), 200, 201);
  const pr = open ?? need(await git('/pulls', 'POST', { base: 'main', head: branch, title: `บทความ: ${r.data.title}`, body: `เขียนโดย ${r.created_by_name} อนุมัติโดย ${m.name} ส่งมาจากหลังบ้าน\n\nตรวจลิงก์ตัวอย่างที่ Cloudflare คอมเมนต์ไว้ แล้วกด Merge เพื่อขึ้นเว็บ` }), 201);
  ok(await db.from('site_posts').update({ sent_id: String(pr.number) }).eq('id', r.id));
  return String(pr.html_url);
}

const get = async (m: Member, id: unknown) => {
  if (!/^[0-9a-f-]{36}$/.test(String(id))) throw new Stop('gone', 404);
  const r = ok(await db.from('site_posts').select('*').eq('id', id).maybeSingle()) as Row | null;
  if (!r || !sees(m, r.site)) throw new Stop('gone', 404);
  return r;
};
const put = async (r: Row, version: unknown, patch: Row) => {
  const { data, error } = await db.from('site_posts').update({ ...patch, version: r.version + 1, updated_at: new Date().toISOString() }).eq('id', r.id).eq('version', Number(version)).eq('status', r.status).select().maybeSingle();
  if (error?.code === '23505') throw new Stop('slug_taken', 409);
  if (error) throw error;
  if (!data) throw new Stop('changed', 409);
  return data as Row;
};
// The same rules as for posts: a lead checks other people's work, never their own.
const checks = (m: Member, r: Row) => m.role === 'admin' || (m.role === 'lead' && r.created_by !== m.user_id);
const owns = (m: Member, r: Row) => r.created_by === m.user_id || m.role !== 'editor';
const mayEdit = (m: Member, r: Row) => m.role === 'admin' || (['draft', 'back', 'sent'].includes(r.status) && owns(m, r)) || (['lead', 'ready'].includes(r.status) && checks(m, r));

export const sitePosts: Record<string, Action> = {
  async site_save(req, b) {
    const m = await member(req);
    if (!isSite(b.site) || !Object.hasOwn(KINDS, b.site)) throw new Stop('unknown_action');
    if (!sees(m, b.site)) throw new Stop('not_site', 403);
    const slug = str(b.slug, 100), data = KINDS[b.site].fields(b.data && typeof b.data === 'object' ? b.data : {}), body = String(b.body ?? '');
    if (!data.title) throw new Stop('no_title');
    if (!SLUG.test(slug)) throw new Stop('bad_slug');
    if (body.length > 200_000 || JSON.stringify(data).length > 60_000) throw new Stop('too_long');
    if (UNSAFE.test(body)) throw new Stop('unsafe_html');
    if (!b.id) {
      const { data: n, error } = await db.from('site_posts').insert({ site: b.site, slug, data, body, created_by: m.user_id, created_by_name: m.name, updated_by_name: m.name }).select().single();
      if (error?.code === '23505') throw new Stop('slug_taken', 409);
      if (error) throw error;
      return { post: n };
    }
    const r = await get(m, b.id);
    if (r.site !== b.site) throw new Stop('changed', 409);
    if (!mayEdit(m, r)) throw new Stop(r.status === 'lead' ? 'locked_job' : 'not_owner', 403);
    if (r.slug !== slug && r.sent_id) throw new Stop('slug_locked');
    // Changing an article that has gone out, or was approved, starts it again as a draft, so it is always checked before it goes.
    const again = r.status === 'sent' || (r.status === 'ready' && !checks(m, r));
    return { post: await put(r, b.version, { slug, data, body, updated_by_name: m.name, ...(again ? { status: 'draft', approved_by_name: null } : {}) }) };
  },
  async site_move(req, b) {
    const m = await member(req), r = await get(m, b.id), kind = KINDS[r.site], note = str(b.note, 1000);
    if (b.move === 'submit') {
      if (!['draft', 'back'].includes(r.status)) throw new Stop('changed', 409);
      if (!owns(m, r)) throw new Stop('not_owner', 403);
      const lack = kind.lacks(r.data) ?? (r.body.trim().length < 200 ? 'no_body' : null); if (lack) throw new Stop(lack);
      return { post: await put(r, b.version, { status: 'lead', note: '', updated_by_name: m.name }) };
    }
    if (b.move === 'recall') {
      if (r.status !== 'lead') throw new Stop('changed', 409);
      if (r.created_by !== m.user_id) throw new Stop('not_yours', 403);
      return { post: await put(r, b.version, { status: 'draft', updated_by_name: m.name }) };
    }
    if (b.move === 'back') {
      if (!['lead', 'ready'].includes(r.status)) throw new Stop('changed', 409);
      if (!checks(m, r)) throw new Stop('not_yours', 403);
      if (!note) throw new Stop('incomplete');
      return { post: await put(r, b.version, { status: 'back', note, approved_by_name: null, updated_by_name: m.name }) };
    }
    if (b.move === 'approve') {
      if (!['lead', 'ready'].includes(r.status)) throw new Stop('changed', 409);
      if (!checks(m, r)) throw new Stop('not_yours', 403);
      const lack = kind.lacks(r.data); if (lack) throw new Stop(lack);
      const won = await put(r, b.version, { status: 'ready', note: '', approved_by_name: m.name, updated_by_name: m.name });
      if (!kind.send) return { post: won };
      // Approved first, sent second: if the site cannot take it now, the approval stands and it can be sent again.
      try { const link = await kind.send(m, won); const n = await put(won, won.version, { status: 'sent', link }); await log(m.name, 'site send', `${r.site} ${r.slug}`); return { post: n }; }
      catch (e) { if (e instanceof Stop) return { post: won, held: e.code }; throw e; }
    }
    throw new Stop('unknown_action');
  },
  async site_delete(req, b) {
    const m = await member(req), r = await get(m, b.id);
    if (r.sent_id || (m.role !== 'admin' && !(r.created_by === m.user_id && ['draft', 'back'].includes(r.status)))) throw new Stop('not_yours', 403);
    const gone = ok(await db.from('site_posts').delete().eq('id', r.id).eq('version', Number(b.version)).select('id')) as Row[];
    if (!gone.length) throw new Stop('changed', 409);
    await log(m.name, 'site delete', `${r.site} ${r.slug}`);
    return {};
  },
};
