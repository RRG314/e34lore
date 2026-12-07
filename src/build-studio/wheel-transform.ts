import {Box3,Matrix4,Vector3} from 'three';
import type {ReferenceModel,ReferenceNode,Vec} from '../digital-twin/public/model';

export const isRoadWheel=(id:string)=>/^(?:wheel:(?:front|rear)-(?:left|right)|e30assembly:(?:front|rear)-(?:left|right):wheel)$/.test(id);
export type WheelFrame={id:string;centre:Vec;radius:number};

/** Component origins may be baked at vehicle zero or centred on their own hardware. */
export function wheelFrames(model:ReferenceModel):Map<string,WheelFrame>{
 const nodes=new Map(model.nodes.map(node=>[node.id,node])),owners=new Map<string,string>(),boxes=new Map<string,Box3>();
 for(const node of model.nodes.filter(node=>node.assetId)){
  let owner:ReferenceNode|undefined=node;const seen=new Set<string>();
  while(owner&&!isRoadWheel(owner.id)&&!seen.has(owner.id)){seen.add(owner.id);owner=owner.parentId?nodes.get(owner.parentId):undefined;}
  if(!owner||!isRoadWheel(owner.id)||!node.bounds)continue;
  owners.set(node.id,owner.id);
  const box=new Box3(new Vector3(...node.bounds.min),new Vector3(...node.bounds.max)).applyMatrix4(new Matrix4().fromArray(node.matrix));
  if(!boxes.has(owner.id))boxes.set(owner.id,new Box3());boxes.get(owner.id)!.union(box);
 }
 return new Map([...owners].map(([id,owner])=>{const box=boxes.get(owner)!,centre=box.getCenter(new Vector3()).toArray() as Vec;return [id,{id:owner,centre,radius:box.getSize(new Vector3()).y*.5}];}));
}

/** All members scale about their installed wheel centre, including separate E36 tyres and hardware. */
export function wheelOriginOffset(node:ReferenceNode,frame:WheelFrame,diameter:number,width:number):Vec{
 const base=new Vector3(node.matrix[12],node.matrix[13],node.matrix[14]);
 return base.sub(new Vector3(...frame.centre)).multiply(new Vector3(diameter-1,diameter-1,width-1)).toArray() as Vec;
}
