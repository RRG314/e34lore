create table e34_private.specialist_businesses (
 id uuid primary key default gen_random_uuid(),
 slug text not null unique check(slug ~ '^[a-z0-9][a-z0-9-]{1,119}$'),
 name text not null check(char_length(name) between 2 and 180),
 city text not null default '' check(char_length(city)<=120),
 region text not null default '' check(char_length(region)<=120),
 country text not null default '' check(char_length(country)<=80),
 latitude double precision check(latitude between -90 and 90),
 longitude double precision check(longitude between -180 and 180),
 details jsonb not null default '{}' check(jsonb_typeof(details)='object' and octet_length(details::text)<=16000),
 origin text not null check(origin in ('business_website','community','business_owner','openstreetmap')),
 state text not null default 'published' check(state in ('published','closed','merged')),
 merged_into uuid references e34_private.specialist_businesses,
 owner_verified_at timestamptz,
 featured_radius_km double precision check(featured_radius_km between 1 and 200),
 checked_at timestamptz,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 check((latitude is null)=(longitude is null)),
 check((state='merged')=(merged_into is not null)),check(merged_into is distinct from id)
);
create index specialist_location on e34_private.specialist_businesses(latitude,longitude) where state='published';
create index specialist_details on e34_private.specialist_businesses using gin(details jsonb_path_ops);
create table e34_private.specialist_submissions (
 id uuid primary key default gen_random_uuid(),
 author_id uuid not null references auth.users on delete cascade,
 business_id uuid references e34_private.specialist_businesses,
 kind text not null check(kind in ('business','experience','response','correction','claim','report')),
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=12000),
 request_id uuid not null,
 state text not null default 'pending' check(state in ('pending','approved','rejected')),
 reason text not null default '' check(char_length(reason)<=2000),
 created_at timestamptz not null default now(),reviewed_at timestamptz,
 reviewed_by uuid references auth.users on delete set null,
 unique(author_id,request_id)
);
create index specialist_submission_queue on e34_private.specialist_submissions(state,created_at,id);
create index specialist_submission_author on e34_private.specialist_submissions(author_id,created_at desc);
create index specialist_submission_business on e34_private.specialist_submissions(business_id);
create index specialist_submission_reviewer on e34_private.specialist_submissions(reviewed_by);
create table e34_private.specialist_experiences (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references e34_private.specialist_businesses,
 author_id uuid references auth.users on delete set null,
 submission_id uuid not null unique references e34_private.specialist_submissions on delete cascade,
 body text not null check(char_length(body) between 40 and 4000),
 title text not null default '' check(char_length(title)<=120),rating smallint check(rating between 1 and 5),
 reply_to uuid references e34_private.specialist_experiences on delete cascade,updated_at timestamptz not null default now(),
 chassis text[] not null default '{}',engines text[] not null default '{}',services text[] not null default '{}',
 service_date date,connection text not null default 'customer' check(connection in ('customer','owner','employee','incentive','other')),
 recommends boolean not null default false,visible boolean not null default true,
 photos jsonb not null default '[]',discussion_url text not null default '',
 created_at timestamptz not null default now()
);
create index specialist_experience_business on e34_private.specialist_experiences(business_id,created_at desc) where visible;
create index specialist_experience_author on e34_private.specialist_experiences(author_id);
create table e34_private.specialist_owners (
 business_id uuid not null references e34_private.specialist_businesses,
 user_id uuid not null references auth.users on delete cascade,
 verified_at timestamptz not null default now(),primary key(business_id,user_id)
);
create index specialist_owner_user on e34_private.specialist_owners(user_id);
create table e34_private.specialist_cache (
 key text primary key check(char_length(key)<=180),
 value jsonb not null check(octet_length(value::text)<=524288),
 expires_at timestamptz not null,updated_at timestamptz not null default now()
);
create index specialist_cache_expiry on e34_private.specialist_cache(expires_at);
create table e34_private.specialist_provider_limits (
 provider text primary key,day date not null default current_date,
 requests integer not null default 0,next_request_at timestamptz not null default now()
);
insert into e34_private.specialist_provider_limits(provider) values('geocode'),('places');
do $$declare t text;begin
 foreach t in array array['specialist_businesses','specialist_submissions','specialist_experiences','specialist_owners','specialist_cache','specialist_provider_limits'] loop
  execute format('alter table e34_private.%I enable row level security',t);
  execute format('revoke all on e34_private.%I from public,anon,authenticated',t);
 end loop;
end$$;

create function e34_private.specialist_url(value text) returns boolean language sql immutable set search_path='' as $$
 select coalesce(value,'')='' or (char_length(value)<=600
  and value ~ '^https?://[A-Za-z0-9][A-Za-z0-9.-]*\.[A-Za-z][A-Za-z0-9-]*([/?#][^[:space:]]*)?$'
  and value !~* '^https?://[^/]*\.(localhost|local|internal|invalid|test)([/?#]|$)');
$$;
create function e34_private.specialist_details(input jsonb) returns jsonb language plpgsql immutable set search_path='' as $$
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
 if jsonb_array_length(a)>6 or octet_length(a::text)>6000 then raise exception 'Too many photo references';end if;
 for photo in select * from jsonb_array_elements(a) loop
  if jsonb_typeof(photo)<>'object' or not e34_private.specialist_url(photo->>'url') or coalesce(photo->>'url','') !~* '^https://[^?#]+\.(jpg|jpeg|png|webp)$'
   or char_length(trim(coalesce(photo->>'credit',''))) not between 1 and 180 or not e34_private.specialist_url(photo->>'source') then raise exception 'Use a public photograph with its owner credit';end if;
 end loop;
 return result||jsonb_build_object('photos',coalesce((select jsonb_agg(jsonb_build_object('url',v->>'url','credit',v->>'credit','source',coalesce(v->>'source',''))) from jsonb_array_elements(a)v),'[]'::jsonb));
end$$;
create function e34_private.specialist_capacity() returns bigint language sql stable set search_path='' as $$
 select coalesce(sum(pg_catalog.pg_total_relation_size(c.oid)),0)::bigint
 from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
 where n.nspname='e34_private' and c.relkind='r' and c.relname like 'specialist_%';
$$;
create function e34_private.specialist_member() returns uuid language plpgsql stable security definer set search_path='' as $$
begin
 if not e34_private.scan_photo_session() then raise exception 'Sign in with a confirmed account to contribute' using errcode='42501';end if;
 perform e34_private.community_can_contribute(auth.uid());return auth.uid();
end$$;
create function e34_private.specialist_rating_summary(business uuid) returns jsonb language sql stable security definer set search_path='' as $$
 with current_reviews as (
  select distinct on(e.author_id) e.* from e34_private.specialist_experiences e
  where e.business_id=business and e.visible and e.reply_to is null and e.author_id is not null
  order by e.author_id,e.updated_at desc,e.created_at desc,e.id desc
 ), customers as (
  select * from current_reviews e where e.connection='customer' and not exists(select 1 from e34_private.specialist_owners o where o.business_id=business and o.user_id=e.author_id)
 )select jsonb_build_object('recommendations',count(*) filter(where recommends),'review_count',count(rating),'average_rating',round(avg(rating),1)) from customers;
