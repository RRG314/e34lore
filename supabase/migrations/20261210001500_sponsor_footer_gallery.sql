begin;
alter table e34_private.sponsorship_event_receipts add column recognition_slot text not null default ''
 check(recognition_slot in ('','home','footer','profile','build','featured','technical','directory'));
alter table e34_private.sponsorship_event_receipts drop constraint sponsorship_event_receipts_pkey;
alter table e34_private.sponsorship_event_receipts add primary key(campaign_id,token,event_name,recognition_slot);

create or replace function e34_private.recognition_context(context jsonb) returns text language plpgsql immutable set search_path='' as $$
declare page text=context->>'page';begin
 if jsonb_typeof(context)<>'object' or octet_length(context::text)>2000 or exists(select 1 from jsonb_object_keys(context) x where x not in ('page','series','systems')) then return null;end if;
 if context->>'series' not in ('e30','e34','e36') or coalesce(jsonb_typeof(context->'systems'),'array')<>'array' then return null;end if;
 if coalesce(jsonb_array_length(context->'systems'),0)>8 or exists(select 1 from jsonb_array_elements_text(context->'systems') x where x not in ('engine','cooling','brakes','suspension','body','drivetrain','climate','electrical')) then return null;end if;
 if page='/' or page ~ '^/e(30|34|36)/?$' then return 'home';end if;
 if page ~ '^/community/specialists/[a-z0-9-]{1,160}$' then return 'profile';end if;
 if page ~ '^/community/cars/demo/(custom-e92-335i|2002-turbo)$' then return 'featured';end if;
 if page ~ '^/community/(cars|specialists|topics(/[a-z0-9-]+)?|policies|[0-9a-f-]{36})$' then return 'footer';end if;
 if page='/sponsors' then return 'directory';end if;
 if page ~ '^/(e(30|34|36)/)?workshop$' then return 'build';end if;
 if page ~ '^/(e(30|34|36)/)?(repairs|guides|articles|encyclopedia|parts)(/[a-z0-9_-]+){0,2}/?$' then return 'technical';end if;
 if page ~ '^/(e(30|34|36)/)?(quick-reference|electrical|manual|roadmap|community|help|resources|library)/?$' then return 'footer';end if;
 return null;
end $$;

create or replace function public.sponsor_recognition(context jsonb default '{}') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare requested_slot text=e34_private.recognition_context(context);begin
 if requested_slot is null or not exists(select 1 from e34_private.commercial_settings where id='site' and sponsor_recognition_enabled)
 or not exists(select 1 from e34_private.advertising_placements where id='sponsor_recognition' and enabled) then return '[]';end if;
 return coalesce((with eligible as (
 select distinct on(s.id,placement.slot) c.id,s.id as sponsor_id,s.name,s.website_url,s.logo_url,s.public_description,s.business_slug,s.designation,s.founding_since,s.public_links,c.title,c.body,c.ends_at,placement.slot,
 coalesce((select jsonb_agg(jsonb_build_object('url',p->>'url','credit',p->>'credit','source',p->>'source')) from
  (select p from e34_private.specialist_businesses b cross join lateral jsonb_array_elements(coalesce(b.details->'photos','[]')) p
   where b.slug=s.business_slug and b.state='published'
   and e34_private.sponsor_public_host(b.details->>'website')=e34_private.sponsor_public_host(s.website_url) limit 6) media),'[]') as photos
 from e34_private.sponsorships s join e34_private.advertising_campaigns c on c.sponsorship_id=s.id
 cross join lateral (select distinct value as slot from unnest(array['footer',requested_slot]) value) placement
 where s.status='approved' and s.recognition_status='active' and s.branding_approved_at is not null
 and s.recognition_start<=(now() at time zone 'UTC')::date and (s.recognition_end is null or s.recognition_end>=(now() at time zone 'UTC')::date)
 and c.placement_id='sponsor_recognition' and c.status='active' and c.sponsor_approved_at is not null and c.starts_at<=now() and c.ends_at>now()
 and placement.slot=any(c.recognition_slots) and c.targeting->'series' ? (context->>'series')
 and (placement.slot not in ('profile','featured') or (placement.slot='profile' and split_part(context->>'page','/',4)=s.business_slug) or (placement.slot='featured' and s.public_links->'featured' ? split_part(context->>'page','/',5)))
 and (placement.slot not in ('technical','build') or exists(select 1 from jsonb_array_elements_text(c.targeting->'systems') t where context->'systems' ? t))
 order by s.id,placement.slot,c.priority desc,c.id), chosen as (select distinct sponsor_id,designation,name from eligible order by designation,name,sponsor_id limit 6)
 select jsonb_agg(to_jsonb(e) order by e.slot,e.designation,e.name,e.sponsor_id) from eligible e where e.sponsor_id in(select sponsor_id from chosen)),'[]');
