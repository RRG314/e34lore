# Workshop models and component relationships

The Workshop connects a Three.js model to component identities, catalog positions, wiring references and repair information. E30, E34 and E36 share the viewer and interaction code.

## Model assets

A released reference has an immutable model identifier, revision, manifest and asset hashes. The loader verifies the files before displaying them. New geometry receives a new revision so saved views and builds can reopen the version they used.

The public reader is in [src/digital-twin/public](../src/digital-twin/public). Geometry generators are in [tools/geometry](../tools/geometry) and [tools/generations](../tools/generations).

## Selection and movement

Nodes describe individual parts, assemblies, systems and their parent relationships. Catalog bindings link selectable nodes to source positions. Panel definitions specify hinges and opening motion. Exploded views use the component hierarchy to separate assemblies and their members.

Guided repairs define access, ordered operations, selected parts, tools and manual links for a particular reference. Verify that hardware remains attached to its parent until the procedure removes it. Refit should restore the original installed positions.

Wiring views add source-linked harness routes to supported references. Check the reference revision and manual edition when extending routing or circuit details.

## Geometry and evidence

Store source dimensions, units, mounting faces and the applicable vehicle configuration with a model contribution. Validate both assembled and separated views. Dimensions inferred from a photograph should retain their uncertainty.

New vehicle namespaces use manifest version 2. Coordinates, bounds and transform translations use metres; convert CAD millimetres once during export. Every renderable node explicitly declares `exterior` and `paintSurface` as booleans. These flags control body visibility and paint eligibility independently of node names. Installed bounds are checked for inverted axes and obvious unit errors. These checks validate the file contract, not the dimensional accuracy of the part.

Packaged assets use a registered namespace and a content-hashed filename. Existing version 1 references remain supported so saved inspections can reopen their original geometry. Raw CAD masters and unlicensed reference documents belong outside the deployed asset directory.

Nominal seal generators and import tools are in [tools/digital-twin](../tools/digital-twin). Imported models need creator, license and source information. CAD and photogrammetry adapters require their corresponding external tools.

### CAD component masters

[The E36 coupe definition](../data/digital-twin/e36-325i-dimensions.json) separates published dimensions from reference-shaped construction parameters. Each published value cites its applicable source. An aftermarket equivalent's dimensions do not establish an OEM casting profile or VIN fitment.

With FreeCAD installed, generate its datums and component master with:

```sh
freecadcmd tools/generations/build-e36-325i-cad.py --pass --output work/e36/cad
```

The generator checks the disc solid and its published envelope, then writes a FreeCAD document, STEP master, millimetre STL and component receipt. The body envelope is a wire datum, not a substitute body model. Component-local geometry remains separate from installed mounting coordinates. Convert to metres during runtime export, and verify placement against the assembled reference before registering a release asset. Keep generated masters and downloaded reference material outside the public asset tree.

### Whole-vehicle authoring

[The E36 authoring definition](../data/digital-twin/e36-325i-authoring.json) assigns every existing component to a physical assembly and records the reconstruction sequence. It also distinguishes the source catalog's alternatives from the parts installed in one vehicle configuration.

Each physical piece needs a separate native CAD object. Keep the assembly identity when splitting a bundled model into child parts, so saved inspections, catalog links and repair operations continue to resolve. Repeated bolts, clips, bearings and other identical components may share a geometry master; every installed occurrence retains its own identity and transform.

The [E36 body structure](../data/digital-twin/e36-325i-structure.json) contains the cabin floor and tunnel, toe boards, front and rear bulkheads, parcel shelf, wheel housings, seat crossmembers, pillars and perimeter members. Each pressed piece has its own CAD identity; a complete catalog weldment is retained as a parent reference where no separate service number is established. Native sketches, lofts, pads, pockets, fillets and revolutions are built with `tools/generations/build-e36-325i-structure.py` and the shared `freecad_profiles.py` primitives. Paired components reuse a mirrored source.

Structural checks cover shared sections, samples along mating seams, the component contact graph and clearance to the current reference's rear tyre envelopes. The CAD document records the definition and generator checksums, so changing the source invalidates an older inspection. These photo-matched sources remain separate from the browser vehicle until the neighboring assemblies and interior have been reviewed. Sheet thicknesses, flange dimensions and unmeasured contours are construction parameters, not published manufacturing measurements. Passing these checks does not certify suspension travel, crash structure, a production body variant or manufacturing accuracy.

