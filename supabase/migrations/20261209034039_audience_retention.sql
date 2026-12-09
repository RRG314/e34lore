-- Reports reuse retained observations; no new visitor identifier or collector.
-- Data API safe-update checks also apply inside privileged RPCs.
do $$declare definition text; name text; begin
 foreach name in array array['public.analytics_forget(uuid)','e34_private.analytics_maintain()'] loop
  definition:=pg_get_functiondef(name::regprocedure);
  definition:=replace(definition,'delete from e34_private.analytics_daily;','delete from e34_private.analytics_daily where day is not null;');
  execute definition;
 end loop;
end$$;
create or replace function public.analytics_is_staff(target_user uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from e34_private.staff_roles where user_id=target_user)
 or exists(select 1 from auth.users where id=target_user and
  (raw_app_meta_data->>'e34_test_account'='true' or email like '%+e34-test-%@%'));
$$;
revoke all on function public.analytics_is_staff(uuid) from public,anon,authenticated;
grant execute on function public.analytics_is_staff(uuid) to service_role;

create function e34_private.audience_report(first_day date,last_day date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare a timestamptz; b timestamptz; complete_before date; result jsonb;
begin
 if not e34_private.commercial_admin() then raise exception 'Administrator and authenticator required' using errcode='42501'; end if;
 if first_day is null or last_day is null or first_day>last_day
 or first_day<(statement_timestamp() at time zone 'UTC')::date-89
 or last_day>(statement_timestamp() at time zone 'UTC')::date then
  raise exception 'Choose up to 90 retained UTC days' using errcode='22023';
 end if;
 a:=first_day::timestamp at time zone 'UTC';
 b:=least((last_day+1)::timestamp at time zone 'UTC',statement_timestamp());
 complete_before:=least(last_day+1,(statement_timestamp() at time zone 'UTC')::date);
 with external_members as (
  select id,created_at,email_confirmed_at from auth.users u
  where deleted_at is null and not coalesce(is_anonymous,false) and not public.analytics_is_staff(u.id)
 ), cohort as (
  select id,(first_seen at time zone 'UTC')::date enrolled from e34_private.analytics_visitors
  where first_seen>=a and first_seen<b
 ), eligible as (
  select c.id,c.enrolled,d.day from cohort c cross join (values(1),(7),(28)) d(day)
  where c.enrolled+d.day<complete_before and exists(
   select 1 from e34_private.analytics_periods p
   where p.started_at<=((c.enrolled+d.day)::timestamp at time zone 'UTC')
   and coalesce(p.ended_at,statement_timestamp())>=((c.enrolled+d.day+1)::timestamp at time zone 'UTC')
  )
 ), outcomes as (
  select e.day,e.id,exists(select 1 from e34_private.analytics_sessions s
   join e34_private.analytics_pages p on p.session_id=s.id where s.visitor=e.id
   and p.viewed_at>=((e.enrolled+e.day)::timestamp at time zone 'UTC')
   and p.viewed_at<((e.enrolled+e.day+1)::timestamp at time zone 'UTC')) as returned
  from eligible e
 ), retention as (
  select d.day,count(o.id)::integer eligible,
   case when count(o.id)>=5 then count(o.id)filter(where o.returned)::integer end returned,
   case when count(o.id)>=5 then round(100.0*count(o.id)filter(where o.returned)/count(o.id),1) end rate
  from (values(1),(7),(28))d(day) left join outcomes o using(day) group by d.day
 )
 select jsonb_build_object(
  'as_of',b,'complete_before',complete_before,'minimum_cohort',5,
  'health',jsonb_build_object(
   'enabled',(select enabled from e34_private.analytics_config where singleton),
   'collection_started',(select min(started_at) from e34_private.analytics_periods),
   'latest_page',(select max(viewed_at) from e34_private.analytics_pages),
   'pages_7d',(select count(*) from e34_private.analytics_pages where viewed_at>=statement_timestamp()-interval '7 days'),
   'accepted_7d',coalesce((select sum(accepted) from e34_private.analytics_quality where day>=(statement_timestamp() at time zone 'UTC')::date-6),0),
   'dropped_7d',coalesce((select sum(dropped) from e34_private.analytics_quality where day>=(statement_timestamp() at time zone 'UTC')::date-6),0)
  ),
  'members',jsonb_build_object(
   'registered',(select count(*) from external_members),
   'confirmed',(select count(*) from external_members where email_confirmed_at is not null),
   'registrations',(select count(*) from external_members where created_at>=a and created_at<b),
   'confirmations',(select count(*) from external_members where email_confirmed_at>=a and email_confirmed_at<b),
   'cars',(select count(*) from public.owned_vehicles v join external_members m on m.id=v.user_id),
   'owners_with_cars',(select count(distinct v.user_id) from public.owned_vehicles v join external_members m on m.id=v.user_id),
   'service_records',(select count(*) from public.service_records v join external_members m on m.id=v.user_id)
  ),
  'signup_weeks',coalesce((select jsonb_agg(to_jsonb(x) order by x.week) from (
   select date_trunc('week',created_at at time zone 'UTC')::date week,count(*) registrations,
   count(*)filter(where email_confirmed_at is not null) confirmed
   from external_members where created_at>=a and created_at<b group by 1
  )x),'[]'::jsonb),
  'retention',(select jsonb_agg(to_jsonb(r) order by r.day) from retention r)
 ) into result;
 return result;
end$$;
revoke all on function e34_private.audience_report(date,date) from public,anon;
grant execute on function e34_private.audience_report(date,date) to authenticated;
create function public.audience_report(first_day date,last_day date) returns jsonb
language sql stable security invoker set search_path='' as $$ select e34_private.audience_report(first_day,last_day); $$;
revoke all on function public.audience_report(date,date) from public,anon;
grant execute on function public.audience_report(date,date) to authenticated;
