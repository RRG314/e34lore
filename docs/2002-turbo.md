# BMW 2002 Turbo hero vehicle

The homepage’s **Classic demonstration** selection opens a 1974 BMW 2002 Turbo in white with Motorsport stripes. It uses the same Three.js reader, component selection, opening-panel transforms and explosion layout as the Workshop cars.

Use **Assembly** to inspect a system or a nested assembly. The separation slider opens its individual components. **Explode assembly in car** keeps the rest of the vehicle assembled. Selecting a component exposes its name, geometry evidence, source links, focus and isolation controls. Reassemble restores the complete vehicle. Hood, both doors and trunk open independently; glazing and trim follow their panel. Steering turns the front wheels, hubs, brake assemblies, knuckles and steering wheel.

This vehicle is a geometry demonstration. It does not add a 2002 catalog, repair library, scanner class or Garage configuration, and selecting it does not change a member’s reference vehicle.

## Geometry and sources

The [source record](../data/digital-twin/2002-turbo-sources.json) identifies period BMW publications, the FIA homologation record and the reviewed body asset. [Component coverage](../data/digital-twin/2002-turbo-coverage.json) lists every selectable part, its parent and its evidence basis. The released manifest contains the complete hierarchy and installed transforms.

The body is adapted from **BMW 2002ti by Kemal Çolak**, offered under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The artist’s source page and downloaded license agree. Archive naming and construction were reviewed for provenance; this does not independently establish authorship. The other suggested Turbo asset was excluded because its origin could not be established.

E34 Lore supplies the Turbo exterior changes, mechanical assemblies, interior, livery and articulation. The geometry includes the four-cylinder M10, eight-valve head, Kugelfischer injection, KKK turbo internals, four-speed manual and clutch, final drive, steering-box linkage, suspension, front discs, rear drums, cooling, fuel, exhaust, cabin, heater and representative harness branches. Geometry and embedded lettering retain the notices in `public/models/e20-lore/r1/NOTICE.txt`.

Published envelope, track, tire, bore, stroke and brake dimensions constrain the model. Castings, panel curvature, fastener locations, clearances and routing are reconstructed. Steering is a visual articulation, not a validated suspension-kinematics simulation. There are no verified individual circuits or pinouts. The car does not represent a particular business’s vehicle or imply endorsement.

## Rebuilding

Download the reviewed glTF archive from the [creator’s model page](https://sketchfab.com/3d-models/bmw-2002ti-be22631374fd4cf086be3a6271cb6838). Keep `scene.gltf`, `scene.bin` and `license.txt` together in an untracked source directory. The builder checks their recorded hashes and license before reading geometry.

```sh
node --max-old-space-size=1024 tools/build-2002-turbo.mjs /path/to/source-directory
npx vitest run tests/2002-turbo.test.ts --maxWorkers=1
```

The builder writes two compressed GLBs, a hash-pinned manifest, the release pin, coverage record and notices. It preserves selectable components and uses no image textures. Hero loading requests only the selected vehicle. Leaving it disposes the renderer and GPU resources. Published revisions must remain immutable; create a new revision when replacing a published vehicle.
