import {Vector3} from 'three';
import {box, cylinder, ring, tube, visualMaterials as M} from './525i-visual-details.mjs';
import {along, pin} from './525i-fabrication.mjs';

export const engineConnectionSources={
  M50TU:{
    cable:'https://www.bmwpartsdeal.com/parts-list/1995-bmw-525i-sedan_e34/brakes_pedals/accelerator_pedal_bowden_cable.html',
    ventilation:'https://www.bmwpartsdeal.com/parts-list/1995-bmw-525i-sedan_e34/engine/crankcase_ventilation.html',
  },
  M60B30:{
    cable:'https://www.bmwpartsdeal.com/parts-list/1995-bmw-530i-wagon_e34/brakes_pedals/accelerator_pedal_bowden_cable.html',
    ventilation:'https://www.bmwpartsdeal.com/parts-list/1995-bmw-530i-wagon_e34/engine/crankcase_ventilation.html',
  },
};

function clamp(g,point,tangent,radius) {
  const delta=new Vector3(...tangent).normalize().multiplyScalar(.006),p=new Vector3(...point);
  along(g,p.clone().sub(delta).toArray(),p.clone().add(delta).toArray(),(frame,length)=>{
    ring(frame,radius+.0018,radius,length,[0,length/2,0],M.machined,'y',24);
    box(frame,[.010,.007,.008],[0,length/2,radius+.003],M.machined,.001);
  });
}

/** Routing follows the identified engine family. Every connector is authored
 * from the same endpoint as its hose; installed bend radii remain photo matched. */
