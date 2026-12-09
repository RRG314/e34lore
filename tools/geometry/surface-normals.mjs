import * as T from 'three';

/** Rebuild a consistent area-weighted optical normal field before panel cuts.
 * Positions and physical creases stay intact; adjoining cut panels inherit the
 * same surface normals rather than developing independent shading seams. */
export function smoothSurfaceNormals(geometry, creaseDegrees=48){
 const a=geometry.attributes.position,index=geometry.index,buckets=new Map(),faces=[];
 const key=i=>`${Math.round(a.getX(i)*1e6)},${Math.round(a.getY(i)*1e6)},${Math.round(a.getZ(i)*1e6)}`;
 for(let i=0;i<index.count;i+=3){
  const ids=[0,1,2].map(j=>index.getX(i+j)),p=ids.map(n=>new T.Vector3().fromBufferAttribute(a,n)),area=p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0]));
  if(area.lengthSq()<1e-20)continue;
  const f={ids,area,unit:area.clone().normalize()};faces.push(f);
  for(const n of ids){const k=key(n);if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(f);}
 }
 const values=new Float32Array(a.count*3),weights=new Float32Array(a.count),limit=Math.cos(creaseDegrees*Math.PI/180);
 for(const f of faces)for(const n of f.ids){
  const normal=new T.Vector3();for(const other of buckets.get(key(n)))if(f.unit.dot(other.unit)>=limit)normal.add(other.area);
  normal.normalize();values[n*3]+=normal.x;values[n*3+1]+=normal.y;values[n*3+2]+=normal.z;weights[n]++;
 }
 for(let i=0;i<a.count;i++){const n=new T.Vector3().fromArray(values,i*3).normalize();if(!weights[i])n.set(0,1,0);n.toArray(values,i*3);}
 geometry.setAttribute('normal',new T.BufferAttribute(values,3));
 return geometry;
}
