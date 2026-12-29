-- Stock photo searches, kept for a day as Pixabay asks. Only the server reads or writes it.
create table public.social_stock (q text primary key check (length(q) <= 200), data jsonb not null, at timestamptz not null default now());
alter table public.social_stock enable row level security;
revoke all on public.social_stock from anon, authenticated;
