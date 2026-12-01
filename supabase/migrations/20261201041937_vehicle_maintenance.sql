begin;

alter table public.owned_vehicles add column maintenance_settings jsonb not null default '{}', add column maintenance_revision bigint not null default 1;
alter table public.service_records add column mileage_unit text check(mileage_unit in ('mi','km')), add column distance_km numeric check(distance_km>=0), add column details jsonb not null default '{}', add column revision bigint not null default 1, add column updated_at timestamptz not null default now(), add column voided_at timestamptz;
update public.service_records s set mileage_unit=v.mileage_unit,details='{"legacy_unit_assumed":true}' from public.owned_vehicles v where v.id=s.vehicle_id;

create table e34_private.maintenance_tasks(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,vehicle_id uuid not null,
 title text not null check(length(title) between 2 and 160),definition_id text,definition_version integer,
 schedule jsonb not null,source jsonb not null default '{}',plan jsonb not null default '{}',enabled boolean not null default true,paused boolean not null default false,
 condition_state text check(condition_state in ('due','inspection','clear')),condition_revision integer not null default 0,
 snoozed_until date,dismissed_cycle text,preferences jsonb not null default '{}',notified jsonb not null default '{}',revision bigint not null default 1,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 foreign key(vehicle_id,user_id) references public.owned_vehicles(id,user_id) on delete cascade,
 check(pg_column_size(schedule)+pg_column_size(source)+pg_column_size(plan)+pg_column_size(preferences)<40000));
create index maintenance_tasks_owner on e34_private.maintenance_tasks(user_id,vehicle_id);
create table e34_private.odometer_readings(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,vehicle_id uuid not null,
 observed_on date,value numeric not null check(value between 0 and 20000000),unit text not null check(unit in ('mi','km')),distance_km numeric check(distance_km between 0 and 32000000),
 kind text not null check(kind in ('reading','replacement','rollover','correction','legacy')),reason text not null default '' check(length(reason)<=2000),confirmed boolean not null default true,superseded_by uuid references e34_private.odometer_readings,created_at timestamptz not null default now(),
 foreign key(vehicle_id,user_id) references public.owned_vehicles(id,user_id) on delete cascade);
create index odometer_owner_date on e34_private.odometer_readings(user_id,vehicle_id,observed_on desc);
insert into e34_private.odometer_readings(user_id,vehicle_id,value,unit,distance_km,kind,reason)
 select user_id,id,mileage,mileage_unit,case when mileage_unit='mi' then mileage*1.609344 else mileage end,'legacy','Imported reading; date was not recorded.' from public.owned_vehicles where mileage is not null;
create table e34_private.maintenance_expenses(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,vehicle_id uuid not null,spent_on date not null,category text not null check(category in ('fuel','registration','insurance','inspection','restoration','modification','parts','repair','other')),
 title text not null check(length(title) between 2 and 160),amount numeric(12,2) not null check(amount>=0),currency text not null check(currency ~ '^[A-Z]{3}$'),notes text not null default '' check(length(notes)<=12000),revision bigint not null default 1,voided_at timestamptz,created_at timestamptz not null default now(),
 foreign key(vehicle_id,user_id) references public.owned_vehicles(id,user_id) on delete cascade);
create index maintenance_expenses_owner on e34_private.maintenance_expenses(user_id,vehicle_id,spent_on desc);
create table e34_private.vehicle_inspections(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,vehicle_id uuid not null,performed_on date not null,title text not null check(length(title) between 2 and 160),checklist_id text not null,items jsonb not null check(jsonb_typeof(items)='array' and jsonb_array_length(items)<=60 and pg_column_size(items)<40000),revision bigint not null default 1,created_at timestamptz not null default now(),
 foreign key(vehicle_id,user_id) references public.owned_vehicles(id,user_id) on delete cascade);
create index vehicle_inspections_owner on e34_private.vehicle_inspections(user_id,vehicle_id);
create table e34_private.maintenance_preferences(user_id uuid primary key references auth.users on delete cascade,settings jsonb not null default '{"in_app":true,"email":false,"push":false,"time_zone":"UTC","frequency":"daily","quiet_start":21,"quiet_end":8}',updated_at timestamptz not null default now());
create table e34_private.maintenance_audit(id bigint generated always as identity primary key,user_id uuid not null references auth.users on delete cascade,vehicle_id uuid references public.owned_vehicles on delete cascade,kind text not null,target_id uuid,previous jsonb not null,created_at timestamptz not null default now());
create index maintenance_audit_owner on e34_private.maintenance_audit(user_id,vehicle_id,created_at desc);
create table e34_private.maintenance_documents(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,vehicle_id uuid not null,service_id uuid references public.service_records on delete set null,inspection_id uuid references e34_private.vehicle_inspections on delete set null,
 name text not null check(length(name) between 1 and 180),mime text not null check(mime in ('image/jpeg','image/png','image/webp','application/pdf')),bytes integer not null check(bytes between 1 and 5242880),path text not null unique,status text not null default 'pending' check(status in ('pending','stored','deleted')),created_at timestamptz not null default now(),
 foreign key(vehicle_id,user_id) references public.owned_vehicles(id,user_id) on delete cascade);
create index maintenance_documents_owner on e34_private.maintenance_documents(user_id,vehicle_id);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('maintenance-documents','maintenance-documents',false,5242880,array['image/jpeg','image/png','image/webp','application/pdf']) on conflict(id) do nothing;
create table e34_private.maintenance_subscriptions(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,subscription jsonb not null,endpoint text not null unique,label text not null default 'Browser' check(length(label)<=80),enabled boolean not null default true,created_at timestamptz not null default now(),last_used_at timestamptz);
create index maintenance_subscriptions_owner on e34_private.maintenance_subscriptions(user_id);
create table e34_private.maintenance_deliveries(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,channel text not null check(channel in ('in_app','email','push')),slot text not null,items jsonb not null,revisions jsonb not null,status text not null default 'pending' check(status in ('pending','processing','accepted','failed','cancelled')),attempts integer not null default 0,next_attempt timestamptz not null default now(),lease_until timestamptz,provider_id text,error text,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(user_id,channel,slot));
create index maintenance_deliveries_queue on e34_private.maintenance_deliveries(next_attempt) where status in ('pending','processing');
create table e34_private.maintenance_definitions(id text primary key,version integer not null default 1,content jsonb not null,updated_at timestamptz not null default now());
create table e34_private.maintenance_definition_history(id bigint generated always as identity primary key,definition_id text not null,version integer not null,content jsonb not null,changed_by uuid references auth.users on delete set null,created_at timestamptz not null default now());
create table e34_private.maintenance_job(id boolean primary key default true check(id),enabled boolean not null default false,last_started timestamptz,last_finished timestamptz,last_error text,processed integer not null default 0,mail_template jsonb not null default '{"heading":"Maintenance reminders","intro":"Work coming up for the cars in your Garage."}',template_version integer not null default 1);
insert into e34_private.maintenance_job(id) values(true);

