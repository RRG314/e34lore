import {bindingFor,findCatalogNode,type CatalogChoice} from './catalog';
import {findNode,members,savedView,type ReferenceModel,type ReaderView,type ReferenceNode} from './model';
import type {ComponentContext} from '../../servicing/context';
import {availableAssemblyServices} from './assembly-service';
import type {ModelCamera} from './renderer';

export function assemblyPath(model:ReferenceModel,id:string){
 const nodes=new Map(model.nodes.map(node=>[node.id,node])),path:ReferenceNode[]=[],seen=new Set<string>();
 let node=nodes.get(id);
 while(node&&!seen.has(node.id)){seen.add(node.id);path.unshift(node);node=node.parentId?nodes.get(node.parentId):undefined;}
 return path;
}
export function assemblyChildren(model:ReferenceModel,id:string){
 if(id==='vehicle')return model.nodes.filter(node=>node.kind==='system'&&node.parentId==='vehicle');
 const scope=members(model,id);
 return model.nodes.filter(node=>node.id!==id&&scope.has(node.id)&&(node.parentId===id||!node.parentId||!scope.has(node.parentId)));
}
export function componentSelection(model:ReferenceModel,request:Partial<ComponentContext>){
 const catalog=model.catalog;
 const validSource=!request.catalogContextId||request.catalogContextId===catalog?.context.id;
 const direct=request.nodeId?findNode(model,request.nodeId):null;
 const linked=validSource&&catalog?findCatalogNode(model,request.partId,request.positionId):null;
 const node=linked||(!request.positionId&&validSource?findNode(model,request.partId):null)||(!request.positionId&&validSource?direct:null);
 const binding=node&&catalog?bindingFor(node.id,catalog):undefined;
 const assembly=validSource&&request.assemblyId?catalog?.assemblies[request.assemblyId]:undefined;
 const scope=node?.id||assembly?.systemIds.find(id=>model.nodes.some(n=>n.id===id))||'vehicle';
 return {node,scope,geometry:node?.assetId?(request.positionId&&binding?.kind!=='component'?'assembly':'component') as 'assembly'|'component':'none' as const,
   context:{...request,...(node?{nodeId:node.id}:{}),referenceId:model.id,modelRevision:model.revision}};
}
export function catalogChoiceContext(choice:CatalogChoice,model:ReferenceModel):ComponentContext{
 return {partId:choice.partId,positionId:choice.id,assemblyId:choice.assemblyId,catalogContextId:choice.contextId,referenceId:model.id,modelRevision:model.revision};
}
export function nodeComponentContext(model:ReferenceModel,node:ReferenceNode):Partial<ComponentContext>{
 const binding=model.catalog?.bindings[node.id],positions=binding?.positions||[],only=positions.length===1?positions[0]:undefined;
 return {nodeId:node.id,partId:only?.partId||node.canonicalId||undefined,positionId:only?.id||node.sourceContext?.positionId,
   assemblyId:only?.assemblyId||node.sourceContext?.assemblyId||binding?.assemblyIds[0],catalogContextId:model.catalog?.context.id,
   referenceId:model.id,modelRevision:model.revision};
}
export type WorkshopSnapshot={view:ReaderView;camera:ModelCamera|null;component:Partial<ComponentContext>};
export type WorkshopInspection=WorkshopSnapshot&{exploration?:WorkshopSnapshot};
const contextFields=['nodeId','partId','positionId','assemblyId','catalogContextId','referenceId'];
function inspectionSnapshot(value:unknown,model:ReferenceModel):WorkshopSnapshot|null {
 if(!value||typeof value!=='object')return null;
 const input=value as WorkshopSnapshot;
 const saved=savedView({name:'Inspection',revision:model.revision,view:input.view,camera:input.camera},model);
 if(!saved)return null;
 const progress=input.view?.assemblyService;
 if(progress){
  const job=availableAssemblyServices(model).find(job=>job.id===progress.id);
  if(!job||!Number.isInteger(progress.completed)||progress.completed<0||progress.completed>job.steps.length)return null;
 }
 const component=Object.fromEntries(Object.entries(input.component||{}).filter(([field,value])=>contextFields.includes(field)&&typeof value==='string'&&/^[a-z0-9:_.-]{1,240}$/i.test(value)));
 return {view:{...saved.view,...(progress?{assemblyService:{id:progress.id,completed:progress.completed}}:{})},camera:saved.camera,
  component:{...component,referenceId:model.id,modelRevision:model.revision}};
}
export function readWorkshopInspection(key:string,model:ReferenceModel):WorkshopInspection|null {
 try{
  const raw=sessionStorage.getItem(key);if(!raw||raw.length>100000)return null;
  const value=JSON.parse(raw),snapshot=inspectionSnapshot(value,model);
  if(!snapshot)return null;
  const exploration=inspectionSnapshot(value.exploration,model);
  return {...snapshot,...(exploration?{exploration}:{})};
 }catch{return null;}
}
export function writeWorkshopInspection(key:string,model:ReferenceModel,value:WorkshopInspection) {
 try{
  const snapshot=inspectionSnapshot(value,model);if(!snapshot)return;
  const exploration=inspectionSnapshot(value.exploration,model);
  sessionStorage.setItem(key,JSON.stringify({...snapshot,...(exploration?{exploration}:{})}));
 }catch{/* Inspection still works without device storage. */}
}
export function browseAssembly(model:ReferenceModel,view:ReaderView,id:string):ReaderView{
 if(!model.nodes.some(node=>node.id===id))return view;
 const assemblyExplosions={...view.assemblyExplosions,...(view.explosion?{[view.scope]:view.explosion}:{})};
 const inScope=members(model,id),node=model.nodes.find(n=>n.id===id);
 return {...view,scope:id,selected:node?.assetId?id:view.selected&&inScope.has(view.selected)?view.selected:null,
   isolated:null,explosion:0,assemblyExplosions,cabin:null,assemblyService:undefined};
}
export function setAssemblyExplosion(view:ReaderView,id:string,amount:number):ReaderView{
 const assemblyExplosions={...view.assemblyExplosions,...(view.explosion?{[view.scope]:view.explosion}:{}),[id]:Math.min(4,Math.max(0,amount))};
 return {...view,explosion:0,assemblyExplosions,openPanels:[],cabin:null};
}
