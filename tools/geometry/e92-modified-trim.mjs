import {T,M,box,cylinder,ring,tube,lathe,patch,facing} from './e92-build-common.mjs';
import {projectedSurface} from './projected-surface.mjs';

/** Customer-visible changes; exact aftermarket revisions remain unconfirmed. */
export function e92ModifiedTrim({add},source,{front,rear,trunk}){
 const o={systems:['system:body'],sources:['fim-build'],basis:'photo-matched',exterior:true};
 const frontX=(y,z)=>(source.frontFace(.44,z)??(2.156-.308*(Math.abs(z)/.80)**2.5))+.002-.033*(.44-y)/.29;
 add(front+':lower-grilles','Central honeycomb grille and open side ducts',g=>{
  for(const [lo,hi]of [[-.44,.44],[-.755,-.50],[.50,.755]]){
   facing(patch(g,M.dark,(u,v)=>{const z=lo+u*(hi-lo),y=.239+v*.15;return[frontX(y,z)-.030,y,z];},24,12),[1,0,0]);
   if(lo===-.44)for(let i=0;i<50;i++)for(let j=0;j<8;j++){const z=lo+.014+(i+(j%2)*.5)*.0165,y=.248+j*.018;ring(g,.007,.0053,.002,[frontX(y,z)-.022,y,z],M.dark,'x',6);}
  }
 },{...o,parent:front,shift:[1.1,.15,0]});
 add(rear+':diffuser','Curved carbon diffuser, quad outlet apertures and fins',g=>{
  const shape=new T.Shape();shape.moveTo(-.71,.20);shape.lineTo(.71,.20);shape.quadraticCurveTo(.73,.28,.66,.405);shape.quadraticCurveTo(0,.435,-.66,.405);shape.quadraticCurveTo(-.73,.28,-.71,.20);
  for(const s of [-1,1])for(const dz of [-.054,.054]){const h=new T.Path();h.absarc(s*.47+dz,.27,.047,0,Math.PI*2,true);shape.holes.push(h);}
  const geo=new T.ExtrudeGeometry(shape,{depth:.010,bevelEnabled:true,bevelSize:.003,bevelThickness:.002,bevelSegments:2,curveSegments:32});geo.rotateY(-Math.PI/2);
  const pos=geo.attributes.position;for(let i=0;i<pos.count;i++)pos.setX(i,pos.getX(i)+source.rearFace(pos.getY(i),pos.getZ(i))-.006);geo.computeVertexNormals();g.add(new T.Mesh(geo,M.carbon));
  for(const z of [-.28,-.14,0,.14,.28])box(g,[.12,.033,.007],[-2.30,.225,z],M.carbon,.003);
 },{...o,parent:rear,shift:[-1,-.15,0]});
 const lens=projectedSurface(source.geometry.get('Light'),0);
 for(const s of [-1,1]){
  add('e92:headlight:projectors-'+s,'Twin projector bowls and lenses · '+(s<0?'left':'right'),g=>{
   for(const [z,r]of [[s*.515,.034],[s*.682,.031]]){const x=lens(.617,z)??1.91;cylinder(g,r,.035,[x-.032,.617,z],M.dark,'x',40);ring(g,r,r*.83,.008,[x-.012,.617,z],M.polished,'x',40);const optic=lathe(g,[[0,-.007],[r*.50,-.006],[r*.78,-.003],[r*.84,.002],[r*.78,.010],[r*.54,.017],[0,.021]],M.projectorLens,'x',48);optic.position.set(x-.025,.617,z);}
  },{...o,parent:front,systems:['system:body','system:electrical'],shift:[1,.55,s*.45]});
  add('e92:headlight:corona-'+s,'Angular white headlamp guides · '+(s<0?'left':'right'),g=>{
   for(const [z,r]of [[s*.515,.049],[s*.682,.046]]){
    const pts=[[-.62,.78],[.60,.78],[1,0],[.57,-.82],[-.60,-.82],[-1,0],[-.62,.78]].map(([a,b])=>{const y=.617+b*r,zz=z+a*r;return[(lens(y,zz)??lens(.617,z)??1.91)-.003,y,zz];});tube(g,pts,.0033,M.lamp,42);
   }
  },{...o,parent:front,systems:['system:body','system:electrical'],shift:[1,.55,s*.45]});
  const tail=projectedSurface(source.geometry.get(s<0?'BreakLight001':'BreakLight'),0);
  for(const inner of [false,true])add('e92:tail-lamp:guides-'+s+'-'+(inner?'inner':'outer'),'Red LED light guides · '+(s<0?'left':'right')+' '+(inner?'trunk':'quarter'),g=>{
   for(const y of [.724,.754,.804,.835]){const pts=Array.from({length:42},(_,i)=>{const z=s*((inner?.367:.485)+i*(inner?.110:.278)/41),x=tail(y,z,-1);return x===null?null:[x-.002,y,z];}).filter(Boolean);if(pts.length>2)tube(g,pts,.0024,M.redLed,44);}
  },{...o,parent:inner?trunk:'e92:body',systems:['system:body','system:electrical'],shift:[-.9,.5,s*.45]});
 }
 add('e92:trunk:carbon-lip','Raised carbon CSL-style trunk lip',g=>{
  facing(patch(g,M.carbon,(u,v)=>{const z=(v-.5)*1.12,x=-2.20-u*.11,y=.978+.105*(x+2.20)-.080*z*z;return[x,y+.004+u*.018,z];},18,40),[0,1,0]);
 },{...o,parent:trunk,shift:[-.3,1.65,0]});
}
