-- Every text that has been on the site through the back office, plus the one it first replaced.
create table public.cms_versions (
  id bigint generated always as identity primary key,
  slug text not null,
  hash text not null,
  data jsonb not null,
  body text not null,
  who text,          -- null: it was on the site before the back office touched it
  at timestamptz,
  unique (slug, hash)
);
alter table public.cms_versions enable row level security;
revoke all on public.cms_versions from anon, authenticated;
grant select on public.cms_versions to authenticated;
create policy "members see versions" on public.cms_versions for select to authenticated using ((select private.cms_is_member()));
