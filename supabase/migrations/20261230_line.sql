-- Work alerts on LINE for social posts: which LINE account belongs to which member.
-- Only the "cms" edge function reads or writes these: no grants, no policies.
create table public.cms_line (
  user_id uuid primary key references public.cms_members on delete cascade,
  line_id text not null unique,          -- the person's ID inside our own LINE Official Account; useless anywhere else
  linked_at timestamptz not null default now()
);

-- One-time codes: made in the back office, typed to the LINE account. Only the hash is kept.
create table public.cms_line_codes (
  user_id uuid primary key references public.cms_members on delete cascade, -- a new code replaces the old one
  code_hash text not null unique,
  expires_at timestamptz not null
);

alter table public.cms_line enable row level security;
alter table public.cms_line_codes enable row level security;
revoke all on public.cms_line, public.cms_line_codes from anon, authenticated;
