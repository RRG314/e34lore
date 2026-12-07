begin;
alter table e34_private.driver_layouts drop constraint driver_layouts_layout_check;
alter table e34_private.driver_layouts add constraint driver_layouts_layout_size check(octet_length(layout::text)<=12000);
-- Saved tracks contain only bounded page coordinates and reviewed piece types.
create function e34_private.valid_driving_tracks(pages jsonb,actor uuid) returns boolean
language plpgsql security invoker set search_path='' as $$
declare page jsonb;piece jsonb;r jsonb;k text;total integer=0;begin
 if jsonb_typeof(pages) is distinct from 'array' or jsonb_array_length(pages)>65 or octet_length(pages::text)>11000 then return false;end if;
 if (select count(*)<>count(distinct value->>'key') from jsonb_array_elements(pages)) then return false;end if;
 for page in select value from jsonb_array_elements(pages) loop
  if jsonb_typeof(page) is distinct from 'object' or (select count(*) from jsonb_object_keys(page))<>4 or not page ?& array['key','road','snap','pieces'] then return false;end if;
  if coalesce(page->>'key','')!~'^((e30|e34|e36):[0-5]|site:0)(:[a-f0-9]{8})?$' or coalesce(page->>'road','') not in ('none','oval','circuit') or jsonb_typeof(page->'snap') is distinct from 'boolean' then return false;end if;
  if jsonb_typeof(page->'pieces') is distinct from 'array' or jsonb_array_length(page->'pieces')>24 then return false;end if;
  total=total+jsonb_array_length(page->'pieces');if total>64 then return false;end if;
  if (select count(*)<>count(distinct value->>'id') from jsonb_array_elements(page->'pieces')) or (select count(*)>16 from jsonb_array_elements(page->'pieces') where left(value->>'kind',5)<>'road-') then return false;end if;
  for piece in select value from jsonb_array_elements(page->'pieces') loop
   if jsonb_typeof(piece) is distinct from 'object' or not piece ?& array['id','kind','x','y','angle'] or exists(select 1 from jsonb_object_keys(piece) x where x not in ('id','kind','x','y','angle','ramp','anchor')) then return false;end if;
   if coalesce(piece->>'id','')!~'^[a-zA-Z0-9-]{1,50}$' or piece->>'id' like 'course-%' or coalesce(piece->>'kind','') not in ('cone','barrier','barrel','tires','gate','ramp','cabinet','road-straight','road-left','road-right','road-start') then return false;end if;
   for k in select unnest(array['x','y','angle']) loop if jsonb_typeof(piece->k) is distinct from 'number' then return false;end if;end loop;
   if (piece->>'x')::numeric not between -256 and 256 or (piece->>'y')::numeric not between 0 and 4096 or (piece->>'angle')::numeric not between -3.141593 and 3.141593 then return false;end if;
   if piece ? 'anchor' and coalesce(piece->>'anchor','') not in ('left','right') then return false;end if;
   if piece ? 'ramp' then
    r=piece->'ramp';if piece->>'kind'<>'ramp' or jsonb_typeof(r) is distinct from 'object' or not r ?& array['type','angle'] or exists(select 1 from jsonb_object_keys(r) ramp_key where ramp_key not in ('type','angle','length')) or coalesce(r->>'type','') not in ('straight','kicker','bank-left','bank-right','landing') or jsonb_typeof(r->'angle') is distinct from 'number' or (r->>'angle')::numeric not between 8 and 35 then return false;end if;
    if r ? 'length' and (jsonb_typeof(r->'length') is distinct from 'number' or (r->>'length')::numeric not between 4 and 12) then return false;end if;
   end if;
   if piece->>'kind'='cabinet' and not ('cabinet'=any(e34_private.driver_items_for(actor))) and not exists(select 1 from jsonb_array_elements(e34_private.driving_rewards(actor)) reward where reward->>'object'='cabinet' and (reward->>'earned')::boolean) then return false;end if;
  end loop;
 end loop;
 return true;
exception when invalid_text_representation or numeric_value_out_of_range then return false;
end $$;
revoke all on function e34_private.valid_driving_tracks(jsonb,uuid) from public,anon,authenticated;

