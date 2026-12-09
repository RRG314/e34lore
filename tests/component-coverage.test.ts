import { releasePublic } from './release-content';
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import release from "../data/digital-twin/525i-automatic-reference.json";
import { parseReference } from "../src/digital-twin/public/model";
import { componentCoverage } from "../src/servicing/component-coverage";
const model=parseReference(JSON.parse(readFileSync(releasePublic +release.manifestUrl,"utf8")));
describe("mechanical reference coverage",()=>{
  it('distinguishes a chapter index from an actual manual page',()=>{
    const node=model.nodes.find(node=>node.id==='m50:oil-filter-element')!;
    const binding=model.catalog!.bindings[node.id];
    const link={chapter:'020',page:0,pdf:0,printed:'chapter index',title:'Maintenance program · chapter',href:'/manual/020',guides:[]};
    expect(componentCoverage(node,{...binding,manual:[link]}).specificManualReferences).toBe(0);
    expect(componentCoverage(node,{...binding,manual:[link]}).generalManualReferences).toBe(1);
    expect(componentCoverage(node,{...binding,manual:[{...link,page:9,pdf:31,printed:'020-9',title:'Oil and filter change',href:'/manual/020?page=9'}]}).specificManualReferences).toBe(1);
  });
  it("distinguishes generic diagnostics from a specific procedure or authored repair",()=>{
    const node=model.nodes.find(node=>node.id==="m50:rod-bolt:1:-1")!;
    const coverage=componentCoverage(node,model.catalog!.bindings[node.id]);
    expect(coverage.geometry).toBe(true);expect(coverage.generalManualReferences).toBeGreaterThan(0);
    expect(coverage.specificManualReferences).toBe(0);expect(coverage.authoredRepairGuides).toBe(0);expect(coverage.dimensionallyVerified).toBe(false);
  });
  it("limits the outer-envelope check to its exact model revision and asset",()=>{
    const node=model.nodes.find(node=>node.id==="m50:oil-filter-element")!,binding=model.catalog!.bindings[node.id],asset=model.assets.find(asset=>asset.id===node.assetId)!;
    const correct={id:model.id,revision:model.revision,assetSha256:asset.sha256};
    expect(componentCoverage(node,binding,correct).outerEnvelope?.kind).toBe("outer-envelope-only");
    expect(componentCoverage(node,binding,{...correct,revision:14}).outerEnvelope).toBeNull();
    expect(componentCoverage(node,binding,{...correct,assetSha256:"0".repeat(64)}).outerEnvelope).toBeNull();
    expect(componentCoverage(node,binding,correct).dimensionallyVerified).toBe(false);
  });
});