The [sport-seat and console definition](../data/digital-twin/e36-325i-seat-console.json) supplies native component sources for the front cushions, thigh supports, backrests, rear shells, head restraints, console shells, shifter surround, cup-holder insert and armrest. Build these with `tools/generations/build-e36-325i-seat-console.py` under the FreeCAD Python interpreter. Upholstery uses editable cubic section sketches and lofts; console pads and pockets have checks that their openings pass through the deck. Equipment and photo-shaped dimensions remain distinct from published measurements and ordering identities.

The [cockpit definition](../data/digital-twin/e36-325i-cockpit.json) supplies the dashboard moulding, instrument housing, face and lens, lower closing panels, column covers, four-spoke wheel and airbag, pedal arms and covers, centre-stack carrier and storage pocket. Generate these with `tools/generations/build-e36-325i-cockpit.py`. The dashboard openings follow the installed cluster and stack frames. Pedal slots clear the separate arms; console skirts follow the carpet on each side. The assembly parents retain their catalog and manual references when a physical child is selected or separated. Instrument lettering uses the bundled Helvetiker font under its included license; reference photographs are not bundled.

The browser exporter reads the checked CAD tessellation through `tools/geometry/native-cad-library.mjs`. Cabin and suspension adapters select the corresponding component library. The exporter verifies source checksums, converts millimetres once and reduces mesh density within a bounded geometric error. Mirrored components reverse triangle winding as well as coordinates. Existing component identities and folding-seat hierarchies remain intact. Controls and fascia use a shared rigid mounting frame for assembly placement and fit checks.

The [E36 suspension definition](../data/digital-twin/e36-325i-suspension.json) supplies separate front wishbone, strut housing, hollow strut tower, rear upper wishbone and rear lower arm masters. Generate them with `tools/generations/build-e36-325i-suspension.py`. The upper rear arm carries the spring platform; the lower arm has an open channel section. CAD and browser geometry share mounting coordinates, and the native checks cover arm-to-arm and lower-arm-to-spring clearance. These are catalog-shaped reference components: unpublished contours, thicknesses and mounting coordinates remain authoring dimensions.

Use sketches, lofts, revolves, sweeps, pockets and formed surfaces appropriate to the part. Preserve the editable construction and its dimensional evidence. A static B-rep, an imported body mesh and an editable CAD feature tree are different source states. Changing the file extension or converting triangles into a faceted solid does not provide a new dimensional or shape reference.

Build in dependency order: common datums and body structure; closures and glazing; complete cabin and luggage assemblies; engine and engine bay; transmission and driveline; chassis, brakes and wheels; fuel, exhaust and electrical equipment. Mounting datums, seal interfaces and panel profiles must be established before the adjoining components are accepted.

Inspect native CAD sources and produce the complete local inventory with:

```sh
freecadcmd tools/digital-twin/audit_cad_masters.py
python3 tools/digital-twin/audit_model_authoring.py
```

The inventory records every rendered instance and every source catalog row. It reports missing native masters, assembly ownership, exact-number associations and unresolved applicability. Generated reports and high-detail output remain in `work/e36/authoring/`.

Acceptance has separate checks for source geometry, shape against references, installed interfaces, articulation, removal/refit, catalog identity and service information. Review the assembled vehicle from both sides, front, rear, roof and underside, then inspect the cabin, footwells, under-dash areas, engine bay and trunk. Open panels and remove trim as part of that review. Bounding boxes, valid topology and render counts alone do not establish that a model looks or fits correctly.

Keep high-detail CAD separate from browser meshes. A complete vehicle requires assembly detail packs loaded when needed, shared geometry for repeated hardware and bounded visible detail. Increasing the resolution and node count of one initial vehicle asset is not the authoring strategy. Export and review one assembly at a time, preserve the comparison reference, and avoid full application builds for isolated geometry changes.

## Saved inspections and authoring

Workshop view preferences use revision-aware browser storage. Authenticated inspection sessions use the database's recorded configuration revision and ownership policies.

Source uploads and publication use staff permissions and the model review workflow. Contributor files remain separate from published model assets until review is complete.

See [Workshop behavior](public-workshop.md), [API and data](api-and-data.md), and [Build Studio](build-studio/architecture.md).
