import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {T,M,box,tube,loft,patch,facing,hardware,formedLine,roundel} from './e92-build-common.mjs';
import {e92ModifiedTrim} from './e92-modified-trim.mjs';
import {projectedSurface} from './projected-surface.mjs';

export async function e92BodySource(record){
 const bytes=await fs.readFile('data/digital-twin/source-geometry/e92-coupe/exterior.glb');
 assert.equal(createHash('sha256').update(bytes).digest('hex'),record.assetReview.find(a=>a.decision==='Body source').sourceSha256,'The body source differs from the reviewed archive.');
 const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');scene.updateMatrixWorld(true);const geometry=new Map();
 scene.traverse(o=>{if(o.isMesh){const g=o.geometry.clone().applyMatrix4(o.matrixWorld);geometry.set(o.name,g);}});
 const point=(g,i)=>({p:new T.Vector3().fromBufferAttribute(g.attributes.position,i),n:new T.Vector3().fromBufferAttribute(g.attributes.normal,i)});
 const cut=(poly,plane)=>{const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=plane(a.p),db=plane(b.p);if(da>=-1e-8)out.push(a);if((da>=0)!==(db>=0)){const t=da/(da-db);out.push({p:a.p.clone().lerp(b.p,t),n:a.n.clone().lerp(b.n,t).normalize()});}}return out;};
 function part(api,id,name,key,options={}){
  const original=geometry.get(key);assert(original,'Missing source surface '+key);const positions=[],normals=[],idx=original.index;
  for(let i=0;i<idx.count;i+=3){let polygon=[0,1,2].map(j=>point(original,idx.getX(i+j)));for(const plane of options.clip??[])polygon=cut(polygon,plane);
   let polygons=[polygon];if(options.exclude){let inside=polygon;polygons=[];for(const plane of options.exclude){const outside=cut(inside,p=>-plane(p));if(outside.length>=3)polygons.push(outside);inside=cut(inside,plane);}}
   for(const poly of polygons)for(let j=1;j<poly.length-1;j++)for(const v of (options.inward?[poly[0],poly[j+1],poly[j]]:[poly[0],poly[j],poly[j+1]])){positions.push(v.p.x+(options.insetX??0),v.p.y+(options.insetY??0),v.p.z+(options.insetZ??0));normals.push(...(options.inward?v.n.clone().negate():v.n).toArray());}}
  assert(positions.length,'Empty source surface '+id);const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));const merged=mergeVertices(g,.000001);g.dispose();
  api.add(id,name,root=>root.add(new T.Mesh(merged,options.material??M.paint)),{systems:['system:body'],sources:['mikepan-e92','fim-build'],basis:'photo-matched',exterior:true,...options,sourceGeometry:true});
 }
 // Bounded triangle lookup for fitting trim to the actual door skin.
 function sidePoint(x,y,s){
  let z=null;for(const key of [s<0?'Shell007':'Shell015',s<0?'Shell014':'Shell013',s<0?'Shell004':'Shell003']){
   const g=geometry.get(key),a=g.attributes.position,idx=g.index;
   for(let i=0;i<idx.count;i+=3){const p=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(a,idx.getX(i+j))),[v,w,t]=p,den=(w.y-t.y)*(v.x-t.x)+(t.x-w.x)*(v.y-t.y);if(Math.abs(den)<1e-10)continue;const u=((w.y-t.y)*(x-t.x)+(t.x-w.x)*(y-t.y))/den,vv=((t.y-v.y)*(x-t.x)+(v.x-t.x)*(y-t.y))/den;if(u<0||vv<0||u+vv>1)continue;const value=u*v.z+vv*w.z+(1-u-vv)*t.z;if(z===null||value*s>z*s)z=value;
   }
  }return z??s*.82;
 }
 function topPoint(x,z,inset=0){const g=geometry.get('Shell006'),a=g.attributes.position,idx=g.index;let y=null;for(let i=0;i<idx.count;i+=3){const [v,w,t]=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(a,idx.getX(i+j))),den=(w.z-t.z)*(v.x-t.x)+(t.x-w.x)*(v.z-t.z);if(Math.abs(den)<1e-10)continue;const u=((w.z-t.z)*(x-t.x)+(t.x-w.x)*(z-t.z))/den,vv=((t.z-v.z)*(x-t.x)+(v.x-t.x)*(z-t.z))/den;if(u>=0&&vv>=0&&u+vv<=1){const value=u*v.y+vv*w.y+(1-u-vv)*t.y;if(y===null||value>y)y=value;}}assert(y!==null,`Roof fitting has no supporting skin at ${x}, ${z}`);return[x,y-inset,z];}
 function windowTop(x,s){
  const g=geometry.get(s<0?'Window':'Window003'),a=g.attributes.position,idx=g.index;let best=null;
  for(let i=0;i<idx.count;i+=3){const p=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(a,idx.getX(i+j)));
   for(let j=0;j<3;j++){const v=p[j],w=p[(j+1)%3];if((x-v.x)*(x-w.x)>0||Math.abs(w.x-v.x)<1e-8)continue;const t=(x-v.x)/(w.x-v.x),point=v.clone().lerp(w,t);if(!best||point.y>best.y)best=point;}
  }
  assert(best,'No window boundary at '+x);return[best.x,best.y-.006,best.z-s*.005];
 }
 const bonnet=['Shell002','Shell003','Shell004'].map(name=>projectedSurface(geometry.get(name)));
 const hoodProjection=(x,z)=>{const samples=bonnet.map(sample=>sample(x,z)).filter(y=>y!==null);return samples.length?Math.max(...samples):null;};
 const hoodHeight=(x,z)=>{const direct=hoodProjection(x,z);if(direct!==null)return direct;for(const d of [.01,.02,.04,.08,.12,.20])for(const [dx,dz]of [[d,0],[-d,0],[0,d],[0,-d]]){const near=hoodProjection(x+dx,z+dz);if(near!==null)return near;}return .75;};
 const sampleTrunk=projectedSurface(geometry.get('Shell011'));
 const trunkHeight=(x,z)=>sampleTrunk(x,z)??.90;
 const rearSurface=projectedSurface(geometry.get('Shell012'),0);
 const rearFace=(y,z)=>{const value=rearSurface(.43,z,-1),edge=value!==null&&value< -2.20?value:-2.40+.06*(z/.72)**2;return edge+(.43-y)*.45;};
 const frontSurface=projectedSurface(geometry.get('Shell005'),0);
 const frontFace=(y,z)=>frontSurface(y,z,1);
 return{geometry,part,sidePoint,topPoint,windowTop,hoodHeight,hoodProjection,trunkHeight,rearFace,frontFace};
}

