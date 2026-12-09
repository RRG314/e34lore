export type FeaturedPhoto={src:string;alt:string;credit:string;source:string};
/** Permission-cleared public photos can be added per vehicle. Local reference
 * photographs are supplied only by the development media provider. */
export const featuredPhotos:Readonly<Record<string,readonly FeaturedPhoto[]>>={};
