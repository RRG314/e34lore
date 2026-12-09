import { assemblyScene, type AssemblyPivot } from './assembly-service';
import {planFor,separationOffset} from './explosion';
import { Box3, Matrix4, Quaternion, Vector3 } from 'three';
import { canOpenPanels, openingIsActive, openingMotion, members, visibleNodes, type OpeningPanel, type ReferenceModel, type ReaderView, type ReferenceNode, type Vec } from './model';
export function openingPose(panel:OpeningPanel,progress:number,pivotShiftY=0){
    const slideProgress=panel.liftBeforeSlide?Math.max(0,(progress-.30)/.70):panel.angle===0?progress:Math.min(progress*2.4,1);
    const turnProgress=panel.liftBeforeSlide?Math.min(1,progress/.30):panel.slide.some(Boolean)?Math.max(0,(progress-.22)/.78):progress;
    const rotation=new Quaternion().setFromAxisAngle(new Vector3(...panel.axis).normalize(),panel.angle*Math.PI/180*turnProgress);
    const pivot=new Vector3(...panel.pivot);pivot.y+=pivotShiftY;
    const shift=new Vector3(...panel.slide).multiplyScalar(slideProgress);
    if(panel.dropBeforeSlide){shift.x=panel.slide[0]*Math.max(0,(progress-.27)/.73);shift.y=panel.slide[1]*Math.min(1,progress/.27);}
    const transform=new Matrix4().makeRotationFromQuaternion(rotation);
    transform.setPosition(shift.add(pivot).sub(pivot.clone().applyQuaternion(rotation)));
    return {rotation,transform};
}
/** Keep a telescopic support connected to the body and its moving panel. */
export function linkageTransform(link:NonNullable<ReferenceNode['linkage']>,panelTransform:Matrix4){
    const fixed=new Vector3(...link.fixed),closedEnd=new Vector3(...link.moving),openedEnd=closedEnd.clone().applyMatrix4(panelTransform);
    const closedAxis=closedEnd.clone().sub(fixed).normalize(),openedAxis=openedEnd.clone().sub(fixed).normalize();
    const inset=link.barrelLength-link.overlap;
    const closedStart=link.kind==='barrel'?fixed:fixed.clone().addScaledVector(closedAxis,inset);
    const closedStop=link.kind==='barrel'?fixed.clone().addScaledVector(closedAxis,link.barrelLength):closedEnd;
    const openedStart=link.kind==='barrel'?fixed:fixed.clone().addScaledVector(openedAxis,inset);
    const openedStop=link.kind==='barrel'?fixed.clone().addScaledVector(openedAxis,link.barrelLength):openedEnd;
    const ratio=openedStop.distanceTo(openedStart)/closedStop.distanceTo(closedStart);
    const basis=new Quaternion().setFromUnitVectors(new Vector3(0,1,0),closedAxis);
    const stretch=new Matrix4().makeRotationFromQuaternion(basis).multiply(new Matrix4().makeScale(1,ratio,1)).multiply(new Matrix4().makeRotationFromQuaternion(basis.clone().invert()));
    return new Matrix4().makeTranslation(...openedStart.toArray()).multiply(new Matrix4().makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(closedAxis,openedAxis))).multiply(stretch).multiply(new Matrix4().makeTranslation(...closedStart.negate().toArray()));
}
/** Compose child hinges before their parents in installed model coordinates. */
export function openingTransformForNode(node:Pick<ReferenceNode,'id'|'parentId'>,nodes:ReadonlyMap<string,Pick<ReferenceNode,'id'|'parentId'>>,poses:ReadonlyMap<string,Matrix4>){
    let part:Pick<ReferenceNode,'id'|'parentId'>|undefined=node,transform:Matrix4|null=null;
    const seen=new Set<string>();
    while(part&&!seen.has(part.id)){seen.add(part.id);const pose=poses.get(part.id);if(pose){transform??=new Matrix4();transform.premultiply(pose);}part=part.parentId?nodes.get(part.parentId):undefined;}
    return transform;
}
function openingBoundsTransforms(model:ReferenceModel,view:ReaderView){
    const result=new Map<string,Matrix4>();
    if((!canOpenPanels(view)&&!view.assemblyService)||!view.openPanels?.length)return result;
    const nodes=new Map(model.nodes.map(node=>[node.id,node]));
    const poses=new Map((model.openingPanels??[]).filter(panel=>openingIsActive(model,panel,view.openPanels!)).map(panel=>[panel.id,openingPose(openingMotion(panel,view.openPanels!),1).transform]));
    for(const node of model.nodes){
        const transform=openingTransformForNode(node,nodes,poses);
        if(transform)result.set(node.id,transform);
    }
    return result;
}
export function installedBounds(n: ReferenceNode) { return n.bounds ? new Box3(new Vector3(...n.bounds.min), new Vector3(...n.bounds.max)).applyMatrix4(new Matrix4().fromArray(n.matrix)) : new Box3().setFromCenterAndSize(new Vector3(n.matrix[12], n.matrix[13], n.matrix[14]), new Vector3(.1, .1, .1)); }
/** Source-anchored, held component separation; source transforms stay immutable. */
export function servicePivotTransforms(model: ReferenceModel, pivots: ReadonlyMap<string, AssemblyPivot>) {
    const result = new Map<string, { origin: Vector3; rotation: Quaternion }>();
    if (!pivots.size) return result;
    const positions = new Map(model.nodes.map(node=>[node.id,new Vector3().fromArray(node.matrix,12)]));
    for (const [id, pivot] of pivots) {
        const origin = positions.get(pivot.between[0]), end = positions.get(pivot.between[1]);
        if (!origin || !end || origin.distanceToSquared(end) < 1e-8) continue;
        const axis = end.clone().sub(origin).normalize();
        result.set(id, { origin, rotation:new Quaternion().setFromAxisAngle(axis,pivot.degrees*Math.PI/180) });
    }
    return result;
}
export function offsets(m:ReferenceModel,v:ReaderView){
    if(v.assemblyService){
        const scene=assemblyScene(v.assemblyService);
        const result=scene.offsets;
        const pivots=servicePivotTransforms(m,scene.pivots);
        for(const node of m.nodes){
            const pivot=pivots.get(node.id);
            if(!pivot)continue;
            const start=new Vector3().fromArray(node.matrix,12);
            const shift=start.clone().sub(pivot.origin).applyQuaternion(pivot.rotation).add(pivot.origin).sub(start);
            result.set(node.id,shift.add(new Vector3(...(result.get(node.id)??[0,0,0]))).toArray() as Vec);
        }
        return result;
    }
    const ids=members(m,v.isolated||v.scope),result=new Map<string,Vec>();
    const scopes=Object.entries(v.assemblyExplosions??{}).filter(([,amount])=>amount>0).map(([id,amount])=>({id,amount,parts:members(m,id)}));
    const legacy=v.assemblyExplosions?.[v.scope]===undefined?v.explosion:0;
    for(const n of m.nodes.filter(n=>n.assetId&&ids.has(n.id))){
      const offset=separationOffset(planFor(m,v.scope,n),legacy);
      for(const group of scopes)if(group.parts.has(n.id)){
        const local=separationOffset(planFor(m,group.id,n),group.amount);
        local.forEach((value,axis)=>offset[axis]+=value);
      }
      result.set(n.id,offset);
    }
    return result;
}
function partBounds(n: ReferenceNode, translation?: Vec, angleZ?: number, scaleY = 1, angleX?: number, pivot?: Quaternion) {
    const bounds = scaleY !== 1 && n.bounds
        ? new Box3(new Vector3(...n.bounds.min), new Vector3(...n.bounds.max))
            .applyMatrix4(new Matrix4().fromArray(n.matrix).scale(new Vector3(1,scaleY,1)))
        : installedBounds(n);
    if (angleX || angleZ || pivot) {
        const anchor = new Vector3().fromArray(n.matrix, 12);
        const rotation = new Matrix4().makeRotationZ((angleZ ?? 0) * Math.PI / 180)
            .multiply(new Matrix4().makeRotationX((angleX ?? 0) * Math.PI / 180));
        if(pivot)rotation.premultiply(new Matrix4().makeRotationFromQuaternion(pivot));
        bounds.translate(anchor.clone().negate()).applyMatrix4(rotation).translate(anchor);
    }
    return translation ? bounds.translate(new Vector3(...translation)) : bounds;
}
export function viewBounds(m: ReferenceModel, v: ReaderView, focus?: string) { const result = new Box3(), keep = focus ? members(m, focus) : null, spread = offsets(m, v);
    const openings=openingBoundsTransforms(m,v);
    const scene = v.assemblyService ? assemblyScene(v.assemblyService) : null;
    const pivots = scene && servicePivotTransforms(m,scene.pivots);
    for (const n of visibleNodes(m, v)) {
    if (keep && !keep.has(n.id))
        continue;
    const bounds=partBounds(n, spread.get(n.id), scene?.rotations.get(n.id), scene?.scaleY.get(n.id), scene?.rotationsX.get(n.id), pivots?.get(n.id)?.rotation);
    const opening=openings.get(n.id);if(opening)bounds.applyMatrix4(opening);
    result.union(bounds);
} return result; }
/** Fit the occupied component boxes, rather than empty corners of one giant
 * union box. Sparse exploded views otherwise waste much of the viewport. */