$$;
create function e34_private.specialist_public(business uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',b.id,'slug',b.slug,'name',b.name,'city',b.city,'region',b.region,'country',b.country,
 'latitude',b.latitude,'longitude',b.longitude,'details',b.details,'origin',b.origin,'state',b.state,
 'canonical_slug',(select slug from e34_private.specialist_businesses where id=b.merged_into),
 'featured_radius_km',b.featured_radius_km,'owner_verified',exists(select 1 from e34_private.specialist_owners o where o.business_id=b.id),'checked_at',b.checked_at,'updated_at',b.updated_at,
 'experience_chassis',(select coalesce(jsonb_agg(distinct c),'[]') from e34_private.specialist_experiences e cross join unnest(e.chassis)c where e.business_id=b.id and e.visible and e.reply_to is null and e.connection='customer'),
 'experience_engines',(select coalesce(jsonb_agg(distinct c),'[]') from e34_private.specialist_experiences e cross join unnest(e.engines)c where e.business_id=b.id and e.visible and e.reply_to is null and e.connection='customer'),
 'experience_services',(select coalesce(jsonb_agg(distinct s),'[]') from e34_private.specialist_experiences e cross join unnest(e.services)s where e.business_id=b.id and e.visible and e.reply_to is null and e.connection='customer'))||e34_private.specialist_rating_summary(b.id)
 from e34_private.specialist_businesses b where b.id=business;
$$;
create function e34_private.specialist_search(filters jsonb) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare lat double precision;lon double precision;radius double precision;rows jsonb;more boolean;term text:=left(coalesce(filters->>'query',''),100);off integer;page_size integer;
begin
 if filters is null or jsonb_typeof(filters)<>'object' or octet_length(filters::text)>3000 then raise exception 'Search is too large';end if;
 lat:=(filters->>'latitude')::double precision;lon:=(filters->>'longitude')::double precision;
 radius:=coalesce((filters->>'radius_km')::double precision,40);
 if (lat is null)<>(lon is null) or lat not between -90 and 90 or lon not between -180 and 180 or radius not between 1 and 400 then raise exception 'Choose a valid location and radius';end if;
 off:=least(greatest(coalesce((filters->>'offset')::integer,0),0),1000);page_size:=least(greatest(coalesce((filters->>'limit')::integer,40),1),80);
 with nearby as (
  select b.id,case when lat is not null and b.latitude is not null then 6371.0088*2*asin(sqrt(least(1.0,power(sin(radians(b.latitude-lat)/2),2)+cos(radians(lat))*cos(radians(b.latitude))*power(sin(radians(b.longitude-lon)/2),2)))) end as distance
  from e34_private.specialist_businesses b
  where b.state='published' and (lat is null or b.latitude between lat-radius/110.0 and lat+radius/110.0)
   and (not (filters ? 'bounds') or (b.latitude between (filters->'bounds'->>'south')::double precision and (filters->'bounds'->>'north')::double precision and case when (filters->'bounds'->>'west')::double precision<=(filters->'bounds'->>'east')::double precision then b.longitude between (filters->'bounds'->>'west')::double precision and (filters->'bounds'->>'east')::double precision else b.longitude>=(filters->'bounds'->>'west')::double precision or b.longitude<=(filters->'bounds'->>'east')::double precision end))
   and (term='' or b.name||' '||b.city||' '||b.region||' '||b.country||' '||b.details::text ilike '%'||replace(replace(term,'%','\%'),'_','\_')||'%')
   and (coalesce(filters->>'category','')='' or b.details->'categories' ? (filters->>'category'))
   and (coalesce(filters->>'business_type','')='' or b.details->>'business_type'=filters->>'business_type')
   and (coalesce(filters->>'classic','false')<>'true' or b.details->>'classic'='true')
 ), projected as (
  select e34_private.specialist_public(id)||jsonb_build_object('distance_km',distance) as item,distance from nearby where lat is null or distance<=radius
 ), relevant as (
  select item,distance,
   (case when item->'experience_chassis' ? (filters->>'chassis') then 45 when item->'details'->'chassis' ? (filters->>'chassis') then 30 else 0 end
    +case when item->'experience_services' ? (filters->>'service') then 25 when item->'details'->'services' ? (filters->>'service') then 15 else 0 end
    +case when item->'experience_engines' ? (filters->>'engine') or item->'details'->'engines' ? (filters->>'engine') then 15 else 0 end
    +case when item->'details'->'manufacturers' ? coalesce(nullif(filters->>'manufacturer',''),'bmw') then 10 else 0 end
    +least((item->>'recommendations')::integer,10)*2
    +case when item->>'checked_at' is not null and (item->>'checked_at')::timestamptz>now()-interval '1 year' then 3 else 0 end
    -coalesce(distance,0)/10) as relevance
  from projected where
   (coalesce(filters->>'scope','nearby')<>'exact' or coalesce(filters->>'chassis','')='' or ((item->'experience_chassis')||(item->'details'->'chassis')) ? (filters->>'chassis'))
   and (coalesce(filters->>'scope','nearby')<>'bmw' or (item->>'origin'<>'openstreetmap' or item->>'checked_at' is not null) and item->'details'->'manufacturers' ? 'bmw' or jsonb_array_length((item->'experience_chassis')||(item->'details'->'chassis'))>0)
   and (coalesce(filters->>'scope','nearby')<>'european' or item->'details'->'manufacturers' ?| array['bmw','mini','mercedes-benz','audi','volkswagen','porsche','volvo','saab'] or jsonb_array_length((item->'experience_chassis')||(item->'details'->'chassis'))>0)
   and (coalesce(filters->>'service','')='' or ((item->'experience_services')||(item->'details'->'services')) ? (filters->>'service'))
   and (coalesce(filters->>'engine','')='' or ((item->'experience_engines')||(item->'details'->'engines')) ? (filters->>'engine'))
   and (coalesce(filters->>'manufacturer','')='' or coalesce(filters->>'scope','nearby')='nearby' or item->'details'->'manufacturers' ? (filters->>'manufacturer') or filters->>'manufacturer'='bmw' and jsonb_array_length((item->'experience_chassis')||(item->'details'->'chassis'))>0)
   and (coalesce(filters->>'recommended','false')<>'true' or (item->>'recommendations')::integer>0)
   and (coalesce(filters->>'owner_verified','false')<>'true' or item->>'owner_verified'='true')
   and (coalesce(filters->>'has_reviews','false')<>'true' or (item->>'review_count')::integer>0)
   and (coalesce((filters->>'minimum_rating')::numeric,0)=0 or (item->>'average_rating')::numeric>=(filters->>'minimum_rating')::numeric)
   and (coalesce(filters->>'has_website','false')<>'true' or coalesce(item->'details'->>'website','')<>'')
   and (coalesce(filters->>'has_phone','false')<>'true' or coalesce(item->'details'->>'phone','')<>'')
 ), shown as (
  select item from relevant order by
   case when item->'details'->>'business_type'='dealership' or item->'details'->'categories' ? 'dealership' then 1 else 0 end,
   case when (item->>'featured_radius_km')::double precision>=distance then 0
    when item->'details'->'manufacturers' ? 'bmw' or jsonb_array_length(item->'experience_chassis')>0 or item->'details'->'categories' ? 'bmw' then 1
    when item->'details'->'categories' ? 'european' or item->'details'->'manufacturers' ?| array['mini','mercedes-benz','audi','volkswagen','porsche','volvo','saab'] or item->>'name' ~* '(german|european|bavarian|bimmer|bmw)' then 2 else 3 end,
   case when filters->>'sort'='distance' then distance end nulls last,
   case when filters->>'sort'='recommendations' then (item->>'recommendations')::integer end desc nulls last,
   case when coalesce(filters->>'sort','relevance')='relevance' then relevance end desc nulls last,
   distance nulls last,item->>'name',item->>'id' limit page_size offset off
 )select coalesce(jsonb_agg(item),'[]'),(select count(*)>off+page_size from relevant) into rows,more from shown;
 return jsonb_build_object('businesses',rows,'offset',off,'limit',page_size,'has_more',more,'featured',(
  with candidates as (
   select e34_private.specialist_public(b.id)||jsonb_build_object('distance_km',6371.0088*2*asin(sqrt(least(1.0,power(sin(radians(b.latitude-lat)/2),2)+cos(radians(lat))*cos(radians(b.latitude))*power(sin(radians(b.longitude-lon)/2),2))))) item,
    b.details->>'business_type'='dealership' or b.details->'categories' ? 'dealership' as dealer
   from e34_private.specialist_businesses b where lat is not null and b.state='published' and b.latitude is not null
    and (b.featured_radius_km is not null or (b.details->>'business_type'='dealership' or b.details->'categories' ? 'dealership') and b.details->'manufacturers' ? coalesce(nullif(filters->>'manufacturer',''),'bmw'))
    and (coalesce(filters->>'business_type','')='' or b.details->>'business_type'=filters->>'business_type')
  ), local as (
   select *, (item->>'distance_km')::double precision distance from candidates
   where (item->>'distance_km')::double precision<=case when dealer then least(radius,80) else least(radius,coalesce((item->>'featured_radius_km')::double precision,0)) end
  ), independent as (select * from local where not dealer order by distance,item->>'name' limit 3),
  dealer as (select * from local where dealer order by distance,item->>'name' limit 1)
  select coalesce(jsonb_agg(item order by dealer,distance,item->>'name'),'[]') from (select * from independent union all select * from dealer)x
  ));
