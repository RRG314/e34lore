begin;

create function public.analytics_gsc_runtime(candidate_endpoint text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare stored_endpoint text;
begin
 perform pg_advisory_xact_lock(hashtextextended('e34-search-console-runtime',0));
 if candidate_endpoint is not null then
  if candidate_endpoint !~ '^https://[a-z0-9]{20}\.supabase\.co/functions/v1/analytics/search-console/dispatch$'
   then raise exception 'Invalid Search Console dispatch endpoint'; end if;
  select decrypted_secret into stored_endpoint from vault.decrypted_secrets where name='e34_search_console_url';
  if stored_endpoint is not null and stored_endpoint<>candidate_endpoint then raise exception 'Search Console endpoint is already configured';end if;
  if stored_endpoint is null then
   perform vault.create_secret(candidate_endpoint,'e34_search_console_url','Search Console daily sync endpoint');
  end if;
  if not exists(select 1 from vault.secrets where name='e34_search_console_worker') then
   perform vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'e34_search_console_worker','Search Console dispatch authorization');
  end if;
 end if;
 return jsonb_build_object(
  'worker_key',(select decrypted_secret from vault.decrypted_secrets where name='e34_search_console_worker'),
  'last_synced',(select last_synced from e34_private.analytics_gsc_status where singleton)
 );
end$$;
revoke all on function public.analytics_gsc_runtime(text) from public,anon,authenticated;
grant execute on function public.analytics_gsc_runtime(text) to service_role;

create function e34_private.dispatch_search_console() returns bigint
language plpgsql security definer set search_path='' as $$
declare endpoint text; worker_key text; request_id bigint;
begin
 if not exists(select 1 from e34_private.analytics_config where singleton and enabled) then return null;end if;
 select decrypted_secret into endpoint from vault.decrypted_secrets where name='e34_search_console_url';
 select decrypted_secret into worker_key from vault.decrypted_secrets where name='e34_search_console_worker';
 if endpoint is null or worker_key is null then return null;end if;
 select net.http_post(url:=endpoint,headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||worker_key),body:='{}'::jsonb,timeout_milliseconds:=60000) into request_id;
 return request_id;
end$$;
revoke all on function e34_private.dispatch_search_console() from public,anon,authenticated;
grant execute on function e34_private.dispatch_search_console() to service_role;

select cron.schedule('e34-search-console-daily','40 11 * * *','select e34_private.dispatch_search_console();');
notify pgrst,'reload schema';
commit;
