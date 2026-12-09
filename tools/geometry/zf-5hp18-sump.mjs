import {BufferGeometry,ExtrudeGeometry,Float32BufferAttribute,Mesh,Path,Shape,Vector2} from 'three';
import {box,cylinder,ring,tube,visualMaterials as M} from './525i-visual-details.mjs';

const center=.438,top=.278,bottom=.219;
const outline=[[-.225,-.100],[-.202,-.137],[.170,-.137],[.227,-.108],[.239,.083],[.207,.135],[-.194,.135],[-.228,.106]]
 .map(([x,z])=>[x+center,z]);
export const zf5hp18PanSites=[[-.205,-.118],[-.065,-.137],[.110,-.137],[.218,-.098],
 [.218,.106],[.080,.135],[-.092,.135],[-.218,.095]].map(([x,z])=>[x+center,z]);
const filterSites=[[.365,-.052],[.535,-.054],[.527,.067]],outlet=[.359,.014];
const seal=points=>{const p=new Path(points.map(([x,z])=>new Vector2(x,-z)));p.closePath();return p;};
function face(g,points,y,thickness,material,holes=[]){
 const shape=new Shape(points.map(([x,z])=>new Vector2(x,-z)));shape.closePath();shape.holes.push(...holes);
 const geo=new ExtrudeGeometry(shape,{depth:thickness,steps:1,curveSegments:20,bevelEnabled:false});
 geo.rotateX(-Math.PI/2);geo.translate(0,y,0);g.add(new Mesh(geo,material));
}
function circle(x,z,r){const p=new Path();p.absarc(x,-z,r,0,2*Math.PI,true);return p;}
function torx(x,z,r){
 const path=new Path();
 for(let i=0;i<=72;i++){
  const angle=-i*2*Math.PI/72,radius=r*(.82+.18*Math.cos(angle*6)),a=x+radius*Math.cos(angle),b=-z+radius*Math.sin(angle);
  if(i===0)path.moveTo(a,b);else path.lineTo(a,b);
 }
 path.closePath();return path;
}
const scale=(factor)=>outline.map(([x,z])=>[center+(x-center)*factor,z*factor]);

/** Pan and filter service geometry from BMW's A5S 310Z drawings. The source
 * establishes the eight clamp bolts, not manufacturing dimensions for this shell. */
