/** Keep a shared BMW ordering number attached to its existing application record. */
export function catalogPartIdentity(parts:readonly {id:string;number?:string|null}[]){
 const byNumber=new Map<string,string>();
 for(const part of parts){
  const number=String(part.number??'').replaceAll(/\D/g,'');
  if(number.length===11&&!byNumber.has(number))byNumber.set(number,part.id);
 }
 return (number:string)=>byNumber.get(number)??'bmw-'+number;
}
