-- Back office at torpenguin.com/admin: who may log in, and the articles they are working on.
-- Reads go through row-level security. Every write goes through the "cms" edge function.
create schema if not exists private;

create table public.cms_members (
  user_id uuid primary key references auth.users on delete cascade,
  email text not null unique,
  name text not null,
  role text not null check (role in ('admin', 'editor')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- One-time links to set a password (new member, or a member who forgot theirs). Only the hash is kept.
create table public.cms_invites (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  email text not null,
  name text not null,
  role text not null check (role in ('admin', 'editor')),
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_at timestamptz
);

create table public.cms_posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,             -- file name in src/content/post, without .md
  data jsonb not null,                   -- front matter
  body text not null default '',
  status text not null default 'draft' check (status in ('draft', 'queued', 'live', 'failed')),
  version integer not null default 1,    -- goes up on every save; stops two people overwriting each other
  base_hash text,                        -- sha256 of the website file this edit started from; null = new article
  live_hash text,                        -- sha256 of the file last sent to the website from here
  prev_hash text,                        -- the file it replaced: until the new build is up, the site still shows this one
  publish_at timestamptz,                -- when queued: do not send before this time
  error text,
  created_by_name text,
  updated_by uuid references auth.users on delete set null,
  updated_by_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  live_at timestamptz
);
create index cms_posts_status_idx on public.cms_posts (status);
create index cms_posts_updated_by_idx on public.cms_posts (updated_by);
create index cms_invites_created_by_idx on public.cms_invites (created_by);

create table public.cms_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  who text not null,
  action text not null,
  detail text
);

create function private.cms_is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.cms_members where user_id = (select auth.uid()) and active);
$$;
revoke all on function private.cms_is_member() from public;
grant usage on schema private to authenticated;
grant execute on function private.cms_is_member() to authenticated;

alter table public.cms_members enable row level security;
alter table public.cms_invites enable row level security;
alter table public.cms_posts enable row level security;
alter table public.cms_log enable row level security;
revoke all on public.cms_members, public.cms_invites, public.cms_posts, public.cms_log from anon, authenticated;
grant select on public.cms_members, public.cms_posts to authenticated;
create policy "members see members" on public.cms_members for select to authenticated using ((select private.cms_is_member()));
create policy "members see posts" on public.cms_posts for select to authenticated using ((select private.cms_is_member()));

-- Pictures wait here until the article is sent; then they are copied into the website's own files.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cms-media', 'cms-media', true, 4194304, array['image/webp', 'image/jpeg', 'image/png']);
create policy "members upload cms media" on storage.objects for insert to authenticated
  with check (bucket_id = 'cms-media' and (select private.cms_is_member()));
