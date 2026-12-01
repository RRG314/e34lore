-- Run only by the disposable database runner, before the storage migration.
do $$begin if current_database()<>'e34_test' then raise exception 'Disposable test database required';end if;end $$;
insert into public.sources(id,title,rights) values('storage-fixture','Catalog storage fixture','Synthetic facts');
insert into public.vehicle_catalog_contexts(id,name,model_id,model_year,source_index_url,expected_pages,scope) values
 ('storage-context-a','Storage fixture A','525i',1995,'https://www.bmwpartsdeal.com/fixture-a',1,'Synthetic'),
 ('storage-context-b','Storage fixture B','e30-325i',1991,'https://www.bmwpartsdeal.com/fixture-b',1,'Synthetic');
insert into public.assemblies(id,title,source_id,boundary,catalog_context_id) values
 ('storage-assembly-a','Cooling fixture A','storage-fixture','Synthetic','storage-context-a'),
 ('storage-assembly-b','Cooling fixture B','storage-fixture','Synthetic','storage-context-b');
insert into public.part_assembly_positions(id,assembly_id,part_id,context_id,reference,source_name,required_quantity,conditions,source_url,source_sha256,record_sha256,first_seen_at,last_seen_at) values
 ('storage-position-a','storage-assembly-a','coolant-pump','storage-context-a','01','Water pump fixture',1,'[{"name":"Production","value":"Synthetic restriction"}]','https://www.bmwpartsdeal.com/parts-list/fixture-a.html',repeat('8',64),repeat('9',64),'2026-01-01T00:00:00Z','2026-02-01T00:00:00Z'),
 ('storage-position-b','storage-assembly-b','coolant-pump','storage-context-b','01','Water pump fixture',1,'[{"name":"Production","value":"Synthetic restriction"}]','https://www.bmwpartsdeal.com/parts-list/fixture-b.html',repeat('7',64),repeat('9',64),'2026-01-01T00:00:00Z','2026-02-01T00:00:00Z');
insert into auth.users(id,email,email_confirmed_at,is_anonymous) values
 ('96800000-0000-4000-8000-000000000001','storage-owner@example.invalid',now(),false),
 ('96800000-0000-4000-8000-000000000002','storage-other@example.invalid',now(),false);
insert into public.owned_vehicles(id,user_id,nickname,model_id,configuration) values
 ('96800000-0000-4000-a000-000000000001','96800000-0000-4000-8000-000000000001','Stored car fixture','525i','{}');
select set_config('request.jwt.claims','{"sub":"96800000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}',false);
set role authenticated;
insert into public.component_observations(id,user_id,vehicle_id,mode,part_id,status,catalog_position_id,series) values
 ('96800000-0000-4000-9000-000000000001','96800000-0000-4000-8000-000000000001','96800000-0000-4000-a000-000000000001','loose','coolant-pump','owner_confirmed','storage-position-a','e34');

reset role;
