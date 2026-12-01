begin;
create table e34_private.driving_preferences (
 user_id uuid primary key references auth.users on delete cascade,
 preferences jsonb not null check(jsonb_typeof(preferences)='object' and octet_length(preferences::text)<=12000),
 revision integer not null default 1 check(revision>0), updated_at timestamptz not null default now()
);
alter table e34_private.driving_preferences enable row level security;
revoke all on e34_private.driving_preferences from public,anon,authenticated;

create table e34_private.accepted_vehicle_contributions (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
 kind text not null check(kind in ('model','repair','parts')), source_url text not null unique check(source_url ~ '^https://github.com/RRG314/e34lore/pull/[1-9][0-9]*$'),
 reviewed_by uuid references auth.users on delete set null, reviewed_at timestamptz not null default now(), revoked_at timestamptz
);
create index accepted_vehicle_contributor on e34_private.accepted_vehicle_contributions(user_id) where revoked_at is null;
alter table e34_private.accepted_vehicle_contributions enable row level security;
revoke all on e34_private.accepted_vehicle_contributions from public,anon,authenticated;

create function e34_private.driving_rewards(actor uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_array(
  jsonb_build_object('id','model-contributor','title','Model contributor','description','A maintainer has recorded your accepted vehicle-model contribution.','object',null,'earned',exists(select 1 from e34_private.accepted_vehicle_contributions where user_id=actor and kind='model' and revoked_at is null)),
  jsonb_build_object('id','repair-contributor','title','Repair contributor','description','A maintainer has recorded your accepted repair or parts correction.','object',null,'earned',exists(select 1 from e34_private.accepted_vehicle_contributions where user_id=actor and kind in ('repair','parts') and revoked_at is null)),
  jsonb_build_object('id','reference-photo','title','Reference contributor','description','One of your part photos has been approved for the reference library.','object','cabinet','earned',exists(select 1 from public.observation_photos p where p.user_id=actor and p.state='ready' and p.reuse_opt_in and p.withdrawn_at is null and p.review_status='approved')),
  jsonb_build_object('id','specialist-contribution','title','Local knowledge','description','A business listing or correction you submitted has been approved.','object',null,'earned',exists(select 1 from e34_private.specialist_submissions s where s.author_id=actor and s.state='approved' and s.kind in ('business','correction'))),
  jsonb_build_object('id','service-history','title','Service historian','description','Recorded three different completed service jobs. Owner-recorded milestone.','object',null,'earned',(select count(distinct lower(trim(title)))>=3 from public.service_records where user_id=actor and voided_at is null and performed_on<=current_date)),
  jsonb_build_object('id','collection','title','BMW collection','description','Two different chassis recorded in My Garage. Owner-recorded milestone.','object',null,'earned',(select count(distinct split_part(model_id,'-',1))>=2 from public.owned_vehicles where user_id=actor and model_id ~ '^e(30|34|36)-'))
 )
$$;
revoke all on function e34_private.driving_rewards(uuid) from public,anon,authenticated;

create function e34_private.valid_driving_preferences(p jsonb,actor uuid) returns boolean language plpgsql stable security definer set search_path='' as $$
declare k text;v jsonb;o jsonb;begin
 if jsonb_typeof(p)<>'object' or octet_length(p::text)>12000 then return false;end if;
 if exists(select 1 from jsonb_object_keys(p) x where x not in ('version','enabled','follow','garageId','buildId','perspective','scale','quality','effects','damage','audio','volume','assist','edgeScroll','reducedMotion','controls','input','surface','showAchievements','parked','layout','track')) then return false;end if;
 if not p ?& array['version','enabled','follow','garageId','buildId','perspective','scale','quality','effects','damage','audio','volume','assist','edgeScroll','reducedMotion','controls','input','surface','showAchievements','parked','layout'] then return false;end if;
 if p->'version' is distinct from '1'::jsonb or coalesce(p->>'follow','') not in ('technical','section','garage') or coalesce(p->>'perspective','') not in ('paper','overhead','perspective') or coalesce(p->>'quality','') not in ('low','balanced') or coalesce(p->>'controls','') not in ('both','arrows','wasd') or coalesce(p->>'input','') not in ('keys','touch','tilt','gamepad') or coalesce(p->>'surface','') not in ('asphalt','wet','gravel') then return false;end if;
 if p ? 'track' and (jsonb_typeof(p->'track') is distinct from 'string' or p->>'track' not in ('none','oval','circuit')) then return false;end if;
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
revoke all on function e34_private.valid_driving_preferences(jsonb,uuid) from public,anon,authenticated;

create function e34_private.driving_account(operation text,payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid;row e34_private.driving_preferences;p jsonb;expected integer;recipient uuid;credit_id uuid;begin
 if not e34_private.scan_photo_session() then raise exception 'Sign in to a confirmed account.' using errcode='42501';end if;actor=auth.uid();
 if operation not in ('read','save','rewards','reset','credit','revoke_credit') then raise exception 'Unknown driving action.';end if;
 if jsonb_typeof(payload)<>'object' or octet_length(payload::text)>12500 then raise exception 'Invalid settings.';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,34210));
 select * into row from e34_private.driving_preferences where user_id=actor for update;
 if operation in ('credit','revoke_credit') then
  if not e34_private.media_moderator() then raise exception 'A current maintainer session and authenticator are required.' using errcode='42501';end if;
  if coalesce(payload->>'source_url','') !~ '^https://github.com/RRG314/e34lore/pull/[1-9][0-9]*$' then raise exception 'Use the accepted pull request URL from the E34 Lore repository.';end if;
  select id into recipient from public.profiles where lower(username)=lower(payload->>'username');
  if recipient is null then raise exception 'Choose an existing public contributor username.';end if;
  if operation='credit' then
   if payload->'accepted_and_reviewed' is distinct from 'true'::jsonb or coalesce(payload->>'kind','') not in ('model','repair','parts') then raise exception 'Confirm the contribution was accepted and reviewed, and choose its type.';end if;
   insert into e34_private.accepted_vehicle_contributions(user_id,kind,source_url,reviewed_by) values(recipient,payload->>'kind',payload->>'source_url',actor)
    on conflict(source_url) do update set kind=excluded.kind,reviewed_by=actor,reviewed_at=now(),revoked_at=null where accepted_vehicle_contributions.user_id=recipient returning id into credit_id;
   if credit_id is null then raise exception 'That contribution is already associated with another member.';end if;
  else
   update e34_private.accepted_vehicle_contributions set revoked_at=now(),reviewed_by=actor where user_id=recipient and source_url=payload->>'source_url' returning id into credit_id;
   if credit_id is null then raise exception 'That contribution record is unavailable.';end if;
  end if;
  insert into e34_private.audit_events(actor_id,action,table_name,record_id,metadata) values(actor,'contribution:'||operation,'accepted_vehicle_contributions',credit_id::text,jsonb_build_object('source_url',payload->>'source_url','recipient',recipient));
 elsif operation='save' then
  p=payload->'preferences';expected=(payload->>'expected_revision')::integer;
  if coalesce(expected,-1)<>coalesce(row.revision,0) then raise exception 'Settings changed on another device.' using errcode='40001';end if;
  if not e34_private.valid_driving_preferences(p,actor) then raise exception 'Check driving settings and unlocked objects.' using errcode='22023';end if;
  if row.updated_at>now()-interval '1 second' then raise exception 'Please wait a moment before saving again.' using errcode='54000';end if;
  insert into e34_private.driving_preferences(user_id,preferences) values(actor,p) on conflict(user_id) do update set preferences=excluded.preferences,revision=driving_preferences.revision+1,updated_at=now() returning * into row;
 elsif operation='reset' then
  delete from e34_private.driving_preferences where user_id=actor;row=null;
 end if;
 return jsonb_build_object('preferences',row.preferences,'revision',coalesce(row.revision,0),'rewards',e34_private.driving_rewards(actor),'can_review',e34_private.media_moderator());
end $$;
revoke all on function e34_private.driving_account(text,jsonb) from public,anon;
grant execute on function e34_private.driving_account(text,jsonb) to authenticated;
create function public.driving_account(operation text,payload jsonb default '{}') returns jsonb language sql security invoker set search_path='' as $$select e34_private.driving_account(operation,payload)$$;
revoke all on function public.driving_account(text,jsonb) from public,anon;
grant execute on function public.driving_account(text,jsonb) to authenticated;
commit;
