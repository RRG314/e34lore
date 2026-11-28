begin;

create table e34_private.data_capacity (
 id boolean primary key default true check(id),
 database_budget_bytes bigint not null check(database_budget_bytes>0),
 database_reserve_bytes bigint not null check(database_reserve_bytes>0 and database_reserve_bytes<database_budget_bytes),
 storage_budget_bytes bigint not null check(storage_budget_bytes>0)
);
insert into e34_private.data_capacity values(true,524288000,67108864,1073741824);
alter table e34_private.data_capacity enable row level security;
revoke all on e34_private.data_capacity from public,anon,authenticated;
grant select on e34_private.data_capacity to service_role;

create function e34_private.assert_catalog_capacity(additional_bytes bigint default 0) returns void
language plpgsql security invoker set search_path='' as $$
declare limits e34_private.data_capacity;used bigint;begin
 if additional_bytes<0 then raise exception 'Invalid catalog size estimate';end if;
 select * into strict limits from e34_private.data_capacity where id;
 used=pg_database_size(current_database());
 if used+additional_bytes>limits.database_budget_bytes-limits.database_reserve_bytes then
  raise exception 'Catalog import exceeds the database budget; % bytes available after the member-data reserve',greatest(0,limits.database_budget_bytes-limits.database_reserve_bytes-used) using errcode='54000';
 end if;
end $$;
revoke all on function e34_private.assert_catalog_capacity(bigint) from public,anon,authenticated;
grant execute on function e34_private.assert_catalog_capacity(bigint) to service_role;

CREATE OR REPLACE FUNCTION e34_private.owner_dashboard(search_text text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare output jsonb;
begin
 if not e34_private.has_role('moderator') or coalesce(auth.jwt()->>'aal','')<>'aal2' then raise exception 'Moderator permission and MFA required'; end if;
 if char_length(search_text)>120 then raise exception 'Search is too long'; end if;
 select jsonb_build_object(
 'counts',jsonb_build_object('members',e34_private.community_member_count(),'discussions',(select count(*) from public.threads where not hidden),'replies',(select count(*) from public.posts where not hidden),'shared_cars',(select count(*) from public.garage_showcases where published and not hidden),'pending_photos',(select count(*) from public.garage_photos where state='pending'),'open_reports',(select count(*) from public.reports where status='open'),'open_appeals',(select count(*) from public.community_appeals where status<>'resolved')),
 'usage',coalesce((select jsonb_agg(to_jsonb(x)) from(select day,area,opens from e34_private.usage_daily where day>=current_date-29 order by day,area)x),'[]'),
 'photos',coalesce((select jsonb_agg(to_jsonb(x)) from(select p.*,g.title as car_title,g.user_id as car_owner from public.garage_photos p join public.garage_showcases g on g.id=p.garage_id where p.state<>'approved' order by p.created_at limit 40)x),'[]'),
 'reports',coalesce((select jsonb_agg(to_jsonb(x)) from(select * from public.reports order by created_at desc limit 40)x),'[]'),
 'cars',coalesce((select jsonb_agg(to_jsonb(x)) from(select g.*,p.display_name from public.garage_showcases g left join public.profiles p on p.id=g.user_id where search_text='' or g.title ilike '%'||search_text||'%' or g.model_id ilike '%'||search_text||'%' order by g.created_at desc limit 40)x),'[]'),
 'threads',coalesce((select jsonb_agg(to_jsonb(x)) from(select t.id,t.title,t.hidden,t.locked,t.author_id,t.created_at,p.display_name from public.threads t left join public.profiles p on p.id=t.author_id where search_text='' or t.title ilike '%'||search_text||'%' order by t.created_at desc limit 40)x),'[]'),
 'members',coalesce((select jsonb_agg(to_jsonb(x)) from(select u.id,p.display_name,p.username,u.created_at,(p.id is not null) as has_profile from auth.users u left join public.profiles p on p.id=u.id where u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false) and (search_text='' or p.display_name ilike '%'||search_text||'%' or p.username ilike '%'||search_text||'%') order by u.created_at desc limit 40)x),'[]')
 ) into output;return output;
end$function$
;


create function e34_private.owner_data_status() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare limits e34_private.data_capacity;used bigint;begin
 if auth.uid() is null or not e34_private.has_role('moderator') or coalesce(auth.jwt()->>'aal','')<>'aal2' then
  raise exception 'Moderator permission and MFA required' using errcode='42501';
 end if;
 select * into strict limits from e34_private.data_capacity where id;
 used=pg_database_size(current_database());
 return jsonb_build_object(
  'generated_at',now(),
  'accounts',(select jsonb_build_object(
   'registered',count(*)filter(where not coalesce(is_anonymous,false)),
   'confirmed',count(*)filter(where email_confirmed_at is not null and not coalesce(is_anonymous,false)),
   'unconfirmed',count(*)filter(where email_confirmed_at is null and not coalesce(is_anonymous,false)),
   'guests',count(*)filter(where coalesce(is_anonymous,false)),
   'active_30d',count(*)filter(where last_sign_in_at>=now()-interval '30 days' and not coalesce(is_anonymous,false)),
   'community_profiles',(select count(*)from public.profiles p join auth.users u on u.id=p.id where u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)),
   'latest_signup',max(created_at)filter(where not coalesce(is_anonymous,false))
  )from auth.users),
  'signups',coalesce((select jsonb_agg(to_jsonb(d))from(
   select (created_at at time zone 'UTC')::date as day,count(*) as registered,
   count(*)filter(where email_confirmed_at is not null)as confirmed from auth.users
   where not coalesce(is_anonymous,false) and created_at>=now()-interval '30 days'
   group by 1 order by 1)d),'[]'::jsonb),
  'database',jsonb_build_object('bytes',used,'budget_bytes',limits.database_budget_bytes,
   'reserve_bytes',limits.database_reserve_bytes,'import_headroom_bytes',greatest(0,limits.database_budget_bytes-limits.database_reserve_bytes-used),
   'read_only',current_setting('default_transaction_read_only')='on',
   'tables',(select jsonb_agg(to_jsonb(t))from(
    select schemaname||'.'||relname as name,pg_total_relation_size(relid)as bytes,n_live_tup as estimated_rows
    from pg_stat_user_tables order by pg_total_relation_size(relid)desc limit 8)t)),
  'storage',jsonb_build_object('budget_bytes',limits.storage_budget_bytes,
   'buckets',coalesce((select jsonb_agg(to_jsonb(b))from(
    select bucket_id,count(*)as objects,coalesce(sum(case when metadata->>'size'~'^[0-9]+$' then (metadata->>'size')::bigint else 0 end),0)as bytes
    from storage.objects group by bucket_id order by bucket_id)b),'[]'::jsonb))
 );
end $$;
revoke all on function e34_private.owner_data_status() from public,anon,authenticated;
grant execute on function e34_private.owner_data_status() to authenticated;
create function public.owner_data_status() returns jsonb
language sql stable security invoker set search_path='' as $$select e34_private.owner_data_status();$$;
revoke all on function public.owner_data_status() from public,anon,authenticated;
grant execute on function public.owner_data_status() to authenticated;
notify pgrst,'reload schema';
commit;