end$$;
create function e34_private.specialist_discussion(value text) returns text language plpgsql stable security definer set search_path='' as $$
declare path text:=split_part(split_part(value,'?',1),'#',1);ids text[];journal text;
begin
 if char_length(value)>600 then return '';end if;
 if path ~ '^https://(www\.)?e34lore\.com/(e30/|e34/|e36/)?community/[a-f0-9-]{36}$' and exists(select 1 from public.threads t where t.id::text=substring(path from '[a-f0-9-]{36}$') and not t.hidden) then return path;end if;
 ids:=regexp_match(path,'^https://(www\.)?e34lore\.com/garages/([a-f0-9-]{36})/([a-f0-9-]{36})$');
 if ids is not null and exists(select 1 from public.garage_showcases g where g.id::text=ids[3] and g.user_id::text=ids[2] and g.published and not g.hidden) then
  journal:=substring(value from '#journal-([a-f0-9-]{36})$');
  if journal is null or exists(select 1 from public.garage_journal_entries j where j.id::text=journal and j.garage_entry_id::text=ids[3] and j.published and not j.hidden) then return path||case when journal is not null then '#journal-'||journal else '' end;end if;
 end if;
 return '';
end$$;

create function e34_private.specialist_review_data(review e34_private.specialist_experiences) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',review.id,'title',review.title,'rating',review.rating,'body',review.body,'chassis',review.chassis,'engines',review.engines,'services',review.services,
  'service_date',review.service_date,'connection',review.connection,'recommends',review.recommends,'photos',review.photos,'discussion_url',e34_private.specialist_discussion(review.discussion_url),
  'created_at',review.created_at,'updated_at',review.updated_at,'author_name',coalesce((select coalesce(p.username,p.display_name) from public.profiles p where p.id=review.author_id),'Member'));
$$;
create function e34_private.specialist_profile(target_slug text,review_offset integer default 0,review_sort text default 'recent') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare b e34_private.specialist_businesses;result jsonb;reviews jsonb;off integer:=least(greatest(coalesce(review_offset,0),0),1000);
begin
 select * into b from e34_private.specialist_businesses where slug=target_slug;
 if not found then return null;end if;
 if review_sort not in ('recent','highest','lowest') then raise exception 'Choose a valid review order';end if;
 result:=e34_private.specialist_public(b.id);
 select coalesce(jsonb_agg(x.item),'[]') into reviews from (
  select e34_private.specialist_review_data(e)||jsonb_build_object('responses',(
   select coalesce(jsonb_agg(e34_private.specialist_review_data(r) order by r.created_at,r.id),'[]') from e34_private.specialist_experiences r where r.reply_to=e.id and r.business_id=b.id and r.visible
  )) item from e34_private.specialist_experiences e where e.business_id=b.id and e.visible and e.reply_to is null
  order by case when review_sort='highest' then e.rating end desc nulls last,case when review_sort='lowest' then e.rating end nulls last,e.updated_at desc,e.id desc limit 25 offset off
 )x;
 return result||jsonb_build_object('experiences',reviews,'review_offset',off,'review_sort',review_sort,'review_has_more',
  (select count(*)>off+25 from e34_private.specialist_experiences e where e.business_id=b.id and e.visible and e.reply_to is null));
end$$;

