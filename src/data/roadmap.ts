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
};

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
