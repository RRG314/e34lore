begin;

alter table e34_private.maintenance_job
 add column delivery_scope text not null default 'test' check(delivery_scope in ('test','live')),
 add column test_user_id uuid references auth.users on delete set null;

create table e34_private.maintenance_manual_checks (
 user_id uuid primary key references auth.users on delete cascade,
 checked_at timestamptz not null default now()
);
alter table e34_private.maintenance_manual_checks enable row level security;
revoke all on e34_private.maintenance_manual_checks from public,anon,authenticated;

create function public.maintenance_check_claim(account uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare claimed uuid;begin
 insert into e34_private.maintenance_manual_checks(user_id) values(account)
 on conflict(user_id) do update set checked_at=now()
 where e34_private.maintenance_manual_checks.checked_at<now()-interval '1 minute'
 returning user_id into claimed;
 return claimed is not null;
end $$;
revoke all on function public.maintenance_check_claim(uuid) from public,anon,authenticated;
grant execute on function public.maintenance_check_claim(uuid) to service_role;

-- Server-only bootstrap. Vault holds the same worker key used by Cron and the
-- Edge Function. Existing VAPID credentials are retained across deployments.
create function public.maintenance_service_runtime(candidate jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare endpoint text;public_key text;private_key text;begin
 perform pg_advisory_xact_lock(hashtextextended('e34-maintenance-runtime',0));
 endpoint=candidate->>'endpoint';
 if endpoint is not null then
  if endpoint!~'^https://[a-z0-9]+\.supabase\.co/functions/v1/maintenance/dispatch$' then raise exception 'Invalid maintenance endpoint';end if;
  if not exists(select 1 from vault.secrets where name='e34_maintenance_url') then
   perform vault.create_secret(endpoint,'e34_maintenance_url','Maintenance dispatch endpoint');
  end if;
  if not exists(select 1 from vault.secrets where name='e34_maintenance_worker') then
   perform vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'e34_maintenance_worker','Maintenance dispatch authorization');
  end if;
 end if;
 public_key=candidate->>'publicKey';private_key=candidate->>'privateKey';
 if public_key is not null or private_key is not null then
  if public_key!~'^[A-Za-z0-9_-]{87}$' or private_key!~'^[A-Za-z0-9_-]{43}$' or public_key is null or private_key is null then raise exception 'Invalid VAPID credentials';end if;
  if exists(select 1 from vault.secrets where name='e34_maintenance_vapid_public')<>exists(select 1 from vault.secrets where name='e34_maintenance_vapid_private') then raise exception 'Incomplete VAPID credentials; restore the existing pair';end if;
  if not exists(select 1 from vault.secrets where name='e34_maintenance_vapid_public') then
   perform vault.create_secret(public_key,'e34_maintenance_vapid_public','Stable maintenance Web Push public key');
   perform vault.create_secret(private_key,'e34_maintenance_vapid_private','Stable maintenance Web Push private key');
  end if;
 end if;
 return jsonb_build_object(
  'workerKey',(select decrypted_secret from vault.decrypted_secrets where name='e34_maintenance_worker'),
  'publicKey',(select decrypted_secret from vault.decrypted_secrets where name='e34_maintenance_vapid_public'),
  'privateKey',(select decrypted_secret from vault.decrypted_secrets where name='e34_maintenance_vapid_private')
 );
end $$;
revoke all on function public.maintenance_service_runtime(jsonb) from public,anon,authenticated;
grant execute on function public.maintenance_service_runtime(jsonb) to service_role;

notify pgrst,'reload schema';
commit;
