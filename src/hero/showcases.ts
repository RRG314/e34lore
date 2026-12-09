import turbo from '../../data/digital-twin/2002-turbo-reference.json';

/** Geometry demonstrations remain separate from supported reference platforms. */
export const heroShowcases = [{
  ...turbo,
  title: 'BMW 2002 Turbo',
  years: '1973–1975',
  description: 'M10 engine, KKK turbocharger and period Motorsport appearance.',
  href: '/?hero=e20-2002-turbo#hero-vehicles',
}] as const;
export type HeroShowcase = typeof heroShowcases[number];
export function heroShowcase(id: string | null | undefined) {
  return heroShowcases.find(vehicle => vehicle.id === id);
}
