import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {BufferGeometry,Float32BufferAttribute,Mesh,Raycaster,Vector3,MeshBasicMaterial,DoubleSide} from 'three';
import {mergeVertices,toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';
import {MeshoptSimplifier} from 'meshoptimizer';

await MeshoptSimplifier.ready;

const root=new URL('../../',import.meta.url);
const read=file=>readFileSync(new URL(file,root));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const source=JSON.parse(read('work/e36/cad/seat-console.json'));
if(source.units!=='mm'||source.definitionSha256!==sha(read('data/digital-twin/e36-325i-seat-console.json'))||source.generatorSha256!==sha(read('tools/generations/build-e36-325i-seat-console.py'))||source.documentSha256!==sha(read('work/e36/cad/seat-console.FCStd')))
 throw Error('Rebuild the E36 seat/console CAD before exporting the viewer.');
const parts=new Map(source.parts.map(part=>[part.id,part])),geometries=new Map();

export function nativeCabinPart(parent,id,material){
 let geometry=geometries.get(id);
 if(!geometry){
  const part=parts.get(id);
  if(!part?.shapeValid||part.solidCount!==1)throw Error('Missing or invalid native cabin component: '+id);
  const mesh=new BufferGeometry();
  mesh.setAttribute('position',new Float32BufferAttribute(part.verticesMm.flat().map(value=>value*.001),3));
  mesh.setIndex(part.faces.flat());
  const welded=mergeVertices(mesh,.000001);mesh.dispose();
  const [indices]=MeshoptSimplifier.simplify(new Uint32Array(welded.index.array),welded.attributes.position.array,3,Math.min(13500,welded.index.count),.0006,['LockBorder','ErrorAbsolute']);
  welded.setIndex(Array.from(indices));
  if(['cushion','thigh','backrest','back-cover','headrest','armrest'].includes(id)){
   welded.computeVertexNormals();geometry=welded;
  }else{
   geometry=toCreasedNormals(welded,Math.PI/3);welded.dispose();
  }
  geometry.normalizeNormals();
  geometries.set(id,geometry);
 }
 const mesh=new Mesh(geometry,material);parent.add(mesh);return mesh;
}

const probes=new Map(),points=new Map(),probeMaterial=new MeshBasicMaterial({side:DoubleSide});
export function nativeCabinSurface(id,origin,direction){
 const key=id+origin.join(',')+direction.join(',');
 if(points.has(key))return [...points.get(key)];
 let mesh=probes.get(id);
 if(!mesh){const group={add(value){mesh=value;}};nativeCabinPart(group,id,probeMaterial);probes.set(id,mesh);}
 const ray=new Raycaster(new Vector3(...origin),new Vector3(...direction));
 const hit=ray.intersectObject(mesh,false)[0];
 if(!hit)throw Error('Seat seam misses its native upholstery surface: '+id+' '+origin);
 const p=hit.point.addScaledVector(ray.ray.direction,-.0008).toArray();points.set(key,p);return [...p];
}
