-- AI writer in the back office: what each request cost, and the checklist that goes with an AI draft.
-- Run this before deploying the "cms" edge function that uses it.
create table public.cms_ai (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  user_id uuid references auth.users on delete set null,
  who text not null,
  kind text not null check (kind in ('plan', 'draft', 'fields')),
  model text not null,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  usd numeric(10, 5) not null default 0
);
create index cms_ai_at_idx on public.cms_ai (at);
create index cms_ai_user_idx on public.cms_ai (user_id, at);
alter table public.cms_ai enable row level security;
revoke all on public.cms_ai from anon, authenticated;

-- Spent this calendar month, Bangkok time, in US dollars.
create function public.cms_ai_month() returns numeric
language sql stable security invoker set search_path = '' as $$
  select coalesce(sum(usd), 0) from public.cms_ai
  where at >= date_trunc('month', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok';
$$;
revoke all on function public.cms_ai_month() from public, anon, authenticated;
grant execute on function public.cms_ai_month() to service_role;

-- { "mode": "plan" | "draft", "checks": [{ "t": "...", "done": false }] }. Not part of the article; never sent to the website.
alter table public.cms_posts add column ai jsonb;
