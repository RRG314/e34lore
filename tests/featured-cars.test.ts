import fs from 'node:fs';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {featuredDemo,featuredDemos} from '../src/hero/featured-cars';
import {featuredPhotos} from '../src/hero/featured-demo-media';
import {publicShareUrl} from '../src/domain/identity';
import {featuredDemoMedia} from '../scripts/vite/featured-demo-media-plugin.mjs';
import {readDemoChoice,writeDemoChoice} from '../src/driving/access';
import {heroShowcases,heroVehicleOrder} from '../src/hero/showcases';
import {seriesDefinitions,seriesIds} from '../src/series/registry';

afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();vi.restoreAllMocks();});
describe('featured vehicle demos',()=>{
 it('keeps each chassis reference first and the E92 second without replacing its other models',()=>{
  for(const series of seriesIds){
   const references=[{id:seriesDefinitions[series].reference},{id:series+'-other-reference'}],featured=heroShowcases.filter(car=>car.home||car.landingSeries===series);
   const ordered=heroVehicleOrder<{id:string}>(references,featured,seriesDefinitions[series].reference);
   expect(ordered[0].id).toBe(seriesDefinitions[series].reference);
   expect(ordered[1].id).toBe('e92-eddie-335i');
   expect(ordered[2].id).toBe('e20-2002-turbo');
   expect(new Set(ordered.map(car=>car.id)).size).toBe(references.length+featured.length);
   expect(references.every(reference=>ordered.some(car=>car.id===reference.id))).toBe(true);
  }
  for(const car of featuredDemos)expect(car.model.detailHref).toBe('/community/cars/demo/'+car.slug);
 });
 it('keeps device demo choices scoped to each account and rejects other model URLs',()=>{
  const values=new Map<string,string>();vi.stubGlobal('localStorage',{getItem:(key:string)=>values.get(key)||null,setItem:(key:string,value:string)=>values.set(key,value),removeItem:(key:string)=>values.delete(key)});
  writeDemoChoice('first','e92-eddie-335i');writeDemoChoice('second','e20-2002-turbo');
  expect(readDemoChoice('first')).toBe('e92-eddie-335i');expect(readDemoChoice('second')).toBe('e20-2002-turbo');
  writeDemoChoice('first','https://example.com/private-model.glb');expect(readDemoChoice('first')).toBeUndefined();expect(readDemoChoice('second')).toBe('e20-2002-turbo');
 });
 it('retains the existing vehicle definitions without creating catalog identities',()=>{
  expect(featuredDemos.map(car=>car.model.id)).toEqual(['e92-eddie-335i','e20-2002-turbo']);
  expect(featuredDemo('custom-e92-335i')?.title).toBe('Custom BMW E92 335i');
  expect(featuredDemo('missing')).toBeUndefined();
  expect(featuredDemo('custom-e92-335i')?.source.url).toMatch(/^https:\/\/www.fimotorsport.com\//);
  expect(featuredDemo('2002-turbo')?.source.url).toBe('https://www.fimotorsport.com/');
  expect(heroShowcases.find(car=>car.id==='e20-2002-turbo')?.shopCredit?.label).toBe('Photographed at Forced Induction Motorsport');
  for(const car of featuredDemos)expect(publicShareUrl('/community/cars/demo/'+car.slug)).toBe('https://e34lore.com/community/cars/demo/'+car.slug);
  expect(publicShareUrl('/community/cars/demo/private-garage')).toBeNull();
 });
 it('excludes reference photographs from the released media registry and build plugin',()=>{
  expect(featuredPhotos).toEqual({});
  vi.stubEnv('E34_BUILD_REVIEW','1');expect(featuredDemoMedia('build')).toBeNull();
  vi.stubEnv('E34_BUILD_REVIEW','0');expect(featuredDemoMedia('serve')).toBeNull();
 });
 it('serves only named local reference images with private caching and no indexing',()=>{
  vi.stubEnv('E34_BUILD_REVIEW','1');
  const plugin=featuredDemoMedia('serve')!;
  let handler:(request:Record<string,string>,response:unknown,next:()=>void)=>void=()=>{};
  plugin.configureServer({middlewares:{use(fn:typeof handler){handler=fn;}}});
  const read=vi.spyOn(fs,'readFileSync').mockReturnValue(Buffer.from('photo'));
  const request=(url:string,method='GET')=>{
   const result:{status?:number;headers?:Record<string,string>;body?:unknown;next?:boolean}={};
   const response={writeHead(status:number,headers?:Record<string,string>){result.status=status;result.headers=headers;return this;},end(body?:unknown){result.body=body;return this;}};
   handler({url,method},response,()=>{result.next=true;});return result;
  };
  const image=request('/__featured-demo-media/custom-e92-335i/IMG_4282.jpg');
  expect(image.status).toBe(200);expect(image.headers?.['Cache-Control']).toBe('private, no-store');expect(image.headers?.['X-Robots-Tag']).toContain('noindex');
  expect(request('/__featured-demo-media/custom-e92-335i/IMG_4282.jpg','HEAD').body).toBeUndefined();
  const calls=read.mock.calls.length;
  expect(request('/__featured-demo-media/custom-e92-335i/secrets.txt').status).toBe(404);
  expect(request('/__featured-demo-media/custom-e92-335i/IMG_4274.jpg').status).toBe(404);
  expect(request('/__featured-demo-media/custom-e92-335i/IMG_4282.jpg','POST').status).toBe(405);
  expect(read.mock.calls).toHaveLength(calls);
 });
});
