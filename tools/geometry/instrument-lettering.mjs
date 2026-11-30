import fs from 'node:fs';
import {Mesh,ShapeGeometry} from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';

const root=new URL('../../data/digital-twin/standards/helvetiker/',import.meta.url);
const font=new FontLoader().parse(JSON.parse(fs.readFileSync(new URL('regular.typeface.json',root),'utf8')));
const notice=fs.readFileSync(new URL('LICENSE.txt',root),'utf8');
const cache=new Map();
export function instrumentText(parent,value,at,height,material){
 if(!value.trim())return null;
 const key=value+':'+height;
 let geometry=cache.get(key);
 if(!geometry){
  geometry=new ShapeGeometry(font.generateShapes(value,height),5);geometry.computeBoundingBox();
  const b=geometry.boundingBox;geometry.translate(-(b.min.x+b.max.x)/2,-(b.min.y+b.max.y)/2,0);
  geometry.rotateY(-Math.PI/2);cache.set(key,geometry);
 }
 material.userData.fontNotice=notice;
 material.userData.fontSource='https://github.com/mrdoob/three.js/tree/dev/examples/fonts';
 const mesh=new Mesh(geometry,material);mesh.position.fromArray(at);parent.add(mesh);return mesh;
}
