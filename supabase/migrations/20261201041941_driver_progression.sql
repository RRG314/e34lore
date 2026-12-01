begin;
create table e34_private.driver_profiles (
 user_id uuid primary key references auth.users on delete cascade,
 enabled boolean not null default true, suggestions boolean not null default true,
 notices boolean not null default true, guest_imported boolean not null default false,
 notified_xp integer not null default 0, notified_items text[] not null default '{}' check(cardinality(notified_items)<=10), created_at timestamptz not null default now(),
 last_visit date not null default current_date, visits integer not null default 1
);
create table e34_private.driver_rules (
 id text primary key check(id ~ '^[a-z-]{2,40}$'), title text not null check(length(title) between 2 and 90),
 kind text not null check(kind in ('discovery','record','review','drive')),
 xp integer not null check(xp between 0 and 150), maximum integer not null check(maximum between 1 and 100),
 daily integer not null check(daily between 1 and 12), goal integer not null check(goal between 1 and 100 and goal<=maximum),
 item text, href text not null check(href ~ '^/(workshop|electrical|manual|garage|community|diagnostics|account|vin|parts|admin)([/?#]|$)'),
 activity_source text not null default 'generation', enabled boolean not null default true, revision integer not null default 1
);
insert into e34_private.driver_rules(id,title,kind,xp,maximum,daily,goal,item,href) values
 ('generation','Explore another chassis','discovery',10,3,3,3,'paint','/workshop?mode=explore'),
 ('engine','Inspect the engine','discovery',10,3,3,1,'engine','/workshop?system=engine'),
 ('suspension','Explore the suspension','discovery',10,3,3,1,'tires','/workshop?system=suspension'),
 ('steering','Inspect the steering','discovery',10,3,3,1,'steering','/workshop?system=steering'),
 ('differential','Inspect the differential','discovery',10,3,3,1,'differential','/workshop?system=drivetrain'),
 ('brakes','Inspect the brakes','discovery',10,3,3,1,'brakes','/workshop?system=brakes'),
 ('electrical','Trace an electrical circuit','discovery',10,3,3,1,null,'/electrical'),
 ('manual','Read a repair reference','discovery',10,3,3,1,null,'/manual'),
 ('specialist','Find a local specialist','discovery',10,1,1,1,null,'/community/specialists'),
 ('diagnostics','Work through a diagnosis','discovery',10,1,1,1,null,'/diagnostics'),
 ('vin','Read the VIN guide','discovery',5,1,1,1,null,'/garage/vins'),
 ('garage','Add a car to My Garage','record',15,1,1,1,null,'/garage'),
 ('build','Save a build','record',15,1,1,1,'paint','/workshop?mode=build'),
 ('maintenance','Set up a service schedule','record',15,1,1,1,'cabinet','/garage/maintenance'),
 ('service','Record completed service','record',10,3,1,3,null,'/garage/maintenance'),
 ('journal','Publish a restoration update','record',20,3,1,1,null,'/garage?tab=journal'),
 ('community','Join a discussion','record',10,1,1,1,null,'/community'),
 ('photo','Share an approved part photo','review',50,10,2,1,'cabinet','/garage?tab=scans'),
 ('specialist-review','Suggest a useful business correction','review',50,10,2,1,'cabinet','/community/specialists'),
 ('correction','Suggest a parts or repair correction','review',50,10,2,1,'paint','/parts/catalog'),
 ('contribution','Accepted model or repair contribution','review',100,100,3,1,'paint','/community'),
 ('drive','Take a drive','drive',5,100,1,1,null,'/workshop?driving=1'),
 ('drift','Hold a drift chain','drive',15,100,1,1,'differential','/workshop?driving=1'),
 ('clean','Drive 80 metres without a collision','drive',10,100,1,1,'tires','/workshop?driving=1'),
 ('parking','Park in a marked bay','drive',15,100,1,1,'steering','/workshop?driving=1');
update e34_private.driver_rules set activity_source=id;
create table e34_private.driver_levels (
 level integer primary key check(level between 1 and 30), xp integer not null unique check(xp between 0 and 1000000),
 rank text not null check(length(rank) between 2 and 40)
);
insert into e34_private.driver_levels values
 (1,0,'New owner'),(2,20,'Enthusiast'),(3,60,'Apprentice'),(4,120,'Weekend mechanic'),
 (5,220,'Garage mechanic'),(6,400,'Specialist'),(7,700,'Restorer'),(8,1100,'Lore veteran'),(9,1700,'Lore legend');