export function zf5hp18Sump(add) {
 const part=(key,name,draw,options={})=>add('zf-5hp18:'+key,name,draw,{parent:'zf-5hp18:transmission',
  systems:['system:transmission','system:touring-automatic-gearbox'],catalog:'Oil Pan (A5S310Z)',...options});
 part('oil-pan','ZF 5HP18 pressed-steel oil sump',g=>{
  face(g,outline,top-.002,.002,M.dark,[seal(scale(.90)),...zf5hp18PanSites.map(([x,z])=>circle(x,z,.0034))]);
  const low=scale(.84);
  const layers=[[.90,top-.002],[.895,top-.012],[.84,bottom+.003],[.835,bottom],
   [.828,bottom+.002],[.885,top-.012],[.89,top-.002]],vertices=[],indices=[];
  for(const [factor,y]of layers)for(const [x,z]of scale(factor))vertices.push(x,y,z);
  for(let layer=0;layer<layers.length;layer++)for(let i=0;i<outline.length;i++){
   const a=layer*outline.length+i,b=layer*outline.length+(i+1)%outline.length,
    c=((layer+1)%layers.length)*outline.length+i,d=((layer+1)%layers.length)*outline.length+(i+1)%outline.length;
   indices.push(a,c,b,b,c,d);
  }
  const walls=new BufferGeometry();walls.setAttribute('position',new Float32BufferAttribute(vertices,3));
  walls.setIndex(indices);walls.computeVertexNormals();g.add(new Mesh(walls,M.dark));
  face(g,low,bottom,.002,M.dark,[circle(.273,.035,.0048),circle(.583,-.058,.0151)]);
  for(let i=0;i<5;i++)box(g,[.315,.005,.007],[center-.010,bottom-.001,-.082+i*.037],M.dark,.002);
  ring(g,.011,.005,.007,[.273,bottom+.003,.035],M.machined,'y',28);
  ring(g,.023,.015,.008,[.583,bottom+.005,-.058],M.machined,'y',36);
 },{numbers:['24111422106']});
 part('pan-gasket','ZF 5HP18 profile sump gasket',g=>face(g,outline,top,.0022,M.rubber,
  [seal(scale(.90)),...zf5hp18PanSites.map(([x,z])=>circle(x,z,.0034))]),{numbers:['24111219127']});
 for(const [i,[x,z]]of zf5hp18PanSites.entries()){
  part('pan-bolt-'+i,'ZF sump M6 × 37 clamp bolt '+(i+1),g=>{
   cylinder(g,.003,.037,[x,top-.010,z],M.machined,'y',16);
   cylinder(g,.00577,.006,[x,top-.032,z],M.machined,'y',6);
  },{numbers:['24111217130']});
  const short=[0,3,7].includes(i);
  part('pan-clamp-'+i,'ZF sump '+(short?'short':'long')+' clamping bracket '+(i+1),g=>{
   const dir=z<0?-1:1;
   box(g,[short?.027:.036,.008,.027],[x,top-.014,z-dir*.003],M.alloy,.003);
   box(g,[short?.027:.036,.012,.005],[x,top-.014,z-dir*.014],M.alloy,.001);
  },{numbers:[short?'24111218679':'24111217129']});
 }
 part('pan-drain-plug','ZF sump M10 × 1 drain plug',g=>{
  cylinder(g,.005,.012,[.273,bottom+.003,.035],M.machined,'y',20);
  ring(g,.0085,.002887,.005,[.273,bottom-.005,.035],M.machined,'y',6);
 },{parent:'zf-5hp18:oil-pan',numbers:['24111421387']});
 part('pan-drain-seal','ZF drain plug A10 × 14 sealing ring',g=>ring(g,.007,.005,.0013,[.273,bottom-.001,.035],M.machined,'y',28),
  {parent:'zf-5hp18:pan-drain-plug',numbers:['24111421508']});
 part('pan-fill-plug','ZF sump M30 × 1.5 fill plug',g=>{
  cylinder(g,.015,.009,[.583,bottom+.005,-.058],M.machined,'y',32);
  ring(g,.018,.0098,.006,[.583,bottom-.002,-.058],M.machined,'y',6);
 },{parent:'zf-5hp18:oil-pan',numbers:['24117571201']});
 part('pan-fill-seal','ZF fill plug A30 × 36 sealing ring',g=>ring(g,.018,.015,.0016,[.583,bottom+.001,-.058],M.machined,'y',40),
  {parent:'zf-5hp18:pan-fill-plug',numbers:['24111219126']});
 for(const [i,x]of [.321,.536].entries())part('magnet-'+i,'ZF sump magnet '+(i+1),g=>{
  ring(g,.018,.006,.006,[x,bottom+.006,.078],M.dark,'y',32);
 },{parent:'zf-5hp18:oil-pan',numbers:['24111206468']});
 part('valve-body','ZF 5HP18 valve-body lower casting and galleries',g=>{
  box(g,[.400,.025,.233],[center,.296,0],M.alloy,.008);
  for(let i=0;i<10;i++)box(g,[.004,.012,.205],[center-.170+i*.036,.278,0],M.alloy,.001);
  for(const z of [-.083,.013,.079])tube(g,[[center-.17,.279,z],[center-.04,.279,z],[center+.06,.279,z+.012],[center+.17,.279,z+.012]],.004,M.alloy,18);
 },{catalog:'Control Valve Assy (A5S310Z)'});
 part('oil-filter','ZF 5HP18 ribbed transmission oil strainer',g=>{
  const border=[[.335,-.064],[.513,-.064],[.548,-.037],[.548,.057],[.515,.084],[.372,.084],[.335,.045]];
  face(g,border,.250,.008,M.machined,filterSites.map(([x,z])=>circle(x,z,.0032)));
  for(let i=0;i<6;i++)box(g,[.139,.005,.005],[.441,.249,-.037+i*.018],M.machined,.001);
  cylinder(g,.017,.028,[outlet[0],.271,outlet[1]],M.machined,'y',32);
 },{catalog:'Control Valve Assy (A5S310Z)'});
 part('filter-seal','ZF oil-strainer outlet O-ring',g=>ring(g,.018,.014,.003,[outlet[0],.283,outlet[1]],M.rubber,'y',36),
  {parent:'zf-5hp18:oil-filter',catalog:'Control Valve Assy (A5S310Z)'});
 for(const [i,[x,z]]of filterSites.entries())part('filter-screw-'+i,'ZF oil-strainer M5 × 14 Torx retaining screw '+(i+1),g=>{
  cylinder(g,.0025,.014,[x,.261,z],M.machined,'y',16);
  const head=Array.from({length:36},(_,index)=>{const angle=index*2*Math.PI/36;return [x+.005*Math.cos(angle),z+.005*Math.sin(angle)];});
  face(g,head,.247,.004,M.machined,[torx(x,z,.00253)]);
 },{catalog:'Control Valve Assy (A5S310Z)'});
 return {clampBolts:8,filterScrews:3,panTop:top,filterOutlet:[outlet[0],.283,outlet[1]]};
}

export function zfManualServicePlugs(add) {
 for(const [name,point,axis]of [['fill',[.496,.413,.154],'z'],['drain',[.496,.239,.007],'y']]){
  add('zf-s5d310z:'+name+'-plug','ZF S5D 310Z '+name+' plug · 17 mm external hex',g=>{
   cylinder(g,.012,.014,point,M.machined,axis,28);
   cylinder(g,.00981,.008,point,M.machined,axis,6);
  },{parent:'zf-s5d310z:case',systems:['system:transmission','system:touring-manual-gearbox']});
 }
}
