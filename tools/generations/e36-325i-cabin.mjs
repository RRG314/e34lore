import {Group, MeshStandardMaterial, MeshPhysicalMaterial,DoubleSide} from 'three';
import {patch, between, bead, mix, lerp, smooth} from '../geometry/vehicle-surfaces.mjs';
import {box,cylinder,ring,lathe,tube} from '../geometry/525i-visual-details.mjs';
import {comfortCushion,comfortBackrest,headrestShell} from './e30-cabin-surfaces.mjs';
import {bodyMaterials as B,sideWidth,roofPoint} from './e36-325i-body.mjs';

const M={
  plastic:new MeshStandardMaterial({name:'E36_Cabin_Plastic',color:0x23272a,roughness:.67}),
  edge:new MeshStandardMaterial({name:'E36_Cabin_Edge',color:0x111415,roughness:.78}),
  leather:new MeshPhysicalMaterial({name:'E36_Cabin_Leather',color:0x25292b,roughness:.48,clearcoat:.18,clearcoatRoughness:.5}),
  insert:new MeshStandardMaterial({name:'E36_Leather_Insert',color:0x292c2d,roughness:.64}),
  carpet:new MeshStandardMaterial({name:'E36_Carpet',color:0x303435,roughness:1}),
  headliner:new MeshStandardMaterial({name:'E36_Headliner',color:0x7c7f7c,roughness:1}),
  metal:new MeshStandardMaterial({name:'E36_Fastener_Steel',color:0x8a9195,metalness:.84,roughness:.36}),
  white:new MeshStandardMaterial({name:'E36_Instrument_White',color:0xd8dcda,roughness:.7}),
  red:new MeshStandardMaterial({name:'E36_Release_Button',color:0x9d1e17,roughness:.6}),
};
for(const material of Object.values(M))material.side=DoubleSide;
function loft(g,material,xs,profile){return patch(g,material,(u,v)=>{const x=lerp(xs[0],xs[1],u);return profile(x,v);},46,24);}
function fastener(g,at,axis='y'){cylinder(g,.006,.007,at,M.metal,axis,6);}
function vent(g,at,width,height){box(g,[.035,height,width],at,M.edge,.006);for(let i=0;i<8;i++)box(g,[.039,height-.009,.002],[at[0]+.003,at[1],at[2]-width*.45+i*width*.9/7],M.plastic,.0005);}
function local(g,position,scale,draw){const f=new Group();f.position.set(...position);f.scale.set(...scale);draw(f);g.add(f);return f;}

