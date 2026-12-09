/** Index a surface in two dimensions for repeated fitted trim queries. */
export function projectedSurface(geometry,axis=1,step=.05){
 const a=geometry.attributes.position,index=geometry.index,axes=[0,1,2].filter(value=>value!==axis),bins=new Map(),triangles=[];
 for(let i=0;i<index.count;i+=3){
  const p=[0,1,2].map(j=>{const id=index.getX(i+j);return[a.getComponent(id,axes[0]),a.getComponent(id,axes[1]),a.getComponent(id,axis)];}),[v,w,t]=p,den=(w[1]-t[1])*(v[0]-t[0])+(t[0]-w[0])*(v[1]-t[1]);if(Math.abs(den)<1e-12)continue;
  const n=triangles.push({p,den})-1;
  for(let x=Math.floor(Math.min(...p.map(p=>p[0]))/step);x<=Math.floor(Math.max(...p.map(p=>p[0]))/step);x++)for(let y=Math.floor(Math.min(...p.map(p=>p[1]))/step);y<=Math.floor(Math.max(...p.map(p=>p[1]))/step);y++){const key=x+','+y;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(n);}
 }
 return(x,y,side=1)=>{let best=null;for(const n of bins.get(Math.floor(x/step)+','+Math.floor(y/step))??[]){const {p:[a,b,c],den}=triangles[n],u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/den,v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/den;if(u< -1e-7||v< -1e-7||u+v>1+1e-7)continue;const value=u*a[2]+v*b[2]+(1-u-v)*c[2];if(best===null||value*side>best*side)best=value;}return best;};
}
