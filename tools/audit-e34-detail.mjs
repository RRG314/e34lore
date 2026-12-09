import fs from 'node:fs/promises';
import path from 'node:path';
import {readJson,replaceJson} from './geometry/local-reference-review.mjs';

const root=path.resolve('work/e34-detail-candidate'),receipt=await readJson(root+'/review.json');
const models=await Promise.all(receipt.releases.map(r=>readJson(root+'/'+path.basename(r.manifestUrl))));
const sedan=models.find(m=>m.id==='e34-525i-sedan-automatic'),touring=models.find(m=>m.id==='e34-530i-touring-automatic');
const validation=await readJson(root+'/geometry-validation.json');
const systems=[
  ['Cabin','system:interior','The front cabin now shares the sedan components. Seat skins, door inserts and hardware placement still need physical measurements; matching a mesh does not establish a part interchange.'],
  ['Touring load area','system:luggage-trim','Touring has its own side panels, wheelhouse covers, access flaps, floor, sill, cover cassette and tailgate lining. Tailgate lock rods, rear washer hose through the hinge and all trim colours remain to be completed.'],
  ['Roof and pillars','system:headliner-trim','Touring uses an extended liner and two opening roof panels. Drain tubes, drive cables and cassette mechanism require a Touring-specific reconstruction. The sedan has a single roof cassette.'],
  ['Engine','system:engine','M50TU and M60B30 must remain separate. Casting dimensions, machined passages, fastener engagement and overhaul tolerances are not fully verified on either engine.'],
  ['Intake and throttle','system:intake','Both now have independent throttle cable, adjuster, bracket, sheath, inner wire and grommet. Cruise-control and ASC equipment need separate option-specific routes; current cable bends are photo matched.'],
  ['Fuel','system:fuel','Complete tank vent and charcoal-canister branches, exact clips and flexible-to-hard-line joints remain to be checked. Pressure and return routing must stay engine specific.'],
  ['Cooling','system:cooling','Upper/lower radiator and heater hoses exist, with additional return/vent branches. Port-by-port installed coordinates and every clamp, small branch and coolant drain are not yet verified.'],
  ['Lubrication','system:lubrication','Outer housings and major internal parts are represented. Oil galleries, seal lands and exact running clearances are not a measured reconstruction.'],
  ['Exhaust','system:exhaust','Main sections are present. Recheck every hanger, heat shield, oxygen-sensor lead and joint clearance against the actual M50/M60 installation.'],
  ['Transmission','system:transmission','The Touring now has a separate 5HP18 sump/filter breakdown, eight clamps, three strainer screws, plugs, seals and magnets, plus manual S5D 310Z oil service. Complete gearbox overhaul geometry, hydraulic passages and measured castings remain incomplete on the Touring.'],
  ['Driveshaft and differential','system:driveshaft','Touring-specific shaft lengths, flange offsets and all bolts require verification. Sedan service geometry and guided jobs are further developed.'],
  ['Suspension','system:suspension','Touring LAD struts, auxiliary springs, two accumulators, regulator/linkage, tandem pump, reservoir, hydraulic lines and separate unions are modeled. Struts, accumulators and regulator have removal/refit jobs. Installed hardpoints and pipe bends are photo matched; every clip and factory dimension still requires verification.'],
  ['Steering','system:steering','The Touring still has simpler linkage and hose geometry than the sedan. Engine-specific hose ends, pump brackets and steering-column joints need measured fit checks.'],
  ['Brakes','system:braking','Both Touring front and rear brakes now have separate service hardware and left/right repair jobs, with parking-brake shoes, springs, retainers and adjusters. Touring uses verified 302 × 22 mm front and 300 × 10 mm rear discs; wear probes are left front and right rear. Flexible-hose routing, every union and unmodeled option differences remain to be verified.'],
  ['Heating and air conditioning','system:hvac','Shared interior heater/duct/vent components are now present, and both cars have three hoses meeting their modeled heater-core ports. Actual vehicle routing, air-conditioning pipes and control connections still need verification. The new sedan guides are not evidence of M60 applicability.'],
  ['Electrical and harnesses','system:electrical','Major electrical assemblies and wiring references exist. The Touring hatch loom, hinge boots, rear wiper/washer, roof wiring and every connector/pin are not yet complete.'],
  ['Safety systems','system:safety','Front restraints share the sedan trim; Touring rear shoulder belts have separate pillar routes. Pretensioner, airbag and belt anchor geometry must be verified before use as installation instructions.'],
];
const coverage=m=>{
 const rendered=m.nodes.filter(n=>n.assetId);
 return {id:m.id,revision:m.revision,renderableParts:rendered.length,openingPanels:m.openingPanels.length,
  guidedRepairs:validation.find(row=>row.id===m.id&&row.revision===m.revision)?.guidedRepairs??null,
  geometryBytes:m.assets.reduce((s,a)=>s+a.bytes,0),
  systems:systems.map(([name,id])=>({name,id,parts:rendered.filter(n=>n.systemIds.includes(id)).length,
   sourceLinked:rendered.filter(n=>n.systemIds.includes(id)&&(m.catalog.bindings[n.id]?.assemblyIds.length??0)>0).length})),
  newConnections:rendered.filter(n=>/^(?:m50|m60)connection:/.test(n.id)).map(n=>({id:n.id,name:n.name,
   sourceAssemblies:m.catalog.bindings[n.id]?.assemblyIds??[],numbers:m.catalog.bindings[n.id]?.positions.map(p=>p.number)??[]}))};
};
const report={scope:'E34 525i automatic and 530i Touring models',models:models.map(coverage),
  remaining:systems.map(([system,id,work])=>({system,id,work})),
  referenceGaps:['Some Touring catalog assemblies have source positions but no illustration in the local catalog, including the accelerator cable. Their external source links remain available.','New fittings link to the relevant manual chapter when an exact procedure page has not been verified. A chapter link is not a complete replacement procedure.'],
  sources:[
   {title:'BMW 530i Touring (E34), BMW Group Classic',url:'https://www.bmwgroup-classic.com/en/models/bmw-classics/product-description-page.ad-988-1.bmw-530i-touring-e34.html'},
   {title:'BMW 5 Series equipment brochure, 1994, page 10',url:'https://e30.de/fotostory/f01937/E34Sonderausstattungen1994.pdf#page=10'},
   {title:'1995 530i Touring cargo trim catalog',url:'https://www.bmwpartsdeal.com/parts-list/1995-bmw-530i-wagon_e34/vehicle_trim/trunk_trim_panel.html'},
   {title:'BMW 5 Series Touring history and self-levelling, BMW Media Information',url:'https://www.press.bmwgroup.com/bulgaria/article/attachment/T0439607BG/611795'},
  ],limits:'Neither vehicle is a fully measured 1:1 reconstruction. Source-linked means a catalog assembly is connected; it does not mean exact identity, verified installed routing or complete service instructions.'};
