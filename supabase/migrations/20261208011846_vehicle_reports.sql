begin;

create table e34_private.vehicle_reports (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
 vehicle_id uuid not null, title text not null check(length(title) between 1 and 160), input jsonb not null,
 revision integer not null default 1, archived boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(vehicle_id,user_id) references public.owned_vehicles(id,user_id) on delete cascade,
 check(jsonb_typeof(input)='object' and octet_length(input::text)<=120000), unique(id,user_id)
);
create index vehicle_reports_owner on e34_private.vehicle_reports(user_id,updated_at desc,id);
create table e34_private.vehicle_report_media (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
 sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'), path text not null unique,
 bytes integer not null check(bytes between 1 and 2097152), created_at timestamptz not null default now(),
 unique(user_id,sha256), check(path=user_id::text||'/'||sha256||'.jpg')
);
create table e34_private.vehicle_report_revisions (
 id uuid primary key default gen_random_uuid(), report_id uuid not null, user_id uuid not null,
 number integer not null, document jsonb not null check(octet_length(document::text)<=240000),
 content_hash text not null, media uuid[] not null default '{}', created_at timestamptz not null default now(),
 foreign key(report_id,user_id) references e34_private.vehicle_reports(id,user_id) on delete cascade,
 unique(report_id,number), unique(report_id,content_hash), unique(id,user_id)
);
create index vehicle_report_revisions_owner on e34_private.vehicle_report_revisions(user_id,report_id);
create table e34_private.vehicle_report_shares (
 id uuid primary key default gen_random_uuid(), user_id uuid not null, revision_id uuid not null,
 token_hash text not null unique check(token_hash ~ '^[a-f0-9]{64}$'),
 expires_at timestamptz not null, revoked_at timestamptz, created_at timestamptz not null default now(), views integer not null default 0,
 access_minute timestamptz not null default now(), access_count integer not null default 0, pdf_count integer not null default 0,
 foreign key(revision_id,user_id) references e34_private.vehicle_report_revisions(id,user_id) on delete cascade
);
create index vehicle_report_shares_owner on e34_private.vehicle_report_shares(user_id,revision_id);
create table e34_private.vehicle_report_deliveries (
 id uuid primary key, user_id uuid not null, revision_id uuid not null,
 recipient text not null check(length(recipient)<=254 and recipient !~ '[\r\n]'), recipient_name text not null check(length(recipient_name)<=160),
 message text not null default '' check(length(message)<=4000), subject text not null check(length(subject)<=240),
 status text not null default 'prepared' check(status in ('prepared','processing','submitted','delivered','bounced','failed','unknown')),
 provider_id text unique, error text, claimed_at timestamptz, event_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(revision_id,user_id) references e34_private.vehicle_report_revisions(id,user_id) on delete cascade
);
create index vehicle_report_deliveries_owner on e34_private.vehicle_report_deliveries(user_id,created_at desc);
create table e34_private.vehicle_report_events (
 id text primary key check(length(id)<=240), provider_id text not null check(length(provider_id)<=240),
 status text not null check(status in ('delivered','bounced','failed')), event_at timestamptz not null,
 created_at timestamptz not null default now()
);
create index vehicle_report_events_provider on e34_private.vehicle_report_events(provider_id,event_at desc);
create table e34_private.vehicle_report_cleanup (path text primary key, created_at timestamptz not null default now());
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('vehicle-report-evidence','vehicle-report-evidence',false,2097152,array['image/jpeg']) on conflict(id) do nothing;

do $$ declare t text; begin
 foreach t in array array['vehicle_reports','vehicle_report_media','vehicle_report_revisions','vehicle_report_shares','vehicle_report_deliveries'] loop
  execute format('alter table e34_private.%I enable row level security',t);
  execute format('revoke all on e34_private.%I from public,anon,authenticated',t);
  execute format('create policy owner_only on e34_private.%I for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()))',t);
 end loop;
 alter table e34_private.vehicle_report_events enable row level security;
 alter table e34_private.vehicle_report_cleanup enable row level security;
end $$;
revoke all on e34_private.vehicle_report_events,e34_private.vehicle_report_cleanup from public,anon,authenticated;

create function e34_private.report_ids(p jsonb,k text) returns uuid[] language plpgsql immutable set search_path='' as $$
declare result uuid[];begin
 if k='installed' and p->'selections'->k is null then return '{}'::uuid[];end if;
 if jsonb_typeof(p->'selections'->k) is distinct from 'array' or jsonb_array_length(p->'selections'->k)>200 then raise exception 'Choose up to 200 records per section.';end if;
 select coalesce(array_agg(value::uuid),'{}') into result from jsonb_array_elements_text(p->'selections'->k);
 if cardinality(result)<>(select count(distinct x) from unnest(result)x) then raise exception 'A record was selected twice.';end if;
 return result;
end $$;

