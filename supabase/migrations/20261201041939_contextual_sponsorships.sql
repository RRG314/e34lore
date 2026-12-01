-- Sponsorship applications and reference placements reuse the commercial ledger.
begin;
alter table e34_private.sponsorships add column owner_user_id uuid references auth.users on delete set null;
alter table e34_private.sponsorships add column public_description text not null default '' check(length(public_description)<=1200);
alter table e34_private.sponsorships add column business_slug text not null default '' check(business_slug='' or business_slug ~ '^[a-z0-9][a-z0-9-]{0,159}$');
alter table e34_private.advertising_placements drop constraint advertising_placements_id_check;
alter table e34_private.advertising_placements add constraint advertising_placements_id_check check(id in ('public_top','public_bottom','reference_detail'));
alter table e34_private.advertising_placements drop constraint advertising_placements_allowed_sections_check;
alter table e34_private.advertising_placements add constraint advertising_placements_allowed_sections_check check(allowed_sections <@ array['home','parts','repairs','articles','encyclopedia','community']::text[]);
alter table e34_private.advertising_campaigns add column targeting jsonb not null default '{}' check(jsonb_typeof(targeting)='object' and octet_length(targeting::text)<=6000);
alter table e34_private.advertising_campaigns add column sponsor_approved_at timestamptz;
alter table e34_private.sponsorship_payments add column received_time_zone text not null default 'UTC' check(length(received_time_zone) between 1 and 80);
insert into e34_private.advertising_placements(id,name,allowed_sections,enabled) values('reference_detail','Part and repair reference',array['parts','repairs'],false);

