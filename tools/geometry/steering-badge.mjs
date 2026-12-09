import * as T from 'three';

/** Small driver-facing enamel badge; every face points toward the seat. */
export function steeringBadge(group,at,radius){
 const dark=new T.MeshBasicMaterial({name:'Badge black enamel',color:'#101516'}),white=new T.MeshBasicMaterial({name:'Badge white enamel',color:'#e6e9e8'}),blue=new T.MeshBasicMaterial({name:'Badge blue enamel',color:'#2678ae'});
 const disc=new T.CircleGeometry(radius,48);disc.rotateY(-Math.PI/2);const base=new T.Mesh(disc,dark);base.position.fromArray(at);group.add(base);
 for(let i=0;i<4;i++){
  const vertices=[];
  for(let j=0;j<12;j++){
   const a=(i+j/12)*Math.PI/2,b=(i+(j+1)/12)*Math.PI/2,r=radius*.70;
   vertices.push(0,0,0,0,r*Math.cos(b),r*Math.sin(b),0,r*Math.cos(a),r*Math.sin(a));
  }
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geometry.computeVertexNormals();
  const mesh=new T.Mesh(geometry,i%2?white:blue);mesh.position.set(at[0]-.0008,at[1],at[2]);group.add(mesh);
 }
}
