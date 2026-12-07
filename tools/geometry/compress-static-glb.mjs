import assert from 'node:assert/strict';
import {MeshoptEncoder} from 'meshoptimizer/encoder';

/** Repack static textured glTF without changing UVs, images or object transforms. */
export async function compressStaticGlb(bytes){
 const size=bytes.readUInt32LE(12),doc=JSON.parse(bytes.subarray(20,20+size)),data=bytes.subarray(28+size);
 assert.equal(doc.buffers.length,1);assert(!doc.skins?.length&&!doc.animations?.length);
 const blocks=[];let offset=0,fallback=0;await MeshoptEncoder.ready;
 const append=input=>{const start=offset,pad=Buffer.alloc((4-input.length%4)%4);blocks.push(input,pad);offset+=input.length+pad.length;return start;};
 for(let index=0;index<doc.bufferViews.length;index++){
  const view=doc.bufferViews[index];assert.equal(view.buffer,0);
  const input=data.subarray(view.byteOffset||0,(view.byteOffset||0)+view.byteLength);
  const accessors=doc.accessors.filter(a=>a.bufferView===index);
  if(!accessors.length){view.byteOffset=append(input);continue;}
  const triangles=view.target===34963,first=accessors[0],stride=triangles?({5121:1,5123:2,5125:4}[first.componentType]):view.byteStride||view.byteLength/first.count;
  assert(Number.isInteger(stride)&&stride>0);assert(triangles||stride%4===0);
  const count=first.count,mode=triangles?'TRIANGLES':'ATTRIBUTES';
  const encoded=Buffer.from(MeshoptEncoder.encodeGltfBuffer(input.subarray(0,count*stride),count,stride,mode));
  const start=append(encoded);view.buffer=1;view.byteOffset=fallback;fallback+=Math.ceil(view.byteLength/4)*4;
  view.extensions={...view.extensions,EXT_meshopt_compression:{buffer:0,byteOffset:start,byteLength:encoded.length,byteStride:stride,count,mode}};
 }
 doc.buffers=[{byteLength:offset},{byteLength:fallback,extensions:{EXT_meshopt_compression:{fallback:true}}}];
 doc.extensionsUsed=[...new Set([...(doc.extensionsUsed||[]),'EXT_meshopt_compression'])];
 doc.extensionsRequired=[...new Set([...(doc.extensionsRequired||[]),'EXT_meshopt_compression'])];
 const json=Buffer.from(JSON.stringify(doc)),pad=Buffer.alloc((4-json.length%4)%4,32),header=Buffer.from(bytes.subarray(0,20)),chunk=Buffer.alloc(8);
 header.writeUInt32LE(28+json.length+pad.length+offset,8);header.writeUInt32LE(json.length+pad.length,12);chunk.writeUInt32LE(offset);chunk.writeUInt32LE(0x004e4942,4);
 return Buffer.concat([header,json,pad,chunk,...blocks]);
}
