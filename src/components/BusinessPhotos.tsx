/* eslint-disable @next/next/no-img-element -- Credited business photographs use public sources and the source CDN's responsive sizes. */
import { Maximize2 } from 'lucide-react';
import { businessGallerySchema, businessPhotoSources, safeBusinessUrl, safePhoto, type BusinessProfile } from '../domain/specialist-directory';
import { featuredDemo } from '../hero/featured-cars';
import { DocumentLink } from './DocumentLink';
import { db } from './context';
import { useKeyedResource } from '../hooks/use-keyed-resource';

export function BusinessPhotos({ business }: { business: BusinessProfile }) {
  const gallery = useKeyedResource(business.slug+':'+business.updated_at, async signal => {
    const {data,error}=await db.rpc('specialist_gallery',{target_slug:business.slug}).abortSignal(signal);
    if(error)throw error;
    return businessGallerySchema.parse(data);
  },{timeoutMs:8000,failureMessage:'More photos could not load.'});
  const photos = (gallery.data ?? business.details.photos).filter(photo => safePhoto(photo.url));
  if (!photos.length) return null;
  return <section className="directory-workshop-gallery" aria-label="Workshop photographs">
    <h2>From the workshop</h2>
    <div className="directory-photos">
      {photos.map(photo => {
        const model = photo.model_reference ? featuredDemo(photo.model_reference) : undefined;
        const source = safeBusinessUrl(photo.source);
        return <figure key={photo.url}>
          <a className="directory-photo-original" href={safePhoto(photo.url)} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" aria-label={'Open full-size photo: '+(photo.caption || business.name)}>
            <img {...businessPhotoSources(photo.url)} alt={photo.caption || 'Customer work at '+business.name} loading="lazy" decoding="async" referrerPolicy="no-referrer" width={750} height={562}/>
            <span><Maximize2 size={14}/>Full size</span>
          </a>
          <figcaption>
            {photo.caption && <strong>{photo.caption}</strong>}
            <span>{photo.credit}</span>
            <div className="directory-photo-links">
              {source && <a href={source} target="_blank" rel="noopener noreferrer">Photo source</a>}
              {model && <DocumentLink href={model.model.detailHref}>{model.title.replace('Custom BMW ', '')} · 3D reference</DocumentLink>}
            </div>
          </figcaption>
        </figure>;
      })}
    </div>
    {gallery.error && <p role="status">{gallery.error} <button className="text-link" onClick={gallery.retry}>Try again</button></p>}
  </section>;
}
