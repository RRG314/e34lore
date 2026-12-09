import images from "../data/vehicle-images.json";
import type { Series } from "../series/registry";

export function socialImageFor(series: Series) {
  const image = images[series];
  return { url: image.src, alt: image.alt };
}
export const socialImage = socialImageFor("e34");
