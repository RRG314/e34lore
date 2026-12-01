import {partMedia} from '../servicing/part-media';
import {componentFamilies,photoNegativeFamilies} from './families';

/** Only explicitly licensed, reviewed category photographs enter the image index. */
export function recognitionPhotographs() {
  return partMedia.records.flatMap(row=>{
    if(row.kind!=='photograph'||row.scope!=='family'||row.recognition==='comparison-only')return [];
    const family=componentFamilies.find(f=>f.id===row.family);
    if(!family&&!photoNegativeFamilies.some(f=>f.id===row.family))throw Error('Unknown reference category: '+row.id);
    return [{...row,negative:family?!!family.negative:true}];
  });
}

export function recognitionCoverage() {
  const photos=recognitionPhotographs();
  const families=componentFamilies.filter(f=>!f.negative).map(f=>{
    const references=photos.filter(p=>p.family===f.id);
    return {id:f.id,name:f.name,photos:references.length,
      sourceObjects:new Set(references.map(p=>p.objectGroup||p.source)).size};
  });
  return {photos:photos.length,negativePhotos:photos.filter(p=>p.negative).length,
    coveredFamilies:families.filter(f=>f.photos>0).length,families,
    missingPhotographs:families.filter(f=>f.photos===0).map(f=>f.id),exactOemReferences:0};
}
