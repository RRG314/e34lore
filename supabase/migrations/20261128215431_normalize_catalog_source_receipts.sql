begin;
set local lock_timeout = '3s';
set local statement_timeout = '180s';

create table public.catalog_source_receipts (
 id bigint generated always as identity primary key,
 assembly_id text not null references public.assemblies,
 context_id text not null references public.vehicle_catalog_contexts,
 source_url text not null check (source_url like 'https://www.bmwpartsdeal.com/parts-list/%'),
 source_sha256 bytea not null check (octet_length(source_sha256)=32),
 unique (assembly_id,source_sha256)
);
create index catalog_receipts_assembly on public.catalog_source_receipts(assembly_id);
create index catalog_receipts_context on public.catalog_source_receipts(context_id);

create table public.catalog_listing_facts (
 id bigint generated always as identity primary key,
 part_id text not null references public.parts,
 reference text not null check (char_length(reference)<=40),
 source_name text not null check (char_length(source_name) between 1 and 240),
 required_quantity integer check (required_quantity>=0),
 package_quantity integer check (package_quantity>=0),
 conditions jsonb not null default '[]' check (jsonb_typeof(conditions)='array' and jsonb_array_length(conditions)<=40 and octet_length(conditions::text)<=32000),
 record_sha256 bytea not null unique check (octet_length(record_sha256)=32),
 unique (id,part_id)
);
create index catalog_facts_part on public.catalog_listing_facts(part_id);
create index catalog_facts_name_search on public.catalog_listing_facts using gin(to_tsvector('simple',source_name));

create table public.catalog_positions (
 id text primary key,
 part_id text not null references public.parts,
 receipt_id bigint not null references public.catalog_source_receipts,
 listing_id bigint not null,
 active boolean not null default true,
 first_seen_at timestamptz not null default now(),
 last_seen_at timestamptz not null default now(),
 unique(id,part_id),
 foreign key(listing_id,part_id) references public.catalog_listing_facts(id,part_id)
);
create index catalog_positions_part on public.catalog_positions(part_id);
create index catalog_positions_receipt on public.catalog_positions(receipt_id);
create index catalog_positions_listing on public.catalog_positions(listing_id);

alter table public.catalog_source_receipts enable row level security;
alter table public.catalog_listing_facts enable row level security;
alter table public.catalog_positions enable row level security;
revoke all on public.catalog_source_receipts,public.catalog_listing_facts,public.catalog_positions from public,anon,authenticated;
grant select on public.catalog_source_receipts,public.catalog_listing_facts,public.catalog_positions to anon,authenticated;
grant all on public.catalog_source_receipts,public.catalog_listing_facts,public.catalog_positions to service_role;
grant usage,select on sequence public.catalog_source_receipts_id_seq,public.catalog_listing_facts_id_seq to service_role;
create policy catalog_receipts_read on public.catalog_source_receipts for select to anon,authenticated using(true);
create policy catalog_facts_read on public.catalog_listing_facts for select to anon,authenticated using(true);
create policy catalog_positions_read on public.catalog_positions for select to anon,authenticated using(true);

create function e34_private.guard_catalog_evidence() returns trigger
language plpgsql security invoker set search_path='' as $$begin
 if new is distinct from old then raise exception 'Catalog evidence is immutable; import a new fingerprint' using errcode='23514';end if;
 return new;
end $$;
revoke all on function e34_private.guard_catalog_evidence() from public,anon,authenticated;
create trigger catalog_receipt_immutable before update on public.catalog_source_receipts for each row execute function e34_private.guard_catalog_evidence();
create trigger catalog_fact_immutable before update on public.catalog_listing_facts for each row execute function e34_private.guard_catalog_evidence();

create function e34_private.stage_catalog_positions(after_position text default null,batch_size integer default 5000) returns text
language plpgsql security invoker set search_path='' as $$declare cursor_id text;begin
 if batch_size<1 or batch_size>10000 then raise exception 'Catalog batches must contain 1 to 10000 positions';end if;
 create temporary table if not exists catalog_compaction_batch (like public.part_assembly_positions including defaults) on commit drop;
 truncate pg_temp.catalog_compaction_batch;
 insert into pg_temp.catalog_compaction_batch select * from public.part_assembly_positions
 where after_position is null or id>after_position order by id limit batch_size;
 select max(id) into cursor_id from pg_temp.catalog_compaction_batch;
 if cursor_id is null then return null;end if;
 insert into public.catalog_source_receipts(assembly_id,context_id,source_url,source_sha256)
 select distinct assembly_id,context_id,source_url,decode(source_sha256,'hex') from pg_temp.catalog_compaction_batch on conflict do nothing;
 insert into public.catalog_listing_facts(part_id,reference,source_name,required_quantity,package_quantity,conditions,record_sha256)
 select distinct on(record_sha256) part_id,reference,source_name,required_quantity,package_quantity,conditions,decode(record_sha256,'hex')
 from pg_temp.catalog_compaction_batch order by record_sha256 on conflict do nothing;
 analyze pg_temp.catalog_compaction_batch;
 insert into public.catalog_positions(id,part_id,receipt_id,listing_id,active,first_seen_at,last_seen_at)
 select p.id,p.part_id,r.id,f.id,p.active,p.first_seen_at,p.last_seen_at from pg_temp.catalog_compaction_batch p
 join public.catalog_source_receipts r on r.assembly_id=p.assembly_id and r.source_sha256=decode(p.source_sha256,'hex')
 join public.catalog_listing_facts f on f.record_sha256=decode(p.record_sha256,'hex')
 on conflict(id) do update set part_id=excluded.part_id,receipt_id=excluded.receipt_id,listing_id=excluded.listing_id,
 active=excluded.active,first_seen_at=excluded.first_seen_at,last_seen_at=excluded.last_seen_at;
 return cursor_id;
end $$;
revoke all on function e34_private.stage_catalog_positions(text,integer) from public,anon,authenticated;
grant execute on function e34_private.stage_catalog_positions(text,integer) to service_role;
notify pgrst,'reload schema';
commit;
