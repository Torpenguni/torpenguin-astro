-- One back office for every brand: one login, a role per brand, all articles and posts in the same tables.
-- Adds to what is there, so the version that is live keeps working until the new one is released.
-- The spoon_* tables stay as they were; drop them once SpoonAsia has run from here for a while.

-- Who may work on which brand, and as what. cms_members keeps the person: name, e-mail, may they log in at all.
create table public.cms_access (
  user_id uuid not null references public.cms_members on delete cascade,
  brand text not null check (brand in ('torpenguin', 'spoonasia')),
  role text not null check (role in ('admin', 'lead', 'editor')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (user_id, brand)
);
create index cms_access_brand_idx on public.cms_access (brand);
insert into public.cms_access (user_id, brand, role, active, created_at) select user_id, 'torpenguin', role, active, created_at from public.cms_members;
-- Someone who only works on SpoonAsia. "active = false" here keeps them out of Torpenguin while its old version still runs.
insert into public.cms_members (user_id, email, name, role, active, created_at)
  select user_id, email, name, 'editor', false, created_at from public.spoon_cms_members on conflict do nothing;
insert into public.cms_access (user_id, brand, role, active, created_at)
  select user_id, 'spoonasia', role, active, created_at from public.spoon_cms_members where user_id in (select user_id from public.cms_members);
-- Not read any more: the role is in cms_access.
alter table public.cms_members alter column role set default 'editor';

alter table public.cms_posts add column brand text not null default 'torpenguin' check (brand in ('torpenguin', 'spoonasia'));
alter table public.cms_posts drop constraint cms_posts_slug_key, add constraint cms_posts_brand_slug_key unique (brand, slug);
insert into public.cms_posts (id, brand, slug, data, body, status, version, base_hash, live_hash, prev_hash, publish_at, error, created_by_name, updated_by, updated_by_name, created_at, updated_at, live_at)
  select id, 'spoonasia', slug, data, body, status, version, base_hash, live_hash, prev_hash, publish_at, error, created_by_name, updated_by, updated_by_name, created_at, updated_at, live_at from public.spoon_cms_posts;

alter table public.cms_versions add column brand text not null default 'torpenguin' check (brand in ('torpenguin', 'spoonasia'));
alter table public.cms_versions drop constraint cms_versions_slug_hash_key, add constraint cms_versions_brand_slug_hash_key unique (brand, slug, hash);
insert into public.cms_versions (brand, slug, hash, data, body, who, at)
  select 'spoonasia', slug, hash, data, body, who, at from public.spoon_cms_versions order by id;

-- brand null: not about one brand (a new password, for instance).
alter table public.cms_log add column brand text;
update public.cms_log set brand = 'torpenguin';
insert into public.cms_log (brand, at, who, action, detail) select 'spoonasia', at, who, action, detail from public.spoon_cms_log order by id;

-- brand null: a link to set a new password. Otherwise an invitation to that brand.
alter table public.cms_invites add column brand text check (brand in ('torpenguin', 'spoonasia'));
update public.cms_invites i set brand = 'torpenguin' where not exists (select 1 from public.cms_members m where m.email = i.email);
insert into public.cms_invites (token_hash, email, name, role, brand, created_by, created_at, expires_at, used_at)
  select token_hash, email, name, role, case when exists (select 1 from public.cms_members m where m.email = i.email) then null else 'spoonasia' end, created_by, created_at, expires_at, used_at from public.spoon_cms_invites i on conflict do nothing;

alter table public.social_jobs add column brand text not null default 'torpenguin' check (brand in ('torpenguin', 'spoonasia'));
create index social_jobs_brand_idx on public.social_jobs (brand, updated_at desc);
alter table public.social_usage add column brand text not null default 'torpenguin' check (brand in ('torpenguin', 'spoonasia'));
alter table public.social_settings add column brand text not null default 'torpenguin' check (brand in ('torpenguin', 'spoonasia'));
alter table public.social_settings drop constraint social_settings_pkey, add primary key (brand, key);

-- The brands the person asking may work on.
create function private.cms_brands() returns setof text
language sql stable security definer set search_path = '' as $$
  select brand from public.cms_access where user_id = (select auth.uid()) and active;
$$;
revoke all on function private.cms_brands() from public;
grant execute on function private.cms_brands() to authenticated;

alter table public.cms_access enable row level security;
revoke all on public.cms_access from anon, authenticated;
grant select on public.cms_access to authenticated;
create policy "see access to own brands" on public.cms_access for select to authenticated using (brand in (select private.cms_brands()));

-- Same tables, same readers as before, but only within the brands they work on.
alter policy "members see members" on public.cms_members using (user_id in (select a.user_id from public.cms_access a));
alter policy "members see posts" on public.cms_posts using (brand in (select private.cms_brands()));
alter policy "members see versions" on public.cms_versions using (brand in (select private.cms_brands()));
alter policy "members see social jobs" on public.social_jobs using (brand in (select private.cms_brands()));
alter policy "members see social log" on public.social_log using (job_id in (select j.id from public.social_jobs j));
alter policy "members see social settings" on public.social_settings using (brand in (select private.cms_brands()));
alter policy "members upload cms media" on storage.objects with check (bucket_id = 'cms-media' and 'torpenguin' in (select private.cms_brands()));
alter policy "members upload spoon cms media" on storage.objects with check (bucket_id = 'spoon-cms-media' and 'spoonasia' in (select private.cms_brands()));
alter policy "members upload social media" on storage.objects with check (bucket_id = 'social-media' and 'torpenguin' in (select private.cms_brands()));
alter policy "members read social media" on storage.objects using (bucket_id = 'social-media' and 'torpenguin' in (select private.cms_brands()));

-- One timer for every brand: "cms-publish-timer" already looks at cms_posts. SpoonAsia's own would only repeat it.
select cron.unschedule('spoon-cms-publish-timer') where exists (select 1 from cron.job where jobname = 'spoon-cms-publish-timer');
