-- Immutable references remain registered so saved cars and scans retain their model version.
insert into e34_private.build_references(id,revision,sha256) values
('e34-reconstruction-reference',39,'6ef63dee732b00e887cdd2b51fe8037993d3289b3c77eeddd3b7477ca24dc769'),
('e34-530i-sedan-manual',40,'c26bf237e37cc2116db4afe339b1323f7eae9459438d6587f4a1f49841ac4d6a'),
('e34-530i-sedan-automatic',41,'f9dbfe65925b77fee01d9937f5bd5e82ebc38789e8f389bb991a3eff963d40b7'),
('e34-535i-sedan-manual',42,'0bb25a9f869b810efeb6780aee0e15939b51b8337d85111b07d6f2e146a1e3b9'),
('e34-535i-sedan-automatic',43,'c259fe1e12021aa52bc68e10c19ace4449d4b73acd52833d0f9b3eef0047b404'),
('e34-540i-sedan-manual',44,'63a3e77a6589b9bf103a99144a56d189a51cfc309ad2e771945227b0301082a4'),
('e34-540i-sedan-automatic',45,'267cafbcb2f8eca75761c293c017c17e6b40e2207cb636f104b3b2770d90f2f5'),
('e34-530i-touring-manual',46,'cae467662568002d6f9cf83ea52d6d833df734c3c8b040fc8cb4be44fffbb082'),
('e34-530i-touring-automatic',47,'486d5ae63627523a0bd769299fdd1791b5c53e338357799095f39360a1a85c85'),
('e34-525i-sedan-automatic',1061,'d8f69a172d7eb5346e9a29c2b8986c63b70908f5ae920f498b638901cb974c1c'),
('e30-325i-coupe-manual',1211,'3e3201b61202f72b99fc7a4819c3e14d4916eab96873d9dc10624ab816965043'),
('e30-325i-coupe-automatic',1189,'935313d29782a705bd9fa9f1f74170195ec1ca072fde4ccde530c6a2cee31f3f'),
('e30-325i-coupe-rear-spoiler',1190,'57656a5c9286e49a640e3c11a640138448aa4c3cdf75c49c20f09a162513b85b'),
('e36-325i-coupe-manual',72,'7873de062f89066c893982cbe9361e794904d0a3e4eaf2c7ac210234007cf982'),
('e36-318ti-compact-manual',6,'8126f9bd5c55f29e6809f59d37f9845e11b9a687d7f5762b33dc6545afd0593e'),
('e36-318ti-compact-manual',1,'2f9f6ede38ee92d14fae3152fbe4e98e14add04b33e3c42204c96e9d76833090'),
('e36-318ti-compact-manual',2,'8f6bbbc0a67e9f811c506717956f5b21d0ede55ba59060ccd09ee2cf2e24e70b'),
('e36-318ti-compact-manual',3,'0220913a3bc47784c51a291e769a203090377154d749cc4a51a4d6b187dcc350'),
('e36-318ti-compact-manual',4,'b6dab6f2ddf53a2b485d398e2ac45a1532dd1290e8cce2b2db8b45659c03fff9')
on conflict(id,revision) do nothing;
do $$begin
 if exists(select 1 from (values
('e34-reconstruction-reference',39,'6ef63dee732b00e887cdd2b51fe8037993d3289b3c77eeddd3b7477ca24dc769'),
('e34-530i-sedan-manual',40,'c26bf237e37cc2116db4afe339b1323f7eae9459438d6587f4a1f49841ac4d6a'),
('e34-530i-sedan-automatic',41,'f9dbfe65925b77fee01d9937f5bd5e82ebc38789e8f389bb991a3eff963d40b7'),
('e34-535i-sedan-manual',42,'0bb25a9f869b810efeb6780aee0e15939b51b8337d85111b07d6f2e146a1e3b9'),
('e34-535i-sedan-automatic',43,'c259fe1e12021aa52bc68e10c19ace4449d4b73acd52833d0f9b3eef0047b404'),
('e34-540i-sedan-manual',44,'63a3e77a6589b9bf103a99144a56d189a51cfc309ad2e771945227b0301082a4'),
('e34-540i-sedan-automatic',45,'267cafbcb2f8eca75761c293c017c17e6b40e2207cb636f104b3b2770d90f2f5'),
('e34-530i-touring-manual',46,'cae467662568002d6f9cf83ea52d6d833df734c3c8b040fc8cb4be44fffbb082'),
('e34-530i-touring-automatic',47,'486d5ae63627523a0bd769299fdd1791b5c53e338357799095f39360a1a85c85'),
('e34-525i-sedan-automatic',1061,'d8f69a172d7eb5346e9a29c2b8986c63b70908f5ae920f498b638901cb974c1c'),
('e30-325i-coupe-manual',1211,'3e3201b61202f72b99fc7a4819c3e14d4916eab96873d9dc10624ab816965043'),
('e30-325i-coupe-automatic',1189,'935313d29782a705bd9fa9f1f74170195ec1ca072fde4ccde530c6a2cee31f3f'),
('e30-325i-coupe-rear-spoiler',1190,'57656a5c9286e49a640e3c11a640138448aa4c3cdf75c49c20f09a162513b85b'),
('e36-325i-coupe-manual',72,'7873de062f89066c893982cbe9361e794904d0a3e4eaf2c7ac210234007cf982'),
('e36-318ti-compact-manual',6,'8126f9bd5c55f29e6809f59d37f9845e11b9a687d7f5762b33dc6545afd0593e'),
('e36-318ti-compact-manual',1,'2f9f6ede38ee92d14fae3152fbe4e98e14add04b33e3c42204c96e9d76833090'),
('e36-318ti-compact-manual',2,'8f6bbbc0a67e9f811c506717956f5b21d0ede55ba59060ccd09ee2cf2e24e70b'),
('e36-318ti-compact-manual',3,'0220913a3bc47784c51a291e769a203090377154d749cc4a51a4d6b187dcc350'),
('e36-318ti-compact-manual',4,'b6dab6f2ddf53a2b485d398e2ac45a1532dd1290e8cce2b2db8b45659c03fff9')
)as expected(id,revision,sha256) left join e34_private.build_references r using(id,revision) where r.sha256 is distinct from expected.sha256)then raise exception 'An existing model reference differs from this release';end if;
end$$;
