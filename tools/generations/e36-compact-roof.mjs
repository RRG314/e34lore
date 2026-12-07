import {box,ring,cylinder,tube,visualMaterials as M} from '../geometry/525i-visual-details.mjs';
import {patch} from '../geometry/vehicle-surfaces.mjs';
import {boltGeometry,fastenerFrame,nutGeometry} from './e36-fasteners.mjs';
import {staticPartSurface} from '../geometry/static-part-surface.mjs';

export function buildCompactRoof(add){
 const part=(key,name,parent,draw,extra={})=>add(key,name,parent,['sunroof-trim','interior'],draw,{page:'sliding_roof_mechanism',behindTrim:true,direction:[0,.7,.3],...extra});
 const lid='e36body:sunroof',root='e36roof:storage-pan',surface=staticPartSurface('work/e36-compact/body/exterior.glb','e36body_sunroof');
 const lidY=(x,z)=>{const p=surface([x,2,z],[0,-1,0]);if(!p)throw Error('Sunroof fitting has no lid surface');return p[1]-.016;};
 part(lid+':lining','Sliding roof upholstered lining',lid,g=>patch(g,M.carpet||M.rubber,(u,v)=>{
  const x=-.535+u*.515,z=(v*2-1)*.397,hit=surface([x,2,z],[0,-1,0]);if(!hit)throw Error('Roof lining leaves the sliding lid');return[x,hit[1]-.013,z];
 },32,24),{cabin:true,page:'slide_lifting_roof_cover_ceiling_frame'});
 part('e36roof:lid-seal','Sliding roof perimeter flock seal',lid,g=>{
  const points=[[-.54,0,-.405],[-.01,0,-.405],[-.01,0,.405],[-.54,0,.405],[-.54,0,-.405]];
  tube(g,points.map(p=>{const hit=surface([p[0],2,p[2]],[0,-1,0]);if(!hit)throw Error('Sunroof seal leaves lid surface');return[p[0],hit[1]-.003,p[2]];}),.003,M.rubber);
 },{page:'slide_lifting_roof_cover_ceiling_frame'});
 part('e36roof:drive','Sliding-roof geared electric drive',root,g=>{box(g,[.095,.024,.080],[.081,1.292,0],M.steel,.008);cylinder(g,.023,.018,[.081,1.309,0],M.machined,'y',40);box(g,[.085,.027,.045],[.156,1.289,0],M.steel,.009);});
 part('e36roof:drip-channel','Sliding-roof rear drain channel',root,g=>{
  box(g,[.035,.004,.82],[-.57,1.326,0],M.plastic,.003);for(const x of [-.585,-.555])box(g,[.004,.015,.82],[x,1.332,0],M.plastic,.002);
 });
 for(const [side,s]of [['left',-1],['right',1]]){
  part('e36roof:lift-lever-'+side,side+' sunroof lift lever',lid,g=>{const y=lidY(-.36,s*.392);box(g,[.12,.012,.016],[-.36,y,s*.392],M.steel,.003);for(const x of [-.41,-.31])cylinder(g,.006,.020,[x,lidY(x,s*.392),s*.392],M.machined,'z',24);});
  for(const [i,end]of ['front','rear'].entries())part('e36roof:carriage-'+side+'-'+end,side+' '+end+' sunroof slider',lid,g=>{const x=-.08-i*.35;box(g,[.032,.012,.018],[x,lidY(x,s*.399)-.005,s*.414],M.plastic,.003);});
 }
 for(let i=0;i<4;i++)part('e36roof:lid-screw-'+(i+1),'Sunroof lid securing screw '+(i+1),lid,g=>{const x=-.10-(i%2)*.35,z=(i<2?-1:1)*.39;boltGeometry(fastenerFrame(g,[x,lidY(x,z),z],[0,0,i<2?-1:1]),M,{diameter:.004,length:.012,af:.007});});
 for(let i=0;i<3;i++){
  part('e36roof:lid-stud-'+(i+1),'Sunroof lid rear stud '+(i+1),lid,g=>cylinder(g,.002,.022,[-.48,1.345,(i-1)*.25],M.machined,'y',24));
  part('e36roof:lid-nut-'+(i+1),'Sunroof lid rear nut '+(i+1),lid,g=>nutGeometry(fastenerFrame(g,[-.48,1.335,(i-1)*.25],[0,-1,0]),M,{diameter:.004,af:.007}));
 }
}