create function e34_private.specialist_submit(submission_kind text,target_business uuid,submission jsonb,client_request uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=e34_private.specialist_member();existing e34_private.specialist_submissions;result uuid;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text,320));
 select * into existing from e34_private.specialist_submissions where author_id=actor and request_id=client_request;
 if found then
  if existing.kind<>submission_kind or existing.business_id is distinct from target_business or existing.payload<>submission then raise exception 'This request was already used for different information';end if;
  return existing.id;
 end if;
 if submission_kind is null or submission_kind not in ('business','experience','response','correction','claim','report') or client_request is null or jsonb_typeof(submission)<>'object' or octet_length(submission::text)>12000 then raise exception 'Invalid contribution';end if;
 if submission_kind<>'business' and not exists(select 1 from e34_private.specialist_businesses where id=target_business and state<>'merged') then raise exception 'Choose an existing business';end if;
 if submission_kind in ('business','correction') and coalesce(submission->>'facts_license','')<>'ODbL-1.0' then raise exception 'Confirm the public business-fact sharing terms';end if;
 if submission_kind in ('business','experience','response') then perform e34_private.specialist_details(submission);end if;
 if submission_kind='correction' then perform e34_private.specialist_details(coalesce(submission->'changes','{}'));end if;
 if submission_kind in ('experience','response') and char_length(trim(coalesce(submission->>'body',''))) not between 40 and 4000 then raise exception 'Describe your experience in 40 to 4000 characters';end if;
 if submission_kind='experience' and nullif(submission->>'service_date','')::date>current_date then raise exception 'Use an approximate past service date';end if;
 if submission_kind='business' and (char_length(trim(coalesce(submission->>'name','')))<2 or char_length(trim(coalesce(submission->>'city','')))<2) then raise exception 'Add the business name and location';end if;
 if submission_kind='experience' and (char_length(trim(coalesce(submission->>'body',''))) not between 40 and 4000 or coalesce(submission->>'connection','') not in ('customer','owner','employee','incentive','other')) then raise exception 'Describe the work and your connection to the business';end if;
 if submission_kind in ('report','correction','claim') and char_length(trim(coalesce(submission->>'body','')))<20 then raise exception 'Add the details needed to review this request';end if;
 if submission_kind='business' and ((submission->>'latitude')::double precision is null or (submission->>'longitude')::double precision is null) then raise exception 'Choose the business map location before submitting';end if;
 if submission_kind='experience' then
  if exists(select 1 from e34_private.specialist_owners where business_id=target_business and user_id=actor) then raise exception 'Use the business-response control to reply to a customer review';end if;
  if char_length(trim(coalesce(submission->>'title',''))) not between 4 and 120 then raise exception 'Add a review title';end if;
  if submission->>'connection'='customer' and (coalesce((submission->>'rating')::integer,0) not between 1 and 5 or coalesce(submission->>'first_hand','false')<>'true') then raise exception 'Choose a rating and confirm this is your own experience';end if;
 end if;
 if submission_kind='response' and (not exists(select 1 from e34_private.specialist_owners where business_id=target_business and user_id=actor)
  or not exists(select 1 from e34_private.specialist_experiences where id=(submission->>'review_id')::uuid and business_id=target_business and visible and reply_to is null)) then raise exception 'Only a verified business owner can respond to this review' using errcode='42501';end if;
 if submission_kind in ('experience','response') and exists(select 1 from e34_private.specialist_submissions where author_id=actor and business_id=target_business and state='pending' and kind=submission_kind and (submission_kind='experience' or payload->>'review_id'=submission->>'review_id')) then raise exception 'Your submission is awaiting review. Cancel it from your profile before sending another';end if;
 if submission_kind='report' and submission ? 'review_id' and not exists(select 1 from e34_private.specialist_experiences where id=(submission->>'review_id')::uuid and business_id=target_business) then raise exception 'Choose a review from this business';end if;
 if (select count(*) from e34_private.specialist_submissions where author_id=actor and created_at>now()-interval '1 hour')>=6 then raise exception 'Please wait before submitting more directory contributions';end if;
 if e34_private.specialist_capacity()>32*1024*1024 or pg_catalog.pg_database_size(current_database())>448*1024*1024 then raise exception 'New directory contributions are temporarily paused. Existing listings remain available';end if;
 insert into e34_private.specialist_submissions(author_id,business_id,kind,payload,request_id) values(actor,target_business,submission_kind,submission,client_request) returning id into result;
 return result;
end$$;
create function e34_private.specialist_queue() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not e34_private.has_role('moderator') then raise exception 'Moderator access and MFA required' using errcode='42501';end if;
 return jsonb_build_object('submissions',(select coalesce(jsonb_agg(x),'[]') from(
  select s.*,b.name as business_name from e34_private.specialist_submissions s left join e34_private.specialist_businesses b on b.id=s.business_id
  where s.state='pending' order by s.created_at,s.id limit 100)x),
 'experiences',(select coalesce(jsonb_agg(x),'[]') from(select e.id,e.business_id,b.name as business_name,e.body,e.visible,e.connection,e.created_at from e34_private.specialist_experiences e join e34_private.specialist_businesses b on b.id=e.business_id order by e.created_at desc limit 100)x),
 'businesses',(select coalesce(jsonb_agg(e34_private.specialist_public(b.id)),'[]') from (select id from e34_private.specialist_businesses where state<>'merged' order by updated_at desc limit 200)b),
 'history',(select coalesce(jsonb_agg(x),'[]') from(select id,action,created_at,metadata from e34_private.audit_events where action like 'specialist_%' order by created_at desc,id desc limit 30)x),
 'storage_bytes',e34_private.specialist_capacity(),'storage_budget',32*1024*1024,
 'provider_usage',(select jsonb_agg(jsonb_build_object('provider',provider,'day',day,'requests',requests)) from e34_private.specialist_provider_limits));
