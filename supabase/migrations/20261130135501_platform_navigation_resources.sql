-- Public navigation and chassis page identities. No member records are changed.
insert into e34_private.analytics_resources(id,path,title,kind) values
('/e34','/e34','E34 home','page'),
('/e36','/e36','E36 Home','page'),
('/e36/diagnostics','/e36/diagnostics','E36 Diagnostics','page'),
('/e36/electrical','/e36/electrical','E36 Wiring & electrical','page'),
('/e36/encyclopedia','/e36/encyclopedia','E36 Encyclopedia','page'),
('/e36/manual','/e36/manual','E36 Service manual','page'),
('/e36/parts/catalog','/e36/parts/catalog','E36 OEM catalog','page'),
('/e36/quick-reference','/e36/quick-reference','E36 Quick reference','page'),
('/e36/repairs','/e36/repairs','E36 Repair walkthroughs','page'),
('/e36/resources','/e36/resources','E36 Resources','page'),
('/e36/scanner','/e36/scanner','E36 Part Scanner','page'),
('/e36/search','/e36/search','E36 Site search','page'),
('/e36/workshop','/e36/workshop','E36 Workshop','page'),
('/library','/library','Technical library','page'),
('/vehicles','/vehicles','Vehicle directory','page')
on conflict(id) do update set path=excluded.path,title=excluded.title,kind=excluded.kind;
