-- Disposable database only. All fixture rows are rolled back.
begin;
create function pg_temp.check_report(ok boolean,label text) returns void language plpgsql as $$begin if ok is distinct from true then raise exception 'FAIL: %',label;end if;end$$;
create function pg_temp.report_owner(n integer) returns void language plpgsql as $$begin perform set_config('request.jwt.claims',jsonb_build_object('sub','e34e0000-0000-4000-8000-'||lpad(n::text,12,'0'),'session_id','e34e0000-0000-4000-9000-'||lpad(n::text,12,'0'),'role','authenticated','aal','aal2')::text,true);end$$;
create function pg_temp.report_input(car text) returns jsonb language sql as $$select jsonb_build_object(
 'purpose','summary','title','Owner vehicle report','vehicle_id',car,'paper','Letter','notes','','costs',false,
 'concern',jsonb_build_object('primary','','onset','','frequency','','conditions','','requested',''),
 'contact',jsonb_build_object('include',false,'name','','email','','phone','','preferred',''),
 'vin',jsonb_build_object('include',false,'value',''),
 'selections',jsonb_build_object('services','[]'::jsonb,'inspections','[]'::jsonb,'scans','[]'::jsonb,'journal','[]'::jsonb,'modifications','[]'::jsonb,'tasks','[]'::jsonb,'photos','[]'::jsonb),
 'observations','[]'::jsonb,'references','[]'::jsonb,'recipient',jsonb_build_object('name','','email','','website',''))$$;
do $$declare p jsonb;begin
 p:=pg_temp.report_input('e34e0000-0000-4000-a000-000000000001');
 perform e34_private.report_validate(p||'{"photo_roles":{}}'::jsonb);
 begin perform e34_private.report_validate(p||'{"photo_roles":{"garage:11111111-1111-4111-8111-111111111111":"vehicle"}}'::jsonb);raise exception 'FAIL: unselected photo labeled';
 exception when raise_exception then if sqlerrm like 'FAIL:%' then raise;end if;end;
 p:=jsonb_set(p,'{selections,photos}','["garage:11111111-1111-4111-8111-111111111111","garage:22222222-2222-4222-8222-222222222222"]'::jsonb);
 perform e34_private.report_validate(p||'{"photo_roles":{"garage:11111111-1111-4111-8111-111111111111":"vehicle","garage:22222222-2222-4222-8222-222222222222":"issue"}}'::jsonb);
 begin perform e34_private.report_validate(p||'{"photo_roles":{"garage:11111111-1111-4111-8111-111111111111":"vehicle","garage:22222222-2222-4222-8222-222222222222":"vehicle"}}'::jsonb);raise exception 'FAIL: two main vehicle photos accepted';
 exception when raise_exception then if sqlerrm like 'FAIL:%' then raise;end if;end;
