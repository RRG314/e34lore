import * as T from 'three';

type Pattern='carbon-twill'|'heat-blanket';
/** Original small repeating maps. Geometry remains individually selectable;
 * patterns use no downloaded photographs or additional network requests. */
function weave(pattern:Pattern){
 const size=64,color=new Uint8Array(size*size*4),normal=new Uint8Array(size*size*4),rough=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4,warp=(Math.floor(x/8)-Math.floor(y/8)+8)%4<2,
   across=(warp?x:y)%8/8,thread=Math.sin(across*Math.PI),grain=Math.sin((warp?y:x)*Math.PI)*.025;
  const value=pattern==='carbon-twill'?42+thread*39+grain*20:46+thread*35+grain*25;
  color.set(pattern==='carbon-twill'?[value*.94,value,value*1.02,255]:[value,value*.88,value*.68,255],i);
  const slope=Math.cos(across*Math.PI)*(pattern==='carbon-twill'?19:34);
  normal.set([128+(warp?slope:0),128+(warp?0:slope),250,255],i);
  const r=pattern==='carbon-twill'?74+(1-thread)*20:215+(1-thread)*20;rough.set([r,r,r,255],i);
 }
 const texture=(bytes:Uint8Array,srgb=false)=>{const t=new T.DataTexture(bytes,size,size,T.RGBAFormat);t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(83.333,83.333);t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;return t;};
 return{map:texture(color,true),normalMap:texture(normal),roughnessMap:texture(rough)};
}

/** Submillimetre surface response, generated locally without image downloads. */
function finish(kind:string){
 const size=64,height=new Float32Array(size*size),normal=new Uint8Array(size*size*4),rough=new Uint8Array(size*size*4);
 const noise=(x:number,y:number)=>{const v=Math.sin(x*127.1+y*311.7)*43758.5453;return v-Math.floor(v);};
 for(let y=0;y<size;y++)for(let x=0;x<size;x++)height[y*size+x]=kind==='cloth'?.5+.25*Math.sin(x*Math.PI/2)*Math.cos(y*Math.PI/2):noise(x,y)*.65+noise(Math.floor(x/3),Math.floor(y/3))*.35;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4,a=height[y*size+(x+1)%size]-height[y*size+(x+size-1)%size],b=height[((y+1)%size)*size+x]-height[((y+size-1)%size)*size+x];
  normal.set([128+a*34,128+b*34,252,255],i);const value=210+height[y*size+x]*40;rough.set([value,value,value,255],i);
 }
 const texture=(bytes:Uint8Array)=>{const t=new T.DataTexture(bytes,size,size,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.setScalar(kind==='leather'?24:kind==='cloth'?30:48);t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.needsUpdate=true;return t;};
 return{normalMap:texture(normal),roughnessMap:texture(rough)};
}

export function applyVehicleMaterials(root:T.Object3D){
 const patterns=new Map<Pattern,ReturnType<typeof weave>>(),finishes=new Map<string,ReturnType<typeof finish>>();
 root.traverse(object=>{
  if(!(object instanceof T.Mesh))return;
  const materials=(Array.isArray(object.material)?object.material:[object.material]) as T.Material[];
  for(const material of materials){
   const pattern=material.userData.e34LoreSurface;
   if(!(material instanceof T.MeshStandardMaterial))continue;
   if(pattern==='carbon-twill'||pattern==='heat-blanket'){
    if(!patterns.has(pattern))patterns.set(pattern,weave(pattern));
    Object.assign(material,patterns.get(pattern));material.color.set(pattern==='carbon-twill'?'#c6c9c8':'#e2d6bd');material.normalScale.setScalar(pattern==='carbon-twill'?.30:.48);
   }else{
    const kind=material.userData.e34LoreFinish;if(!['alloy','iron','dark','trim','leather','rubber','cloth'].includes(kind))continue;
    if(!finishes.has(kind))finishes.set(kind,finish(kind));Object.assign(material,finishes.get(kind));material.normalScale.setScalar(kind==='leather'?.12:kind==='cloth'?.18:.10);
   }
   material.needsUpdate=true;
   if(!object.geometry.attributes.uv){
    const position=object.geometry.attributes.position,normal=object.geometry.attributes.normal,uv=new Float32Array(position.count*2);
    // One continuous projection per mesh keeps neighbouring triangles on the
    // same weave. Per-vertex axis changes produce visible diagonal seams.
    const weight=new T.Vector3();
    for(let i=0;i<normal.count;i++){weight.x+=Math.abs(normal.getX(i));weight.y+=Math.abs(normal.getY(i));weight.z+=Math.abs(normal.getZ(i));}
    const axis=weight.y>=weight.x&&weight.y>=weight.z?'y':weight.x>=weight.z?'x':'z';
    for(let i=0;i<position.count;i++){
     uv[i*2]=axis==='x'?position.getZ(i):position.getX(i);
     uv[i*2+1]=axis==='y'?position.getZ(i):position.getY(i);
    }
    object.geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
   }
  }
 });
}
