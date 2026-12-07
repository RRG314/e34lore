-- Register immutable Compact references without changing saved vehicles or media.
insert into e34_private.build_references(id,revision,sha256) values
('e36-318ti-compact-manual',7,'7ca5570234c9a7d0ebbf696ea6145e147bc996d81505e4c22ecdd19fbfed8bfd'),
('e36-318ti-compact-manual',8,'a35c5af2b1d2c1da94b2db006231f0c556e05b9a0a6a00900a48971bc64089a8'),
('e36-318ti-compact-manual',9,'193f5ddbf538de862328761234ee3bb8385c566700b97ed35fee2707f5524bd1'),
('e36-318ti-compact-manual',10,'66bbc1fd46b7536eaa34a167291d87d1cc7ad139370ae97e10e0bffd596e54b9')
on conflict(id,revision) do nothing;
do $$begin
 if exists(select 1 from (values
('e36-318ti-compact-manual',7,'7ca5570234c9a7d0ebbf696ea6145e147bc996d81505e4c22ecdd19fbfed8bfd'),
('e36-318ti-compact-manual',8,'a35c5af2b1d2c1da94b2db006231f0c556e05b9a0a6a00900a48971bc64089a8'),
('e36-318ti-compact-manual',9,'193f5ddbf538de862328761234ee3bb8385c566700b97ed35fee2707f5524bd1'),
('e36-318ti-compact-manual',10,'66bbc1fd46b7536eaa34a167291d87d1cc7ad139370ae97e10e0bffd596e54b9')
 ) as expected(id,revision,sha256) left join e34_private.build_references actual using(id,revision) where actual.sha256 is distinct from expected.sha256) then raise exception 'Compact reference hash mismatch'; end if;
end$$;
