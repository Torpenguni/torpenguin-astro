-- Cover images made by AI, counted per picture.
alter table public.social_usage drop constraint social_usage_kind_check, add constraint social_usage_kind_check check (kind in ('draft', 'facts', 'find', 'idea', 'chat', 'search', 'cover'));
