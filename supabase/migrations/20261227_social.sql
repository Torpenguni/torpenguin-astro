-- Social posts at torpenguin.com/admin/social: staff draft them with AI, a team lead approves. Admins (Tor) watch every post and may step in.
-- Reads go through row-level security. Every write goes through the "cms" edge function.

-- A third role between editor and admin: may approve other people's posts.
alter table public.cms_members drop constraint cms_members_role_check, add constraint cms_members_role_check check (role in ('admin', 'lead', 'editor'));
alter table public.cms_invites drop constraint cms_invites_role_check, add constraint cms_invites_role_check check (role in ('admin', 'lead', 'editor'));

create table public.social_jobs (
  id uuid primary key default gen_random_uuid(),
  data jsonb not null,                   -- story, chosen layouts, pages, captions, photo paths
  status text not null default 'draft' check (status in ('draft', 'back', 'lead', 'ready', 'done')),
  version integer not null default 1,    -- goes up on every save; stops two people overwriting each other
  note text not null default '',         -- what to fix, when sent back
  post_at timestamptz,                   -- planned time
  approved_by_name text,
  approved_at timestamptz,
  created_by uuid references auth.users on delete set null,
  created_by_name text not null,
  updated_by_name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index social_jobs_updated_idx on public.social_jobs (updated_at desc);
create index social_jobs_created_by_idx on public.social_jobs (created_by);

create table public.social_log (
  id bigint generated always as identity primary key,
  job_id uuid not null references public.social_jobs on delete cascade,
  at timestamptz not null default now(),
  who text not null,
  action text not null,
  note text not null default ''
);
create index social_log_job_idx on public.social_log (job_id);

-- Writing instructions for the AI. Kept here, not in the code: the code is public.
create table public.social_settings (
  key text primary key,
  data jsonb not null,
  updated_by_name text,
  updated_at timestamptz not null default now()
);

-- One line per AI request: daily limit per person, and what it costs.
create table public.social_usage (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  user_id uuid references auth.users on delete set null,
  who text not null,
  kind text not null check (kind in ('draft', 'facts')),
  model text not null,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0
);
create index social_usage_user_at_idx on public.social_usage (user_id, at);
create index social_usage_at_idx on public.social_usage (at);

alter table public.social_jobs enable row level security;
alter table public.social_log enable row level security;
alter table public.social_settings enable row level security;
alter table public.social_usage enable row level security;
revoke all on public.social_jobs, public.social_log, public.social_settings, public.social_usage from anon, authenticated;
grant select on public.social_jobs, public.social_log, public.social_settings to authenticated;
create policy "members see social jobs" on public.social_jobs for select to authenticated using ((select private.cms_is_member()));
create policy "members see social log" on public.social_log for select to authenticated using ((select private.cms_is_member()));
create policy "members see social settings" on public.social_settings for select to authenticated using ((select private.cms_is_member()));

-- Photos for posts that are not out yet: private, unlike cms-media.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('social-media', 'social-media', false, 6291456, array['image/jpeg', 'image/png']);
create policy "members upload social media" on storage.objects for insert to authenticated
  with check (bucket_id = 'social-media' and (select private.cms_is_member()));
create policy "members read social media" on storage.objects for select to authenticated
  using (bucket_id = 'social-media' and (select private.cms_is_member()));
