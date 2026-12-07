import type {RepairSource,RepairSpecs} from './repair-specs';
import evidence from '../series/e36-routine-sources.json';
import {e36ServiceSources} from './e36-maintenance-specs';

const source=(id:keyof typeof evidence,label:string):RepairSource=>({href:evidence[id].href,label:'BMW · '+label});
export const e36RoutineSources={
  plugs:source('tis-spark','12 12 011 · M50 spark plugs · page 1'),
  plugsFinish:source('tis-spark-2','12 12 011 · coil grounds and plug installation · page 2'),
  plugChart:{label:'BMW SI B12 01 99 · spark-plug applications and dry torque · pages 1–3',href:'https://bmwtechinfo.bmwgroup.com/sib_attachments/B120199SparkPlugChart.pdf#page=3'},
  brakes:source('brake-standard','1995 325is · standard brake bleeding'),
  abs:source('bleed-abs','1995 325is · ABS hydraulic-system bleeding'),
  asc:source('bleed-asc','1995 325is · ABS/ASC+T hydraulic-system bleeding'),
  bleederTorque:source('brake-bleeder-torque','1995 325is · brake bleed-screw torque by wrench size'),
  clutch:source('tis-clutch-bleed','21 00 006 · clutch bleeding · page 1'),
  clutchBleed:source('tis-clutch-bleed-2','21 00 006 · fixture and pressure · page 2'),
  clutchRefit:source('tis-clutch-bleed-3','21 00 006 · depressurize and refit · page 3'),
  clutchTorque:source('tis-clutch-torque-2','21 52 5AZ · slave-cylinder mounting nuts'),
  wipers:source('wiper-replace','1995 325is · both windshield wiper blades'),
  belts:source('tis-belt-inspect','00 00 · accessory-belt condition inspection'),
  steering:source('tis-steering-bleed','32 13 006 · power-steering bleeding · page 1'),
  steeringFinish:source('tis-steering-bleed-2','32 13 006 · level and bleeding · page 2'),
  tail:source('taillamp-replace','1995 325is · rear lamp bulb and holder'),
  head:source('headlamp-bulb','1995 325is · headlamp bulb and housing variants'),
  fog:source('fog-bulb','1995 325is · halogen fog-lamp bulb'),
  wheels:source('tis-wheel-bolts','36 10 1AZ · original M12 wheel bolts'),
  filter:source('tis-microfilter','64 31 010 · A/C microfilter access · page 1'),
  filterFinish:source('tis-microfilter-2','64 31 010 · remove filter · page 2'),
  glovebox:source('tis-glovebox','51 16 360 · right glovebox · page 1'),
  gloveboxFinish:source('tis-glovebox-2','51 16 360 · connectors and lock linkage · page 2'),
  resistor:source('blower-resistor','1995 325is · heater/A/C blower resistor'),
  frontBar:source('tis-stabilizer','31 35 000 · front anti-roll bar'),
  frontBarTorque:source('tis-front-bar-torque','31 35 1AZ · carrier brackets'),
  frontLinkTorque:source('tis-front-bar-torque-2','31 35 7AZ / 9AZ · link and bracket variants'),
  camCover:source('tis-camcover','M50 VANOS cam cover · page 1'),
  camCoverFinish:source('tis-camcover-2','M50 VANOS seals and tightening order · page 2'),
  camCoverTorque:source('tis-camcover-torque','11 12 11AZ · cam-cover fasteners'),
  tires:source('tis-tires','Tires · placard pressures and condition'),
  blower:source('blower-ac','1995 325is · M50 heater/A/C blower'),
  battery:source('battery-safety','1995 325is · battery precautions'),
  wiperArms:source('tis-wiper-arms','61 61 100 · wiper arms · page 1'),
  wiperArmAlignment:source('tis-wiper-arms-2','61 61 100 · coupe arm alignment · page 2'),
  wiperArmTorquePassenger:source('tis-wiper-torque-2','61 61 10AZ · passenger wiper arm · page 2'),
  wiperBracket:source('tis-wiper-console','61 61 270 · coupe wiper bracket · page 1'),
  hoodFixture:source('tis-wiper-console-2652','61 61 270 · hood support fixtures · page 2'),
  cowl:source('tis-wiper-console-2653','61 61 270 · cowl and air collector · page 3'),
  wiperBracketMounts:source('tis-wiper-console-2654','61 61 270 · electrical box and mounts · page 4'),
  wiperBracketConnector:source('tis-wiper-console-2655','61 61 270 · connector and cowl protection · page 5'),
  wiperBracketFinish:source('tis-wiper-console-2656','61 61 270 · bracket removal and cable retention · page 6'),
  wiperTorque:source('tis-wiper-torque','61 61 · coupe wiper bracket torques'),
};
const s=e36RoutineSources;
const scope='1995 E36 325i coupe / US 325is with M50TU. Match the installed equipment, production date and market before ordering.';
const catalog=(path:string):RepairSource=>({label:'1995 325is · catalog drawing and conditions',href:'https://www.bmwpartsdeal.com/parts-list/1995-bmw-325is-coupe_e36/'+path+'.html'});
const record=(id:string,title:string,systemSource:RepairSource,fields:Partial<RepairSpecs>={}):RepairSpecs=>({id,series:'e36',guide:id,topic:id,title,scope,manual:systemSource,...fields});

