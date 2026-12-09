begin;
update e34_private.sponsorships set recognition_status='inactive' where recognition_status='active';
insert into auth.users(id,email,email_confirmed_at,created_at,is_anonymous) values
 ('fee00000-0000-4000-8000-000000000001','sponsor-admin@example.invalid',now(),now()-interval '3 days',false),
 ('fee00000-0000-4000-8000-000000000002','sponsor-owner@example.invalid',now(),now()-interval '3 days',false);
insert into auth.sessions(id,user_id,aal) values('fee00000-0000-4000-9000-000000000001','fee00000-0000-4000-8000-000000000001','aal2'),('fee00000-0000-4000-9000-000000000002','fee00000-0000-4000-8000-000000000002','aal1');
insert into auth.mfa_factors(user_id,status)values('fee00000-0000-4000-8000-000000000001','verified');
insert into e34_private.staff_roles(user_id,role)values('fee00000-0000-4000-8000-000000000001','admin');
select set_config('request.jwt.claims','{"sub":"fee00000-0000-4000-8000-000000000001","session_id":"fee00000-0000-4000-9000-000000000001","aal":"aal2","role":"authenticated"}',true);
set local role authenticated;
do $$declare s jsonb;c jsonb;begin
 s=public.sponsor_admin('record',jsonb_build_object('entity','sponsorships','reason','Create a complimentary fixture agreement','record',jsonb_build_object('id','fee00000-0000-4000-a000-000000000001','name','Workshop fixture','website_url','https://workshop.example','contract_cents',0,'arrangement','complimentary','designation','founding','founding_since',current_date,'branding_permission','Synthetic authorized branding permission','internal_notes','PRIVATE NOTE MUST NOT LEAK','public_links',jsonb_build_object('featured',jsonb_build_array('custom-e92-335i')))));
 perform public.sponsor_admin('approve_branding',jsonb_build_object('id',s->>'id','expected_updated_at',s->>'updated_at','authorized',true));
 s=(select x from jsonb_array_elements(public.sponsor_admin('read')->'sponsors')x where x->>'id'=s->>'id');
 s=public.sponsor_admin('record',jsonb_build_object('entity','sponsorships','reason','Approve the synthetic agreement and dates','expected_updated_at',s->>'updated_at','record',jsonb_build_object('id',s->>'id','status','approved','contract_evidence_url','https://workshop.example/permission','recognition_status','active','recognition_start',current_date)));
 c=public.sponsor_admin('record',jsonb_build_object('entity','advertising_campaigns','reason','Prepare a bounded recognition placement','record',jsonb_build_object('id','fee00000-0000-4000-b000-000000000001','sponsorship_id',s->>'id','placement_id','sponsor_recognition','title','Workshop fixture recognition','body','Independent workshop fixture services.','destination_url','https://workshop.example','creative_permission_url','https://workshop.example/permission','starts_at',now()-interval '1 hour','ends_at',now()+interval '30 days','recognition_slots',jsonb_build_array('home','footer','featured','technical'),'targeting',jsonb_build_object('series',jsonb_build_array('e30','e34','e36'),'systems',jsonb_build_array('engine')))));
 perform public.sponsor_admin('approve_recognition',jsonb_build_object('id',c->>'id','expected_updated_at',c->>'updated_at','authorized',true));
 c=(select x from jsonb_array_elements(public.sponsor_admin('read')->'campaigns')x where x->>'id'=c->>'id');
 perform public.sponsor_admin('record',jsonb_build_object('entity','advertising_campaigns','reason','Activate the approved fixture placement','expected_updated_at',c->>'updated_at','record',jsonb_build_object('id',c->>'id','status','active')));
 perform public.sponsor_admin('recognition_enable','{"enabled":true,"reason":"Enable synthetic recognition for this transaction"}');
 begin perform public.sponsor_billing_access('fee00000-0000-4000-a000-000000000001',gen_random_uuid());raise exception 'Complimentary billing opened';exception when raise_exception then if sqlerrm<>'Complimentary sponsors do not use billing.' then raise;end if;end;
 if public.record_recognition_event('fee00000-0000-4000-b000-000000000001','impression','{"page":"/","series":"e34","systems":[]}','fee00000-0000-4000-c000-000000000001') then raise exception 'Owner impression was counted';end if;
end $$;
reset role;
insert into e34_private.sponsorships(id,name,website_url,status,contract_cents,billing_period,contract_evidence_url,owner_user_id)
values('fee00000-0000-4000-a000-000000000002','Paid sandbox fixture','https://workshop.example','approved',2500,'monthly','https://workshop.example/permission','fee00000-0000-4000-8000-000000000002');
select set_config('request.jwt.claims','{"sub":"fee00000-0000-4000-8000-000000000002","session_id":"fee00000-0000-4000-9000-000000000002","aal":"aal1","role":"authenticated"}',true);
set local role authenticated;
do $$declare a jsonb;b jsonb;begin
 a=public.sponsor_billing_access('fee00000-0000-4000-a000-000000000002',gen_random_uuid());
 b=public.sponsor_billing_access('fee00000-0000-4000-a000-000000000002',gen_random_uuid());
 if a->>'checkout_request' is null or a->>'checkout_request'<>b->>'checkout_request' or a->>'checkout_expires_at'<>b->>'checkout_expires_at' then raise exception 'Repeated clicks reserved different checkout sessions';end if;
end $$;
reset role;
select set_config('request.jwt.claims','{"role":"anon"}',true);set local role anon;
do $$declare cards jsonb;ctx jsonb='{"page":"/","series":"e34","systems":[]}';begin
 cards=public.sponsor_recognition(ctx);
 if jsonb_array_length(cards)<>1 or cards->0->>'slot'<>'home' or cards::text like '%PRIVATE%' or cards->0 ? 'contract_cents' or cards->0 ? 'owner_user_id' then raise exception 'Public projection leaked private terms or wrong placement';end if;
 if not public.record_recognition_event('fee00000-0000-4000-b000-000000000001','impression',ctx,'fee00000-0000-4000-c000-000000000001') then raise exception 'Valid visible event rejected';end if;
 if public.record_recognition_event('fee00000-0000-4000-b000-000000000001','impression',ctx,'fee00000-0000-4000-c000-000000000001') then raise exception 'Duplicate impression accepted';end if;
 if public.record_recognition_event('fee00000-0000-4000-b000-000000000001','model_open',ctx,'fee00000-0000-4000-c000-000000000002') then raise exception 'Wrong context accepted';end if;
 if public.sponsor_recognition('{"page":"/garage","series":"e34","systems":[]}')<>'[]'::jsonb or public.sponsor_recognition('{"page":"/","series":"e34","systems":[],"vin":"private"}')<>'[]'::jsonb then raise exception 'Private context accepted';end if;
 if jsonb_array_length(public.sponsor_recognition('{"page":"/community/cars/demo/custom-e92-335i","series":"e30","systems":[]}'))<>1 then raise exception 'Documented featured association missing';end if;
 if public.sponsor_recognition('{"page":"/community/cars/demo/2002-turbo","series":"e30","systems":[]}')<>'[]'::jsonb then raise exception 'Undocumented customer association inferred';end if;
 begin perform public.sponsor_admin('read');raise exception 'Admin access leaked';exception when insufficient_privilege then null;end;
 begin perform public.sponsor_billing_sync('{}');raise exception 'Billing service access leaked';exception when insufficient_privilege then null;end;
end $$;
reset role;
rollback;