end $$;

create function public.record_recognition_event(target_campaign uuid,event_name text,context jsonb,event_token uuid,placement_slot text) returns boolean language plpgsql security definer set search_path='' as $$
declare slot text;day_utc date=(now() at time zone 'UTC')::date;metric text;begin
 if event_name is null or event_name not in ('impression','click','profile_view','website_click','appointment_click','phone_click','build_view','model_open','share') or event_token is null then return false;end if;
 if auth.uid() is not null and (public.analytics_is_staff(auth.uid()) or exists(select 1 from e34_private.sponsorships where owner_user_id=auth.uid() and id=(select sponsorship_id from e34_private.advertising_campaigns where id=target_campaign))) then return false;end if;
 select x->>'slot' into slot from jsonb_array_elements(public.sponsor_recognition(context))x where x->>'id'=target_campaign::text and x->>'slot'=placement_slot;
 if slot is null then return false;end if;
 if event_name='profile_view' and slot<>'profile' or event_name in ('build_view','model_open') and slot<>'featured' then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended('sponsor-events',0));
 delete from e34_private.sponsorship_event_receipts where received_at<now()-interval '24 hours';
 if (select count(*) from e34_private.sponsorship_event_receipts)>=20000 or pg_database_size(current_database())>=448::bigint*1024*1024 then return false;end if;
 insert into e34_private.sponsorship_event_receipts(campaign_id,token,event_name,recognition_slot) values(target_campaign,event_token,event_name,slot) on conflict do nothing;
 if not found then return false;end if;
 metric=slot||':'||event_name;
 insert into e34_private.advertising_daily(campaign_id,day,impressions,clicks,recognition_metrics)
 values(target_campaign,day_utc,case when event_name='impression' then 1 else 0 end,case when event_name in ('click','website_click','appointment_click','phone_click') then 1 else 0 end,jsonb_build_object(metric,1))
 on conflict(campaign_id,day) do update set impressions=least(1000000000,advertising_daily.impressions+excluded.impressions),clicks=least(1000000000,advertising_daily.clicks+excluded.clicks),
 recognition_metrics=advertising_daily.recognition_metrics||jsonb_build_object(metric,least(1000000000,coalesce((advertising_daily.recognition_metrics->>metric)::bigint,0)+1));
 return true;
end $$;


create or replace function public.record_recognition_event(target_campaign uuid,event_name text,context jsonb,event_token uuid) returns boolean language sql security definer set search_path='' as $$
 select public.record_recognition_event(target_campaign,event_name,context,event_token,
  (select x->>'slot' from jsonb_array_elements(public.sponsor_recognition(context))x where x->>'id'=target_campaign::text order by (x->>'slot'='footer') limit 1));
$$;
revoke all on function public.record_recognition_event(uuid,text,jsonb,uuid,text) from public,anon,authenticated;
grant execute on function public.record_recognition_event(uuid,text,jsonb,uuid,text) to anon,authenticated;
update e34_private.specialist_businesses
 set details=details||jsonb_build_object('description','Forced Induction Motorsport is a European automotive specialist in Reisterstown, Maryland, working with BMW, Volkswagen, Audi and selected European models. The shop handles maintenance alongside full engine builds, turbo systems, performance tuning, suspension upgrades and drivetrain work. Its published customer builds include the single-turbo E92 335i featured on E34 Lore.'),
 checked_at='2026-12-09T00:00:00Z',updated_at=now()
 where slug='forced-induction-motorsport' and origin='business_website'
 and e34_private.sponsor_public_host(details->>'website')='www.fimotorsport.com';
commit;
