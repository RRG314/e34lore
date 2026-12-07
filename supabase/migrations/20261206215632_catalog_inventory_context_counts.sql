-- Count one source context through indexed receipts; retain the public view contract and RLS.
create or replace view public.catalog_inventory with (security_invoker=true) as
select c.*,coalesce(a.assembly_count,0::bigint) as assembly_count,
 coalesce(p.position_count,0::bigint) as position_count,
 coalesce(p.distinct_parts,0::bigint) as distinct_parts,m.series
from public.vehicle_catalog_contexts c
join public.vehicle_models m on m.id=c.model_id
left join lateral (
 select count(*) as assembly_count from public.assemblies a where a.catalog_context_id=c.id
) a on true
left join lateral (
 select count(*) as position_count,count(distinct pos.part_id) as distinct_parts
 from public.catalog_source_receipts r join public.catalog_positions pos on pos.receipt_id=r.id
 where r.context_id=c.id and pos.active
) p on true;
notify pgrst,'reload schema';
