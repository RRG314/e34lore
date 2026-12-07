import assert from 'node:assert/strict';
import {bindReferenceServiceGuides} from './service-guide-bindings.mjs';

export function bindE36ServiceGuides(model,{e36Guides,...tools}){
 bindReferenceServiceGuides(model,{...tools,series:'e36',guides:e36Guides});
}

export function bindE36M50TUPlugs(model,assembly,data){
  assert.equal(model.vehicleReference.engine,'M50TU');
  const numbers=['12129063428','12129064619'];
  const items=numbers.map(number=>data.items.find(item=>item.number===number));
  assert(items.every(Boolean),'Missing M50TU plug source positions');
  for(let cylinder=1;cylinder<=6;cylinder++){
    const node=model.nodes.find(node=>node.id==='m50:spark-plug:'+cylinder);
    assert(node,'Missing M50TU plug '+cylinder);
    node.oem=items[0].number;node.canonicalId=items[0].partId;
    node.sourceContext={contextId:model.catalog.context.id,assemblyId:assembly.id,positionId:items[0].id};
    const binding=model.catalog.bindings[node.id];assert(binding,'Missing plug catalog binding');
    binding.kind='component';binding.assemblyIds=[assembly.id];
    binding.positions=items.map(item=>({assemblyId:assembly.id,id:item.id,number:item.number,partId:item.partId}));
    binding.note='M50TU plug positions from 01/1993 in the 1995 source. Match the installed engine and current approved replacement before ordering.';
  }
}
