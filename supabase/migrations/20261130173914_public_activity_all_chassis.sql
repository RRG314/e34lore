-- Fixed daily categories only. Existing grants and 90-day retention are retained.
create or replace function e34_private.record_usage(area_name text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if area_name is null or length(area_name) > 32 or (
    area_name not in ('home','reference','manual','guides','catalog','workshop','diagnostics','community','cars','app')
    and area_name !~ '^e(30|34|36):(page_view|scanner_open|scanner_capture|scanner_result|scanner_confirm|component_select|assembly_view|explode|search|search_result|guide_step|diagnostic_complete)$'
  ) then return; end if;

  insert into e34_private.usage_daily(day,area,opens)
  values((statement_timestamp() at time zone 'UTC')::date,area_name,1)
  on conflict(day,area) do update set opens=e34_private.usage_daily.opens+1
  where e34_private.usage_daily.opens<1000000;
end$$;
