begin;

create or replace function e34_private.guard_sponsor_recognition() returns trigger language plpgsql security definer set search_path='' as $$
declare k text;v jsonb;begin
 if new.arrangement='complimentary' and new.contract_cents is distinct from 0 then raise exception 'Complimentary sponsorship must have a zero fee.';end if;
 if new.arrangement='complimentary' and new.billing_status not in ('unbilled','cancelled') then raise exception 'Complimentary recognition does not require invoices or payment receipts.';end if;
 if new.designation='founding' and new.founding_since is null then raise exception 'Record the founding recognition date.';end if;
 if new.logo_url is not null and e34_private.sponsor_public_host(new.logo_url) is null then raise exception 'Use a public HTTPS logo URL without private credentials.';end if;
 for k,v in select key,value from jsonb_each(new.public_links) loop
  if k='phone' then
   if jsonb_typeof(v)<>'string' or v#>>'{}' !~ '^\+?[0-9 ()-]{7,30}$' then raise exception 'Use a public business phone number.';end if;
  elsif k in ('appointment','facebook','instagram','builds') then
   if jsonb_typeof(v)<>'string' or e34_private.sponsor_public_host(v#>>'{}') is null then raise exception 'Use public HTTPS business links.';end if;
  elsif k='hero_references' then
   if jsonb_typeof(v)<>'array' or jsonb_array_length(v)>30 or exists(select 1 from jsonb_array_elements(v) x where jsonb_typeof(x)<>'string' or x#>>'{}' !~ '^e(30|34|36)-[a-z0-9-]{1,140}$') then raise exception 'Choose supported homepage vehicle references.';end if;
  elsif k='featured' then
   if jsonb_typeof(v)<>'array' or jsonb_array_length(v)>10 or exists(select 1 from jsonb_array_elements_text(v) x where x not in ('custom-e92-335i','2002-turbo')) then raise exception 'Choose a supported featured vehicle.';end if;
  else raise exception 'Unsupported public business information.';end if;
 end loop;
 if tg_op='INSERT' then new.branding_approved_at=null;
 elsif (new.name,new.website_url,new.logo_url,new.public_description,new.business_slug,new.branding_permission,new.public_links)
 is distinct from (old.name,old.website_url,old.logo_url,old.public_description,old.business_slug,old.branding_permission,old.public_links) then
  new.branding_approved_at=null;new.recognition_status='inactive';
 end if;
 if new.branding_approved_at is not null and length(trim(new.branding_permission))<10 then raise exception 'Record permission before approving business branding.';end if;
 if new.recognition_status='active' and (new.recognition_start is null or new.status<>'approved' or new.branding_approved_at is null) then raise exception 'Approve the branding and agreement and record the start date before publication.';end if;
 return new;
end $$;

revoke all on function e34_private.guard_sponsor_recognition() from public,anon,authenticated;
commit;
