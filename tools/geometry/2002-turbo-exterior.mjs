import {T,M,box,cylinder,ring,tube,lathe,pin,patch,bead,hardware,roundel,outward} from './2002-turbo-common.mjs';
import {turboAirDam,turboDoorFittings,turboArch,turboRearLamp} from './2002-turbo-coachwork.mjs';
import {instrumentText} from './instrument-lettering.mjs';

export function turboExterior({add,assembly,sourcePart,sourceIslands,bodyPoint,topPoint,rearPoint,fasciaPoint,pillarPoint}) {
 const body=assembly('e20:body','Body shell and exterior','vehicle',['system:body'], 'Steel 02 body with Turbo bolt-on wheel-arch extensions, front air dam and rear spoiler.');
 const hood='e20:body:hood',trunk='e20:body:trunk';
 const islands=sourceIslands('rear_hood__CP_Body_Orange_0');
 const main=islands.find(p=>p.triangles===3406),nose=islands.find(p=>p.triangles===1788),doors=islands.filter(p=>p.triangles===170);
 if(!main||!nose||doors.length!==2)throw Error('The 2002ti source topology does not match the reviewed archive.');
 // Keep the welded roof, pillars and quarters together. Only actual opening
 // panels and replaceable front wings are separated from this source skin.
 const hoodPlanes=[p=>p.x-.73,p=>p.y+.125*p.x-.98,p=>.68-p.z,p=>p.z+.68];
 const trunkPlanes=[p=>-1.47-p.x,p=>p.y-(.73+.16*(p.x+2.14)/.67),p=>.94-p.y,p=>.67-p.z,p=>p.z+.67];
 sourcePart('e20:body:shell','Roof, pillars and rear-quarter body structure',main,{parent:body,systems:['system:body'],exclude:trunkPlanes,shift:[0,1.15,0]});
 sourcePart(trunk,'Trunk lid',main,{parent:body,systems:['system:body'],include:trunkPlanes,shift:[-.5,1.6,0]});
 sourcePart(hood,'Front-hinged hood',nose,{parent:body,systems:['system:body'],include:hoodPlanes,shift:[.15,2,0]});
 sourcePart(hood+':inner-skin','Hood inner pressing',nose,{parent:hood,systems:['system:body'],include:hoodPlanes,inset:[0,-.004,0],inward:true,shift:[0,1.0,0]});
 sourcePart(trunk+':inner-skin','Trunk-lid inner pressing',main,{parent:trunk,systems:['system:body'],include:trunkPlanes,inset:[0,-.004,0],inward:true,shift:[0,.7,0]});
 add(hood+':reinforcement','Hood inner reinforcement and edge returns',g=>{
  for(const s of [-1,1]){
   tube(g,Array.from({length:30},(_,i)=>topPoint(.91+i*.87/29,s*.585,-.014)),.009,M.paint,32);
   tube(g,Array.from({length:30},(_,i)=>topPoint(.94+i*.80/29,s*(.53-i*.44/29),-.020)),.011,M.paint,32);
  }
  for(const x of [.94,1.76])tube(g,Array.from({length:30},(_,i)=>topPoint(x,-.57+i*1.14/29,-.016)),.010,M.paint,32);
 },{parent:hood,systems:['system:body'],shift:[0,.8,0]});
 add(trunk+':reinforcement','Trunk-lid inner frame and hinge arms',g=>{
  for(const s of [-1,1]){
   tube(g,Array.from({length:24},(_,i)=>topPoint(-2.08+i*.55/23,s*.575,-.016)),.009,M.paint,28);
   tube(g,[[-1.47,.86,s*.53],[-1.56,.81,s*.53],[-1.68,.78,s*.53]],.010,M.paint,20);
  }
  for(const x of [-2.08,-1.53])tube(g,Array.from({length:24},(_,i)=>topPoint(x,-.57+i*1.14/23,-.016)),.010,M.paint,28);
 },{parent:trunk,systems:['system:body'],shift:[0,.9,0]});
 add('e20:body:trunk-seal','Trunk opening seal and gutter edge',g=>{
  for(const s of [-1,1])bead(g,M.rubber,u=>topPoint(-2.11+u*.63,s*.668,.002),.006,36);
  for(const x of [-2.11,-1.48])bead(g,M.rubber,u=>topPoint(x,(u-.5)*1.33,.002),.006,40);
 },{parent:body,systems:['system:body','system:luggage'],shift:[0,.8,0]});
 for(const s of [-1,1]){
  const side=s<0?'left':'right',door=`e20:body:door-${side}`;
  add(`e20:body:b-pillar-${side}`,'Door-post structure and glazing division',g=>{
   const a=pillarPoint(s,.88),b=pillarPoint(s,1.39);const mesh=patch(g,M.paint,(u,v)=>{const y=a[1]+u*(b[1]-a[1]),p=pillarPoint(s,y);return[p[0]+(v-.5)*.043,y,p[2]];},24,3);mesh.material=M.paint.clone();mesh.material.side=T.DoubleSide;
   for(const dx of [-.023,.023])tube(g,Array.from({length:24},(_,i)=>{const p=pillarPoint(s,.88+i*.51/23);p[0]+=dx;return p;}),.004,M.rubber,28);
  },{parent:body,systems:['system:body','system:structure'],shift:[0,.5,s*.5]});
  sourcePart(`e20:body:fender-${side}`,`${side[0].toUpperCase()+side.slice(1)} front fender`,nose,{parent:body,systems:['system:body'],exclude:hoodPlanes,include:[p=>s*p.z],shift:[.4,.25,s*1.15]});
  sourcePart(door,`${side[0].toUpperCase()+side.slice(1)} door`,doors.find(p=>Math.sign(p.center.z)===s),{parent:body,systems:['system:body'],shift:[0,.15,s*1.2]});
  const inner=`${door}:inner-shell`;
  add(inner,'Door inner frame and window aperture return',g=>{
   const geometry=new T.BoxGeometry(1.078,.49,.006,30,20,1),a=geometry.attributes.position;
   for(let i=0;i<a.count;i++){
    const x=.13+a.getX(i),y=.57+a.getY(i),z=bodyPoint(x,y,s)[2]-s*.027+a.getZ(i);
    a.setXYZ(i,x,y,z);
   }
   geometry.computeVertexNormals();g.add(new T.Mesh(geometry,M.paint));
   tube(g,Array.from({length:25},(_,i)=>bodyPoint(-.40+i*1.06/24,.85,s,-.022)),.007,M.paint,30);
  },{parent:door,systems:['system:body','system:interior'],shift:[0,.1,s*.8]});
  for(const [part,name]of [['side_window_CP_Glass_0','Door glass'],['side_windows_chromium_CP_Chromium_0','Door window brightwork'],['butterfly_CP_Chromium_0','Vent-window frame']]){
   sourcePart(`${door}:${name.toLowerCase().replaceAll(/[^a-z]+/g,'-')}`,name,part,{parent:door,systems:['system:body',...(name.includes('glass')?['system:glazing']:[])],include:[p=>s*p.z,p=>p.x+.43],material:name.includes('glass')?M.glass:M.chrome,shift:[0,.45,s*.45]});
  }
  sourcePart(`e20:body:quarter-glass-${side}`,'Rear quarter glass','side_window_CP_Glass_0',{parent:body,systems:['system:body','system:glazing'],include:[p=>s*p.z,p=>-.43-p.x],material:M.glass,fitGlazing:true,shift:[-.1,.9,s*.5]});
  sourcePart(`e20:body:quarter-brightwork-${side}`,'Rear side-window brightwork','side_windows_chromium_CP_Chromium_0',{parent:body,systems:['system:body'],include:[p=>s*p.z,p=>-.43-p.x],material:M.chrome,shift:[-.1,.95,s*.5]});
  sourcePart(`e20:body:quarter-seal-${side}`,'Rear side-window rubber seal','side_windows_plastik_CP_Black_0',{parent:body,systems:['system:body'],include:[p=>s*p.z],material:M.rubber,shift:[-.1,.9,s*.4]});
  for(const [key,planes]of [['front',[p=>p.x-.70]],['rear',[p=>-.44-p.x]]])sourcePart(`e20:body:waist-trim-${key}-${side}`,'Fitted waistline brightwork','body_chromium_CP_Chromium_0',{parent:body,systems:['system:body'],include:[p=>s*p.z,...planes],material:M.chrome,shift:[0,.2,s*.4]});
  sourcePart(`${door}:waist-trim`,'Door waistline brightwork','body_chromium_CP_Chromium_0',{parent:door,systems:['system:body'],include:[p=>s*p.z,p=>p.x+.427,p=>.69-p.x],material:M.chrome,shift:[0,.25,s*.4]});
  turboDoorFittings({add,bodyPoint},door,side);
  for(const [axle,x]of [['front',1.25],['rear',-1.25]])turboArch({add,bodyPoint},body,side,axle,x);
  // The stripes follow the painted flank rather than spanning door openings.
  const strips=[{key:'door',parent:door,start:-.418,end:.683},{key:'rear',parent:body,start:-.85,end:-.444},{key:'rear-tail',parent:body,start:-2.10,end:-1.66}];
  for(const item of strips)add(`e20:livery:${item.key}-${side}`,'Motorsport flank stripes',g=>{
   for(const [i,mat]of [M.blue,M.navy,M.stripeRed].entries())outward(patch(g,mat,(u,v)=>{
    const x=item.start+(item.end-item.start)*u;
    const y=.372+i*.008+v*.008;
    return bodyPoint(x,y,s,.003);
   },60,2),[0,0,s]);
  },{parent:item.parent,systems:['system:body'],shift:[0,.14,s*.6]});
  add(`e20:livery:turbo-stripes-${side}`,'Swept Motorsport stripes behind front wheel',g=>{
   for(const [i,mat]of [M.blue,M.navy,M.stripeRed].entries())outward(patch(g,mat,(u,v)=>{
    const x=.53+.06*(1-u)**2+(2-i)*.022+v*.019,y=.38+.22*(1-u);return bodyPoint(x,y,s,.004);
   },32,3),[0,0,s]);
  },{parent:door,systems:['system:body'],shift:[.05,.1,s*.55]});
  for(const [i,y]of [.50,.75].entries())add(`${door}:hinge-${i}`,'Door hinge and hinge pin',g=>{
   box(g,[.043,.05,.02],[.686,y,s*.72],M.paint,.005);cylinder(g,.009,.065,[.687,y,s*.736],M.steel,'y',16);
   hardware(g,[.69,y,s*.72],'z',.005,.015);
  },{parent:door,systems:['system:body'],shift:[.12,.08,s*.4]});
  add(`${door}:latch`,'Door latch and striker recess',g=>{box(g,[.024,.057,.047],[-.412,.69,s*.746],M.steel,.005);cylinder(g,.006,.027,[-.43,.69,s*.746],M.dark,'z',16);},{parent:door,systems:['system:body'],shift:[-.1,0,s*.4]});
 }
 for(const [id,name,source,mat]of [
  ['windshield','Windshield','front_windshield_CP_Glass_0',M.glass],
  ['windshield-surround','Windshield rubber seal','front_win_choromium_CP_Chromium_0',M.rubber],
  ['rear-window','Rear window','_car_rear_window_CP_Glass_0',M.glass],
  ['rear-window-surround','Rear-window seal','back_windows_chromium_CP_Chromium_0',M.rubber],
 ])sourcePart('e20:body:'+id,name,source,{parent:body,systems:['system:body','system:glazing'],material:mat,fitGlazing:true,shift:[id.startsWith('rear')?-.15:.15,1.1,0]});
 sourcePart('e20:body:cowl','Cowl fresh-air intake grille','ventilation_holes_CP_Black_0',{parent:hood,systems:['system:body'],material:M.dark,shift:[0,.6,0]});
 sourcePart('e20:body:wipers','Wiper arms and blades','wipers_CP_Chromium_0',{parent:body,systems:['system:body'],material:M.dark,shift:[.1,.8,0]});
 // Turbo road cars have no conventional front bumper.
 add('e20:body:air-dam','Turbo front air dam and cooling openings',turboAirDam,{parent:body,systems:['system:body'],shift:[1,-.2,0],basis:'photo-matched'});
 sourcePart('e20:body:rear-bumper','Rear chrome bumper','back_buffer_CP_Chromium_0',{parent:body,systems:['system:body'],material:M.chrome,shift:[-.85,-.15,0]});
 sourcePart('e20:body:rear-bumper-rubber','Rear bumper rubber insert','back_buffer_CP_Black_0',{parent:'e20:body:rear-bumper',systems:['system:body'],material:M.rubber,shift:[-.85,-.15,0]});
 add('e20:body:rear-spoiler','Flexible Turbo rear spoiler',g=>{
  outward(patch(g,M.dark,(u,v)=>{
   const x=-2.115+.15*v,z=(.5-u)*1.30,p=topPoint(x,z);p[1]+=.007+.035*(1-v)**1.6;return p;
  },46,10),[0,1,0]);
  bead(g,M.dark,u=>topPoint(-2.115,(.5-u)*1.30,.042),.006,46);
 },{parent:trunk,systems:['system:body'],shift:[-.2,.4,0]});
 sourcePart('e20:body:grille','Black front grille and kidney inserts','front_panel_CP_Black_0',{parent:body,systems:['system:body'],material:M.dark,shift:[.65,.15,0]});
 sourcePart('e20:body:grille-surround','Kidney bright surrounds','front_panel_CP_Chromium_0',{parent:body,systems:['system:body'],include:[p=>.145-Math.abs(p.z)],material:M.chrome,shift:[.75,.15,0]});
 sourcePart('e20:body:grille-frames','Black grille frames','front_panel_CP_Chromium_0',{parent:body,systems:['system:body'],include:[p=>Math.abs(p.z)-.146],material:M.dark,shift:[.72,.15,0]});
 add('e20:body:grille-fins','Fine horizontal grille fins',g=>{
  for(const s of [-1,1])for(let i=0;i<11;i++){
   const y=.548+i*.015,dy=y-.612,rad=.086;
   const cut=Math.abs(dy)<rad?Math.sqrt(rad*rad-dy*dy):0;
   const spans=[[.156,Math.min(.475,.581-cut)]];
   for(const [low,high]of spans)if(high-low>.009){
    let points=[];
    for(let j=0;j<=30;j++){
     const p=fasciaPoint(y,s*(low+(high-low)*j/30),.002);
     if(p)points.push(p);
     if((!p||j===30)&&points.length){if(points.length>2)tube(g,points,.0022,M.dark,points.length+4);points=[];}
    }
   }
  }
 },{parent:body,systems:['system:body'],shift:[.9,.15,0],basis:'photo-matched'});
 for(const s of [-1,1]){
  const side=s<0?'left':'right';
  sourcePart(`e20:body:headlamp-${side}`,'H4 headlamp reflector and retaining ring','lamp_CP_Chromium_0',{parent:body,systems:['system:body','system:electrical'],include:[p=>s*p.z],material:M.chrome,shift:[.85,0,s*.1]});
  sourcePart(`e20:body:headlamp-lens-${side}`,'Fluted H4 headlamp lens','lamp_CP_White_0',{parent:body,systems:['system:body','system:electrical'],include:[p=>s*p.z],material:M.lens,shift:[1,0,s*.1]});
  add(`e20:body:headlamp-lens-${side}:fluting`,'Headlamp lens fluting and reflector detail',g=>{
   for(let i=-6;i<=6;i++){
    const dz=i*.011,h=Math.sqrt(.077**2-dz*dz),z=s*.581+dz;
    pin(g,[1.893,.612-h,z],[1.893,.612+h,z],.0006,M.white,6);
   }
   for(const dy of [-.037,0,.037]){const h=Math.sqrt(.077**2-dy*dy);pin(g,[1.894,.612+dy,s*.581-h],[1.894,.612+dy,s*.581+h],.0007,M.white,6);}
  },{parent:`e20:body:headlamp-lens-${side}`,systems:['system:body','system:electrical'],shift:[.2,0,0],basis:'photo-matched'});
  sourcePart(`e20:body:turn-signal-${side}`,'Front corner indicator lens','Plane_Front_Red_Light_0',{parent:body,systems:['system:body','system:electrical'],include:[p=>s*p.z],material:M.amber,shift:[.6,.3,s*.12]});
  sourcePart(`e20:body:turn-signal-surround-${side}`,'Front corner indicator surround','Plane_CP_Chromium_0',{parent:body,systems:['system:body'],include:[p=>s*p.z],material:M.chrome,shift:[.7,.3,s*.15]});
  add(`e20:body:tail-lamp-${side}`,'Four-chamber rectangular rear lamp',g=>turboRearLamp(g,side,rearPoint),{parent:body,systems:['system:body','system:electrical'],shift:[-.7,.15,s*.15],basis:'photo-matched'});
 }
 add('e20:body:roundel-hood','Hood roundel',g=>roundel(g,topPoint(1.80,0,.004),'y',.026),{parent:hood,systems:['system:body'],shift:[0,.35,0]});
 add('e20:body:trunk-lock','Trunk lock and latch',g=>{cylinder(g,.014,.009,rearPoint(.762,0,.005),M.chrome,'x',24);box(g,[.001,.002,.009],rearPoint(.762,0,.011),M.dark,.0004);},{parent:trunk,systems:['system:body'],shift:[-.2,.4,0]});
 add('e20:body:turbo-badge','Turbo rear badge',g=>instrumentText(g,'turbo',rearPoint(.776,-.48,.006),.025,M.chrome),{parent:trunk,systems:['system:body'],shift:[-.2,.5,0]});
 add('e20:body:model-badge','2002 rear model badge',g=>instrumentText(g,'2002',rearPoint(.776,.48,.006),.027,M.chrome),{parent:trunk,systems:['system:body'],shift:[-.2,.5,0]});
 add('e20:body:roundel-rear','Rear body roundel',g=>{const face=new T.Group();roundel(face,[0,0,0],'x',.027);face.rotation.y=Math.PI;face.position.fromArray(rearPoint(.645,.245,.006));g.add(face);},{parent:body,systems:['system:body'],shift:[-.4,.1,.2]});
 add('e20:body:license-plate','Rear number plate backing',g=>{box(g,[.006,.11,.33],rearPoint(.63,0,.008),M.dark,.007);box(g,[.003,.094,.31],rearPoint(.63,0,.013),M.white,.004);},{parent:body,systems:['system:body'],shift:[-.8,0,0]});
 return {body,hood,trunk,doorLeft:'e20:body:door-left',doorRight:'e20:body:door-right'};
}

