begin;

insert into e34_private.build_references(id,revision,sha256) values
('e36-325i-coupe-manual',72,'7873de062f89066c893982cbe9361e794904d0a3e4eaf2c7ac210234007cf982')
on conflict(id,revision) do nothing;
do $$ begin
 if not exists(select 1 from e34_private.build_references where id='e36-325i-coupe-manual'
  and revision=72 and sha256='7873de062f89066c893982cbe9361e794904d0a3e4eaf2c7ac210234007cf982')
 then raise exception 'E36 reference pin differs from the release manifest';end if;
end $$;

commit;