export function e92SourceExterior(api,source){
 const {add,assembly}=api,part=(...args)=>source.part(api,...args);
 const body=assembly('e92:body','E92 coupe body and opening panels','vehicle',['system:body'],'Mike Pan’s E92 coupe body adapted to the photographed customer configuration. Surface contours are not factory CAD.');
 const panels={hood:assembly('e92:hood','Hood and inner frame',body,['system:body'],'Rear-hinged hood with a separate inner surface, reinforcement and latch hardware.'),trunk:assembly('e92:trunk','CSL-style carbon trunk',body,['system:body'],'Gray main panel with an exposed carbon rear lip and plate recess, following the customer photographs.'),left:assembly('e92:door:left','Left frameless door',body,['system:body'],'Coupe door with opening glass, carbon mirror cap, inner trim and separate fittings.'),right:assembly('e92:door:right','Right frameless door',body,['system:body'],'Coupe door with opening glass, carbon mirror cap, inner trim and separate fittings.')};
 const front=assembly('e92:bumper:front','M Sport front bumper and splitter',body,['system:body']);
 const rear=assembly('e92:bumper:rear','M Sport rear bumper and diffuser',body,['system:body']);
 const o={parent:body,systems:['system:body'],sources:['fim-build'],basis:'photo-matched',exterior:true};
 add('e92:hood:roundel','Hood roundel',g=>roundel(g,[2.00,source.hoodHeight(2.00,0)+.002,0],'y',.026),{...o,parent:panels.hood,shift:[0,1.65,0]});
 add('e92:trunk:roundel','Trunk roundel',g=>roundel(g,[-2.355,.865,0],'x',.026),{...o,parent:panels.trunk,shift:[-.4,1.1,0]});
 part('e92:hood:skin','E92 hood outer skin','Shell002',{parent:panels.hood,shift:[0,1.6,0]});
 part('e92:hood:inner','Hood inner skin and insulation','Shell002',{parent:panels.hood,inward:true,insetY:-.014,exterior:false,material:M.suede,shift:[0,1.4,0]});
 add('e92:hood:reinforcement','Hood reinforcement ribs, hinges and latch hardware',g=>{
  for(const z of [-.60,.60])tube(g,Array.from({length:25},(_,i)=>{const x=.79+i*1.16/24;return[x,source.hoodHeight(x,z)-.022,z];}),.013,M.dark,28);
  for(const x of [.84,1.38,1.94])tube(g,Array.from({length:25},(_,i)=>{const z=-.59+i*1.18/24;return[x,source.hoodHeight(x,z)-.023,z];}),.011,M.dark,28);
  for(const s of [-1,1]){box(g,[.07,.018,.045],[.78,.88,s*.62],M.dark,.004);hardware(g,[.78,.89,s*.62],'y',.005,.025);hardware(g,[1.98,.66,s*.30],'y',.005,.024);}
 },{...o,parent:panels.hood,exterior:false,shift:[0,1.25,0]});
 part('e92:roof','Curved coupe roof','Shell006',{parent:body,exclude:[p=>p.x+.54,p=>.12-p.x,p=>.48-Math.abs(p.z)],shift:[0,1.8,0]});
 part('e92:sunroof','Dark roof glazing and perimeter frame','Shell006',{parent:body,clip:[p=>p.x+.54,p=>.12-p.x,p=>.48-Math.abs(p.z)],material:M.glass,systems:['system:body','system:glazing'],shift:[0,1.9,0]});
 part('e92:body:shell','Body aperture frame and rear structure','Shell012',{parent:body,exclude:[p=>-1.85-p.x,p=>.67-p.y],shift:[0,.7,0]});
 part(rear+':skin','Rear bumper skin and side returns','Shell012',{parent:rear,clip:[p=>-1.85-p.x,p=>.67-p.y],exclude:[p=>.395-p.y,p=>.71-Math.abs(p.z)],shift:[-.9,.1,0]});
 for(const s of [-1,1]){
  const side=s<0?'left':'right',door=panels[side],clip=[p=>p.z*s];
  part(door+':skin','Door outer skin · '+side,s<0?'Shell007':'Shell015',{parent:door,shift:[0,.3,s*1]});
  part('e92:fender:'+side,'Front fender · '+side,s<0?'Shell004':'Shell003',{parent:body,shift:[.4,.3,s*.9]});
  part('e92:quarter:'+side,'Rear quarter and sail panel · '+side,s<0?'Shell014':'Shell013',{parent:body,shift:[-.3,.4,s*.9]});
  part('e92:skirt:'+side,'Side skirt · '+side,'Shell008',{parent:body,clip,shift:[0,-.1,s*1]});
  part(door+':handle','Exterior pull handle · '+side,'Shell009',{parent:door,clip,shift:[0,.5,s*1.1]});
  part(door+':mirror','Carbon-pattern mirror housing · '+side,'Shell010',{parent:door,clip,material:M.carbon,shift:[.15,.6,s*1]});
  part(door+':mirror-glass','Reflective mirror glass · '+side,'Mirror',{parent:door,clip,material:M.polished,shift:[.15,.6,s*1.1]});
  const windowKey=s<0?'Window':'Window003';
  part(door+':glass','Frameless door glass · '+side,windowKey,{parent:door,material:M.glass,clip:[p=>p.x+.64],systems:['system:body','system:glazing'],cabinGlazing:true,shift:[0,.8,s*.9]});
  part('e92:rear-quarter-window:'+side,'Rear quarter window · '+side,windowKey,{parent:body,material:M.glass,clip:[p=>-.642-p.x],systems:['system:body','system:glazing'],cabinGlazing:true,shift:[-.3,.8,s*.6]});
  part('e92:pillar-trim-'+s,'Interior aperture and pillar trim · '+side,'Shell012',{parent:body,clip:[p=>p.y-.90,p=>p.z*s-.48,p=>p.x+1.77],inward:true,insetY:-.008,insetZ:-s*.016,exterior:false,material:M.trim,systems:['system:interior'],cabinVisible:true,shift:[0,1.3,-s*.4]});
  part('e92:c-pillar-trim-'+s,'Interior C-pillar trim · '+side,s<0?'Shell014':'Shell013',{parent:body,clip:[p=>p.y-.91,p=>p.x+1.77],inward:true,insetY:-.010,insetZ:-s*.018,exterior:false,material:M.trim,systems:['system:interior'],cabinVisible:true,shift:[-.2,1.3,-s*.4]});
  part('e92:window-trim:'+side,'Fixed window surround and rear quarter trim · '+side,'BlackTrimming',{parent:body,clip,exclude:[p=>p.x+.64,p=>.93-p.y],material:M.dark,shift:[0,1.1,s*.6]});
  part(door+':belt-trim','Door window belt trim · '+side,'BlackTrimming',{parent:door,clip:[...clip,p=>p.x+.64,p=>.93-p.y],material:M.dark,shift:[0,.6,s*.9]});
  part('e92:side-repeater:'+side,'Front fender side repeater · '+side,'Shell001',{parent:body,clip,material:M.lens,systems:['system:body','system:electrical'],shift:[.3,.45,s*.9]});
  add('e92:door-aperture:'+side,'Door seals and sill trim · '+side,g=>{
   const upper=Array.from({length:65},(_,i)=>source.windowTop(-.625+i*1.265/64,s));
   formedLine(g,[[-.625,.315,s*.805],[-.625,.895,s*.777],...upper,[.71,.89,s*.775],[.71,.315,s*.805],[-.625,.315,s*.805]],.0045,M.rubber,192);
   box(g,[1.20,.015,.055],[.06,.31,s*.77],M.trim,.006);
  },{...o,exterior:false,shift:[0,.6,s*.6]});
 }
 part('e92:windscreen','Bonded windscreen','Window002',{parent:body,material:M.glass,systems:['system:body','system:glazing'],cabinGlazing:true,shift:[.3,1.1,0]});
 part('e92:rear-window','Heated rear window','Window004',{parent:body,material:M.glass,systems:['system:body','system:glazing'],cabinGlazing:true,shift:[-.4,1.1,0]});
 const screen=projectedSurface(source.geometry.get('Window002'),0),backlight=projectedSurface(source.geometry.get('Window004'),0);
 for(const s of [-1,1]){
  const point=z=>[screen(.94,z)+.005,.94,z],lo=s<0?-.54:.03,hi=s<0?-.02:.55;
  add('e92:wiper-arm-'+s,'Wiper arm and spindle · '+(s<0?'left':'right'),g=>{tube(g,[point(s*.50),point(s*.35),point((lo+hi)/2)],.0045,M.dark,22);hardware(g,point(s*.50),'y',.004,.014);},{...o,systems:['system:body','system:electrical'],shift:[.2,.8,s*.3]});
  add('e92:wiper-blade-'+s,'Parked wiper blade · '+(s<0?'left':'right'),g=>{tube(g,Array.from({length:32},(_,i)=>point(lo+(hi-lo)*i/31)),.004,M.rubber,36);},{...o,shift:[.2,1.0,s*.3]});
 }
 add('e92:rear-window:heater','Rear-window heating elements and edge conductors',g=>{
  for(let i=0;i<13;i++){const y=1.035+i*.017,width=.52-i*.004,points=Array.from({length:36},(_,j)=>{const z=-width+j*width*2/35,x=backlight(y,z,-1);return x===null?null:[x-.001,y,z];}).filter(Boolean);if(points.length>3)tube(g,points,.00045,M.copper,36);}
 },{...o,systems:['system:glazing','system:electrical'],shift:[-.4,1.2,0]});
 part('e92:trunk:lid','CSL-style trunk outer panel','Shell011',{parent:panels.trunk,shift:[-.3,1.5,0]});
 part('e92:trunk:inner','Trunk inner skin and insulation','Shell011',{parent:panels.trunk,inward:true,insetY:-.013,material:M.trim,exterior:false,shift:[-.3,1.3,0]});
 add('e92:trunk:reinforcement','Trunk reinforcement channels, hinge brackets and latch',g=>{for(const z of [-.35,.35])tube(g,Array.from({length:24},(_,i)=>{const x=-1.85-i*.35/23;return[x,source.trunkHeight(x,z)-.026,z];}),.010,M.dark,28);for(const z of [-.40,.40]){box(g,[.07,.020,.045],[-1.81,.93,z],M.dark,.004);hardware(g,[-1.81,.94,z],'y',.005,.025);}box(g,[.04,.025,.055],[-2.28,.92,0],M.dark,.004);},{...o,parent:panels.trunk,exterior:false,shift:[-.3,1.15,0]});
 part(front+':skin','M Sport front bumper moulding','Shell005',{parent:front,exclude:[p=>.465-p.y,p=>.83-Math.abs(p.z)],shift:[.9,.1,0]});
 // The rear valance is part of the continuous body source. An explicit system
 // identity retains its inspection target without duplicating coincident skin.
 for(const s of [-1,1]){
  const clip=[p=>p.z*s];
  part('e92:kidney:'+s,'Black kidney surround · '+(s<0?'left':'right'),'GrillRim',{parent:front,clip,material:M.dark,shift:[1,.45,s*.3]});
  part('e92:kidney-slats:'+s,'Black kidney slats · '+(s<0?'left':'right'),'Grill',{parent:front,clip,material:M.dark,shift:[1.1,.45,s*.3]});
  for(const [key,material]of [['Light',M.lens],['LightInterior',M.dark]])part('e92:headlight:'+s+':'+key,'Headlamp '+key.replace('LightInterior','projector ')+' · '+(s<0?'left':'right'),key==='LightInterior'?'Light':key,{parent:front,clip,material,...(key==='LightInterior'?{insetX:-.014}:{}),systems:['system:body','system:electrical'],shift:[1,.55,s*.45]});
  part('e92:tail-lamp:outer'+s,'Outer tail lamp · '+(s<0?'left':'right'),s<0?'BreakLight001':'BreakLight',{parent:body,material:M.red,clip:[p=>Math.abs(p.z)-.48],systems:['system:body','system:electrical'],shift:[-.9,.45,s*.5]});
  part('e92:tail-lamp:inner'+s,'Inner trunk tail lamp · '+(s<0?'left':'right'),s<0?'BreakLight001':'BreakLight',{parent:panels.trunk,material:M.red,clip:[p=>.479-Math.abs(p.z)],systems:['system:body','system:electrical'],shift:[-.9,.45,s*.3]});
  for(const inner of [false,true])part('e92:tail-lamp:housing-'+s+'-'+(inner?'inner':'outer'),'Rear lamp housing · '+(s<0?'left':'right')+' '+(inner?'trunk':'quarter'),s<0?'BreakLight001':'BreakLight',{parent:inner?panels.trunk:body,material:M.trim,inward:true,insetX:.012,clip:[p=>inner?.479-Math.abs(p.z):Math.abs(p.z)-.48],exterior:false,systems:['system:body','system:electrical'],shift:[-.7,.4,s*.4]});
 }

 add(front+':splitter','Carbon front splitter with paired circular apertures',g=>{
  const shape=new T.Shape();shape.moveTo(-.84,-.08);shape.quadraticCurveTo(-.92,.07,-.70,.14);shape.quadraticCurveTo(0,.20,.70,.14);shape.quadraticCurveTo(.92,.07,.84,-.08);shape.quadraticCurveTo(0,.02,-.84,-.08);
  for(const z of [-.44,.44]){const h=new T.Path();h.absarc(z,.08,.038,0,Math.PI*2,true);shape.holes.push(h);}
  const geo=new T.ExtrudeGeometry(shape,{depth:.009,bevelEnabled:true,bevelSize:.004,bevelThickness:.003,bevelSegments:2});geo.rotateX(Math.PI/2);geo.rotateY(Math.PI/2);const a=geo.attributes.position;for(let i=0;i<a.count;i++){const z=a.getZ(i),face=source.frontFace(.17,Math.max(-.80,Math.min(.80,z)))??(2.10-.26*(Math.abs(z)/.80)**3);a.setX(i,face-.018+a.getX(i)*.65);a.setY(i,a.getY(i)+.143);}geo.computeVertexNormals();g.add(new T.Mesh(geo,M.carbon));
 },{...o,parent:front,shift:[.9,-.3,0]});
 add('e92:trunk:carbon-recess','Carbon plate recess with blank mounting points',g=>{box(g,[.011,.12,.43],[-2.35,.73,0],M.carbon,.012);},{...o,parent:panels.trunk,shift:[-.65,.6,0]});
 add('e92:luggage-trim','Carpeted trunk floor, wheelhouse closeouts and side trim',g=>{
  const edge=z=>-2.26+.17*(Math.abs(z)/.65)**2;
  facing(patch(g,M.carpet,(u,v)=>{const z=(v-.5)*1.22;return[edge(z)+u*(-1.37-edge(z)),.58,z];},36,28),[0,1,0]);
  for(const s of [-1,1]){box(g,[.74,.25,.023],[-1.76,.70,s*.65],M.carpet,.014);loft(g,[[[-1.70,.60,s*.52],.11,.028],[[-1.53,.68,s*.52],.12,.045],[[-1.37,.64,s*.52],.10,.035]],M.carpet,{sides:24,roundness:.5});}
  facing(patch(g,M.carpet,(u,v)=>{const z=(u-.5)*1.22;return[edge(z)+.01,.58+v*.18,z];},32,10),[1,0,0]);box(g,[.025,.20,1.23],[-1.37,.69,0],M.carpet,.012);
 },{...o,systems:['system:interior','system:luggage'],exterior:false,shift:[-.2,.75,0],basis:'illustrative',sources:['bmw-e92-dimensions']});
 add('e92:undertray','Engine undertray and underfloor covers',g=>{box(g,[1.04,.009,1.17],[1.27,.14,0],M.trim,.012);for(const s of [-1,1])box(g,[1.10,.009,.39],[-.1,.23,s*.45],M.trim,.01);},{...o,exterior:false,shift:[0,-1,0]});
 e92ModifiedTrim(api,source,{front,rear,trunk:panels.trunk});
 return panels;
}
