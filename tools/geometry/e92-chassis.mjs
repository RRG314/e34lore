import {T,M,box,cylinder,ring,tube,lathe,pin,loft,hardware,spring} from './e92-build-common.mjs';
import {brakeCaliper,brakeShield} from './525i-visual-details.mjs';

export function e92Chassis({add,assembly}){
 const chassis=assembly('e92:chassis','E92 chassis and running gear','vehicle',['system:suspension']);
 const front=assembly('e92:front-axle','Double-pivot strut front axle',chassis,['system:suspension','system:front-suspension']);
 const rear=assembly('e92:rear-axle','Five-link independent rear axle',chassis,['system:suspension','system:rear-suspension']);
 const steering=assembly('e92:steering','Rack-and-pinion steering',front,['system:steering']);
 const base={sources:['bmw-e92-dimensions'],systems:['system:suspension']};
 for(const isFront of [true,false]){
  const a=isFront?front:rear,x=isFront?1.30:-1.38;
  add(a+':carrier',(isFront?'Front':'Rear')+' axle carrier and body mounts',g=>{
   for(const z of [-.36,.36])tube(g,[[x-.25,.28,z],[x-.23,.24,z],[x+.23,.24,z],[x+.25,.28,z]],.031,M.dark,30);
   for(const xx of [x-.21,x+.21]){loft(g,[[[xx,.25,-.37],.032,.025],[[xx,.22,0],.042,.028],[[xx,.25,.37],.032,.025]],M.dark,{sides:16});for(const z of [-.37,.37]){cylinder(g,.042,.045,[xx,.295,z],M.rubber,'y',28);hardware(g,[xx,.329,z],'y',.008,.065);}}
  },{...base,parent:a,systems:['system:suspension',isFront?'system:front-suspension':'system:rear-suspension'],shift:[0,-.7,0]});
 }
 add('e92:steering:rack','Steering rack housing, boots and hydraulic connections',g=>{
  pin(g,[1.48,.27,-.46],[1.48,.27,.46],.023,M.alloy,32);
  for(const s of [-1,1])for(let i=0;i<8;i++)ring(g,.027-i*.0006,.018,.009,[1.48,.27,s*(.39+i*.011)],M.rubber,'z',24);
  cylinder(g,.025,.090,[1.49,.32,-.26],M.alloy,'y',24);
  tube(g,[[1.48,.29,-.26],[1.48,.31,0],[1.48,.29,.30]],.0035,M.steel,24);
 },{parent:steering,systems:['system:steering'],sources:['bmw-e92-dimensions'],shift:[.4,-.4,0]});
 for(const s of [-1,1]){
  const side=s<0?'left':'right',fz=s*.750,rz=s*.7535;
  const f=assembly('e92:front-'+side,(s<0?'Left':'Right')+' front corner',front,['system:suspension','system:front-suspension']);
  const r=assembly('e92:rear-'+side,(s<0?'Left':'Right')+' rear corner',rear,['system:suspension','system:rear-suspension']);
  const suspension=(id,name,draw,parent,opts={})=>add(id,name,draw,{...base,parent,systems:['system:suspension',parent===f?'system:front-suspension':'system:rear-suspension'],...opts});
  const fknuckle=[1.38,.32,s*.665],rknuckle=[-1.38,.32,s*.665];
  for(const [i,from,to]of [[0,[1.20,.25,s*.33],[1.38,.24,s*.66]],[1,[1.68,.26,s*.34],[1.43,.24,s*.65]]]){
   const id=f+':arm-'+i;
   suspension(id,i?'Front tension strut':'Front lower wishbone',g=>{
    loft(g,[[from,.032,.018],[[from[0]*.5+to[0]*.5,from[1]-.01,(from[2]+to[2])*.5],.026,.017],[to,.027,.020]],M.alloy,{sides:20,roundness:.7});
    ring(g,i?.052:.032,i?.039:.022,.042,from,M.alloy,'y',32);cylinder(g,.024,.04,to,M.iron,'y',24);
   },f,{shift:[i?.25:-.25,-.25,s*.75]});
   suspension(id+':bush',i?'Tension-strut hydraulic bushing':'Wishbone inner bushing',g=>{ring(g,i?.039:.023,.009,.045,from,M.rubber,'y',28);hardware(g,from,'y',.008,.070);},f,{shift:[i?.3:-.3,-.5,s*.75]});
  }
  suspension(f+':knuckle','Front steering knuckle and strut clamp',g=>{
   cylinder(g,.055,.065,fknuckle,M.alloy,'z',32);loft(g,[[[1.38,.25,s*.65],.035,.025],[[1.38,.44,s*.64],.043,.024],[[1.38,.52,s*.62],.033,.022]],M.alloy,{sides:20});
   ring(g,.037,.026,.065,[1.38,.515,s*.62],M.alloy,'y',28);pin(g,[1.38,.30,s*.65],[1.49,.27,s*.66],.018,M.alloy,18);
  },f,{shift:[0,.1,s*.8]});
  suspension(f+':damper','Front strut housing and piston rod',g=>{pin(g,[1.38,.38,s*.64],[1.30,.73,s*.59],.026,M.dark,28);pin(g,[1.30,.70,s*.59],[1.29,.76,s*.59],.010,M.polished,20);ring(g,.074,.026,.006,[1.34,.58,s*.61],M.dark,'y',32);},f,{shift:[.15,.65,s*.7]});
  suspension(f+':spring','Front coil spring',g=>spring(g,[1.34,.59,s*.61],[1.30,.70,s*.59],.067,.006,6),f,{shift:[0,1.0,s*.65]});
  suspension(f+':top-mount','Front strut top mount, bearing and studs',g=>{ring(g,.077,.022,.030,[1.29,.745,s*.59],M.rubber,'y',32);ring(g,.079,.055,.009,[1.29,.768,s*.59],M.dark,'y',32);for(let i=0;i<3;i++){const a=i*Math.PI*2/3;hardware(g,[1.29+.063*Math.cos(a),.784,s*.59+.063*Math.sin(a)],'y',.005,.030);}},f,{shift:[0,1.30,s*.65]});
  add(f+':tie-rod','Inner and outer steering tie rod',g=>{pin(g,[1.48,.27,s*.47],[1.49,.27,s*.66],.009,M.steel,20);cylinder(g,.019,.025,[1.49,.27,s*.66],M.iron,'y',24);hardware(g,[1.49,.292,s*.66],'y',.006,.025);},{parent:steering,systems:['system:suspension','system:steering','system:front-suspension'],sources:['bmw-e92-dimensions'],shift:[.3,-.2,s*.9]});
  // The five independent links share the wheel-carrier and body attachment datums.
  const links=[
   [[-1.18,.26,s*.32],[-1.34,.23,s*.65],'Lower camber link'],
   [[-1.65,.27,s*.31],[-1.43,.25,s*.65],'Rear guide link'],
   [[-1.16,.49,s*.36],[-1.35,.48,s*.64],'Upper front link'],
   [[-1.58,.47,s*.36],[-1.44,.47,s*.64],'Upper rear link'],
   [[-1.64,.34,s*.36],[-1.46,.34,s*.65],'Toe-control link'],
  ];
  for(const [i,[from,to,name]]of links.entries()){
   suspension(r+':link-'+i,name,g=>{
    if(i===0)loft(g,[[from,.040,.022],[[-1.25,.23,s*.48],.075,.023],[to,.035,.022]],M.alloy,{sides:20,roundness:.45});
    else loft(g,[[from,.021,.014],[[(from[0]+to[0])/2,(from[1]+to[1])/2+.008,(from[2]+to[2])/2],.027,.014],[to,.022,.014]],M.alloy,{sides:16});
    for(const p of [from,to])ring(g,.027,.016,.030,p,M.alloy,'x',24);
   },r,{shift:[(i-2)*.18,-.1+i*.12,s*.8]});
   suspension(r+':link-'+i+':bushings',name+' bushings and through-bolts',g=>{for(const p of [from,to]){ring(g,.017,.007,.035,p,M.rubber,'x',24);hardware(g,p,'x',.007,.055);}},r,{shift:[(i-2)*.18,-.25+i*.12,s*1.05]});
  }
  suspension(r+':carrier','Rear wheel carrier and link mounting ears',g=>{ring(g,.062,.042,.080,rknuckle,M.alloy,'z',32);for(const [,to]of links)pin(g,rknuckle,to,.024,M.alloy,16);pin(g,rknuckle,[-1.36,.43,s*.64],.025,M.alloy,18);},r,{shift:[0,.1,s*.85]});
  suspension(r+':spring','Rear separate coil spring and rubber pads',g=>{spring(g,[-1.25,.26,s*.49],[-1.25,.61,s*.49],.066,.0065,7);for(const y of [.26,.61])ring(g,.073,.040,.013,[-1.25,y,s*.49],M.rubber,'y',32);},r,{shift:[0,.85,s*.6]});
  suspension(r+':damper','Rear shock absorber, boot and top mount',g=>{pin(g,[-1.40,.28,s*.64],[-1.41,.66,s*.65],.023,M.dark,24);pin(g,[-1.41,.60,s*.65],[-1.42,.87,s*.66],.009,M.polished,18);for(let i=0;i<10;i++)ring(g,.025,.016,.009,[-1.415,.65+i*.011,s*.655],M.rubber,'y',20);ring(g,.045,.011,.035,[-1.42,.87,s*.66],M.rubber,'y',24);},r,{shift:[-.2,1,s*.8]});
  for(const [isFront,parent,x,z]of [[true,f,1.38,fz],[false,r,-1.38,rz]]){
   const brake=assembly('e92:brake:'+(isFront?'front-':'rear-')+side,(isFront?'Front':'Rear')+' brake and hub · '+side,parent,['system:brakes','system:suspension']);
   const b={parent:brake,systems:['system:brakes','system:suspension'],sources:['brembo-e92'],shift:[0,0,s*.7]};
   const radius=isFront?.174:.168,thickness=isFront?.030:.022,discZ=z-s*.045;
   add(brake+':disc',(isFront?'348 × 30':'336 × 22')+' mm ventilated brake disc',g=>{
    for(const dz of [-1,1])ring(g,radius,.085,.006,[x,.323,discZ+dz*(thickness/2-.003)],M.rotor,'z',56);
    for(let i=0;i<40;i++){const a=i*Math.PI/20;pin(g,[x+.092*Math.cos(a),.323+.092*Math.sin(a),discZ],[x+(radius-.008)*Math.cos(a+.04),.323+(radius-.008)*Math.sin(a+.04),discZ],.003,M.iron,5);}
    ring(g,.091,.036,.045,[x,.323,discZ+s*.016],M.iron,'z',40);
   },{...b,basis:'published-dimensions',description:'Factory application size from Brembo’s catalog. The customer’s actual brake specification has not been established.'});
   add(brake+':hub','Five-bolt wheel hub and bearing',g=>{ring(g,.067,.026,.044,[x,.323,z-s*.01],M.steel,'z',32);ring(g,.048,.025,.035,[x,.323,z-s*.073],M.machined,'z',32);for(let i=0;i<5;i++){const a=i*Math.PI*2/5;hardware(g,[x+.060*Math.cos(a),.323+.060*Math.sin(a),z+s*.01],'z',.008,.045);}}, {...b,internal:true,shift:[0,.2,s*.95]});
   add(brake+':shield','Brake splash shield',g=>{const local=new T.Group();brakeShield(local,false,s);local.scale.setScalar(isFront?1.07:1.04);local.position.set(x,.323,discZ-s*.025);g.add(local);},{...b,shift:[0,.1,s*.4]});
   add(brake+':caliper','Representative floating caliper and sliding pins',g=>{const local=new T.Group();brakeCaliper(local,!isFront,s);local.position.set(x+(isFront?-.13:.13),.333,discZ);g.add(local);},{...b,shift:[isFront?-.25:.25,0,s*.85]});
   for(const dz of [-1,1])add(brake+':pad-'+dz,(dz<0?'Inner':'Outer')+' brake pad and backing plate',g=>{box(g,[.040,.095,.006],[x+(isFront?-.13:.13),.333,discZ+dz*(thickness/2+.006)],M.iron,.010);},{...b,internal:true,shift:[isFront?-.3:.3,.2,s*(.9+dz*.1)]});
   add(brake+':hose','Flexible brake hose and retaining bracket',g=>tube(g,[[x-.12,.37,discZ-s*.04],[x-.16,.47,z-s*.12],[x-.11,.61,z-s*.19]],.004,M.rubber,25),{...b,shift:[0,.35,s*.55]});
   if(!isFront){
    for(const k of [-1,1])add(brake+':parking-shoe-'+k,'Parking-brake shoe '+(k<0?'front':'rear'),g=>{const p=lathe(g,[[.078,-.009],[.083,-.009],[.083,.009],[.078,.009]],M.iron,'z',32,k<0?Math.PI*.55:-Math.PI*.45,Math.PI*.88);p.position.set(x,.323,discZ+s*.015);},{...b,internal:true,shift:[k*.18,-.1,s*.8]});
    add(brake+':parking-hardware','Parking-brake return springs, adjuster and shoe pins',g=>{for(const yy of [-.05,.05])spring(g,[x-.05,.323+yy,discZ],[x+.05,.323+yy,discZ],.004,.0013,10);pin(g,[x-.026,.255,discZ],[x+.026,.255,discZ],.006,M.steel,16);for(const xx of [-.066,.066])hardware(g,[x+xx,.323,discZ],'z',.004,.022);},{...b,internal:true,shift:[0,-.3,s*.85]});
   }
  }
 }
 for(const [isFront,x,y]of [[true,1.23,.29],[false,-1.48,.31]])add('e92:antiroll:'+(isFront?'front':'rear'),(isFront?'Front':'Rear')+' anti-roll bar, bushes and end links',g=>{
  tube(g,[[x+.13,y+.18,-.61],[x+.13,y,-.56],[x,y,-.4],[x,y,.4],[x+.13,y,.56],[x+.13,y+.18,.61]],isFront?.012:.009,M.dark,44);
  for(const s of [-1,1]){ring(g,.022,.012,.032,[x,y,s*.35],M.rubber,'z',24);pin(g,[x+.13,y+.18,s*.61],[x+.17,y+.34,s*.62],.006,M.steel,16);}
 },{parent:isFront?front:rear,systems:['system:suspension'],sources:['bmw-e92-dimensions'],shift:[0,-.55,0]});
}