do $$ declare t text; begin foreach t in array array['maintenance_tasks','odometer_readings','maintenance_expenses','vehicle_inspections','maintenance_preferences','maintenance_audit','maintenance_documents','maintenance_subscriptions','maintenance_deliveries','maintenance_definitions','maintenance_definition_history','maintenance_job'] loop execute format('alter table e34_private.%I enable row level security',t);execute format('revoke all on e34_private.%I from public,anon,authenticated',t);end loop;end $$;

create function e34_private.maintenance_owner() returns uuid language plpgsql stable security definer set search_path='' as $$
begin if not e34_private.scan_photo_session() or not exists(select 1 from auth.users where id=auth.uid() and not coalesce(is_anonymous,false)) then raise exception 'Sign in to a confirmed account.' using errcode='42501';end if;return auth.uid();end $$;
revoke all on function e34_private.maintenance_owner() from public,anon,authenticated;

create function e34_private.maintenance_schedule(s jsonb) returns boolean language plpgsql immutable set search_path='' as $$
declare k text;n numeric;begin
 if jsonb_typeof(s)<>'object' or pg_column_size(s)>4000 or coalesce(s->>'kind','') not in ('interval','calendar','seasonal','indicator','condition','one_time','component_age') then return false;end if;
 for k in select jsonb_object_keys(s) loop
  if k not in ('kind','recurring','months','distance_km','hours','due_on','season_month','season_day','baseline_on','baseline_km','baseline_hours','lead_days','lead_km','lead_hours') then return false;end if;
  if k='recurring' and jsonb_typeof(s->k)<>'boolean' then return false;end if;
  if k in ('months','distance_km','hours','baseline_km','baseline_hours','lead_days','lead_km','lead_hours','season_month','season_day') and s->k<>'null'::jsonb then
   if jsonb_typeof(s->k)<>'number' then return false;end if;n=(s->>k)::numeric;
   if n<0 or n>32000000 or (k='months' and (n<1 or n>1200 or n<>trunc(n))) or (k in ('distance_km','hours') and n=0) or (k='lead_days' and n>365) or (k='distance_km' and n>2000000) or (k='hours' and n>100000) or (k='baseline_km' and n>20000000) or (k='baseline_hours' and n>1000000) or (k='lead_km' and n>50000) or (k='lead_hours' and n>1000) or (k in ('season_month','season_day') and n<>trunc(n)) then return false;end if;
  end if;
  if k in ('due_on','baseline_on') and s->k<>'null'::jsonb then if (s->>k)!~'^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$' or to_char((s->>k)::date,'YYYY-MM-DD')<>s->>k then return false;end if;end if;
 end loop;
 if s->>'kind' in ('interval','component_age') and coalesce((s->>'months')::numeric,0)+coalesce((s->>'distance_km')::numeric,0)+coalesce((s->>'hours')::numeric,0)=0 then return false;end if;
 if s->>'kind' in ('calendar','one_time') and coalesce(s->>'due_on','')='' then return false;end if;
 if s->>'kind'='calendar' and coalesce((s->>'recurring')::boolean,true) and s->>'months' is null then return false;end if;
 if s->>'kind'='seasonal' then if (s->>'season_month')::int not between 1 and 12 or (s->>'season_day')::int not between 1 and 31 or s->>'season_month' is null or s->>'season_day' is null then return false;end if;perform make_date(2024,(s->>'season_month')::int,(s->>'season_day')::int);end if;
 return true;exception when others then return false;end $$;
revoke all on function e34_private.maintenance_schedule(jsonb) from public,anon,authenticated;

create function public.maintenance_read() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=e34_private.maintenance_owner();begin return jsonb_build_object(
 'vehicles',coalesce((select jsonb_agg(to_jsonb(v) order by v.nickname) from public.owned_vehicles v where v.user_id=u),'[]'),
 'tasks',coalesce((select jsonb_agg(to_jsonb(t)-'notified') from e34_private.maintenance_tasks t where user_id=u),'[]'),
 'services',coalesce((select jsonb_agg(to_jsonb(s)||jsonb_build_object('tasks',coalesce(s.details->'tasks','[]'::jsonb))) from public.service_records s where user_id=u),'[]'),
 'readings',coalesce((select jsonb_agg(to_jsonb(r) order by observed_on desc nulls last,created_at desc) from e34_private.odometer_readings r where user_id=u),'[]'),
 'expenses',coalesce((select jsonb_agg(to_jsonb(e) order by spent_on desc) from e34_private.maintenance_expenses e where user_id=u),'[]'),
 'inspections',coalesce((select jsonb_agg(to_jsonb(i) order by performed_on desc) from e34_private.vehicle_inspections i where user_id=u),'[]'),
 'documents',coalesce((select jsonb_agg(to_jsonb(d)-'path') from e34_private.maintenance_documents d where user_id=u and status='stored'),'[]'),
 'preferences',coalesce((select settings from e34_private.maintenance_preferences where user_id=u),'{"in_app":true,"email":false,"push":false,"time_zone":"UTC","frequency":"daily","quiet_start":21,"quiet_end":8}'),
 'devices',coalesce((select jsonb_agg(jsonb_build_object('id',id,'label',label,'enabled',enabled,'created_at',created_at)) from e34_private.maintenance_subscriptions where user_id=u),'[]'),
 'deliveries',coalesce((select jsonb_agg(to_jsonb(d)-'revisions'-'provider_id') from (select * from e34_private.maintenance_deliveries where user_id=u order by created_at desc limit 50)d),'[]'),
 'audit',coalesce((select jsonb_agg(to_jsonb(a)) from (select * from e34_private.maintenance_audit where user_id=u order by created_at desc limit 100)a),'[]'),
 'definitions',coalesce((select jsonb_agg(to_jsonb(d)) from e34_private.maintenance_definitions d),'[]')
 );end $$;
revoke all on function public.maintenance_read() from public,anon;grant execute on function public.maintenance_read() to authenticated;

