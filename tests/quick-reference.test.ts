import { describe, expect, it } from "vitest";
import { emptyVehicle } from "../src/data/catalog";
import { filterFuses, findFuseNumber, fusePositions, listedFuseCount } from "../src/data/fuse-reference";
import { quickReferenceSearch, referenceModelForVehicle, serviceLocations } from "../src/data/quick-reference";
import { publicShareUrl } from "../src/domain/identity";
import {e36FuseDrawing,e36FusePositions,e36FuseCircuits,filterE36Fuses,e36ServiceLocations} from '../src/series/e36-quick-reference';
import {quickReferenceModelTopic} from '../src/data/quick-reference-model';
import {guidesForSeries} from '../src/repair/library';

describe("manual quick reference", () => {
  it('connects every E36 location to the model and valid E36 guides',()=>{
    const guides=new Set(guidesForSeries('e36').map(guide=>guide.slug));
    expect(new Set(e36ServiceLocations.map(point=>point.id)).size).toBe(e36ServiceLocations.length);
    expect(new Set(e36ServiceLocations.map(point=>point.group))).toEqual(new Set(['Engine bay','Cabin & luggage','Underbody']));
    for(const point of e36ServiceLocations){
      expect(quickReferenceModelTopic(point.id,'e36')).not.toBeNull();
      for(const link of point.links){
        if(link.href.startsWith('/guides/'))expect(guides.has(link.href.slice(8)),link.href).toBe(true);
        expect(link.href).not.toMatch(/(?:e30-|e34sys:|\?circuit=)/);
      }
    }
  });
  it('uses the E36 box arrangement without moving under-dash fuses into it',()=>{
    const physical=e36FuseDrawing.banks.flatMap(bank=>bank.numbers);
    expect(physical).toHaveLength(46);expect(new Set(physical).size).toBe(46);
    expect(physical.sort((a,b)=>a-b)).toEqual(Array.from({length:46},(_,i)=>i+1));
    expect(e36FusePositions.filter(fuse=>fuse.panel==='dash').map(fuse=>fuse.number)).toEqual([47,48]);
    expect(e36FusePositions.find(fuse=>fuse.number===48)?.amps).toBeNull();
    expect(e36FusePositions.find(fuse=>fuse.number===48)?.circuits).toContain('20 A');
    expect(e36FusePositions.find(fuse=>fuse.number===48)?.circuits).toContain('40 A');
    expect(e36FuseCircuits.find(c=>c.section==='6160.1')?.fuses).toEqual([36,44,45]);
    expect(e36FuseCircuits.every(c=>c.fuses.every(n=>e36FusePositions.some(f=>f.number===n)))).toBe(true);
  });
  it('finds E36 circuits by number and familiar names without guessing a new rating',()=>{
    expect(filterE36Fuses('F48')).toEqual([e36FusePositions[47]]);
    expect(filterE36Fuses('wiper').map(f=>f.number)).toEqual([36,44,45]);
    expect(filterE36Fuses('12v socket').map(f=>f.number)).toContain(32);
    expect(filterE36Fuses('cigarette lighter').map(f=>f.number)).toContain(32);
    expect(filterE36Fuses('rear demister').map(f=>f.number)).toEqual([6,23]);
    expect(filterE36Fuses('F99')).toEqual([]);
  });
  it("keeps documented, vacant and unlisted fuse positions distinct", () => {
    expect(listedFuseCount).toBe(44);
    expect(new Set(fusePositions.map((position) => position.number)).size).toBe(fusePositions.length);
    expect(findFuseNumber("Fuse #23")).toMatchObject({ number: 23, panel: "front", amps: 15, status: "listed" });
    expect(findFuseNumber("f8")).toMatchObject({ amps: null, status: "vacant" });
    expect(findFuseNumber("F33")).toMatchObject({ panel: "rear", amps: null, status: "unlisted" });
    expect(findFuseNumber("F55")).toMatchObject({ panel: "auxiliary", amps: null, status: "unlisted" });
    expect(filterFuses("F38")).toEqual([]);
  });

  it("finds common circuit terms and routes exact fuse searches", () => {
    expect(filterFuses("rear wiper").map((item) => item.number)).toEqual([37]);
    expect(filterFuses("12v socket").map((item) => item.number)).toContain(26);
    expect(filterFuses("cigarette lighter").map((item) => item.number)).toContain(26);
    expect(quickReferenceSearch("Fuse 23")[0]?.href).toBe("/quick-reference/fuses?fuse=23");
    expect(quickReferenceSearch("where is battery")[0]?.href).toBe("/quick-reference/locations?point=battery-rear");
    expect(quickReferenceSearch("coolant capacity")[0]?.href).toBe("/quick-reference/fluids");
  });

  it("uses a saved context only with a compatible U.S. engine and years", () => {
    const vehicle = { ...emptyVehicle, market: "USA", model: "525i", engine: "M50", year: "1992", body: "Touring" };
    expect(referenceModelForVehicle(vehicle)?.oil).toBe(5.75);
    expect(referenceModelForVehicle({ ...vehicle, market: "EUR" })).toBeUndefined();
    expect(referenceModelForVehicle({ ...vehicle, engine: "" })).toBeUndefined();
    expect(referenceModelForVehicle({ ...vehicle, year: "1991" })).toBeUndefined();
    expect(referenceModelForVehicle({ ...vehicle, year: "1993" })).toBeUndefined();
    expect(referenceModelForVehicle({ ...vehicle, model: "540i", engine: "M60", year: "1995", body: "Sedan" })?.coolant).toBe(12.5);
    expect(referenceModelForVehicle({ ...vehicle, engine: "M20", year: "1990", body: "Sedan" })).toMatchObject({ oil: null, coolant: null });
  });

  it("links public locations and fuse state without arbitrary query data", () => {
    expect(new Set(serviceLocations.map((point) => point.id)).size).toBe(serviceLocations.length);
    expect(publicShareUrl("/quick-reference/locations?point=washer-rear&token=private")).toBe(
      "https://e34lore.com/quick-reference/locations?point=washer-rear",
    );
    expect(publicShareUrl("/quick-reference/fuses?panel=front&fuse=23")).toBe(
      "https://e34lore.com/quick-reference/fuses?panel=front&fuse=23",
    );
    expect(publicShareUrl("/quick-reference/fluids?model=525i-m50#engine-oil")).toBe(
      "https://e34lore.com/quick-reference/fluids?model=525i-m50#engine-oil",
    );
  });
});
