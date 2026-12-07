import * as T from "three";
import { rampDimensions, rampHeight, type RampSetup } from "./ramps";

/** Original modular steel ramp; no textures, network requests or third-party geometry. */
export function rampProp(setup?:RampSetup) {
  const root = new T.Group(), resources: (T.BufferGeometry | T.Material)[] = [];
  const material = (color: string, metalness = 0, roughness = 0.65) => {
    const m = new T.MeshStandardMaterial({ color, metalness, roughness }); resources.push(m); return m;
  };
  const steel = material("#75817e", 0.65), deck = material("#354448", 0.4), yellow = material("#f1ba32", 0.1), black = material("#263332"), white = material("#f9f3de");
  const { halfWidth: w, halfLength: h } = rampDimensions(setup);
  const heightAt=(x:number,z:number)=>rampHeight(z,setup,x);
  const slopeAt=(x:number,z:number)=>Math.atan2(heightAt(x,z-.01)-heightAt(x,z+.01),.02);
  function box(size: [number, number, number], at: [number, number, number], mat: T.Material, tilt = 0) {
    const geo = new T.BoxGeometry(...size); resources.push(geo);
    const mesh = new T.Mesh(geo, mat); mesh.position.set(...at); mesh.rotation.x = tilt; root.add(mesh); return mesh;
  }
  for (const side of [-1, 1]) {
    const x = side * (w - 0.05);
    box([0.09, 0.05, 2 * h], [x, 0.025, 0], steel);
    for (const z of [-h + 0.10, -0.9, 0.9]) {
      const height = Math.max(.02,heightAt(x,z) - 0.05);
      box([0.07, height, 0.07], [x, height / 2, z], steel);
    }
    for (let i = 0; i < 16; i++) {
      const z = -h + (i + 0.5) * 2 * h / 16;
      const length=2*h/16,tilt=slopeAt(x,z);
      box([.07,.07,length/Math.cos(tilt)], [x,heightAt(x,z)-.05,z],steel,tilt);
      box([0.13, 0.015, length/Math.cos(tilt)+.004], [side*(w-.07),heightAt(x,z)+.012,z],i%2?yellow:black,tilt);
    }
  }
  const surface=new T.BufferGeometry(),vertices:number[]=[],indices:number[]=[];
  for(let row=0;row<=16;row++)for(const x of [-w+.08,0,w-.08]){
    const z=-h+row*2*h/16;vertices.push(x,heightAt(x,z),z);
  }
  for(let row=0;row<16;row++)for(let col=0;col<2;col++){
    const a=row*3+col,b=a+1,c=a+3,d=a+4;indices.push(a,c,b,b,c,d);
  }
  surface.setAttribute('position',new T.Float32BufferAttribute(vertices,3));surface.setIndex(indices);surface.computeVertexNormals();resources.push(surface);root.add(new T.Mesh(surface,deck));
  for (let i = 0; i < 8; i++) {
    const z=-h+(i+.5)*2*h/8;
    for(const x of [-w+.23,w-.23])box([.025,.006,.025],[x,heightAt(x,z)+.004,z],steel,slopeAt(x,z));
  }
  box([2 * w, 0.013, 0.15], [0, 0.006, h], steel);
  const arrow = new T.BufferGeometry();
  const flat = [[-0.10, 1.25], [0.10, 1.25], [0.10, 0.2], [0.35, 0.2], [0, -0.3], [-0.35, 0.2], [-0.10, 0.2]];
  arrow.setAttribute("position", new T.Float32BufferAttribute(flat.flatMap(([x, z]) => [x, heightAt(x,z) + 0.018, z]), 3));
  arrow.setIndex([0, 1, 2, 0, 2, 6, 6, 2, 4, 2, 3, 4, 6, 4, 5]); arrow.computeVertexNormals(); resources.push(arrow); root.add(new T.Mesh(arrow, white));
  root.userData.resources = resources;
  return root;
}
