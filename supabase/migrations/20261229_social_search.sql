-- The AI may look things up on the web for a story. Counted like any other request; each search also costs a little on its own.
alter table public.social_usage drop constraint social_usage_kind_check, add constraint social_usage_kind_check check (kind in ('draft', 'facts', 'find', 'idea', 'chat', 'search'));
alter table public.social_usage add column searches integer not null default 0;
