// Newsletter subscribers and free-file requests. Personal data: admins only, and every look is logged.
import { db, member, adminOnly, ok, log, type Action, type Row } from './core.ts';

async function all(table: string, columns: string, site?: string) {
  const out: Row[] = [];
  for (let last = 0; out.length < 50_000;) {
    let q = db.from(table).select(columns).gt('id', last);
    if (site) q = q.eq('site', site);
    const page = ok(await q.order('id').limit(1000)) as unknown as Row[];
    out.push(...page);
    if (page.length < 1000) break;
    last = page[page.length - 1].id;
  }
  return out.reverse().map(({ id: _id, ...rest }) => rest);
}

export const people: Record<string, Action> = {
  async people(req) {
    const m = await member(req); adminOnly(m);
    const [subscribers, leads] = await Promise.all([
      all('newsletter_subscribers', 'id,created_at,email,source'),
      all('site_leads', 'id,created_at,name,email,company,role,location,message,page', 'torpenguin'),
    ]);
    await log(m.name, 'people list', `${subscribers.length} + ${leads.length}`);
    return { subscribers, leads };
  },
};
