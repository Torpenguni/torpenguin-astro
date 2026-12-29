-- The news shelf: stories the daily scout already found, for staff who have none of their own.
-- The Content Board sheet stays the master. A script in that sheet sends it here (docs/news-sync.gs); only who took what is kept here.
create table public.social_news (
  id text primary key check (id ~ '^\d{8}-\d{2,3}$'),
  kind text not null default '',         -- Topical or Evergreen
  head text not null,
  country text not null default '',
  news_date date,                        -- when the story came out, not when it was found; null when unknown
  until date,                            -- too old to use after this day; null when the date is unknown
  source text not null default '',
  url text not null,
  sum text not null default '',
  hook text not null default '',
  angles text not null default '',
  score smallint not null default 0,
  note text not null default '',
  verdict text not null default '',      -- how far the figures have been checked
  checks text not null default '',       -- what is left to check
  open boolean not null default true,    -- false once the sheet's own research line has the story
  used_by uuid references auth.users on delete set null,
  used_name text,
  used_at timestamptz,
  updated_at timestamptz not null default now()
);
create index social_news_until_idx on public.social_news (until);
create index social_news_used_by_idx on public.social_news (used_by);
alter table public.social_news enable row level security;
revoke all on public.social_news from anon, authenticated;
grant select on public.social_news to authenticated;
create policy "members see social news" on public.social_news for select to authenticated using ((select private.cms_is_member()));
