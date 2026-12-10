import turbo from '../../data/digital-twin/2002-turbo-reference.json';
import e92 from '../../data/digital-twin/e92-eddie-reference.json';
import type {Series} from '../series/registry';

export type HeroVehicleIdentity={kind:'reference'|'featured';id:string};
export type HeroShowcase={id:string;revision:number;manifestUrl:string;sha256:string;label:string;title:string;years:string;model:string;body:string;engine:string;transmission:string;year?:number;description:string;href:string;detailHref:string;home:boolean;landingSeries?:Series;controlLabel:string;creditText:string;presentationLabel?:string;shopCredit?:{label:string;url:string};featuredLabel?:string;featured?:readonly {id:string;label:string;viewpoint?:'overview'|'front'|'rear'}[]};

/** Geometry demonstrations remain separate from supported reference platforms. */
export const heroShowcases:readonly HeroShowcase[] = [{ ...e92,title:'Custom BMW E92 335i',years:'Featured E92 build',
 description:'DOC Race single turbo, Precision 6466 and XClutch twin-disc assembly.',
 href:'/e30?hero=e92-eddie-335i#hero-vehicles',detailHref:'/community/cars/demo/custom-e92-335i',home:true,landingSeries:'e30',controlLabel:'E92 335i',presentationLabel:'Custom build',
 shopCredit:{label:'Build reference · Forced Induction Motorsport',url:'https://www.fimotorsport.com/customer-builds/eddies-e92-335i'},
 creditText:'Body adapted from Mike Pan’s E92 coupe. Interior, mechanical systems and customer-specific components reconstructed by E34 Lore. The shop’s published customer build is the reference; concealed components use representative geometry.',
 featured:[{id:'precision:6466',label:'Precision 6466',viewpoint:'front'},{id:'doc:manifold',label:'DOC Race manifold'},{id:'doc:single-turbo',label:'Twin wastegates & turbo system'},{id:'xclutch:twin-disc',label:'XClutch twin-disc'},{id:'e92:bumper:front',label:'M Sport front bumper',viewpoint:'front'},{id:'e92:bumper:rear',label:'M Sport rear bumper',viewpoint:'rear'},{id:'e92:trunk',label:'CSL-style carbon trunk',viewpoint:'rear'}],
},{
  ...turbo,
  title: 'BMW 2002 Turbo',
  years: '1973–1975',
  description: 'M10 engine, KKK turbocharger and period Motorsport appearance.',
  href: '/?hero=e20-2002-turbo#hero-vehicles',
  detailHref: '/community/cars/demo/2002-turbo',
  home:true,controlLabel:'2002 Turbo',presentationLabel:'Featured classic',
  shopCredit:{label:'Photographed at Forced Induction Motorsport',url:'https://www.fimotorsport.com/'},
  creditText:'Body adapted from Kemal Çolak’s 2002ti. Turbo exterior, interior, mechanical reconstruction, articulation and livery by E34 Lore.',
  featuredLabel:'Featured assemblies',featured:[{id:'m10:engine',label:'M10 Turbo engine'},{id:'m10:turbo',label:'KKK turbocharger'},{id:'m10:injection',label:'Kugelfischer injection'},{id:'e20:clutch',label:'Flywheel & clutch'},{id:'getrag-242:assembly',label:'Four-speed gearbox'},{id:'e20:dashboard',label:'Period cockpit'}],

}];
export function heroShowcase(id: string | null | undefined) {
  return heroShowcases.find(vehicle => vehicle.id === id);
}

/** Keep the chassis reference first, then featured cars, then other references. */
export function heroVehicleOrder<T extends {id:string}>(references:readonly T[],featured:readonly T[],referenceId:string):T[]{
  const first=references.find(vehicle=>vehicle.id===referenceId)||references[0];
  return [...(first?[first]:[]),...featured,...references.filter(vehicle=>vehicle!==first)];
}
