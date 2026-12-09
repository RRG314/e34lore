-- Public sharing uses the existing bounded, anonymous activity aggregates.
begin;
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
 'share_open','share_copy','share_native_start','share_native_handoff','share_native_cancel','share_error','share_facebook','share_reddit','share_x','share_whatsapp','share_telegram','share_email','share_arrival_facebook','share_arrival_reddit','share_arrival_x','share_arrival_whatsapp','share_arrival_telegram','share_arrival_email','share_arrival_copy','share_arrival_native')
 or not exists(select 1 from e34_private.site_activity_resources r where r.resource=resource_name) then return; end if;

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

insert into e34_private.analytics_campaigns(code,label,active) values('e34lore-share','Public content sharing',true) on conflict(code) do nothing;
commit;