export function e92Wheels({add,assembly}){
 const wheels=assembly('e92:wheels','Photographed mesh wheels and low-profile tires','vehicle',['system:wheels'],'Polished deep-lip mesh design, perimeter fasteners and warm centre caps observed in the photos. Brand, diameter, offset and tire size are unconfirmed. Dimensions are visual estimates.');
 for(const front of [true,false])for(const s of [-1,1]){
  const x=front?1.38:-1.38,z=s*(front?.750:.7535),w=front?.235:.265,side=s<0?'left':'right';
  const parent=assembly(`e92:wheel:${front?'front':'rear'}-${side}`,`${front?'Front':'Rear'} wheel · ${side}`,wheels,['system:wheels']);
  const o={parent,systems:['system:wheels'],sources:['fim-build'],basis:'photo-matched',shift:[0,0,s*1.1]};
  add(parent+':tire','Low-profile road tire · '+(front?'front':'rear')+' '+side,g=>{
   const p=lathe(g,[[.238,-w/2],[.286,-w/2],[.313,-w*.40],[.323,-w*.27],[.324,w*.27],[.313,w*.40],[.286,w/2],[.238,w/2]],M.rubber,'z',72);p.position.set(x,.323,z);
   for(const dz of [-w*.48,w*.48])ring(g,.29,.286,.0015,[x,.323,z+dz],M.dark,'z',64);
   for(let i=0;i<64;i++){const a=i*Math.PI/32;for(const band of [-1,1])pin(g,[x+Math.cos(a)*.324,.323+Math.sin(a)*.324,z+band*w*.20],[x+Math.cos(a+.023)*.323,.323+Math.sin(a+.023)*.323,z+band*w*.36],.0011,M.dark,5);}
  },{...o,description:'Photo-matched low-profile proportion only. No tire brand, sidewall size, speed rating or approved fitment is asserted.'});
  add(parent+':rim','Polished deep-lip mesh wheel · '+side,g=>{
   const face=z+s*(w/2-.027);const p=lathe(g,[[.227,-w/2],[.239,-w/2],[.244,-w*.43],[.238,w*.43],[.245,w/2],[.236,w/2],[.231,w*.40],[.225,-w/2]],M.polished,'z',72);p.position.set(x,.323,z);
   ring(g,.236,.221,.012,[x,.323,z+s*(w*.48)],M.polished,'z',64);ring(g,.221,.204,.008,[x,.323,face],M.polished,'z',64);
   for(let i=0;i<20;i++){
    const a=i*Math.PI/10;
    for(const hand of [-1,1]){const points=[[x+.051*Math.cos(a),.323+.051*Math.sin(a),face-s*.032],[x+.135*Math.cos(a+hand*.19),.323+.135*Math.sin(a+hand*.19),face-s*.018],[x+.211*Math.cos(a+hand*.24),.323+.211*Math.sin(a+hand*.24),face]];loft(g,points.map((p,j)=>[p,j===0?.010:.0068,.0035]),M.polished,{sides:8,up:[0,0,1]});}
    hardware(g,[x+.216*Math.cos(a),.323+.216*Math.sin(a),face+s*.009],'z',.0035,.012);
   }
   cylinder(g,.052,.017,[x,.323,face-s*.025],M.polished,'z',40);cylinder(g,.028,.009,[x,.323,face-s*.012],M.gold,'z',32);
   for(let i=0;i<5;i++){const a=i*Math.PI*2/5;ring(g,.009,.006,.008,[x+.060*Math.cos(a),.323+.060*Math.sin(a),face-s*.02],M.dark,'z',16);}
  },o);
 }
}