create function e34_private.report_validate(p jsonb) returns jsonb language plpgsql immutable set search_path='' as $$
declare k text; item jsonb;begin
 if jsonb_typeof(p) is distinct from 'object' then raise exception 'Check the report fields.';end if;
 if exists(select 1 from jsonb_object_keys(p) as fields(key) where fields.key not in ('purpose','timezone','title','vehicle_id','concern','contact','vin','notes','costs','paper','selections','photo_roles','observations','references','recipient')) then raise exception 'Unknown report field.';end if;
 if octet_length(p::text)>120000 or coalesce(p->>'purpose','') not in ('summary','history','condition','service-request','diagnostic','restoration','custom')
 or jsonb_typeof(p->'title') is distinct from 'string' or length(btrim(coalesce(p->>'title','')))=0 or length(p->>'title')>160 or coalesce(p->>'paper','') not in ('A4','Letter')
 or jsonb_typeof(p->'concern') is distinct from 'object' or jsonb_typeof(p->'contact') is distinct from 'object' or jsonb_typeof(p->'vin') is distinct from 'object'
 or jsonb_typeof(p->'selections') is distinct from 'object' or jsonb_typeof(p->'observations') is distinct from 'array' or jsonb_typeof(p->'references') is distinct from 'array'
 or jsonb_array_length(p->'observations')>50 or jsonb_array_length(p->'references')>30 or jsonb_typeof(p->'notes') is distinct from 'string' or length(coalesce(p->>'notes',''))>16000
 then raise exception 'Check the report fields and length.';end if;
 if exists(select 1 from jsonb_object_keys(p->'concern') as fields(key) where fields.key not in ('primary','onset','frequency','conditions','requested'))
 or exists(select 1 from jsonb_object_keys(p->'contact') as fields(key) where fields.key not in ('include','name','email','phone','preferred'))
 or exists(select 1 from jsonb_object_keys(p->'vin') as fields(key) where fields.key not in ('include','value'))
 or exists(select 1 from jsonb_object_keys(p->'selections') as fields(key) where fields.key not in ('services','inspections','scans','journal','modifications','installed','tasks','photos')) then raise exception 'Unknown report field.';end if;
 if p ? 'timezone' and not exists(select 1 from pg_timezone_names where name=p->>'timezone') then raise exception 'Choose a valid report timezone.';end if;
 if (p->>'vehicle_id')::uuid is null then raise exception 'Choose your saved car.';end if;
 foreach k in array array['primary','onset','frequency','conditions','requested'] loop
  if jsonb_typeof(p->'concern'->k) is distinct from 'string' or length(p->'concern'->>k)>4000 then raise exception 'Check the concern fields.';end if;
 end loop;
 foreach k in array array['name','email','phone','preferred'] loop
  if jsonb_typeof(p->'contact'->k) is distinct from 'string' then raise exception 'Check the contact fields.';end if;
 end loop;
 if jsonb_typeof(p->'vin'->'value') is distinct from 'string' or length(p->'vin'->>'value')>17 then raise exception 'Check the VIN field.';end if;
 if jsonb_typeof(p->'contact'->'include') is distinct from 'boolean' or jsonb_typeof(p->'vin'->'include') is distinct from 'boolean' or jsonb_typeof(p->'costs') is distinct from 'boolean'
 or length(coalesce(p->'contact'->>'name',''))>160 or length(coalesce(p->'contact'->>'email',''))>254 or length(coalesce(p->'contact'->>'phone',''))>80 or length(coalesce(p->'contact'->>'preferred',''))>160
 or (coalesce((p->'vin'->>'include')::boolean,false) and coalesce(p->'vin'->>'value','')!~'^([A-HJ-NPR-Z0-9]{7}|[A-HJ-NPR-Z0-9]{17})$') then raise exception 'Check contact and VIN fields.';end if;
 if jsonb_typeof(p->'recipient') is distinct from 'object' or length(coalesce(p->'recipient'->>'name',''))>160 or length(coalesce(p->'recipient'->>'email',''))>254 or length(coalesce(p->'recipient'->>'website',''))>1600 or (coalesce(p->'recipient'->>'website','')<>'' and p->'recipient'->>'website'!~'^https?://') then raise exception 'Check the recipient information.';end if;
 foreach k in array array['name','email','website'] loop if jsonb_typeof(p->'recipient'->k) is distinct from 'string' then raise exception 'Check recipient fields.';end if;end loop;
 foreach k in array array['phone','business_id','profile_url'] loop if p->'recipient' ? k and jsonb_typeof(p->'recipient'->k) is distinct from 'string' then raise exception 'Check recipient fields.';end if;end loop;
 if exists(select 1 from jsonb_object_keys(p->'recipient') as fields(key) where fields.key not in ('name','email','website','phone','business_id','profile_url')) or length(coalesce(p->'recipient'->>'business_id',''))>100 then raise exception 'Unknown recipient field.';end if;
 if length(coalesce(p->'recipient'->>'phone',''))>80 or (p->'recipient' ? 'profile_url' and p->'recipient'->>'profile_url'!~'^/community/specialists/[a-z0-9-]+$') then raise exception 'Check the business contact information.';end if;
 if (p->'contact'->>'include')::boolean and coalesce(p->'contact'->>'email','')<>'' and (p->'contact'->>'email'!~'^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or p->'contact'->>'email' ~ '[\r\n]') then raise exception 'Check the owner contact email.';end if;
 foreach k in array array['services','inspections','scans','journal','modifications','installed','tasks'] loop perform e34_private.report_ids(p,k);end loop;
 if jsonb_typeof(p->'selections'->'photos') is distinct from 'array' or jsonb_array_length(p->'selections'->'photos')>12 then raise exception 'Choose up to 12 photographs.';end if;
 if p ? 'photo_roles' then
  if jsonb_typeof(p->'photo_roles') is distinct from 'object' then raise exception 'Check the photograph labels.';end if;
  if (select count(*) from jsonb_each(p->'photo_roles'))>12 or exists(select 1 from jsonb_each_text(p->'photo_roles') r where (r.value is null or r.value not in ('vehicle','issue','supporting')) or not (p->'selections'->'photos' ? r.key))
   or (select count(*) from jsonb_each_text(p->'photo_roles') r where r.value='vehicle')>1 then raise exception 'Label only the selected photographs and choose one main vehicle photograph.';end if;
 end if;
 for item in select value from jsonb_array_elements(p->'observations') loop
  if jsonb_typeof(item) is distinct from 'object' or jsonb_typeof(item->'label') is distinct from 'string' or jsonb_typeof(item->'value') is distinct from 'string' or coalesce(item->>'kind','') not in ('owner-note','fault-code','measurement','check') or length(coalesce(item->>'label','')) not between 1 and 160 or length(coalesce(item->>'value',''))>4000 or exists(select 1 from jsonb_object_keys(item) as fields(key) where fields.key not in ('kind','label','value','date')) then raise exception 'Check the observation fields.';end if;
 end loop;
 for item in select value from jsonb_array_elements(p->'references') loop
  if jsonb_typeof(item) is distinct from 'object' or length(coalesce(item->>'title','')) not between 1 and 240 or length(coalesce(item->>'href',''))>1600
  or jsonb_typeof(item->'href') is distinct from 'string' or (item->>'href') ~ '[[:cntrl:]]' or position(chr(92) in item->>'href')>0 or coalesce(item->>'href','')!~'^(https://|/[^/])' or coalesce(item->>'verification','') not in ('reference','owner-confirmed','suggestion') or length(coalesce(item->>'number',''))>60 or exists(select 1 from jsonb_object_keys(item) as fields(key) where fields.key not in ('title','href','number','verification')) then raise exception 'Check the reference links.';end if;
 end loop;
 return p;
end $$;

create function e34_private.report_context(u uuid,p jsonb) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v public.owned_vehicles; k text; ids uuid[]; found_count integer; records jsonb; photos jsonb; contact jsonb;begin
 select * into v from public.owned_vehicles where id=(p->>'vehicle_id')::uuid and user_id=u;
 if not found then raise exception 'This car is unavailable.' using errcode='42501';end if;
 foreach k in array array['services','inspections','scans','journal','modifications','installed','tasks'] loop
  ids:=e34_private.report_ids(p,k);
  execute format('select count(*) from %s where user_id=$1 and vehicle_id=$2 and id=any($3)',case k when 'services' then 'public.service_records' when 'inspections' then 'e34_private.vehicle_inspections' when 'scans' then 'public.component_observations' when 'journal' then 'public.owner_journal_entries' when 'modifications' then 'public.vehicle_modifications' when 'installed' then 'public.installed_parts' else 'e34_private.maintenance_tasks' end) into found_count using u,v.id,ids;
  if found_count<>cardinality(ids) then raise exception 'A selected record is unavailable for this car.' using errcode='42501';end if;
 end loop;
 select coalesce(jsonb_agg(jsonb_strip_nulls(item) order by item->>'date' desc,item->>'title'),'[]') into records from (
  select jsonb_build_object('kind','Service','title',s.title,'date',s.performed_on,'mileage',case when s.mileage is not null then s.mileage||' '||s.mileage_unit end,'body',concat_ws(E'\n',nullif(s.notes,''),nullif(s.details->>'parts','')),'costs',case when (p->>'costs')::boolean then concat_ws(' · ',case when s.details->>'parts_cost' is not null then 'Parts: '||(s.details->>'parts_cost')||' '||coalesce(s.details->>'currency','') end,case when s.details->>'labor_cost' is not null then 'Labor: '||(s.details->>'labor_cost')||' '||coalesce(s.details->>'currency','') end,case when s.details->>'other_cost' is not null then 'Other: '||(s.details->>'other_cost')||' '||coalesce(s.details->>'currency','') end) end,'source',case when coalesce((s.details->>'diy')::boolean,false) then 'Owner-recorded DIY work' else 'Owner-recorded service history' end) item from public.service_records s where s.user_id=u and s.vehicle_id=v.id and s.id=any(e34_private.report_ids(p,'services')) and s.voided_at is null
  union all select jsonb_build_object('kind','Owner inspection','title',i.title,'date',i.performed_on,'body',(select string_agg(concat_ws(': ',x->>'label',x->>'condition',nullif(x->>'notes','')),E'\n') from jsonb_array_elements(i.items)x),'source','Owner-recorded checks; not an inspection certification') from e34_private.vehicle_inspections i where i.user_id=u and i.vehicle_id=v.id and i.id=any(e34_private.report_ids(p,'inspections'))
  union all select jsonb_build_object('kind','Part identification','title',coalesce(a.name,c.title,'Unidentified component'),'date',s.created_at::date,'body',concat_ws(E'\n',case when a.number_normalized is not null then 'BMW number: '||a.number_normalized end,s.notes),'source',case when s.status='owner_confirmed' then 'Identified by owner; not independently verified' else 'Possible match; not a confirmed identity' end) from public.component_observations s left join public.parts a on a.id=s.part_id left join public.scanner_components c on c.id=s.node_id where s.user_id=u and s.vehicle_id=v.id and s.id=any(e34_private.report_ids(p,'scans'))
  union all select jsonb_build_object('kind','Restoration · '||j.stage,'title',j.title,'date',j.entry_date,'body',j.body,'source','Owner journal; progress as recorded') from public.owner_journal_entries j where j.user_id=u and j.vehicle_id=v.id and j.id=any(e34_private.report_ids(p,'journal'))
  union all select jsonb_build_object('kind','Modification','title',m.title,'date',m.created_at::date,'body',m.notes,'source','Owner-recorded modification') from public.vehicle_modifications m where m.user_id=u and m.vehicle_id=v.id and m.id=any(e34_private.report_ids(p,'modifications'))
  union all select jsonb_build_object('kind','Installed part','title',i.description,'date',i.created_at::date,'body',concat_ws(E'\n',case when coalesce(nullif(a.number_normalized,''),nullif(i.number_raw,'')) is not null then 'Recorded number: '||coalesce(nullif(a.number_normalized,''),i.number_raw) end,i.notes),'source','Owner-recorded installation; verify part identity and applicability') from public.installed_parts i left join public.parts a on a.id=i.part_id where i.user_id=u and i.vehicle_id=v.id and i.id=any(e34_private.report_ids(p,'installed'))
  union all select jsonb_build_object('kind','Planned maintenance','title',t.title,'body',coalesce(t.plan->>'notes',''),'source','Planned work; not a completed service') from e34_private.maintenance_tasks t where t.user_id=u and t.vehicle_id=v.id and t.id=any(e34_private.report_ids(p,'tasks'))
 )r;
 select coalesce(jsonb_agg(to_jsonb(q)||jsonb_build_object('role',coalesce(p->'photo_roles'->>q.key,'supporting')) order by q.key),'[]') into photos from (
  select 'garage:'||f.id as key,'e34-car-photos' as bucket,f.object_path as path,f.caption,f.sha256,f.bytes from public.owner_car_photos f where f.user_id=u and f.vehicle_id=v.id and f.state='ready' and p->'selections'->'photos' ? ('garage:'||f.id)
  union all select 'scanner:'||f.id,'e34-car-photos',f.object_path,concat_ws(' · ','Part photograph',f.view_label),f.sha256,f.bytes from public.observation_photos f join public.component_observations o on o.id=f.observation_id and o.user_id=f.user_id where f.user_id=u and o.vehicle_id=v.id and f.state='ready' and p->'selections'->'photos' ? ('scanner:'||f.id)
 )q;
 if jsonb_array_length(photos)<>jsonb_array_length(p->'selections'->'photos') then raise exception 'A selected photograph is unavailable for this car.' using errcode='42501';end if;
 if (select coalesce(sum((x->>'bytes')::integer),0) from jsonb_array_elements(photos)x)>6291456 then raise exception 'The selected photographs exceed 6 MB. Choose fewer images.';end if;
 if (p->'contact'->>'include')::boolean then contact:=(p->'contact')-'include';end if;
 return jsonb_build_object('photos',photos,'document',jsonb_strip_nulls(jsonb_build_object(
  'version',1,'purpose',p->>'purpose','title',p->>'title','paper',p->>'paper','prepared_for',nullif(btrim(p->'recipient'->>'name'),''),
  'vehicle',jsonb_strip_nulls(jsonb_build_object('label',concat_ws(' · ',v.nickname,'BMW '||coalesce(v.configuration->>'year','')||' '||coalesce(v.configuration->>'model',v.model_id)),'configuration',concat_ws(' · ',(select upper(model.series) from public.vehicle_models model where model.id=v.model_id),v.configuration->>'engine',v.configuration->>'transmission',v.configuration->>'body',v.configuration->>'market'),'mileage',case when v.mileage is null then 'Not recorded' else v.mileage||' '||v.mileage_unit end,'vin',case when (p->'vin'->>'include')::boolean then p->'vin'->>'value' end)),
  'contact',contact,'concern',p->'concern','notes',p->>'notes','observations',p->'observations','references',p->'references','records',records,'photos','[]'::jsonb
 )));
end $$;

create function e34_private.report_source_page(u uuid,v uuid,k text,skip integer default 0,include_ids text[] default '{}') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare rows jsonb; extra jsonb; has_more boolean; query text;begin
 if cardinality(include_ids)>212 then raise exception 'Too many selected records.';end if;
 if skip<0 or skip>100000 then raise exception 'Invalid record page.';end if;
 if not exists(select 1 from public.owned_vehicles where id=v and user_id=u) then raise exception 'This car is unavailable.' using errcode='42501';end if;
 query:=case k
 when 'services' then 'select id::text,title,performed_on::text as date,null::text as status,null::integer as bytes from public.service_records where user_id=$1 and vehicle_id=$2 and voided_at is null'
 when 'inspections' then 'select id::text,title,performed_on::text as date,null::text as status,null::integer as bytes from e34_private.vehicle_inspections where user_id=$1 and vehicle_id=$2'
 when 'journal' then 'select id::text,title,entry_date::text as date,stage as status,null::integer as bytes from public.owner_journal_entries where user_id=$1 and vehicle_id=$2'
 when 'modifications' then 'select id::text,title,created_at::date::text as date,null::text as status,null::integer as bytes from public.vehicle_modifications where user_id=$1 and vehicle_id=$2'
 when 'installed' then 'select id::text,description as title,created_at::date::text as date,null::text as status,null::integer as bytes from public.installed_parts where user_id=$1 and vehicle_id=$2'
 when 'tasks' then 'select id::text,title,created_at::date::text as date,null::text as status,null::integer as bytes from e34_private.maintenance_tasks where user_id=$1 and vehicle_id=$2'
 when 'scans' then 'select s.id::text,coalesce(a.name,c.title,''Unidentified component'') as title,s.created_at::date::text as date,s.status,null::integer as bytes from public.component_observations s left join public.parts a on a.id=s.part_id left join public.scanner_components c on c.id=s.node_id where s.user_id=$1 and s.vehicle_id=$2'
 when 'photos' then 'select ''garage:''||id as id,coalesce(nullif(caption,''''),''Garage photograph'') as title,created_at::date::text as date,null::text as status,bytes from public.owner_car_photos where user_id=$1 and vehicle_id=$2 and state=''ready'' union all select ''scanner:''||f.id,concat_ws('' · '',''Part photograph'',f.view_label),f.created_at::date::text,null::text,f.bytes from public.observation_photos f join public.component_observations o on o.id=f.observation_id where f.user_id=$1 and o.vehicle_id=$2 and f.state=''ready'''
 else null end;
 if query is null then raise exception 'Unknown record section.';end if;
 execute 'select coalesce(jsonb_agg(to_jsonb(x)),''[]'') from ('||query||' order by date desc nulls last,id limit 51 offset $3)x' into rows using u,v,skip;
 has_more:=jsonb_array_length(rows)>50;
 rows:=(select coalesce(jsonb_agg(value),'[]') from jsonb_array_elements(rows) with ordinality q(value,n) where n<=50);
 if cardinality(include_ids)>0 then
  execute 'select coalesce(jsonb_agg(to_jsonb(x)),''[]'') from ('||query||')x where x.id=any($3)' into extra using u,v,include_ids;
  rows:=(select coalesce(jsonb_agg(value order by n),'[]') from (select distinct on(value->>'id') value,n from jsonb_array_elements(rows||extra) with ordinality q(value,n) order by value->>'id',n)x);
 end if;
 return jsonb_build_object('items',rows,'more',has_more,'offset',skip+50);
end $$;

create function public.vehicle_reports(op text,p jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=e34_private.maintenance_owner();r e34_private.vehicle_reports;i jsonb;v uuid;v_revision_id uuid;v_recipient text;begin
 perform pg_advisory_xact_lock(hashtextextended(u::text||':reports',0));
 if op='session' then return jsonb_build_object('owner',u);end if;
 if op='export' then return jsonb_build_object(
 'reports',coalesce((select jsonb_agg(to_jsonb(r)) from e34_private.vehicle_reports r where user_id=u),'[]'),
 'versions',coalesce((select jsonb_agg(to_jsonb(x)-'content_hash'-'media') from e34_private.vehicle_report_revisions x where user_id=u),'[]'),
 'links',coalesce((select jsonb_agg(to_jsonb(s)-'token_hash'-'access_minute'-'access_count'-'pdf_count') from e34_private.vehicle_report_shares s where user_id=u),'[]'),
 'deliveries',coalesce((select jsonb_agg(to_jsonb(d)-'provider_id') from e34_private.vehicle_report_deliveries d where user_id=u),'[]')
 );end if;
 if op='list' then return coalesce((select jsonb_agg(to_jsonb(x)) from (select id,title,vehicle_id,revision,archived,created_at,updated_at from e34_private.vehicle_reports where user_id=u order by updated_at desc,id limit 100)x),'[]');end if;
 if op='photo' then
  if p->>'kind'='garage' then select jsonb_build_object('bucket','e34-car-photos','path',object_path) into i from public.owner_car_photos where user_id=u and vehicle_id=(p->>'vehicle_id')::uuid and id=(p->>'photo_id')::uuid and state='ready';
  elsif p->>'kind'='scanner' then select jsonb_build_object('bucket','e34-car-photos','path',f.object_path) into i from public.observation_photos f join public.component_observations o on o.id=f.observation_id where f.user_id=u and o.vehicle_id=(p->>'vehicle_id')::uuid and f.id=(p->>'photo_id')::uuid and f.state='ready';end if;
  if i is null then raise exception 'Photograph unavailable.' using errcode='42501';end if;return i;
 end if;
 if op in ('sources','source_page') then
  v:=(p->>'vehicle_id')::uuid;
  if op='source_page' then return e34_private.report_source_page(u,v,p->>'kind',coalesce((p->>'offset')::integer,0));end if;
  return (select jsonb_object_agg(k,e34_private.report_source_page(u,v,k,0,array(select jsonb_array_elements_text(coalesce(p->'selected'->k,'[]'::jsonb))))) from unnest(array['services','inspections','journal','modifications','installed','tasks','scans','photos'])k);
 end if;
 if op='save' then
  i:=e34_private.report_validate(p->'input'); v:=(i->>'vehicle_id')::uuid;
  perform e34_private.report_context(u,i);
  perform pg_advisory_xact_lock(hashtextextended('vehicle-report-storage',0));
  if (select coalesce(sum(octet_length(input::text)),0) from e34_private.vehicle_reports where id is distinct from nullif(p->>'id','')::uuid)+octet_length(i::text)>8388608 then raise exception 'Report draft storage is full. Existing reports remain available.';end if;
  if (select coalesce(sum(octet_length(input::text)),0) from e34_private.vehicle_reports where user_id=u and id is distinct from nullif(p->>'id','')::uuid)+octet_length(i::text)>4194304 then raise exception 'Your report drafts exceed 4 MB. Remove an unused report first.';end if;
  if nullif(p->>'id','') is null then
   if (select count(*) from e34_private.vehicle_reports where user_id=u)>=100 then raise exception 'Delete an unused report before creating another.';end if;
   insert into e34_private.vehicle_reports(user_id,vehicle_id,title,input) values(u,v,i->>'title',i) returning * into r;
  else
   select * into r from e34_private.vehicle_reports where id=(p->>'id')::uuid and user_id=u for update;
   if not found then raise exception 'Report unavailable.' using errcode='42501';end if;
   if r.revision is distinct from (p->>'revision')::integer then raise exception 'This report changed on another device. Reopen it before saving.' using errcode='40001';end if;
   update e34_private.vehicle_reports set vehicle_id=v,title=i->>'title',input=i,revision=revision+1,updated_at=now() where id=r.id returning * into r;
  end if;
  return to_jsonb(r);
 end if;
 if op='prepare_delivery' then
  v_revision_id:=(p->>'revision_id')::uuid;v_recipient:=lower(btrim(coalesce(p->>'recipient','')));
  if not exists(select 1 from e34_private.vehicle_report_revisions where id=v_revision_id and user_id=u) then raise exception 'Report version unavailable.' using errcode='42501';end if;
  if v_recipient !~ '^[A-Za-z0-9.!#$%&''*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?\.[A-Za-z]{2,}$' or length(v_recipient)>254 or v_recipient ~ '[\r\n]' then raise exception 'Enter one valid recipient email address.';end if;
  if (select count(*) from e34_private.vehicle_report_deliveries where user_id=u and created_at>now()-interval '1 day')>=20 then raise exception 'The daily report-email limit has been reached.';end if;
  insert into e34_private.vehicle_report_deliveries(id,user_id,revision_id,recipient,recipient_name,message,subject)
   values((p->>'id')::uuid,u,v_revision_id,v_recipient,left(coalesce(p->>'recipient_name',''),160),left(coalesce(p->>'message',''),4000),left(regexp_replace((select document->>'title' from e34_private.vehicle_report_revisions where id=v_revision_id),'[[:cntrl:]]',' ','g')||' - E34 Lore',240)) on conflict(id) do nothing;
  if not exists(select 1 from e34_private.vehicle_report_deliveries where id=(p->>'id')::uuid and user_id=u and vehicle_report_deliveries.revision_id=v_revision_id and vehicle_report_deliveries.recipient=v_recipient and vehicle_report_deliveries.message=left(coalesce(p->>'message',''),4000) and vehicle_report_deliveries.recipient_name=left(coalesce(p->>'recipient_name',''),160)) then raise exception 'This send request has different content.';end if;
  return (select to_jsonb(d)-'user_id'-'provider_id' from e34_private.vehicle_report_deliveries d where id=(p->>'id')::uuid and user_id=u);
 end if;
 select * into r from e34_private.vehicle_reports where id=(p->>'id')::uuid and user_id=u for update;
 if not found then raise exception 'Report unavailable.' using errcode='42501';end if;
 if op='read' then return jsonb_build_object('report',to_jsonb(r),'revisions',coalesce((select jsonb_agg(to_jsonb(x)-'user_id'-'content_hash'-'media'-'document' order by number desc) from e34_private.vehicle_report_revisions x where report_id=r.id),'[]'),'shares',coalesce((select jsonb_agg(to_jsonb(s)-'token_hash'-'user_id'-'access_minute'-'access_count'-'pdf_count') from e34_private.vehicle_report_shares s join e34_private.vehicle_report_revisions x on x.id=s.revision_id where x.report_id=r.id),'[]'),'deliveries',coalesce((select jsonb_agg(to_jsonb(d)-'provider_id'-'user_id' order by d.created_at desc) from e34_private.vehicle_report_deliveries d join e34_private.vehicle_report_revisions x on x.id=d.revision_id where x.report_id=r.id),'[]'));end if;
 if op='context' then return e34_private.report_context(u,r.input)||jsonb_build_object('revision',r.revision,'owner',u);end if;
 if op='archive' then update e34_private.vehicle_reports set archived=coalesce((p->>'archived')::boolean,true),updated_at=now() where id=r.id;return '{}';end if;
 if op='delete' then delete from e34_private.vehicle_reports where id=r.id;return '{}';end if;
 if op='duplicate' then
  perform pg_advisory_xact_lock(hashtextextended('vehicle-report-storage',0));
  if (select coalesce(sum(octet_length(input::text)),0) from e34_private.vehicle_reports)+octet_length(r.input::text)>8388608 then raise exception 'Report draft storage is full. Existing reports remain available.';end if;
  if (select coalesce(sum(octet_length(input::text)),0) from e34_private.vehicle_reports where user_id=u)+octet_length(r.input::text)>4194304 then raise exception 'Your report drafts exceed 4 MB. Remove an unused report first.';end if;
  if (select count(*) from e34_private.vehicle_reports where user_id=u)>=100 then raise exception 'Remove an unused report before creating another.';end if;
  insert into e34_private.vehicle_reports(user_id,vehicle_id,title,input) values(u,r.vehicle_id,left(r.title||' (copy)',160),jsonb_set(r.input,'{title}',to_jsonb(left(r.title||' (copy)',160)))) returning * into r;return to_jsonb(r);
 end if;
 if op='revoke' then update e34_private.vehicle_report_shares s set revoked_at=now() from e34_private.vehicle_report_revisions x where s.id=(p->>'share_id')::uuid and s.user_id=u and x.id=s.revision_id and x.report_id=r.id;return '{}';end if;
 raise exception 'Unknown report action.';
end $$;
revoke all on function public.vehicle_reports(text,jsonb) from public,anon;grant execute on function public.vehicle_reports(text,jsonb) to authenticated;

create function e34_private.report_media_deleted() returns trigger language plpgsql security definer set search_path='' as $$begin insert into e34_private.vehicle_report_cleanup(path) values(old.path) on conflict do nothing;return old;end $$;
create trigger report_media_deleted before delete on e34_private.vehicle_report_media for each row execute function e34_private.report_media_deleted();

create function public.vehicle_report_runtime(op text,p jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid; r e34_private.vehicle_reports;x e34_private.vehicle_report_revisions;d e34_private.vehicle_report_deliveries;s e34_private.vehicle_report_shares;doc jsonb;ids uuid[];h text;n integer;begin
 if op='shared' then
  select * into s from e34_private.vehicle_report_shares where token_hash=p->>'hash' and revoked_at is null and expires_at>now() for update;
  if not found then return null;end if;
  if s.access_minute<date_trunc('minute',now()) then s.access_count:=0;s.pdf_count:=0;end if;
  if s.access_count>=90 or (p->>'kind'='pdf' and s.pdf_count>=6) then raise exception 'This report is busy. Try again in one minute.' using errcode='54000';end if;
  update e34_private.vehicle_report_shares set access_minute=date_trunc('minute',now()),access_count=s.access_count+1,pdf_count=s.pdf_count+case when p->>'kind'='pdf' then 1 else 0 end where id=s.id;
  select * into x from e34_private.vehicle_report_revisions where id=s.revision_id;
  if coalesce((p->>'view')::boolean,false) then update e34_private.vehicle_report_shares set views=least(views+1,1000000) where id=s.id;end if;
  return jsonb_build_object('document',x.document,'media',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'path',m.path)) from e34_private.vehicle_report_media m where m.id=any(x.media)),'[]'));
 end if;
 if op='event' then
  insert into e34_private.vehicle_report_events(id,provider_id,status,event_at) values(p->>'event_id',p->>'provider_id',p->>'status',(p->>'at')::timestamptz) on conflict do nothing;
  if not found then return '{}';end if;
  if p->>'status' not in ('delivered','bounced','failed') then return '{}';end if;
  update e34_private.vehicle_report_deliveries set status=p->>'status',event_at=(p->>'at')::timestamptz,updated_at=now(),error=case when p->>'status'='delivered' then null else 'The recipient mail server did not accept this message.' end where provider_id=p->>'provider_id' and (event_at is null or event_at<=(p->>'at')::timestamptz);
  return '{}';
 end if;
 if op='cleanup' then
  update e34_private.vehicle_report_deliveries set status='unknown',error='Submission was interrupted. Delivery could not be confirmed; check before resending.',updated_at=now() where status='processing' and claimed_at<now()-interval '10 minutes';
  delete from e34_private.vehicle_report_media m where m.created_at<now()-interval '1 day' and not exists(select 1 from e34_private.vehicle_report_revisions snapshot where m.id=any(snapshot.media));
  delete from e34_private.vehicle_report_events where created_at<now()-interval '90 days';
  delete from e34_private.vehicle_report_deliveries where status='prepared' and created_at<now()-interval '7 days';
  return coalesce((select jsonb_agg(path) from (select path from e34_private.vehicle_report_cleanup order by created_at limit 100)x),'[]');
 end if;
 if op='cleaned' then delete from e34_private.vehicle_report_cleanup where path in (select jsonb_array_elements_text(p->'paths'));return '{}';end if;
 u:=(p->>'owner')::uuid;
 perform pg_advisory_xact_lock(hashtextextended(u::text||':reports',0));
 if op='media' then
  if exists(select 1 from e34_private.vehicle_report_media where user_id=u and sha256=p->>'hash') then return (select to_jsonb(m) from e34_private.vehicle_report_media m where user_id=u and sha256=p->>'hash');end if;
  perform pg_advisory_xact_lock(hashtextextended('vehicle-report-storage',0));
  if (select coalesce(sum(bytes),0) from e34_private.vehicle_report_media where user_id=u)+(p->>'bytes')::integer>33554432 then raise exception 'Report photographs exceed the 32 MB account allowance.';end if;
  if (select coalesce(sum(bytes),0) from e34_private.vehicle_report_media)+(p->>'bytes')::integer>67108864 then raise exception 'Report photograph storage is full. Existing reports remain available.';end if;
  insert into e34_private.vehicle_report_media(user_id,sha256,path,bytes) values(u,p->>'hash',u::text||'/'||(p->>'hash')||'.jpg',(p->>'bytes')::integer) on conflict(user_id,sha256) do nothing;
  return (select to_jsonb(m) from e34_private.vehicle_report_media m where user_id=u and sha256=p->>'hash');
 end if;
 if op='revision' then
  select * into x from e34_private.vehicle_report_revisions where id=(p->>'revision_id')::uuid and user_id=u;
  if not found then raise exception 'Report version unavailable.' using errcode='42501';end if;
  return jsonb_build_object('document',x.document,'media',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'path',m.path)) from e34_private.vehicle_report_media m where m.id=any(x.media)),'[]'));
 end if;
 if op='freeze' then
  perform pg_advisory_xact_lock(hashtextextended(u::text||':reports',0));
  select * into r from e34_private.vehicle_reports where id=(p->>'id')::uuid and user_id=u for update;
  if not found then raise exception 'Report unavailable.' using errcode='42501';end if;
  if r.revision is distinct from (p->>'revision')::integer then raise exception 'The draft changed while preparing this version. Preview it again.' using errcode='40001';end if;
  doc:=(e34_private.report_context(u,r.input))->'document';
  select coalesce(array_agg((item->>'id')::uuid),'{}') into ids from jsonb_array_elements(p->'photos')item;
  if cardinality(ids)<>jsonb_array_length(r.input->'selections'->'photos') or exists(select 1 from unnest(ids)i where not exists(select 1 from e34_private.vehicle_report_media where id=i and user_id=u)) then raise exception 'Report photograph ownership did not match.' using errcode='42501';end if;
  doc:=jsonb_set(doc,'{photos}',p->'photos');
  if octet_length(doc::text)>230000 then raise exception 'This report version is too large. Choose fewer records or split the history into separate reports.';end if;
  h:=encode(sha256(convert_to(doc::text,'UTF8')),'hex');
  select * into x from e34_private.vehicle_report_revisions where report_id=r.id and content_hash=h;
  if found then return to_jsonb(x)-'user_id'-'media'-'content_hash';end if;
  perform pg_advisory_xact_lock(hashtextextended('vehicle-report-storage',0));
  if (select coalesce(sum(octet_length(document::text)),0) from e34_private.vehicle_report_revisions where user_id=u)+octet_length(doc::text)>8388608 or (select coalesce(sum(octet_length(document::text)),0) from e34_private.vehicle_report_revisions)+octet_length(doc::text)>16777216 then raise exception 'Saved report versions have reached their storage allowance. Remove an unused report first.';end if;
  select coalesce(max(number),0)+1 into n from e34_private.vehicle_report_revisions where report_id=r.id;
  doc:=doc||jsonb_build_object('revision',n,'issued_at',now(),'issued_on',to_char(now() at time zone coalesce(r.input->>'timezone','UTC'),'YYYY-MM-DD'));
  insert into e34_private.vehicle_report_revisions(report_id,user_id,number,document,content_hash,media) values(r.id,u,n,doc,h,ids) returning * into x;
  return to_jsonb(x)-'user_id'-'media'-'content_hash';
 end if;
 if op='share' then
  if not exists(select 1 from e34_private.vehicle_report_revisions where id=(p->>'revision_id')::uuid and user_id=u) then raise exception 'Report version unavailable.' using errcode='42501';end if;
  if (select count(*) from e34_private.vehicle_report_shares where user_id=u and revoked_at is null and expires_at>now())>=50 then raise exception 'Revoke an unused link before creating another.';end if;
  insert into e34_private.vehicle_report_shares(user_id,revision_id,token_hash,expires_at) values(u,(p->>'revision_id')::uuid,p->>'hash',now()+make_interval(days=>greatest(1,least(30,(p->>'days')::integer)))) returning * into s;
  return to_jsonb(s)-'token_hash'-'user_id'-'access_minute'-'access_count'-'pdf_count';
 end if;
 if op in ('claim','delivery_status','delivery') then
  select * into d from e34_private.vehicle_report_deliveries where id=(p->>'id')::uuid and user_id=u for update;
  if not found then raise exception 'Email request unavailable.' using errcode='42501';end if;
  if op='claim' then
   if d.status<>'prepared' then return jsonb_build_object('claimed',false,'delivery',to_jsonb(d)-'user_id'-'provider_id');end if;
   perform pg_advisory_xact_lock(hashtextextended('vehicle-report-email-budget',0));
   if (select count(*) from e34_private.vehicle_report_deliveries where claimed_at>now()-interval '1 day')>=25 then raise exception 'Report email has reached today’s sending limit. Download the PDF or share a private link.';end if;
   if (select count(*) from e34_private.vehicle_report_deliveries where user_id=u and claimed_at>now()-interval '1 day')>=5 then raise exception 'You can send five report emails per day.';end if;
   update e34_private.vehicle_report_deliveries set status='processing',claimed_at=now(),updated_at=now() where id=d.id returning * into d;
   return jsonb_build_object('claimed',true,'delivery',to_jsonb(d));
  end if;
  if op='delivery_status' then
   if p->>'status' not in ('submitted','unknown','failed') then raise exception 'Unknown delivery status.';end if;
   update e34_private.vehicle_report_deliveries set provider_id=coalesce(nullif(p->>'provider_id',''),provider_id),status=case when status in ('delivered','bounced','failed') then status else p->>'status' end,error=left(p->>'error',300),updated_at=now() where id=d.id returning * into d;
   update e34_private.vehicle_report_deliveries target set status=event.status,event_at=event.event_at,error=case when event.status='delivered' then null else 'The recipient mail server did not accept this message.' end
    from (select status,event_at from e34_private.vehicle_report_events where provider_id=d.provider_id order by event_at desc,id desc limit 1)event
    where target.id=d.id and (target.event_at is null or target.event_at<=event.event_at) returning target.* into d;
   if not found then select * into d from e34_private.vehicle_report_deliveries where id=(p->>'id')::uuid and user_id=u;end if;
  end if;
  return to_jsonb(d)-'user_id'-'provider_id';
 end if;
 raise exception 'Unknown report operation.';
end $$;
revoke all on function public.vehicle_report_runtime(text,jsonb) from public,anon,authenticated;grant execute on function public.vehicle_report_runtime(text,jsonb) to service_role;
revoke all on function e34_private.report_ids(jsonb,text),e34_private.report_validate(jsonb),e34_private.report_context(uuid,jsonb),e34_private.report_source_page(uuid,uuid,text,integer,text[]),e34_private.report_media_deleted() from public,anon,authenticated;

create function public.maintenance_export() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=e34_private.maintenance_owner();begin
 return public.maintenance_read()||jsonb_build_object('deliveries',coalesce((select jsonb_agg(to_jsonb(d)-'provider_id') from e34_private.maintenance_deliveries d where user_id=u),'[]'),'audit',coalesce((select jsonb_agg(to_jsonb(a)) from e34_private.maintenance_audit a where user_id=u),'[]'));
end $$;
revoke all on function public.maintenance_export() from public,anon;grant execute on function public.maintenance_export() to authenticated;
commit;
