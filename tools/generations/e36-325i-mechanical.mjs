import {Group, MeshStandardMaterial} from 'three';
import {STLLoader} from 'three/addons/loaders/STLLoader.js';
import fs from 'node:fs/promises';
import {box,cylinder,ring,tube,visualMaterials} from '../geometry/525i-visual-details.mjs';
import {along,loft} from '../geometry/525i-fabrication.mjs';
import {nativeSuspensionPart} from '../geometry/native-suspension-parts.mjs';
import suspensionDefinition from '../../data/digital-twin/e36-325i-suspension.json' with {type:'json'};
import {patch} from '../geometry/vehicle-surfaces.mjs';
import {E36,bodyMaterials} from './e36-325i-body.mjs';
import {buildE36ManualGearbox} from './e36-manual-gearbox.mjs';
import {buildE36Wheel} from './e36-wheels.mjs';
import {buildE36Corner,buildE36AxleFittings} from './e36-chassis.mjs';
import {addBolt} from './e36-fasteners.mjs';

const M={...visualMaterials,
  iron:new MeshStandardMaterial({name:'E36_Cast_Iron',color:0x4d5356,roughness:.58,metalness:.62}),
  alloy:new MeshStandardMaterial({name:'E36_Cast_Alloy',color:0x939ca1,roughness:.46,metalness:.70}),
  machined:new MeshStandardMaterial({name:'E36_Machined_Metal',color:0xc1c9cb,roughness:.28,metalness:.85}),
  rubber:bodyMaterials.rubber,plastic:bodyMaterials.rubber,paint:bodyMaterials.paint,
};
function link(g,a,b,r,mat=M.iron){tube(g,[a,b],r,mat);}
function hardware(g,p,axis='y',r=.008){cylinder(g,r,.012,p,M.machined,axis,6);ring(g,r*1.35,r*.58,.002,p,M.machined,axis,24);}
export async function buildE36Mechanical(add,scope){
  const front=scope('front-axle','Front struts, control arms and rack steering',['front-suspension','suspension','steering']);
  const rear=scope('rear-axle','Central-arm rear axle and differential',['rear-suspension','suspension']);
  const transmission=scope('manual-gearbox','Getrag S5D 250G and clutch',['transmission','manual-gearbox']);
  const cooling=scope('cooling','Cooling and engine-bay services',['engine-bay','cooling']);
  const exhaust=scope('exhaust','Exhaust and heat shields',['exhaust','underbody']);
  const drivetrain=scope('driveshaft','Propeller shaft and centre support',['driveshaft']);
  const fuel=scope('fuel','Fuel tank and supply',['fuel']);
  const discBytes=await fs.readFile('work/e36/cad/front-disc.stl');
  const discShape=new STLLoader().parse(discBytes.buffer.slice(discBytes.byteOffset,discBytes.byteOffset+discBytes.byteLength));
  discShape.scale(.001,.001,.001);
  add('e36axle:front-subframe','Front axle carrier',front,['front-suspension'],g=>{
    link(g,[1.31,.205,-.51],[1.31,.205,.51],.034);
    for(const s of [-1,1]){link(g,[1.31,.205,s*.51],[.94,.272,s*.44],.027);box(g,[.13,.022,.16],[1.14,.275,s*.40],M.iron,.015);}
  },{page:'front_axle_support_wishbone',direction:[.3,-.55,0]});
  add('e36axle:steering-rack','Power-assisted rack and pinion',front,['steering'],g=>{
    cylinder(g,.029,.61,[1.41,.258,0],M.alloy,'z',36);
    for(const s of [-1,1]){cylinder(g,.034,.143,[1.41,.258,s*.36],M.rubber,'z',32);for(let i=0;i<12;i++)ring(g,.037,.033,.006,[1.41,.258,s*(.292+i*.011)],M.rubber,'z',24);}
    cylinder(g,.033,.15,[1.40,.321,-.235],M.alloy,'y',28);
  },{page:'hydro_steering_box',direction:[.4,-.4,-.2]});
  const steeringEnds=[[.540,.562,-.385],[1.40,.390,-.235]];
  add('e36axle:steering-shaft','Steering intermediate shaft',front,['steering'],g=>{
    link(g,steeringEnds[0],steeringEnds[1],.012,M.machined);
    cylinder(g,.020,.075,[.620,.546,-.371],M.iron,'x',24);
  },{page:'steering_column_lower_joint_assy',number:'32311159866',direction:[.25,-.28,-.18]});
  for(const [i,p]of steeringEnds.entries())add('e36axle:steering-shaft:joint-'+(i+1),'Steering shaft universal joint '+(i+1),'e36axle:steering-shaft',['steering'],g=>{
    for(const s of [-1,1])box(g,[.028,.012,.010],[p[0],p[1]+s*.016,p[2]],M.iron,.003);
    cylinder(g,.008,.044,p,M.machined,'y',24);cylinder(g,.008,.044,p,M.machined,'z',24);
  },{page:'steering_column_lower_joint_assy',...(i?{number:'32311092949'}:{}),direction:[.20,-.38,i?-.15:-.22]});
  add('e36axle:rear-subframe','Rear axle carrier and four mounting bushings',rear,['rear-suspension'],g=>{
    for(const x of [-1.13,-1.51]){link(g,[x,.255,-.46],[x,.255,.46],.034);for(const s of [-1,1]){ring(g,.047,.0315,.065,[x,.288,s*.46],M.iron,'y',40);}}
    for(const s of [-1,1])link(g,[-1.13,.255,s*.46],[-1.51,.255,s*.46],.028);
  },{page:'rear_axle_carrier',direction:[-.3,-.60,0]});
  add('e36axle:differential','Differential housing and finned rear cover',rear,['differential'],g=>{
    const f=new Group();f.position.set(-1.33,.286,0);g.add(f);
    loft(f,[[[-.18,0,0],.113,.105],[[-.12,0,0],.145,.130],[[.08,0,0],.127,.106],[[.18,0,0],.063,.070]],M.iron,{sides:28,roundness:.6});
    box(f,[.018,.22,.24],[-.177,0,0],M.alloy,.015);for(let i=0;i<9;i++)box(f,[.035,.18,.006],[-.185,0,-.108+i*.027],M.alloy,.001);
    cylinder(f,.048,.063,[.20,0,0],M.machined,'x',32);
    for(const s of [-1,1])cylinder(f,.049,.058,[0,0,s*.167],M.machined,'z',32);
  },{page:'rear_axle_drive',direction:[-.4,-.48,0]});
  for(const [axle,x,track,parent]of [['front',E36.frontAxle,1.408,front],['rear',E36.rearAxle,1.421,rear]])for(const [side,s]of [['left',-1],['right',1]]){
    const z=s*track/2,corner='e36axle:'+axle+'-'+side;
    add(corner+':wheel-housing',axle+' '+side+' inner wheel housing',parent,['body','underbody'],g=>{
      patch(g,M.plastic,(u,v)=>{const angle=u*Math.PI;return[x+Math.cos(angle)*.385,E36.axleHeight+Math.sin(angle)*.385,s*(.535+v*.280)];},48,14);
      patch(g,M.plastic,(u,v)=>{const angle=u*Math.PI,r=v*.385;return[x+Math.cos(angle)*r,E36.axleHeight+Math.sin(angle)*r,s*.535];},48,14);
    },{page:axle==='front'?'wheelhouse_front':'floor_panel',exterior:true,direction:[0,.1,s*.35]});
    buildE36Wheel(add,'wheel:'+axle+'-'+side,parent,axle,side,s,[x,E36.axleHeight,z],M);
    buildE36Corner(add,{corner,side,s,x,track,parent,axle,discShape},M);
  }
  buildE36AxleFittings(add,front,rear,M);
  buildE36ManualGearbox(add,transmission,M);
  add('e36driveshaft:shaft','Two-piece propeller shaft and universal joint',drivetrain,['driveshaft'],g=>{
    cylinder(g,.027,.42,[-.30,.303,0],M.iron,'x',36);
    tube(g,[[-.59,.303,0],[-1.14,.286,0]],.027,M.iron);
    ring(g,.048,.022,.018,[-.083,.303,0],M.machined,'x',36);
    for(const [x,y]of [[-.55,.303],[-1.15,.286]]){ring(g,.048,.022,.021,[x,y,0],M.machined,'x',36);link(g,[x,y-.034,-.025],[x,y+.034,.025],.009,M.machined);}
  },{page:'drive_shaft',direction:[0,-.9,0]});
  add('e36driveshaft:center-support','Driveshaft centre support bearing and bracket',drivetrain,['driveshaft'],g=>{
    ring(g,.060,.032,.036,[-.548,.303,0],M.rubber,'x',48);ring(g,.032,.018,.031,[-.548,.303,0],M.machined,'x',40);
    tube(g,[[-.548,.32,-.13],[-.548,.262,-.067],[-.548,.246,0],[-.548,.262,.067],[-.548,.32,.13]],.008,M.iron);
    for(const s of [-1,1])box(g,[.048,.012,.065],[-.548,.335,s*.125],M.iron,.005);
  },{page:'drive_shaft_cen_bearing_const_vel_joint',direction:[0,-1.1,.25]});
  add('e36driveshaft:flex-disc','Flexible drive coupling and six bolts',drivetrain,['driveshaft'],g=>{
    ring(g,.067,.031,.031,[-.058,.303,0],M.rubber,'x',48);
    for(let i=0;i<6;i++){const a=i*Math.PI*2/6;hardware(g,[-.058,.303+.048*Math.sin(a),.048*Math.cos(a)],'x',.008);}
  },{page:'drive_shaft',direction:[.20,-.85,.3]});
  add('e36engine:rear-sump','M50 E36 rear-sump oil pan',cooling,['engine','engine-bay'],g=>{
    loft(g,[[[.805,.249,0],.145,.022],[[.858,.213,0],.145,.070],[[1.067,.213,0],.145,.070],[[1.18,.264,0],.142,.020],[[1.51,.264,0],.128,.020]],M.alloy,{sides:24,roundness:.36});
    for(let i=0;i<10;i++)box(g,[.013,.007,.254],[.84+i*.030,.148,0],M.alloy,.001);
  },{page:'oil_pan_oil_level_indicator',direction:[0,-.45,0]});
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2;
    addBolt(add,'e36bay:pump-pulley-bolt-'+(i+1),'Water-pump pulley M6×16 screw '+(i+1),cooling,['engine','cooling','engine-bay'],[1.532,.464966+Math.sin(a)*.030,.0785+Math.cos(a)*.030],'x',M,{page:'belt_drive_water_pump_alternator',number:'07119904524',diameter:.006,length:.016,af:.010,direction:[.45,.08,.10]});
  }
  add('e36bay:pump-seal','Water-pump O-ring',cooling,['engine','cooling','engine-bay'],g=>ring(g,.047,.043,.004,[1.413,.464966,.0785],M.rubber,'x',48),{page:'water_pump_thermostat',number:'11511711484',internal:true,direction:[.48,.08,-.12]});
  add('e36bay:radiator','Radiator core and side tanks',cooling,['cooling'],g=>{
    box(g,[.044,.414,.600],[1.810,.537,0],M.iron,.008);
    for(const s of [-1,1])box(g,[.065,.436,.054],[1.810,.537,s*.320],M.plastic,.012);
    for(let i=0;i<45;i++)box(g,[.003,.002,.573],[1.836,.340+i*.009,0],M.machined,.0004);
  },{page:'radiator_expansion_tank_frame',direction:[.85,.4,0]});
  add('e36bay:fan-shroud','Radiator fan shroud',cooling,['cooling'],g=>{
    ring(g,.228,.218,.055,[1.655,.464966,.0785],M.plastic,'x',80);
    for(const s of [-1,1]){box(g,[.028,.035,.034],[1.765,.744,s*.290],M.plastic,.005);tube(g,[[1.765,.744,s*.290],[1.68,.687,s*.19],[1.643,.663,.0785+s*.070]],.012,M.plastic);}
  },{page:'radiator_expansion_tank_frame',direction:[.45,.50,0]});
  add('e36bay:cooling-fan','Eleven-blade mechanical cooling fan',cooling,['cooling'],g=>{
    ring(g,.075,.035,.018,[1.655,.464966,.0785],M.plastic,'x',64);
    for(let i=0;i<11;i++)for(const face of [-1,1])patch(g,M.plastic,(u,v)=>{
      const t=face<0?1-u:u,r=.069+v*.141,a=i*Math.PI*2/11+(t-.5)*(.42-.14*v)+v*.18;
      return[1.655+(t-.5)*.028+Math.sin(v*Math.PI)*.009+face*.0015,.464966+Math.sin(a)*r,.0785+Math.cos(a)*r];
    },14,24);
  },{page:'cooling_system_fan_fan_coupling',direction:[.65,.2,0]});
  add('e36bay:fan-clutch','Viscous fan coupling and left-thread nut',cooling,['cooling'],g=>{
    cylinder(g,.010,.034,[1.541,.464966,.0785],M.machined,'x',24);
    cylinder(g,.069,.040,[1.609,.464966,.0785],M.alloy,'x',48);
    ring(g,.066,.035,.010,[1.647,.464966,.0785],M.alloy,'x',56);
    for(let i=0;i<36;i++){const a=i*Math.PI*2/36;box(g,[.008,.024,.003],[1.588,.464966+Math.cos(a)*.048,.0785+Math.sin(a)*.048],M.alloy,.0005).rotation.x=a;}
    cylinder(g,.0185,.018,[1.558,.464966,.0785],M.machined,'x',6);
  },{page:'cooling_system_fan_fan_coupling',direction:[.65,.12,0]});
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3,at=[1.664,.464966+Math.sin(a)*.055,.0785+Math.cos(a)*.055];
    addBolt(add,'e36bay:fan-screw-'+(i+1),'Cooling fan M6×16 retaining screw '+(i+1),'e36bay:cooling-fan',['cooling','engine-bay'],at,'x',M,{page:'cooling_system_fan_fan_coupling',number:'07129905536',diameter:.006,length:.016,drive:'torx',direction:[.85,.12,.15]});
    add('e36bay:fan-washer-'+(i+1),'Cooling fan B6 wave washer '+(i+1),'e36bay:cooling-fan',['cooling','engine-bay'],g=>ring(g,.006,.0032,.001,[1.6635,at[1],at[2]],M.machined,'x',24),{page:'cooling_system_fan_fan_coupling',number:'07119932099',direction:[.79,.12,.15]});
  }
  for(const [side,s]of [['left',-1],['right',1]])add('e36bay:fan-shroud:rivet-'+side,side+' fan-shroud expanding rivet','e36bay:fan-shroud',['cooling','engine-bay'],g=>{cylinder(g,.003,.018,[1.765,.744,s*.290],M.plastic,'y',20);cylinder(g,.006,.003,[1.765,.754,s*.290],M.plastic,'y',24);},{page:'radiator_expansion_tank_frame',number:'17111712963',direction:[.25,.65,s*.15]});
  add('e36bay:airbox','Intake silencer and air filter housing',cooling,['engine-bay'],g=>{
    box(g,[.31,.012,.257],[1.390,.572,-.479],M.plastic,.009);
    for(const z of [-.601,-.357])box(g,[.31,.178,.012],[1.390,.662,z],M.plastic,.007);
    for(const x of [1.241,1.539])box(g,[.012,.178,.257],[x,.662,-.479],M.plastic,.007);
  },{page:'intake_silencer_filter_cartridge',direction:[.3,.3,-.4]});
  add('e36bay:airbox-lid','Ribbed air-cleaner lid',cooling,['engine-bay'],g=>{
    box(g,[.329,.031,.271],[1.39,.771,-.479],M.plastic,.012);
    for(let i=0;i<13;i++)box(g,[.282,.004,.004],[1.39,.789,-.596+i*.019],M.plastic,.001);
  },{page:'intake_silencer_filter_cartridge',direction:[.3,.65,-.4]});
  add('e36bay:air-filter','Pleated air-filter element',cooling,['engine-bay'],g=>{
    const paper=new MeshStandardMaterial({name:'E36_Air_Filter_Paper',color:0xc8ba8b,roughness:1});
    for(const z of [-.596,-.362])box(g,[.294,.018,.008],[1.39,.743,z],M.rubber,.003);
    for(const x of [1.247,1.533])box(g,[.008,.018,.235],[x,.743,-.479],M.rubber,.003);
    for(let i=0;i<44;i++)box(g,[.003,.020,.225],[1.253+i*.0064,.739,-.479],paper,.0005);
  },{page:'intake_silencer_filter_cartridge',internal:true,direction:[.1,.80,-.25]});
  for(let i=0;i<2;i++)add('e36bay:airbox-clip-'+(i+1),'Air-cleaner spring clip '+(i+1),cooling,['engine-bay'],g=>{
    const x=1.39,z=i?-.615:-.343;
    tube(g,[[x-.011,.743,z],[x-.011,.785,z],[x+.011,.785,z],[x+.011,.743,z]],.0019,M.machined);
  },{page:'intake_silencer_filter_cartridge',number:'13711707044',direction:[.25,.4,i%2?-.5:.2]});
  add('e36bay:airbox-outlet','Airflow meter connection and intake duct',cooling,['engine-bay'],g=>{
    tube(g,[[1.42,.724,-.479],[1.23,.720,-.424],[1.10,.715,-.292]],.042,M.rubber);
  },{page:'intake_silencer_filter_cartridge',direction:[.3,.55,-.4]});
  add('e36bay:washer-tank','Washer fluid tank, cap and pump',cooling,['engine-bay'],g=>{
    box(g,[.20,.20,.20],[1.550,.603,.500],M.reservoir,.032);cylinder(g,.031,.019,[1.55,.714,.50],M.plastic,'y',32);
    cylinder(g,.016,.072,[1.57,.533,.60],M.plastic,'y',24);
  },{page:'single_parts_for_windshield_cleaning',direction:[.3,.5,.4]});
  add('e36bay:expansion-tank','Coolant expansion tank and pressure cap',cooling,['engine-bay','cooling'],g=>{
    box(g,[.137,.249,.104],[1.747,.547,.369],M.reservoir,.024);
    cylinder(g,.029,.023,[1.747,.686,.369],M.plastic,'y',32);
    tube(g,[[1.75,.555,.32],[1.82,.555,.26],[1.84,.570,0]],.014,M.rubber);
    tube(g,[[1.75,.655,.32],[1.62,.697,.24],[1.53,.686,.20]],.005,M.rubber);
  },{page:'radiator',direction:[.5,.35,.3]});
  add('e36bay:steering-reservoir','Power steering reservoir, cap and hoses',cooling,['engine-bay','steering'],g=>{
    cylinder(g,.044,.104,[.991,.644,-.586],M.plastic,'y',40);
    cylinder(g,.048,.017,[.991,.704,-.586],M.plastic,'y',32);
    for(const z of [-.605,-.568])tube(g,[[.99,.597,z],[1.05,.40,z],[1.38,.29,z]],.009,M.rubber);
    box(g,[.035,.015,.12],[.99,.603,-.579],M.iron,.003);
  },{page:'oil_carrier_single_parts',direction:[.15,.5,-.4]});
  add('e36bay:fuse-box','Engine-bay fuse and relay box with lid',cooling,['engine-bay','electrical'],g=>{
    box(g,[.208,.135,.182],[.732,.736,-.650],M.plastic,.012);
    box(g,[.219,.012,.195],[.732,.809,-.650],M.plastic,.008);
    for(const s of [-1,1])box(g,[.024,.025,.012],[.732,.792,-.650+s*.10],M.iron,.002);
  },{page:'single_components_for_fuse_box',direction:[0,.45,-.4]});
  add('e36bay:brake-servo','Brake servo, master cylinder and fluid reservoir',cooling,['braking','engine-bay'],g=>{
    cylinder(g,.102,.082,[.696,.692,-.501],M.iron,'x',48);cylinder(g,.026,.190,[.831,.692,-.501],M.alloy,'x',28);
    box(g,[.135,.080,.099],[.837,.759,-.501],M.reservoir,.012);cylinder(g,.026,.016,[.817,.806,-.501],M.plastic,'y',28);
  },{page:'brake_master_cylinder_expansion_tank',direction:[.1,.5,-.4]});
  add('e36bay:firewall-cowl','Firewall insulation and cowl plenum',cooling,['body','engine-bay'],g=>{
    box(g,[.045,.45,1.28],[.680,.662,0],M.plastic,.016);box(g,[.22,.104,.65],[.693,.855,0],M.plastic,.020);
    for(let i=0;i<27;i++)box(g,[.17,.003,.002],[.693,.911,-.30+i*.023],M.plastic,.001);
  },{page:'air_duct',direction:[-.2,.55,0]});
  for(const [side,s]of [['left',-1],['right',1]])add('e36bay:strut-tower-'+side,side+' formed front strut tower',cooling,['body','front-suspension','engine-bay'],g=>{
    const point=at=>at.map((n,i)=>n*.001*(i===2?s:1));
    along(g,point(suspensionDefinition.frontStrutMounts.lower),point(suspensionDefinition.frontStrutMounts.upper),f=>nativeSuspensionPart(f,'front-tower',M.paint));
  },{page:'wheelhouse_front',direction:[.2,.3,s*.6]});
  add('e36fuel:tank','Saddle fuel tank',fuel,['fuel'],g=>{
    for(const s of [-1,1])box(g,[.47,.131,.429],[-1.23,.286,s*.277],M.plastic,.046);
    link(g,[-1.23,.326,-.12],[-1.23,.326,.12],.031,M.plastic);
  },{page:'fuel_tank',direction:[0,-.65,0]});
  add('e36exhaust:front-pipes','Twin downpipes and catalytic converters',exhaust,['exhaust'],g=>{
    for(const s of [-1,1]){
      tube(g,[[1.08,.52,.285+s*.03],[.80,.225,.285+s*.03],[.54,.132,.225+s*.04],[-.45,.132,.225+s*.04],[-1.26,.177,-.39+s*.035]],.023,M.iron);
      cylinder(g,.065,.39,[.08,.137,.225+s*.04],M.alloy,'x',36);
    }
  },{page:'catalytic_converter_front_silencer',direction:[0,-.65,.3]});
  add('e36exhaust:rear-silencer','Rear silencer and twin outlets',exhaust,['exhaust'],g=>{
    box(g,[.57,.156,.276],[-1.90,.324,-.575],M.alloy,.065);
    const outletEnd=E36.rear+.030,outletLength=.120;
    for(const z of [-.62,-.53]){tube(g,[[-1.29,.177,-.39],[-1.62,.225,z],[-2.17,.290,z],[outletEnd+.004,.271,z]],.024,M.iron);ring(g,.025,.021,outletLength,[outletEnd+outletLength/2,.278,z],M.machined,'x',32);}
  },{page:'exhaust_system_rear',direction:[-.4,-.6,-.2]});
}