end$$;
create function e34_private.specialist_review(submission_id uuid,decision text,existing_business uuid,review_reason text) returns uuid language plpgsql security definer set search_path='' as $$
declare s e34_private.specialist_submissions;b uuid;data jsonb;lat double precision;lon double precision;existing_review uuid;parent_review uuid;
begin
 if not e34_private.has_role('moderator') then raise exception 'Moderator access and MFA required' using errcode='42501';end if;
 if decision is null or decision not in ('approve','reject') or review_reason is null or char_length(trim(review_reason)) not between 10 and 2000 then raise exception 'Choose a decision and record its reason';end if;
 perform pg_catalog.pg_advisory_xact_lock(320,1);
 select * into s from e34_private.specialist_submissions where id=submission_id for update;
 if not found then raise exception 'Contribution not found';end if;
 if s.state<>'pending' then return s.business_id;end if;
 b:=case when s.kind='business' then existing_business else s.business_id end;data:=s.payload;
 if b is not null and not exists(select 1 from e34_private.specialist_businesses where id=b and state<>'merged') then raise exception 'Choose a current business record';end if;
 if decision='approve' then
  if s.kind='business' and b is null then
   lat:=nullif(data->>'latitude','')::double precision;lon:=nullif(data->>'longitude','')::double precision;
   insert into e34_private.specialist_businesses(slug,name,city,region,country,latitude,longitude,details,origin)
   values('business-'||replace(s.id::text,'-',''),trim(data->>'name'),left(coalesce(data->>'city',''),120),left(coalesce(data->>'region',''),120),left(coalesce(data->>'country',''),80),lat,lon,e34_private.specialist_details(data),'community') returning id into b;
  elsif s.kind in ('experience','response') then
   parent_review:=case when s.kind='response' then (data->>'review_id')::uuid end;
   if s.kind='response' and (not exists(select 1 from e34_private.specialist_owners where business_id=b and user_id=s.author_id) or not exists(select 1 from e34_private.specialist_experiences where id=parent_review and business_id=b and visible and reply_to is null)) then raise exception 'The business response no longer has an eligible author and review';end if;
   select id into existing_review from e34_private.specialist_experiences where business_id=b and author_id=s.author_id and reply_to is not distinct from parent_review order by updated_at desc,id desc limit 1 for update;
   if existing_review is null then
    insert into e34_private.specialist_experiences(business_id,author_id,submission_id,body,title,rating,reply_to,chassis,engines,services,service_date,connection,recommends,photos,discussion_url)
    values(b,s.author_id,s.id,trim(data->>'body'),case when s.kind='experience' then trim(data->>'title') else '' end,case when data->>'connection'='customer' and s.kind='experience' then (data->>'rating')::smallint end,parent_review,
     array(select jsonb_array_elements_text(coalesce(data->'chassis','[]'))),array(select jsonb_array_elements_text(coalesce(data->'engines','[]'))),array(select jsonb_array_elements_text(coalesce(data->'services','[]'))),nullif(data->>'service_date','')::date,case when s.kind='response' then 'owner' else data->>'connection' end,coalesce(data->>'recommends','false')='true',e34_private.specialist_details(data)->'photos',e34_private.specialist_discussion(data->>'discussion_url'));
   else
    update e34_private.specialist_experiences set submission_id=s.id,body=trim(data->>'body'),title=case when s.kind='experience' then trim(data->>'title') else '' end,
     rating=case when s.kind='experience' and data->>'connection'='customer' then (data->>'rating')::smallint end,chassis=array(select jsonb_array_elements_text(coalesce(data->'chassis','[]'))),engines=array(select jsonb_array_elements_text(coalesce(data->'engines','[]'))),services=array(select jsonb_array_elements_text(coalesce(data->'services','[]'))),service_date=nullif(data->>'service_date','')::date,connection=case when s.kind='response' then 'owner' else data->>'connection' end,recommends=coalesce(data->>'recommends','false')='true',photos=e34_private.specialist_details(data)->'photos',discussion_url=e34_private.specialist_discussion(data->>'discussion_url'),visible=true,updated_at=now() where id=existing_review;
   end if;
  elsif s.kind='claim' then
   insert into e34_private.specialist_owners(business_id,user_id) values(b,s.author_id) on conflict do nothing;
   update e34_private.specialist_businesses set owner_verified_at=now(),updated_at=now() where id=b;
  elsif s.kind='correction' then
   update e34_private.specialist_businesses set name=coalesce(nullif(data->'changes'->>'name',''),name),city=coalesce(data->'changes'->>'city',city),region=coalesce(data->'changes'->>'region',region),country=coalesce(data->'changes'->>'country',country),latitude=case when data->'changes' ? 'latitude' then nullif(data->'changes'->>'latitude','')::double precision else latitude end,longitude=case when data->'changes' ? 'longitude' then nullif(data->'changes'->>'longitude','')::double precision else longitude end,details=e34_private.specialist_details(details||coalesce(data->'changes','{}')||jsonb_build_object('source_urls',coalesce(details->'source_urls','[]')||case when coalesce(data->>'source_url','')<>'' then jsonb_build_array(data->>'source_url') else '[]'::jsonb end)),origin=case when exists(select 1 from e34_private.specialist_owners where business_id=b and user_id=s.author_id) then 'business_owner' when origin='openstreetmap' then 'community' else origin end,updated_at=now(),checked_at=now() where id=b;
  elsif s.kind='report' and data->>'issue'='abuse' and data ? 'review_id' then
   update e34_private.specialist_experiences set visible=false where id=(data->>'review_id')::uuid and business_id=b;
  elsif s.kind='report' and data->>'issue'='closed' then
   update e34_private.specialist_businesses set state='closed',updated_at=now() where id=b;
  end if;
 end if;
 update e34_private.specialist_submissions set state=case when decision='approve' then 'approved' else 'rejected' end,business_id=b,reason=review_reason,reviewed_at=now(),reviewed_by=auth.uid() where id=s.id;
 insert into e34_private.audit_events(actor_id,action,table_name,record_id,metadata) values(auth.uid(),'specialist_'||decision,'specialist_submissions',s.id::text,jsonb_build_object('reason',review_reason,'kind',s.kind,'business',b));
 return b;
end$$;
create function e34_private.specialist_merge(source_business uuid,destination_business uuid,merge_reason text) returns void language plpgsql security definer set search_path='' as $$
declare src jsonb;dst jsonb;k text;combined jsonb;
begin
 if not e34_private.has_role('moderator') then raise exception 'Moderator access and MFA required' using errcode='42501';end if;
 if source_business=destination_business or merge_reason is null or char_length(trim(merge_reason)) not between 10 and 2000 then raise exception 'Choose distinct businesses and record the reason';end if;
 perform pg_catalog.pg_advisory_xact_lock(320,1);
 if (select count(*) from e34_private.specialist_businesses where id in(source_business,destination_business) and state<>'merged')<>2 then raise exception 'Choose two current business records';end if;
 select details into src from e34_private.specialist_businesses where id=source_business;
 select details into dst from e34_private.specialist_businesses where id=destination_business;
 foreach k in array array['categories','services','manufacturers','chassis','engines','source_urls'] loop
  select coalesce(jsonb_agg(v),'[]') into combined from(select distinct value v from jsonb_array_elements_text(coalesce(dst->k,'[]')||coalesce(src->k,'[]')) order by value limit 24)x;
  dst:=dst||jsonb_build_object(k,combined);
 end loop;
 update e34_private.specialist_businesses set details=e34_private.specialist_details(dst) where id=destination_business;
 update e34_private.specialist_businesses dst set owner_verified_at=coalesce(dst.owner_verified_at,src.owner_verified_at),updated_at=now() from e34_private.specialist_businesses src where src.id=source_business and dst.id=destination_business;
 update e34_private.specialist_experiences set business_id=destination_business where business_id=source_business;
 update e34_private.specialist_submissions set business_id=destination_business where business_id=source_business;
 insert into e34_private.specialist_owners select destination_business,user_id,verified_at from e34_private.specialist_owners where business_id=source_business on conflict do nothing;
 update e34_private.specialist_businesses set state='merged',merged_into=destination_business,updated_at=now() where id=source_business;
 update e34_private.specialist_businesses set merged_into=destination_business where merged_into=source_business;
 insert into e34_private.audit_events(actor_id,action,table_name,record_id,metadata) values(auth.uid(),'specialist_merge','specialist_businesses',source_business::text,jsonb_build_object('destination',destination_business,'reason',merge_reason));
