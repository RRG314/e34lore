begin;

create or replace function e34_private.specialist_details(input jsonb) returns jsonb language plpgsql immutable set search_path='' as $$
declare result jsonb; k text; a jsonb; photo jsonb;
begin
 if input is null or jsonb_typeof(input)<>'object' or octet_length(input::text)>12000 then raise exception 'Invalid business information';end if;
 if not e34_private.specialist_url(input->>'website') then raise exception 'Use a public business website';end if;
 result:=jsonb_build_object(
  'address',left(coalesce(input->>'address',''),300),'phone',left(coalesce(input->>'phone',''),60),
  'website',coalesce(input->>'website',''),'description',left(coalesce(input->>'description',''),2000),
  'hours',left(coalesce(input->>'hours',''),600),'business_type',case when input->>'business_type' in ('independent','dealership','mobile','supplier','salvage') then input->>'business_type' else 'unknown' end,
  'classic',coalesce(input->>'classic','false')='true');
 foreach k in array array['categories','services','manufacturers','chassis','engines','source_urls'] loop
  a:=coalesce(input->k,'[]');
  if jsonb_typeof(a)<>'array' then raise exception 'Business attributes must be lists';end if;
  if jsonb_array_length(a)>24 or exists(select 1 from jsonb_array_elements(a)v where jsonb_typeof(v)<>'string' or char_length(v#>>'{}')>600) then raise exception 'Invalid business attributes';end if;
  if k='source_urls' and exists(select 1 from jsonb_array_elements_text(a)v where not e34_private.specialist_url(v) or v='') then raise exception 'Use public source links';end if;
  if k<>'source_urls' and exists(select 1 from jsonb_array_elements_text(a)v where v !~ '^[A-Za-z0-9][A-Za-z0-9 ._-]{0,79}$') then raise exception 'Invalid capability identifier';end if;
  result:=result||jsonb_build_object(k,coalesce((select jsonb_agg(distinct v) from jsonb_array_elements_text(a)v),'[]'::jsonb));
 end loop;
 a:=coalesce(input->'photos','[]');
 if jsonb_typeof(a)<>'array' then raise exception 'Photo references must be a list';end if;
 if jsonb_array_length(a)>12 or octet_length(a::text)>6000 then raise exception 'Too many photo references';end if;
 for photo in select * from jsonb_array_elements(a) loop
  if jsonb_typeof(photo)<>'object' or not e34_private.specialist_url(photo->>'url') or coalesce(photo->>'url','') !~* '^https://[^?#]+\.(jpg|jpeg|png|webp)$'
   or char_length(trim(coalesce(photo->>'credit',''))) not between 1 and 180 or not e34_private.specialist_url(photo->>'source') then raise exception 'Use a public photograph with its owner credit';end if;
  if photo ? 'caption' and (jsonb_typeof(photo->'caption')<>'string' or char_length(photo->>'caption')>120) then raise exception 'Use a short photo caption';end if;
  if photo ? 'model_reference' and photo->'model_reference'<>'null'::jsonb and (jsonb_typeof(photo->'model_reference')<>'string' or photo->>'model_reference' not in ('custom-e92-335i','2002-turbo')) then raise exception 'Choose a registered featured model';end if;
 end loop;
 return result||jsonb_build_object('photos',coalesce((select jsonb_agg(jsonb_build_object('url',v->>'url','credit',v->>'credit','source',coalesce(v->>'source',''),'caption',coalesce(v->>'caption',''),'model_reference',v->>'model_reference')) from jsonb_array_elements(a)v),'[]'::jsonb));
end$$;

create or replace function public.sponsor_recognition(context jsonb default '{}') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare requested_slot text=e34_private.recognition_context(context);begin
 if requested_slot is null or not exists(select 1 from e34_private.commercial_settings where id='site' and sponsor_recognition_enabled)
 or not exists(select 1 from e34_private.advertising_placements where id='sponsor_recognition' and enabled) then return '[]';end if;
 return coalesce((with eligible as (
 select distinct on(s.id,placement.slot) c.id,s.id as sponsor_id,s.name,s.website_url,s.logo_url,s.public_description,s.business_slug,s.designation,s.founding_since,s.public_links,c.title,c.body,c.ends_at,placement.slot,
 coalesce((select jsonb_agg(jsonb_build_object('url',p->>'url','credit',p->>'credit','source',p->>'source','caption',coalesce(p->>'caption',''),'model_reference',p->>'model_reference')) from
  (select p from e34_private.specialist_businesses b cross join lateral jsonb_array_elements(coalesce(b.details->'photos','[]')) p
   where b.slug=s.business_slug and b.state='published'
   and e34_private.sponsor_public_host(b.details->>'website')=e34_private.sponsor_public_host(s.website_url) limit 12) media),'[]') as photos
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

commit;
