begin;
create table e34_private.analytics_member_state(singleton boolean primary key default true check(singleton),started_at timestamptz not null default now());
insert into e34_private.analytics_member_state values(true,now());
create table e34_private.analytics_member_choices(user_id uuid primary key references auth.users on delete cascade,enabled boolean not null default true);
create table e34_private.analytics_member_days(
 user_id uuid not null references auth.users on delete cascade,day date not null,
 first_seen timestamptz not null,last_seen timestamptz not null,last_view uuid not null,
 views integer not null check(views between 1 and 1000),sessions integer not null check(sessions between 1 and 1000),primary key(user_id,day)
);
create index analytics_member_day on e34_private.analytics_member_days(day);
alter table e34_private.analytics_member_state enable row level security;
alter table e34_private.analytics_member_choices enable row level security;
alter table e34_private.analytics_member_days enable row level security;
revoke all on e34_private.analytics_member_state,e34_private.analytics_member_choices,e34_private.analytics_member_days from public,anon,authenticated;
create function public.member_activity_choice(enabled boolean default null) returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid=e34_private.sponsor_member();begin
 if enabled is not null then
  insert into e34_private.analytics_member_choices(user_id,enabled) values(u,enabled) on conflict(user_id) do update set enabled=excluded.enabled;
  if not enabled then delete from e34_private.analytics_member_days where user_id=u;end if;
 end if;
 return coalesce((select c.enabled from e34_private.analytics_member_choices c where user_id=u),true);
end $$;
create function public.record_member_activity(view_id uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid=e34_private.sponsor_member();d date=(now() at time zone 'UTC')::date;prior timestamptz;begin
 if view_id is null or public.analytics_is_staff(u) or not public.member_activity_choice() then return false;end if;
 if not exists(select 1 from e34_private.analytics_config where singleton and enabled) then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended('member-activity:'||u::text,0));
 delete from e34_private.analytics_member_days where day<d-89;
 if pg_database_size(current_database())>=448::bigint*1024*1024 or (select pg_total_relation_size('e34_private.analytics_member_days'))>8::bigint*1024*1024 then return false;end if;
 select last_seen into prior from e34_private.analytics_member_days where user_id=u order by day desc limit 1;
 insert into e34_private.analytics_member_days(user_id,day,first_seen,last_seen,last_view,views,sessions)
 values(u,d,now(),now(),view_id,1,case when prior is null or prior<now()-interval '30 minutes' then 1 else 0 end)
 on conflict(user_id,day) do update set last_seen=now(),last_view=excluded.last_view,views=least(1000,analytics_member_days.views+1),sessions=least(1000,analytics_member_days.sessions+case when analytics_member_days.last_seen<now()-interval '30 minutes' then 1 else 0 end)
 where analytics_member_days.last_view<>excluded.last_view and analytics_member_days.last_seen<now()-interval '1 second';
 return found;
end $$;
-- A session crossing midnight continues; the following day's count can be zero.
alter table e34_private.analytics_member_days drop constraint analytics_member_days_sessions_check;
alter table e34_private.analytics_member_days add constraint analytics_member_days_sessions_check check(sessions between 0 and 1000);
create function e34_private.member_activity_report(first_day date,last_day date) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare started timestamptz;begin
 if not e34_private.commercial_admin() then raise exception 'Administrator and authenticator required' using errcode='42501';end if;
 if first_day is null or last_day is null or first_day>last_day or first_day<(now() at time zone 'UTC')::date-89 or last_day>(now() at time zone 'UTC')::date then raise exception 'Choose up to 90 retained UTC days';end if;
 select started_at into started from e34_private.analytics_member_state where singleton;
 return jsonb_build_object('started_at',started,'active_members',(select count(distinct user_id) from e34_private.analytics_member_days where day between first_day and last_day),'sessions',coalesce((select sum(sessions) from e34_private.analytics_member_days where day between first_day and last_day),0),
 'daily',coalesce((select jsonb_agg(to_jsonb(x) order by x.day) from(select day,count(*) members,sum(sessions) sessions,sum(views) views from e34_private.analytics_member_days where day between first_day and last_day group by day)x),'[]'),
 'retention',coalesce((select jsonb_agg(to_jsonb(x) order by x.day) from(
  select n.day,count(u.id) eligible,case when count(u.id)>=5 then count(u.id) filter(where exists(select 1 from e34_private.analytics_member_days a where a.user_id=u.id and a.day=(u.email_confirmed_at at time zone 'UTC')::date+n.day)) end returned,
  case when count(u.id)>=5 then round(100.0*count(u.id) filter(where exists(select 1 from e34_private.analytics_member_days a where a.user_id=u.id and a.day=(u.email_confirmed_at at time zone 'UTC')::date+n.day))/count(u.id),1) end rate
  from (values(1),(7),(28))n(day) left join auth.users u on u.email_confirmed_at>=first_day::timestamp at time zone 'UTC' and u.email_confirmed_at<(last_day+1)::timestamp at time zone 'UTC'
  and u.email_confirmed_at is not null and u.deleted_at is null and not coalesce(u.is_anonymous,false) and not public.analytics_is_staff(u.id)
  and not exists(select 1 from e34_private.analytics_member_choices c where c.user_id=u.id and not c.enabled)
  and (u.email_confirmed_at at time zone 'UTC')::date+n.day>(started at time zone 'UTC')::date
  and exists(select 1 from e34_private.analytics_periods p where p.started_at<=(((u.email_confirmed_at at time zone 'UTC')::date+n.day)::timestamp at time zone 'UTC') and coalesce(p.ended_at,now())>=(((u.email_confirmed_at at time zone 'UTC')::date+n.day+1)::timestamp at time zone 'UTC'))
  and (u.email_confirmed_at at time zone 'UTC')::date+n.day<least(last_day+1,(now() at time zone 'UTC')::date)
  group by n.day)x),'[]'));
end $$;
create or replace function public.audience_report(first_day date,last_day date) returns jsonb language sql stable security invoker set search_path='' as $$
 select e34_private.audience_report(first_day,last_day)||jsonb_build_object('member_activity',e34_private.member_activity_report(first_day,last_day));
$$;
revoke all on function public.member_activity_choice(boolean),public.record_member_activity(uuid),e34_private.member_activity_report(date,date) from public,anon;
grant execute on function public.member_activity_choice(boolean),public.record_member_activity(uuid),e34_private.member_activity_report(date,date) to authenticated;
create function public.member_activity_export() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid=e34_private.sponsor_member();begin
 return jsonb_build_object('enabled',coalesce((select enabled from e34_private.analytics_member_choices where user_id=u),true),'days',coalesce((select jsonb_agg(to_jsonb(x) order by x.day) from(select day,first_seen,last_seen,views,sessions from e34_private.analytics_member_days where user_id=u)x),'[]'));
end $$;
revoke all on function public.member_activity_export() from public,anon;
grant execute on function public.member_activity_export() to authenticated;
select cron.schedule('e34-member-activity-retention','25 3 * * *',$job$delete from e34_private.analytics_member_days where day<(now()at time zone 'UTC')::date-89;$job$);
commit;
