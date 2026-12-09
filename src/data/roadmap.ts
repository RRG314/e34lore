export const roadmapStages = [
  { phase: "Current focus", title: "Polish the current site" },
  { phase: "Next", title: "Expand driving and part coverage" },
  { phase: "After that", title: "Factory equipment and more chassis" },
  { phase: "Long term", title: "A complete BMW reference" },
] as const;

export type RoadmapItem = {
  id: string;
  phase: (typeof roadmapStages)[number]["phase"];
  title: string;
  intro: string;
  items: string[];
  href: string;
  link: string;
  progress?: { date: string; note: string };
};

export const roadmapUpdates = [
  {
    date: "2026-12-09",
    title: "Featured cars, closer inspection and more driving choices",
    changes: [
      { title: "Two new featured demos", description: "Explore the BMW 2002 Turbo and custom BMW E92 335i. Open their panels, select individual parts, separate mechanical assemblies and put them back together.", href: "/community/cars", link: "Explore the featured cars" },
      { title: "More detail inside and out", description: "Updated seats, door trim, consoles, steering wheels and engine bays on both featured cars, with revised body surfaces, wheels and panel fit.", href: "/community/cars/demo/2002-turbo", link: "Inspect the 2002 Turbo" },
      { title: "A clearer homepage", description: "Each homepage starts with its own reference car. Featured demos follow in the hero reel and have their own cards and full inspection pages.", href: "/", link: "Visit the homepage" },
      { title: "Featured cars you can drive", description: "Both demos are available in miniature driving, with different handling and a Boost control for keyboard, touch and gamepad.", href: "/help", link: "Driving controls and guided tasks" },
    ],
  },
] as const;

