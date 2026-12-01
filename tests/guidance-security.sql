begin;
create function pg_temp.guidance_assert(ok boolean,label text)returns void language plpgsql as $$begin if ok is distinct from true then raise exception 'FAIL: %',label;end if;end$$;
create function pg_temp.guidance_denied(statement text,label text)returns void language plpgsql as $$begin begin execute statement;exception when insufficient_privilege or invalid_parameter_value then return;end;raise exception 'FAIL: %',label;end$$;
insert into auth.users(id,email,email_confirmed_at,created_at,is_anonymous)values
 ('e34f0000-0000-4000-8100-000000000001','guide-owner@example.invalid',now(),now()-interval '3 days',false),
 ('e34f0000-0000-4000-8100-000000000002','guide-other@example.invalid',now(),now()-interval '3 days',false);
insert into auth.sessions(id,user_id,aal)values
 ('e34f0000-0000-4000-9100-000000000001','e34f0000-0000-4000-8100-000000000001','aal1'),
 ('e34f0000-0000-4000-9100-000000000002','e34f0000-0000-4000-8100-000000000002','aal1');
select pg_temp.guidance_assert(not has_function_privilege('anon','public.guidance_account(text,jsonb)','execute'),'guest cannot access account guide preferences');
select pg_temp.guidance_assert(not has_function_privilege('authenticated','e34_private.valid_guidance_preferences(jsonb)','execute'),'private validator is not exposed');
select pg_temp.guidance_assert(e34_private.valid_guidance_preferences('{"version":1,"enabled":true,"progress":{}}'),'empty preferences are valid');
select pg_temp.guidance_assert(not e34_private.valid_guidance_preferences('{"version":1,"enabled":true,"progress":{"vin":{"version":1,"done":1,"skipped":0}}}'),'arbitrary keys are rejected');
select pg_temp.guidance_assert(not e34_private.valid_guidance_preferences('{"version":1,"enabled":true,"progress":{"catalog":{"version":1,"done":8,"skipped":0}}}'),'unavailable step bits rejected');
select pg_temp.guidance_assert(not e34_private.valid_guidance_preferences('{"version":1,"enabled":true,"progress":{"catalog":{"version":1,"done":1,"skipped":1}}}'),'completed and skipped steps cannot overlap');
select set_config('request.jwt.claims','{"sub":"e34f0000-0000-4000-8100-000000000001","session_id":"e34f0000-0000-4000-9100-000000000001","aal":"aal1","role":"authenticated"}',true);
set local role authenticated;
select pg_temp.guidance_denied('select * from e34_private.guidance_preferences','guide rows have no direct browser access');
select pg_temp.guidance_assert(public.guidance_account('read')->'preferences'='null'::jsonb,'reading does not create a record');
select pg_temp.guidance_denied($q$select public.guidance_account('read','{"vin":"not accepted"}')$q$,'reads reject private context fields');
select public.guidance_account('save','{"preferences":{"version":1,"enabled":false,"progress":{"catalog":{"version":1,"done":1,"skipped":2}}}}');
select pg_temp.guidance_assert(public.guidance_account('read')->'preferences'->'enabled'='false'::jsonb,'dismissal preference round trips');
select public.guidance_account('save','{"preferences":{"version":1,"enabled":false,"progress":{"catalog":{"version":1,"done":2,"skipped":0},"scanner":{"version":1,"done":1,"skipped":0}}}}');
select pg_temp.guidance_assert(public.guidance_account('read')->'preferences'->'progress'->'catalog'->'done'='3'::jsonb,'concurrent device steps merge');
select pg_temp.guidance_assert(public.guidance_account('read')->'preferences'->'progress'->'catalog'->'skipped'='0'::jsonb,'completed step removes a skipped flag');
select pg_temp.guidance_denied($q$select public.guidance_account('save','{"preferences":{"version":1,"enabled":true,"progress":{},"user_id":"e34f0000-0000-4000-8100-000000000002"}}')$q$,'client cannot supply owner IDs');
select set_config('request.jwt.claims','{"sub":"e34f0000-0000-4000-8100-000000000002","session_id":"e34f0000-0000-4000-9100-000000000002","aal":"aal1","role":"authenticated"}',true);
select pg_temp.guidance_assert(public.guidance_account('read')->'preferences'='null'::jsonb,'another member cannot read owner progress');
reset role;
update auth.users set email_confirmed_at=null where id='e34f0000-0000-4000-8100-000000000002';
set local role authenticated;
select pg_temp.guidance_denied($q$select public.guidance_account('save','{"preferences":{"version":1,"enabled":true,"progress":{}}}')$q$,'unconfirmed accounts cannot write');
reset role;
delete from auth.users where id='e34f0000-0000-4000-8100-000000000001';
select pg_temp.guidance_assert(not exists(select 1 from e34_private.guidance_preferences where user_id='e34f0000-0000-4000-8100-000000000001'),'account deletion removes guide state');

update e34_private.analytics_config set enabled=true,approved_revision=2,hash_key=encode(extensions.gen_random_bytes(32),'hex');
do $$
declare browser uuid:=gen_random_uuid();page uuid:=gen_random_uuid();r jsonb;action jsonb;
begin
 action=jsonb_build_object('v',1,'id',gen_random_uuid(),'page',page,'name','guidance_first_action','resource','/help','target','guide:catalog','results',0,'value',1250,'seq',1,'at',extract(epoch from clock_timestamp())*1000);
 r=public.analytics_ingest(browser,jsonb_build_object('revision',2,'consent',jsonb_build_object('traffic',true,'search',false,'performance',false),'device','desktop','browser','Chrome','events',jsonb_build_array(
 jsonb_build_object('v',1,'id',gen_random_uuid(),'page',page,'name','page_view','resource','/help','seq',0,'at',extract(epoch from clock_timestamp())*1000),action)));
 perform pg_temp.guidance_assert((r->>'accepted')::int=2,'real collector accepts fixed guide identity and first-action timing');
 begin
  perform public.analytics_ingest(browser,jsonb_build_object('revision',2,'consent',jsonb_build_object('traffic',true),'events',jsonb_build_array(action||jsonb_build_object('id',gen_random_uuid(),'seq',2,'target','private@example.invalid'))));
  raise exception 'FAIL: private analytics target accepted';
 exception when raise_exception then if sqlerrm='FAIL: private analytics target accepted' then raise;end if;end;
end$$;
select public.record_usage('e36:guidance_first_15s');
select pg_temp.guidance_assert(exists(select 1 from e34_private.usage_daily where area='e36:guidance_first_15s'),'anonymous time bucket accepted without visitor identity');
rollback;
