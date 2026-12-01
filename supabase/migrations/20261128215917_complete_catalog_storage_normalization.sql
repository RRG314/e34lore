begin;
set local lock_timeout='3s';
set local statement_timeout='90s';
lock table public.part_assembly_positions in share row exclusive mode;
do $$declare cursor_id text;begin
 if (select count(*)from public.part_assembly_positions)<>(select count(*)from public.catalog_positions) then
  loop cursor_id=e34_private.stage_catalog_positions(cursor_id,5000);exit when cursor_id is null;end loop;
 end if;
end $$;
analyze public.catalog_source_receipts;
analyze public.catalog_listing_facts;
analyze public.catalog_positions;
create temporary table catalog_inventory_definition on commit drop as
 select pg_get_viewdef('public.catalog_inventory'::regclass,true) as definition;

-- Keep every incoming foreign key, including the exact position/part pairs.
do $$declare dependency record;definition text;begin
 for dependency in select conrelid,conname,pg_get_constraintdef(oid) as definition from pg_constraint
 where contype='f' and confrelid='public.part_assembly_positions'::regclass loop
  definition=replace(dependency.definition,'REFERENCES public.part_assembly_positions','REFERENCES public.catalog_positions');
  definition=replace(definition,'REFERENCES part_assembly_positions','REFERENCES public.catalog_positions');
  if definition=dependency.definition then raise exception 'Unrecognized position foreign key: %',dependency.conname;end if;
  execute format('alter table %s drop constraint %I',dependency.conrelid::regclass,dependency.conname);
  execute format('alter table %s add constraint %I %s',dependency.conrelid::regclass,dependency.conname,definition);
 end loop;
end $$;

alter table public.part_assembly_positions rename to catalog_positions_legacy;
create view public.part_assembly_positions with(security_invoker=true) as
 select p.id,r.assembly_id,p.part_id,r.context_id,f.reference,f.source_name,f.required_quantity,f.package_quantity,f.conditions,
 r.source_url,encode(r.source_sha256,'hex') as source_sha256,encode(f.record_sha256,'hex') as record_sha256,
 p.active,p.first_seen_at,p.last_seen_at
 from public.catalog_positions p join public.catalog_source_receipts r on r.id=p.receipt_id
 join public.catalog_listing_facts f on f.id=p.listing_id and f.part_id=p.part_id;
revoke all on public.part_assembly_positions from public,anon,authenticated;
grant select on public.part_assembly_positions to anon,authenticated;
grant select,insert,update,delete on public.part_assembly_positions to service_role;

do $$declare definition text;begin
 select d.definition into definition from catalog_inventory_definition d;
 execute 'create or replace view public.catalog_inventory with(security_invoker=true) as '||definition;
 if (select count(*) from public.catalog_positions_legacy)<>(select count(*) from public.part_assembly_positions) then
  raise exception 'Catalog position count changed';
 end if;
 if exists(select 1 from public.catalog_positions_legacy original left join public.part_assembly_positions replacement using(id)
  where to_jsonb(original) is distinct from to_jsonb(replacement)) then
  raise exception 'Catalog ordering evidence changed';
 end if;
end $$;

create function e34_private.catalog_position_document(entry public.catalog_positions) returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('id',entry.id,'assembly_id',r.assembly_id,'part_id',entry.part_id,'context_id',r.context_id,
 'reference',f.reference,'source_name',f.source_name,'required_quantity',f.required_quantity,'package_quantity',f.package_quantity,
 'conditions',f.conditions,'source_url',r.source_url,'source_sha256',encode(r.source_sha256,'hex'),'record_sha256',encode(f.record_sha256,'hex'),
 'active',entry.active,'first_seen_at',entry.first_seen_at,'last_seen_at',entry.last_seen_at)
 from public.catalog_source_receipts r,public.catalog_listing_facts f where r.id=entry.receipt_id and f.id=entry.listing_id;
$$;
revoke all on function e34_private.catalog_position_document(public.catalog_positions) from public,anon,authenticated;
grant execute on function e34_private.catalog_position_document(public.catalog_positions) to service_role;

create or replace function e34_private.capture_catalog_position() returns trigger
language plpgsql security definer set search_path='' as $$declare document jsonb;begin
 document=e34_private.catalog_position_document(old);
 insert into e34_private.catalog_position_history(position_id,source_sha256,snapshot)
 values(old.id,document->>'source_sha256',document);
 return new;
end $$;
create trigger record_source_position after update on public.catalog_positions for each row
 when (old.part_id is distinct from new.part_id or old.receipt_id is distinct from new.receipt_id or old.listing_id is distinct from new.listing_id)
 execute function e34_private.capture_catalog_position();

create or replace function e34_private.guard_catalog_position_quarantine() returns trigger
language plpgsql security definer set search_path='' as $$declare rule e34_private.catalog_position_quarantine;document jsonb;begin
 select * into rule from e34_private.catalog_position_quarantine where position_id=new.id;
 if found then
  document=e34_private.catalog_position_document(new);
  if document->>'source_sha256'<>rule.expected_source_sha256 or document->>'record_sha256'<>rule.expected_record_sha256
   or document->>'context_id'<>rule.context_id or document->>'source_url'<>rule.source_url then
   raise exception 'Quarantined source changed; review the retained evidence before importing this position' using errcode='23514';
  end if;
  update e34_private.catalog_position_quarantine set original_position=coalesce(original_position,document),quarantined_at=coalesce(quarantined_at,now()) where position_id=new.id;
  new.active=false;
 end if;
 return new;
