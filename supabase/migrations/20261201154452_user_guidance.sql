begin;
create table e34_private.guidance_preferences (
 user_id uuid primary key references auth.users on delete cascade,
 preferences jsonb not null check(octet_length(preferences::text)<=4096),
 updated_at timestamptz not null default now()
);
alter table e34_private.guidance_preferences enable row level security;
revoke all on table e34_private.guidance_preferences from public,anon,authenticated;

create function e34_private.valid_guidance_preferences(p jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare g record;v jsonb;mask integer;done integer;skipped integer;
begin
 if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>4096 then return false;end if;
 if (select count(*) from jsonb_object_keys(p))<>3 or not p ?& array['version','enabled','progress'] or p->'version' is distinct from '1'::jsonb or jsonb_typeof(p->'enabled') is distinct from 'boolean' or jsonb_typeof(p->'progress') is distinct from 'object' then return false;end if;
 if (select count(*) from jsonb_object_keys(p->'progress'))>10 then return false;end if;
 for g in select * from jsonb_each(p->'progress') loop
  mask=case g.key when 'workshop' then 15 when 'catalog' then 7 when 'repair' then 15 when 'scanner' then 15 when 'build' then 7 when 'maintenance' then 7 when 'diagnostics' then 7 when 'community' then 7 when 'first-drive' then 63 when 'drive-explore' then 31 else null end;
  v=g.value;
  if mask is null or jsonb_typeof(v) is distinct from 'object' then return false;end if;
  if (select count(*) from jsonb_object_keys(v))<>3 or not v ?& array['version','done','skipped'] or v->'version' is distinct from '1'::jsonb then return false;end if;
  if jsonb_typeof(v->'done') is distinct from 'number' or jsonb_typeof(v->'skipped') is distinct from 'number' or (v->>'done')!~'^\d+$' or (v->>'skipped')!~'^\d+$' then return false;end if;
  done=(v->>'done')::integer;skipped=(v->>'skipped')::integer;
  if done not between 0 and mask or skipped not between 0 and mask or (done&skipped)<>0 then return false;end if;
 end loop;
 return true;
exception when invalid_text_representation or numeric_value_out_of_range then return false;
end$$;
revoke all on function e34_private.valid_guidance_preferences(jsonb) from public,anon,authenticated;

create function e34_private.guidance_account(operation text,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid;p jsonb;old jsonb;g record;prior jsonb;done integer;skipped integer;
begin
 if not e34_private.scan_photo_session() then raise exception 'Sign in to a confirmed account.' using errcode='42501';end if;
 actor=auth.uid();
 if operation not in ('read','save') or operation is null or jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>4200 then raise exception 'Invalid guide preference request.' using errcode='22023';end if;
 if operation='read' and payload<>'{}'::jsonb then raise exception 'Guide reads accept no private context.' using errcode='22023';end if;
 if operation='save' then
  if (select count(*) from jsonb_object_keys(payload))<>1 or not e34_private.valid_guidance_preferences(payload->'preferences') then raise exception 'Invalid guide preferences.' using errcode='22023';end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text,34222));
  select preferences into old from e34_private.guidance_preferences where user_id=actor for update;
  if old is null and pg_total_relation_size('e34_private.guidance_preferences'::regclass)>8388608 then raise exception 'Account guide storage is unavailable. Device progress is unchanged.' using errcode='54000';end if;
  p=payload->'preferences';
  for g in select * from jsonb_each(coalesce(old->'progress','{}'::jsonb)) loop
   prior=p->'progress'->g.key;
   if prior is null then p=jsonb_set(p,array['progress',g.key],g.value);
   elsif prior->'version'=g.value->'version' then
    done=(prior->>'done')::integer|(g.value->>'done')::integer;
    skipped=((prior->>'skipped')::integer|(g.value->>'skipped')::integer)&(~done);
    p=jsonb_set(p,array['progress',g.key],jsonb_build_object('version',1,'done',done,'skipped',skipped));
   end if;
  end loop;
  insert into e34_private.guidance_preferences(user_id,preferences) values(actor,p)
   on conflict(user_id) do update set preferences=excluded.preferences,updated_at=now()
   where guidance_preferences.preferences is distinct from excluded.preferences;
 end if;
 return jsonb_build_object('preferences',(select preferences from e34_private.guidance_preferences where user_id=actor));