create function public.maintenance_write(action text,payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=e34_private.maintenance_owner();v uuid;tid uuid;old jsonb;result jsonb;unit text;km numeric;prev e34_private.odometer_readings;entry jsonb;total numeric;rid uuid;days integer;
begin
 perform pg_advisory_xact_lock(hashtextextended(u::text,0));
 if jsonb_typeof(payload)<>'object' or pg_column_size(payload)>60000 then raise exception 'Record is too large.';end if;
 if action='preferences' then
  if not exists(select 1 from pg_timezone_names where name=payload->>'time_zone') or coalesce(payload->>'frequency','') not in ('daily','weekly','monthly') or coalesce((payload->>'quiet_start')::int,-1) not between 0 and 23 or coalesce((payload->>'quiet_end')::int,-1) not between 0 and 23 then raise exception 'Check timezone and delivery settings.';end if;
  for unit in select jsonb_object_keys(payload) loop if unit not in ('in_app','email','push','time_zone','frequency','quiet_start','quiet_end','weekday','mileage_days') then raise exception 'Unsupported preference.';end if;end loop;
  foreach unit in array array['in_app','email','push'] loop if jsonb_typeof(payload->unit)<>'boolean' or payload->unit is null then raise exception 'Choose notification channels.';end if;end loop;
  if (payload->>'weekday')::int not between 0 and 6 or (payload->>'mileage_days')::int not between 0 and 365 then raise exception 'Check reminder frequency.';end if;
  insert into e34_private.maintenance_preferences(user_id,settings) values(u,payload) on conflict(user_id) do update set settings=excluded.settings,updated_at=now();
  update e34_private.maintenance_deliveries set status='cancelled',updated_at=now() where user_id=u and status in ('pending','processing');return payload;
 end if;
 if action='unsubscribe' then update e34_private.maintenance_subscriptions set enabled=false where id=(payload->>'id')::uuid and user_id=u;return '{}';end if;
 v=(payload->>'vehicle_id')::uuid;
 perform 1 from public.owned_vehicles where id=v and user_id=u for update;if not found then raise exception 'Vehicle not found.' using errcode='42501';end if;
 tid=coalesce((nullif(payload->>'id',''))::uuid,gen_random_uuid());
 if action='profile' then
  if coalesce(payload->>'state','') not in ('active','storage','restoration','inactive') or coalesce(payload->>'unit','') not in ('mi','km') or coalesce((payload->>'operating_hours')::numeric,0)<0 then raise exception 'Check the vehicle settings.';end if;
  if nullif(payload->>'acquired_on','')::date>current_date or nullif(payload->>'production_on','')::date>current_date then raise exception 'Use an actual acquisition or production date.';end if;
  update public.owned_vehicles set maintenance_settings=payload-'vehicle_id'-'unit',mileage=case when mileage is null then null when mileage_unit=payload->>'unit' then mileage when payload->>'unit'='mi' then mileage/1.609344 else mileage*1.609344 end,mileage_unit=payload->>'unit' where id=v;
 elsif action='task' then
  select to_jsonb(t) into old from e34_private.maintenance_tasks t where id=tid and user_id=u and vehicle_id=v;
  if old is null and exists(select 1 from e34_private.maintenance_tasks where id=tid) then raise exception 'Task not found.';end if;
  if old is not null and (payload->>'revision')::bigint is distinct from (old->>'revision')::bigint then raise exception 'This task changed. Reload before editing.';end if;
  if not e34_private.maintenance_schedule(payload->'schedule') then raise exception 'Check the maintenance schedule.';end if;
  if nullif(payload->'schedule'->>'baseline_on','')::date>current_date then raise exception 'A known baseline must be today or earlier. Use a deadline for planned work.';end if;
  if old is null and (select count(*) from e34_private.maintenance_tasks where vehicle_id=v)>=200 then raise exception 'This car already has 200 tasks.';end if;
  if payload->'source'->>'kind' not in ('owner','factory','independent','condition') then raise exception 'Identify the schedule source.';end if;
  insert into e34_private.maintenance_tasks(id,user_id,vehicle_id,title,definition_id,definition_version,schedule,source,plan,enabled,paused,condition_state,snoozed_until,dismissed_cycle,preferences)
   values(tid,u,v,payload->>'title',payload->>'definition_id',(payload->>'definition_version')::int,payload->'schedule',coalesce(payload->'source','{}'),coalesce(payload->'plan','{}'),coalesce((payload->>'enabled')::boolean,true),coalesce((payload->>'paused')::boolean,false),payload->>'condition_state',nullif(payload->>'snoozed_until','')::date,payload->>'dismissed_cycle',coalesce(payload->'preferences','{}'))
   on conflict(id) do update set title=excluded.title,schedule=excluded.schedule,source=excluded.source,plan=excluded.plan,enabled=excluded.enabled,paused=excluded.paused,condition_state=excluded.condition_state,condition_revision=e34_private.maintenance_tasks.condition_revision+case when e34_private.maintenance_tasks.condition_state is distinct from excluded.condition_state then 1 else 0 end,snoozed_until=excluded.snoozed_until,dismissed_cycle=excluded.dismissed_cycle,preferences=excluded.preferences,revision=e34_private.maintenance_tasks.revision+1,updated_at=now();
 elsif action='odometer' then
  unit=payload->>'unit';km=(payload->>'value')::numeric*case when unit='mi' then 1.609344 else 1 end;
  if unit not in ('mi','km') or payload->>'kind' not in ('reading','replacement','rollover','correction') or nullif(payload->>'observed_on','')::date is null or (payload->>'observed_on')::date>current_date then raise exception 'Check the reading and date.';end if;
  select * into prev from e34_private.odometer_readings where vehicle_id=v and superseded_by is null order by observed_on desc nulls last,created_at desc limit 1;
  if payload->>'kind' in ('replacement','rollover','correction') then
   if length(coalesce(payload->>'reason',''))<5 then raise exception 'Explain the odometer change.';end if;
   km=nullif(payload->>'distance_km','')::numeric;
  elsif prev.id is not null then
   km=prev.distance_km+(payload->>'value')::numeric*case when unit='mi' then 1.609344 else 1 end-prev.value*case when prev.unit='mi' then 1.609344 else 1 end;
  end if;
  if payload->>'kind'='reading' and (payload->>'observed_on')::date>=coalesce(prev.observed_on,'0001-01-01') and (km<prev.distance_km or (payload->>'value')::numeric*case when unit='mi' then 1.609344 else 1 end<prev.value*case when prev.unit='mi' then 1.609344 else 1 end) then raise exception 'Reading decreased. Choose correction, replacement or rollover.';end if;
  days=greatest(1,(payload->>'observed_on')::date-prev.observed_on);
  if payload->>'kind'='reading' and km-prev.distance_km>days*2000 and coalesce((payload->>'confirm_jump')::boolean,false)=false then raise exception 'Large mileage change. Confirm the reading before saving.';end if;
  if exists(select 1 from e34_private.odometer_readings where vehicle_id=v and observed_on>(payload->>'observed_on')::date and superseded_by is null) then raise exception 'Add past mileage on its service record; current readings must be chronological.';end if;
  insert into e34_private.odometer_readings(id,user_id,vehicle_id,observed_on,value,unit,distance_km,kind,reason) values(tid,u,v,(payload->>'observed_on')::date,(payload->>'value')::numeric,unit,km,payload->>'kind',coalesce(payload->>'reason',''));
  if payload->>'kind'='correction' then update e34_private.odometer_readings set superseded_by=tid where id=prev.id;end if;
  update public.owned_vehicles set mileage=(payload->>'value')::numeric,mileage_unit=unit where id=v;
 elsif action='service' then
  select to_jsonb(s) into old from public.service_records s where id=tid and user_id=u and vehicle_id=v;
  if old is null and exists(select 1 from public.service_records where id=tid) then raise exception 'Service not found.';end if;
  if old is not null and (payload->>'revision')::bigint is distinct from (old->>'revision')::bigint then raise exception 'This service changed. Reload before editing.';end if;
  if (payload->>'performed_on')::date>current_date or payload->>'performed_on' is null or jsonb_typeof(payload->'details')<>'object' or coalesce(jsonb_typeof(payload->'details'->'tasks'),'array')<>'array' then raise exception 'Check the service date and tasks.';end if;
  if nullif(payload->>'distance_km','')::numeric is not null and exists(select 1 from e34_private.odometer_readings where vehicle_id=v and superseded_by is null and observed_on>(payload->>'performed_on')::date and distance_km<(payload->>'distance_km')::numeric) then raise exception 'This service mileage exceeds a later confirmed reading. Check the date and units, or correct the odometer history first.';end if;
  for entry in select value from jsonb_array_elements(coalesce(payload->'details'->'tasks','[]')) loop
   if entry->>'state' not in ('complete','partial') or not exists(select 1 from e34_private.maintenance_tasks where id=(entry->>'task_id')::uuid and vehicle_id=v and user_id=u) then raise exception 'Choose this vehicle’s tasks.';end if;
  end loop;
  foreach unit in array array['parts_cost','labor_cost','other_cost','operating_hours'] loop if coalesce((payload->'details'->>unit)::numeric,0) not between 0 and 10000000 then raise exception 'Check costs and hours.';end if;end loop;
  if coalesce(payload->'details'->>'currency','')!~'^[A-Z]{3}$' then raise exception 'Choose a three-letter currency.';end if;
  insert into public.service_records(id,user_id,vehicle_id,title,performed_on,mileage,mileage_unit,distance_km,notes,details,voided_at)
  values(tid,u,v,payload->>'title',(payload->>'performed_on')::date,nullif(payload->>'mileage','')::numeric,payload->>'mileage_unit',nullif(payload->>'distance_km','')::numeric,coalesce(payload->>'notes',''),payload->'details',case when coalesce((payload->>'void')::boolean,false) then now() end)
  on conflict(id) do update set title=excluded.title,performed_on=excluded.performed_on,mileage=excluded.mileage,mileage_unit=excluded.mileage_unit,distance_km=excluded.distance_km,notes=excluded.notes,details=excluded.details,revision=public.service_records.revision+1,updated_at=now(),voided_at=excluded.voided_at;
  for entry in select value from jsonb_array_elements(coalesce(payload->'details'->'tasks','[]')) loop
   if entry->>'state'='complete' then update e34_private.maintenance_tasks set condition_state=null,condition_revision=condition_revision+1,snoozed_until=null,dismissed_cycle=null where id=(entry->>'task_id')::uuid;end if;
  end loop;
 elsif action='expense' then
  select to_jsonb(e) into old from e34_private.maintenance_expenses e where id=tid and user_id=u and vehicle_id=v;
  if old is null and exists(select 1 from e34_private.maintenance_expenses where id=tid) then raise exception 'Expense not found.';end if;
  if old is not null and (payload->>'revision')::bigint is distinct from (old->>'revision')::bigint then raise exception 'Expense changed. Reload before editing.';end if;
  insert into e34_private.maintenance_expenses(id,user_id,vehicle_id,spent_on,category,title,amount,currency,notes,voided_at) values(tid,u,v,(payload->>'spent_on')::date,payload->>'category',payload->>'title',(payload->>'amount')::numeric,payload->>'currency',coalesce(payload->>'notes',''),case when coalesce((payload->>'void')::boolean,false) then now() end) on conflict(id) do update set spent_on=excluded.spent_on,category=excluded.category,title=excluded.title,amount=excluded.amount,currency=excluded.currency,notes=excluded.notes,revision=e34_private.maintenance_expenses.revision+1,voided_at=excluded.voided_at;
 elsif action='inspection' then
  if payload->>'id' is not null then raise exception 'Record a follow-up inspection to preserve observations.';end if;
  if (payload->>'performed_on')::date>current_date then raise exception 'Use the actual inspection date.';end if;
  insert into e34_private.vehicle_inspections(id,user_id,vehicle_id,performed_on,title,checklist_id,items) values(tid,u,v,(payload->>'performed_on')::date,payload->>'title',payload->>'checklist_id',payload->'items');
  for entry in select value from jsonb_array_elements(payload->'items') loop
   if entry->>'follow_up'='true' and entry->>'condition' in ('attention','stop') then
    insert into e34_private.maintenance_tasks(user_id,vehicle_id,title,schedule,source,condition_state,plan) values(u,v,left('Inspect: '||(entry->>'label'),160),'{"kind":"condition"}','{"kind":"owner","label":"Owner inspection observation"}','inspection',jsonb_build_object('inspection_id',tid,'notes',entry->>'notes'));
   end if;
  end loop;
 else raise exception 'Unsupported maintenance action.';end if;
 if old is not null and action<>'service' then insert into e34_private.maintenance_audit(user_id,vehicle_id,kind,target_id,previous) values(u,v,action,tid,old);end if;
 update public.owned_vehicles set maintenance_revision=maintenance_revision+1 where id=v;
 update e34_private.maintenance_deliveries set status='cancelled',updated_at=now() where user_id=u and status in ('pending','processing') and revisions?v::text;
 return jsonb_build_object('id',tid);
end $$;
revoke all on function public.maintenance_write(text,jsonb) from public,anon;grant execute on function public.maintenance_write(text,jsonb) to authenticated;

create function e34_private.maintenance_changed() returns trigger language plpgsql security definer set search_path='' as $$begin
 if tg_op='DELETE' and exists(select 1 from public.owned_vehicles where id=old.vehicle_id) and exists(select 1 from auth.users where id=old.user_id) then insert into e34_private.maintenance_audit(user_id,vehicle_id,kind,target_id,previous) values(old.user_id,old.vehicle_id,'service-deleted',old.id,to_jsonb(old));end if;
 update public.owned_vehicles set maintenance_revision=maintenance_revision+1 where id=coalesce(new.vehicle_id,old.vehicle_id);
 update e34_private.maintenance_deliveries set status='cancelled',updated_at=now() where user_id=coalesce(new.user_id,old.user_id) and status in ('pending','processing') and revisions?coalesce(new.vehicle_id,old.vehicle_id)::text;
 return coalesce(new,old);end $$;
create trigger service_maintenance_changed after insert or update or delete on public.service_records for each row execute function e34_private.maintenance_changed();
revoke all on function e34_private.maintenance_changed() from public,anon,authenticated;
notify pgrst,'reload schema';

create table e34_private.maintenance_document_cleanup(path text primary key,created_at timestamptz not null default now());
alter table e34_private.maintenance_document_cleanup enable row level security;
revoke all on e34_private.maintenance_document_cleanup from public,anon,authenticated;
create function e34_private.maintenance_document_deleted() returns trigger language plpgsql security definer set search_path='' as $$begin insert into e34_private.maintenance_document_cleanup(path) values(old.path) on conflict do nothing;return old;end $$;
create trigger maintenance_document_deleted before delete on e34_private.maintenance_documents for each row execute function e34_private.maintenance_document_deleted();
revoke all on function e34_private.maintenance_document_deleted() from public,anon,authenticated;
create table e34_private.maintenance_device_receipts(delivery_id uuid references e34_private.maintenance_deliveries on delete cascade,subscription_id uuid references e34_private.maintenance_subscriptions on delete cascade,primary key(delivery_id,subscription_id));
alter table e34_private.maintenance_device_receipts enable row level security;revoke all on e34_private.maintenance_device_receipts from public,anon,authenticated;
create function e34_private.maintenance_context(u uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
 'mail_template',(select mail_template from e34_private.maintenance_job where id),'user_id',u,'email',(select email from auth.users where id=u and email_confirmed_at is not null and not coalesce(is_anonymous,false)),
 'vehicles',coalesce((select jsonb_agg(to_jsonb(v)) from public.owned_vehicles v where user_id=u),'[]'),
 'tasks',coalesce((select jsonb_agg(to_jsonb(t)) from e34_private.maintenance_tasks t where user_id=u),'[]'),
 'services',coalesce((select jsonb_agg(to_jsonb(s)||jsonb_build_object('tasks',coalesce(s.details->'tasks','[]'::jsonb))) from public.service_records s where user_id=u),'[]'),
 'readings',coalesce((select jsonb_agg(to_jsonb(r) order by observed_on desc nulls last,created_at desc) from e34_private.odometer_readings r where user_id=u),'[]'),
 'receipts',coalesce((select jsonb_agg(jsonb_build_object('channel',channel,'items',items)) from e34_private.maintenance_deliveries where user_id=u and status='accepted' and created_at>now()-interval '90 days'),'[]'),
 'preferences',coalesce((select settings from e34_private.maintenance_preferences where user_id=u),'{"in_app":true,"email":false,"push":false,"time_zone":"UTC","frequency":"daily","quiet_start":21,"quiet_end":8}'));
 $$;
revoke all on function e34_private.maintenance_context(uuid) from public,anon,authenticated;
create function public.maintenance_runtime(op text,p jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid;v uuid;d e34_private.maintenance_deliveries;t jsonb;context jsonb;result jsonb;clock timestamptz:=coalesce((p->>'now')::timestamptz,now());begin
 if op='progress' then update e34_private.maintenance_job set evaluation_cursor=nullif(p->>'after','')::uuid where id;return '{}';
 elsif op='owners' then return coalesce((select jsonb_agg(id) from (select distinct user_id as id from e34_private.maintenance_tasks where user_id>coalesce((p->>'after')::uuid,'00000000-0000-0000-0000-000000000000') order by user_id limit 25)t),'[]');
 elsif op='context' then return e34_private.maintenance_context((p->>'user_id')::uuid);
 elsif op='job' then update e34_private.maintenance_job set last_started=case when p->>'stage'='start' then clock else last_started end,last_finished=case when p->>'stage'='finish' then clock else last_finished end,last_error=p->>'error',processed=coalesce((p->>'processed')::int,processed) where id;return '{}';
 elsif op='enabled' then return (select to_jsonb(j) from e34_private.maintenance_job j where id);
 elsif op='queue' then
  u=(p->>'user_id')::uuid;perform pg_advisory_xact_lock(hashtextextended(u::text,0));
  for t in select jsonb_build_object('key',key,'value',value) from jsonb_each(p->'revisions') loop
   if not exists(select 1 from public.owned_vehicles where id=(t->>'key')::uuid and user_id=u and maintenance_revision=(t->>'value')::bigint) then return '{"stale":true}';end if;
  end loop;
  insert into e34_private.maintenance_deliveries(user_id,channel,slot,items,revisions,next_attempt,created_at,updated_at) values(u,p->>'channel',p->>'slot',p->'items',p->'revisions',clock,clock,clock)
  on conflict(user_id,channel,slot) do update set status='pending',items=excluded.items,revisions=excluded.revisions,attempts=0,next_attempt=clock,updated_at=clock where e34_private.maintenance_deliveries.status='cancelled';return '{}';
 elsif op='claim' then
  select * into d from e34_private.maintenance_deliveries where ((status='pending' and next_attempt<=clock) or (status='processing' and lease_until<clock)) and attempts<8 and (p->>'user_id' is null or user_id=(p->>'user_id')::uuid) order by next_attempt limit 1;
  if d.id is null then return null;end if;
  if not pg_try_advisory_xact_lock(hashtextextended(d.user_id::text,0)) then return null;end if;
  select * into d from e34_private.maintenance_deliveries where id=d.id and ((status='pending' and next_attempt<=clock) or (status='processing' and lease_until<clock)) for update skip locked;
  if d.id is null then return null;end if;
  for t in select jsonb_build_object('key',key,'value',value) from jsonb_each(d.revisions) loop
   if not exists(select 1 from public.owned_vehicles where id=(t->>'key')::uuid and user_id=d.user_id and maintenance_revision=(t->>'value')::bigint) then update e34_private.maintenance_deliveries set status='cancelled',updated_at=clock where id=d.id;return '{"stale":true}';end if;
  end loop;
  update e34_private.maintenance_deliveries set status='processing',attempts=attempts+1,lease_until=clock+interval '2 minutes',updated_at=clock where id=d.id returning * into d;
  context=e34_private.maintenance_context(d.user_id);
  return to_jsonb(d)||jsonb_build_object('context',context,'sent_devices',coalesce((select jsonb_agg(subscription_id) from e34_private.maintenance_device_receipts where delivery_id=d.id),'[]'),'subscriptions',coalesce((select jsonb_agg(to_jsonb(s)) from e34_private.maintenance_subscriptions s where user_id=d.user_id and enabled),'[]'));
 elsif op='finish' then
  select user_id into u from e34_private.maintenance_deliveries where id=(p->>'id')::uuid;
  if u is null then return null;end if;perform pg_advisory_xact_lock(hashtextextended(u::text,0));
  select * into d from e34_private.maintenance_deliveries where id=(p->>'id')::uuid for update;
  if d.status<>'processing' or d.attempts<>(p->>'attempt')::int or d.lease_until<clock then return '{"stale":true}';end if;
  if p->>'status'='accepted' then
   if d.channel='in_app' then insert into public.notifications(user_id,message,target_url) values(d.user_id,left(p->>'message',500),'/garage/maintenance');end if;
   for t in select value from jsonb_array_elements(d.items) loop
    update e34_private.maintenance_tasks set notified=jsonb_set(notified,array[d.channel||':'||(t->>'stage')],to_jsonb(t->>'cycle')) where id=nullif(t->>'task_id','')::uuid and user_id=d.user_id;
   end loop;
   update e34_private.maintenance_deliveries set status='accepted',provider_id=p->>'provider_id',lease_until=null,error=null,updated_at=clock where id=d.id;
  elsif p->>'status'='cancelled' then update e34_private.maintenance_deliveries set status='cancelled',lease_until=null,updated_at=clock where id=d.id;
  else update e34_private.maintenance_deliveries set status=case when attempts>=8 or clock-created_at>interval '20 hours' or coalesce((p->>'permanent')::boolean,false) then 'failed' else 'pending' end,error=left(p->>'error',160),lease_until=null,next_attempt=clock+make_interval(secs=>least(7200,30*power(2,attempts)::integer)),updated_at=clock where id=d.id;end if;return '{}';
 elsif op='device_sent' then insert into e34_private.maintenance_device_receipts(delivery_id,subscription_id) values((p->>'delivery_id')::uuid,(p->>'subscription_id')::uuid) on conflict do nothing;return '{}';
 elsif op='defer' then update e34_private.maintenance_deliveries set status='pending',attempts=greatest(0,attempts-1),lease_until=null,next_attempt=clock+interval '1 hour' where id=(p->>'id')::uuid and attempts=(p->>'attempt')::int and status='processing';return '{}';
 elsif op='email_budget' then return jsonb_build_object('allowed',(select count(*)<50 from e34_private.maintenance_deliveries where channel='email' and created_at>=date_trunc('day',clock) and status in ('processing','accepted')));
 elsif op='expire_device' then update e34_private.maintenance_subscriptions set enabled=false where id=(p->>'id')::uuid;return '{}';
 elsif op='subscribe' then
  u=(p->>'user_id')::uuid;perform pg_advisory_xact_lock(hashtextextended(u::text,0));
  if (select count(*) from e34_private.maintenance_subscriptions where user_id=u and enabled)>=10 and not exists(select 1 from e34_private.maintenance_subscriptions where endpoint=p->'subscription'->>'endpoint' and user_id=u) then raise exception 'Ten devices are already enabled. Disable an old device first.';end if;
  insert into e34_private.maintenance_subscriptions(user_id,endpoint,subscription,label) values(u,p->'subscription'->>'endpoint',p->'subscription',left(p->>'label',80)) on conflict(endpoint) do update set user_id=excluded.user_id,subscription=excluded.subscription,label=excluded.label,enabled=true,last_used_at=clock;return '{}';
 elsif op='document_reserve' then
  u=(p->>'user_id')::uuid;v=(p->>'vehicle_id')::uuid;perform 1 from public.owned_vehicles where id=v and user_id=u for update;if not found then raise exception 'Vehicle not found.' using errcode='42501';end if;
  if nullif(p->>'service_id','') is not null and not exists(select 1 from public.service_records where id=(p->>'service_id')::uuid and vehicle_id=v and user_id=u) then raise exception 'Service record not found.';end if;
  if nullif(p->>'inspection_id','') is not null and not exists(select 1 from e34_private.vehicle_inspections where id=(p->>'inspection_id')::uuid and vehicle_id=v and user_id=u) then raise exception 'Inspection not found.';end if;
  perform pg_advisory_xact_lock(3413011);
  if (select count(*) from e34_private.maintenance_documents where user_id=u and status<>'deleted')>=200 then raise exception 'The account attachment limit is 200 files.';end if;
  if (select coalesce(sum(bytes),0) from e34_private.maintenance_documents where user_id=u and status<>'deleted')+(p->>'bytes')::int>52428800 then raise exception 'The account attachment limit is 50 MB.';end if;
  if (select coalesce(sum(bytes),0) from e34_private.maintenance_documents where status<>'deleted')+(p->>'bytes')::int>104857600 then raise exception 'Attachment storage is temporarily full.';end if;
  insert into e34_private.maintenance_documents(user_id,vehicle_id,service_id,inspection_id,name,mime,bytes,path) values(u,v,nullif(p->>'service_id','')::uuid,nullif(p->>'inspection_id','')::uuid,p->>'name',p->>'mime',(p->>'bytes')::int,u::text||'/'||gen_random_uuid()::text) returning to_jsonb(maintenance_documents.*) into result;return result;
 elsif op='document_stored' then update e34_private.maintenance_documents set status='stored' where id=(p->>'id')::uuid and user_id=(p->>'user_id')::uuid;return '{}';
 elsif op='document_get' then return (select to_jsonb(doc) from e34_private.maintenance_documents doc where id=(p->>'id')::uuid and user_id=(p->>'user_id')::uuid and status='stored');
 elsif op='document_remove' then delete from e34_private.maintenance_documents where id=(p->>'id')::uuid and user_id=(p->>'user_id')::uuid;return '{}';
 elsif op='cleanup' then
  delete from e34_private.maintenance_documents where status='pending' and created_at<clock-interval '1 hour';
  delete from e34_private.maintenance_deliveries where updated_at<clock-interval '90 days' and status in ('accepted','failed','cancelled');
  return coalesce((select jsonb_agg(path) from (select path from e34_private.maintenance_document_cleanup order by created_at limit 100)t),'[]');
 elsif op='cleanup_done' then delete from e34_private.maintenance_document_cleanup where path in(select jsonb_array_elements_text(p->'paths'));return '{}';
 else raise exception 'Unknown worker action.';end if;
end $$;
revoke all on function public.maintenance_runtime(text,jsonb) from public,anon,authenticated;grant execute on function public.maintenance_runtime(text,jsonb) to service_role;

create function public.maintenance_admin(action text,p jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$declare d e34_private.maintenance_definitions;begin
 if not e34_private.has_role('moderator') then raise exception 'A verified staff session is required.' using errcode='42501';end if;
 if action='read' then return jsonb_build_object('job',(select to_jsonb(j) from e34_private.maintenance_job j where id),'definitions',coalesce((select jsonb_agg(to_jsonb(t)) from e34_private.maintenance_definitions t),'[]'),'history',coalesce((select jsonb_agg(to_jsonb(h)-'changed_by') from (select * from e34_private.maintenance_definition_history order by created_at desc limit 100)h),'[]'),'deliveries',coalesce((select jsonb_agg(jsonb_build_object('channel',channel,'status',status,'count',n)) from (select channel,status,count(*) n from e34_private.maintenance_deliveries group by channel,status)t),'[]'));
 elsif action='email_template' then
  if coalesce(length(p->>'heading'),0) not between 3 and 100 or coalesce(length(p->>'intro'),0) not between 3 and 500 then raise exception 'Use a short heading and introduction.';end if;
  if (p->>'version')::int is distinct from (select template_version from e34_private.maintenance_job where id) then raise exception 'Template changed. Reload before editing.';end if;
  update e34_private.maintenance_job set mail_template=jsonb_build_object('heading',p->>'heading','intro',p->>'intro'),template_version=template_version+1 where id;
  insert into e34_private.maintenance_definition_history(definition_id,version,content,changed_by) values('notification-template',(select template_version from e34_private.maintenance_job where id),(select mail_template from e34_private.maintenance_job where id),auth.uid());return '{}';
 elsif action='definition' then
  if p->>'id' !~'^[a-z0-9-]{2,80}$' or coalesce(length(p->'content'->>'title'),0) not between 2 and 160 or pg_column_size(p)>16000 or not e34_private.maintenance_schedule(p->'content'->'schedule') or coalesce(p->'content'->'source'->>'kind','') not in ('owner','factory','independent','condition') or coalesce(length(p->'content'->'source'->>'label'),0)<5 then raise exception 'A definition needs a title, schedule, applicability and source.';end if;
  select * into d from e34_private.maintenance_definitions where id=p->>'id' for update;
  if coalesce(d.version,0)<>coalesce((p->>'version')::int,0) then raise exception 'Definition changed. Reload first.';end if;
  insert into e34_private.maintenance_definition_history(definition_id,version,content,changed_by) values(p->>'id',coalesce(d.version,0)+1,p->'content',auth.uid());
  insert into e34_private.maintenance_definitions(id,version,content) values(p->>'id',1,p->'content') on conflict(id) do update set version=e34_private.maintenance_definitions.version+1,content=excluded.content,updated_at=now();return '{}';
 else raise exception 'Unknown administration action.';end if;end $$;
revoke all on function public.maintenance_admin(text,jsonb) from public,anon;grant execute on function public.maintenance_admin(text,jsonb) to authenticated;
notify pgrst,'reload schema';

alter table public.service_records add constraint service_details_size check(jsonb_typeof(details)='object' and pg_column_size(details)<=40000);
revoke insert,update on public.service_records from authenticated;
grant insert(user_id,vehicle_id,title,performed_on,mileage,notes,due_on,due_mileage),update(title,performed_on,mileage,notes,due_on,due_mileage) on public.service_records to authenticated;
create function e34_private.service_maintenance_validate() returns trigger language plpgsql security definer set search_path='' as $$
declare k text;t jsonb;begin
 if new.performed_on>current_date then raise exception 'Use the actual service date; planned work belongs in a task.';end if;
 if new.performed_on<'1900-01-01'::date or coalesce(new.mileage,0)>20000000 or coalesce(new.distance_km,0)>32000000 then raise exception 'Check the service date and mileage.';end if;
 if new.mileage_unit is null then select mileage_unit into new.mileage_unit from public.owned_vehicles where id=new.vehicle_id;end if;
 if new.distance_km is null and new.mileage is not null and not exists(select 1 from e34_private.odometer_readings where vehicle_id=new.vehicle_id and kind in ('replacement','rollover','correction')) then new.distance_km=new.mileage*case when new.mileage_unit='mi' then 1.609344 else 1 end;end if;
 foreach k in array array['guide','journal','project'] loop if coalesce(new.details->>k,'')<>'' and (new.details->>k !~'^/[^/]' or length(new.details->>k)>1000) then raise exception 'Use a link to a record on this site.';end if;end loop;
 if jsonb_typeof(new.details->'tasks') is not null then
  if jsonb_typeof(new.details->'tasks')<>'array' or jsonb_array_length(new.details->'tasks')>200 then raise exception 'Check the service tasks.';end if;
  if (select count(*)<>count(distinct value->>'task_id') from jsonb_array_elements(new.details->'tasks')) then raise exception 'A task may appear only once per service.';end if;
 end if;
 if tg_op='UPDATE' then insert into e34_private.maintenance_audit(user_id,vehicle_id,kind,target_id,previous) values(old.user_id,old.vehicle_id,'service',old.id,to_jsonb(old));new.revision=old.revision+1;new.updated_at=now();end if;return new;end $$;
create trigger service_maintenance_validate before insert or update on public.service_records for each row execute function e34_private.service_maintenance_validate();
revoke all on function e34_private.service_maintenance_validate() from public,anon,authenticated;
create function e34_private.task_maintenance_validate() returns trigger language plpgsql security definer set search_path='' as $$begin
 if tg_op='INSERT' and (select count(*) from e34_private.maintenance_tasks where vehicle_id=new.vehicle_id)>=200 then raise exception 'This car already has 200 tasks.';end if;
 if not e34_private.maintenance_schedule(new.schedule) or coalesce(new.source->>'kind','') not in ('owner','factory','independent','condition') then raise exception 'Check the schedule and source.';end if;
 if coalesce(new.source->>'href','')<>'' and new.source->>'href'!~'^/[^/]' then raise exception 'Use an internal source reference.';end if;
 if new.schedule->>'kind'='one_time' then new.schedule=jsonb_set(new.schedule,'{recurring}','false');end if;
 if jsonb_typeof(new.plan)<>'object' or jsonb_typeof(new.preferences)<>'object' or coalesce(jsonb_array_length(new.plan->'parts'),0)>100 or coalesce(jsonb_array_length(new.plan->'tools'),0)>100 then raise exception 'Check the maintenance plan.';end if;
 return new;end $$;
create trigger task_maintenance_validate before insert or update on e34_private.maintenance_tasks for each row execute function e34_private.task_maintenance_validate();
revoke all on function e34_private.task_maintenance_validate() from public,anon,authenticated;
alter table e34_private.odometer_readings add column service_id uuid references public.service_records on delete cascade;
create index odometer_service on e34_private.odometer_readings(service_id) where service_id is not null;
create function e34_private.maintenance_mileage_from_service() returns trigger language plpgsql security definer set search_path='' as $$
declare latest e34_private.odometer_readings;reading_id uuid;needs_reading boolean;begin
 needs_reading=tg_op='INSERT';
 if tg_op='UPDATE' then needs_reading=(new.mileage,new.mileage_unit,new.distance_km,new.performed_on,new.voided_at) is distinct from (old.mileage,old.mileage_unit,old.distance_km,old.performed_on,old.voided_at);end if;
 if not needs_reading then return new;end if;
 if new.voided_at is not null or new.mileage is null then
  update e34_private.odometer_readings set superseded_by=id where service_id=new.id and superseded_by is null;
 else
  reading_id=gen_random_uuid();
  insert into e34_private.odometer_readings(id,user_id,vehicle_id,observed_on,value,unit,distance_km,kind,reason,service_id) values(reading_id,new.user_id,new.vehicle_id,new.performed_on,new.mileage,new.mileage_unit,new.distance_km,'reading','Recorded during service: '||left(new.title,160),new.id);
  update e34_private.odometer_readings set superseded_by=reading_id where service_id=new.id and id<>reading_id and superseded_by is null;
 end if;
 select * into latest from e34_private.odometer_readings where vehicle_id=new.vehicle_id and superseded_by is null order by observed_on desc nulls last,created_at desc limit 1;
 if latest.id is not null then update public.owned_vehicles set mileage=case when mileage_unit=latest.unit then latest.value when mileage_unit='mi' then latest.value/1.609344 else latest.value*1.609344 end where id=new.vehicle_id;end if;
 return new;end $$;
create trigger maintenance_mileage_from_service after insert or update on public.service_records for each row execute function e34_private.maintenance_mileage_from_service();
revoke all on function e34_private.maintenance_mileage_from_service() from public,anon,authenticated;
notify pgrst,'reload schema';

alter table e34_private.maintenance_job add column evaluation_cursor uuid;
create function e34_private.invoke_maintenance_worker() returns bigint language plpgsql security definer set search_path='' as $$
declare endpoint text;secret text;request_id bigint;begin
 if not (select enabled from e34_private.maintenance_job where id) then return null;end if;
 select decrypted_secret into endpoint from vault.decrypted_secrets where name='e34_maintenance_url';
 select decrypted_secret into secret from vault.decrypted_secrets where name='e34_maintenance_worker';
 if endpoint is null or endpoint!~'^https://[a-z0-9]+\.supabase\.co/functions/v1/maintenance/dispatch$' or length(secret)<32 then raise exception 'Maintenance worker configuration is incomplete.';end if;
 select net.http_post(url:=endpoint,headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||secret),body:='{}'::jsonb,timeout_milliseconds:=55000) into request_id;return request_id;
end $$;
revoke all on function e34_private.invoke_maintenance_worker() from public,anon,authenticated;
create function public.maintenance_activate(active boolean) returns void language plpgsql security definer set search_path='' as $$begin
 if current_setting('role',true)<>'service_role' then raise exception 'Service authorization required.' using errcode='42501';end if;
 if active then
  if not exists(select 1 from vault.decrypted_secrets where name='e34_maintenance_worker' and length(decrypted_secret)>=32) or not exists(select 1 from vault.decrypted_secrets where name='e34_maintenance_url' and decrypted_secret~'^https://[a-z0-9]+\.supabase\.co/functions/v1/maintenance/dispatch$') then raise exception 'Configure the worker URL and key first.';end if;
  perform cron.schedule('e34-maintenance-reminders','*/15 * * * *','select e34_private.invoke_maintenance_worker();');
 else if exists(select 1 from cron.job where jobname='e34-maintenance-reminders') then perform cron.unschedule('e34-maintenance-reminders');end if;end if;
 update e34_private.maintenance_job set enabled=active where id;
end $$;
revoke all on function public.maintenance_activate(boolean) from public,anon,authenticated;grant execute on function public.maintenance_activate(boolean) to service_role;

create function e34_private.maintenance_current_odometer() returns trigger language plpgsql security definer set search_path='' as $$
declare latest e34_private.odometer_readings;begin
 select * into latest from e34_private.odometer_readings where vehicle_id=old.vehicle_id and superseded_by is null order by observed_on desc nulls last,created_at desc limit 1;
 update public.owned_vehicles set mileage=case when latest.id is null then null when mileage_unit=latest.unit then latest.value when mileage_unit='mi' then latest.value/1.609344 else latest.value*1.609344 end where id=old.vehicle_id;
 return old;end $$;
create trigger maintenance_current_odometer after delete or update of superseded_by on e34_private.odometer_readings for each row execute function e34_private.maintenance_current_odometer();
revoke all on function e34_private.maintenance_current_odometer() from public,anon,authenticated;

create function public.account_maintenance_file_paths(target_user_id uuid,after_path text default '') returns table(path text) language sql stable security definer set search_path='' as $$
 select distinct paths.path from (
 select d.path from e34_private.maintenance_documents d where d.user_id=target_user_id and d.path>after_path
 union select name from storage.objects where bucket_id='maintenance-documents' and name like target_user_id::text||'/%' and name>after_path) paths order by path limit 100;
$$;
revoke all on function public.account_maintenance_file_paths(uuid,text) from public,anon,authenticated;grant execute on function public.account_maintenance_file_paths(uuid,text) to service_role;
notify pgrst,'reload schema';

alter table e34_private.maintenance_job add column record_bytes bigint not null default 0;
create function e34_private.maintenance_capacity() returns trigger language plpgsql security definer set search_path='' as $$
declare delta bigint;total bigint;begin
 delta=case when tg_op='DELETE' then 0 else pg_column_size(new)+512 end-case when tg_op='INSERT' then 0 else pg_column_size(old)+512 end;
 update e34_private.maintenance_job set record_bytes=greatest(0,record_bytes+delta) where id returning record_bytes into total;
 if delta>0 and total>50331648 then raise exception 'Maintenance storage is temporarily full. Existing records can still be viewed and exported.';end if;
 return coalesce(new,old);end $$;
revoke all on function e34_private.maintenance_capacity() from public,anon,authenticated;
do $$declare t text;total bigint:=0;size bigint;begin
 foreach t in array array['maintenance_tasks','odometer_readings','maintenance_expenses','vehicle_inspections','maintenance_preferences','maintenance_audit','maintenance_documents','maintenance_subscriptions','maintenance_deliveries','maintenance_definitions','maintenance_definition_history'] loop
  execute format('select coalesce(sum(pg_column_size(t)+512),0) from e34_private.%I t',t) into size;total=total+size;
  execute format('create trigger maintenance_capacity after insert or update or delete on e34_private.%I for each row execute function e34_private.maintenance_capacity()',t);
 end loop;
 select total+coalesce(sum(pg_column_size(s)+512),0) into total from public.service_records s;
 update e34_private.maintenance_job set record_bytes=total where id;
end $$;
create trigger service_maintenance_capacity after insert or update or delete on public.service_records for each row execute function e34_private.maintenance_capacity();

commit;
