import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {BufferGeometry,Float32BufferAttribute,Mesh,Raycaster,Vector3,MeshBasicMaterial,DoubleSide} from 'three';
import {mergeVertices,toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';
import {MeshoptSimplifier} from 'meshoptimizer';

await MeshoptSimplifier.ready;

const root=new URL('../../',import.meta.url);
const read=file=>readFileSync(new URL(file,root));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export function nativeCadLibrary({receipt,definition,generator,document,softParts=[]}){
const source=JSON.parse(read(receipt));
if(source.units!=='mm'||source.definitionSha256!==sha(read(definition))||source.generatorSha256!==sha(read(generator))||source.documentSha256!==sha(read(document)))
 throw Error('Rebuild the native CAD source before exporting: '+definition);
const parts=new Map(source.parts.map(part=>[part.id,part])),geometries=new Map();

function part(parent,id,material,mirror=false){
 const key=id+(mirror?':mirrored':'');
 let geometry=geometries.get(key);
 if(!geometry){
  const part=parts.get(id);
  if(!part?.shapeValid||part.solidCount!==1)throw Error('Missing or invalid native CAD component: '+id);
  const mesh=new BufferGeometry();
  mesh.setAttribute('position',new Float32BufferAttribute(part.verticesMm.flatMap(([x,y,z])=>[x*.001,y*.001,z*.001*(mirror?-1:1)]),3));
  mesh.setIndex(part.faces.flatMap(([a,b,c])=>mirror?[a,c,b]:[a,b,c]));
  const welded=mergeVertices(mesh,.000001);mesh.dispose();
  const [indices]=MeshoptSimplifier.simplify(new Uint32Array(welded.index.array),welded.attributes.position.array,3,Math.min(13500,welded.index.count),.0006,['LockBorder','ErrorAbsolute']);
  welded.setIndex(Array.from(indices));
  if(softParts.includes(id)){
   welded.computeVertexNormals();geometry=welded;
  }else{
   geometry=toCreasedNormals(welded,Math.PI/3);welded.dispose();
  }
  geometry.normalizeNormals();
  geometries.set(key,geometry);
 }
 const mesh=new Mesh(geometry,material);parent.add(mesh);return mesh;
}

const probes=new Map(),points=new Map(),probeMaterial=new MeshBasicMaterial({side:DoubleSide});
function surface(id,origin,direction){
 const key=id+origin.join(',')+direction.join(',');
 if(points.has(key))return [...points.get(key)];
 let mesh=probes.get(id);
 if(!mesh){const group={add(value){mesh=value;}};part(group,id,probeMaterial);probes.set(id,mesh);}
 const ray=new Raycaster(new Vector3(...origin),new Vector3(...direction));
 const hit=ray.intersectObject(mesh,false)[0];
 if(!hit)throw Error('Surface trace misses its native CAD component: '+id+' '+origin);
 const p=hit.point.addScaledVector(ray.ray.direction,-.0008).toArray();points.set(key,p);return [...p];
}

return {part,surface};
}
