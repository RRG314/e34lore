import {seriesDefinitions,type Series} from '../series/registry';

/** Original editorial prompts, not member posts or approved repair procedures. */
export const communityCategories = [
  {
    id: "technical",
    name: "Technical Help & Troubleshooting",
    description: "Symptoms, measurements and the next useful test.",
    template: "troubleshooting",
  },
  {
    id: "maintenance",
    name: "Maintenance, Repairs & DIY",
    description: "Service planning, repair records and documented outcomes.",
    template: "repair",
  },
  {
    id: "modifications",
    name: "Performance, Modifications & Swaps",
    description:
      "Changes to the original configuration, with the details that matter.",
    template: "modification",
  },
  {
    id: "restorations",
    name: "Restorations & Build Journals",
    description:
      "Long-term projects, condition records and restoration decisions.",
    template: "restoration",
  },
  {
    id: "parts",
    name: "Parts, Compatibility & Sourcing",
    description: "Identify a part. Check the conditions. Document the fit.",
    template: "interchange",
  },
  {
    id: "general",
    name: "General E34 Community",
    description: "Introductions, ownership and life with an E34.",
    template: "general",
  },
  {
    id: "research",
    name: "Technical Research & Documentation",
    description: "Compare sources, resolve ambiguities and submit evidence.",
    template: "research",
  },
  {
    id: "support",
    name: "Announcements, Feedback & Site Support",
    description: "Community standards, corrections and site support.",
    template: "general",
  },
] as const;
export const discussionTemplates = {
  troubleshooting: {
    label: "Troubleshooting question",
    fields: [
      "Vehicle and installed configuration",
      "Symptom and conditions",
      "Recent work or changes",
      "Tests performed — method, units and result",
      "Sources consulted",
      "Question / next test",
      "Outcome (add when resolved)",
    ],
  },
  repair: {
    label: "Repair walkthrough / write-up",
    fields: [
      "Vehicle and applicability",
      "Symptoms and confirmed cause",
      "Manual pages and original source links",
      "Tools, parts, consumables and time taken",
      "Step-by-step repair and differences from the source",
      "Photo or video links for each stage (your own or credited originals)",
      "Checks, measured results and outcome",
      "Uncertainties and follow-up",
    ],
  },
  interchange: {
    label: "Parts interchange report",
    fields: [
      "Recipient configuration and production date",
      "Original part number and catalog position",
      "Candidate / donor part and configuration",
      "Catalog conditions and source date",
      "Physical comparison and measurements",
      "Installation and operating evidence",
      "Limits — what this report does not establish",
    ],
  },
  restoration: {
    label: "Restoration journal",
    fields: [
      "Vehicle and project scope",
      "Starting condition",
      "Priorities and budget assumptions",
      "Inspection findings",
      "Work log — date, parts and method",
      "Decisions and unresolved questions",
      "Next milestone",
    ],
  },
  modification: {
    label: "Modification project",
    fields: [
      "Original and installed configuration",
      "Goal and intended use",
      "Proposed changes and dependencies",
      "Supporting evidence / measurements",
      "Brakes, cooling, electrical and control-system implications",
      "Validation plan and results",
      "Open questions",
    ],
  },
  research: {
    label: "Technical evidence submission",
    fields: [
      "Technical question and affected configurations",
      "Source title / revision / page",
      "Observed discrepancy",
      "Evidence and measurement method",
      "Proposed clarification",
      "Remaining uncertainty",
      "Rights / permission for contributed material",
    ],
  },
  general: {
    label: "General discussion",
    fields: [
      "Topic and context",
      "Your experience or question",
      "What would help other members contribute?",
    ],
  },
} as const;
export type TemplateId = keyof typeof discussionTemplates;
export function templateBody(id: TemplateId) {
  return discussionTemplates[id].fields.map((x) => x + ":\n").join("\n");
}
export const feedbackReasons = [
  ["configuration", "Wrong vehicle or hardware"],
  ["incorrect", "Incorrect method or information"],
  ["unsafe", "Safety concern"],
  ["unsupported", "Evidence does not support the claim"],
  ["outdated", "Outdated information"],
  ["other", "Another technical concern"],
] as const;
const baseTags = [
  ...[
    "518i",
    "518g",
    "520i",
    "525i",
    "525ix",
    "530i",
    "535i",
    "540i",
    "524td",
    "525td",
    "525tds",
    "m5",
  ].map((x) => ({
    id: "model:" + x,
    label: x === "m5" ? "M5" : x === "525ix" ? "525iX" : x,
    family: "Model",
  })),
  ...[
    "M20",
    "M21",
    "M30",
    "M40",
    "M43",
    "M50",
    "M50TU",
    "M51",
    "M60",
    "S38",
  ].map((x) => ({
    id: "engine:" + x.toLowerCase(),
    label: x,
    family: "Engine",
  })),
  ...["manual", "automatic"].map((x) => ({
    id: "transmission:" + x,
    label: x,
    family: "Transmission",
  })),
  ...[
    "cooling",
    "engine",
    "electrical",
    "fuel",
    "brakes",
    "suspension",
    "steering",
    "body",
    "interior",
    "hvac",
    "drivetrain",
  ].map((x) => ({ id: "system:" + x, label: x, family: "System" })),
  ...[
    "no-start",
    "overheating",
    "vibration",
    "leak",
    "noise",
    "intermittent",
  ].map((x) => ({ id: "symptom:" + x, label: x, family: "Symptom" })),
  ...["inspection", "diagnosis", "replacement", "preventive"].map((x) => ({
    id: "repair:" + x,
    label: x,
    family: "Repair",
  })),
  ...["engine-swap", "suspension", "brakes", "electrical"].map((x) => ({
    id: "modification:" + x,
    label: x,
    family: "Modification",
  })),
  ...["early", "late", "unknown"].map((x) => ({
    id: "production:" + x,
    label: x,
    family: "Production",
  })),
  ...["sedan", "touring"].map((x) => ({
    id: "body:" + x,
    label: x,
    family: "Body",
  })),
  ...["question", "owner-reported", "evidence-needed"].map((x) => ({
    id: "status:" + x,
    label: x,
    family: "Technical status",
  })),
];
const additionalTags = Object.entries(seriesDefinitions).flatMap(([series,definition])=>[
  ...(series==='e34'?[]:definition.models.map(model=>({id:'model:'+series+'-'+model.id.toLowerCase(),label:series.toUpperCase()+' '+model.id,family:'Model'}))),
  ...definition.models.flatMap(model=>model.engines).map(engine=>({id:'engine:'+engine.toLowerCase(),label:engine,family:'Engine'})),
  ...definition.bodies.map(body=>({id:'body:'+body.toLowerCase().replaceAll(' ','-'),label:body,family:'Body'})),
]);
export const communityTags = [...new Map([...baseTags,...additionalTags].map(tag=>[tag.id,tag])).values()];
export function communityTagsForSeries(series:Series) {
 const definition=seriesDefinitions[series];
 const models=new Set(definition.models.map(model=>'model:'+(series==='e34'?'':series+'-')+model.id.toLowerCase()));
 const engines=new Set(definition.models.flatMap(model=>model.engines).map(engine=>'engine:'+engine.toLowerCase()));
 const bodies=new Set(definition.bodies.map(body=>'body:'+body.toLowerCase().replaceAll(' ','-')));
 return communityTags.filter(tag=>tag.family==='Model'?models.has(tag.id):tag.family==='Engine'?engines.has(tag.id):tag.family==='Body'?bodies.has(tag.id):true);
}
type Source = { label: string; href: string };
export const communitySources: Record<string, Source> = {
  manual: {
    label: "Uploaded Bentley manual — scope and chapter index",
    href: "/resources#chapters",
  },
  cooling: {
    label: "Cooling inspection reference · PDF 205–206",
    href: "/guides/cooling-system-visual-check",
  },
  fan: {
    label: "Cooling fan / airflow reference · PDF 205, 207",
    href: "/guides/cooling-fan-airflow-check",
  },
  pump: {
    label: "M50 water-pump planning · PDF 212–213",
    href: "/guides/m50-water-pump-job-planning",
  },
  battery: {
    label: "Battery connections reference · PDF 163",
    href: "/guides/battery-connections-first-check",
  },
  strut: {
    label: "Front-strut identification · PDF 277–280",
    href: "/guides/front-strut-component-identification",
  },
  engine: {
    label: "Identify the installed engine · PDF 5, 43",
    href: "/guides/identify-your-engine",
  },
  catalog: {
    label: "Owned E34 parts catalog — source conditions and drawing positions",
    href: "/parts/catalog",
  },
  evidence: {
    label: "How fitment evidence is evaluated",
    href: "/articles/fitment-evidence",
  },
  bmw: {
    label: "BMW Group Classic — 525i E34 model history",
    href: "https://www.bmwgroup-classic.com/en/models/bmw-classics/product-description-page.ad-152-1.bmw-525i-e34.html",
  },
  belt: {
    label: "BMWPartsDeal — 1994 525i Touring belt-drive catalog",
    href: "https://www.bmwpartsdeal.com/parts-list/1994-bmw-525i-wagon_e34/engine/belt_drive_water_pump_alternator.html",
  },
};
export type Editorial = {
  slug: string;
  category: string;
  title: string;
  summary: string;
  paragraphs: string[];
  prompts: string[];
  sources: string[];
  kind: "resource" | "known-issue" | "manual-clarification";
  template: TemplateId;
};
function entry(
  category: string,
  slug: string,
  title: string,
  summary: string,
  body: string,
  prompts: string[],
  sources: string[] = [],
  kind: Editorial["kind"] = "resource",
): Editorial {
  const c = communityCategories.find((c) => c.id === category)!;
  return {
    slug,
    category: c.name,
    title,
    summary,
    paragraphs: body.split("\n\n"),
    prompts,
    sources,
    kind,
    template: c.template,
  };
}
export const editorials: Editorial[] = [
  entry(
    "technical",
    "cooling-triage",
    "Temperature rise: record the conditions first",
    "A starting point for separating a symptom from a diagnosis.",
    "A temperature concern needs a configuration and a sequence of observations. Record whether it occurs at idle, in traffic, under load or after recent work. Include coolant loss, heater behavior and the method used to measure temperature. A gauge position alone does not identify a failed part.\n\nUse the cooling and airflow references to locate the systems being discussed. These are inspection resources, not a completed bleeding or overheating repair procedure. If the vehicle is overheating, stop operation and allow it to cool before inspection; do not remove a hot pressurized cap.",
    [
      "When does the temperature change, and how was it measured?",
      "What changed before the symptom began?",
      "Which test result would distinguish the competing explanations?",
    ],
    ["cooling", "fan"],
    "known-issue",
  ),
  entry(
    "technical",
    "no-start-index",
    "No-start: cranking and non-cranking cases",
    "Build a test record before choosing replacement parts.",
    "Describe exactly what happens when the key is turned: no rotation, slow rotation, normal cranking without starting, or starting and immediately stopping. Those observations lead to different questions. Include the installed engine, transmission, battery test conditions and recent electrical work.\n\nThe starting-system chapter and battery reference provide the source context for initial identification. Use the procedure for your installed engine and keep factory starter interlocks and other protective systems intact. Include measurement units and test locations with your results.",
    [
      "Does the engine actually rotate?",
      "What was measured, at which terminals and under what load?",
      "Is the installed wiring original or modified?",
    ],
    ["battery", "engine"],
    "known-issue",
  ),
  entry(
    "technical",
    "idle-running-record",
    "Unstable idle: make the symptom reproducible",
    "An observation sheet for intermittent running faults.",
    "Record cold and warm behavior separately. Note engine speed, electrical loads, ambient conditions and whether the fault follows a recent repair. A replaced component is part of the work history; it is not proof that the rest of that system has been tested.\n\nList actual test results separately from proposed causes. If codes are available, include the code, retrieval method and control-unit identification. Avoid translating a code directly into a parts order.",
    [
      "Cold, warm, or both?",
      "Which loads or operating changes reproduce it?",
      "What did each test establish?",
    ],
    ["engine"],
  ),
  entry(
    "technical",
    "vibration-record",
    "Vibration: speed, load and road conditions",
    "Keep wheel-speed, engine-speed and braking observations distinct.",
    "A useful vibration report describes the conditions before naming a component. Record road speed, engine speed, gear, throttle position and whether braking changes the symptom. Explain where the vibration is felt and whether it began after tire, wheel, suspension or driveline work.\n\nDo not ask another member to validate a dangerous road test. If steering, braking or wheel attachment is in doubt, arrange an appropriate inspection before further driving.",
    [
      "Does it follow road speed or engine speed?",
      "Does braking or changing load alter it?",
      "What work immediately preceded it?",
    ],
    ["strut"],
  ),
  entry(
    "technical",
    "leak-identification",
    "Fluid leaks: identify the source before the seal",
    "Document the first wet point and the operating conditions.",
    "Fluid can travel along a housing before it drips. Distinguish the first observed wet point from the final drip location. Describe the fluid appearance, level changes, recent spills and whether the leak appears after operation or while parked.\n\nUse catalog drawings to name the housing and adjacent connections. A diagram can identify a seal location; it cannot prove that the seal caused the leak. Keep images free of registration documents, addresses and full VINs.",
    [
      "Where is the first wet point?",
      "Which fluid level changes?",
      "What observation rules out residue from earlier work?",
    ],
    ["catalog"],
  ),
  entry(
    "technical",
    "electrical-intermittent",
    "Intermittent electrics: preserve the conditions",
    "A record for faults that disappear before inspection.",
    "Record the affected circuits, key position, temperature, vibration or moisture conditions, and what restores operation. Note aftermarket equipment and wiring repairs. A fuse that looks intact and a circuit that carries load are different observations.\n\nWhen sharing a wiring reference, identify its model year, market and revision. Do not assume a connector or wire color applies across every E34. Avoid unfused jumpers and uncontrolled bypasses as diagnostic shortcuts.",
    [
      "Which circuits fail together?",
      "What exactly restores operation?",
      "Which wiring document matches the car?",
    ],
    ["battery", "manual"],
  ),
  entry(
    "maintenance",
    "repair-record-standard",
    "A repair record another owner can use",
    "Document applicability, source, work and outcome.",
    "A strong repair record lets someone decide whether it applies to their car. Start with production date, engine, market and the hardware actually installed. Cite the source section and distinguish source instructions from your own observations.\n\nList parts by exact number and catalog position, including conditions and alternative hardware. Record checks after the work and return later with the outcome. A successful repair on one vehicle remains an owner report until the technical evidence has been reviewed.",
    [
      "What configuration does the record cover?",
      "Which steps came from the source?",
      "What was checked after the repair?",
    ],
    ["evidence", "catalog"],
  ),
  entry(
    "maintenance",
    "m50-pump-planning",
    "M50 water pump: removal details still needing evidence",
    "A source-bounded planning discussion, including extraction-bolt uncertainty.",
    "The uploaded manual's water-pump pages identify extraction features, but the reviewed scan does not establish the complete bolt length and engagement needed for an independently validated procedure. Do not guess those dimensions from an illustration.\n\nUse the existing planning guide to identify the assembly and record what is known. A useful contribution would identify the installed pump and housing, document the relevant source revision, and provide a reproducible measurement of the extraction interface. This entry does not fill the unresolved dimensions with a nominal CAD value.",
    [
      "Which pump and housing are installed?",
      "What source specifies the extraction-bolt dimensions?",
      "How was safe engagement established?",
    ],
    ["pump", "catalog"],
    "manual-clarification",
  ),
  entry(
    "maintenance",
    "belt-hardware-variants",
    "M50 belt drive: identify the tensioner hardware",
    "Catalog alternatives need a hardware check before a procedure is chosen.",
    "The cited 1994 Touring catalog distinguishes mechanical and hydraulic tensioner arrangements. A model label alone therefore does not select a tensioner procedure. Compare the installed hardware with the relevant drawing and its conditions before discussing tools or replacement parts.\n\nThe uploaded manual's maintenance reference on PDF page 35 describes a particular release interface. A clarification should establish which hardware that description covers, rather than applying it to every M50 installation.",
    [
      "Which tensioner arrangement is installed?",
      "What are the catalog conditions for that arrangement?",
      "Which source and release interface match it?",
    ],
    ["belt", "manual", "catalog"],
    "manual-clarification",
  ),
  entry(
    "maintenance",
    "cooling-bleed-clarification",
    "Cooling bleeding: resolve the cap-state ambiguity",
    "A documented open question in the uploaded scan.",
    "The warm-engine cap and pressure sequence on manual page 170-5 (PDF page 209) needs clarification. The water-pump planning guide does not provide a verified warm-engine pressure-test procedure.\n\nA useful clarification should identify the manual revision, engine, cooling system and temperature conditions, and link the supporting procedure. Allow a hot system to cool before opening it.",
    [
      "What exact source revision addresses the cap state?",
      "Which engine and system does it cover?",
      "What wording or diagram resolves the ambiguity?",
    ],
    ["manual", "pump"],
    "manual-clarification",
  ),
  entry(
    "maintenance",
    "fan-tool-condition",
    "Fan coupling: record tool conditions with specifications",
    "A number without its tool condition is incomplete.",
    "The source review of PDF page 216, printed 170-12, records different tightening specifications depending on the identified special-tool condition. A clarification must carry that condition with the value and distinguish tightening from removal.\n\nUse this topic to compare the source's tool setup with the hardware and tools actually in use. Do not copy a single number from a comment into a general repair guide without its source, units, applicability and method.",
    [
      "Which tool condition does the cited value assume?",
      "What is the source page and revision?",
      "Does the proposed wording preserve all conditions?",
    ],
    ["manual", "fan"],
    "manual-clarification",
  ),
  entry(
    "maintenance",
    "front-strut-stack",
    "Front strut: production changes and the complete stack",
    "Identify supports, pads and attaching parts as a system.",
    "The uploaded front-suspension pages distinguish early and later strut arrangements. A useful parts discussion must compare the complete support and spring-pad stack, not just a visually similar top mount. Record the vehicle's production date and any known suspension changes.\n\nThe identification guide links the reviewed manual pages. Use catalog positions and source conditions alongside it. Model year and registration year are not substitutes for an established production date.",
    [
      "What is the production date and installed stack?",
      "Which drawing positions differ?",
      "Is there documented evidence of an earlier conversion?",
    ],
    ["strut", "catalog"],
    "known-issue",
  ),
  entry(
    "modifications",
    "swap-scope",
    "Engine swaps: define the whole conversion",
    "An engine name is only one part of a conversion plan.",
    "Describe the starting vehicle and intended installed configuration separately. Include transmission, controls, harness, cooling, exhaust, driveline and supporting systems in the scope. A photograph of a running engine does not establish compatibility or operating reliability.\n\nKeep sourced dimensions, measured clearances and assumptions separate. Link the existing OEM part and vehicle records so the same component can be found across the site.",
    [
      "What is original and what is proposed?",
      "Which dependencies are already evidenced?",
      "What must be measured before parts are purchased?",
    ],
    ["engine", "catalog"],
  ),
  entry(
    "modifications",
    "suspension-goals",
    "Suspension changes: start with use and baseline",
    "Make the intended result measurable.",
    "Describe intended road or track use, existing suspension condition, wheel and tire configuration, and the actual problem being addressed. Record baseline measurements with a repeatable method before evaluating changes.\n\nA fitment report should include the complete hardware combination and operating checks. A component that can be bolted in is not automatically a suitable system-level change.",
    [
      "What result is the change intended to achieve?",
      "What is the baseline condition?",
      "How will clearance and behavior be checked?",
    ],
    ["strut", "evidence"],
  ),
  entry(
    "modifications",
    "brake-conversion-evidence",
    "Brake conversions: document system dependencies",
    "A research template for consequential changes.",
    "A brake-conversion proposal needs more than a list of calipers. Identify the recipient configuration, all changed components, wheel-clearance evidence and the validation responsibility. Treat unsourced compatibility claims as questions.\n\nKeep this discussion at the evidence and planning level until a competent review establishes a configuration-specific method. Do not represent member popularity or an accepted answer as engineering validation.",
    [
      "What full component set changes?",
      "What evidence covers the recipient configuration?",
      "Who will assess and validate the completed system?",
    ],
    ["evidence", "catalog"],
  ),
  entry(
    "modifications",
    "electrical-retrofit",
    "Electrical retrofits: keep a reversible wiring record",
    "Document power, protection, connections and changes.",
    "Record the original circuit, the added equipment and the source of the wiring information. Keep a revisioned connection list with connector identity, circuit function and the intended protection. Photos should support the record without exposing private identifiers.\n\nDo not publish instructions to defeat security or protective systems. A useful project journal explains how future diagnosis will distinguish original wiring from the retrofit.",
    [
      "Which wiring revision matches the car?",
      "How is the added circuit protected?",
      "How will the change be documented for the next owner?",
    ],
    ["manual"],
  ),
  entry(
    "modifications",
    "wheels-clearance",
    "Wheels and tires: show the complete fitment",
    "Record dimensions, load conditions and limits.",
    "A useful fitment report includes wheel and tire identifiers, dimensions, suspension configuration and the conditions under which clearance was checked. Keep manufacturer data separate from owner measurements.\n\nDo not infer clearance under steering and suspension movement from a parked photograph. State what was actually checked and what remains unknown.",
    [
      "What are the exact wheel and tire specifications?",
      "Which suspension configuration was tested?",
      "What operating conditions remain untested?",
    ],
    ["evidence"],
  ),
  entry(
    "modifications",
    "modification-results",
    "After the modification: report the result",
    "Close the loop on assumptions and unintended effects.",
    "Return to the original goal and compare results using the same method as the baseline. Include changes in behavior, maintenance access, reliability and supporting systems. An unsuccessful change can be a valuable record when its conditions are clear.\n\nPreserve the original discussion and add a dated update. If the proposed setup changed during the work, list the final installed parts rather than leaving the initial shopping list as the apparent result.",
    [
      "What changed from the original plan?",
      "How was the outcome measured?",
      "What would you investigate before repeating it?",
    ],
    ["evidence"],
  ),
  entry(
    "restorations",
    "journal-start",
    "Start an E34 restoration journal",
    "A durable record of condition, decisions and progress.",
    "Open a journal with the car's configuration, starting condition and project goals. Divide work into dated updates so later readers can follow the sequence. Keep receipts and private ownership records outside public posts.\n\nRecord why a decision was made, not just which part was bought. Link part identities and repair references so the journal becomes useful evidence for another owner without implying every choice applies to their car.",
    [
      "What condition is documented at the start?",
      "What is the next achievable milestone?",
      "Which decisions need evidence before work begins?",
    ],
    ["catalog"],
  ),
  entry(
    "restorations",
    "condition-survey",
    "Before disassembly: build a condition survey",
    "Separate observed condition from assumptions.",
    "Create an area-by-area record of body, interior, electrical, mechanical and trim condition. Note what was inspected, what was inaccessible and what is based on the previous owner's account. A missing observation should remain unknown.\n\nUse consistent names and dated updates. If a condition affects safe operation or structural integrity, arrange an appropriate professional assessment before treating cosmetic work as the next step.",
    [
      "What has actually been inspected?",
      "Which areas remain inaccessible?",
      "Which findings change the project priorities?",
    ],
    ["catalog"],
  ),
  entry(
    "restorations",
    "disassembly-record",
    "Disassembly records: position, identity and sequence",
    "Make the return path easier before parts leave the car.",
    "Use assembly names and catalog positions to organize a disassembly record. Record installed orientation, quantities and any difference from the source drawing. Keep the distinction between a source diagram and a photograph of the actual assembly.\n\nA useful post explains a labeling system and identifies what it did not capture. Do not publish a guessed installation sequence simply because the disassembly record is incomplete.",
    [
      "Which assembly and positions are involved?",
      "How are orientation and quantities recorded?",
      "What differed from the source drawing?",
    ],
    ["catalog"],
  ),
  entry(
    "restorations",
    "trim-identification",
    "Trim and interior: identify before sourcing",
    "Avoid matching an assembly by appearance alone.",
    "Describe body style, production period, trim details and the exact missing or damaged component. Use drawing references and any legible component markings, with private identifiers removed.\n\nA seller's model list is a lead for investigation. Record the source conditions and physical comparison that support a match. If the identification remains uncertain, keep the question open rather than turning the first suggestion into a confirmed interchange.",
    [
      "What markings and drawing positions are available?",
      "Which production or body-style conditions apply?",
      "What comparison would confirm the identification?",
    ],
    ["catalog", "evidence"],
  ),
  entry(
    "restorations",
    "project-handover",
    "Project handover: leave a usable record",
    "Help the next owner understand the installed configuration.",
    "Maintain a final installed-parts list, unresolved-fault list and a dated work history. Distinguish completed work from purchased parts and proposed work. Include source links and measurement records where they matter.\n\nA public journal should not contain addresses, payment details, keys, full VINs or ownership documents. Keep a private handover package for those records and use the public journal for technical context.",
    [
      "Which configuration is actually installed?",
      "What remains unfinished?",
      "Which records belong in a private handover?",
    ],
    ["evidence"],
  ),
  entry(
    "restorations",
    "restoration-priorities",
    "Restoration priorities: condition before a parts list",
    "Compare plans using evidence from the actual car.",
    "Describe the intended use, available time and the condition evidence behind your priorities. Separate immediate operational concerns, reliability work and appearance goals. A generic replacement list can conceal a problem that needs diagnosis.\n\nInvite members to challenge the evidence and order of work. Record changes to the plan as new findings appear, so later readers can see why the project developed as it did.",
    [
      "What findings determine the first stage?",
      "Which costs are estimates rather than quotes?",
      "What finding would change the sequence?",
    ],
    [],
  ),
  entry(
    "parts",
    "compatibility-check",
    "Before ordering: verify the catalog conditions",
    "A repeatable checklist for a part-number question.",
    "Start with the installed configuration and production date. Open the relevant source drawing, choose the callout, and read every condition attached to the ordering record. Distinguish installation quantity from package quantity.\n\nKeep direct replacement statements attached to their source and date. A chain of replacement numbers does not establish unrestricted interchange. If the source selections disagree, document the conflict instead of silently choosing a result.",
    [
      "Which configuration and drawing position?",
      "What source conditions apply?",
      "Is this identification, a direct replacement claim, or measured interchange?",
    ],
    ["catalog", "evidence"],
  ),
  entry(
    "parts",
    "number-markings",
    "Casting numbers, labels and orderable parts",
    "A marking can be a clue without being an order number.",
    "Record the marking exactly and explain where it appears. Compare it with an identified catalog position rather than assuming every stamped or cast number is an orderable BMW part number. Photos and source citations can help establish the relationship.\n\nPreserve leading zeros and exact identifier strings. If a marking cannot be reconciled with a catalog identity, state that explicitly and ask for a source-backed comparison.",
    [
      "Where does the marking appear?",
      "Which assembly and callout could it identify?",
      "What source connects it to an orderable part?",
    ],
    ["catalog"],
  ),
  entry(
    "parts",
    "supersession-evidence",
    "Supersessions: retain direction and restrictions",
    "A replacement relationship needs its source context.",
    "Record the original number, the directly stated replacement and the source date. Preserve any production, option or installation conditions. Do not reverse the relationship or extend it through other numbers without evidence.\n\nA useful report distinguishes catalog history from a physically validated interchange. Include the recipient configuration and whether the replacement requires additional components.",
    [
      "What exact direct relationship does the source state?",
      "Which restrictions accompany it?",
      "Are additional components required?",
    ],
    ["catalog", "evidence"],
  ),
  entry(
    "parts",
    "sourcing-report",
    "Parts sourcing reports without disguised advertising",
    "Share a dated observation and disclose the relationship.",
    "A sourcing report should identify the exact part, the date checked and the distinction between advertised availability and an order actually fulfilled. Disclose commercial relationships. Do not invent current stock or present an old price as a live offer.\n\nThe community marketplace and private messaging are disabled. Do not post payment details or ask members to bypass those limits. Use this topic for source identification and part evidence, not private transaction arrangements.",
    [
      "What exact part and source date?",
      "Was availability advertised or fulfilled?",
      "Is there a commercial relationship to disclose?",
    ],
    ["catalog"],
  ),
  entry(
    "parts",
    "hardware-quantities",
    "Small hardware: distinguish position and quantity",
    "Bolts, washers, clips and seals belong in the record too.",
    "When a job needs small hardware, link each source position and its installation quantity. Preserve size and material information only when the source establishes it. A nominal 3D shape is not a manufacturing specification.\n\nRecord package quantity separately and identify condition-dependent alternatives. Do not substitute a generic fastener solely because its approximate dimensions resemble the drawing.",
    [
      "Which callout identifies each item?",
      "Is quantity per installation or per package?",
      "Which dimensions and grades are actually sourced?",
    ],
    ["catalog"],
  ),
  entry(
    "parts",
    "catalog-conflict",
    "When two catalog selections disagree",
    "Keep both records and identify the unresolved condition.",
    "Link both source selections, drawing positions and part identities. Explain whether the disagreement concerns a number, quantity, production boundary, option or replacement statement. Include the retrieval date.\n\nA conflict report should preserve the evidence needed for review. Do not overwrite one source record with a preferred result. The site's reference record can be corrected through the review desk once the scope of the correction is established.",
    [
      "Which exact records disagree?",
      "What configuration condition might explain it?",
      "What source would resolve the difference?",
    ],
    ["catalog", "evidence"],
  ),
  entry(
    "general",
    "welcome",
    "Welcome: introduce your E34 and your interests",
    "A place to begin without needing a technical problem.",
    "Introduce the car, your interests and what you hope to learn or contribute. New owners and long-time enthusiasts are equally welcome. Model, engine and broad location are optional; private identity and ownership documents are not needed.\n\nFor a repair question, start a separate technical discussion so its configuration, tests and eventual outcome can be found later. You can link a shared car story or restoration journal to your introduction.",
    [
      "What drew you to the E34?",
      "What do you enjoy about the car?",
      "What are you working on or hoping to learn?",
    ],
    [],
  ),
  entry(
    "general",
    "identify-configuration",
    "Which E34 do you have? Record the installed configuration",
    "Separate model history from the hardware in front of you.",
    "BMW's model history records an engine-family change during 525i production. The badge alone therefore does not identify the installed engine. Registration year, production date and current hardware answer different questions.\n\nUse the identification reference and record modifications separately. The site does not infer equipment from a VIN. You can ask a useful question without posting a full VIN or registration document.",
    [
      "What production date is established?",
      "Which engine and transmission are actually installed?",
      "What modifications or unknowns should readers know?",
    ],
    ["engine", "bmw"],
  ),
  entry(
    "general",
    "first-month",
    "Your first month with an E34",
    "Build a baseline and a list of questions.",
    "Start by recording the car's configuration, known work history and current observations. Treat an undocumented claim as history to verify rather than a completed inspection. A baseline log will make future changes easier to interpret.\n\nUse separate technical threads for specific faults and link them from your ownership journal. This keeps useful answers searchable and allows members to follow the eventual outcome.",
    [
      "What history is documented?",
      "Which observations need investigation?",
      "What would you like help understanding first?",
    ],
    ["engine"],
  ),
  entry(
    "general",
    "ownership-lessons",
    "Ownership lessons with enough context to help",
    "Share experience without turning it into a universal rule.",
    "Explain the configuration, conditions and decisions behind an ownership lesson. An account of what happened to one car can be useful without establishing how often the same problem occurs across the fleet.\n\nSeparate direct experience from advice repeated from elsewhere. Link the source for technical claims, and invite corrections when the applicability is uncertain.",
    [
      "What happened on your car?",
      "What context affected the result?",
      "What should another owner verify before applying the lesson?",
    ],
    ["evidence"],
  ),
  entry(
    "general",
    "events-and-clubs",
    "Clubs, events and local knowledge",
    "Share public resources while respecting privacy.",
    "Post the public organizer's page, event date and the date you checked it. Ask before sharing someone else's private contact information, location or vehicle details. An old event listing should be treated as historical until verified.\n\nThe site does not provide private messaging or booking. Keep discussions useful for other members by sharing public information and returning with a factual update if an event changes.",
    [
      "What is the official public source?",
      "When was the information checked?",
      "What local knowledge can be shared without private details?",
    ],
    [],
  ),
  entry(
    "general",
    "close-the-loop",
    "Come back with the outcome",
    "Resolved questions are most useful when the evidence remains visible.",
    "Update your original discussion when new tests, repairs or observations change the diagnosis. Explain which result altered your understanding and what remains uncertain. If a repair appears successful, say how and for how long it was checked.\n\nAn author-accepted reply records the questioner's judgment. Helpful feedback records member experience. Neither status automatically turns the reply into a technically verified repair procedure.",
    [
      "Which evidence changed the diagnosis?",
      "What was done and checked afterward?",
      "What remains uncertain?",
    ],
    ["evidence"],
  ),
  entry(
    "research",
    "manual-scope",
    "Know the manual's coverage before applying a passage",
    "The uploaded scan is a source with a defined scope.",
    "The supplied Bentley scan identifies a United States model scope. Its procedures cannot be silently extended to every market, engine, M5, diesel or all-wheel-drive variant. The chapter index records what has been indexed, not a certification that every passage is reviewed.\n\nA source comparison should identify the exact page, revision and affected hardware. Where coverage is missing, ask for an appropriate source instead of adapting an unrelated procedure by assumption.",
    [
      "Which market and engine does the source cover?",
      "What page and revision are being discussed?",
      "What evidence supports extending its applicability?",
    ],
    ["manual", "engine"],
  ),
  entry(
    "research",
    "manual-clarification-method",
    "Submit a manual clarification",
    "Preserve the ambiguity and the evidence that resolves it.",
    "Describe the original passage by page and section, then state the precise uncertainty. Distinguish a printing ambiguity, a tool condition, a production variant and a conflict with another source. Quote only the short excerpt needed to explain the issue.\n\nSubmit an original explanation with citations through the technical-review route. Reviewers can request more evidence; acceptance of a discussion reply is a separate action from publication of a technical reference.",
    [
      "What exactly is unclear?",
      "What evidence resolves it for a specific configuration?",
      "What limits should the clarification retain?",
    ],
    ["manual", "evidence"],
  ),
  entry(
    "research",
    "measurement-record",
    "Measurements that can be checked",
    "Method and uncertainty belong beside the number.",
    "Identify the component, datum, instrument, units and measurement conditions. Include repeat observations and the uncertainty you can establish. A photograph without scale or calibration does not supply a reliable dimension.\n\nKeep measured geometry separate from illustrative models. The site's orbitable reference assemblies help identification; they are not a verified full-vehicle digital twin or manufacturing CAD.",
    [
      "What datum and method were used?",
      "What uncertainty can be established?",
      "Which configurations does the measurement cover?",
    ],
    ["catalog", "evidence"],
  ),
  entry(
    "research",
    "source-register",
    "Contribute a source without uploading a whole publication",
    "Useful references retain provenance and permissions.",
    "Record the title, publisher, edition or revision, relevant section and a public source link when available. Explain the technical question the source helps answer. Do not upload a whole copyrighted manual or assume a publicly viewable illustration is freely reusable.\n\nThe existing private scan remains private. Original summaries, bounded citations and material you have permission to contribute can support the reference library. Media submission remains disabled until its processing and review controls are ready.",
    [
      "What source and revision is it?",
      "Which claim does it support?",
      "What permission covers the material being contributed?",
    ],
    ["manual"],
  ),
  entry(
    "research",
    "advice-correction",
    "Correct advice with a reason people can evaluate",
    "Use Bad advice for a technical objection and explain it.",
    "Choose the concern and write a reply explaining the specific claim, the affected configuration and the evidence or correction. Address the information rather than the member. If the evidence is incomplete, say what would resolve the question.\n\nA bad-advice vote requires that public explanation. Votes apply to the version read; edited advice must be evaluated again. Use Report for harassment, spam or urgent moderation needs, including a concern in a locked discussion.",
    [
      "Which claim is wrong or unsupported?",
      "For which configuration?",
      "What correction, source or test would help?",
    ],
    ["evidence"],
  ),
  entry(
    "research",
    "technical-review",
    "From discussion to reviewed reference",
    "Keep community consensus and technical verification distinct.",
    "A discussion can produce a useful correction without becoming a reference automatically. A review submission should retain the original comment and version, identify the target reference, and explain its evidence and scope.\n\nThe review desk records a disposition. Publication of a revised procedure still requires a documented content change and review of its dependencies. Helpful counts and accepted answers do not grant technical-review authority.",
    [
      "Which reference should change?",
      "What exact comment version supports the proposal?",
      "What evidence and applicability still need review?",
    ],
    ["evidence"],
  ),
  entry(
    "support",
    "community-rules",
    "Community standards and the reporting route",
    "Be precise, respectful and useful to the next reader.",
    "Discuss the claim and its evidence. Do not harass members, expose private identifiers, impersonate staff, post spam or disguise commercial promotion. State uncertainty and correct errors openly.\n\nUse Helpful for advice you found useful and Bad advice with an explanatory reply for a technical objection. Reports go to moderation and are not public votes. The community guidelines explain posting standards and reporting. The site terms and privacy policy explain contribution permissions and account information.",
    [
      "Is the technical claim supported and scoped?",
      "Does the post respect the member's privacy?",
      "Does this need a technical reply or a private moderation report?",
    ],
    [],
  ),
  entry(
    "support",
    "ask-a-good-question",
    "How to ask a technical question",
    "Use the template to show what is known and what needs help.",
    "Choose a specific title that describes the symptom and its conditions. Add the installed configuration, recent work and tests with actual results. If you are unsure of a component name, link a catalog position and ask for identification.\n\nYou do not need to diagnose the fault before asking. Clear observations and honest unknowns give other members a place to begin. Add the outcome when the question develops.",
    [
      "What happens, and when?",
      "What configuration and recent changes matter?",
      "What tests have been performed and what did they show?",
    ],
    ["engine", "catalog"],
  ),
  entry(
    "support",
    "feature-requests",
    "Suggest a site improvement",
    "Describe the task the site should make easier.",
    "Explain what you were trying to find or do, which page you used and where the process failed. Include a public path and a reproducible sequence. Avoid posting account tokens, private exports or personal data.\n\nA feature request is more useful when it describes the user's task and success condition. Similar requests can be linked without deleting the distinct conditions that made each one difficult.",
    [
      "What were you trying to accomplish?",
      "Where did the process fail?",
      "What result would make it work?",
    ],
    [],
  ),
  entry(
    "support",
    "privacy-and-security",
    "Protect your account and your vehicle records",
    "Public discussions and private garage data have different purposes.",
    "Do not post full VINs, registration documents, addresses, keys, payment details or sign-in codes. Discussion configuration is a limited public snapshot; private garage records are not attached automatically. Check the text before submitting it.\n\nUse a unique password and the account's authenticator option when available. Reports and moderation appeals are private to their owner and authorized staff. Account export and deletion remain available through My Garage and account settings.",
    [
      "Does the post contain private identifiers?",
      "Is a broad configuration enough to answer the question?",
      "Should the material remain in the private garage?",
    ],
    [],
  ),
  entry(
    "support",
    "early-members",
    "Early members: help establish useful habits",
    "Start real discussions and return with evidence.",
    "Select your E34 to narrow the reference, then add your cars to My Garage if you want to keep a private service record. You can upload car photos and choose which car stories or journal updates to share. Start a discussion when you have a repair question or an experience that could help another owner.\n\nHelpful rankings reflect members’ ratings of replies. Guest questions and replies wait for moderator approval. Merchandise, member sales and trades are coming soon; the roadmap shows their status. Use Contact & account help for a website or account problem.",
    [
      "Which resource helped you begin?",
      "What question deserves its own discussion?",
      "What information was difficult to find?",
    ],
    [],
  ),
  entry(
    "support",
    "report-or-correct",
    "Report, correct, or request review?",
    "Choose the route that fits the problem.",
    "Use a reply and Bad advice when a technical objection can be explained publicly. Use Report for content that needs staff action, including abuse, private information, spam or a locked-discussion concern. Use technical review when a service or parts reference needs a sourced correction.\n\nStaff actions require a reason and are recorded in a private audit trail. A member subject to a restriction can see its stated reason and submit an appeal from community settings. An appeal does not require permission to post publicly.",
    [
      "Does the issue need a public technical explanation?",
      "Does it require confidential moderation?",
      "Does a reference record need a sourced correction?",
    ],
    ["evidence"],
  ),
];
export const editorialHref = (slug: string) =>
  "/community/topics/" + encodeURIComponent(slug);
export function starterHref(topic: Editorial) {
  return (
    "/community/new?" +
    new URLSearchParams({
      starter: topic.slug,
      category: topic.category,
      template: topic.template,
    }).toString()
  );
}