end $$;
create trigger guard_catalog_position_quarantine before insert or update on public.catalog_positions
 for each row execute function e34_private.guard_catalog_position_quarantine();

create function e34_private.upsert_catalog_position(document jsonb) returns void
language plpgsql security invoker set search_path='' as $$
declare row_data public.part_assembly_positions;receipt public.catalog_source_receipts;fact public.catalog_listing_facts;begin
 row_data=jsonb_populate_record(null::public.part_assembly_positions,document);
 select * into receipt from public.catalog_source_receipts where assembly_id=row_data.assembly_id and source_sha256=decode(row_data.source_sha256,'hex');
 if not found then
  insert into public.catalog_source_receipts(assembly_id,context_id,source_url,source_sha256)
  values(row_data.assembly_id,row_data.context_id,row_data.source_url,decode(row_data.source_sha256,'hex')) on conflict do nothing;
  select * into strict receipt from public.catalog_source_receipts where assembly_id=row_data.assembly_id and source_sha256=decode(row_data.source_sha256,'hex');
 end if;
 if (receipt.context_id,receipt.source_url) is distinct from (row_data.context_id,row_data.source_url) then
  raise exception 'Conflicting source receipt' using errcode='23514';
 end if;
 select * into fact from public.catalog_listing_facts where record_sha256=decode(row_data.record_sha256,'hex');
 if not found then
  insert into public.catalog_listing_facts(part_id,reference,source_name,required_quantity,package_quantity,conditions,record_sha256)
  values(row_data.part_id,row_data.reference,row_data.source_name,row_data.required_quantity,row_data.package_quantity,coalesce(row_data.conditions,'[]'),decode(row_data.record_sha256,'hex')) on conflict do nothing;
  select * into strict fact from public.catalog_listing_facts where record_sha256=decode(row_data.record_sha256,'hex');
 end if;
 if (fact.part_id,fact.reference,fact.source_name,fact.required_quantity,fact.package_quantity,fact.conditions)
 is distinct from (row_data.part_id,row_data.reference,row_data.source_name,row_data.required_quantity,row_data.package_quantity,coalesce(row_data.conditions,'[]'::jsonb)) then
  raise exception 'Conflicting listing fingerprint' using errcode='23514';
 end if;
 insert into public.catalog_positions(id,part_id,receipt_id,listing_id,active,first_seen_at,last_seen_at)
 values(row_data.id,row_data.part_id,receipt.id,fact.id,coalesce(row_data.active,true),coalesce(row_data.first_seen_at,now()),coalesce(row_data.last_seen_at,now()))
 on conflict(id) do update set part_id=excluded.part_id,receipt_id=excluded.receipt_id,listing_id=excluded.listing_id,
 active=excluded.active,last_seen_at=excluded.last_seen_at;
end $$;
revoke all on function e34_private.upsert_catalog_position(jsonb) from public,anon,authenticated;
grant execute on function e34_private.upsert_catalog_position(jsonb) to service_role;

create function e34_private.write_catalog_position() returns trigger
language plpgsql security invoker set search_path='' as $$begin
 if tg_op='DELETE' then delete from public.catalog_positions where id=old.id;return old;end if;
 if tg_op='UPDATE' and old.id<>new.id then raise exception 'Catalog position IDs are immutable' using errcode='23514';end if;
 perform e34_private.upsert_catalog_position(to_jsonb(new));
 select * into new from public.part_assembly_positions where id=new.id;
 return new;
end $$;
revoke all on function e34_private.write_catalog_position() from public,anon,authenticated;
grant execute on function e34_private.write_catalog_position() to service_role;
create trigger write_catalog_position instead of insert or update or delete on public.part_assembly_positions
 for each row execute function e34_private.write_catalog_position();

create or replace function e34_private.reconcile_catalog_position_quarantine(require_complete boolean default true) returns integer
language plpgsql security definer set search_path='' as $$declare observed integer;changed integer;begin
 lock table public.catalog_positions in share row exclusive mode;
 select count(*) into observed from e34_private.catalog_position_quarantine q join public.part_assembly_positions p on p.id=q.position_id;
 if require_complete and observed<>2712 then raise exception 'Expected all 2712 reviewed source positions, found %',observed;end if;
 if exists(select 1 from e34_private.catalog_position_quarantine q join public.part_assembly_positions p on p.id=q.position_id
  where p.source_sha256<>q.expected_source_sha256 or p.record_sha256<>q.expected_record_sha256 or p.context_id<>q.context_id or p.source_url<>q.source_url) then
  raise exception 'Retained catalog fingerprints differ; quarantine aborted' using errcode='23514';
 end if;
 update e34_private.catalog_position_quarantine q set original_position=coalesce(q.original_position,to_jsonb(p)),quarantined_at=coalesce(q.quarantined_at,now())
 from public.part_assembly_positions p where p.id=q.position_id;
 update public.catalog_positions p set active=false from e34_private.catalog_position_quarantine q where p.id=q.position_id and p.active;
 get diagnostics changed=row_count;return changed;
end $$;

-- All evidence was compared above and all foreign keys now target catalog_positions.
drop table public.catalog_positions_legacy;
drop function e34_private.stage_catalog_positions(text,integer);
analyze public.catalog_source_receipts;
analyze public.catalog_listing_facts;
analyze public.catalog_positions;
notify pgrst,'reload schema';
commit;
