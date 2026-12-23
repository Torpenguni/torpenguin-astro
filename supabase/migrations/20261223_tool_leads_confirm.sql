-- Free-file emails: when the mail went out, and when its private link was first opened (= the address is real).
alter table public.site_leads add column if not exists token uuid not null default gen_random_uuid() unique;
alter table public.site_leads add column if not exists sent_at timestamptz;
alter table public.site_leads add column if not exists confirmed_at timestamptz;