end$$;
revoke all on function e34_private.guidance_account(text,jsonb) from public,anon;
grant execute on function e34_private.guidance_account(text,jsonb) to authenticated;
create function public.guidance_account(operation text,payload jsonb default '{}') returns jsonb
language sql security invoker set search_path='' as $$select e34_private.guidance_account(operation,payload)$$;
revoke all on function public.guidance_account(text,jsonb) from public,anon;
grant execute on function public.guidance_account(text,jsonb) to authenticated;

create or replace function e34_private.record_usage(area_name text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if area_name is null or length(area_name)>32 or (
 area_name not in ('home','reference','manual','guides','catalog','workshop','diagnostics','community','cars','app')
 and area_name !~ '^e(30|34|36):(page_view|scanner_open|scanner_capture|scanner_result|scanner_confirm|component_select|assembly_view|explode|search|search_result|guide_step|diagnostic_complete|driving_open|driving_guest|driving_member|driving_tune|guidance_first_action|guidance_first_15s|guidance_first_60s|guidance_first_180s|guidance_first_slow|guidance_start|guidance_action|guidance_review|guidance_skip|guidance_close|guidance_end|guidance_finish)$'
 ) then return;end if;
 insert into e34_private.usage_daily(day,area,opens) values((statement_timestamp() at time zone 'UTC')::date,area_name,1)
 on conflict(day,area)do update set opens=e34_private.usage_daily.opens+1 where e34_private.usage_daily.opens<1000000;
end$$;

insert into e34_private.analytics_resources(id,path,title,kind) values
 ('/help','/help','Help & guided tasks','page'),
 ('guide:workshop','/help','Explore the car','guidance'),
 ('guide:catalog','/help','Find a BMW part number','guidance'),
 ('guide:repair','/help','Follow a repair','guidance'),
 ('guide:scanner','/help','Identify a loose part','guidance'),
 ('guide:build','/help','Try an appearance','guidance'),
 ('guide:maintenance','/help','Keep a service record','guidance'),
 ('guide:diagnostics','/help','Follow a symptom','guidance'),
 ('guide:community','/help','Join a discussion','guidance'),
 ('guide:first-drive','/help','First drive','guidance'),
 ('guide:drive-explore','/help','Explore while driving','guidance')
on conflict(id) do nothing;

do $migration$
declare definition text := pg_get_functiondef('public.analytics_ingest(uuid,jsonb)'::regprocedure);
 old_names constant text := '''scanner_followup'',''build_open''';
 guard_anchor constant text := 'if exists(select 1 from jsonb_object_keys(e)k';
begin
 if strpos(definition,old_names)=0 or strpos(definition,guard_anchor)=0 then raise exception 'Analytics validation has changed';end if;
 definition:=replace(definition,old_names,'''scanner_followup'',''guidance_start'',''guidance_action'',''guidance_review'',''guidance_skip'',''guidance_close'',''guidance_end'',''guidance_finish'',''guidance_first_action'',''build_open''');
 definition:=replace(definition,guard_anchor,$guard$if e->>'name' like 'guidance_%' and (
  coalesce(e->>'resource','')<>'/help' or coalesce(e->>'target','') not in ('guide:workshop','guide:catalog','guide:repair','guide:scanner','guide:build','guide:maintenance','guide:diagnostics','guide:community','guide:first-drive','guide:drive-explore')
  or not (e ? 'results') or coalesce((e->>'results')::integer,-1) not between 0 and 16
  or exists(select 1 from jsonb_object_keys(e)k where k not in('v','id','page','name','resource','at','seq','target','results','value'))
 ) then raise exception 'Invalid guidance aggregate';end if;
 if exists(select 1 from jsonb_object_keys(e)k$guard$);
 execute definition;
end$migration$;
commit;