export function turboRoadWheels({add,assembly}){
 const radius=.2946;
 for(const [axle,x,track]of [['front',1.25,1.375],['rear',-1.25,1.362]])for(const s of [-1,1]){
  const side=s<0?'left':'right',id=`wheel:${axle}-${side}`,z=s*track/2;
  assembly(id,`${axle==='front'?'Front':'Rear'} ${side} road wheel`,'vehicle',['system:wheels'], '185/70 R13 tire and styled 5.5 J x 13 steel rim. Nominal dimensions follow the period brochure; tread and stamping are reconstructed.');
  add(`${id}:tire`,'185/70 R13 tire',g=>{
   const profile=[[.166,-.083],[.188,-.091],[.247,-.0925],[.281,-.086],[radius,-.070],[radius,.070],[.281,.086],[.247,.0925],[.188,.091],[.166,.083],[.166,-.083]];
   const o=new T.Group();lathe(o,profile,M.rubber,'z',64);o.position.set(x,radius,z);g.add(o);
   for(const q of [-1,1])ring(g,.271,.269,.001,[x,radius,z+q*.0918],M.rubber,'z',64);
   for(let i=0;i<60;i++){
    const a=i*Math.PI/30,r=radius-.0013;for(const q of [-1,1])pin(g,[x+Math.cos(a)*r,radius+Math.sin(a)*r,z+q*.024],[x+Math.cos(a+.018)*.292,radius+Math.sin(a+.018)*.292,z+q*.068],.0013,M.dark,5);
   }
  },{parent:id,systems:['system:wheels'],shift:[0,0,s*1.4],basis:'published-dimensions',sources:['bmw-brochure']});
  add(`${id}:rim`,'Styled 5.5 J x 13 steel wheel',g=>{
   const frame=new T.Group();frame.position.set(x,radius,z+s*.035);frame.scale.z=s;
   lathe(frame,[[.145,-.092],[.161,-.092],[.168,-.077],[.162,-.066],[.154,-.065],[.149,.058],[.163,.062],[.168,.078],[.166,.086],[.15,.086]],M.chrome,'z',64);
   const face=new T.Shape();face.absarc(0,0,.146,0,Math.PI*2,false);
   const centre=new T.Path();centre.absarc(0,0,.036,0,Math.PI*2,true);face.holes.push(centre);
   for(let i=0;i<8;i++){const a=i*Math.PI/4,hole=new T.Path();hole.absellipse(Math.cos(a)*.103,Math.sin(a)*.103,.022,.013,0,Math.PI*2,true,a);face.holes.push(hole);}
   const geo=new T.ExtrudeGeometry(face,{depth:.003,bevelEnabled:true,bevelSize:.0015,bevelThickness:.0015,bevelSegments:2});geo.translate(0,0,.055);frame.add(new T.Mesh(geo,M.steel));
   cylinder(frame,.06,.033,[0,0,.066],M.dark,'z',32,.043);roundel(frame,[0,0,.086],'z',.022);g.add(frame);
  },{parent:id,systems:['system:wheels'],shift:[0,0,s*1.02],basis:'published-dimensions',sources:['bmw-brochure']});
  add(`${id}:nuts`,'Four wheel nuts and valve stem',g=>{
   for(let i=0;i<4;i++){const a=i*Math.PI/2;hardware(g,[x+.05*Math.cos(a),radius+.05*Math.sin(a),z+s*.09],'z',.008,.018);}
   pin(g,[x+.135,radius,z+s*.074],[x+.138,radius,z+s*.098],.003,M.rubber,12);
  },{parent:id,systems:['system:wheels'],shift:[0,0,s*1.7]});
 }
}
