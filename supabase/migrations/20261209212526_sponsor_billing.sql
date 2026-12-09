begin;
create table e34_private.sponsor_billing_accounts(
 sponsorship_id uuid primary key references e34_private.sponsorships,
 customer_id text unique check(customer_id ~ '^cus_[A-Za-z0-9]+$'),
 subscription_id text unique check(subscription_id ~ '^sub_[A-Za-z0-9]+$'),
 status text not null default 'not_started' check(status in ('not_started','incomplete','incomplete_expired','trialing','active','past_due','canceled','unpaid','paused')),
 test_mode boolean not null default true check(test_mode),
 checkout_request uuid,checkout_expires_at timestamptz,
 observed_at timestamptz,created_at timestamptz not null default now()
);
create table e34_private.sponsor_checkout_requests(
 id uuid primary key,sponsorship_id uuid not null references e34_private.sponsorships,user_id uuid not null references auth.users on delete cascade,created_at timestamptz not null default now()
);
create index sponsor_checkout_limits on e34_private.sponsor_checkout_requests(sponsorship_id,created_at);
create table e34_private.sponsor_billing_events(
 id text primary key check(id ~ '^evt_[A-Za-z0-9]+$'),sponsorship_id uuid not null references e34_private.sponsorships,
 event_type text not null check(length(event_type)<100),received_at timestamptz not null default now()
);
alter table e34_private.sponsor_billing_accounts enable row level security;
alter table e34_private.sponsor_checkout_requests enable row level security;
alter table e34_private.sponsor_billing_events enable row level security;
revoke all on e34_private.sponsor_billing_accounts,e34_private.sponsor_checkout_requests,e34_private.sponsor_billing_events from public,anon,authenticated;

create function public.sponsor_billing_access(target_sponsor uuid,request_id uuid,portal boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid=e34_private.sponsor_member();s e34_private.sponsorships;b e34_private.sponsor_billing_accounts;begin
 perform pg_advisory_xact_lock(hashtextextended('sponsor-checkout:'||target_sponsor::text,0));
 select * into s from e34_private.sponsorships where id=target_sponsor and (owner_user_id=u or e34_private.commercial_admin());
 if s.id is null then raise exception 'Sponsorship not found.' using errcode='42501';end if;
 if s.arrangement='complimentary' or coalesce(s.contract_cents,0)=0 then raise exception 'Complimentary sponsors do not use billing.';end if;
 if s.status<>'approved' or s.billing_period<>'monthly' then raise exception 'Approve a monthly agreement before opening checkout.';end if;
 insert into e34_private.sponsor_billing_accounts(sponsorship_id) values(s.id) on conflict do nothing;
 select * into b from e34_private.sponsor_billing_accounts where sponsorship_id=s.id;
 if portal and b.customer_id is null then raise exception 'Billing has not started.';end if;
 if not portal and b.subscription_id is not null and b.status not in ('canceled','incomplete_expired') then raise exception 'Use billing settings for the existing subscription.';end if;
 if request_id is null then raise exception 'A checkout request ID is required.';end if;
 if exists(select 1 from e34_private.sponsor_checkout_requests where id=request_id and (sponsorship_id<>s.id or user_id<>u)) then raise exception 'Invalid checkout request.';end if;
 if not exists(select 1 from e34_private.sponsor_checkout_requests where id=request_id) then
  if (select count(*) from e34_private.sponsor_checkout_requests where sponsorship_id=s.id and created_at>now()-interval '1 day')>=5 then raise exception 'Too many billing requests today. Try again tomorrow.';end if;
  insert into e34_private.sponsor_checkout_requests(id,sponsorship_id,user_id) values(request_id,s.id,u);
 end if;
 if not portal and (b.checkout_expires_at is null or b.checkout_expires_at<=now()) then
  update e34_private.sponsor_billing_accounts set checkout_request=request_id,checkout_expires_at=now()+interval '31 minutes' where sponsorship_id=s.id returning * into b;
 end if;
 return jsonb_build_object('id',s.id,'name',s.name,'amount',s.contract_cents,'currency',lower(s.currency),'customer_id',b.customer_id,'checkout_request',b.checkout_request,'checkout_expires_at',b.checkout_expires_at);
end $$;
create function public.sponsor_billing_customer(target_sponsor uuid,customer text) returns void language plpgsql security definer set search_path='' as $$
begin
 if customer !~ '^cus_[A-Za-z0-9]+$' then raise exception 'Invalid billing customer.';end if;
 update e34_private.sponsor_billing_accounts set customer_id=customer where sponsorship_id=target_sponsor and (customer_id is null or customer_id=customer);
 if not found then raise exception 'Billing customer does not match the agreement.';end if;
end $$;

create function public.sponsor_billing_sync(payload jsonb) returns boolean language plpgsql security definer set search_path='' as $$
declare s e34_private.sponsorships;b e34_private.sponsor_billing_accounts;begin
 if jsonb_typeof(payload)<>'object' or octet_length(payload::text)>4000 or payload->>'test_mode' is distinct from 'true' or payload->>'event_id' !~ '^evt_[A-Za-z0-9]+$' then raise exception 'Invalid sandbox billing event.';end if;
 select * into b from e34_private.sponsor_billing_accounts where customer_id=payload->>'customer_id' for update;
 if b.sponsorship_id is null then return false;end if;
 select * into s from e34_private.sponsorships where id=b.sponsorship_id for update;
 if s.arrangement<>'paid' then raise exception 'Complimentary sponsors cannot receive billing events.';end if;
 if payload->>'sponsorship_id' is distinct from s.id::text then raise exception 'Billing agreement does not match.';end if;
 insert into e34_private.sponsor_billing_events(id,sponsorship_id,event_type) values(payload->>'event_id',s.id,payload->>'event_type') on conflict do nothing;
 if not found then return false;end if;
 if b.observed_at is null or (payload->>'observed_at')::timestamptz>=b.observed_at then
  update e34_private.sponsor_billing_accounts set subscription_id=payload->>'subscription_id',status=payload->>'status',observed_at=(payload->>'observed_at')::timestamptz where sponsorship_id=s.id;
  if payload->>'status' in ('past_due','canceled','unpaid','incomplete_expired','paused') then
   update e34_private.sponsorships set recognition_status='inactive' where id=s.id;
  end if;
 end if;
 -- Sandbox receipts stay outside the production revenue and payment ledgers.
 -- A successful redirect or test payment never approves a public placement.
 return true;
end $$;
create function public.sponsor_billing_details(target_sponsor uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid=e34_private.sponsor_member();begin
 if not exists(select 1 from e34_private.sponsorships where id=target_sponsor and (owner_user_id=u or e34_private.commercial_admin())) then raise exception 'Sponsorship not found.' using errcode='42501';end if;
 return coalesce((select jsonb_build_object('status',status,'test_mode',test_mode,'observed_at',observed_at) from e34_private.sponsor_billing_accounts where sponsorship_id=target_sponsor),'{"status":"not_started","test_mode":true,"observed_at":null}'::jsonb);
end $$;
revoke all on function public.sponsor_billing_details(uuid) from public,anon;
grant execute on function public.sponsor_billing_details(uuid) to authenticated;
revoke all on function public.sponsor_billing_access(uuid,uuid,boolean),public.sponsor_billing_customer(uuid,text),public.sponsor_billing_sync(jsonb) from public,anon,authenticated;
grant execute on function public.sponsor_billing_access(uuid,uuid,boolean) to authenticated;
grant execute on function public.sponsor_billing_customer(uuid,text),public.sponsor_billing_sync(jsonb) to service_role;
commit;
