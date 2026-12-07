begin;

insert into public.vehicle_models(id,name,engines,coverage,series)
values('e36-318ti','318ti Compact',array['M42','M44'],
 'M42 and M44 production variants. Match the engine, production date and equipment to the source selection.','e36')
on conflict(id) do nothing;

insert into public.community_tags(id,label,family)
values('model:e36-318ti','E36 318ti Compact','Model'),
 ('engine:m42','M42','Engine'),('engine:m44','M44','Engine')
on conflict(id) do nothing;

commit;
