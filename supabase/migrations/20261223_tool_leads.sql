-- Free-file requests from torpenguin.com go to site_leads (role = own/plan, location = province).
alter table public.site_leads drop constraint site_leads_site_check, add constraint site_leads_site_check check (site in ('spoonasia', 'torpenguin'));
alter table public.site_leads drop constraint site_leads_kind_check, add constraint site_leads_kind_check check (kind in ('newsletter', 'shortlist', 'briefing', 'tool'));