create table e34_private.sponsorship_applications (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
 business_name text not null check(length(trim(business_name)) between 2 and 160), website_url text not null,
 contact_name text not null check(length(trim(contact_name)) between 2 and 160), contact_email text not null check(length(contact_email)<=254 and contact_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
 proposal text not null check(length(trim(proposal)) between 30 and 4000), series text[] not null check(cardinality(series) between 1 and 3 and series <@ array['e30','e34','e36']::text[]),
 systems text[] not null default '{}' check(cardinality(systems)<=12),
 status text not null default 'submitted' check(status in ('submitted','in_review','accepted','declined','withdrawn')),
 response text not null default '' check(length(response)<=2000), internal_notes text not null default '' check(length(internal_notes)<=4000),
 sponsor_id uuid references e34_private.sponsorships on delete set null,
 request_id uuid not null, revision integer not null default 1, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(user_id,request_id)
);
create index sponsorship_application_owner on e34_private.sponsorship_applications(user_id,created_at desc);
create index sponsorship_application_queue on e34_private.sponsorship_applications(status,updated_at desc);
create index sponsorship_account on e34_private.sponsorships(owner_user_id) where owner_user_id is not null;
create table e34_private.sponsorship_event_receipts (
 campaign_id uuid not null references e34_private.advertising_campaigns on delete cascade, token uuid not null,
 event_name text not null check(event_name in ('impression','click')), received_at timestamptz not null default now(), primary key(campaign_id,token,event_name)
);
create index sponsorship_receipt_expiry on e34_private.sponsorship_event_receipts(received_at);
alter table e34_private.sponsorship_applications enable row level security;
alter table e34_private.sponsorship_event_receipts enable row level security;
revoke all on e34_private.sponsorship_applications,e34_private.sponsorship_event_receipts from public,anon,authenticated;

create function e34_private.sponsor_member() returns uuid language plpgsql stable security definer set search_path='' as $$
begin if not e34_private.scan_photo_session() then raise exception 'Sign in to a confirmed account.' using errcode='42501';end if;return auth.uid();end $$;
create function e34_private.sponsor_systems() returns text[] language sql immutable set search_path='' as $$
 select array['cooling','engine','suspension','brakes','electrical','drivetrain','body','climate']::text[]
$$;
create function e34_private.sponsor_public_host(value text) returns text language sql immutable set search_path='' as $$
 select case when e34_private.commercial_url_host(value) !~ '\.(local|localhost|internal)$' and value !~* '[?&][^=&#]*(%|token|secret|password|authorization|signature|api.?key|session)[^=&#]*=' then e34_private.commercial_url_host(value) end
$$;
create function e34_private.sponsor_targets_valid(t jsonb) returns boolean language plpgsql stable security definer set search_path='' as $$
declare k text;v jsonb;begin
 if jsonb_typeof(t)<>'object' or octet_length(t::text)>6000 then return false;end if;
 if exists(select 1 from jsonb_object_keys(t) x where x not in ('series','systems','parts','repairs')) then return false;end if;
 for k,v in select key,value from jsonb_each(t) loop
  if jsonb_typeof(v)<>'array' or jsonb_array_length(v)>30 or exists(select 1 from jsonb_array_elements(v) x where jsonb_typeof(x)<>'string' or length(x#>>'{}')>160) then return false;end if;
 end loop;
 if coalesce(jsonb_array_length(t->'series'),0) not between 1 and 3 or exists(select 1 from jsonb_array_elements_text(t->'series') x where x not in ('e30','e34','e36')) then return false;end if;
 if exists(select 1 from jsonb_array_elements_text(t->'systems') x where not x=any(e34_private.sponsor_systems())) then return false;end if;
 if exists(select 1 from jsonb_array_elements_text(t->'parts') x where not exists(select 1 from public.parts where id=x)) then return false;end if;
 if exists(select 1 from jsonb_array_elements_text(t->'repairs') x where x !~ '^[a-z0-9][a-z0-9_-]{1,159}$') then return false;end if;
 if coalesce(jsonb_array_length(t->'parts'),0)>0 and coalesce(jsonb_array_length(t->'repairs'),0)>0 then return false;end if;
 return coalesce(jsonb_array_length(t->'systems'),0)+coalesce(jsonb_array_length(t->'parts'),0)+coalesce(jsonb_array_length(t->'repairs'),0)>0;
end $$;
create function e34_private.guard_sponsorship_target() returns trigger language plpgsql security definer set search_path='' as $$
declare owner_id uuid;begin
 if new.placement_id='reference_detail' and not e34_private.sponsor_targets_valid(new.targeting) then raise exception 'Choose chassis and a supported system, catalog part or repair reference.';end if;
 if new.placement_id='reference_detail' then
  select owner_user_id into owner_id from e34_private.sponsorships where id=new.sponsorship_id;
  if tg_op='INSERT' then new.sponsor_approved_at=null;
  elsif (new.title,new.body,new.destination_url,new.targeting,new.starts_at,new.ends_at,new.sponsorship_id,new.image_url,new.image_alt) is distinct from (old.title,old.body,old.destination_url,old.targeting,old.starts_at,old.ends_at,old.sponsorship_id,old.image_url,old.image_alt) then
   new.sponsor_approved_at=null;if new.status='active' then new.status='draft';end if;
  elsif new.sponsor_approved_at is distinct from old.sponsor_approved_at and not (new.sponsor_approved_at is null and (e34_private.commercial_admin() or not exists(select 1 from auth.users where id=owner_id))) and (auth.uid() is distinct from owner_id or not e34_private.scan_photo_session()) then raise exception 'The business account must approve its campaign.';
  end if;
  if new.status='active' and new.sponsor_approved_at is null then raise exception 'The business must approve the campaign before publication.';end if;
  if e34_private.sponsor_public_host(new.destination_url) is null then raise exception 'Use a public business URL without credentials or session parameters.';end if;
  if owner_id is not null and exists(select 1 from auth.users where id=owner_id) then
   if tg_op='INSERT' then insert into public.notifications(user_id,message,target_url) values(owner_id,'Campaign creative is ready for your review.','/sponsors/account');
   elsif new.status='active' and old.status<>'active' then insert into public.notifications(user_id,message,target_url) values(owner_id,'Your sponsorship campaign is approved for its publication dates.','/sponsors/account');
   elsif old.sponsor_approved_at is not null and new.sponsor_approved_at is null then insert into public.notifications(user_id,message,target_url) values(owner_id,'Updated campaign creative needs your review.','/sponsors/account');end if;
  end if;
 end if;
 return new;
end $$;
create trigger sponsorship_target before insert or update on e34_private.advertising_campaigns for each row execute function e34_private.guard_sponsorship_target();

create function e34_private.guard_sponsor_agreement() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if e34_private.sponsor_public_host(new.website_url) is null then raise exception 'Use a public business website without credentials or session parameters.';end if;
 if new.business_slug<>'' and not exists(select 1 from e34_private.specialist_businesses where slug=new.business_slug and e34_private.commercial_url_host(details->>'website')=e34_private.commercial_url_host(new.website_url)) then raise exception 'Choose a directory profile with the same verified business website.';end if;
 if tg_op='UPDATE' and new.currency<>old.currency and exists(select 1 from e34_private.sponsorship_payments where sponsorship_id=new.id) then raise exception 'Keep the recorded payment currency; use a separate agreement for another currency.';end if;
 if tg_op='UPDATE' and (new.website_url,new.owner_user_id,new.contract_cents,new.currency,new.billing_period) is distinct from (old.website_url,old.owner_user_id,old.contract_cents,old.currency,old.billing_period) then
  if new.owner_user_id is null and old.owner_user_id is not null and not exists(select 1 from auth.users where id=old.owner_user_id) then new.contact_information='';end if;
  update e34_private.advertising_campaigns set status='suspended',sponsor_approved_at=case when new.owner_user_id is distinct from old.owner_user_id then null else sponsor_approved_at end,updated_at=clock_timestamp() where sponsorship_id=new.id and placement_id='reference_detail';
 end if;
 return new;
end $$;
create trigger sponsor_agreement before insert or update on e34_private.sponsorships for each row execute function e34_private.guard_sponsor_agreement();
create function e34_private.guard_sponsor_payment() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from pg_timezone_names where name=new.received_time_zone) then raise exception 'Choose a valid receipt timezone.';end if;
 if new.received_on>(now() at time zone new.received_time_zone)::date then raise exception 'A payment receipt cannot have a future date.';end if;
 if not exists(select 1 from e34_private.sponsorships where id=new.sponsorship_id and currency=new.currency) then raise exception 'Record the payment in the agreement currency.';end if;return new;
end $$;
create trigger sponsor_payment before insert or update on e34_private.sponsorship_payments for each row execute function e34_private.guard_sponsor_payment();

create function public.sponsor_account() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid=e34_private.sponsor_member();begin
 return jsonb_build_object(
 'applications',coalesce((select jsonb_agg(to_jsonb(x)) from(select id,business_name,website_url,contact_name,contact_email,proposal,series,systems,status,response,sponsor_id,revision,created_at,updated_at from e34_private.sponsorship_applications where user_id=u order by created_at desc limit 30)x),'[]'),
 'sponsors',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'website_url',website_url,'status',status,'public_description',public_description,'contract_cents',contract_cents::text,'currency',currency,'billing_status',billing_status)) from e34_private.sponsorships where owner_user_id=u),'[]'),
 'campaigns',coalesce((select jsonb_agg(to_jsonb(x)) from(select c.id,c.sponsorship_id,c.title,c.body,c.destination_url,c.starts_at,c.ends_at,c.status,c.targeting,c.sponsor_approved_at,c.updated_at from e34_private.advertising_campaigns c join e34_private.sponsorships s on s.id=c.sponsorship_id where s.owner_user_id=u and c.placement_id='reference_detail' order by c.starts_at desc limit 200)x),'[]'),
 'daily',coalesce((select jsonb_agg(to_jsonb(x)) from(select d.* from e34_private.advertising_daily d join e34_private.advertising_campaigns c on c.id=d.campaign_id join e34_private.sponsorships s on s.id=c.sponsorship_id where s.owner_user_id=u and d.day>=(now() at time zone 'UTC')::date-89 order by d.day desc limit 10000)x),'[]'),
 'payment_totals',coalesce((select jsonb_agg(to_jsonb(x)) from(select p.currency,sum(p.amount_cents)::text as amount_cents from e34_private.sponsorship_payments p join e34_private.sponsorships s on s.id=p.sponsorship_id where s.owner_user_id=u group by p.currency)x),'[]'),
 'payment_count',(select count(*) from e34_private.sponsorship_payments p join e34_private.sponsorships s on s.id=p.sponsorship_id where s.owner_user_id=u),
 'payments',coalesce((select jsonb_agg(to_jsonb(x)) from(select p.sponsorship_id,p.external_reference,p.amount_cents::text,p.currency,p.received_on,p.received_time_zone from e34_private.sponsorship_payments p join e34_private.sponsorships s on s.id=p.sponsorship_id where s.owner_user_id=u order by p.received_on desc limit 200)x),'[]'));