create table e34_private.driver_items (
 id text primary key check(id in ('paint','engine','tires','steering','differential','brakes','cabinet')),
 title text not null check(length(title) between 2 and 60), xp integer not null check(xp between 0 and 1000000), enabled boolean not null default true
);
insert into e34_private.driver_items values
 ('paint','Paint finishes',20,true),('engine','Engine tuning',60,true),('tires','Tire tuning',120,true),
 ('steering','Steering setup',220,true),('differential','Drift setup',400,true),('brakes','Brake tuning',700,true),('cabinet','Tool cabinet',1100,true);
create table e34_private.driver_events (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
 rule_id text not null references e34_private.driver_rules, source text not null check(length(source) between 1 and 160),
 xp integer not null check(xp between 0 and 150), created_at timestamptz not null default now(),
 revoked_at timestamptz, reason text check(length(reason)<=300), unique(user_id,rule_id,source)
);
create index driver_event_owner on e34_private.driver_events(user_id,created_at desc);
create index driver_event_daily on e34_private.driver_events(user_id,rule_id,created_at) where revoked_at is null;
create table e34_private.driver_inventory (
 user_id uuid not null references auth.users on delete cascade, item_id text not null references e34_private.driver_items,
 threshold integer not null, earned_at timestamptz not null default now(), primary key(user_id,item_id)
);
create table e34_private.driver_sessions (
 user_id uuid not null references auth.users on delete cascade, token uuid not null default gen_random_uuid(),
 kind text not null check(kind in ('discovery','drive')), reference_id text not null check(length(reference_id)<=100),
 rule_id text, started_at timestamptz not null default clock_timestamp(), consumed boolean not null default false, primary key(user_id,kind)
);
create table e34_private.driver_vehicles (
 user_id uuid not null references auth.users on delete cascade, reference_id text not null check(length(reference_id) between 4 and 100),
 tune jsonb not null default '{"power":1,"grip":1,"rearGrip":1,"steering":1,"response":1,"brakes":1,"differential":0}',
 wheel text, paint text check(paint ~ '^#[a-fA-F0-9]{6}$'), finish text not null default 'gloss' check(finish in ('gloss','metallic','satin','matte')),
 revision integer not null default 0, stats jsonb not null default '{"seconds":0,"distance":0,"bestDrift":0,"clean":0,"parking":0}',
 primary key(user_id,reference_id), check(octet_length(tune::text)<1000 and octet_length(stats::text)<1000)
);
create table e34_private.driver_layouts (
 user_id uuid not null references auth.users on delete cascade, slot integer not null check(slot between 1 and 3),
 name text not null check(length(btrim(name)) between 1 and 50), layout jsonb not null check(octet_length(layout::text)<=10000),
 primary key(user_id,slot)
);
do $$declare t text;begin
 foreach t in array array['driver_profiles','driver_rules','driver_levels','driver_items','driver_events','driver_inventory','driver_sessions','driver_vehicles','driver_layouts'] loop
 execute format('alter table e34_private.%I enable row level security',t);
 execute format('revoke all on e34_private.%I from public,anon,authenticated',t);
 end loop;
end$$;

create function e34_private.driver_xp(actor uuid) returns integer language sql stable set search_path='' as $$
 select coalesce(sum(xp),0)::integer from e34_private.driver_events where user_id=actor and revoked_at is null
$$;
create function e34_private.driver_award(actor uuid,rule text,src text) returns void language plpgsql set search_path='' as $$
declare r e34_private.driver_rules;begin
 select * into r from e34_private.driver_rules where id=rule and enabled;
 if not found or exists(select 1 from e34_private.driver_events where user_id=actor and rule_id=rule and source=src) then return;end if;
 if (select count(*) from e34_private.driver_events where user_id=actor and rule_id=rule)>=r.maximum
 or (select count(*) from e34_private.driver_events where user_id=actor and rule_id=rule and created_at>=current_date)>=r.daily then return;end if;
 if (select coalesce(sum(pg_total_relation_size(c.oid)),0) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='e34_private' and c.relname like 'driver_%' and c.relkind='r')>16777216 then return;end if;
 insert into e34_private.driver_events(user_id,rule_id,source,xp) values(actor,rule,src,r.xp) on conflict do nothing;
