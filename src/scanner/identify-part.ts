import type {RawImage} from '@huggingface/transformers';
import {centerSupportComparison,centerSupportShape} from './center-support-shape';
import {compareLicensedFamilies} from './licensed-family-comparison';
import {wholePartImage} from './whole-part-image';

/** The browser and offline evaluation use the same framing and decision rules. */
export async function comparePartImages(images:readonly RawImage[],references:unknown,
  encode:(image:RawImage)=>Promise<number[]>,progress:(view:number,total:number)=>void=()=>{}) {
  if(images.length<1||images.length>3)throw Error('Use one to three photos of the same part.');
  const shape=centerSupportComparison(images.map(centerSupportShape));
  if(shape)return shape;
  const vectors=[];
  for(const [i,image] of images.entries()){
    progress(i+1,images.length);
    vectors.push(await encode(await wholePartImage(image)));
  }
  return compareLicensedFamilies(vectors,references);
}