export function referenceFrame(m:ReferenceModel,v:ReaderView,direction:Vec,aspect:number,fov:number,focus?:string|readonly string[]){
    const keep=typeof focus==="string"?members(m,focus):focus?new Set(focus):null,spread=offsets(m,v);
    const openings=openingBoundsTransforms(m,v);
    const scene = v.assemblyService ? assemblyScene(v.assemblyService) : null;
    const pivots = scene && servicePivotTransforms(m,scene.pivots);
    const boxes=visibleNodes(m,v).filter(n=>!keep||keep.has(n.id))
        .map(n=>{const bounds=partBounds(n,spread.get(n.id),scene?.rotations.get(n.id), scene?.scaleY.get(n.id), scene?.rotationsX.get(n.id), pivots?.get(n.id)?.rotation);const opening=openings.get(n.id);return opening?bounds.applyMatrix4(opening):bounds;});
    if(!boxes.length)return null;
    const union=new Box3();for(const box of boxes)union.union(box);
    const origin=union.getCenter(new Vector3()),axis=new Vector3(...direction).normalize(),right=new Vector3().crossVectors(new Vector3(0,1,0),axis).normalize();
    if(right.lengthSq()<.001)right.set(1,0,0);
    const up=new Vector3().crossVectors(axis,right).normalize(),points:Vector3[]=[],projected=new Box3();
    for(const box of boxes)for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
        const point=new Vector3(x,y,z).sub(origin),p=new Vector3(point.dot(right),point.dot(up),point.dot(axis));points.push(p);projected.expandByPoint(p);
    }
    const middle=projected.getCenter(new Vector3()),target=origin.clone().addScaledVector(right,middle.x).addScaledVector(up,middle.y),tanV=Math.tan(fov*Math.PI/360),tanH=tanV*aspect;
    let distance=.05;for(const p of points)distance=Math.max(distance,Math.abs(p.x-middle.x)/tanH+p.z,Math.abs(p.y-middle.y)/tanV+p.z);
    return{target:target.toArray() as Vec,position:target.clone().addScaledVector(axis,distance*1.07).toArray() as Vec};
}
