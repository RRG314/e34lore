# Workshop models and component relationships

The Workshop connects a Three.js model to component identities, catalog positions, wiring references and repair information. E30 and E34 share the viewer and interaction code.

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

## Saved inspections and authoring

Workshop view preferences use revision-aware browser storage. Authenticated inspection sessions use the database's recorded configuration revision and ownership policies.

Source uploads and publication use staff permissions and the model review workflow. Contributor files remain separate from published model assets until review is complete.

See [Workshop behavior](public-workshop.md), [API and data](api-and-data.md), and [Build Studio](build-studio/architecture.md).
