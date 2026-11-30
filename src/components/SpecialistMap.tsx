"use client";
import {useEffect,useEffectEvent,useRef,useState} from 'react';
import type {Map as LeafletMap,LayerGroup} from 'leaflet';
import {shopMapLinks,type DirectoryBusiness,type SearchPoint} from '../domain/specialist-directory';
import 'leaflet/dist/leaflet.css';

export function SpecialistMap({businesses,point,radiusKm,selected,onSelect,onArea,mode='finder'}:{businesses:DirectoryBusiness[];point:SearchPoint|null;radiusKm:number;selected:string|null;
 onSelect:(slug:string)=>void;onArea?:(point:SearchPoint,radius:number)=>void;mode?:'finder'|'location'}){
 const host=useRef<HTMLDivElement>(null),map=useRef<LeafletMap|null>(null),markers=useRef<LayerGroup|null>(null),programmatic=useRef(false);
 const [ready,setReady]=useState(false),[error,setError]=useState(''),[area,setArea]=useState<{point:SearchPoint;radius:number}|null>(null),[mapFrame,setMapFrame]=useState(0);
 const select=useEffectEvent(onSelect);
 const currentRadius=useEffectEvent(()=>radiusKm);
 useEffect(()=>{
  let active=true;
  import('leaflet').then(L=>{
   if(!active||!host.current)return;
   const scene=L.map(host.current,{scrollWheelZoom:false,attributionControl:true,worldCopyJump:true}).setView([35,-20],2);
   map.current=scene;markers.current=L.layerGroup().addTo(scene);
   L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,minZoom:2,updateWhenIdle:true,keepBuffer:0,referrerPolicy:'origin',
    attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).on('tileerror',()=>{if(active)setError('Map tiles could not load. The results list and directions remain available.');}).addTo(scene);
   scene.on('zoomend',()=>{if(active)setMapFrame(frame=>frame+1);});
   scene.on('moveend',()=>{
    if(!active||programmatic.current||mode==='location')return;
    const p=scene.getCenter().wrap(),bounds=scene.getBounds();
    const radius=Math.max(p.distanceTo(bounds.getNorthEast()),p.distanceTo(bounds.getSouthWest()))/1000;
    setArea({point:{latitude:Math.max(-89.9,Math.min(89.9,p.lat)),longitude:p.lng,label:'Selected map area',bounds:{south:Math.max(-90,bounds.getSouth()),north:Math.min(90,bounds.getNorth()),west:bounds.getSouthWest().wrap().lng,east:bounds.getNorthEast().wrap().lng}},radius:Math.ceil(radius)});
   });
   scene.on('click',event=>{
    if(active&&mode==='finder')setArea({point:{latitude:event.latlng.lat,longitude:event.latlng.wrap().lng,label:'Selected map point'},radius:currentRadius()});
   });
   setReady(true);
  }).catch(()=>{if(active)setError('The map could not load. You can still search by location.');});
  return()=>{active=false;map.current?.remove();map.current=null;markers.current=null;};
 },[mode]);
 useEffect(()=>{
  if(!ready||!map.current||!host.current)return;
  const observer=new ResizeObserver(()=>{programmatic.current=true;map.current?.invalidateSize({pan:false});programmatic.current=false;});
  observer.observe(host.current);return()=>observer.disconnect();
 },[ready]);
 useEffect(()=>{
  if(!ready||!map.current||!point)return;
  programmatic.current=true;
  const lat=Math.max(-85,Math.min(85,point.latitude)),lon=point.longitude,span=radiusKm/111;
  const bounds=point.bounds;
  map.current.fitBounds(bounds?[[bounds.south,bounds.west],[bounds.north,bounds.east<bounds.west?bounds.east+360:bounds.east]]:[[lat-span,lon-span/Math.max(.1,Math.cos(lat*Math.PI/180))],[lat+span,lon+span/Math.max(.1,Math.cos(lat*Math.PI/180))]],{padding:bounds?[0,0]:[18,18],maxZoom:mode==='location'?17:14,animate:false});
  programmatic.current=false;
 },[ready,point,radiusKm,mode]);
 useEffect(()=>{
  if(!ready||!map.current||!markers.current)return;
  let active=true;
  import('leaflet').then(L=>{
   if(!active||!markers.current)return;markers.current.clearLayers();
   const scene=map.current;if(!scene)return;
   const placed=businesses.filter(b=>b.latitude!==null&&b.longitude!==null).map(b=>({business:b,point:scene.latLngToContainerPoint([b.latitude!,b.longitude!])}));
   const parents=placed.map((_,i)=>i);
   function root(index:number):number{while(parents[index]!==index){parents[index]=parents[parents[index]];index=parents[index];}return index;}
   for(let i=0;i<placed.length;i++)for(let j=i+1;j<placed.length;j++)if(placed[i].point.distanceTo(placed[j].point)<36)parents[root(j)]=root(i);
   const groups=new Map<number,typeof placed>();
   placed.forEach((entry,i)=>{const id=root(i),group=groups.get(id)||[];group.push(entry);groups.set(id,group);});
   for(const group of groups.values()){
    const b=group[0].business,count=group.length,active=group.some(entry=>entry.business.slug===selected);
    const center=scene.containerPointToLatLng(L.point(group.reduce((sum,p)=>sum+p.point.x,0)/count,group.reduce((sum,p)=>sum+p.point.y,0)/count));
    const symbol=document.createElement('span');symbol.textContent=count>1?String(count):'';symbol.setAttribute('aria-hidden','true');
    const label=count>1?'Choose among '+count+' nearby businesses':'View '+b.name;
    const marker=L.marker(center,{icon:L.divIcon({html:symbol,className:'directory-map-pin '+(count>1?'cluster ':'')+(active?'selected':''),iconSize:count>1?[34,34]:[18,18],iconAnchor:count>1?[17,17]:[9,9]}),keyboard:true,title:label,zIndexOffset:active?1000:0});
    if(count===1&&mode==='finder')marker.on('click',()=>select(b.slug));
    else if(count===1){const text=document.createElement('div');const name=document.createElement('strong');name.textContent=b.name;const link=document.createElement('a');link.textContent='Directions';link.href=shopMapLinks(b).directions;link.target='_blank';link.rel='noreferrer';text.appendChild(name);text.appendChild(document.createElement('br'));text.appendChild(link);marker.bindPopup(text);}
    else{
     const choices=document.createElement('div');choices.className='directory-map-choices';
     const heading=document.createElement('strong');heading.textContent=count+' nearby businesses';choices.appendChild(heading);
     for(const entry of group){const button=document.createElement('button');button.type='button';button.textContent=entry.business.name;button.addEventListener('click',()=>select(entry.business.slug));choices.appendChild(button);}
     marker.bindPopup(choices,{maxWidth:300,autoPan:true});
    }
    marker.addTo(markers.current);marker.getElement()?.setAttribute('aria-label',label);
   }
  });
  return()=>{active=false;};
 },[businesses,ready,selected,mapFrame,mode]);
 return <section className={'specialist-map '+(mode==='location'?'directory-profile-map':'')} aria-label="Business map">
  <div ref={host} role="region" aria-label="Map of automotive businesses"/>
  {area&&mode==='finder'&&<button className="button outline map-search-area" disabled={area.radius>400} onClick={()=>{onArea?.(area.point,Math.max(1,area.radius));setArea(null);}}>{area.radius>400?'Zoom in to search this area':'Search this area'}</button>}
  {error&&<p role="status" className="map-warning">{error}</p>}
 </section>;
}
