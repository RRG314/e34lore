begin;

alter table e34_private.sponsorships
 add column designation text not null default 'sponsor' check(designation in ('sponsor','founding')),
 add column founding_since date,
 add column arrangement text not null default 'paid' check(arrangement in ('complimentary','paid')),
 add column recognition_status text not null default 'inactive' check(recognition_status in ('inactive','active','archived')),
 add column recognition_start date,
 add column recognition_end date,
 add column branding_permission text not null default '' check(length(branding_permission)<=2000),
 add column branding_approved_at timestamptz,
 add column benefits text not null default '' check(length(benefits)<=4000),
 add column internal_notes text not null default '' check(length(internal_notes)<=4000),
 add column development_discount text not null default '' check(length(development_discount)<=2000),
 add column public_links jsonb not null default '{}' check(jsonb_typeof(public_links)='object' and octet_length(public_links::text)<=4000),
 add constraint sponsor_recognition_dates check(recognition_end is null or recognition_end>=recognition_start),
 add constraint complimentary_sponsorship_fee check(arrangement<>'complimentary' or contract_cents=0);
alter table e34_private.commercial_settings add column sponsor_recognition_enabled boolean not null default false;
alter table e34_private.advertising_placements drop constraint advertising_placements_id_check;
alter table e34_private.advertising_placements add constraint advertising_placements_id_check check(id in ('public_top','public_bottom','reference_detail','sponsor_recognition'));
insert into e34_private.advertising_placements(id,name,allowed_sections,enabled)
 values('sponsor_recognition','Business sponsorship recognition',array['home','parts','repairs','articles','encyclopedia','community'],false);
alter table e34_private.advertising_campaigns add column recognition_slots text[] not null default '{}'
 check(cardinality(recognition_slots)<=7 and recognition_slots <@ array['home','footer','profile','build','featured','technical','directory']::text[]);
alter table e34_private.advertising_daily add column recognition_metrics jsonb not null default '{}'
 check(jsonb_typeof(recognition_metrics)='object' and octet_length(recognition_metrics::text)<=10000);
alter table e34_private.sponsorship_event_receipts drop constraint sponsorship_event_receipts_event_name_check;
alter table e34_private.sponsorship_event_receipts add constraint sponsorship_event_receipts_event_name_check
 check(event_name in ('impression','click','profile_view','website_click','appointment_click','phone_click','build_view','model_open','share'));

