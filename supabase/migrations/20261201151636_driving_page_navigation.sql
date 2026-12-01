begin;
create or replace function e34_private.valid_driving_preferences(p jsonb,actor uuid) returns boolean language plpgsql stable security definer set search_path='' as $$
declare k text;v jsonb;o jsonb;begin
 if jsonb_typeof(p)<>'object' or octet_length(p::text)>12000 then return false;end if;
 if exists(select 1 from jsonb_object_keys(p) x where x not in ('version','enabled','follow','garageId','buildId','perspective','scale','quality','effects','damage','audio','volume','assist','edgeScroll','reducedMotion','controls','input','surface','showAchievements','parked','layout','track','pageTravel')) then return false;end if;
 if not p ?& array['version','enabled','follow','garageId','buildId','perspective','scale','quality','effects','damage','audio','volume','assist','edgeScroll','reducedMotion','controls','input','surface','showAchievements','parked','layout'] then return false;end if;
 if p->'version' is distinct from '1'::jsonb or coalesce(p->>'follow','') not in ('technical','section','garage') or coalesce(p->>'perspective','') not in ('paper','overhead','perspective') or coalesce(p->>'quality','') not in ('low','balanced') or coalesce(p->>'controls','') not in ('both','arrows','wasd') or coalesce(p->>'input','') not in ('keys','touch','tilt','gamepad') or coalesce(p->>'surface','') not in ('asphalt','wet','gravel') then return false;end if;
 if p ? 'track' and (jsonb_typeof(p->'track') is distinct from 'string' or p->>'track' not in ('none','oval','circuit')) then return false;end if;
 if p ? 'pageTravel' and jsonb_typeof(p->'pageTravel') is distinct from 'boolean' then return false;end if;
 for k in select unnest(array['enabled','effects','damage','audio','assist','edgeScroll','reducedMotion','showAchievements']) loop if jsonb_typeof(p->k) is distinct from 'boolean' then return false;end if;end loop;
 if jsonb_typeof(p->'scale') is distinct from 'number' or (p->>'scale')::numeric not between .7 and 1.4 or jsonb_typeof(p->'volume') is distinct from 'number' or (p->>'volume')::numeric not between 0 and .6 then return false;end if;
 if p->>'garageId' is not null and not exists(select 1 from public.owned_vehicles where id=(p->>'garageId')::uuid and user_id=actor) then return false;end if;
 if p->>'buildId' is not null and not exists(select 1 from public.build_projects where id=(p->>'buildId')::uuid and user_id=actor) then return false;end if;
 v=p->'parked';if jsonb_typeof(v) is distinct from 'object' or (select count(*) from jsonb_object_keys(v))<>3 then return false;end if;
 for k in select unnest(array['x','y']) loop if jsonb_typeof(v->k) is distinct from 'number' or (v->>k)::numeric not between 0 and 1 then return false;end if;end loop;
 if jsonb_typeof(v->'yaw') is distinct from 'number' or (v->>'yaw')::numeric not between -3.141593 and 3.141593 then return false;end if;
 if jsonb_typeof(p->'layout') is distinct from 'array' or jsonb_array_length(p->'layout')>16 then return false;end if;
 if (select count(distinct x->>'id')<>count(*) from jsonb_array_elements(p->'layout') x) then return false;end if;
 for o in select value from jsonb_array_elements(p->'layout') loop
  if jsonb_typeof(o)<>'object' or (select count(*) from jsonb_object_keys(o))<>5 or (coalesce(o->>'id','')!~'^[a-zA-Z0-9-]{1,50}$' or o->>'id' like 'course-%') or coalesce(o->>'kind','') not in ('cone','barrier','barrel','tires','gate','ramp','cabinet') then return false;end if;
  for k in select unnest(array['x','y']) loop if jsonb_typeof(o->k) is distinct from 'number' or (o->>k)::numeric not between 0 and 1 then return false;end if;end loop;
  if jsonb_typeof(o->'angle') is distinct from 'number' or (o->>'angle')::numeric not between -3.141593 and 3.141593 then return false;end if;
  if o->>'kind'='cabinet' and not exists(select 1 from jsonb_array_elements(e34_private.driving_rewards(actor)) r where r->>'object'='cabinet' and (r->>'earned')::boolean) then return false;end if;
 end loop;
 return true;
exception when invalid_text_representation or numeric_value_out_of_range then return false;
end $$;
revoke all on function e34_private.valid_driving_preferences(jsonb,uuid) from public,anon,authenticated;
commit;
