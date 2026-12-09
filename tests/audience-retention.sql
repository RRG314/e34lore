begin;
create function pg_temp.assert_audience(ok boolean,label text)returns void language plpgsql as $$begin if ok is distinct from true then raise exception 'FAIL audience: %',label;end if;end$$;
insert into auth.users(id,email,email_confirmed_at)values
 ('a3400000-0000-4000-8000-000000000901','owner@example.invalid',now()),
 ('a3400000-0000-4000-8000-000000000902','person@example.invalid',now()),
 ('a3400000-0000-4000-8000-000000000903','person+e34-test-check@example.invalid',now());
insert into e34_private.staff_roles values('a3400000-0000-4000-8000-000000000901','admin');
insert into auth.sessions(id,user_id,aal)values('a3400000-0000-4000-9000-000000000901','a3400000-0000-4000-8000-000000000901','aal2');
insert into auth.mfa_factors(user_id,status)values('a3400000-0000-4000-8000-000000000901','verified');
select pg_temp.assert_audience(public.analytics_is_staff('a3400000-0000-4000-8000-000000000903'),'marked test visits excluded');
select pg_temp.assert_audience(not public.analytics_is_staff('a3400000-0000-4000-8000-000000000902'),'ordinary member remains eligible');
set local role anon;
do $$begin begin perform public.audience_report(current_date,current_date);raise exception 'should deny';exception when insufficient_privilege then null;end;end$$;
reset role;
select set_config('request.jwt.claims','{"sub":"a3400000-0000-4000-8000-000000000902","role":"authenticated","aal":"aal1"}',true);
set local role authenticated;
do $$begin begin perform public.audience_report(current_date,current_date);raise exception 'should deny';exception when insufficient_privilege then null;end;end$$;
reset role;
insert into e34_private.analytics_periods(started_at)values(date_trunc('day',now())-interval '40 days');
insert into e34_private.analytics_visitors
 select lpad(n::text,64,'0'),date_trunc('day',now())-interval '9 days',now() from generate_series(901,905)n;
insert into e34_private.analytics_sessions(id,visitor,started_at,last_seen,device,browser)
 select ('a3400000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,lpad(n::text,64,'0'),date_trunc('day',now())-interval '2 days',now(),'mobile','Safari' from generate_series(901,903)n;
insert into e34_private.analytics_pages(id,session_id,resource,viewed_at,search_enabled,performance_enabled)
 select ('a3400000-0000-4000-9000-'||lpad(n::text,12,'0'))::uuid,('a3400000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'/workshop',date_trunc('day',now())-interval '2 days',false,false from generate_series(901,903)n;
select set_config('request.jwt.claims','{"sub":"a3400000-0000-4000-8000-000000000901","session_id":"a3400000-0000-4000-9000-000000000901","role":"authenticated","aal":"aal2"}',true);
set local role authenticated;
select set_config('test.audience',public.audience_report((now()at time zone 'UTC')::date-10,(now()at time zone 'UTC')::date)::text,true);
reset role;
select pg_temp.assert_audience(current_setting('test.audience')::jsonb#>>'{retention,1,eligible}'='5','Day 7 denominator uses mature IDs');
select pg_temp.assert_audience(current_setting('test.audience')::jsonb#>>'{retention,1,returned}'='3','repeat pages do not duplicate a returned ID');
select pg_temp.assert_audience((current_setting('test.audience')::jsonb#>>'{retention,1,rate}')::numeric=60,'Day 7 percentage');
select pg_temp.assert_audience(current_setting('test.audience')::jsonb#>'{retention,2,rate}'='null'::jsonb,'unmatured cohort is unavailable, not zero');
select pg_temp.assert_audience(current_setting('test.audience') not like '%example.invalid%' and current_setting('test.audience') not like '%a3400000%' and current_setting('test.audience') not like '%hash_key%','aggregate report contains no identities');
delete from e34_private.analytics_visitors where id=lpad('905',64,'0');
select set_config('test.audience',public.audience_report((now()at time zone 'UTC')::date-10,(now()at time zone 'UTC')::date)::text,true);
select pg_temp.assert_audience(current_setting('test.audience')::jsonb#>'{retention,1,rate}'='null'::jsonb,'small cohorts have no reported rate');
update e34_private.analytics_periods set ended_at=date_trunc('day',now())-interval '3 days';
select set_config('test.audience',public.audience_report((now()at time zone 'UTC')::date-10,(now()at time zone 'UTC')::date)::text,true);
select pg_temp.assert_audience(current_setting('test.audience')::jsonb#>>'{retention,1,eligible}'='0','unobserved return days excluded');
rollback;
