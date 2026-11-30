import { emptyVehicle, models } from "../data/catalog";
import e30Evidence from "../../data/series/e30-evidence.json";

type Model = { id: string; engines: readonly string[]; label: string; coverage: string };
type SeriesDefinition = {
  manufacturer: string;
  range: string;
  chassis: string;
  coverage: 'established' | 'focused';
  summary: string;
  referenceScope: string;
  image: { src: string; alt: string; caption: string; credit: string; creditUrl: string; license: string; licenseUrl: string };
  resources: { models: string; repairs: string; catalog: string; electrical: string; diagnostics: string };
  name: string;
  designation: string;
  grille: string;
  models: readonly Model[];
  years: readonly [number, number];
  bodies: readonly string[];
  reference: string;
  defaultModel?: { model: string; engine: string; body: string; year: string; transmission: string };
};

export const manufacturers: Record<string, { name: string; ranges: Record<string, string> }> = {
  bmw: { name: 'BMW', ranges: { '3-series': '3 Series', '5-series': '5 Series' } },
};

export const seriesDefinitions = {
  e34: {
    manufacturer: 'bmw', range: '5-series', chassis: 'E34', coverage: 'established',
    summary: 'Six- and eight-cylinder 5 Series references, with Sedan and Touring catalog coverage.',
    referenceScope: '525i automatic is the default 3D reference; additional engine, transmission and body references are selectable.',
    image: { src: '/assets/hero/e34-525i-touring-lazurblau-pierre-scheidegger-1920.jpg', alt: 'Blue BMW E34 525i Touring', caption: '525i Touring', credit: 'Pierre Scheidegger', creditUrl: 'https://commons.wikimedia.org/wiki/File:BMW_E34_Touring_Lazurblau_1993_1.jpg', license: 'CC BY 3.0', licenseUrl: 'https://creativecommons.org/licenses/by/3.0/' },
    resources: { models: '525i, 530i, 535i and 540i references', repairs: 'Authored procedures, guided 3D jobs and manual locators', catalog: 'Multiple model-year and body selections', electrical: 'Year-specific ETM links and illustrated harness routes', diagnostics: 'Cooling triage and symptom records' },
    name: "E34 Lore", designation: "BMW 5 Series", grille: "/brand/e34-grille.svg",
    models, years: [1987, 1996], bodies: ["Sedan", "Touring"],
    reference: "e34-525i-sedan-automatic",
  },
  e30: {
    manufacturer: 'bmw', range: '3-series', chassis: 'E30', coverage: 'established',
    summary: '3 Series service references, with coupe, saloon, Touring and convertible catalog sources.',
    referenceScope: 'The interactive model is the 325i Coupe, with manual and automatic references. Other body styles have catalog and manual coverage.',
    image: { src: '/assets/hero/e30-325i-sport.webp', alt: 'Red BMW E30 325i Sport coupe', caption: '325i Sport Coupe', credit: 'Calreyn88', creditUrl: 'https://commons.wikimedia.org/wiki/File:1991_BMW_325i_Sport.jpg', license: 'CC0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en' },
    resources: { models: '325i Coupe with manual and automatic references', repairs: 'Authored procedures, guided 3D jobs and factory manual links', catalog: 'Model, year and body selections retain source restrictions', electrical: 'ETM references and illustrated harness routes', diagnostics: 'E30 symptom checks and observation records' },
    name: "E30 Lore", designation: "BMW 3 Series", grille: "/brand/e30-grille.svg",
    models: e30Evidence.models.map(row => ({
      id: row.model, engines: row.engineFamilies, label: row.model,
      coverage: row.documentedProduction.from + "–" + row.documentedProduction.to,
    })),
    years: [1982, 1994], bodies: ["Sedan", "Coupe", "Touring", "Convertible", "Baur TC"],
    reference: "e30-325i-coupe-manual",
    defaultModel: { model: "325i", engine: "M20", body: "Coupe", year: "1991", transmission: "Manual" },
  },
  e36: {
    manufacturer: 'bmw', range: '3-series', chassis: 'E36', coverage: 'focused',
    summary: 'A focused 1995 US 325is Coupe reference with the M50TU engine and manual gearbox.',
    referenceScope: 'The current catalog, 3D model and authored jobs cover the 1995 325i Coupe / US 325is. Other E36 configurations are not represented yet.',
    image: { src: '/assets/vehicles/e36-325i-reference.jpg', alt: 'Black BMW E36 325i Coupe interactive model', caption: '325i Coupe · 3D reference', credit: 'Model: Ricy / E34 Lore contributors', creditUrl: 'https://sketchfab.com/3d-models/bmw-e36-coupe-d637326e3fb24c5d910825e714e30f8d', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' },
    resources: { models: '1995 325i Coupe / US 325is · manual', repairs: 'Selected guided service jobs; many other repairs link to factory procedures', catalog: '1995 US 325is Coupe source selection', electrical: '1995 ETM and illustrated harness routes', diagnostics: 'Symptom records linked to BMW service information' },
    name: "E36 Lore", designation: "BMW 3 Series", grille: "/brand/e36-grille.svg",
    models: [{ id: "325i", engines: ["M50TU"], label: "325i Coupe · US 325is", coverage: "1995 US coupe reference" }],
    years: [1990, 2000], bodies: ["Sedan", "Coupe", "Convertible", "Touring", "Compact"],
    reference: "e36-325i-coupe-manual",
    defaultModel: { model: "325i", engine: "M50TU", body: "Coupe", year: "1995", transmission: "Manual" },
  },
} satisfies Record<string, SeriesDefinition>;

export type Series = keyof typeof seriesDefinitions;
export const seriesIds = Object.keys(seriesDefinitions) as Series[];
export const defaultSeries: Series = "e34";
export const isSeries = (value: unknown): value is Series =>
  typeof value === "string" && Object.hasOwn(seriesDefinitions, value);
export const seriesHomeHref = (series: Series) => '/' + series;

/** A chassis change starts a fresh technical selection. Component and saved-job
 * identifiers belong to their original configuration and must not cross over. */
export function switchSeriesHref(pathname: string, search: string, target: Series) {
  const { path } = seriesRoute(pathname.split('/').filter(Boolean));
  const section = path[0];
  if (!section) return seriesHomeHref(target);
  if (!isTechnicalSection(section)) {
    const shared = new URL(pathname + search, 'https://e34lore.com');
    for (const key of ['vehicle','progress_vehicle','scan']) shared.searchParams.delete(key);
    shared.searchParams.set('series', target);
    return shared.pathname + shared.search + shared.hash;
  }
  if (section === 'search') {
    const q = new URLSearchParams(search).get('q');
    return seriesHref('/search' + (q ? '?q=' + encodeURIComponent(q) : ''), target);
  }
  if (section === 'parts') return seriesHref('/parts/catalog', target);
  if (section === 'guides') return seriesHref('/repairs', target);
  if (section === 'articles') return seriesHref('/resources', target);
  return seriesHref('/' + section, target);
}

const technical = new Set(["scanner", "encyclopedia", "repairs", "parts", "electrical", "workshop", "diagnostics", "resources", "search", "manual", "quick-reference", "models", "guides", "articles"]);

export const isTechnicalSection = (section: string) => technical.has(section);

export function seriesRoute(path: readonly string[]) {
  const prefix = path[0];
  const series = isSeries(prefix) ? prefix : defaultSeries;
  return { series, path: isSeries(prefix) ? path.slice(1) : [...path] };
}

export function seriesHref(href: string, series: Series) {
  if (series === defaultSeries || !href.startsWith("/") || href.startsWith("//")) return href;
  if (/^\/garage(?:[?#]|$)/.test(href)) {
    const garage = new URL(href, "https://e34lore.com");
    garage.searchParams.set("series", series);
    return garage.pathname + garage.search + garage.hash;
  }
  if (/^\/community(?:[/?#]|$)/.test(href)) {
    const community = new URL(href, 'https://e34lore.com');
    if (!isSeries(community.searchParams.get('series'))) community.searchParams.set('series',series);
    return community.pathname+community.search+community.hash;
  }
  const segment = href.split(/[/?#]/)[1];
  if (segment && !isTechnicalSection(segment)) return href;
  return "/" + series + (href === "/" ? "" : href);
}

export function modelKey(series: Series, model: string) {
  return series === defaultSeries ? model : series + "-" + model.toLowerCase();
}

export function seriesForModel(modelId: string): Series {
  const prefix = modelId.split("-")[0];
  return isSeries(prefix) ? prefix : defaultSeries;
}

export function displayModel(modelId: string) {
  const series = seriesForModel(modelId);
  return seriesDefinitions[series].models.find(m => modelKey(series, m.id) === modelId)?.id || modelId;
}

export function seriesDefaultVehicle(series: Series) {
  const definition: SeriesDefinition = seriesDefinitions[series];
  return { ...emptyVehicle, ...definition.defaultModel };
}

export const seriesYears = (series: Series) => {
  const [first, last] = seriesDefinitions[series].years;
  return Array.from({ length: last - first + 1 }, (_, i) => String(first + i));
};
