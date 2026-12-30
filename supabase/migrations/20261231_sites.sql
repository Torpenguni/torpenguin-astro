-- Four brands in one back office. Every post, article, AI instruction and photo belongs to one brand, and people see only the brands they work on.
-- Run this BEFORE the new "cms" function and screens go out: the screens already in use keep working with it.

-- Which brands someone works on. Admins work on all of them, whatever is written here. Everyone already in the team keeps Torpenguin only.
alter table public.cms_members add column sites text[] not null default '{torpenguin}';
alter table public.cms_invites add column sites text[] not null default '{torpenguin}';
alter table public.cms_members add constraint cms_members_sites_check check (sites <@ '{torpenguin,spoonasia,restech,cafcon}'::text[] and cardinality(sites) > 0);

create function private.cms_sees(site text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.cms_members m where m.user_id = (select auth.uid()) and m.active and (m.role = 'admin' or cms_sees.site = any (m.sites)));
$$;
revoke all on function private.cms_sees(text) from public;
grant execute on function private.cms_sees(text) to authenticated;

-- Posts. Those already there are Torpenguin's.
alter table public.social_jobs add column site text not null default 'torpenguin' check (site in ('torpenguin', 'spoonasia', 'restech', 'cafcon'));
create index social_jobs_site_idx on public.social_jobs (site, updated_at desc);
drop policy "members see social jobs" on public.social_jobs;
create policy "members see their brands' jobs" on public.social_jobs for select to authenticated using (private.cms_sees(site));
drop policy "members see social log" on public.social_log;
create policy "members see their brands' log" on public.social_log for select to authenticated using (exists (select 1 from public.social_jobs j where j.id = job_id and private.cms_sees(j.site)));
-- AI instructions: "ai" and "ai_default" are Torpenguin's, "ai:restech" and so on belong to the brand after the colon.
drop policy "members see social settings" on public.social_settings;
create policy "members see their brands' settings" on public.social_settings for select to authenticated using (private.cms_sees(case when position(':' in key) > 0 then split_part(key, ':', 2) else 'torpenguin' end));
-- The news shelf and Torpenguin's articles and their old versions are for people who work on Torpenguin.
drop policy "members see social news" on public.social_news;
create policy "torpenguin members see social news" on public.social_news for select to authenticated using ((select private.cms_sees('torpenguin')));
drop policy "members see posts" on public.cms_posts;
create policy "torpenguin members see posts" on public.cms_posts for select to authenticated using ((select private.cms_sees('torpenguin')));
drop policy "members see versions" on public.cms_versions;
create policy "torpenguin members see versions" on public.cms_versions for select to authenticated using ((select private.cms_sees('torpenguin')));

-- Photos: each brand has its own folder. Torpenguin's have none, they start with the month.
drop policy "members upload social media" on storage.objects;
drop policy "members read social media" on storage.objects;
create policy "members upload their brands' social media" on storage.objects for insert to authenticated
  with check (bucket_id = 'social-media' and private.cms_sees(case when split_part(name, '/', 1) in ('spoonasia', 'restech', 'cafcon') then split_part(name, '/', 1) else 'torpenguin' end));
create policy "members read their brands' social media" on storage.objects for select to authenticated
  using (bucket_id = 'social-media' and private.cms_sees(case when split_part(name, '/', 1) in ('spoonasia', 'restech', 'cafcon') then split_part(name, '/', 1) else 'torpenguin' end));

-- Articles for the other three websites. Torpenguin's stay in cms_posts.
create table public.site_posts (
  id uuid primary key default gen_random_uuid(),
  site text not null check (site in ('spoonasia', 'restech', 'cafcon')),
  slug text not null,
  data jsonb not null,                   -- the fields that site uses
  body text not null default '',         -- Markdown
  status text not null default 'draft' check (status in ('draft', 'back', 'lead', 'ready', 'sent')),
  version integer not null default 1,    -- goes up on every save; stops two people overwriting each other
  note text not null default '',         -- what to fix, when sent back
  sent_id text,                          -- SpoonAsia: its row in spoon_cms_posts. Cafcon: the pull request
  sent_version integer,                  -- SpoonAsia: the version of that row we wrote, to notice edits made there since
  link text,                             -- where to look at it once sent
  approved_by_name text,
  created_by uuid references auth.users on delete set null,
  created_by_name text not null,
  updated_by_name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (site, slug)
);
create index site_posts_created_by_idx on public.site_posts (created_by);
alter table public.site_posts enable row level security;
revoke all on public.site_posts from anon, authenticated;
grant select on public.site_posts to authenticated;
create policy "members see their brands' articles" on public.site_posts for select to authenticated using (private.cms_sees(site));
-- SpoonAsia's site copies article pictures from its own bucket, so pictures for it are put there.
create policy "hub members upload spoonasia media" on storage.objects for insert to authenticated
  with check (bucket_id = 'spoon-cms-media' and (select private.cms_sees('spoonasia')));