export function engineConnections(add,engine,{heaterAssemblyId}={}) {
  const m60=engine==='M60B30',prefix=m60?'m60connection:':'m50connection:';
  const throttle=m60?[1.458,.730,.065]:[1.277,.716,-.264];
  const ferrule=m60?[1.373,.794,.083]:[1.285,.787,-.305];
  const firewall=[.826,.759,-.527];
  const cable=[firewall,[.902,.822,-.514],[1.045,.850,-.408],
    ...(m60?[[1.211,.858,-.191],[1.323,.825,.026]]:[[1.115,.829,-.325]]),ferrule];
  const part=(id,name,draw,settings={})=>add(settings.id??prefix+id,name,draw,{
    parent:'system:engine-bay',systems:['system:engine-bay','system:intake'],...settings,
  });
  part('accelerator-cable','Accelerator Bowden cable outer sheath',g=>tube(g,cable,.0043,M.rubber,40),
    {catalog:'Accelerator Pedal / Bowden Cable',...(m60?{numbers:['35411161881']}:{})});
  part('accelerator-inner','Accelerator cable inner wire and barrel nipple',g=>{
    pin(g,ferrule,throttle,.0009,M.machined,12);
    cylinder(g,.0032,.010,throttle,M.machined,'z',16);
  },{parent:prefix+'accelerator-cable',catalog:'Accelerator Pedal / Bowden Cable'});
  part('cable-adjuster','Throttle cable threaded adjuster and locknuts',g=>{
    const end=new Vector3(...ferrule).lerp(new Vector3(...throttle),.18).toArray();
    along(g,ferrule,end,(frame,length)=>{
      cylinder(frame,.0058,length,[0,length/2,0],M.steel,'y',20);
      for(const y of [.004,.015])cylinder(frame,.009,.004,[0,y,0],M.machined,'y',6);
      for(let i=0;i<7;i++)ring(frame,.0062,.0055,.001,[0,.003+i*.0025,0],M.machined,'y',16);
    });
  },{parent:prefix+'accelerator-cable',catalog:'Accelerator Pedal / Bowden Cable'});
  part('cable-bracket','Throttle cable support bracket',g=>{
    const [x,y,z]=ferrule;
    const foot=m60?[x+.033,y-.073,z+.007]:[x-.027,y-.050,z+.018];
    box(g,[.038,.032,.004],[x,y-.017,z],M.steel,.002);
    pin(g,[x,y-.032,z],foot,.004,M.steel);
    cylinder(g,.006,.009,foot,M.machined,'z',6);
  },{catalog:'Accelerator Pedal / Bowden Cable',...(m60?{numbers:['35411161935']}:{})});
  part('cable-bulkhead-grommet','Accelerator cable bulkhead grommet',g=>{
    ring(g,.013,.0045,.014,firewall,M.rubber,'x',28);
    pin(g,[.813,.759,-.527],[.798,.742,-.527],.003,M.rubber);
  },{catalog:'Accelerator Pedal / Bowden Cable',numbers:['35411152331']});
  for(const [i,point] of [cable[1],cable.at(-2)].entries())part('cable-clip-'+i,'Accelerator cable retaining clip',g=>{
    ring(g,.0068,.0046,.008,point,M.plastic,'x',20);
    box(g,[.017,.005,.014],[point[0],point[1]-.007,point[2]],M.plastic,.001);
  },{catalog:'Accelerator Pedal / Bowden Cable',parent:prefix+'accelerator-cable'});

  const routes=m60?[
    ['crankcase-vent','Rear crankcase pressure regulator connection','Crankcase - Ventilation',
      [[.848,.767,.045],[.817,.726,.070],[.842,.683,.151]],.014],
    ['booster-vacuum','Intake to brake servo vacuum hose','Power Brake Unit Depression',
      [[.868,.753,-.145],[.784,.783,-.304],[.765,.757,-.498],[.849,.675,-.564]],.008],
    ['regulator-vacuum','Fuel pressure regulator vacuum hose','Fuel Injection System - Injection Valve',
      [[.883,.780,.172],[.904,.789,.205],[1.12,.793,.226],[1.345,.755,.151]],.0026],
    ['expansion-return','Expansion tank vent and return hose','Expansion Tank / Tubing',
      [[1.765,.756,.303],[1.617,.783,.470],[1.475,.754,.517]],.005],
    ['washer-front','Washer pump supply to bonnet jets','Single Parts For Windshield Cleaning',
      [[1.660,.532,.590],[1.629,.705,.613],[1.24,.748,.645],[.898,.785,.637]],.003],
  ]:[
    ['crankcase-vent','Cylinder head cover crankcase ventilation hose','Crankcase - Ventilation',
      [[1.126,.781,-.110],[1.192,.779,-.161],[1.206,.720,-.205]],.011],
    ['idle-air-feed','Idle control valve supply hose','Intake Manifold System',
      [[1.257,.709,-.336],[1.183,.656,-.337],[1.085,.646,-.280]],.009],
    ['idle-air-return','Idle control valve to intake manifold hose','Intake Manifold System',
      [[1.085,.646,-.280],[1.012,.639,-.246],[.970,.682,-.178]],.009],
    ['regulator-vacuum','Fuel pressure regulator vacuum hose','Fuel Injection System - Injection Valve',
      [[.895,.746,-.265],[.910,.760,-.285],[1.119,.757,-.284],[1.202,.716,-.257]],.0026],
    ['expansion-return','Radiator bleed to expansion tank hose','Expansion Tank / Tubing',
      [[1.841,.744,.343],[1.710,.766,.494],[1.496,.732,.481]],.005],
    ['washer-front','Washer pump supply to bonnet jets','Single Parts For Windshield Cleaning',
      [[1.538,.537,.619],[1.457,.696,.640],[1.198,.744,.648],[.898,.785,.637]],.003],
  ];
  if(heaterAssemblyId) {
    const valve=m60?[.869,.727,-.531]:[.839,.710,-.279];
    part('heater-valve','Dual heater water valve and hose connections',g=>{
      box(g,[.054,.029,.074],[valve[0],valve[1]-.019,valve[2]],M.plastic,.006);
      for(const dz of [-.021,.021])cylinder(g,.021,.044,[valve[0],valve[1]+.006,valve[2]+dz],M.dark,'y',28);
    },{id:heaterAssemblyId,catalog:'Water Valve / Water Hose',systems:['system:engine-bay','system:hvac','system:cooling']});
    for(const [index,z]of [-.15,-.03].entries()) {
      const end=[valve[0],valve[1]-.024,valve[2]+(index===0?-.021:.021)];
      routes.push(['heater-core-feed-'+index,'Heater core '+(index===0?'left':'right')+' feed hose','Water Valve / Water Hose',
        [[.790,.682,z],[.824,.694,z-.026],[.861,.707,(z+end[2])/2],end],.011]);
    }
    routes.push(['heater-core-return','Heater core return hose','Water Valve / Water Hose',
      [[.790,.682,.09],[.843,.676,.101],...(m60?[[.925,.636,.127],[.951,.612,.135]]:[[.921,.603,.027],[.966,.552,-.101]])],.011]);
    routes.push(['heater-engine-feed','Engine coolant supply to heater water valve','Water Valve / Water Hose',
      [m60?[.947,.642,.098]:[1.363,.508,-.217],m60?[.929,.680,-.215]:[1.160,.510,-.283],
        m60?[.894,.695,-.479]:[.884,.643,-.290],[valve[0],valve[1]-.021,valve[2]]],.012]);
  }
  const endpoints=[];
  for(const [id,name,catalog,points,radius] of routes) {
    const system=id==='washer-front'?'system:electrical':id==='expansion-return'?'system:cooling':id.startsWith('heater-')?'system:hvac':'system:intake';
    part(id,name,g=>tube(g,points,radius,M.rubber,32),{catalog,systems:['system:engine-bay',system],
      ...(id.startsWith('heater-')?{parent:heaterAssemblyId}:{})});
    for(const [i,index] of [0,points.length-1].entries()) {
      const point=points[index],next=points[index===0?1:points.length-2];
      const delta=point.map((v,j)=>next[j]-v);
      part(id+'-connector-'+i,name+' end connector '+(i+1),g=>{
        const direction=new Vector3(...delta).normalize().multiplyScalar(.013);
        const end=new Vector3(...point).add(direction).toArray();
        pin(g,point,end,radius*.77,M.plastic,20);
        if(radius>.004)clamp(g,end,delta,radius);
      },{parent:prefix+id,catalog,systems:['system:engine-bay',system]});
      endpoints.push({hose:prefix+id,connector:prefix+id+'-connector-'+i,point});
    }
  }
  return {engine,cableEnds:[firewall,ferrule,throttle],endpoints,
    limitations:'Cable and hose connections are represented; factory installed coordinates, full hose sections and option-specific branches have not been measured.'};
}