export const roadmap: readonly RoadmapItem[] = [
  {
    id: "learning-the-site",
    phase: "Current focus",
    title: "Make the site easier to learn",
    intro: "Short, optional help for finding parts, using the models and keeping useful records.",
    items: [
      "Add a permanent Help area and task guides beside the real controls.",
      "Make camera, scanner and repair instructions practical on a phone and with a keyboard.",
      "Offer First Drive separately, with instructions for the selected controls.",
      "Check task completion and visitor feedback before expanding the guides.",
    ],
    href: "/help",
    link: "Help and guided tasks",
    progress: { date: "2026-12-09", note: "Featured cars now have clear demo labels and direct inspection links. Each homepage still opens with its own chassis reference." },
  },
  {
    id: "repair-workshop",
    phase: "Current focus",
    title: "Refine the E30, E34 and E36 references",
    intro: "The priority is better detail, accurate information and easier use of the cars already here.",
    items: [
      "Improve body, interior and mechanical detail, with correctly fitted trim, clips, fasteners and wiring routes.",
      "Check that panels open, parts separate and repair sequences show what needs to come off first.",
      "Fill gaps in verified tool sizes, part numbers, torque specifications and links to the right manual pages.",
      "Refine the shared component panel, linked diagrams and independent assembly separation across scanner, catalog and Repair.",
      "Extend source-backed access steps and exact component bindings where only an assembly or manual reference is available.",
      "Show the repairs that use a selected part, with source-backed removal, disconnection and refit steps kept distinct from visual references.",
    ],
    href: "/workshop?mode=repair",
    link: "Explore the current repairs",
    progress: { date: "2026-12-09", note: "The new featured demos use the shared part selection, isolation, opening and assembly controls. Detailed fit checks and source-backed repair coverage continue across the reference cars." },
  },
  {
    id: "scanner-accuracy",
    phase: "Current focus",
    title: "Make part scans more dependable",
    intro: "Improve recognition and comparison results while growing the reference-photo library.",
    items: [
      "Add reviewed photographs of loose and installed parts, including different angles and parts without readable numbers.",
      "Test similar-looking parts against each other and make uncertain results clear.",
      "Improve the choice of suggested parts, comparison pictures, catalog numbers and applicable vehicle configurations.",
      "Keep capture, retakes, confirmation and private Garage saves simple and repeatable.",
    ],
    href: "/scanner",
    link: "Open Part Scanner",
  },
  {
    id: "miniature-driving",
    phase: "Current focus",
    title: "Refine miniature driving and rewards",
    intro: "Polish the handling, controls and progression built around the actual Workshop models.",
    items: [
      "Keep drifting enjoyable and direction changes predictable across keyboard, touch and supported tilt controls.",
      "Refine the existing views, fading tire marks, damage, opening panels and obstacle placement.",
      "Balance XP, discovery activities and rewards, with reliable saved progress, per-car setups and obstacle layouts.",
      "Check performance, privacy and installed-app updates so driving stays optional and ordinary browsing remains easy.",
    ],
    href: "/account?driving=1",
    link: "Driving settings and progress",
    progress: { date: "2026-12-09", note: "Added the two featured cars with separate driving characteristics and Boost controls. Control consistency, phone testing and performance remain part of the current work." },
  },
  {
    id: "ownership-maintenance",
    phase: "Current focus",
    title: "Polish My Garage and community tools",
    intro: "Make it easier to keep useful records, find saved work and share selected experiences.",
    items: [
      "Check service history, schedules, mileage, receipts and costs against the correct saved car.",
      "Improve finding saved scans, parts, repair progress and photographs after signing back in.",
      "Refine discussions, replies, restoration updates and contribution reviews, with clear photo and publication choices.",
      "Complete opt-in email and browser reminders with delivery checks and straightforward settings.",
      "Bring selected service history, diagnostic notes, parts and photos into saved vehicle reports, with PDFs and private sharing.",
      "Validate report email receipt and device sharing before release.",
    ],
    href: "/garage",
    link: "Open My Garage",
  },
  {
    id: "specialist-finder",
    phase: "Current focus",
    title: "Improve specialist search and shop information",
    intro: "Refine the directory so owners can find relevant help and understand what each business offers.",
    items: [
      "Improve location searches, filters, map results and directions, with BMW and European experience easy to identify.",
      "Keep services, contact details, featured listings and dealer options accurate and clearly presented.",
      "Check shop reviews, suggested listings and corrections through the existing account and review process.",
    ],
    href: "/community/specialists",
    link: "Explore the specialist finder",
  },
  {
    id: "driving-expansion",
    phase: "Next",
    title: "Expand the driveable cars",
    intro: "Add more variety to miniature driving while keeping it light enough to use alongside the site.",
    items: [
      "Add supported vehicle configurations, wheels, paint choices and accessories using the same models as the Workshop.",
      "Expand handling adjustments, suspension behaviour and vehicle-specific driving characteristics.",
      "Add more courses, useful obstacles and driving challenges, followed by shared layouts and community challenges.",
      "Extend rewards through driving, technical exploration and reviewed contributions, with basic driving available immediately.",
    ],
    href: "/workshop?mode=explore",
    link: "Explore the current cars",
  },
  {
    id: "installed-configuration",
    phase: "Next",
    title: "Cover more parts and vehicle configurations",
    intro: "Extend the scanner, catalog and model coverage as verified references become available.",
    items: [
      "Fill remaining scanner categories and connect their results to the right catalog drawings, component locations and repair information.",
      "Expand catalog applicability across production dates, markets, engines, gearboxes and equipment options.",
      "Represent more body styles, factory options and accessories through shared assemblies where the real cars share parts.",
      "Keep modelled equipment and owner-recorded changes distinguishable from confirmed factory specifications.",
    ],
    href: "/workshop?mode=build",
    link: "Explore Build Studio",
  },
  {
    id: "vin-reconstruction",
    phase: "After that",
    title: "Learn more from the VIN",
    intro: "Extend basic vehicle identification with documented production and factory-equipment information.",
    items: [
      "Keep the existing VIN registry and basic lookup available, with a clearer guide to BMW VIN meanings.",
      "Add factory records and option decoding when reliable sources and access permissions are available.",
      "Let owners compare original equipment with installed parts and keep supporting documents private.",
    ],
    href: "/garage/vins",
    link: "Open VIN registry",
  },
  {
    id: "e-generations",
    phase: "After that",
    title: "Bring in more BMW generations",
    intro: "Expand the range after the current references and everyday tools reach a consistent standard.",
    items: [
      "Build references for further favourites, including E28, E32, E39 and E46.",
      "Give each chassis its own models, catalog coverage, service procedures and electrical references.",
      "Keep every car in the same account and My Garage as the collection grows.",
    ],
    href: "/vehicles",
    link: "See the vehicles available today",
  },
  {
    id: "complete-reference",
    phase: "Long term",
    title: "A complete interactive BMW reference",
    intro: "The goal is to make every BMW model explorable, from the assembled car to its individual parts.",
    items: [
      "Inspect, isolate and disassemble complete vehicle systems across the BMW range.",
      "Bring accurate geometry, harness routing, applicable parts and service information together around each component.",
      "Grow the reference with reviewed models, photographs, corrections and repair experience from owners and specialists.",
    ],
    href: "/community",
    link: "Join the owner community",
  },
];