create or replace function e34_private.valid_driving_preferences(p jsonb,actor uuid) returns boolean language plpgsql stable security definer set search_path='' as $$
declare k text;v jsonb;o jsonb;begin
 if jsonb_typeof(p)<>'object' or octet_length(p::text)>12000 then return false;end if;
 if exists(select 1 from jsonb_object_keys(p) x where x not in ('version','enabled','follow','garageId','buildId','perspective','scale','quality','effects','damage','audio','volume','assist','edgeScroll','reducedMotion','controls','input','surface','showAchievements','parked','layout','track','pageTravel','tracks')) then return false;end if;
 if not p ?& array['version','enabled','follow','garageId','buildId','perspective','scale','quality','effects','damage','audio','volume','assist','edgeScroll','reducedMotion','controls','input','surface','showAchievements','parked','layout'] then return false;end if;
 if p->'version' is distinct from '1'::jsonb or coalesce(p->>'follow','') not in ('technical','section','garage') or coalesce(p->>'perspective','') not in ('paper','overhead','perspective') or coalesce(p->>'quality','') not in ('low','balanced') or coalesce(p->>'controls','') not in ('both','arrows','wasd') or coalesce(p->>'input','') not in ('keys','touch','tilt','gamepad') or coalesce(p->>'surface','') not in ('asphalt','wet','gravel') then return false;end if;
 if p ? 'tracks' and not e34_private.valid_driving_tracks(p->'tracks',actor) then return false;end if;
 if p ? 'track' and (jsonb_typeof(p->'track') is distinct from 'string' or p->>'track' not in ('none','oval','circuit')) then return false;end if;
 if p ? 'pageTravel' and jsonb_typeof(p->'pageTravel') is distinct from 'boolean' then return false;end if;
 for k in select unnest(array['enabled','effects','damage','audio','assist','edgeScroll','reducedMotion','showAchievements']) loop if jsonb_typeof(p->k) is distinct from 'boolean' then return false;end if;end loop;
 if jsonb_typeof(p->'scale') is distinct from 'number' or (p->>'scale')::numeric not between .7 and 1.4 or jsonb_typeof(p->'volume') is distinct from 'number' or (p->>'volume')::numeric not between 0 and .6 then return false;end if;
 if p->>'garageId' is not null and not exists(select 1 from public.owned_vehicles where id=(p->>'garageId')::uuid and user_id=actor) then return false;end if;
 if p->>'buildId' is not null and not exists(select 1 from public.build_projects where id=(p->>'buildId')::uuid and user_id=actor) then return false;end if;
 v=p->'parked';if jsonb_typeof(v) is distinct from 'object' or (select count(*) from jsonb_object_keys(v))<>3 then return false;end if;
 for k in select unnest(array['x','y']) loop if jsonb_typeof(v->k) is distinct from 'number' or (v->>k)::numeric not between 0 and 1 then return false;end if;end loop;
 if jsonb_typeof(v->'yaw') is distinct from 'number' or (v->>'yaw')::numeric not between -3.141593 and 3.141593 then return false;end if;
 if jsonb_typeof(p->'layout') is distinct from 'array' or jsonb_array_length(p->'layout')>16 then return false;end if;
 if (select count(distinct x->>'id')<>count(*) from jsonb_array_elements(p->'layout') x) then return false;end if;
 for o in select value from jsonb_array_elements(p->'layout') loop
  if jsonb_typeof(o)<>'object' or (select count(*) from jsonb_object_keys(o))<>5 or (coalesce(o->>'id','')!~'^[a-zA-Z0-9-]{1,50}$' or o->>'id' like 'course-%') or coalesce(o->>'kind','') not in ('cone','barrier','barrel','tires','gate','ramp','cabinet') then return false;end if;
  for k in select unnest(array['x','y']) loop if jsonb_typeof(o->k) is distinct from 'number' or (o->>k)::numeric not between 0 and 1 then return false;end if;end loop;
  if jsonb_typeof(o->'angle') is distinct from 'number' or (o->>'angle')::numeric not between -3.141593 and 3.141593 then return false;end if;
  if o->>'kind'='cabinet' and not exists(select 1 from jsonb_array_elements(e34_private.driving_rewards(actor)) r where r->>'object'='cabinet' and (r->>'earned')::boolean) then return false;end if;
 end loop;
 return true;
exception when invalid_text_representation or numeric_value_out_of_range then return false;
end $$;

