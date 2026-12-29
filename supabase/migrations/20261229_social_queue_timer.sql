-- Every 5 minutes, asks how posts whose time has come went. Makes no request when there is nothing to ask about.
select cron.schedule('social-queue-timer', '*/5 * * * *', $$
  select net.http_post(url := 'https://pqxbieixljqfqjhycmxw.supabase.co/functions/v1/cms', body := '{"action":"social_tick"}'::jsonb)
  where exists (select 1 from public.social_sends where status in ('sending', 'unsure', 'queued') and due_at between now() - interval '3 days' and now())
     or exists (select 1 from public.social_sends where status in ('sending', 'unsure') and created_at < now() - interval '5 minutes' and due_at > now())
$$);
