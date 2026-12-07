import assert from 'node:assert/strict';

/** Drop unreferenced part trees while preserving retained meshopt blocks byte for byte. */
export function pruneModelGlb(bytes,partNames){
  assert.equal(bytes.readUInt32LE(0),0x46546c67);
  const jsonLength=bytes.readUInt32LE(12),doc=JSON.parse(bytes.subarray(20,20+jsonLength));
  assert(!doc.animations?.length&&!doc.skins?.length&&!doc.images?.length,'Expected a static geometry asset');
  const found=new Set(),retained=new Set();
  function visit(index,included=false){
    const node=doc.nodes[index];assert(node,'Invalid node reference');
    const own=partNames.has(node.name);if(own)found.add(node.name);
    const child=(node.children??[]).map(id=>visit(id,included||own)).some(Boolean);
    const keep=included||own||child;if(keep)retained.add(index);return keep;
  }
  for(const scene of doc.scenes)for(const index of scene.nodes??[])visit(index);
  for(const name of partNames)assert(found.has(name),'Missing retained part: '+name);
  if(retained.size===doc.nodes.length)return bytes;
  const indices=[...retained].sort((a,b)=>a-b),nodeMap=new Map(indices.map((old,i)=>[old,i]));
  const meshes=[...new Set(indices.map(i=>doc.nodes[i].mesh).filter(i=>i!==undefined))].sort((a,b)=>a-b);
  const meshMap=new Map(meshes.map((old,i)=>[old,i]));
  const needed=new Set();
  for(const mesh of meshes.map(i=>doc.meshes[i]))for(const primitive of mesh.primitives){
    assert(!primitive.targets,'Morph geometry requires a dedicated export');
    for(const index of Object.values(primitive.attributes))needed.add(index);
    if(primitive.indices!==undefined)needed.add(primitive.indices);
  }
  const accessors=[...needed].sort((a,b)=>a-b),accessorMap=new Map(accessors.map((old,i)=>[old,i]));
  const views=[...new Set(accessors.map(i=>{assert(!doc.accessors[i].sparse);return doc.accessors[i].bufferView;}))].sort((a,b)=>a-b);
  const viewMap=new Map(views.map((old,i)=>[old,i]));
  const original=bytes.subarray(28+jsonLength),blocks=[];let encodedOffset=0,fallbackOffset=0;
  const bufferViews=views.map(index=>{
    const view=doc.bufferViews[index],extension=view.extensions?.EXT_meshopt_compression;
    assert(extension?.buffer===0&&view.buffer===1,'Expected meshopt-compressed geometry');
    const block=original.subarray(extension.byteOffset,extension.byteOffset+extension.byteLength);
    assert.equal(block.length,extension.byteLength);
    const padding=Buffer.alloc((4-block.length%4)%4);blocks.push(block,padding);
    const result={...view,byteOffset:fallbackOffset,extensions:{...view.extensions,EXT_meshopt_compression:{...extension,byteOffset:encodedOffset}}};
    encodedOffset+=block.length+padding.length;fallbackOffset+=Math.ceil(view.byteLength/4)*4;
    return result;
  });
  doc.nodes=indices.map(index=>{
    const node={...doc.nodes[index]};
    if(node.children)node.children=node.children.filter(i=>retained.has(i)).map(i=>nodeMap.get(i));
    if(node.mesh!==undefined)node.mesh=meshMap.get(node.mesh);return node;
  });
  for(const scene of doc.scenes)scene.nodes=(scene.nodes??[]).filter(i=>retained.has(i)).map(i=>nodeMap.get(i));
  doc.meshes=meshes.map(index=>({...doc.meshes[index],primitives:doc.meshes[index].primitives.map(primitive=>({
    ...primitive,attributes:Object.fromEntries(Object.entries(primitive.attributes).map(([key,id])=>[key,accessorMap.get(id)])),
    ...(primitive.indices===undefined?{}:{indices:accessorMap.get(primitive.indices)}),
  }))}));
  doc.accessors=accessors.map(index=>({...doc.accessors[index],bufferView:viewMap.get(doc.accessors[index].bufferView)}));
  doc.bufferViews=bufferViews;doc.buffers[0].byteLength=encodedOffset;doc.buffers[1].byteLength=fallbackOffset;
  const json=Buffer.from(JSON.stringify(doc)),padding=Buffer.alloc((4-json.length%4)%4,32);
  const header=Buffer.from(bytes.subarray(0,20)),chunk=Buffer.alloc(8);
  header.writeUInt32LE(28+json.length+padding.length+encodedOffset,8);header.writeUInt32LE(json.length+padding.length,12);
  chunk.writeUInt32LE(encodedOffset,0);chunk.writeUInt32LE(0x004e4942,4);
  return Buffer.concat([header,json,padding,chunk,...blocks]);
}
