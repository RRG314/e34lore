begin;

create or replace function e34_private.specialist_public(business uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',b.id,'slug',b.slug,'name',b.name,'city',b.city,'region',b.region,'country',b.country,
 'latitude',b.latitude,'longitude',b.longitude,'details',b.details||jsonb_build_object('photos',(select coalesce(jsonb_agg(p),'[]'::jsonb) from (select p from jsonb_array_elements(coalesce(b.details->'photos','[]'::jsonb)) p limit 6) summary_photos)),'origin',b.origin,'state',b.state,
 'canonical_slug',(select slug from e34_private.specialist_businesses where id=b.merged_into),
 'featured_radius_km',b.featured_radius_km,'owner_verified',exists(select 1 from e34_private.specialist_owners o where o.business_id=b.id),'checked_at',b.checked_at,'updated_at',b.updated_at,
 'experience_chassis',(select coalesce(jsonb_agg(distinct c),'[]') from e34_private.specialist_experiences e cross join unnest(e.chassis)c where e.business_id=b.id and e.visible and e.reply_to is null and e.connection='customer'),
 'experience_engines',(select coalesce(jsonb_agg(distinct c),'[]') from e34_private.specialist_experiences e cross join unnest(e.engines)c where e.business_id=b.id and e.visible and e.reply_to is null and e.connection='customer'),
 'experience_services',(select coalesce(jsonb_agg(distinct s),'[]') from e34_private.specialist_experiences e cross join unnest(e.services)s where e.business_id=b.id and e.visible and e.reply_to is null and e.connection='customer'))||e34_private.specialist_rating_summary(b.id)
 from e34_private.specialist_businesses b where b.id=business;
$$;

create or replace function public.sponsor_recognition(context jsonb default '{}') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare requested_slot text=e34_private.recognition_context(context);begin
 if requested_slot is null or not exists(select 1 from e34_private.commercial_settings where id='site' and sponsor_recognition_enabled)
 or not exists(select 1 from e34_private.advertising_placements where id='sponsor_recognition' and enabled) then return '[]';end if;
 return coalesce((with eligible as (
 select distinct on(s.id,placement.slot) c.id,s.id as sponsor_id,s.name,s.website_url,s.logo_url,s.public_description,s.business_slug,s.designation,s.founding_since,s.public_links,c.title,c.body,c.ends_at,placement.slot,
 coalesce((select jsonb_agg(jsonb_build_object('url',p->>'url','credit',p->>'credit','source',p->>'source','caption',coalesce(p->>'caption',''),'model_reference',p->>'model_reference')) from
  (select p from e34_private.specialist_businesses b cross join lateral jsonb_array_elements(coalesce(b.details->'photos','[]')) with ordinality as image(p,position)
   where b.slug=s.business_slug and b.state='published'
   and e34_private.sponsor_public_host(b.details->>'website')=e34_private.sponsor_public_host(s.website_url)
   order by case when s.public_links->'featured' ? (p->>'model_reference') then 0 else 1 end,position limit 6) media),'[]') as photos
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


create function public.specialist_gallery(target_slug text) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce((select jsonb_agg(jsonb_build_object('url',p->>'url','credit',p->>'credit','source',coalesce(p->>'source',''),'caption',coalesce(p->>'caption',''),'model_reference',p->>'model_reference'))
 from (select p from e34_private.specialist_businesses b cross join lateral jsonb_array_elements(coalesce(b.details->'photos','[]'::jsonb)) p
 where b.slug=target_slug and b.state='published' and target_slug ~ '^[a-z0-9][a-z0-9-]{0,159}$' limit 12) photos),'[]'::jsonb);
$$;
revoke all on function public.specialist_gallery(text) from public,anon,authenticated;
grant execute on function public.specialist_gallery(text) to anon,authenticated;

commit;
