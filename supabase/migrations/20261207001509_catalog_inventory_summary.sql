-- Public source totals are refreshed after an import, rather than on every visit.
create table public.catalog_inventory_counts (
 context_id text primary key references public.vehicle_catalog_contexts(id) on delete cascade,
 assembly_count bigint not null check(assembly_count>=0),
 position_count bigint not null check(position_count>=0),
 distinct_parts bigint not null check(distinct_parts>=0 and distinct_parts<=position_count),
 updated_at timestamptz not null default now()
);
alter table public.catalog_inventory_counts enable row level security;
revoke all on public.catalog_inventory_counts from public,anon,authenticated;
grant select on public.catalog_inventory_counts to anon,authenticated;
grant all on public.catalog_inventory_counts to service_role;
create policy catalog_inventory_counts_read on public.catalog_inventory_counts for select to anon,authenticated using(true);

create function e34_private.refresh_catalog_inventory(target_context text default null) returns void
language plpgsql security invoker set search_path='' as $$
begin
 perform pg_advisory_xact_lock(76498210);
 insert into public.catalog_inventory_counts(context_id,assembly_count,position_count,distinct_parts,updated_at)
 select c.id,coalesce(a.total,0),coalesce(p.total,0),coalesce(p.parts,0),now()
 from public.vehicle_catalog_contexts c
 left join (
  select catalog_context_id,count(*) as total from public.assemblies
  where target_context is null or catalog_context_id=target_context group by catalog_context_id
 ) a on a.catalog_context_id=c.id
 left join (
  select r.context_id,count(*) as total,count(distinct pos.part_id) as parts
  from public.catalog_source_receipts r join public.catalog_positions pos on pos.receipt_id=r.id
  where pos.active and (target_context is null or r.context_id=target_context) group by r.context_id
 ) p on p.context_id=c.id
 where target_context is null or c.id=target_context
 on conflict(context_id) do update set assembly_count=excluded.assembly_count,
  position_count=excluded.position_count,distinct_parts=excluded.distinct_parts,updated_at=excluded.updated_at;
end $$;
revoke all on function e34_private.refresh_catalog_inventory(text) from public,anon,authenticated;
grant execute on function e34_private.refresh_catalog_inventory(text) to service_role;

create function e34_private.refresh_imported_catalog_inventory() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 perform e34_private.refresh_catalog_inventory(new.id);
 return new;
end $$;
revoke all on function e34_private.refresh_imported_catalog_inventory() from public,anon,authenticated;
create trigger refresh_imported_catalog_inventory
after insert or update of imported_pages,import_status,last_checked_at on public.vehicle_catalog_contexts
for each row execute function e34_private.refresh_imported_catalog_inventory();

select e34_private.refresh_catalog_inventory();
create or replace view public.catalog_inventory with (security_invoker=true) as
select c.*,coalesce(t.assembly_count,0::bigint) as assembly_count,
 coalesce(t.position_count,0::bigint) as position_count,
 coalesce(t.distinct_parts,0::bigint) as distinct_parts,m.series
from public.vehicle_catalog_contexts c
join public.vehicle_models m on m.id=c.model_id
left join public.catalog_inventory_counts t on t.context_id=c.id;

select cron.schedule('e34-catalog-inventory-refresh','*/15 * * * *','select e34_private.refresh_catalog_inventory();');
analyze public.catalog_inventory_counts;
notify pgrst,'reload schema';
