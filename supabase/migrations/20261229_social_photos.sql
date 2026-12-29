-- The AI may also be asked to talk a story through, for angles on it, and for the photos a story needs. Counted like any other request.
alter table public.social_usage drop constraint social_usage_kind_check, add constraint social_usage_kind_check check (kind in ('draft', 'facts', 'find', 'idea', 'chat'));