end$$;

create function e34_private.driver_reconcile(actor uuid) returns void language plpgsql set search_path='' as $$
declare r record;begin
 if exists(select 1 from public.owned_vehicles where user_id=actor) then perform e34_private.driver_award(actor,'garage','first');end if;
 if exists(select 1 from public.build_projects where user_id=actor) then perform e34_private.driver_award(actor,'build','first');end if;
 if exists(select 1 from e34_private.maintenance_tasks where user_id=actor and enabled) then perform e34_private.driver_award(actor,'maintenance','first');end if;
 for r in select min(id::text) id from public.service_records where user_id=actor and voided_at is null and performed_on<=current_date group by lower(trim(title)) order by 1 limit 3 loop perform e34_private.driver_award(actor,'service',r.id);end loop;
 for r in select id from public.garage_journal_entries where user_id=actor and published and not hidden and length(body)>=200 order by created_at limit 3 loop perform e34_private.driver_award(actor,'journal',r.id::text);end loop;
 if exists(select 1 from public.posts p join public.threads t on t.id=p.thread_id where p.author_id=actor and t.author_id<>actor and not p.hidden and not t.hidden and length(trim(p.body))>=80 and p.created_at<now()-interval '1 day') then perform e34_private.driver_award(actor,'community','first');end if;
 update e34_private.driver_events e set revoked_at=now(),reason='Source withdrawn' where e.user_id=actor and e.revoked_at is null and (
 (rule_id='service' and not exists(select 1 from public.service_records sr where sr.id::text=e.source and sr.user_id=actor and sr.voided_at is null and sr.performed_on<=current_date)) or
 (rule_id='correction' and not exists(select 1 from public.review_submissions rs where rs.id::text=e.source and rs.author_id=actor and rs.status='accepted')) or
 (rule_id='photo' and not exists(select 1 from public.observation_photos p where p.id::text=e.source and p.user_id=actor and p.state='ready' and p.reuse_opt_in and p.withdrawn_at is null and p.review_status='approved')) or
 (rule_id='specialist-review' and not exists(select 1 from e34_private.specialist_submissions s where s.id::text=e.source and s.author_id=actor and s.state='approved')) or
 (rule_id='contribution' and not exists(select 1 from e34_private.accepted_vehicle_contributions c where c.id::text=e.source and c.user_id=actor and c.revoked_at is null)) or
 (rule_id='journal' and not exists(select 1 from public.garage_journal_entries j where j.id::text=e.source and j.user_id=actor and j.published and not j.hidden)) or
 (rule_id='community' and not exists(select 1 from public.posts p join public.threads t on t.id=p.thread_id where p.author_id=actor and t.author_id<>actor and not p.hidden and not t.hidden and length(trim(p.body))>=80)));
 for r in select id from public.review_submissions where author_id=actor and status='accepted' order by created_at limit 10 loop perform e34_private.driver_award(actor,'correction',r.id::text);end loop;
 for r in select id from public.observation_photos where user_id=actor and state='ready' and reuse_opt_in and withdrawn_at is null and review_status='approved' order by created_at limit 10 loop perform e34_private.driver_award(actor,'photo',r.id::text);end loop;
 for r in select id from e34_private.specialist_submissions where author_id=actor and state='approved' and kind in ('business','correction') order by created_at limit 10 loop perform e34_private.driver_award(actor,'specialist-review',r.id::text);end loop;
 for r in select id from e34_private.accepted_vehicle_contributions where user_id=actor and revoked_at is null order by reviewed_at limit 100 loop perform e34_private.driver_award(actor,'contribution',r.id::text);end loop;
 insert into e34_private.driver_inventory(user_id,item_id,threshold)
 select actor,id,xp from e34_private.driver_items where enabled and xp<=e34_private.driver_xp(actor) on conflict do nothing;
end$$;
create function e34_private.driver_items_for(actor uuid) returns text[] language sql stable set search_path='' as $$
 select coalesce(array_agg(distinct id),'{}') from (
 select i.id from e34_private.driver_inventory g join e34_private.driver_items i on i.id=g.item_id where g.user_id=actor and i.enabled and g.threshold<=e34_private.driver_xp(actor)
 union select i.id from e34_private.driver_items i join e34_private.driver_rules r on r.item=i.id and i.enabled where (select count(*) from e34_private.driver_events e where e.user_id=actor and e.rule_id=r.id and e.revoked_at is null)>=r.goal
 ) x