end$$;
create function e34_private.specialist_provider(operation text,payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare k text:=payload->>'key';p text:=payload->>'provider';today date:=(now() at time zone 'UTC')::date;row jsonb;b uuid;key_slug text;skipped integer:=0;limited boolean:=false;
begin
 if operation='cache_get' then return (select value from e34_private.specialist_cache where key=k and expires_at>now());end if;
 if operation='claim' then
  update e34_private.specialist_provider_limits set day=today,requests=case when day=today then requests+1 else 1 end,next_request_at=clock_timestamp()+interval '30 seconds'
   where provider=p and next_request_at<=now() and (day<>today or requests<case when p='geocode' then 400 else 200 end);
  return to_jsonb(found);
 end if;
 if operation='release' then
  update e34_private.specialist_provider_limits set next_request_at=clock_timestamp()+interval '1200 milliseconds' where provider=p;return 'true';
 end if;
 if operation='cache_put' then
  if octet_length((payload->'value')::text)>524288 then return 'false';end if;
  perform pg_catalog.pg_advisory_xact_lock(320,2);
  if e34_private.specialist_capacity()>32*1024*1024 or pg_catalog.pg_database_size(current_database())>448*1024*1024 then return 'false';end if;
  delete from e34_private.specialist_cache where expires_at<now();
  while (select coalesce(sum(octet_length(value::text)),0) from e34_private.specialist_cache)>7*1024*1024 loop
   delete from e34_private.specialist_cache where key=(select key from e34_private.specialist_cache order by updated_at limit 1);
  end loop;
  insert into e34_private.specialist_cache(key,value,expires_at) values(k,payload->'value',now()+make_interval(secs=>least(greatest(coalesce((payload->>'ttl')::integer,3600),60),2592000))) on conflict(key)do update set value=excluded.value,expires_at=excluded.expires_at,updated_at=now();
  return 'true';
 end if;
 if operation='import' then
  if jsonb_typeof(payload->'businesses')<>'array' or jsonb_array_length(payload->'businesses')>160 then raise exception 'Invalid discovery result';end if;
  perform pg_catalog.pg_advisory_xact_lock(320,2);
  for row in select * from jsonb_array_elements(payload->'businesses') loop
   begin
   key_slug:=row->>'slug';
   if key_slug !~ '^osm-(node|way|relation)-[0-9]{1,14}$' then raise exception 'Invalid OpenStreetMap identifier';end if;
   if e34_private.specialist_capacity()>24*1024*1024 or pg_catalog.pg_database_size(current_database())>448*1024*1024 then limited:=true;exit;end if;
   select id into b from e34_private.specialist_businesses where state<>'merged' and slug<>key_slug and details->'source_urls' ? (row->'details'->'source_urls'->>0) order by created_at limit 1;
   if b is not null then
    insert into e34_private.specialist_businesses(slug,name,city,region,country,latitude,longitude,details,origin,state,merged_into) values(key_slug,left(row->>'name',180),left(coalesce(row->>'city',''),120),left(coalesce(row->>'region',''),120),left(coalesce(row->>'country',''),80),(row->>'latitude')::double precision,(row->>'longitude')::double precision,e34_private.specialist_details(row->'details'),'openstreetmap','merged',b) on conflict(slug) do nothing;continue;
   end if;
   if e34_private.specialist_capacity()>24*1024*1024 or pg_catalog.pg_database_size(current_database())>448*1024*1024 then limited:=true;exit;end if;
   insert into e34_private.specialist_businesses(slug,name,city,region,country,latitude,longitude,details,origin)
   values(key_slug,left(row->>'name',180),left(coalesce(row->>'city',''),120),left(coalesce(row->>'region',''),120),left(coalesce(row->>'country',''),80),(row->>'latitude')::double precision,(row->>'longitude')::double precision,e34_private.specialist_details(row->'details'),'openstreetmap')
   on conflict(slug) do update set name=excluded.name,city=excluded.city,region=excluded.region,country=excluded.country,latitude=excluded.latitude,longitude=excluded.longitude,details=excluded.details,updated_at=now() where specialist_businesses.origin='openstreetmap' and specialist_businesses.checked_at is null and specialist_businesses.state='published' and (specialist_businesses.details is distinct from excluded.details or specialist_businesses.name is distinct from excluded.name or specialist_businesses.latitude is distinct from excluded.latitude or specialist_businesses.longitude is distinct from excluded.longitude);
   exception when check_violation or invalid_text_representation or invalid_parameter_value or sqlstate 'P0001' then skipped:=skipped+1;
   end;
  end loop;
  return jsonb_build_object('skipped',skipped,'limited',limited);
 end if;
 raise exception 'Unsupported directory provider operation';
end$$;

create function e34_private.specialist_manage(target_business uuid,changes jsonb,reason text) returns void language plpgsql security definer set search_path='' as $$
declare b e34_private.specialist_businesses; lat double precision;lon double precision;
begin
 if not e34_private.has_role('moderator') then raise exception 'Moderator access and MFA required' using errcode='42501';end if;
 if changes is null or jsonb_typeof(changes)<>'object' or reason is null or char_length(trim(reason)) not between 10 and 2000 then raise exception 'Record the change and its source or reason';end if;
 select * into b from e34_private.specialist_businesses where id=target_business and state<>'merged' for update;
 if not found then raise exception 'Business not found';end if;
 lat:=case when changes ? 'latitude' then nullif(changes->>'latitude','')::double precision else b.latitude end;
 lon:=case when changes ? 'longitude' then nullif(changes->>'longitude','')::double precision else b.longitude end;
 update e34_private.specialist_businesses set name=coalesce(nullif(trim(changes->>'name'),''),b.name),city=coalesce(changes->>'city',b.city),region=coalesce(changes->>'region',b.region),country=coalesce(changes->>'country',b.country),
  latitude=lat,longitude=lon,featured_radius_km=case when changes ? 'featured_radius_km' then nullif(changes->>'featured_radius_km','')::double precision else b.featured_radius_km end,state=case when changes->>'state' in ('published','closed') then changes->>'state' else b.state end,
  details=e34_private.specialist_details(b.details||coalesce(changes->'details','{}')),checked_at=now(),updated_at=now() where id=b.id;
 insert into e34_private.audit_events(actor_id,action,table_name,record_id,metadata) values(auth.uid(),'specialist_update','specialist_businesses',b.id::text,jsonb_build_object('reason',reason,'before',to_jsonb(b),'changes',changes));
end$$;
create function e34_private.specialist_experience_visibility(experience uuid,show boolean,reason text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not e34_private.has_role('moderator') then raise exception 'Moderator access and MFA required' using errcode='42501';end if;
 if show is null or reason is null or char_length(trim(reason)) not between 10 and 2000 then raise exception 'Record the moderation reason';end if;
 update e34_private.specialist_experiences set visible=show where id=experience;
 if not found then raise exception 'Experience not found';end if;
 insert into e34_private.audit_events(actor_id,action,table_name,record_id,metadata) values(auth.uid(),'specialist_experience_visibility','specialist_experiences',experience::text,jsonb_build_object('visible',show,'reason',reason));
end$$;
create function e34_private.specialist_my_review(target_business uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=e34_private.specialist_member();review e34_private.specialist_experiences;
begin
 select * into review from e34_private.specialist_experiences where business_id=target_business and author_id=actor and reply_to is null order by updated_at desc,id desc limit 1;
 return jsonb_build_object('review',case when review.id is not null then e34_private.specialist_review_data(review)||jsonb_build_object('visible',review.visible) else null end,
  'pending',exists(select 1 from e34_private.specialist_submissions where business_id=target_business and author_id=actor and state='pending' and kind='experience'),
  'pending_response_ids',(select coalesce(jsonb_agg(payload->>'review_id'),'[]') from e34_private.specialist_submissions where business_id=target_business and author_id=actor and state='pending' and kind='response'),
  'response_ids',(select coalesce(jsonb_agg(id),'[]') from e34_private.specialist_experiences where business_id=target_business and author_id=actor and visible and reply_to is not null),
  'owner_can_reply',exists(select 1 from e34_private.specialist_owners where business_id=target_business and user_id=actor));
end$$;
create function e34_private.specialist_withdraw(target_business uuid,content_id uuid default null,pending_only boolean default false) returns void language plpgsql security definer set search_path='' as $$
declare actor uuid:=e34_private.specialist_member();content e34_private.specialist_experiences;
begin
 perform pg_catalog.pg_advisory_xact_lock(320,1);
 if not pending_only then
  select * into content from e34_private.specialist_experiences where id=content_id and business_id=target_business and author_id=actor for update;
  if not found then raise exception 'Choose your own review or response' using errcode='42501';end if;
  update e34_private.specialist_experiences set visible=false,updated_at=now() where id=content.id;
 end if;
 update e34_private.specialist_submissions set state='rejected',reason='Withdrawn by its author',reviewed_at=now() where business_id=target_business and author_id=actor and state='pending' and (kind='experience' and (pending_only and content_id is null or not pending_only and content.reply_to is null) or kind='response' and payload->>'review_id'=case when pending_only then content_id::text else content.reply_to::text end);
 insert into e34_private.audit_events(actor_id,action,table_name,record_id,metadata) values(actor,'specialist_withdraw','specialist_experiences',content_id::text,jsonb_build_object('business',target_business,'pending_only',pending_only));
end$$;
create function public.specialist_my_review(target_business uuid) returns jsonb language sql stable security invoker set search_path='' as $$select e34_private.specialist_my_review(target_business)$$;
create function public.specialist_withdraw(target_business uuid,content_id uuid default null,pending_only boolean default false) returns void language sql security invoker set search_path='' as $$select e34_private.specialist_withdraw(target_business,content_id,pending_only)$$;
create function public.specialist_manage(target_business uuid,changes jsonb,reason text) returns void language sql security invoker set search_path='' as $$select e34_private.specialist_manage(target_business,changes,reason)$$;
create function public.specialist_experience_visibility(experience uuid,show boolean,reason text) returns void language sql security invoker set search_path='' as $$select e34_private.specialist_experience_visibility(experience,show,reason)$$;
create function e34_private.specialist_open_data(after_slug text default '') returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('license','https://opendatacommons.org/licenses/odbl/1-0/','attribution','© OpenStreetMap contributors',
  'records',coalesce(jsonb_agg(x),'[]'),'next_cursor',case when count(*)=100 then max(x.slug) else null end) from (
   select b.slug,b.name,b.city,b.region,b.country,b.latitude,b.longitude,b.state,
    b.details-'photos'-'description' as facts,b.updated_at
   from e34_private.specialist_businesses b where b.slug>left(coalesce(after_slug,''),120)
    and exists(select 1 from jsonb_array_elements_text(b.details->'source_urls')url where url like 'https://www.openstreetmap.org/%')
   order by b.slug limit 100
  )x;
$$;
create function public.specialist_open_data(after_slug text default '') returns jsonb language sql security invoker set search_path='' as $$select e34_private.specialist_open_data(after_slug)$$;
create function public.specialist_search(filters jsonb default '{}') returns jsonb language sql security invoker set search_path='' as $$select e34_private.specialist_search(filters)$$;
create function public.specialist_profile(target_slug text,review_offset integer default 0,review_sort text default 'recent') returns jsonb language sql security invoker set search_path='' as $$select e34_private.specialist_profile(target_slug,review_offset,review_sort)$$;
create function public.specialist_submit(submission_kind text,target_business uuid,submission jsonb,client_request uuid) returns uuid language sql security invoker set search_path='' as $$select e34_private.specialist_submit(submission_kind,target_business,submission,client_request)$$;
create function public.specialist_queue() returns jsonb language sql security invoker set search_path='' as $$select e34_private.specialist_queue()$$;
create function public.specialist_review(submission_id uuid,decision text,existing_business uuid,review_reason text) returns uuid language sql security invoker set search_path='' as $$select e34_private.specialist_review(submission_id,decision,existing_business,review_reason)$$;
create function public.specialist_merge(source_business uuid,destination_business uuid,merge_reason text) returns void language sql security invoker set search_path='' as $$select e34_private.specialist_merge(source_business,destination_business,merge_reason)$$;
create function public.specialist_provider(operation text,payload jsonb) returns jsonb language sql security invoker set search_path='' as $$select e34_private.specialist_provider(operation,payload)$$;
create function e34_private.specialist_my_submissions() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=e34_private.specialist_member();result jsonb;
begin
 select coalesce(jsonb_agg(x),'[]') into result from(select id,kind,state,reason,business_id,created_at,reviewed_at from e34_private.specialist_submissions where author_id=actor order by created_at desc limit 50)x;
 return result;
end$$;
create function public.specialist_my_submissions() returns jsonb language sql stable security invoker set search_path='' as $$select e34_private.specialist_my_submissions()$$;
do $$declare f record;begin
 for f in select n.nspname,p.proname,pg_catalog.pg_get_function_identity_arguments(p.oid) args from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace where n.nspname in('public','e34_private') and p.proname like 'specialist_%' loop
  execute format('revoke all on function %I.%I(%s) from public,anon,authenticated,service_role',f.nspname,f.proname,f.args);
  if f.proname in('specialist_search','specialist_profile','specialist_open_data') then execute format('grant execute on function %I.%I(%s) to anon,authenticated,service_role',f.nspname,f.proname,f.args);
  elsif f.proname in('specialist_submit','specialist_queue','specialist_review','specialist_merge','specialist_manage','specialist_experience_visibility','specialist_my_submissions','specialist_my_review','specialist_withdraw') then execute format('grant execute on function %I.%I(%s) to authenticated',f.nspname,f.proname,f.args);
  elsif f.proname='specialist_provider' then execute format('grant execute on function %I.%I(%s) to service_role',f.nspname,f.proname,f.args);
  end if;
 end loop;
end$$;

insert into e34_private.specialist_businesses(id,slug,name,city,region,country,latitude,longitude,details,origin,checked_at) values
 ('53500000-0000-4000-8000-000000000001','korman-autoworks','Korman Autoworks','Greensboro','North Carolina','United States',36.0284051,-79.8001731,
 e34_private.specialist_details('{"address":"2629 Randleman Road, Greensboro, NC 27406","phone":"+1 336 275 1494","website":"https://kormanautoworks.com/","description":"BMW servicing, restoration and engine, transmission and differential rebuilding.","categories":["bmw","repair","restoration","engine","transmission"],"services":["maintenance","restoration","engine","transmission"],"manufacturers":["bmw"],"classic":true,"business_type":"independent","source_urls":["https://kormanautoworks.com/contact-us/","https://kormanautoworks.com/restoration/","https://www.openstreetmap.org/node/13572835935"]}'),'business_website','2026-11-30'),
 ('53500000-0000-4000-8000-000000000002','munich-legends','Munich Legends','Chelwood Gate','East Sussex','United Kingdom',51.0547213,0.0169399,
 e34_private.specialist_details('{"address":"Ashdown Garage, Lewes Road, Chelwood Gate, East Sussex RH17 7DE","phone":"+44 1825 740456","website":"https://munichlegends.co.uk/","description":"Independent BMW servicing and restoration for everyday cars and classics.","categories":["bmw","repair","restoration"],"services":["maintenance","restoration"],"manufacturers":["bmw"],"classic":true,"business_type":"independent","source_urls":["https://munichlegends.co.uk/bmw-servicing-sussex/","https://munichlegends.co.uk/","https://www.openstreetmap.org/way/1079787383"]}'),'business_website','2026-11-30'),
 ('53500000-0000-4000-8000-000000000003','ziggys-bimmer-center','Ziggy’s Bimmer Center','Somerville','New Jersey','United States',null,null,
 e34_private.specialist_details('{"address":"32 US Highway 206 South, Somerville, NJ 08876","phone":"+1 908 575 2155","website":"https://www.ziggysbimmercenterllc.com/","description":"BMW maintenance, diagnostics, brake and suspension work.","categories":["bmw","repair","electrical"],"services":["maintenance","diagnostics","brakes","suspension"],"manufacturers":["bmw"],"business_type":"independent","source_urls":["https://www.ziggysbimmercenterllc.com/services"]}'),'business_website','2026-11-30');

insert into e34_private.specialist_businesses(id,slug,name,city,region,country,latitude,longitude,featured_radius_km,details,origin,checked_at) values
 ('53500000-0000-4000-8000-000000000004','revolution-motor-works','Revolution Motor Works','Finksburg','Maryland','United States',39.4906611,-76.878694,80,
 e34_private.specialist_details('{"address":"3306 Baltimore Boulevard, Finksburg, MD 21048","phone":"+1 410 833 2025","website":"https://revolutionmw.com/","description":"Independent import repair and maintenance in Finksburg. The business lists BMW diagnostics, electrical work, brakes, suspension and drivetrain services.","hours":"Mon–Fri 8:00 am–5:00 pm","categories":["bmw","european","repair","electrical","transmission"],"services":["maintenance","diagnostics","electrical","engine","transmission","brakes","suspension","steering","alignment","tyres","air-conditioning","cooling"],"manufacturers":["bmw","mini","mercedes-benz","audi","porsche","volkswagen","volvo"],"business_type":"independent","source_urls":["https://revolutionmw.com/contact/","https://revolutionmw.com/bmw-repair/","https://www.geoapify.com/","https://www.openstreetmap.org/copyright"]}'),'business_website','2026-11-30');

insert into e34_private.specialist_businesses(id,slug,name,city,region,country,latitude,longitude,featured_radius_km,details,origin,checked_at) values
 ('53500000-0000-4000-8000-000000000005','iag-performance','IAG Performance','Westminster','Maryland','United States',39.554732,-77.042392,80,e34_private.specialist_details('{"address": "1241 New Windsor Road, Westminster, MD 21158", "phone": "+1 410 840 3555", "website": "https://www.iagperformance.com/", "description": "Subaru engine building, machining and performance parts. IAG lists EJ20, EJ25 and FA20 engine assemblies and cylinder-head packages. Contact the business about in-person service; BMW experience has not been documented.", "categories": ["performance", "engine", "machine-shop", "parts"], "services": ["engine", "machining", "parts", "performance"], "manufacturers": ["subaru"], "business_type": "supplier", "source_urls": ["https://www.iagperformance.com/pages/about-iag", "https://www.iagperformance.com/pages/support", "https://www.geoapify.com/", "https://www.openstreetmap.org/copyright"]}'),'business_website','2026-11-30'),
 ('53500000-0000-4000-8000-000000000006','forced-induction-motorsport','Forced Induction Motorsport','Reisterstown','Maryland','United States',39.461031,-76.80338,80,e34_private.specialist_details('{"address": "12340 Owings Mills Boulevard, Suite 104, Reisterstown, MD 21136", "phone": "+1 410 429 4800", "website": "https://www.fimotorsport.com/", "description": "Independent European maintenance and performance workshop. Lists Volkswagen, Audi and BMW servicing, brake repairs, timing-chain and belt work, full engine builds, tuning, suspension upgrades and drivetrain work. Ask about support for your chassis and engine before booking.", "categories": ["repair", "bmw", "european", "engine", "performance"], "services": ["maintenance", "brakes", "engine", "performance", "suspension", "transmission"], "manufacturers": ["bmw", "audi", "volkswagen"], "business_type": "independent", "source_urls": ["https://www.fimotorsport.com/services", "https://www.geoapify.com/", "https://www.openstreetmap.org/copyright"]}'),'business_website','2026-11-30'),
 ('53500000-0000-4000-8000-000000000007','bmw-of-owings-mills','BMW of Owings Mills','Owings Mills','Maryland','United States',39.405683,-76.761762,80,e34_private.specialist_details('{"address": "9702 Reisterstown Road, Owings Mills, MD 21117", "phone": "+1 410 902 8700", "website": "https://www.bmwofowingsmills.com/service-department/", "description": "BMW dealership with service, parts and recall appointments. The service department lists routine maintenance and offers an online booking form and Ask a Tech service. Check availability of older-chassis work and parts directly with the department.", "hours": "Mon–Fri 7:00 am–6:00 pm; Sat 8:00 am–4:00 pm; Sun closed", "categories": ["dealership", "bmw", "repair", "parts"], "services": ["maintenance", "parts"], "manufacturers": ["bmw"], "business_type": "dealership", "source_urls": ["https://www.bmwofowingsmills.com/service-department/", "https://www.bmwofowingsmills.com/directions/", "https://www.geoapify.com/", "https://www.openstreetmap.org/copyright"]}'),'business_website','2026-11-30');
