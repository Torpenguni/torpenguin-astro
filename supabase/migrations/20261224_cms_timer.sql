-- GitHub's own timer can run hours late, so the database starts the publish workflow for scheduled articles
-- and for anything still waiting. It makes no request when nothing is due.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('cms-publish-timer', '*/5 * * * *', $$
  select net.http_post(url := 'https://pqxbieixljqfqjhycmxw.supabase.co/functions/v1/cms', body := '{"action":"tick"}'::jsonb)
  where exists (select 1 from public.cms_posts where status = 'queued' and publish_at <= now())
$$);
