export type RoadmapItem = {
  id: string;
  phase: 'Current focus' | 'Next' | 'After that' | 'Long term';
  title: string;
  intro: string;
  items: string[];
  href: string;
  link: string;
};

export const roadmap: readonly RoadmapItem[] = [
  {
    id: 'repair-workshop', phase: 'Current focus', title: 'Complete the three reference cars',
    intro: 'Bring the E30 325i, E34 525i and E36 325i to a consistent level of detail and usefulness before expanding the range.',
    items: [
      'Refine the body, interior and mechanical assemblies, including the trim, clips and fasteners that connect them.',
      'Connect more removal and refitting sequences to the correct tools, torque specifications, catalog drawings and manual pages.',
      'Extend the wiring routes and connector references, and improve identification of parts from real photographs.',
      'Keep the path from a selected part to its repair and saved Garage record straightforward on phone and desktop.',
    ],
    href: '/workshop?mode=repair', link: 'Explore the current repairs',
  },
  {
    id:'specialist-finder',phase:'Current focus',title:'Find the right people for the work',
    intro:'Expand the existing workshop listings into a searchable specialist finder, connected to the cars and repairs.',
    items:['Search by town, postal code or map area, with services and documented vehicle experience.','Let owners suggest businesses and describe work they have had done, with review before publication.','Add further authorized sources and international coverage, then business portfolios and availability.'],
    href:'/community/specialists',link:'Explore the specialist finder',
  },
  {
    id: 'installed-configuration', phase: 'Next', title: 'Match the BMW you own',
    intro: 'Broaden E30, E34 and E36 coverage beyond the initial reference configurations.',
    items: [
      'Add more body styles, engines, gearboxes and M variants using shared assemblies where the real cars share parts.',
      'Show factory options, equipment packages and accessories in the model.',
      'Use VIN and production information to narrow the reference, alongside changes recorded by the owner.',
    ],
    href: '/workshop?mode=build', link: 'Explore Build Studio',
  },
  {
    id: 'e-generations', phase: 'After that', title: 'Bring in more BMW generations',
    intro: 'Expand to further chassis with the same connected vehicle, parts and service tools.',
    items: [
      'Build references for further favourites, including E28, E32, E39 and E46.',
      'Give each chassis its own models, catalog coverage, service procedures and electrical references.',
      'Keep every car in the same account and My Garage as the collection grows.',
    ],
    href: '/vehicles', link: 'See the vehicles available today',
  },
  {
    id: 'complete-reference', phase: 'Long term', title: 'A complete interactive BMW reference',
    intro: 'The goal is to make every BMW model explorable, from the assembled car to its individual parts.',
    items: [
      'Inspect, isolate and disassemble complete vehicle systems across the BMW range.',
      'Find the applicable parts, wiring and service information from the same component workspace.',
      'Grow the reference with reviewed models, photographs, corrections and repair experience contributed by owners and specialists.',
    ],
    href: '/community', link: 'Join the owner community',
  },
];
