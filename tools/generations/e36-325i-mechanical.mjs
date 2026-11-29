import {Group, MeshStandardMaterial, Mesh} from 'three';
import {STLLoader} from 'three/addons/loaders/STLLoader.js';
import fs from 'node:fs/promises';
import {box,cylinder,ring,lathe,tube,visualMaterials} from '../geometry/525i-visual-details.mjs';
import {along,loft} from '../geometry/525i-fabrication.mjs';
import {patch,lerp} from '../geometry/vehicle-surfaces.mjs';
import {E36,bodyMaterials} from './e36-325i-body.mjs';
import {buildE36ManualGearbox} from './e36-manual-gearbox.mjs';

const M={...visualMaterials,
  iron:new MeshStandardMaterial({name:'E36_Cast_Iron',color:0x4d5356,roughness:.58,metalness:.62}),
  alloy:new MeshStandardMaterial({name:'E36_Cast_Alloy',color:0x939ca1,roughness:.46,metalness:.70}),
  machined:new MeshStandardMaterial({name:'E36_Machined_Metal',color:0xc1c9cb,roughness:.28,metalness:.85}),
  rubber:bodyMaterials.rubber,plastic:bodyMaterials.rubber,paint:bodyMaterials.paint,
};
function link(g,a,b,r,mat=M.iron){tube(g,[a,b],r,mat);}
function ball(g,p,r=.025){cylinder(g,r,r*1.4,p,M.iron,'y',28);cylinder(g,r*.44,r*1.9,p,M.machined,'y',18);}
function hardware(g,p,axis='y',r=.008){cylinder(g,r,.012,p,M.machined,axis,6);ring(g,r*1.35,r*.58,.002,p,M.machined,axis,24);}
function spring(g,a,b,r=.072,turns=7){const points=[];for(let i=0;i<=turns*30;i++){const t=i/(turns*30),angle=t*Math.PI*2*turns;points.push([lerp(a[0],b[0],t)+Math.cos(angle)*r,lerp(a[1],b[1],t),lerp(a[2],b[2],t)+Math.sin(angle)*r]);}tube(g,points,.0062,M.iron);}
function wheel(g,s){
  const tyre=new Group();lathe(tyre,[[.1905,-.089],[.206,-.101],[.278,-.1025],[.305,-.085],[.3135,-.066],[.3135,.066],[.305,.085],[.278,.1025],[.206,.101],[.1905,.089]],M.rubber,'z',80);g.add(tyre);
  ring(g,.194,.178,.1778,[0,0,0],M.alloy,'z',64);
  for(let i=0;i<16;i++){
    const a=i*Math.PI*2/16;
    for(const offset of [-.16,.16])link(g,[Math.cos(a)*.075,Math.sin(a)*.075,s*.065],[Math.cos(a+offset)*.176,Math.sin(a+offset)*.176,s*.076],.006,M.alloy);
  }
  cylinder(g,.073,.038,[0,0,s*.068],M.alloy,'z',48);
  for(let i=0;i<5;i++){const a=i*Math.PI*2/5;hardware(g,[Math.cos(a)*.06,Math.sin(a)*.06,s*.095],'z',.0085);}
  cylinder(g,.028,.004,[0,0,s*.090],M.plastic,'z',40);
  for(const side of [-1,1])for(let i=0;i<88;i++){
    const a=i*Math.PI*2/88,r=.3125;const tread=box(g,[.012,.0025,.028],[Math.cos(a)*r,Math.sin(a)*r,side*.051],M.iron,.0005);tread.rotation.z=a-Math.PI/2;tread.material=M.rubber;
  }
}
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
    link(g,[1.4,.39,-.235],[.69,.69,-.40],.012,M.machined);
  },{page:'hydro_steering_box',direction:[.4,-.4,-.2]});
  add('e36axle:rear-subframe','Rear axle carrier and four mounting bushings',rear,['rear-suspension'],g=>{
    for(const x of [-1.13,-1.51]){link(g,[x,.255,-.46],[x,.255,.46],.034);for(const s of [-1,1]){cylinder(g,.047,.065,[x,.288,s*.46],M.iron,'y',32);cylinder(g,.032,.068,[x,.291,s*.46],M.rubber,'y',28);hardware(g,[x,.329,s*.46]);}}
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
    add('wheel:'+axle+'-'+side,axle+' '+side+' wheel · 7J×15 / 205/60 R15',parent,['suspension'],g=>{
      const f=new Group();f.position.set(x,E36.axleHeight,z);wheel(f,s);g.add(f);
    },{page:'light_alloy_rim_cross_spoke',direction:[axle==='front'?.30:-.30,0,s*1.15]});
    add(corner+':hub',axle+' '+side+' wheel hub and bearing',parent,['suspension'],g=>{
      cylinder(g,.041,.10,[x,E36.axleHeight,s*(track/2-.055)],M.iron,'z',40);cylinder(g,.071,.014,[x,E36.axleHeight,s*(track/2+.018)],M.machined,'z',48);
      for(let i=0;i<5;i++){const a=i*Math.PI*2/5;hardware(g,[x+.06*Math.cos(a),E36.axleHeight+.06*Math.sin(a),s*(track/2+.03)],'z',.008);}
    },{page:axle==='front'?'front_spring_strut_wheel_carrier':'drive_flange_suspension_gasket',direction:[0,0,s*.65]});
    add(corner+':disc',axle+' '+side+' brake disc',parent,['braking'],g=>{
      if(axle==='front'){
        const mesh=new Mesh(discShape,M.machined);mesh.position.set(x,E36.axleHeight,s*(track/2-.018));mesh.rotation.y=s<0?Math.PI:0;g.add(mesh);
      }else{
        ring(g,.140,.083,.010,[x,E36.axleHeight,s*(track/2+.025)],M.machined,'z',64);
        ring(g,.083,.037,.052,[x,E36.axleHeight,s*(track/2)],M.iron,'z',48);
      }
    },{page:axle==='front'?'front_brake_brake_disc':'rear_wheel_brake_brake_pad_sensor',number:axle==='front'?'34116864060':undefined,direction:[0,0,s*.85]});
    add(corner+':caliper',axle+' '+side+' brake caliper and carrier',parent,['braking'],g=>{
      const c=[x-.108,E36.axleHeight+.045,s*(track/2+.02)];
      box(g,[.072,.135,.091],c,M.iron,.018);cylinder(g,.034,.068,[c[0]-.007,c[1],c[2]],M.iron,'z',32);
      for(const y of [-.055,.055]){box(g,[.078,.023,.11],[c[0]+.022,c[1]+y,c[2]],M.alloy,.006);hardware(g,[c[0]-.022,c[1]+y,c[2]-s*.06],'z');}
      tube(g,[[c[0],c[1]+.065,c[2]],[x-.15,E36.axleHeight+.18,s*.60],[x-.10,.54,s*.57]],.004,M.rubber);
    },{page:axle==='front'?'front_wheel_brake_brake_pad_sensor':'rear_wheel_brake_brake_pad_sensor',direction:[-.15,.1,s*.70]});
    if(axle==='front'){
      const lower=[x,.30,s*.650],upper=[x-.10,.775,s*.568];
      add(corner+':strut',side+' front strut housing and insert',parent,['front-suspension'],g=>{
        along(g,lower,upper,(f,l)=>{cylinder(f,.026,l*.63,[0,l*.315,0],M.iron,'y',36);cylinder(f,.010,l*.56,[0,l*.70,0],M.machined,'y',28);});
        ring(g,.093,.026,.012,[x-.043,.535,s*.610],M.iron,'y',40);
      },{page:'front_spring_strut_wheel_carrier',direction:[.05,.4,s*.5]});
      add(corner+':spring',side+' front coil spring and seats',parent,['front-suspension'],g=>{
        spring(g,[x-.045,.550,s*.609],[x-.090,.724,s*.577]);
        ring(g,.088,.025,.012,[x-.09,.730,s*.577],M.iron,'y',40);cylinder(g,.069,.032,upper,M.rubber,'y',40);
        for(let i=0;i<3;i++){const a=i*Math.PI*2/3;hardware(g,[upper[0]+Math.cos(a)*.049,upper[1]+.020,upper[2]+Math.sin(a)*.049]);}
      },{page:'front_spring_strut_shock_absorber',direction:[.1,.65,s*.4]});
      add(corner+':control-arm',side+' front wishbone and ball joints',parent,['front-suspension'],g=>{
        const a=[1.27,.214,s*.25],b=[.91,.231,s*.42],c=[1.35,.248,s*.639];
        link(g,a,c,.023);link(g,b,c,.022);link(g,a,b,.021);for(const p of [a,b,c])ball(g,p);
        cylinder(g,.042,.067,b,M.rubber,'x',28);
      },{page:'front_axle_support_wishbone',direction:[.15,-.38,s*.5]});
      add(corner+':tie-rod',side+' steering tie rod and ball joint',parent,['steering'],g=>{
        link(g,[1.41,.258,s*.421],[1.35,.279,s*.642],.010,M.machined);ball(g,[1.35,.279,s*.642],.020);
      },{page:'steering_linkage_tie_rods',direction:[.35,-.25,s*.6]});
    }else{
      add(corner+':central-arm',side+' rear central trailing arm and pivot bushing',parent,['rear-suspension'],g=>{
        const a=[-.770,.195,s*.627],b=[-1.35,.291,s*.649];link(g,a,b,.034);cylinder(g,.030,.071,a,M.rubber,'z',32);ball(g,b,.034);
        link(g,[-1.20,.269,s*.62],[-1.44,.299,s*.638],.037);
      },{page:'rear_axle_support_wheel_suspension',direction:[-.3,-.32,s*.6]});
      for(const [arm,h]of [['upper',.315],['lower',.179]])add(corner+':'+arm+'-lateral-arm',side+' rear '+arm+' lateral control arm',parent,['rear-suspension'],g=>{
        link(g,[-1.35,h,s*.23],[-1.37,.27,s*.63],arm==='upper'?.019:.029);ball(g,[-1.35,h,s*.23],.020);
      },{page:'rear_axle_support_wheel_suspension',direction:[-.1,-.35,s*.50]});
      add(corner+':spring',side+' rear coil spring and pads',parent,['rear-suspension'],g=>{
        spring(g,[-1.31,.178,s*.466],[-1.31,.360,s*.466],.065,6);
        for(const y of [.168,.371])ring(g,.076,.026,.010,[-1.31,y,s*.466],M.rubber,'y',36);
      },{page:'rear_spring_strut_mounting_parts',direction:[-.1,.4,s*.45]});
      add(corner+':shock',side+' rear shock absorber and upper mount',parent,['rear-suspension'],g=>{
        along(g,[-1.39,.289,s*.649],[-1.50,.799,s*.588],(f,l)=>{cylinder(f,.023,l*.65,[0,l*.325,0],M.iron,'y',32);cylinder(f,.008,l*.55,[0,l*.72,0],M.machined,'y',24);});
        cylinder(g,.045,.035,[-1.50,.799,s*.588],M.rubber,'y',32);
      },{page:'rear_spring_strut_mounting_parts',direction:[-.2,.48,s*.65]});
      add(corner+':halfshaft',side+' rear driveshaft and CV joints',parent,['differential'],g=>{
        tube(g,[[-1.33,.286,s*.20],[E36.rearAxle,E36.axleHeight,s*.62]],.014,M.machined);
        for(const [x,y,z]of [[-1.33,.286,.20],[E36.rearAxle,E36.axleHeight,.62]]){
          cylinder(g,.048,.062,[x,y,s*z],M.iron,'z',32);cylinder(g,.033,.084,[x,y,s*(z+(z<.4?.025:-.025))],M.rubber,'z',32);
        }
      },{page:'output_shaft',direction:[-.1,-.28,s*.70]});
    }
  }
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
  for(let i=0;i<4;i++)add('e36bay:pump-pulley-bolt-'+(i+1),'Water-pump pulley bolt '+(i+1),cooling,['engine','cooling','engine-bay'],g=>{
    const a=i*Math.PI/2;hardware(g,[1.532,.464966+Math.sin(a)*.030,.0785+Math.cos(a)*.030],'x',.0055);
  },{page:'belt_drive_water_pump_alternator',direction:[.45,.08,.10]});
  add('e36bay:pump-seal','Water-pump O-ring',cooling,['engine','cooling','engine-bay'],g=>ring(g,.047,.043,.004,[1.413,.464966,.0785],M.rubber,'x',48),{page:'water_pump_thermostat',number:'11511711484',internal:true,direction:[.48,.08,-.12]});
  add('e36bay:radiator','Radiator core and side tanks',cooling,['cooling'],g=>{
    box(g,[.044,.414,.600],[1.810,.537,0],M.iron,.008);
    for(const s of [-1,1])box(g,[.065,.436,.054],[1.810,.537,s*.320],M.plastic,.012);
    for(let i=0;i<45;i++)box(g,[.003,.002,.573],[1.836,.340+i*.009,0],M.machined,.0004);
  },{page:'radiator_expansion_tank_frame',direction:[.85,.4,0]});
  add('e36bay:fan-shroud','Radiator fan shroud',cooling,['cooling'],g=>{
    ring(g,.213,.202,.055,[1.643,.464966,.0785],M.plastic,'x',64);
    for(const s of [-1,1]){box(g,[.028,.035,.034],[1.765,.744,s*.290],M.plastic,.005);tube(g,[[1.765,.744,s*.290],[1.68,.687,s*.19],[1.643,.663,.0785+s*.070]],.012,M.plastic);}
  },{page:'radiator_expansion_tank_frame',direction:[.45,.50,0]});
  add('e36bay:cooling-fan','Eleven-blade mechanical cooling fan',cooling,['cooling'],g=>{
    ring(g,.075,.035,.025,[1.643,.464966,.0785],M.plastic,'x',48);
    for(let i=0;i<11;i++){const a=i*Math.PI*2/11;const f=new Group();f.position.set(1.640,.464966,.0785);f.rotation.x=a;box(f,[.018,.106,.050],[0,.140,0],M.plastic,.012);g.add(f);}
  },{page:'cooling_system_fan_fan_coupling',direction:[.65,.2,0]});
  add('e36bay:fan-clutch','Viscous fan coupling and left-thread nut',cooling,['cooling'],g=>{
    cylinder(g,.010,.034,[1.541,.464966,.0785],M.machined,'x',24);
    cylinder(g,.069,.040,[1.609,.464966,.0785],M.alloy,'x',48);
    for(let i=0;i<36;i++){const a=i*Math.PI*2/36;box(g,[.008,.024,.003],[1.588,.464966+Math.cos(a)*.048,.0785+Math.sin(a)*.048],M.alloy,.0005).rotation.x=a;}
    cylinder(g,.0185,.018,[1.558,.464966,.0785],M.machined,'x',6);
  },{page:'cooling_system_fan_fan_coupling',direction:[.65,.12,0]});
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
  for(const [side,s]of [['left',-1],['right',1]])add('e36bay:strut-tower-'+side,side+' inner wheel housing and strut tower',cooling,['body','front-suspension','engine-bay'],g=>{
    cylinder(g,.118,.174,[1.25,.680,s*.568],M.paint,'y',48);ring(g,.126,.067,.018,[1.25,.775,s*.568],M.paint,'y',48);
    box(g,[.79,.204,.025],[1.30,.637,s*.703],M.paint,.015);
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
    for(const z of [-.62,-.53]){tube(g,[[-1.29,.177,-.39],[-1.62,.225,z],[-2.17,.290,z],[-2.37,.271,z]],.024,M.iron);ring(g,.025,.021,.14,[-2.30,.278,z],M.machined,'x',32);}
  },{page:'exhaust_system_rear',direction:[-.4,-.6,-.2]});
}