end$$;
insert into auth.users(id,email,email_confirmed_at,created_at,is_anonymous) select ('e34e0000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'report-owner-'||n||'@example.invalid',case when n<4 then now() end,now()-interval '3 days',n=4 from generate_series(1,4)n;
insert into auth.sessions(id,user_id,aal) select ('e34e0000-0000-4000-9000-'||lpad(n::text,12,'0'))::uuid,('e34e0000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'aal2' from generate_series(1,4)n;
insert into e34_private.staff_roles values('e34e0000-0000-4000-8000-000000000003','admin');
insert into auth.mfa_factors(user_id,status) values('e34e0000-0000-4000-8000-000000000003','verified');
select pg_temp.report_owner(1);
set local role authenticated;
insert into public.owned_vehicles(id,nickname,model_id) values('e34e0000-0000-4000-a000-000000000001','Report owner one','525i');
reset role;
insert into public.service_records(id,user_id,vehicle_id,title,performed_on,notes,details) values('e34e0000-0000-4000-b000-000000000001','e34e0000-0000-4000-8000-000000000001','e34e0000-0000-4000-a000-000000000001','Oil service',current_date,'Synthetic oil change',jsonb_build_object('parts_cost',0,'labor_cost',0,'currency','USD','diy',true));
set local role authenticated;
insert into public.owner_journal_entries(id,vehicle_id,title,body,private_notes) values('e34e0000-0000-4000-c000-000000000001','e34e0000-0000-4000-a000-000000000001','Selected progress','An owner-recorded repair update with sufficient description.','NEVER-IN-A-REPORT');
select set_config('test.report.input',jsonb_set(jsonb_set(jsonb_set(pg_temp.report_input('e34e0000-0000-4000-a000-000000000001'),'{selections,services}','["e34e0000-0000-4000-b000-000000000001"]'),'{selections,journal}','["e34e0000-0000-4000-c000-000000000001"]'),'{costs}','true')::text,true);
select set_config('test.report.id',(public.vehicle_reports('save',jsonb_build_object('input',current_setting('test.report.input')::jsonb))->>'id'),true);
select pg_temp.check_report(jsonb_array_length(public.vehicle_reports('sources',jsonb_build_object('vehicle_id','e34e0000-0000-4000-a000-000000000001'))->'services'->'items')=1,'bounded source selection');
select pg_temp.check_report(jsonb_array_length(public.vehicle_reports('list'))=1,'saved report belongs to owner');
do $$begin
 begin perform public.vehicle_reports('save',jsonb_build_object('id',current_setting('test.report.id'),'input',current_setting('test.report.input')::jsonb));raise exception 'FAIL: missing revision accepted';exception when serialization_failure then null;end;
 begin perform public.vehicle_reports('save',jsonb_build_object('input',(current_setting('test.report.input')::jsonb)||'{"hidden_extra":"not a report field"}'));raise exception 'FAIL: unknown fields accepted';exception when raise_exception then if sqlerrm like 'FAIL:%' then raise;end if;end;
 begin perform public.vehicle_report_runtime('revision','{}');raise exception 'FAIL: member runtime access';exception when insufficient_privilege then null;end;
end$$;
select set_config('test.report.copy',(public.vehicle_reports('duplicate',jsonb_build_object('id',current_setting('test.report.id')))->>'id'),true);
select public.vehicle_reports('archive',jsonb_build_object('id',current_setting('test.report.copy'),'archived',true));
select pg_temp.check_report((public.vehicle_reports('read',jsonb_build_object('id',current_setting('test.report.copy')))->'report'->>'archived')::boolean,'duplicate archive lifecycle');
reset role;
set local role service_role;
select set_config('test.report.version',(public.vehicle_report_runtime('freeze',jsonb_build_object('owner','e34e0000-0000-4000-8000-000000000001','id',current_setting('test.report.id'),'revision',1,'photos','[]'::jsonb))->>'id'),true);
select pg_temp.check_report((public.vehicle_report_runtime('freeze',jsonb_build_object('owner','e34e0000-0000-4000-8000-000000000001','id',current_setting('test.report.id'),'revision',1,'photos','[]'::jsonb))->>'id')=current_setting('test.report.version'),'identical document reuses immutable version');
select pg_temp.check_report((public.vehicle_report_runtime('revision',jsonb_build_object('owner','e34e0000-0000-4000-8000-000000000001','revision_id',current_setting('test.report.version')))->'document')::text not like '%NEVER-IN-A-REPORT%','private journal notes excluded');
select pg_temp.check_report((public.vehicle_report_runtime('revision',jsonb_build_object('owner','e34e0000-0000-4000-8000-000000000001','revision_id',current_setting('test.report.version')))->'document'->'records')::text like '%Parts: 0 USD%','zero costs retained');
select pg_temp.check_report(public.vehicle_report_runtime('revision',jsonb_build_object('owner','e34e0000-0000-4000-8000-000000000001','revision_id',current_setting('test.report.version')))->'document'->'vehicle'->>'configuration' like 'E34%', 'vehicle chassis comes from the registered model');
select pg_temp.check_report(not (public.vehicle_report_runtime('revision',jsonb_build_object('owner','e34e0000-0000-4000-8000-000000000001','revision_id',current_setting('test.report.version')))->'document') ? 'contact','contact excluded by default');
select set_config('test.report.share',(public.vehicle_report_runtime('share',jsonb_build_object('owner','e34e0000-0000-4000-8000-000000000001','revision_id',current_setting('test.report.version'),'days',1,'hash',repeat('a',64)))->>'id'),true);
select pg_temp.check_report(public.vehicle_report_runtime('shared',jsonb_build_object('hash',repeat('a',64))) is not null,'explicit capability access');
reset role;
select pg_temp.report_owner(2);
set local role authenticated;
insert into public.owned_vehicles(id,nickname,model_id) values('e34e0000-0000-4000-a000-000000000002','Report owner two','e30-325i');
select pg_temp.check_report(jsonb_array_length(public.vehicle_reports('list'))=0,'unrelated owner has no report list access');
do $$begin
 begin perform public.vehicle_reports('read',jsonb_build_object('id',current_setting('test.report.id')));raise exception 'FAIL: foreign report read';exception when insufficient_privilege then null;end;
 begin perform public.vehicle_reports('save',jsonb_build_object('input',current_setting('test.report.input')::jsonb));raise exception 'FAIL: foreign vehicle report';exception when insufficient_privilege then null;end;
 begin perform public.vehicle_reports('sources',jsonb_build_object('vehicle_id','e34e0000-0000-4000-a000-000000000001'));raise exception 'FAIL: foreign sources';exception when insufficient_privilege then null;end;
 begin perform 1 from e34_private.vehicle_report_media;raise exception 'FAIL: private media table access';exception when insufficient_privilege then null;end;
end$$;
reset role;
select pg_temp.report_owner(3);
set local role authenticated;
do $$begin begin perform public.vehicle_reports('read',jsonb_build_object('id',current_setting('test.report.id')));raise exception 'FAIL: staff private report access';exception when insufficient_privilege then null;end;end$$;
reset role;
select pg_temp.report_owner(4);
set local role authenticated;
do $$begin begin perform public.vehicle_reports('list');raise exception 'FAIL: unconfirmed/anonymous report access';exception when insufficient_privilege then null;end;end$$;
reset role;
select pg_temp.report_owner(1);
set local role authenticated;
reset role;
update public.service_records set notes='Changed after the first report' where id='e34e0000-0000-4000-b000-000000000001';
set local role authenticated;
select set_config('test.report.delivery','e34e0000-0000-4000-d000-000000000001',true);
select public.vehicle_reports('prepare_delivery',jsonb_build_object('id',current_setting('test.report.delivery'),'revision_id',current_setting('test.report.version'),'recipient','recipient@example.invalid','recipient_name','Controlled recipient'));
do $$begin begin perform public.vehicle_reports('prepare_delivery',jsonb_build_object('id',gen_random_uuid(),'revision_id',current_setting('test.report.version'),'recipient',E'a@example.invalid\nBcc: other@example.invalid'));raise exception 'FAIL: email header injection';exception when raise_exception then if sqlerrm like 'FAIL:%' then raise;end if;end;end$$;
reset role;
set local role service_role;
select pg_temp.check_report((public.vehicle_report_runtime('revision',jsonb_build_object('owner','e34e0000-0000-4000-8000-000000000001','revision_id',current_setting('test.report.version')))->'document')::text not like '%Changed after%','previously generated content does not change');
select pg_temp.check_report((public.vehicle_report_runtime('claim',jsonb_build_object('owner','e34e0000-0000-4000-8000-000000000001','id',current_setting('test.report.delivery')))->>'claimed')::boolean,'first send claimed');
select pg_temp.check_report(not (public.vehicle_report_runtime('claim',jsonb_build_object('owner','e34e0000-0000-4000-8000-000000000001','id',current_setting('test.report.delivery')))->>'claimed')::boolean,'duplicate send rejected durably');
select public.vehicle_report_runtime('event',jsonb_build_object('event_id','early-event','provider_id','report-test-provider','status','delivered','at',now()));
select pg_temp.check_report((public.vehicle_report_runtime('delivery_status',jsonb_build_object('owner','e34e0000-0000-4000-8000-000000000001','id',current_setting('test.report.delivery'),'provider_id','report-test-provider','status','submitted'))->>'status')='delivered','early signed event reconciled after provider response');
reset role;
set local role authenticated;
select public.vehicle_reports('revoke',jsonb_build_object('id',current_setting('test.report.id'),'share_id',current_setting('test.report.share')));
reset role;
set local role service_role;
select pg_temp.check_report(public.vehicle_report_runtime('shared',jsonb_build_object('hash',repeat('a',64))) is null,'revoked capability denied');
reset role;
insert into e34_private.vehicle_report_shares(user_id,revision_id,token_hash,expires_at)
values('e34e0000-0000-4000-8000-000000000001',current_setting('test.report.version')::uuid,repeat('b',64),now()-interval '1 second');
insert into e34_private.vehicle_report_media(user_id,sha256,path,bytes,created_at)
values('e34e0000-0000-4000-8000-000000000001',repeat('c',64),'e34e0000-0000-4000-8000-000000000001/'||repeat('c',64)||'.jpg',100,now()-interval '2 days');
set local role service_role;
select pg_temp.check_report(public.vehicle_report_runtime('shared',jsonb_build_object('hash',repeat('b',64))) is null,'expired capability denied');
select pg_temp.check_report(public.vehicle_report_runtime('cleanup') @> to_jsonb(array['e34e0000-0000-4000-8000-000000000001/'||repeat('c',64)||'.jpg']),'orphan photograph queued for removal');
reset role;
delete from auth.sessions where user_id='e34e0000-0000-4000-8000-000000000001';
set local role authenticated;
do $$begin begin perform public.vehicle_reports('session');raise exception 'FAIL: revoked session accepted';exception when insufficient_privilege then null;end;end$$;
reset role;
select set_config('request.jwt.claims','{}',true);
set local role anon;
do $$begin begin perform public.vehicle_reports('list');raise exception 'FAIL: anonymous owner API access';exception when insufficient_privilege then null;end;end$$;
reset role;
select 'PASS report ownership, staff isolation, confirmation/session checks, revisions, explicit selection, costs, durable email intents, early provider events and revocation' as result;
rollback;
