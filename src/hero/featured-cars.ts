import {heroShowcases} from './showcases';

export const featuredDemos=[
 {slug:'custom-e92-335i',model:heroShowcases.find(car=>car.id==='e92-eddie-335i')!,
  title:'Custom BMW E92 335i',intro:'A single-turbo 335i with a red leather cabin and carbon details.',
  details:['N54 inline-six','DOC Race / Precision 6466','Twin-disc clutch','M Sport bodywork'],
  description:'The shop’s published build provides the exterior, cabin and engine-bay reference. Explore the modified turbo system, interior and drivetrain as separate assemblies.',
  cover:'/assets/featured/e92-custom-demo.jpg',
  source:{label:'Build reference: Forced Induction Motorsport',url:'https://www.fimotorsport.com/customer-builds/eddies-e92-335i'}},
 {slug:'2002-turbo',model:heroShowcases.find(car=>car.id==='e20-2002-turbo')!,
  title:'BMW 2002 Turbo',intro:'White Motorsport bodywork, a period cockpit and the turbocharged M10.',
  details:['M10 four-cylinder','KKK turbocharger','Four-speed manual','Motorsport appearance'],
  description:'A classic demonstration with a complete cabin, period engine bay and separate mechanical assemblies. Open the body panels, inspect individual components and take the car apart.',
  cover:'/assets/featured/2002-turbo-demo.jpg',
  source:{label:'Visit Forced Induction Motorsport',url:'https://www.fimotorsport.com/'}},
] as const;

export function featuredDemo(slug:string){return featuredDemos.find(car=>car.slug===slug);}