export const e36RoutineSpecs:readonly RepairSpecs[]=[
  record('e36-spark-plugs','M50TU spark plugs',s.plugs,{
    tools:['16 mm (5/8 in) deep spark-plug socket or BMW 12 1 171, straight extension and torque wrench covering 31 Nm.','10 mm socket for the original M6 coil/cover hardware; clean plug-well vacuum and labels.'],
    specs:[{item:'Original M14×1.25 plugs, dry threads',value:'31 ± 2 Nm',condition:'BMW SI B12 01 99. No added oil, grease or anti-seize. Confirm the exact replacement plug’s installation instructions; the historical Bentley lightly-oiled figure is a different condition.',source:s.plugChart},{item:'Coil ground straps',value:'Cylinders 3 and 6',condition:'Restore the original ground connections and hardware order.',source:s.plugsFinish}],
    parts:[{name:'Bosch F7LDCR spark plug',number:'12129063428',condition:'Six; catalog from 01/1993. Check current approved replacement.'},{name:'NGK BKR6EK spark plug',number:'12129064619',condition:'Alternative listed from 01/1993; fit a matching set.'}],
    catalog:catalog('engine_electrical_system/ignition_coil_spark_plug'),compare:[s.plugsFinish,s.plugChart],nodes:/^m50:(?:spark-plug|ignition-coil):[1-6]$/,modelNode:'m50:spark-plug:1',numbers:['12129063428','12129064619'],partNodes:{'12129063428':'m50:spark-plug:1','12129064619':'m50:spark-plug:1'},
  }),
  record('e36-brake-fluid','Brake-fluid renewal and bleeding',s.brakes,{
    tools:['Reservoir pressure bleeder with a correctly sealing adapter, clear hose, catch bottle and fresh approved DOT 4 fluid.','7 mm or 11 mm six-point bleed-screw wrench, according to the actual caliper; low-range torque tool with a matching crowfoot/adapter.','17 mm socket for original wheel bolts, rated supports and wheel chocks if wheels must be removed.'],
    specs:[{item:'Reservoir pressure limit',value:'2 bar maximum',condition:'Observe the bleeder instructions and never allow the supply or reservoir to run dry.',source:s.asc},{item:'Bleeding order',value:'Right rear → left rear → right front → left front',source:s.brakes},{item:'7 mm-wrench bleed screw',value:'3.5–5 Nm',condition:'Factory table is keyed to the actual wrench size, not the screw thread.',source:s.bleederTorque},{item:'11 mm-wrench bleed screw',value:'12–16 Nm',condition:'Confirm the fitted screw before tightening.',source:s.bleederTorque}],
    compare:[s.bleederTorque,s.abs,s.asc,e36ServiceSources.brakeFluid],modelNode:'e36axle:front-left:caliper',nodes:/^e36axle:(?:front|rear)-(?:left|right):caliper$/,
  }),
  record('e36-clutch-bleeding','Bleed the clutch hydraulics',s.clutch,{
    tools:['BMW 21 5 030 slave-cylinder piston restraint, or a purpose-made equivalent matching this cylinder.','Pressure bleeder and reservoir adapter, clear hose, fresh approved DOT 4 fluid and catch bottle.','13 mm socket for original M8 slave-cylinder mounting nuts; torque wrench covering 22 Nm; wrench matching the installed bleed screw.'],
    specs:[{item:'Reservoir pressure limit',value:'2 bar maximum',source:s.clutchBleed},{item:'Slave cylinder to gearbox, 21 52 5AZ',value:'22 Nm',condition:'Renew the two self-locking nuts. The hydraulic pipe stays connected.',source:s.clutchTorque}],
    parts:[{name:'Self-locking mounting nut',number:'07129922716',condition:'M8; two for the original slave-cylinder mounting.'}],
    catalog:catalog('gearshift_clutch/clutch_control'),compare:[s.clutchBleed,s.clutchRefit,s.clutchTorque,e36ServiceSources.brakeFluid],modelNode:'e36gearbox:slave-cylinder',nodes:/^e36gearbox:slave-(?:cylinder|nut-[12])$/,
  }),
  record('e36-wiper-blades','Front windshield wiper blades',s.wipers,{
    tools:['Folded towel or windshield protector; no sized tool is required for the original blade retaining clip.'],
    parts:[{name:'Driver-side wiper blade',number:'61618353289',condition:'Match the installed arm and spoiler arrangement.'},{name:'Right wiper blade',number:'61611387678',condition:'Check the installed arm and current replacement.'},{name:'Set of wiper blades',number:'61619069197',condition:'Source catalog kit; verify attachment and production conditions.'}],
    catalog:catalog('vehicle_electrical_system/single_components_for_wiper_arm'),note:'The catalog’s 530 mm rubber entry is an insert listing, not proof that every replacement blade pair has the same length.',
  }),
  record('e36-accessory-belt-inspection','Inspect the accessory belts',s.belts,{
    tools:['Inspection light and mirror; no removal tool is required for this visual inspection.'],
    specs:[{item:'Hydraulic-fluid contamination',value:'Replace the affected belt',condition:'Correct the leak; do not clean and reuse the belt.',source:s.belts}],modelNode:'m50:accessory-belt',nodes:/^m50:(?:accessory-belt|belt-tensioner)$/,
  }),
  record('e36-power-steering-bleed','Power-steering level and bleeding',s.steering,{
    tools:['Clean lint-free cloths, dedicated clean funnel and the fluid specified on the installed reservoir cap and in the approved-fluid reference.'],
    specs:[{item:'Dipstick reference temperature',value:'20 °C',condition:'Check with the engine stopped. Do not treat a hot reading as a cold reading.',source:s.steeringFinish},{item:'Warm reference, about 50–60 °C',value:'10 mm above MAX',condition:'BMW’s stated hot-fluid allowance; do not drain warm fluid down to the cold MAX mark.',source:s.steeringFinish},{item:'Bleeding steering movement',value:'Twice left and twice right to full travel',condition:'Do not hold against a stop. Stop for persistent foam, pump noise or leakage.',source:s.steeringFinish}],
    compare:[s.steeringFinish,e36ServiceSources.steeringFluid],modelNode:'e36bay:steering-reservoir',nodes:/^e36bay:steering-reservoir$/,
  }),
  record('e36-rear-lamp-bulb','Rear lamp bulb and holder',s.tail,{
    tools:['Clean cloth or gloves; the original access-cover clip and bayonet holder need no sized tool.'],
    parts:[{name:'P21W 12 V 21 W lamp',number:'63217160790',condition:'Only for a holder and circuit specifying P21W; other positions use different wattages/bases.'},{name:'12 V 5 W lamp',number:'07119905336',condition:'Only for the corresponding 5 W position.'},{name:'12 V 21/4 W lamp',number:'63217160792',condition:'Match the dual-filament holder; do not substitute a single-filament bulb.'}],
    catalog:catalog('lighting/rear_light'),modelNode:'e36body:tail-light-left',nodes:/^e36body:tail-light-(?:left|right)$/,note:'Confirm the failed circuit, bulb base and wattage at the installed holder. Rear-fog equipment varies by market.',
  }),
  record('e36-headlamp-bulb','Low- or high-beam headlamp bulb',s.head,{
    tools:['Clean gloves or the new bulb’s packaging; inspection light. Original bulb retainers need no sized tool.'],
    parts:[{name:'HB3 12 V 60 W high-beam bulb',number:'63217160785',condition:'For the HB3 housing in the 1995 US catalog.'},{name:'HB4 12 V 55 W low-beam bulb',number:'63217160786',condition:'For the HB4 housing in the 1995 US catalog.'}],
    catalog:catalog('lighting/single_components_for_headlight'),modelNode:'e36body:headlight-left',nodes:/^e36body:headlight-(?:left|right)$/,
    note:'The factory procedure also illustrates wire-clip housings. Match the fitted housing: do not force a twist-lock bulb into a wire-clip assembly or apply a European lamp listing to a US lamp.',
  }),
  record('e36-fog-lamp-bulb','Front fog-lamp bulb',s.fog,{
    tools:['Flat-blade screwdriver fitting the release aperture, clean gloves and an inspection light.'],
    note:'Match the marking on the actual fog-lamp bulb and housing. An HB4 entry shared by a parts catalog heading does not establish the bulb in this car’s fog lamp.',
  }),
  record('e36-wheel-removal','Remove and install a wheel',s.wheels,{
    tools:['17 mm six-point socket for original BMW wheel bolts; matching key for any locking bolt.','Suitable jack, rated stands or lift, wheel chocks, wheel brush and calibrated torque wrench covering 120 Nm.'],
    specs:[{item:'Original M12 wheel bolts',value:'120 ± 10 Nm',condition:'BMW TIS 36 10 1AZ, issue 12/2007. Clean, dry threads and matching original wheel seats; aftermarket fasteners follow their approved instructions.',source:s.wheels}],
    modelNode:'wheel:front-left',nodes:/^wheel:(?:front|rear)-(?:left|right)(?::bolt-[1-5])?$/,
  }),
  record('e36-cabin-microfilter','Air-conditioning cabin microfilter',s.filter,{
    tools:['Cross-head driver matching the original glovebox/trim screws, non-marring trim tool, inspection light and vacuum.'],
    parts:[{name:'Microfilter',number:'64119069895',condition:'A/C filter arrangement shown in this source; heater-only layouts have a separate procedure.'}],
    catalog:catalog('heater_and_air_conditioning/microfilter'),compare:[s.filterFinish,s.glovebox,s.gloveboxFinish],
  }),
  record('e36-blower-resistor','Heater/A/C blower resistor',s.resistor,{
    tools:['Cross-head driver matching the lower trim, non-marring trim tool and inspection light; matching driver for the US knee-protection fastenings.'],
    note:'This procedure covers the removable resistor pack shown in the 1995 source. An electronic final-stage controller or different climate-control system needs its own reference.',
  }),
  record('e36-front-stabilizer','Front anti-roll bar, links and rubber mounts',s.frontBar,{
    tools:['Rated supports, a separate suspension support and a torque wrench covering 21–59 Nm.','Sockets and a ball-pin counter-hold matching the installed link and bracket hardware; confirm the actual head sizes before starting.'],
    specs:[{item:'M8 carrier/body retaining brackets, 1AZ',value:'21 Nm',condition:'Tighten in normal ride position; renew required self-locking nuts.',source:s.frontBarTorque},{item:'Listed E36 ball-joint link fastening, 7AZ',value:'59 Nm',condition:'Match the actual link attachment; preserve the specified ball-pin flat orientation on strut-mounted links.',source:s.frontLinkTorque},{item:'Link bracket to control arm, 9AZ',value:'42 Nm',condition:'Separate bracket joint; do not apply the link’s 59 Nm to it.',source:s.frontLinkTorque}],
    parts:[{name:'24 mm stabilizer rubber mount',number:'31351090263',condition:'Two; source from 06/1992. Measure the installed bar diameter.'},{name:'Stabilizer link',number:'31351091764',condition:'Source from 10/1991; match the actual link and bracket arrangement.'}],
    catalog:catalog('front_rear_axle/stabilizer_front'),compare:[s.frontBarTorque,s.frontLinkTorque],modelNode:'e36axle:front-stabilizer',nodes:/^e36axle:front-stabilizer(?::.*)?$/,
  }),
  record('e36-valve-cover','M50TU cam-cover seals',s.camCover,{
    tools:['10 mm socket for the original cover/coil fastenings; straight extension and a low-range torque wrench covering 10–15 Nm.','Plastic scraper, clean cloths and a mirror for the rear seal seating; labels for coil positions and grounds.'],
    specs:[{item:'Cam-cover M6 fasteners, 11AZ',value:'10 Nm',condition:'Confirm thread; tighten diagonally from inside out.',source:s.camCoverTorque},{item:'Cam-cover M7 fasteners, 11AZ',value:'15 Nm',condition:'Only if the fitted cover uses M7 hardware. Do not infer the thread from the socket size.',source:s.camCoverTorque}],
    parts:[{name:'Profile-gasket set',number:'11120034107',condition:'1995 source from 09/1992. Confirm the installed cover and current replacement.'},{name:'Rubber fastener mounting',number:'11121730356',condition:'Inspect every mount; renew hardened or damaged pieces.'}],
    catalog:catalog('engine/cylinder_head_cover'),compare:[s.camCoverFinish,s.camCoverTorque,s.plugs,s.plugsFinish],modelNode:'m50:valve-cover',nodes:/^m50:valve-cover$/,
  }),
  record('e36-tire-check','Cold tire pressures and condition',s.tires,{
    tools:['Accurate tire-pressure gauge, inflator and tread-depth gauge. No disassembly tool is needed.'],
    specs:[{item:'Road-tire pressure',value:'Vehicle placard for fitted size and load',condition:'Check cold. Never use the tire sidewall maximum as the vehicle’s running pressure.',source:s.tires}],
    compare:[s.wheels],modelNode:'wheel:front-left',nodes:/^wheel:(?:front|rear)-(?:left|right)$/,
  }),
  record('e36-blower-motor','M50 coupe heater/A/C blower motor',s.blower,{
    nodes:/^e36climate:blower/,modelNode:'e36climate:blower',modelReferenceId:'e36-325i-coupe-manual',
    tools:['BMW 51 2 140 hood support fixtures, one per side; suitable wiper-arm puller; non-marring trim tools.','Socket/driver set matching the fitted cowl and wiper-bracket hardware; low-range torque wrench covering 10–25 Nm.','Protective tape and cowl covering, labels, eye protection and suitable cutters only for old blower wheels being discarded under the factory procedure.'],
    specs:[{item:'Wiper arm nuts, 61 61 10AZ',value:'25 Nm',condition:'Both E36 arms. This is distinct from the shaft-to-body nuts.',source:s.wiperTorque},{item:'Coupe arm adjustment dimensions',value:'A = 43 mm; B = 53 mm',condition:'Use the A/B reference points in the factory figure, measured from each blade mounting to the cowl sealing lip.',source:s.wiperArmAlignment},{item:'Wiper shaft nuts to body, 61 61 5AZ',value:'12 Nm',source:s.wiperTorque},{item:'Coupe bracket to firewall, 6AZ',value:'10 Nm',source:s.wiperTorque},{item:'Support bracket to firewall/console, 8AZ / 9AZ',value:'10 Nm',source:s.wiperTorque},{item:'Blower wheel indexing',value:'Match colors, arrows and drive-pin depth',condition:'The balanced wheels fit the shaft in one orientation. Do not interchange sides or force them.',source:s.blower}],
    parts:[{name:'A/C blower unit',number:'64118390208',condition:'Source electric-parts-for-A/C-unit listing. Confirm the installed heater box, motor and wheel arrangement.'}],
    catalog:catalog('heater_and_air_conditioning/electric_parts_for_ac_unit'),compare:[s.wiperArms,s.wiperArmAlignment,s.wiperArmTorquePassenger,s.wiperBracket,s.hoodFixture,s.cowl,s.wiperBracketMounts,s.wiperBracketConnector,s.wiperBracketFinish,s.wiperTorque,s.battery],
  }),
  record('e36-battery-inspection','Battery, hold-down and cable inspection',s.battery,{
    tools:['Inspection light, mirror, gloves and eye protection; no terminal-removal tool is required for this visual inspection.'],
    note:'This inspection leaves the battery connected and does not erase fault memories or radio settings. A cable, battery or charging-system repair uses its own procedure.',modelNode:'e36luggage:battery',nodes:/^e36luggage:battery$/,
  }),
];