export function buildE36Cabin(add,scope,{headliner=true,pillarTrim=true}={}){
  const cabin=scope('cabin','Cabin and interior trim',['interior']);
  add('e36cabin:floor','Floor pan, transmission tunnel and footwells',cabin,['body'],g=>{
    patch(g,B.paint,(u,v)=>{const x=lerp(-1.525,.725,u),z=lerp(-.710,.710,v);return[x,(x<-1.06?.390:.207)+Math.max(0,(Math.abs(z)-.50)/.21)*.105,z];},72,36);
    box(g,[.018,.183,1.40],[-1.06,.300,0],B.paint,.004);
    loft(g,B.paint,[-1.53,.72],(x,v)=>{const a=v*Math.PI;return[x,.222+.147*Math.sin(a),.172*Math.cos(a)];});
    box(g,[.042,.53,1.36],[.677,.48,0],B.paint,.024);
  },{page:'floor_panel',behindTrim:true,direction:[0,-.75,0]});
  add('e36cabin:carpet','Moulded carpet and transmission tunnel',cabin,['interior'],g=>{
    for(const s of [-1,1])patch(g,M.carpet,(u,v)=>{const x=lerp(-1.50,.665,u),z=s*lerp(.179,.705,v);return[x,(x<-1.06?.416:.239)+Math.max(0,(Math.abs(z)-.50)/.205)*.100,z];},68,26);
    loft(g,M.carpet,[-1.45,.665],(x,v)=>{const a=v*Math.PI;return[x,.245+.146*Math.sin(a),.180*Math.cos(a)];});
    for(const s of [-1,1])box(g,[.38,.019,.40],[.33,.265,s*.440],M.carpet,.035);
    for(const s of [-1,1]){
      patch(g,M.carpet,(u,v)=>[lerp(.41,.635,u),.252+u*.205,s*lerp(.185,.704,v)],24,20);
      patch(g,M.carpet,(u,v)=>{const x=lerp(-.65,.635,u),y=lerp(.25,.535,v);return[x,y,s*(sideWidth(x,y)-.065)];},40,20);
    }
    patch(g,M.carpet,(u,v)=>[.635,lerp(.239,.670,u),lerp(-.704,.704,v)],22,36);
  },{page:'floor_trim',cabin:true,direction:[0,.45,0]});
  add('e36cabin:dashboard','Driver-oriented dashboard shell',cabin,['interior'],g=>{
    loft(g,M.plastic,[.30,.865],(x,v)=>{const a=(x-.30)/.565,w=lerp(.759,.704,a),z=lerp(-w,w,v);return[x,.785+.115*smooth(a)-.012*(z/.76)**2,z];});
    loft(g,M.plastic,[.30,.53],(x,v)=>{const z=lerp(-.714,.714,v);return[x,.646+.151*(x-.30)/.23+.010*Math.cos(v*Math.PI*2),z];});
    box(g,[.17,.123,.403],[.325,.736,-.386],M.edge,.055);
    box(g,[.10,.089,.269],[.270,.703,.062],M.plastic,.019);
    for(const z of [-.635,.612])vent(g,[.293,.756,z],.132,.091);
    vent(g,[.264,.754,.035],.230,.075);
    // The lower fascia closes against the console and carpeted toe boards.
    for(const s of [-1,1])patch(g,M.plastic,(u,v)=>{
      const x=lerp(.302,.635,u),z=s*lerp(.152,.699,v);
      return[x,.568+.067*u+.014*Math.cos(v*Math.PI),z];
    },32,22);
    for(const [left,right,lower]of [[-.759,.202,null],[.202,.655,.728],[.655,.759,.550]]){
      patch(g,M.plastic,(u,v)=>{const z=lerp(left,right,u),bottom=lower??(z<-.16?.512:.488);return[.303+.018*Math.sin((z+.759)/1.518*Math.PI),lerp(bottom,.785,v),z];},32,20);
    }
    for(const s of [-1,1])for(let i=0;i<21;i++)box(g,[.040,.002,.002],[.805,.895,s*(.18+i*.020)],M.edge,.001);
  },{page:'instrument_panel',cabin:true,direction:[.05,.65,0]});
  add('e36cabin:instruments','Instrument cluster, gauges and warning strip',cabin,['interior'],g=>{
    box(g,[.011,.111,.347],[.231,.753,-.380],M.edge,.030);
    for(const [z,r]of [[-.471,.043],[-.330,.043],[-.554,.024],[-.255,.024]]){
      cylinder(g,r,.005,[.222,.758,z],M.edge,'x',40);ring(g,r,r-.0014,.005,[.217,.758,z],M.white,'x',40);
      for(let i=0;i<19;i++){const a=-.45+i*Math.PI*1.46/18;tube(g,[[.214,.758+Math.sin(a)*r*.82,z+Math.cos(a)*r*.82],[.214,.758+Math.sin(a)*r*.96,z+Math.cos(a)*r*.96]],.00065,M.white);}
      tube(g,[[.211,.758,z],[.211,.758+r*.62,z-r*.13]],.0012,M.red);
    }
    box(g,[.004,.012,.047],[.213,.720,-.395],M.white,.002);
  },{page:'instrument_cluster',cabin:true,direction:[-.2,.15,-.2]});
  add('e36cabin:steering-wheel','Four-spoke steering wheel and airbag',cabin,['interior','steering'],g=>{
    const w=new Group();w.position.set(.097,.726,-.388);w.rotation.z=-.31;
    ring(w,.186,.163,.028,[0,0,0],M.leather,'x',64);
    box(w,[.053,.120,.172],[0,-.003,0],M.plastic,.033);
    for(const s of [-1,1]){tube(w,[[0,.025,s*.060],[0,.061,s*.145]],.023,M.plastic);tube(w,[[0,-.039,s*.055],[0,-.132,s*.095]],.020,M.plastic);}
    g.add(w);tube(g,[[.12,.718,-.388],[.29,.650,-.388],[.52,.466,-.388]],.040,M.plastic);
    tube(g,[[.164,.680,-.443],[.170,.691,-.572]],.008,M.edge);tube(g,[[.176,.676,-.332],[.164,.680,-.250]],.008,M.edge);
  },{page:'steering_wheel_airbag',cabin:true,direction:[-.30,.12,-.1]});
  const console=scope('console','Centre console and gearshift',['interior']);
  add('e36cabin:center-stack','Radio, climate controls and on-board computer',console,['interior'],g=>{
    const frame=local(g,[.234,.602,.048],[1,1,1],()=>{});frame.rotation.z=-.19;frame.rotation.y=.10;
    box(frame,[.075,.234,.235],[0,0,0],M.plastic,.019);
    for(const [y,h]of [[.072,.041],[.006,.057],[-.080,.045]])box(frame,[.009,h,.195],[-.041,y,0],M.edge,.004);
    for(const z of [-.067,0,.067]){cylinder(frame,.016,.009,[-.048,.006,z],M.plastic,'x',24);fastener(frame,[-.054,.006,z],'x');}
    for(let i=0;i<6;i++)box(frame,[.004,.008,.022],[-.048,-.088,-.073+i*.029],M.plastic,.002);
    box(frame,[.004,.013,.070],[-.048,-.070,.044],M.edge,.001);
  },{page:'radio_stereo_cassette',cabin:true,direction:[-.25,.3,0]});
  add('e36cabin:console','Centre console, ashtray and handbrake surround',console,['interior'],g=>{
    loft(g,M.plastic,[-.68,.25],(x,v)=>{const t=(x+.68)/.93,w=.105+.040*t,a=v*Math.PI;return[x,.354+.072*Math.sin(a)+.036*t,w*Math.cos(a)];});
    box(g,[.167,.007,.204],[.114,.430,0],M.edge,.018);
    box(g,[.105,.010,.157],[-.126,.423,0],M.plastic,.012);
    box(g,[.070,.003,.139],[-.132,.430,0],M.edge,.005);
    for(const z of [-.050,.050])ring(g,.036,.030,.017,[-.418,.421,z],M.edge,'y',32);
    box(g,[.20,.045,.115],[-.560,.435,0],M.leather,.025);
    tube(g,[[-.265,.411,-.038],[-.330,.483,-.038],[-.439,.505,-.038]],.016,M.leather);
    for(const s of [-1,1])patch(g,M.plastic,(u,v)=>{
      const x=lerp(.205,.410,u),lower=.390+.020*u,upper=.497+.124*u;
      return[x,lerp(lower,upper,v),s*(.140-.014*u)];
    },22,18);
    box(g,[.170,.012,.236],[.333,.484,0],M.edge,.012);
  },{page:'center_console',cabin:true,direction:[0,.45,.1]});
  add('e36cabin:shifter-boot','Leather shift boot and rectangular retaining frame',console,['interior'],g=>{
    patch(g,M.leather,(u,v)=>{const a=u*Math.PI*2,h=v*.098,r=.058*(1-v)+.016*v;return[.114+r*Math.cos(a)*(1+.05*Math.sin(v*14+u*22)),.434+h,r*Math.sin(a)*.78];},44,20);
    box(g,[.157,.005,.146],[.114,.434,0],M.edge,.016);
  },{page:'gearshift_knobs_coverings_plaques',cabin:true,direction:[0,.24,0]});
  add('e36cabin:shift-knob','Five-speed gearshift knob',console,['interior','transmission'],g=>{
    cylinder(g,.009,.035,[.114,.536,0],M.metal,'y',16);
    local(g,[.114,.575,0],[1,1,1],f=>lathe(f,[[0,-.029],[.017,-.025],[.025,-.009],[.026,.009],[.022,.025],[0,.028]],M.leather,'y',48));
    for(const z of [-.010,0,.010])tube(g,[[.105,.603,z],[.121,.603,z]],.0007,M.white);
    tube(g,[[.113,.603,-.010],[.113,.603,.010]],.0007,M.white);
  },{page:'gearshift_knobs_coverings_plaques',cabin:true,direction:[0,.38,0]});
  add('e36cabin:glovebox','Glove box lid and pull',cabin,['interior'],g=>{
    box(g,[.070,.161,.449],[.311,.641,.428],M.plastic,.023);
    box(g,[.012,.027,.094],[.270,.699,.428],M.edge,.007);
  },{page:'glove_box',cabin:true,direction:[-.28,-.15,.25]});
  add('e36cabin:glovebox-liner','Glove box storage liner',cabin,['interior'],g=>{
    box(g,[.203,.012,.408],[.434,.570,.428],M.edge,.006);
    for(const z of [.226,.630])box(g,[.203,.132,.012],[.434,.632,z],M.edge,.006);
    box(g,[.012,.132,.408],[.530,.632,.428],M.edge,.006);
  },{page:'glove_box',cabin:true,direction:[.05,.1,.40]});
  for(const [side,s]of [['left',-1],['right',1]]){
    const seat=scope('front-seat-'+side,side+' front seat',['interior']);
    const z=s*.375;
    add('e36cabin:seat-'+side+':rails',side+' seat rails and adjuster',seat,['interior'],g=>{
      for(const dz of [-.165,.165]){box(g,[.53,.021,.031],[-.269,.278,z+dz],M.metal,.004);box(g,[.40,.022,.028],[-.281,.300,z+dz],M.edge,.003);}
      for(const x of [-.49,-.049])for(const dz of [-.165,.165])fastener(g,[x,.290,z+dz]);
    },{page:'front_seat_rail',direction:[0,-.12,s*.15],behindTrim:true});
    add('e36cabin:seat-'+side+':cushion',side+' front seat cushion and side bolsters',seat,['interior'],g=>{
      local(g,[-.247,.356,z],[.99,.80,.99],f=>comfortCushion(f,M.leather,M.insert,M.edge));
      box(g,[.49,.082,.47],[-.265,.335,z],M.plastic,.022);
      for(const x of [-.33,-.21])box(g,[.065,.025,.018],[x,.352,z+s*.246],M.edge,.005);
    },{page:'front_seat_seat_cushion',cabin:true,direction:[.10,.38,s*.2]});
    add('e36cabin:seat-'+side+':backrest',side+' front seat backrest',seat,['interior'],g=>{
      const back=local(g,[-.491,.642,z],[.96,.92,.98],f=>comfortBackrest(f,M.leather,M.insert,M.edge));back.rotation.z=.13;
      box(g,[.027,.28,.312],[-.583,.661,z],M.plastic,.016);
    },{page:'front_seat_backrest',cabin:true,direction:[-.3,.5,s*.2]});
    add('e36cabin:seat-'+side+':headrest',side+' front head restraint',seat,['interior'],g=>{
      local(g,[-.544,1.050,z],[.87,.85,1],f=>headrestShell(f,M.leather,M.edge));
      for(const dz of [-.074,.074])cylinder(g,.005,.125,[-.535,.961,z+dz],M.metal,'y',16);
    },{page:'front_seat_headrest',cabin:true,direction:[0,.75,s*.2]});
    const door='e36body:door-'+side;
    add(door+':inner-shell',side+' door inner panel and vapor barrier',door,['body'],g=>{
      patch(g,B.paint,(u,v)=>{const x=lerp(-.644,.741,u),y=lerp(.251,.908,v);return[x,y,s*(sideWidth(x,y)-.010)];},50,20);
      patch(g,M.edge,(u,v)=>[lerp(-.590,.668,u),lerp(.285,.831,v),s*.767],30,14);
    },{page:'front_door_hinge_door_brake',behindTrim:true,direction:[0,0,-s*.23]});
    add(door+':door-card',side+' moulded door trim, pull and storage pocket',door,['interior'],g=>{
      patch(g,M.plastic,(u,v)=>{const x=lerp(-.632,.726,u),y=lerp(.264,.906,v);return[x,y,s*(sideWidth(x,y)-.031)];},48,24);
      const points=[[-.50,.764,s*.764],[.54,.764,s*.755],[.50,.600,s*.766],[-.38,.562,s*.777]];
      patch(g,M.leather,(u,v)=>mix(mix(points[0],points[1],u),mix(points[3],points[2],u),v),32,12);
      tube(g,[[.44,.646,.020],[.30,.588,.055],[-.08,.600,.055],[-.23,.664,.020]].map(([x,y,inset])=>[x,y,s*(sideWidth(x,y)-.031-inset)]),.027,M.leather);
      box(g,[.66,.088,.075],[.02,.374,s*.769],M.plastic,.022);
      box(g,[.091,.047,.009],[.38,.720,s*(sideWidth(.38,.720)-.034)],M.edge,.008);
      for(const [x,y,r]of [[.59,.773,.028],[.56,.687,.048]])cylinder(g,r,.009,[x,y,s*(sideWidth(x,y)-.035)],M.edge,'z',40);
      for(const x of [-.55,.65])for(const y of [.31,.84])fastener(g,[x,y,s*(sideWidth(x,y)-.029)],'z');
    },{page:'door_trim_panels_lateral_trim_panels',cabin:true,direction:[0,.03,-s*.55]});
    for(let i=0;i<8;i++){
      const x=lerp(-.57,.65,i/7),y=i%2?.310:.849;
      add(door+':trim-clip-'+(i+1),side+' door trim clip '+(i+1),door+':door-card',['interior'],g=>{
        cylinder(g,.004,.014,[x,y,s*(sideWidth(x,y)-.018)],M.white,'z',16);cylinder(g,.007,.003,[x,y,s*(sideWidth(x,y)-.024)],M.white,'z',16);
      },{page:'door_trim_panels_lateral_trim_panels',behindTrim:true,direction:[0,.04,-s*.75]});
    }
    add('e36cabin:rear-side-trim-'+side,side+' rear quarter interior trim',cabin,['interior'],g=>box(g,[.80,.49,.032],[-1.067,.586,s*.741],M.plastic,.040),{page:'door_trim_panels_lateral_trim_panels',cabin:true,direction:[-.1,.15,-s*.45]});
    if(pillarTrim)add('e36cabin:pillar-trim-'+side,side+' interior A and C pillar trim',cabin,['interior'],g=>{
      tube(g,[[.609,.948,s*.714],[-.115,1.272,s*.596]],.018,M.headliner);
      tube(g,[[-1.133,1.275,s*.603],[-1.654,.905,s*.703]],.032,M.headliner);
      tube(g,[[-.669,.92,s*.726],[-.669,1.278,s*.608]],.013,M.plastic);
    },{page:'covering_column_center',cabin:true,direction:[0,.25,-s*.28]});
    add('e36cabin:grab-handle-'+side,side+' roof grab handle',cabin,['interior'],g=>{
      tube(g,[-.765,-.784,-.916,-.934].map((x,i)=>{const z=(i===0||i===3)?.49:.475;return[x,roofPoint(x,s*z)[1]-(i===0||i===3?.045:.065),s*z];}),.009,M.headliner);
      for(const x of [-.765,-.934])box(g,[.029,.012,.020],[x,roofPoint(x,s*.49)[1]-.041,s*.49],M.headliner,.005);
    },{page:'roof_trim_panel',cabin:true,direction:[0,-.18,-s*.2]});
    add('e36cabin:visor-'+side,side+' sun visor and mounts',cabin,['interior'],g=>{
      const y=roofPoint(.01,s*.367)[1];box(g,[.139,.020,.318],[.01,y-.060,s*.367],M.headliner,.015);
      tube(g,[[.01,y-.037,s*.505],[.01,y-.030,s*.485],[.01,y-.051,s*.440]],.004,M.metal);
    },{page:'sun_visors',cabin:true,direction:[.05,-.20,-s*.05]});
    add('e36cabin:front-belt-'+side,side+' front seat belt, reel and latch',cabin,['interior'],g=>{
      box(g,[.042,.076,.060],[-.696,.310,s*.690],M.edge,.008);
      tube(g,[[-.691,.315,s*.686],[-.687,1.105,s*.650],[-.383,.434,s*.146]],.013,M.edge);
      box(g,[.031,.065,.026],[-.380,.409,s*.134],M.edge,.008);box(g,[.030,.012,.026],[-.38,.446,s*.134],M.red,.003);
    },{page:'front_safety_belt_mounting_parts',cabin:true,direction:[-.1,.05,-s*.36]});
  }
  add('e36cabin:rear-bench','Rear seat cushion',cabin,['interior'],g=>{
    box(g,[.466,.119,1.264],[-1.100,.442,0],M.leather,.052);
    for(const z of [-.365,.365]){box(g,[.380,.012,.387],[-1.080,.506,z],M.insert,.026);for(let i=0;i<5;i++)bead(g,M.edge,t=>[-1.246+t*.326,.515,z-.15+i*.075],.0008,18);}
  },{page:'rear_seat',cabin:true,direction:[0,.5,0]});
  add('e36cabin:rear-backrest','Rear seat backrest and head restraints',cabin,['interior'],g=>{
    const f=local(g,[-1.395,.732,0],[1,1,1],()=>{});f.rotation.z=.17;box(f,[.133,.420,1.23],[0,0,0],M.leather,.050);
    for(const z of [-.358,.358]){box(f,[.013,.334,.384],[.073,0,z],M.insert,.026);box(f,[.105,.135,.262],[.055,.270,z],M.leather,.045);}
  },{page:'rear_seat',cabin:true,direction:[-.35,.55,0]});
  add('e36cabin:parcel-shelf','Rear shelf, speaker grilles and centre brake light',cabin,['interior'],g=>{
    box(g,[.28,.021,1.28],[-1.560,.940,0],M.carpet,.013);
    for(const z of [-.446,.446]){box(g,[.154,.008,.191],[-1.570,.958,z],M.edge,.017);for(let i=0;i<15;i++)box(g,[.132,.001,.0016],[-1.570,.964,z-.080+i*.0114],M.plastic,0);}
    box(g,[.119,.047,.20],[-1.634,.966,0],M.edge,.014);
  },{page:'covering_rear',cabin:true,direction:[-.15,.40,0]});
  if(headliner)add('e36cabin:headliner','Headliner and sunroof aperture',cabin,['interior'],g=>{
    for(const [a,b,c,d]of [[.10,-.22,-.50,.50],[-.70,-1.17,-.50,.50],[-.22,-.70,-.50,-.385],[-.22,-.70,.385,.50]])patch(g,M.headliner,(u,v)=>{const p=roofPoint(lerp(a,b,u),lerp(c,d,v));return[p[0],p[1]-.060,p[2]];},28,15);
    for(const z of [-.385,.385])bead(g,M.plastic,t=>{const p=roofPoint(lerp(-.22,-.70,t),z);return[p[0],p[1]-.060,p[2]];},.006,35);
  },{page:'roof_trim_panel',cabin:true,direction:[0,.7,0]});
  if(headliner)add('e36body:sunroof:lining','Sliding roof interior lining','e36body:sunroof',['interior'],g=>patch(g,M.headliner,(u,v)=>{const p=roofPoint(lerp(-.225,-.695,u),lerp(-.378,.378,v));return[p[0],p[1]-.025,p[2]];},30,20),{page:'sliding_roof_mechanism',cabin:true,direction:[0,.55,0]});
  const luggage=scope('luggage','Trunk, spare wheel and trim',['interior','body']);
  add('e36luggage:well','Spare wheel well and trunk floor',luggage,['body'],g=>{
    ring(g,.355,.339,.262,[-1.93,.359,0],B.paint,'y',64);cylinder(g,.352,.012,[-1.93,.224,0],B.paint,'y',64);
    for(const s of [-1,1])box(g,[.84,.017,.30],[-1.88,.551,s*.501],M.carpet,.022);
    box(g,[.025,.26,1.29],[-2.245,.650,0],M.carpet,.015);box(g,[.036,.48,1.26],[-1.48,.703,0],M.carpet,.018);
    box(g,[.275,.018,1.26],[-1.597,.925,0],M.carpet,.012);
    for(const s of [-1,1])box(g,[.78,.29,.035],[-1.885,.659,s*.660],M.carpet,.024);
  },{page:'floor_panel',direction:[0,-.60,0]});
  add('e36luggage:spare-wheel','Spare wheel and retaining screw',luggage,['body'],g=>{
    ring(g,.3135,.1905,.205,[-1.93,.345,0],B.rubber,'y',64);ring(g,.1905,.042,.148,[-1.93,.345,0],M.metal,'y',64);
    cylinder(g,.018,.110,[-1.93,.431,0],M.edge,'y',20);
  },{page:'spare_wheel',direction:[-.20,.85,0]});
  add('e36luggage:floor-cover','Trunk carpet and spare-wheel floor cover',luggage,['interior'],g=>{
    box(g,[.752,.017,1.228],[-1.885,.578,0],M.carpet,.015);box(g,[.035,.005,.120],[-2.16,.589,0],M.edge,.006);
  },{page:'trunk_trim_panel',direction:[-.1,1,0]});
  add('e36luggage:battery','Trunk-mounted battery and hold-down',luggage,['electrical'],g=>{
    box(g,[.240,.188,.170],[-1.92,.651,.543],M.edge,.010);for(const x of [-2.00,-1.84])cylinder(g,.008,.016,[x,.755,.543],M.metal,'y',16);
    tube(g,[[-2,.75,.543],[-2.10,.73,.615],[-2.18,.66,.638]],.006,M.red);box(g,[.260,.013,.020],[-1.92,.757,.543],M.metal,.002);
  },{page:'battery',behindTrim:true,direction:[-.1,.45,.15]});
}
