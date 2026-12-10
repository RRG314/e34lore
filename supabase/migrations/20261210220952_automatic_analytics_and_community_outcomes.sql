begin;
CREATE OR REPLACE FUNCTION public.analytics_ingest(browser_id uuid, batch jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare cfg e34_private.analytics_config; visitor_hash text; sess uuid; e jsonb; page_row e34_private.analytics_pages; n integer:=0; t timestamptz; present integer; expired boolean:=false; day_count integer; v_count integer; today date:=(clock_timestamp() at time zone 'UTC')::date;
begin
 if jsonb_typeof(batch)<>'object' or jsonb_typeof(batch->'events')<>'array' or jsonb_array_length(batch->'events') not between 1 and 20 or (batch->>'revision')::integer<>2 or batch->'consent'->>'traffic' is distinct from 'true' then raise exception 'Invalid analytics envelope';end if;
 perform pg_advisory_xact_lock(73400234);
 select * into cfg from e34_private.analytics_config where singleton;
 if not cfg.enabled then return jsonb_build_object('accepted',0,'status','disabled');end if;
 visitor_hash:=encode(extensions.hmac(browser_id::text,cfg.hash_key,'sha256'),'hex');
 if exists(select 1 from e34_private.analytics_erased where id=visitor_hash and expires_at>clock_timestamp())then return jsonb_build_object('accepted',0,'status','erased');end if;
 select coalesce(accepted,0) into day_count from e34_private.analytics_quality where day=today;
 select count(*) into v_count from e34_private.analytics_events e join e34_private.analytics_pages p on p.id=e.page join e34_private.analytics_sessions s on s.id=p.session_id where s.visitor=visitor_hash and e.received_at>clock_timestamp()-interval '1 hour';
 if coalesce(day_count,0)+jsonb_array_length(batch->'events')>5000 or v_count+jsonb_array_length(batch->'events')>240 or (select count(*) from e34_private.analytics_erased)>=10000 or (select count(*) from e34_private.analytics_events)>=100000 or (
    select sum(pg_total_relation_size(relation))
    from unnest(array[
      'e34_private.analytics_visitors'::regclass,
      'e34_private.analytics_sessions'::regclass,
      'e34_private.analytics_pages'::regclass,
      'e34_private.analytics_events'::regclass,
      'e34_private.analytics_quality'::regclass,
      'e34_private.analytics_daily'::regclass,
      'e34_private.analytics_erased'::regclass
    ]) as storage(relation)
  ) >= 16 * 1024 * 1024 then
  insert into e34_private.analytics_quality(day,dropped)values(today,jsonb_array_length(batch->'events'))on conflict(day)do update set dropped=least(1000000,analytics_quality.dropped+excluded.dropped);
  return jsonb_build_object('accepted',0,'status','limited');
 end if;
 insert into e34_private.analytics_visitors values(visitor_hash,clock_timestamp(),clock_timestamp())on conflict(id)do update set last_seen=excluded.last_seen;
 select id into sess from e34_private.analytics_sessions where visitor=visitor_hash and last_seen>clock_timestamp()-interval '30 minutes' and started_at>clock_timestamp()-interval '4 hours' order by last_seen desc limit 1;
 for e in select value from jsonb_array_elements(batch->'events')loop
  if (e->>'v')::integer<>1 or e->>'name' not in ('page_view','link_open','search','search_result','component_select','assembly_view','explode','isolate','guide_step','guide_save','diagnostic_step','diagnostic_complete','model_loaded','model_error','render_error','web_vital','js_error','asset_error','api_error','engagement','scanner_open','scanner_permission','scanner_capture','scanner_inference','scanner_result','scanner_confirm','scanner_reject','scanner_error','scanner_followup','guidance_start','guidance_action','guidance_review','guidance_skip','guidance_close','guidance_end','guidance_finish','guidance_first_action','build_open','build_create','build_save','build_customize','build_compatibility','build_progress','build_publish_preview','build_publish','build_view','community_editor_open','community_draft_started','community_auth_required','community_validation_error','community_publish_attempt','community_publish_success','community_publish_error','community_reply_attempt','community_reply_success','community_reply_error') or (e->>'seq')::integer not between 0 and 10000 then raise exception 'Invalid event';end if;
  if e->>'name' like 'community_%' and (coalesce(e->>'resource','')<>'/community' or exists(select 1 from jsonb_object_keys(e) k where k not in('v','id','page','name','resource','at','seq'))) then raise exception 'Invalid community aggregate';end if;
  if e->>'name'like 'build_%'and(coalesce(e->>'resource','')not in('/workshop','/builds')or exists(select 1 from jsonb_object_keys(e)k where k not in('v','id','page','name','resource','at','seq','topic'))or(e?'topic'and(e->>'name'<>'build_customize'or e->>'topic'not in('appearance','paint','interior','wheels','stance','engine'))))then raise exception 'Invalid build aggregate';end if;
  if e->>'name' like 'guidance_%' and (
  coalesce(e->>'resource','')<>'/help' or coalesce(e->>'target','') not in ('guide:workshop','guide:catalog','guide:repair','guide:scanner','guide:build','guide:maintenance','guide:diagnostics','guide:community','guide:first-drive','guide:drive-explore')
  or not (e ? 'results') or coalesce((e->>'results')::integer,-1) not between 0 and 16
  or exists(select 1 from jsonb_object_keys(e)k where k not in('v','id','page','name','resource','at','seq','target','results','value'))
 ) then raise exception 'Invalid guidance aggregate';end if;
 if exists(select 1 from jsonb_object_keys(e)k where k not in ('v','id','page','name','resource','target','at','seq','search_id','topic','results','value','metric','model','code')) then raise exception 'Unexpected event property';end if;
  if (e->>'name' in ('search','search_result') and batch->'consent'->>'search'<>'true') or (e->>'name' in ('web_vital','js_error','asset_error','api_error','model_error','render_error','model_loaded','scanner_inference','scanner_error') and batch->'consent'->>'performance'<>'true') then raise exception 'Missing consent';end if;
  if not e34_private.analytics_resource_valid(e->>'resource') or not e34_private.analytics_resource_valid(e->>'target') then raise exception 'Unknown public reference';end if;
  if length(e->>'topic')>120 or (e->>'topic') ~ '[^a-z0-9 ]' or coalesce((e->>'results')::integer,0) not between 0 and 10000 or coalesce((e->>'value')::numeric,0) not between 0 and 300000 then raise exception 'Invalid measurement';end if;
  if e->>'name'='search_result' and not exists(select 1 from e34_private.analytics_events se join e34_private.analytics_pages sp on sp.id=se.page join e34_private.analytics_sessions ss on ss.id=sp.session_id where se.name='search' and se.search_id=(e->>'search_id')::uuid and ss.visitor=visitor_hash and ss.id=sess)then continue;end if;
  t:=to_timestamp((e->>'at')::numeric/1000);
  if t<clock_timestamp()-interval '5 minutes' or t>clock_timestamp()+interval '1 minute' then raise exception 'Stale event';end if;
  if exists(select 1 from e34_private.analytics_events where id=(e->>'id')::uuid) then continue;end if;
  select * into page_row from e34_private.analytics_pages where id=(e->>'page')::uuid;
  if found then
   if not exists(select 1 from e34_private.analytics_sessions where id=page_row.session_id and visitor=visitor_hash) then raise exception 'Page owner mismatch';end if;
   -- Expired pages cannot extend an old session indefinitely.
   if not exists(select 1 from e34_private.analytics_sessions where id=page_row.session_id and last_seen>clock_timestamp()-interval '30 minutes' and started_at>clock_timestamp()-interval '4 hours') then expired:=true;continue;end if;
   if e->>'name'='page_view' then
    update e34_private.analytics_sessions set last_seen=clock_timestamp()where id=page_row.session_id;continue;end if;
  else
   if e->>'name'<>'page_view' or not exists(select 1 from e34_private.analytics_resources where id=e->>'resource' and kind in ('page','guide','manual','model','article','quick')) then continue;end if;
   if sess is null then
    insert into e34_private.analytics_sessions(visitor,started_at,last_seen,device,browser,referrer,campaign)values(visitor_hash,t,clock_timestamp(),case when batch->>'device' in ('mobile','tablet','desktop')then batch->>'device' else 'other' end,case when batch->>'browser' in ('Chrome','Safari','Firefox','Edge')then batch->>'browser' else 'Other' end,
     case when batch->>'referrer' ~ '^([a-z0-9-]+\.)+[a-z]{2,63}$' and length(batch->>'referrer')<=253 then batch->>'referrer' end,
     (select code from e34_private.analytics_campaigns where code=batch->>'campaign' and active))returning id into sess;
   end if;
   insert into e34_private.analytics_pages values((e->>'page')::uuid,sess,e->>'resource',t,(batch->'consent'->>'search')::boolean,(batch->'consent'->>'performance')::boolean) returning * into page_row;
  end if;
  insert into e34_private.analytics_events(id,page,name,resource,target,occurred_at,seq,search_id,topic,results,value,metric,model,code)
   values((e->>'id')::uuid,page_row.id,e->>'name',e->>'resource',e->>'target',t,(e->>'seq')::integer,(e->>'search_id')::uuid,e->>'topic',(e->>'results')::integer,(e->>'value')::numeric,e->>'metric',e->>'model',e->>'code')on conflict do nothing;
  get diagnostics present = row_count;
  if present>0 then n:=n+1;update e34_private.analytics_sessions set last_seen=clock_timestamp() where id=page_row.session_id;end if;
 end loop;
 -- First observation belongs to the earliest accepted public page, not the flush time.
 update e34_private.analytics_visitors v set first_seen=(select min(p.viewed_at)from e34_private.analytics_pages p join e34_private.analytics_sessions s on s.id=p.session_id where s.visitor=v.id)
 where v.id=visitor_hash and exists(select 1 from e34_private.analytics_sessions s join e34_private.analytics_pages p on p.session_id=s.id where s.visitor=v.id);
 -- Missing/expired page events cannot allocate an unbounded orphan identity registry.
 delete from e34_private.analytics_visitors v where v.id=visitor_hash and not exists(select 1 from e34_private.analytics_sessions s join e34_private.analytics_pages p on p.session_id=s.id where s.visitor=v.id);
 insert into e34_private.analytics_quality(day,accepted)values(today,n)on conflict(day)do update set accepted=analytics_quality.accepted+excluded.accepted;
 return jsonb_build_object('accepted',n,'status',case when expired and n=0 then 'page_expired' else 'recorded' end);
end$function$
;

create or replace function e34_private.record_site_activity(resource_name text,chassis text,view_mode text,device_kind text,app_kind text,action_name text) returns void
language plpgsql security definer set search_path='' as $$
declare today date:=(statement_timestamp() at time zone 'UTC')::date; allocated integer;
begin
 if resource_name is null or length(resource_name)>180 or chassis is null or chassis not in('e30','e34','e36')
 or view_mode is null or view_mode not in('browse','repair','build') or device_kind is null or device_kind not in('mobile','desktop')
 or app_kind is null or app_kind not in('browser','installed') or action_name is null or action_name not in(
 'page_view','engagement','scanner_open','scanner_capture','scanner_result','scanner_confirm','scanner_reject','scanner_error',
 'component_select','assembly_view','explode','search','search_result','search_empty','guide_step','guide_save','diagnostic_complete',
 'model_loaded','model_error','render_error','api_error','asset_error','js_error','link_open','isolate','build_save','account_signup','account_signin','account_error','garage_save','photo_save',
 'driving_open','driving_guest','driving_member','driving_tune','guidance_first_action','guidance_first_15s','guidance_first_60s','guidance_first_180s',
 'guidance_first_slow','guidance_start','guidance_action','guidance_review','guidance_skip','guidance_close','guidance_end','guidance_finish',
 'share_open','share_copy','share_native_start','share_native_handoff','share_native_cancel','share_error','share_facebook','share_reddit','share_x','share_whatsapp','share_telegram','share_email','share_arrival_facebook','share_arrival_reddit','share_arrival_x','share_arrival_whatsapp','share_arrival_telegram','share_arrival_email','share_arrival_copy','share_arrival_native','community_editor_open','community_draft_started','community_auth_required','community_validation_error','community_publish_attempt','community_publish_success','community_publish_error','community_reply_attempt','community_reply_success','community_reply_error')
 or not exists(select 1 from e34_private.site_activity_resources r where r.resource=resource_name) then return; end if;

 if action_name like 'community_%' and resource_name not in('/community','/community/new','/community/threads') then return;end if;
 if action_name like 'share_%' and resource_name ~ '^/(garage|account|manage|admin|reports)(/|$)' then return; end if;

 update e34_private.site_activity_state set cleaned_day=today where singleton and (cleaned_day is null or cleaned_day<today);
 if found then
  delete from e34_private.site_activity_daily where day<today-89;
  delete from e34_private.site_activity_budget where day<today-89;
 end if;
 update e34_private.site_activity_daily d set events=least(d.events+1,1000000)
 where d.day=today and d.resource=resource_name and d.chassis=record_site_activity.chassis and d.view_mode=record_site_activity.view_mode
 and d.device=device_kind and d.app=app_kind and d.action=action_name;
 if found then return; end if;
 -- Serialize only a new bucket allocation, not every page view. Admission is capped
 -- at 600 buckets/day and 16 MiB including indexes; exhausted collection is reported.
 perform pg_advisory_xact_lock(346036,today-date '2020-01-01');
 update e34_private.site_activity_daily d set events=least(d.events+1,1000000)
 where d.day=today and d.resource=resource_name and d.chassis=record_site_activity.chassis and d.view_mode=record_site_activity.view_mode
 and d.device=device_kind and d.app=app_kind and d.action=action_name;
 if found then return; end if;
 insert into e34_private.site_activity_budget(day) values(today) on conflict do nothing;
 update e34_private.site_activity_budget set rows_used=rows_used+1
 where day=today and rows_used<600 and pg_total_relation_size('e34_private.site_activity_daily'::regclass)<16777216 returning rows_used into allocated;
 if allocated is null then
  update e34_private.site_activity_budget set rejected=least(rejected+1,1000000) where day=today; return;
 end if;
 insert into e34_private.site_activity_daily values(today,resource_name,chassis,view_mode,device_kind,app_kind,action_name,1);
end$$;
revoke all on function e34_private.record_site_activity(text,text,text,text,text,text) from public;
grant execute on function e34_private.record_site_activity(text,text,text,text,text,text) to anon,authenticated;


commit;