await replaceJson(root+'/system-audit.json',report);
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const sc=coverage(sedan),tc=coverage(touring);
const rows=systems.map(([name,id,work])=>{
 const s=sc.systems.find(s=>s.id===id),t=tc.systems.find(s=>s.id===id);
 return `<tr><th>${escape(name)}</th><td>${s.parts} / ${s.sourceLinked}</td><td>${t.parts} / ${t.sourceLinked}</td><td>${escape(work)}</td></tr>`;
}).join('');
const html=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>E34 vehicle detail review</title>
<style>body{max-width:1180px;margin:40px auto;padding:0 24px;font:16px/1.5 system-ui;color:#26372e;background:#fafaf7}h1{font-size:32px}table{border-collapse:collapse;width:100%;font-size:14px}td,th{padding:12px;border:1px solid #ccd2ca;text-align:left;vertical-align:top}thead{background:#e6ece3}a{color:#315943}.lead{font-size:19px}button{padding:10px 18px}@media print{button{display:none}body{margin:0;font-size:11px}thead{display:table-header-group}tr{break-inside:avoid}td,th{padding:7px}}</style>
<h1>E34 sedan and Touring: detail and completeness</h1><p class="lead">The Touring cabin has been substantially rebuilt using shared E34 components and a separate wagon load area, roof and rear-seat assembly. Mechanical parity is still incomplete.</p>
<p>525i automatic: ${sc.renderableParts} selectable parts, ${(sc.geometryBytes/1048576).toFixed(1)} MiB of geometry, ${sc.openingPanels} opening panels. 530i Touring automatic: ${tc.renderableParts} selectable parts, ${(tc.geometryBytes/1048576).toFixed(1)} MiB, ${tc.openingPanels} opening panels.</p>
<p><strong>Guided 3D repair jobs: 525i ${sc.guidedRepairs}; Touring ${tc.guidedRepairs}.</strong> The Touring now has the requested suspension, brake and gearbox-service jobs. Engine, steering, axle and HVAC guided repair coverage still trails the sedan; these counts do not indicate whole-vehicle parity.</p>
<p>${escape(report.limits)} Counts overlap between systems and are not completeness percentages.</p><button onclick="window.print()">Print review</button>
<h2>System inventory and remaining work</h2><p>Numbers show modeled parts / parts linked to a catalog assembly.</p><table><thead><tr><th>System</th><th>525i sedan</th><th>530i Touring</th><th>Remaining work</th></tr></thead><tbody>${rows}</tbody></table>
<h2>Reference coverage</h2><ul>${report.referenceGaps.map(gap=>`<li>${escape(gap)}</li>`).join('')}</ul>
<h2>References</h2><ul>${report.sources.map(s=>`<li><a href="${escape(s.url)}">${escape(s.title)}</a></li>`).join('')}</ul></html>`;
await fs.writeFile(root+'/system-audit.html',html);
console.log(JSON.stringify({models:report.models.map(({id,renderableParts,openingPanels,geometryBytes,newConnections})=>({id,renderableParts,openingPanels,geometryBytes,newConnections:newConnections.length})),systems:systems.length}));
