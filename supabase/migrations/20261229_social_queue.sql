-- Sending approved posts to Instagram and Facebook through Buffer (supabase/functions/cms/social-queue.ts).
-- Only adds: nothing that is live changes, and nothing is sent until BUFFER_API_KEY is set and an admin picks the accounts.

-- Which Buffer channel is a brand's Instagram, and which its Facebook page.
create table public.social_channels (
  brand text not null default 'torpenguin' check (brand in ('torpenguin', 'spoonasia')),
  slot text not null check (slot in ('ig', 'fb')),
  buffer_id text not null unique,        -- one account belongs to one brand
  org_id text not null,
  name text not null,
  updated_by_name text not null,
  updated_at timestamptz not null default now(),
  primary key (brand, slot)
);

-- One line per attempt to put a post in the queue of one channel.
create table public.social_sends (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.social_jobs on delete cascade,
  slot text not null check (slot in ('ig', 'fb')),
  -- sending: on its way to Buffer. unsure: Buffer did not answer, it may or may not have it. queued: waiting there for its time.
  status text not null default 'sending' check (status in ('sending', 'unsure', 'queued', 'sent', 'failed', 'cancelled')),
  buffer_id text,
  channel_id text not null,
  org_id text not null,
  text text not null,
  due_at timestamptz not null,
  error text not null default '',        -- shown to the team
  link text,                             -- the post on Instagram or Facebook
  by_name text not null,
  created_at timestamptz not null default now(),
  checked_at timestamptz
);
-- The same post cannot be queued twice on a channel, whoever presses the button and however often.
create unique index social_sends_once on public.social_sends (job_id, slot) where status in ('sending', 'unsure', 'queued', 'sent');
create index social_sends_open_idx on public.social_sends (due_at) where status in ('sending', 'unsure', 'queued');
create index social_sends_job_idx on public.social_sends (job_id);

alter table public.social_channels enable row level security;
alter table public.social_sends enable row level security;
revoke all on public.social_channels, public.social_sends from anon, authenticated;
grant select on public.social_channels, public.social_sends to authenticated;
create policy "members see social channels" on public.social_channels for select to authenticated using ((select private.cms_is_member()));
-- Whoever may see the post may see where it was sent.
create policy "members see social sends" on public.social_sends for select to authenticated using (job_id in (select j.id from public.social_jobs j));