$$;
create function e34_private.driver_tune_valid(p jsonb,actor uuid) returns boolean language plpgsql stable set search_path='' as $$
declare k text;v numeric;available text[];begin
 if jsonb_typeof(p) is distinct from 'object' or (select count(*) from jsonb_object_keys(p))<>7 then return false;end if;
 available=e34_private.driver_items_for(actor);
 for k in select unnest(array['power','grip','rearGrip','steering','response','brakes','differential']) loop
 if jsonb_typeof(p->k) is distinct from 'number' then return false;end if;v=(p->>k)::numeric;
 if not (case k when 'power' then v between .8 and 1.2 when 'grip' then v between .8 and 1.15 when 'rearGrip' then v between .65 and 1.1 when 'steering' then v between .85 and 1.15 when 'response' then v between .75 and 1.3 when 'brakes' then v between .8 and 1.2 else v between 0 and 1 end) then return false;end if;
 if v<>(case when k='differential' then 0 else 1 end) and not (case k when 'power' then 'engine' when 'grip' then 'tires' when 'rearGrip' then 'differential' when 'differential' then 'differential' when 'brakes' then 'brakes' else 'steering' end=any(available)) then return false;end if;
 end loop;return true;
end$$;

create function e34_private.driver_progression(operation text,payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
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
 insert into e34_private.driver_layouts(user_id,slot,name,layout) values(actor,(payload->>'slot')::integer,payload->>'name',v->'layout') on conflict(user_id,slot) do update set name=excluded.name,layout=excluded.layout;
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
create function public.driver_progression(operation text,payload jsonb default '{}') returns jsonb language sql security invoker set search_path='' as $$select e34_private.driver_progression(operation,payload)$$;
revoke all on function public.driver_progression(text,jsonb) from public,anon;
grant execute on function public.driver_progression(text,jsonb) to authenticated;
revoke all on function e34_private.driver_progression(text,jsonb) from public,anon;
grant execute on function e34_private.driver_progression(text,jsonb) to authenticated;

create function e34_private.driver_admin(operation text,payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid;record_id uuid;begin
 if not e34_private.media_moderator() then raise exception 'A current maintainer session and authenticator are required.' using errcode='42501';end if;actor=auth.uid();
 if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>4000 then raise exception 'Invalid configuration.';end if;
 if operation='new_mission' then
 if (select count(*) from e34_private.driver_rules)>=60 then raise exception 'The activity list is full.';end if;
 insert into e34_private.driver_rules(id,title,kind,xp,maximum,daily,goal,item,href,activity_source)
 select payload->>'id',payload->>'title','discovery',xp,maximum,daily,goal,item,href,activity_source from e34_private.driver_rules where id=payload->>'base' and kind='discovery';
 if not found then raise exception 'Choose a discovery activity.';end if;
 elsif operation='rule' then
 if coalesce(payload->>'item','') not in ('','paint','engine','tires','steering','differential','brakes','cabinet') then raise exception 'Choose a supported item.';end if;
 update e34_private.driver_rules set title=payload->>'title',xp=(payload->>'xp')::integer,daily=(payload->>'daily')::integer,goal=(payload->>'goal')::integer,item=nullif(payload->>'item',''),enabled=(payload->>'enabled')::boolean,revision=revision+1 where id=payload->>'id' and revision=(payload->>'revision')::integer;
 if not found then raise exception 'The rule changed. Reload before saving.' using errcode='40001';end if;
 elsif operation='level' then
 update e34_private.driver_levels set xp=(payload->>'xp')::integer,rank=payload->>'rank' where level=(payload->>'level')::integer;
 if (select xp from e34_private.driver_levels where level=1)<>0 or exists(select 1 from (select xp,lag(xp)over(order by level) previous from e34_private.driver_levels)x where xp<=previous) then raise exception 'Levels must start at zero and increase.';end if;
 elsif operation='item' then
 update e34_private.driver_items set title=payload->>'title',xp=(payload->>'xp')::integer,enabled=(payload->>'enabled')::boolean where id=payload->>'id';
 elsif operation in ('revoke','restore') then
 if length(btrim(coalesce(payload->>'reason','')))<5 then raise exception 'Add a reason.';end if;
 update e34_private.driver_events set revoked_at=case when operation='revoke' then now() else null end,reason=payload->>'reason' where id=(payload->>'event')::uuid returning id into record_id;
 if record_id is null then raise exception 'Event not found.';end if;
 elsif operation not in ('read','member') then raise exception 'Unknown administration action.';end if;
 if operation not in ('read','member') then insert into e34_private.audit_events(actor_id,action,table_name,record_id,metadata) values(actor,'driver:'||operation,'driver_progression',coalesce(record_id::text,payload->>'id',payload->>'level'),payload);end if;
 return jsonb_build_object('events',case when operation='member' then (select coalesce(jsonb_agg(to_jsonb(x)),'[]') from (select e.id,e.rule_id,e.xp,e.created_at,e.revoked_at,e.reason from e34_private.driver_events e join public.profiles p on p.id=e.user_id where lower(p.username)=lower(ltrim(btrim(payload->>'username'),'@')) order by e.created_at desc limit 30)x) else '[]'::jsonb end,'rules',(select jsonb_agg(to_jsonb(r) order by id) from e34_private.driver_rules r),'levels',(select jsonb_agg(to_jsonb(l) order by level) from e34_private.driver_levels l),'items',(select jsonb_agg(to_jsonb(i) order by xp) from e34_private.driver_items i),
 'summary',jsonb_build_object('members',(select count(*) from e34_private.driver_profiles),'enabled',(select count(*) from e34_private.driver_profiles where enabled),'guest_imports',(select count(*) from e34_private.driver_profiles where guest_imported),'returning',(select count(*) from e34_private.driver_profiles where visits>1),'awards',(select count(*) from e34_private.driver_events where revoked_at is null),'driving_members',(select count(distinct user_id) from e34_private.driver_vehicles),'bytes',(select coalesce(sum(pg_total_relation_size(c.oid)),0) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='e34_private' and c.relname like 'driver_%' and c.relkind='r')),
 'activity',(select jsonb_agg(to_jsonb(x)) from (select rule_id,count(*) awards,count(distinct user_id) members,sum(xp) xp from e34_private.driver_events where revoked_at is null group by rule_id)x));
end$$;
create function public.driver_admin(operation text,payload jsonb default '{}') returns jsonb language sql security invoker set search_path='' as $$select e34_private.driver_admin(operation,payload)$$;
revoke all on function public.driver_admin(text,jsonb) from public,anon;
grant execute on function public.driver_admin(text,jsonb) to authenticated;
revoke all on function e34_private.driver_admin(text,jsonb) from public,anon;
grant execute on function e34_private.driver_admin(text,jsonb) to authenticated;

do $$declare f regprocedure;begin
 for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='e34_private' and p.proname in ('driver_xp','driver_award','driver_reconcile','driver_items_for','driver_tune_valid') loop execute format('revoke all on function %s from public,anon,authenticated',f);end loop;
end$$;
alter function e34_private.driving_rewards(uuid) rename to contribution_driving_rewards;
create function e34_private.driving_rewards(actor uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_agg(case when r->>'object'='cabinet' then r||jsonb_build_object('earned',(r->>'earned')::boolean or 'cabinet'=any(e34_private.driver_items_for(actor))) else r end) from jsonb_array_elements(e34_private.contribution_driving_rewards(actor)) r
$$;
revoke all on function e34_private.driving_rewards(uuid) from public,anon,authenticated;
-- Fixed daily categories only. Existing grants and 90-day retention are retained.
create or replace function e34_private.record_usage(area_name text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if area_name is null or length(area_name) > 32 or (
    area_name not in ('home','reference','manual','guides','catalog','workshop','diagnostics','community','cars','app')
    and area_name !~ '^e(30|34|36):(page_view|scanner_open|scanner_capture|scanner_result|scanner_confirm|component_select|assembly_view|explode|search|search_result|guide_step|diagnostic_complete|driving_open|driving_guest|driving_member|driving_tune)$'
  ) then return; end if;

  insert into e34_private.usage_daily(day,area,opens)
  values((statement_timestamp() at time zone 'UTC')::date,area_name,1)
  on conflict(day,area) do update set opens=e34_private.usage_daily.opens+1
  where e34_private.usage_daily.opens<1000000;
end$$;

commit;
