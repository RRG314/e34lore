export const e36CompactId='e36-318ti-compact-manual';
export const e36CompactManual='https://charm.li/BMW/1995/318ti%20%28E36%2F5%29%20L4-1796cc%201.8L%20DOHC%20%28M42%29/Repair%20and%20Diagnosis/';
export const e36CompactSources=[
 {id:'repair',title:'BMW 1995 318ti factory service information',url:e36CompactManual,scope:'US E36 Compact, M42B18. Factory procedures and specifications reproduced by Operation CHARM.'},
 {id:'EWD',title:'BMW 1995 318ti Electrical Troubleshooting Manual',url:'https://manuals.plus/m/8f877d6294fc0bc2639191d0a75237fd4c6038f17556edf85e2c7b3067f8c45f',scope:'E36/5 Compact · vehicles produced from 9/94. Match the production date and fitted circuit version.'},
 {id:'catalog',title:'1995 318ti Compact parts catalog',url:'https://www.bmwpartsdeal.com/1995-bmw-318ti-hatchback_e36-parts.html',scope:'Check transmission, production and equipment restrictions on each ordering position.'},
];
export function compactManual(path:string,title:string){
 const components=['Manual Transmission/Transaxle','Suspension Strut / Shock Absorber','Cabin Air Filter / Purifier','Sunroof / Moonroof','Interior Moulding / Trim','Drive/Propeller Shaft','Wheel Bearing/Axle Nut'];
 let protectedPath=path;for(const component of components)protectedPath=protectedPath.replaceAll(component,component.replaceAll('/','\0'));
 return {title,href:e36CompactManual+protectedPath.split('/').map(part=>encodeURIComponent(part).replaceAll('%00','%2F')).join('/')};
}
