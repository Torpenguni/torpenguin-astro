// Newsletter subscribers, free-file requests and enquiries from the brand's site. Personal data: admins only, and every look is logged.
import { db, member, adminOnly, ok, log, type Action, type Row } from './core.ts';

type Narrow = (q: any) => any;
async function all(table: string, columns: string, narrow: Narrow = (q) => q) {
  const out: Row[] = [];
  for (let last = 0; out.length < 50_000;) {
    const page = ok(await narrow(db.from(table).select(columns).gt('id', last)).order('id').limit(1000)) as unknown as Row[];
    out.push(...page);
    if (page.length < 1000) break;
    last = page[page.length - 1].id;
  }
  return out.reverse().map(({ id: _id, ...rest }) => rest);
}

const LISTS: Record<string, () => Promise<Record<string, Row[]>>> = {
  async torpenguin() {
    const [subscribers, leads] = await Promise.all([
      all('newsletter_subscribers', 'id,created_at,email,source'),
      all('site_leads', 'id,created_at,name,email,company,role,location,message,page', (q) => q.eq('site', 'torpenguin')),
    ]);
    return { subscribers, leads };
  },
  async spoonasia() {
    const [enquiries, subscribers] = await Promise.all([
      all('site_leads', 'id,created_at,kind,name,email,company,country,role,location,message,page', (q) => q.eq('site', 'spoonasia').neq('kind', 'newsletter')),
      all('site_leads', 'id,created_at,email,country,page', (q) => q.eq('site', 'spoonasia').eq('kind', 'newsletter')),
    ]);
    return { enquiries, subscribers };
  },
};

export const people: Record<string, Action> = {
  async people(req, b) {
    const m = await member(req, b); adminOnly(m);
    const lists = await LISTS[m.brand]();
    await log(m.name, 'people list', Object.values(lists).map((l) => l.length).join(' + '), m.brand);
    return lists;
  },
};
