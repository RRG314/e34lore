export function safeReturnPath(value: string | null, origin: string) {
  if (!value?.startsWith("/")) return "/garage";
  try {
    const url = new URL(value, origin);
    return url.origin === origin
      ? url.pathname + url.search + url.hash
      : "/garage";
  } catch {
    return "/garage";
  }
}

export const partsNavigation = [
  {href:'/parts/catalog',title:'OEM parts catalog',description:'Numbers, drawings and application conditions'},
  {href:'/scanner',title:'Part Scanner',description:'Compare photos and read part markings'},
  {href:'/parts/interchange',title:'Interchange & replacements',description:'Source-listed alternatives and restrictions'},
  {href:'/diagnostics',title:'Diagnose a symptom',description:'Checks, observations and service references'},
] as const;

export const libraryNavigation = [
  {href:'/quick-reference',title:'Quick reference',description:'Maintenance information, fuses and component locations'},
  {href:'/repairs',title:'Repair procedures',description:'Authored jobs and links to factory procedures'},
  {href:'/manual',title:'Service manuals',description:'Vehicle-specific manual sections and page locators'},
  {href:'/electrical',title:'Wiring & Electrical',description:'Circuits, connector information and harness references'},
  {href:'/encyclopedia',title:'Systems & specifications',description:'Models, systems and technical background'},
  {href:'/resources',title:'Sources & coverage',description:'Original references, credits and evidence limits'},
] as const;