create function e34_private.guard_sponsor_recognition() returns trigger language plpgsql security definer set search_path='' as $$
declare k text;v jsonb;begin
 if new.arrangement='complimentary' and new.contract_cents is distinct from 0 then raise exception 'Complimentary sponsorship must have a zero fee.';end if;
 if new.arrangement='complimentary' and new.billing_status not in ('unbilled','cancelled') then raise exception 'Complimentary recognition does not require invoices or payment receipts.';end if;
 if new.designation='founding' and new.founding_since is null then raise exception 'Record the founding recognition date.';end if;
 if new.logo_url is not null and e34_private.sponsor_public_host(new.logo_url) is null then raise exception 'Use a public HTTPS logo URL without private credentials.';end if;
 for k,v in select key,value from jsonb_each(new.public_links) loop
  if k='phone' then
   if jsonb_typeof(v)<>'string' or v#>>'{}' !~ '^\+?[0-9 ()-]{7,30}$' then raise exception 'Use a public business phone number.';end if;
  elsif k in ('appointment','facebook','instagram','builds') then
   if jsonb_typeof(v)<>'string' or e34_private.sponsor_public_host(v#>>'{}') is null then raise exception 'Use public HTTPS business links.';end if;
  elsif k='featured' then
   if jsonb_typeof(v)<>'array' or jsonb_array_length(v)>10 or exists(select 1 from jsonb_array_elements_text(v) x where x not in ('custom-e92-335i','2002-turbo')) then raise exception 'Choose a supported featured vehicle.';end if;
  else raise exception 'Unsupported public business information.';end if;
 end loop;
 if tg_op='INSERT' then new.branding_approved_at=null;
 elsif (new.name,new.website_url,new.logo_url,new.public_description,new.business_slug,new.branding_permission,new.public_links)
 is distinct from (old.name,old.website_url,old.logo_url,old.public_description,old.business_slug,old.branding_permission,old.public_links) then
  new.branding_approved_at=null;new.recognition_status='inactive';
 end if;
 if new.branding_approved_at is not null and length(trim(new.branding_permission))<10 then raise exception 'Record permission before approving business branding.';end if;
 if new.recognition_status='active' and (new.recognition_start is null or new.status<>'approved' or new.branding_approved_at is null) then raise exception 'Approve the branding and agreement and record the start date before publication.';end if;
 return new;
end $$;
create trigger sponsor_recognition_guard before insert or update on e34_private.sponsorships for each row execute function e34_private.guard_sponsor_recognition();

create function e34_private.guard_recognition_campaign() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.placement_id<>'sponsor_recognition' then return new;end if;
 if cardinality(new.recognition_slots)=0 or not e34_private.sponsor_targets_valid(new.targeting) then raise exception 'Choose recognition placements, chassis and relevant systems.';end if;
 if e34_private.sponsor_public_host(new.destination_url) is null then raise exception 'Use a public business destination.';end if;
 if tg_op='INSERT' then new.sponsor_approved_at=null;
 elsif (new.title,new.body,new.image_url,new.image_alt,new.destination_url,new.starts_at,new.ends_at,new.targeting,new.recognition_slots,new.sponsorship_id,new.creative_permission_url)
 is distinct from (old.title,old.body,old.image_url,old.image_alt,old.destination_url,old.starts_at,old.ends_at,old.targeting,old.recognition_slots,old.sponsorship_id,old.creative_permission_url) then
  new.sponsor_approved_at=null;if new.status='active' then new.status='draft';end if;
 end if;
 if new.status='active' and (new.sponsor_approved_at is null or length(trim(new.creative_permission_url))<10) then raise exception 'Record the business approval before publishing recognition.';end if;
 return new;
end $$;
create trigger recognition_campaign_guard before insert or update on e34_private.advertising_campaigns for each row execute function e34_private.guard_recognition_campaign();

create function e34_private.recognition_context(context jsonb) returns text language plpgsql immutable set search_path='' as $$
declare page text=context->>'page';begin
 if jsonb_typeof(context)<>'object' or octet_length(context::text)>2000 or exists(select 1 from jsonb_object_keys(context) x where x not in ('page','series','systems')) then return null;end if;
 if context->>'series' not in ('e30','e34','e36') or coalesce(jsonb_typeof(context->'systems'),'array')<>'array' then return null;end if;
 if coalesce(jsonb_array_length(context->'systems'),0)>8 or exists(select 1 from jsonb_array_elements_text(context->'systems') x where x not in ('engine','cooling','brakes','suspension','body','drivetrain','climate','electrical')) then return null;end if;
 if page='/' or page ~ '^/e(30|34|36)/?$' then return 'home';end if;
 if page ~ '^/community/specialists/[a-z0-9-]{1,160}$' then return 'profile';end if;
 if page ~ '^/community/cars/demo/(custom-e92-335i|2002-turbo)$' then return 'featured';end if;
 if page='/sponsors' then return 'directory';end if;
 if page ~ '^/(e(30|34|36)/)?workshop$' then return 'build';end if;
 if page ~ '^/(e(30|34|36)/)?(repairs|guides|articles|encyclopedia|parts)(/[a-z0-9_-]+){0,2}/?$' then return 'technical';end if;
 if page ~ '^/(e(30|34|36)/)?(quick-reference|electrical|manual|roadmap|community|help|resources|library)/?$' then return 'footer';end if;
 return null;
end $$;

create function public.sponsor_recognition(context jsonb default '{}') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare slot text=e34_private.recognition_context(context);begin
 if slot is null or not exists(select 1 from e34_private.commercial_settings where id='site' and sponsor_recognition_enabled)
 or not exists(select 1 from e34_private.advertising_placements where id='sponsor_recognition' and enabled) then return '[]';end if;
 return coalesce((select jsonb_agg(to_jsonb(x)) from (
 select distinct on(s.id) c.id,s.id as sponsor_id,s.name,s.website_url,s.logo_url,s.public_description,s.business_slug,s.designation,s.founding_since,s.public_links,c.title,c.body,c.ends_at,
 case when slot=any(c.recognition_slots) then slot else 'footer' end as slot
 from e34_private.sponsorships s join e34_private.advertising_campaigns c on c.sponsorship_id=s.id
 where s.status='approved' and s.recognition_status='active' and s.branding_approved_at is not null
 and s.recognition_start<=(now() at time zone 'UTC')::date and (s.recognition_end is null or s.recognition_end>=(now() at time zone 'UTC')::date)
 and c.placement_id='sponsor_recognition' and c.status='active' and c.sponsor_approved_at is not null and c.starts_at<=now() and c.ends_at>now()
 and (slot=any(c.recognition_slots) or 'footer'=any(c.recognition_slots))
 and c.targeting->'series' ? (context->>'series')
 and (slot not in ('profile','featured') or (slot='profile' and split_part(context->>'page','/',4)=s.business_slug) or (slot='featured' and s.public_links->'featured' ? split_part(context->>'page','/',5)))
 and (slot not in ('technical','build') or exists(select 1 from jsonb_array_elements_text(c.targeting->'systems') t where context->'systems' ? t))
 order by s.id,c.priority desc,c.id limit 6)x),'[]');
end $$;

alter function public.sponsor_admin(text,jsonb) set schema e34_private;
alter function e34_private.sponsor_admin(text,jsonb) rename to sponsor_admin_legacy;
revoke all on function e34_private.sponsor_admin_legacy(text,jsonb) from public,anon,authenticated;
create function public.sponsor_admin(action text,p jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare r jsonb;s e34_private.sponsorships;c e34_private.advertising_campaigns;begin
 if not e34_private.commercial_admin() then raise exception 'Administrator permission and MFA required.' using errcode='42501';end if;
 if jsonb_typeof(p)<>'object' or octet_length(p::text)>16000 then raise exception 'Invalid sponsorship request.';end if;
 if action='read' then
  r=e34_private.sponsor_admin_legacy(action,p);
  return r||jsonb_build_object('recognition_enabled',(select sponsor_recognition_enabled from e34_private.commercial_settings where id='site'),
   'campaigns',coalesce((select jsonb_agg(to_jsonb(x)) from(select * from e34_private.advertising_campaigns where placement_id in ('reference_detail','sponsor_recognition') order by created_at desc limit 200)x),'[]'));
 elsif action='recognition_enable' then
  if length(trim(p->>'reason')) not between 10 and 2000 then raise exception 'Record a reason for this publication change.';end if;
  update e34_private.commercial_settings set sponsor_recognition_enabled=(p->>'enabled')::boolean where id='site';
  update e34_private.advertising_placements set enabled=(p->>'enabled')::boolean where id='sponsor_recognition';
 elsif action='approve_branding' then
  select * into s from e34_private.sponsorships where id=(p->>'id')::uuid for update;
  if s.id is null or s.updated_at is distinct from (p->>'expected_updated_at')::timestamptz then raise exception 'The agreement changed. Reload before approving.';end if;
  if p->>'authorized' is distinct from 'true' or length(trim(s.branding_permission))<10 then raise exception 'Confirm the recorded business permission.';end if;
  update e34_private.sponsorships set branding_approved_at=clock_timestamp() where id=s.id;
 elsif action='approve_recognition' then
  select * into c from e34_private.advertising_campaigns where id=(p->>'id')::uuid and placement_id='sponsor_recognition' for update;
  if c.id is null or c.updated_at is distinct from (p->>'expected_updated_at')::timestamptz then raise exception 'The placement changed. Reload before approving.';end if;
  if p->>'authorized' is distinct from 'true' or length(trim(c.creative_permission_url))<10 then raise exception 'Record the business approval before publishing.';end if;
  update e34_private.advertising_campaigns set sponsor_approved_at=clock_timestamp() where id=c.id;
 else return e34_private.sponsor_admin_legacy(action,p);end if;
 insert into e34_private.audit_events(actor_id,action,table_name,record_id,metadata) values(auth.uid(),'sponsor:'||action,'sponsorships',coalesce(p->>'id','site'),jsonb_build_object('reason',left(p->>'reason',2000)));
 return jsonb_build_object('saved',true);
end $$;

create function public.record_recognition_event(target_campaign uuid,event_name text,context jsonb,event_token uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare slot text;day_utc date=(now() at time zone 'UTC')::date;metric text;begin
 if event_name is null or event_name not in ('impression','click','profile_view','website_click','appointment_click','phone_click','build_view','model_open','share') or event_token is null then return false;end if;
 if auth.uid() is not null and (public.analytics_is_staff(auth.uid()) or exists(select 1 from e34_private.sponsorships where owner_user_id=auth.uid() and id=(select sponsorship_id from e34_private.advertising_campaigns where id=target_campaign))) then return false;end if;
 select x->>'slot' into slot from jsonb_array_elements(public.sponsor_recognition(context))x where x->>'id'=target_campaign::text;
 if slot is null then return false;end if;
 if event_name='profile_view' and slot<>'profile' or event_name in ('build_view','model_open') and slot<>'featured' then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended('sponsor-events',0));
 delete from e34_private.sponsorship_event_receipts where received_at<now()-interval '24 hours';
 if (select count(*) from e34_private.sponsorship_event_receipts)>=20000 or pg_database_size(current_database())>=448::bigint*1024*1024 then return false;end if;
 insert into e34_private.sponsorship_event_receipts(campaign_id,token,event_name) values(target_campaign,event_token,event_name) on conflict do nothing;
 if not found then return false;end if;
 metric=slot||':'||event_name;
 insert into e34_private.advertising_daily(campaign_id,day,impressions,clicks,recognition_metrics)
 values(target_campaign,day_utc,case when event_name='impression' then 1 else 0 end,case when event_name in ('click','website_click','appointment_click','phone_click') then 1 else 0 end,jsonb_build_object(metric,1))
 on conflict(campaign_id,day) do update set impressions=least(1000000000,advertising_daily.impressions+excluded.impressions),clicks=least(1000000000,advertising_daily.clicks+excluded.clicks),
 recognition_metrics=advertising_daily.recognition_metrics||jsonb_build_object(metric,least(1000000000,coalesce((advertising_daily.recognition_metrics->>metric)::bigint,0)+1));
 return true;
end $$;

revoke all on function e34_private.guard_sponsor_recognition(),e34_private.guard_recognition_campaign(),e34_private.recognition_context(jsonb) from public,anon,authenticated;
revoke all on function public.sponsor_admin(text,jsonb),public.sponsor_recognition(jsonb),public.record_recognition_event(uuid,text,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.sponsor_admin(text,jsonb) to authenticated;
grant execute on function public.sponsor_recognition(jsonb),public.record_recognition_event(uuid,text,jsonb,uuid) to anon,authenticated;
create or replace function public.sponsor_account() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid=e34_private.sponsor_member();begin
 return jsonb_build_object(
 'applications',coalesce((select jsonb_agg(to_jsonb(x)) from(select id,business_name,website_url,contact_name,contact_email,proposal,series,systems,status,response,sponsor_id,revision,created_at,updated_at from e34_private.sponsorship_applications where user_id=u order by created_at desc limit 30)x),'[]'),
 'sponsors',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'website_url',website_url,'status',status,'public_description',public_description,'contract_cents',contract_cents::text,'currency',currency,'billing_status',billing_status,'arrangement',arrangement,'billing_period',billing_period,'designation',designation,'recognition_status',recognition_status,'benefits',benefits)) from e34_private.sponsorships where owner_user_id=u),'[]'),
 'campaigns',coalesce((select jsonb_agg(to_jsonb(x)) from(select c.id,c.sponsorship_id,c.title,c.body,c.destination_url,c.starts_at,c.ends_at,c.status,c.targeting,c.sponsor_approved_at,c.updated_at,c.placement_id,c.recognition_slots from e34_private.advertising_campaigns c join e34_private.sponsorships s on s.id=c.sponsorship_id where s.owner_user_id=u and c.placement_id in ('reference_detail','sponsor_recognition') order by c.starts_at desc limit 200)x),'[]'),
 'daily',coalesce((select jsonb_agg(to_jsonb(x)) from(select d.* from e34_private.advertising_daily d join e34_private.advertising_campaigns c on c.id=d.campaign_id join e34_private.sponsorships s on s.id=c.sponsorship_id where s.owner_user_id=u and d.day>=(now() at time zone 'UTC')::date-89 order by d.day desc limit 10000)x),'[]'),
 'payment_totals',coalesce((select jsonb_agg(to_jsonb(x)) from(select p.currency,sum(p.amount_cents)::text as amount_cents from e34_private.sponsorship_payments p join e34_private.sponsorships s on s.id=p.sponsorship_id where s.owner_user_id=u group by p.currency)x),'[]'),
 'payment_count',(select count(*) from e34_private.sponsorship_payments p join e34_private.sponsorships s on s.id=p.sponsorship_id where s.owner_user_id=u),
 'payments',coalesce((select jsonb_agg(to_jsonb(x)) from(select p.sponsorship_id,p.external_reference,p.amount_cents::text,p.currency,p.received_on,p.received_time_zone from e34_private.sponsorship_payments p join e34_private.sponsorships s on s.id=p.sponsorship_id where s.owner_user_id=u order by p.received_on desc limit 200)x),'[]'));
end $$;
create or replace function e34_private.guard_sponsor_payment() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from e34_private.sponsorships where id=new.sponsorship_id and arrangement='complimentary') then raise exception 'Complimentary sponsors do not have payment receipts.';end if;
 if not exists(select 1 from pg_timezone_names where name=new.received_time_zone) then raise exception 'Choose a valid receipt timezone.';end if;
 if new.received_on>(now() at time zone new.received_time_zone)::date then raise exception 'A payment receipt cannot have a future date.';end if;
 if not exists(select 1 from e34_private.sponsorships where id=new.sponsorship_id and currency=new.currency) then raise exception 'Record the payment in the agreement currency.';end if;return new;
end $$;
commit;
