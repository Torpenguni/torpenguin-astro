-- People who can sign in to /admin, and a log of what they changed.
-- Only the "cms" edge function (service role) reads or writes these tables.
create table public.cms_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  name text not null default '',
  role text not null default 'editor' check (role in ('editor', 'admin')),
  created_at timestamptz not null default now()
);
create table public.cms_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  email text not null,
  action text not null,
  target text not null default ''
);
alter table public.cms_members enable row level security;
alter table public.cms_log enable row level security;
revoke all on public.cms_members, public.cms_log from anon, authenticated;