create or replace function e34_private.driver_progression(operation text,payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid; p e34_private.driver_profiles;s e34_private.driver_sessions;
 total_xp integer;previous integer;available text[];v jsonb;k text;rule text;src text;ref text;elapsed numeric;minimum_seconds integer;n numeric;record_id uuid;expected integer;begin
 if not e34_private.scan_photo_session() then raise exception 'Sign in to a confirmed account.' using errcode='42501';end if;actor=auth.uid();
 if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>16000 then raise exception 'Invalid driving request.' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,34211));
 if operation='export' then return jsonb_build_object('profile',(select to_jsonb(exported_profile)-'user_id' from e34_private.driver_profiles exported_profile where user_id=actor),'events',(select coalesce(jsonb_agg(to_jsonb(e)-'user_id'),'[]') from e34_private.driver_events e where user_id=actor),'vehicles',(select coalesce(jsonb_agg(to_jsonb(e)-'user_id'),'[]') from e34_private.driver_vehicles e where user_id=actor),'courses',(select coalesce(jsonb_agg(to_jsonb(e)-'user_id'),'[]') from e34_private.driver_layouts e where user_id=actor));end if;
 if operation='join' then insert into e34_private.driver_profiles(user_id) values(actor) on conflict(user_id) do update set enabled=true;end if;
 select * into p from e34_private.driver_profiles where user_id=actor;
 if operation='preferences' then
 update e34_private.driver_profiles set enabled=case when jsonb_typeof(payload->'enabled')='boolean' then (payload->>'enabled')::boolean else enabled end,suggestions=case when jsonb_typeof(payload->'suggestions')='boolean' then (payload->>'suggestions')::boolean else suggestions end,notices=case when jsonb_typeof(payload->'notices')='boolean' then (payload->>'notices')::boolean else notices end where user_id=actor returning * into p;
 end if;
 if p.user_id is null then return jsonb_build_object('joined',p.user_id is not null,'enabled',false);end if;
 if not p.enabled and operation not in ('read','preferences') then return jsonb_build_object('joined',true,'enabled',false);end if;
 previous=e34_private.driver_xp(actor);
 if operation in ('begin','tune','layout','join','import') and (select coalesce(sum(pg_total_relation_size(c.oid)),0) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='e34_private' and c.relname like 'driver_%' and c.relkind='r')>16777216 then raise exception 'Driving progress is temporarily full. You can still drive.';end if;
 if operation='begin' then
 rule=payload->>'rule';ref=payload->>'reference';
 if rule='drive' then
 if not exists(select 1 from e34_private.build_references where id=ref) then raise exception 'Choose an available car.';end if;
 else
 if not exists(select 1 from e34_private.driver_rules where id=rule and kind='discovery' and enabled) or ref not in ('e30','e34','e36') or ref is null then raise exception 'Activity unavailable.';end if;
 end if;
 select * into s from e34_private.driver_sessions where user_id=actor and kind=case when rule='drive' then 'drive' else 'discovery' end;
 if s.started_at>clock_timestamp()-interval '2 seconds' then raise exception 'Please wait a moment.' using errcode='54000';end if;
 insert into e34_private.driver_sessions(user_id,kind,reference_id,rule_id) values(actor,case when rule='drive' then 'drive' else 'discovery' end,ref,rule)
 on conflict(user_id,kind) do update set token=gen_random_uuid(),kind=excluded.kind,reference_id=excluded.reference_id,rule_id=excluded.rule_id,started_at=clock_timestamp(),consumed=false returning * into s;
 return jsonb_build_object('token',s.token);
 elsif operation='finish' then
 select * into s from e34_private.driver_sessions where user_id=actor and token=(payload->>'token')::uuid for update;
 if s.token is distinct from (payload->>'token')::uuid or s.consumed or s.user_id is null then raise exception 'This drive or activity has already finished.' using errcode='22023';end if;
 elapsed=extract(epoch from clock_timestamp()-s.started_at);
 if elapsed<0 or elapsed>(case when s.kind='drive' then 7200 else 600 end) then raise exception 'This activity has expired. Start another.' using errcode='22023';end if;
 select case when activity_source='diagnostics' then 0 else 20 end into minimum_seconds from e34_private.driver_rules where id=s.rule_id;
 if s.kind='discovery' and (elapsed<coalesce(minimum_seconds,20) or payload->'interacted' is distinct from 'true'::jsonb) then raise exception 'Keep exploring this reference before finishing the activity.' using errcode='22023';end if;
 update e34_private.driver_sessions set consumed=true where user_id=actor and token=s.token;
 if s.kind='discovery' then
 if elapsed>=coalesce(minimum_seconds,20) and elapsed<=600 and payload->'interacted'='true'::jsonb then perform e34_private.driver_award(actor,s.rule_id,s.reference_id);end if;
 else
 if elapsed<10 then raise exception 'Drive a little longer before saving a result.';end if;
 v=payload->'stats';
 if jsonb_typeof(v) is distinct from 'object' then raise exception 'Invalid drive result.';end if;
 for k in select unnest(array['distance','clean','bestDrift','parking','seconds']) loop
 if jsonb_typeof(v->k) is distinct from 'number' or (v->>k)::numeric<0 or (v->>k)::numeric>100000 then raise exception 'Invalid drive result.';end if;end loop;
 if (v->>'seconds')::numeric>elapsed+2 or (v->>'distance')::numeric>elapsed*20 or (v->>'clean')::numeric>(v->>'distance')::numeric+1 or (v->>'parking')::numeric>floor(elapsed/8) or (v->>'bestDrift')::numeric>(v->>'distance')::numeric*13 then raise exception 'Drive result is outside the session limits.';end if;
 src=current_date::text;
 if (v->>'distance')::numeric>=25 then perform e34_private.driver_award(actor,'drive',src);end if;
 if (v->>'clean')::numeric>=80 then perform e34_private.driver_award(actor,'clean',src);end if;
 if (v->>'bestDrift')::numeric>=50 then perform e34_private.driver_award(actor,'drift',src);end if;
 if (v->>'parking')::numeric>=1 then perform e34_private.driver_award(actor,'parking',src);end if;
 insert into e34_private.driver_vehicles(user_id,reference_id,stats) values(actor,s.reference_id,v) on conflict(user_id,reference_id) do update set stats=jsonb_build_object('seconds',least(100000000,(driver_vehicles.stats->>'seconds')::numeric+(v->>'seconds')::numeric),'distance',least(100000000,(driver_vehicles.stats->>'distance')::numeric+(v->>'distance')::numeric),'bestDrift',greatest((driver_vehicles.stats->>'bestDrift')::numeric,(v->>'bestDrift')::numeric),'clean',greatest((driver_vehicles.stats->>'clean')::numeric,(v->>'clean')::numeric),'parking',least(1000000,(driver_vehicles.stats->>'parking')::numeric+(v->>'parking')::numeric));
 end if;
 elsif operation='import' then
 if not p.guest_imported then
 if jsonb_typeof(payload->'chassis') is distinct from 'array' or jsonb_array_length(payload->'chassis')>3 then raise exception 'Invalid guest progress.';end if;
 for src in select distinct value#>>'{}' from jsonb_array_elements(payload->'chassis') loop
 if src not in ('e30','e34','e36') then raise exception 'Invalid guest progress.';end if;perform e34_private.driver_award(actor,'generation',src);end loop;
 update e34_private.driver_profiles set guest_imported=true where user_id=actor;
 end if;
 elsif operation='tune' then
 ref=payload->>'reference';v=payload->'tune';available=e34_private.driver_items_for(actor);
 if payload->>'wheel' is not null and (not ('tires'=any(available)) or not exists(select 1 from e34_private.build_contract where version=1 and contract#>'{properties,appearance,properties,wheels,properties,packageId,enum}' ? (payload->>'wheel')) or (payload->>'wheel'<>'reference' and left(payload->>'wheel',4)<>left(ref,4))) then raise exception 'Those wheels are unavailable for this car.';end if;
 if not exists(select 1 from e34_private.build_references where id=ref) or not e34_private.driver_tune_valid(v,actor) or coalesce(payload->>'finish','gloss') not in ('gloss','metallic','satin','matte') or (payload->>'paint' is not null and (payload->>'paint' !~ '^#[a-fA-F0-9]{6}$' or not ('paint'=any(available)))) then raise exception 'Check tuning and available items.' using errcode='22023';end if;
 if not exists(select 1 from e34_private.driver_vehicles where user_id=actor and reference_id=ref) and (select count(*) from e34_private.driver_vehicles where user_id=actor)>=30 then raise exception 'You have reached the saved-car limit.';end if;
 expected=(payload->>'revision')::integer;
 insert into e34_private.driver_vehicles(user_id,reference_id,tune,wheel,paint,finish,revision) select actor,ref,v,payload->>'wheel',payload->>'paint',coalesce(payload->>'finish','gloss'),1 where coalesce(expected,-1)=0
 on conflict(user_id,reference_id) do nothing;
 if not found then update e34_private.driver_vehicles set tune=v,wheel=payload->>'wheel',paint=payload->>'paint',finish=coalesce(payload->>'finish','gloss'),revision=revision+1 where user_id=actor and reference_id=ref and revision=expected;if not found then raise exception 'Tuning changed on another device. Reload it before saving.' using errcode='40001';end if;end if;
 elsif operation='layout' then
 v=payload->'preferences';
 if not e34_private.valid_driving_preferences(v,actor) then raise exception 'Check the layout and available objects.';end if;
 insert into e34_private.driver_layouts(user_id,slot,name,layout) values(actor,(payload->>'slot')::integer,payload->>'name',case when v ? 'tracks' then jsonb_build_object('version',2,'pages',v->'tracks') else v->'layout' end) on conflict(user_id,slot) do update set name=excluded.name,layout=excluded.layout;
 elsif operation not in ('join','read','refresh','preferences') then raise exception 'Unknown progression action.';end if;
 if p.enabled then perform e34_private.driver_reconcile(actor);end if;total_xp=e34_private.driver_xp(actor);available=e34_private.driver_items_for(actor);
 if p.notices and ((total_xp>p.notified_xp and exists(select 1 from e34_private.driver_levels where driver_levels.xp>p.notified_xp and driver_levels.xp<=total_xp)) or exists(select 1 from unnest(available) item where not item=any(p.notified_items))) then
 insert into public.notifications(user_id,message,target_url) values(actor,coalesce((select 'Unlocked: '||string_agg(title,', ' order by xp)||'.' from e34_private.driver_items where id=any(available) and not id=any(p.notified_items)),'New driving rewards are ready.'),'/account?driving=1');
 end if;
 update e34_private.driver_profiles set notified_xp=total_xp,notified_items=available,visits=visits+case when last_visit<current_date then 1 else 0 end,last_visit=current_date where user_id=actor;
 return jsonb_build_object('joined',true,'enabled',p.enabled,'xp',total_xp,'gained',greatest(0,total_xp-previous),'suggestions',p.suggestions,'notices',p.notices,'can_review',e34_private.media_moderator(),
 'level',(select to_jsonb(l) from e34_private.driver_levels l where l.xp<=total_xp order by xp desc limit 1),
 'next',(select to_jsonb(l) from e34_private.driver_levels l where l.xp>total_xp order by xp limit 1),
 'inventory',to_jsonb(available),'unlocked',(select coalesce(jsonb_agg(title order by xp),'[]') from e34_private.driver_items where id=any(available) and not id=any(p.notified_items)),
 'items',(select jsonb_agg(to_jsonb(i) order by xp) from e34_private.driver_items i where enabled),
 'missions',(select jsonb_agg(to_jsonb(r)||jsonb_build_object('progress',(select count(*) from e34_private.driver_events e where e.user_id=actor and e.rule_id=r.id and e.revoked_at is null),'sources',case when r.kind='discovery' then (select coalesce(jsonb_agg(e.source),'[]') from e34_private.driver_events e where e.user_id=actor and e.rule_id=r.id and e.revoked_at is null) else '[]'::jsonb end) order by r.kind,r.xp,r.id) from e34_private.driver_rules r where enabled),
 'vehicles',(select coalesce(jsonb_agg(to_jsonb(saved_vehicle)-'user_id'),'[]') from e34_private.driver_vehicles saved_vehicle where user_id=actor),
 'layouts',(select coalesce(jsonb_agg(to_jsonb(saved_layout)-'user_id'),'[]') from e34_private.driver_layouts saved_layout where user_id=actor),
 'recent',(select coalesce(jsonb_agg(to_jsonb(e)-'user_id'-'source'),'[]') from (select * from e34_private.driver_events where user_id=actor and revoked_at is null order by created_at desc limit 5) e));
end$$;
revoke all on function e34_private.valid_driving_preferences(jsonb,uuid) from public,anon,authenticated;
revoke all on function e34_private.driver_progression(text,jsonb) from public,anon;
grant execute on function e34_private.driver_progression(text,jsonb) to authenticated;
commit;
