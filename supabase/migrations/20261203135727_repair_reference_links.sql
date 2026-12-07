begin;

insert into e34_private.build_references(id,revision,sha256) values
('e30-325i-coupe-manual',1205,'666b59569e8f6e3c15ea830a24b2c7752f54c09a51c62e1cb7d2a46e3d6284e6'),
('e34-525i-sedan-automatic',1060,'126aca743fbc6eef673b35c24155a611cacb2e7ba1b744b95ee63502dda63306')
on conflict(id,revision) do nothing;
do $$ begin
 if not exists(select 1 from e34_private.build_references where id='e30-325i-coupe-manual' and revision=1205 and sha256='666b59569e8f6e3c15ea830a24b2c7752f54c09a51c62e1cb7d2a46e3d6284e6')
 then raise exception 'Repair reference pin differs from the release manifest';end if;
end $$;
do $$ begin
 if not exists(select 1 from e34_private.build_references where id='e34-525i-sedan-automatic' and revision=1060 and sha256='126aca743fbc6eef673b35c24155a611cacb2e7ba1b744b95ee63502dda63306')
 then raise exception 'Repair reference pin differs from the release manifest';end if;
end $$;

commit;