end $$;

create function public.approve_sponsor_campaign(target_campaign uuid,expected_updated_at timestamptz) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid=e34_private.sponsor_member();c e34_private.advertising_campaigns;begin
 select a.* into c from e34_private.advertising_campaigns a join e34_private.sponsorships s on s.id=a.sponsorship_id where a.id=target_campaign and s.owner_user_id=u and a.placement_id='reference_detail' for update of a;
 if c.id is null then raise exception 'Campaign not found.' using errcode='42501';end if;
 if expected_updated_at is null or c.updated_at<>expected_updated_at then raise exception 'The campaign changed. Reload it before approving.';end if;
 if c.status not in ('draft','approved') or c.ends_at<=now() then raise exception 'This campaign is not awaiting approval.';end if;
 update e34_private.advertising_campaigns set sponsor_approved_at=clock_timestamp() where id=c.id;
 insert into e34_private.audit_events(actor_id,action,table_name,record_id,metadata) values(u,'sponsor:creative-approved','advertising_campaigns',c.id::text,jsonb_build_object('approved_version',c.updated_at));
 return jsonb_build_object('approved',true);
end $$;

create function public.submit_sponsorship(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid=e34_private.sponsor_member();a e34_private.sponsorship_applications;rid uuid;result jsonb;begin
 perform pg_advisory_xact_lock(hashtextextended('sponsor:'||u::text,0));
 if jsonb_typeof(p)<>'object' or octet_length(p::text)>10000 or exists(select 1 from jsonb_object_keys(p) x where x not in ('id','request_id','revision','withdraw','business_name','website_url','contact_name','contact_email','proposal','series','systems','authorized')) then raise exception 'Invalid application.';end if;
 if nullif(p->>'id','') is not null then
  select * into a from e34_private.sponsorship_applications where id=(p->>'id')::uuid and user_id=u for update;
  if a.id is null then raise exception 'Application not found.' using errcode='42501';end if;
  if a.revision<>coalesce((p->>'revision')::int,0) then raise exception 'This application changed. Reload it before saving.';end if;
  if coalesce((p->>'withdraw')::boolean,false) then
   if a.status not in ('submitted','in_review') then raise exception 'Only an open application can be withdrawn. Contact support to close an existing sponsorship.';end if;
   update e34_private.sponsorship_applications set status='withdrawn',revision=revision+1,updated_at=clock_timestamp() where id=a.id;
   return jsonb_build_object('id',a.id);
  end if;
  if a.status not in ('submitted','declined','withdrawn') then raise exception 'This application is under review or already accepted. Contact support about changes.';end if;
 else
  rid=(p->>'request_id')::uuid;if rid is null then raise exception 'An application request ID is required.';end if;
  select * into a from e34_private.sponsorship_applications where user_id=u and request_id=rid;
  if a.id is not null then return jsonb_build_object('id',a.id);end if;
  if (select count(*) from e34_private.sponsorship_applications where user_id=u)>=30 or (select count(*) from e34_private.sponsorship_applications where user_id=u and created_at>now()-interval '1 day')>=3 then raise exception 'The application limit has been reached. Update your existing request or contact support.';end if;
 end if;
 if coalesce((p->>'authorized')::boolean,false) is not true then raise exception 'Confirm that you may represent this business.';end if;
 if e34_private.sponsor_public_host(p->>'website_url') is null then raise exception 'Use the business public HTTPS website without credentials or session parameters.';end if;
 if jsonb_typeof(p->'series')<>'array' or jsonb_typeof(p->'systems')<>'array' or exists(select 1 from jsonb_array_elements(p->'series') x where jsonb_typeof(x)<>'string') or exists(select 1 from jsonb_array_elements_text(p->'systems') x where not x=any(e34_private.sponsor_systems())) then raise exception 'Choose supported chassis and services.';end if;
 if pg_database_size(current_database())>448*1024*1024 or (select pg_total_relation_size('e34_private.sponsorship_applications'))>8*1024*1024 then raise exception 'Applications are temporarily at capacity. Please use Contact & account help.';end if;
 if a.id is not null then
  update e34_private.sponsorship_applications set business_name=trim(p->>'business_name'),website_url=p->>'website_url',contact_name=trim(p->>'contact_name'),contact_email=lower(trim(p->>'contact_email')),proposal=trim(p->>'proposal'),series=array(select jsonb_array_elements_text(p->'series')),systems=array(select jsonb_array_elements_text(p->'systems')),status='submitted',response='',revision=revision+1,updated_at=clock_timestamp() where id=a.id returning jsonb_build_object('id',id) into result;
 else
  insert into e34_private.sponsorship_applications(user_id,request_id,business_name,website_url,contact_name,contact_email,proposal,series,systems) values(u,rid,trim(p->>'business_name'),p->>'website_url',trim(p->>'contact_name'),lower(trim(p->>'contact_email')),trim(p->>'proposal'),array(select jsonb_array_elements_text(p->'series')),array(select jsonb_array_elements_text(p->'systems'))) returning jsonb_build_object('id',id) into result;
  insert into public.notifications(user_id,message,target_url) select distinct user_id,'A new sponsorship request is awaiting review.','/manage/sponsors' from e34_private.staff_roles where role='admin';
 end if;
 return result;
end $$;

create function public.sponsor_admin(action text,p jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare a e34_private.sponsorship_applications;s e34_private.sponsorships;sid uuid;result jsonb;begin
 if not e34_private.commercial_admin() then raise exception 'Administrator permission and MFA required.' using errcode='42501';end if;
 if jsonb_typeof(p)<>'object' or octet_length(p::text)>16000 then raise exception 'Invalid request.';end if;
 if action='read' then
  return jsonb_build_object('applications',coalesce((select jsonb_agg(to_jsonb(x)) from(select * from e34_private.sponsorship_applications where coalesce(p->>'status','')='' or status=p->>'status' order by updated_at desc,id limit 50 offset least(10000,greatest(0,coalesce((p->>'offset')::int,0))))x),'[]'),
   'application_count',(select count(*) from e34_private.sponsorship_applications where coalesce(p->>'status','')='' or status=p->>'status'),
   'sponsors',coalesce((select jsonb_agg(to_jsonb(x)) from(select * from e34_private.sponsorships order by updated_at desc limit 200)x),'[]'),
   'campaigns',coalesce((select jsonb_agg(to_jsonb(x)) from(select * from e34_private.advertising_campaigns where placement_id='reference_detail' order by updated_at desc limit 200)x),'[]'),
   'daily',coalesce((select jsonb_agg(to_jsonb(x)) from(select * from e34_private.advertising_daily where day>=(now() at time zone 'UTC')::date-89 order by day desc limit 18000)x),'[]'),
   'payment_totals',coalesce((select jsonb_agg(to_jsonb(x)) from(select currency,sum(amount_cents)::text as amount_cents from e34_private.sponsorship_payments group by currency)x),'[]'),
   'payment_count',(select count(*) from e34_private.sponsorship_payments),
   'payments',coalesce((select jsonb_agg(to_jsonb(x)) from(select * from e34_private.sponsorship_payments order by received_on desc limit 500)x),'[]'),
   'enabled',(select advertising_enabled from e34_private.commercial_settings where id='site'),
   'placement_enabled',(select enabled from e34_private.advertising_placements where id='reference_detail'));
 elsif action='review' then
  if p->>'status' not in ('in_review','accepted','declined') or length(trim(coalesce(p->>'response','')))<10 then raise exception 'Choose a decision and write a response for the applicant.';end if;
  select * into a from e34_private.sponsorship_applications where id=(p->>'id')::uuid for update;
  if a.id is null or a.revision<>coalesce((p->>'revision')::int,0) then raise exception 'Application changed. Reload before reviewing.';end if;
  if a.status in ('accepted','withdrawn') then raise exception 'This application is already closed.';end if;
  sid=a.sponsor_id;
  if p->>'status'='accepted' then
   insert into e34_private.sponsorships(name,website_url,contact_information,owner_user_id) values(a.business_name,a.website_url,a.contact_name||' · '||a.contact_email,a.user_id) returning id into sid;
  end if;
  update e34_private.sponsorship_applications set status=p->>'status',response=trim(p->>'response'),internal_notes=coalesce(p->>'internal_notes',''),sponsor_id=sid,revision=revision+1,updated_at=clock_timestamp() where id=a.id;
  insert into public.notifications(user_id,message,target_url) values(a.user_id,'There is an update to your sponsorship request.','/sponsors/account');
  insert into e34_private.audit_events(actor_id,action,table_name,record_id,metadata) values(auth.uid(),'sponsor:review','sponsorship_applications',a.id::text,jsonb_build_object('decision',p->>'status'));
  return jsonb_build_object('id',a.id,'sponsor_id',sid);
 elsif action='record' then
  if p->>'entity' not in ('sponsorships','advertising_campaigns','sponsorship_payments') then raise exception 'Unsupported sponsorship record.';end if;
  return e34_private.save_affiliate_record(p->>'entity',p->'record',p->>'reason',nullif(p->>'expected_updated_at','')::timestamptz);
 elsif action='enable' then
  if length(trim(coalesce(p->>'reason','')))<10 then raise exception 'Record a reason for the change.';end if;
  update e34_private.advertising_placements set enabled=coalesce((p->>'enabled')::boolean,false),updated_at=clock_timestamp() where id='reference_detail';
  -- The site-wide switch remains managed in the commercial workspace.
  insert into e34_private.audit_events(actor_id,action,table_name,record_id,metadata) values(auth.uid(),'sponsor:placement','advertising_placements','reference_detail',jsonb_build_object('reason',p->>'reason','enabled',p->'enabled'));
  return jsonb_build_object('saved',true);
 end if;raise exception 'Unknown sponsorship action.';
end $$;

create function public.public_sponsorships(context jsonb default '{}') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare k text;begin
 if jsonb_typeof(context)<>'object' or octet_length(context::text)>3000 or exists(select 1 from jsonb_object_keys(context) x where x not in ('kind','series','part_id','repair_id','systems')) then return '[]';end if;
 if not exists(select 1 from e34_private.commercial_settings where id='site' and advertising_enabled) or not exists(select 1 from e34_private.advertising_placements where id='reference_detail' and enabled) then return '[]';end if;
 if context='{}' then
  return coalesce((select jsonb_agg(to_jsonb(x)) from(select s.id,s.name,s.website_url,s.public_description,s.business_slug from e34_private.sponsorships s where s.status='approved' and exists(select 1 from e34_private.advertising_campaigns c where c.sponsorship_id=s.id and c.placement_id='reference_detail' and e34_private.sponsor_targets_valid(c.targeting) and c.status='active' and c.sponsor_approved_at is not null and c.starts_at<=now() and c.ends_at>now()) order by s.name,s.id limit 100)x),'[]');
 end if;
 if context->>'kind' not in ('parts','repairs') or context->>'series' not in ('e30','e34','e36') or length(coalesce(context->>'part_id',''))>160 or length(coalesce(context->>'repair_id',''))>160 or jsonb_typeof(context->'systems') is distinct from 'array' or jsonb_array_length(context->'systems')>12 then return '[]';end if;
 return coalesce((select jsonb_agg(to_jsonb(x)) from(select c.id,c.title,c.body,c.destination_url,c.ends_at,s.name as sponsor,s.website_url,s.business_slug from e34_private.advertising_campaigns c join e34_private.sponsorships s on s.id=c.sponsorship_id where s.status='approved' and c.placement_id='reference_detail' and e34_private.sponsor_targets_valid(c.targeting) and c.status='active' and c.sponsor_approved_at is not null and c.starts_at<=now() and c.ends_at>now() and c.targeting->'series' ? (context->>'series')
 and (coalesce(jsonb_array_length(c.targeting->'parts'),0)=0 or (context->>'kind'='parts' and c.targeting->'parts' ? coalesce(context->>'part_id','')))
 and (coalesce(jsonb_array_length(c.targeting->'repairs'),0)=0 or (context->>'kind'='repairs' and c.targeting->'repairs' ? coalesce(context->>'repair_id','')))
 and (coalesce(jsonb_array_length(c.targeting->'systems'),0)=0 or exists(select 1 from jsonb_array_elements_text(context->'systems') v where c.targeting->'systems' ? v))
 order by c.priority desc,c.id limit 1)x),'[]');
end $$;

create or replace function e34_private.public_advertisements(page_section text,preview boolean default false) returns jsonb language plpgsql stable security definer set search_path='' as $$begin
 if preview and not e34_private.commercial_admin() then raise exception 'Administrator permission and MFA required';end if;
 if page_section not in ('home','parts','articles','encyclopedia','community') then return '[]';end if;
 if not preview and not exists(select 1 from e34_private.commercial_settings where id='site' and advertising_enabled) then return '[]';end if;
 return coalesce((select jsonb_agg(to_jsonb(x)) from(select distinct on(c.placement_id) c.id,c.placement_id,c.title,c.body,c.image_url,c.image_alt,c.destination_url,c.ends_at,s.name as sponsor from e34_private.advertising_campaigns c join e34_private.sponsorships s on s.id=c.sponsorship_id join e34_private.advertising_placements p on p.id=c.placement_id where c.placement_id in ('public_top','public_bottom') and s.status='approved' and ((preview and c.status in ('draft','approved','active')) or (not preview and c.status='active' and c.starts_at<=now() and c.ends_at>now())) and page_section=any(p.allowed_sections) and (preview or p.enabled) order by c.placement_id,c.priority desc,c.id limit 2)x),'[]'::jsonb);
end$$;

create function public.record_sponsorship_event(target_campaign uuid,event_name text,context jsonb,event_token uuid) returns void language plpgsql security definer set search_path='' as $$
declare changed int;begin
 if event_name not in ('impression','click') or event_token is null or not exists(select 1 from jsonb_array_elements(public.public_sponsorships(context)) x where x->>'id'=target_campaign::text) then return;end if;
 perform pg_advisory_xact_lock(hashtextextended('sponsor-events',0));
 delete from e34_private.sponsorship_event_receipts where received_at<now()-interval '24 hours';
 if (select count(*) from e34_private.sponsorship_event_receipts)>=20000 or pg_database_size(current_database())>448*1024*1024 then return;end if;
 insert into e34_private.sponsorship_event_receipts(campaign_id,token,event_name) values(target_campaign,event_token,event_name) on conflict do nothing;
 get diagnostics changed=row_count;if changed=0 then return;end if;
 insert into e34_private.advertising_daily(campaign_id,day,impressions,clicks) values(target_campaign,(now() at time zone 'UTC')::date,case when event_name='impression' then 1 else 0 end,case when event_name='click' then 1 else 0 end) on conflict(campaign_id,day) do update set impressions=least(1000000000,advertising_daily.impressions+excluded.impressions),clicks=least(1000000000,advertising_daily.clicks+excluded.clicks);
end $$;

do $$declare f record;begin
 for f in select p.oid::regprocedure as signature,n.nspname,p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where (n.nspname='public' and p.proname in ('sponsor_account','submit_sponsorship','approve_sponsor_campaign','sponsor_admin','public_sponsorships','record_sponsorship_event')) or (n.nspname='e34_private' and p.proname in ('sponsor_member','sponsor_systems','sponsor_public_host','sponsor_targets_valid','guard_sponsorship_target','guard_sponsor_agreement','guard_sponsor_payment')) loop
  execute format('revoke all on function %s from public,anon,authenticated',f.signature);
  if f.nspname='public' then execute format('grant execute on function %s to authenticated',f.signature);if f.proname in ('public_sponsorships','record_sponsorship_event') then execute format('grant execute on function %s to anon',f.signature);end if;end if;
 end loop;
end $$;
select cron.schedule('e34-sponsorship-event-retention','35 3 * * *',$job$delete from e34_private.sponsorship_event_receipts where received_at<now()-interval '24 hours';$job$);
commit;
