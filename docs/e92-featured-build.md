# E92 335i featured build

The homepages include the custom BMW E92 335i as a **Featured car · Demo**, with a direct link to its own vehicle page. Each hero starts with its chassis reference, followed by the 2002 Turbo and the E92 before continuing through the chassis photos. Featured vehicles preserve the selected technical reference configuration. The E92 is a geometry demonstration, with no E30 fitment bindings or new E92 catalog, scanner class or repair library.

The viewer supports opening the hood, doors, glove box, sunroof and trunk, selecting and hiding components, isolation, camera focus, system and nested assembly separation, steering and full reassembly. Door glass, mirrors and cabin trim follow the doors; the inner tail lamps follow the trunk. **Featured modifications** opens the turbocharger, manifold, wastegate system, twin-disc clutch, bumpers and carbon trunk directly.

## Build evidence

[Forced Induction Motorsport’s customer page](https://www.fimotorsport.com/customer-builds/eddies-e92-335i) documents a DOC Race top-mount conversion, Precision 6466, twin wastegates, XClutch twin-disc clutch, M Sport bumpers and CSL-style carbon trunk. Eight photographs inform the metallic-gray finish, exposed carbon, mesh wheels, red leather cabin, tall manual shifter and engine-bay arrangement. Customer photographs, registration plates and VIN markings are not included in the model.

The [reference inventory](../data/digital-twin/e92-eddie-sources.json) separates documented details, photographic observations, supported inferences and unknown specifications. Model year, paint code, wheel brand and dimensions, internal engine modifications, transmission model, turbo revision and exact clutch specification are not established. The concealed mechanical geometry represents the applicable factory or manufacturer architecture; it is not a scan of the customer’s components.

The [component coverage record](../data/digital-twin/e92-eddie-coverage.json) lists assemblies, systems, evidence and delivery measurements. The model includes a six-cylinder N54 with 24 valves, direct injection and double VANOS, the single-turbo conversion, two external wastegates, twin-disc clutch, representative manual transmission, driveline, double-pivot front struts, five-link rear suspension, brakes, cooling, fuel, exhaust, cabin, HVAC and representative harnesses. Harness geometry does not establish circuit pinouts or exact installation routes.

## Geometry rights

The body derives from [BMW 3 Series Coupe by Mike Pan](https://blendswap.com/blend/2832). Its editable Blender file credits Mike Pan / mpan3; [Bielefeld University’s archive](https://gpu-heatmap.multimodal-interaction.org/) identifies the original as CC BY-SA 3.0. The current creator listing specifies CC BY-SA. The E92 adaptation is offered under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), to the extent applicable, with attribution and changes in the model’s `NOTICE.txt`. The source tire texture and other source image textures are excluded. Carbon and heat-blanket patterns are original procedural surfaces. Geometric lettering retains the MgOpen font notice.

The two suggested Sketchfab assets were reviewed but are not incorporated because their provenance was not established. No purchase is required for the selected body source. Manufacturer marks identify the reference and do not establish business approval. Official customer-build presentation and customer photographs require the relevant permission.

## Editable component geometry

The engine block, cylinder head, hollow cam cover and sump use native FreeCAD lofts, cores, bores and cuts. Transmission cases have separate hollow sections, drilled flanges and ribs. Blender supplies fitted coachwork and multi-section upholstery. The 2002 steel wheel centre uses a revolved dish with vent and wheel-bolt openings.

The shared authoring scripts are `tools/digital-twin/hero_castings.py` and `tools/digital-twin/hero_coachwork.py`, with cabin surfaces in `tools/digital-twin/hero_interiors.py`. `tools/prepare-hero-detail-sources.mjs` supplies the reviewed body surfaces for both vehicles used for trim fitting. Exported component meshes and their hashes are in `data/digital-twin/source-geometry/hero-details/`; their notice identifies each family’s license. The builders bind the named components to stable installed datums and reject unused or changed source meshes.

To regenerate those source meshes, run the casting script with FreeCAD’s Python, run the surface preparation script with Node.js, then run the coachwork script with Blender in background mode. Native FreeCAD documents and the Blender scene are written under the ignored `work/model-quality/` directory. Runtime rebuilds use the checked-in GLBs and do not require either desktop application.

## Authoring and delivery

`tools/build-e92-featured.mjs` combines the pinned editable body geometry with the original component modules. The builder validates stable identities, parents, sources, asset budgets and source hashes, then writes compressed GLBs, the manifest, release pin, coverage and notices. The shared hero reader loads only the selected vehicle and disposes its resources when it is replaced.

```sh
node --max-old-space-size=1024 tools/build-e92-featured.mjs
npx vitest run tests/e92-featured.test.ts tests/2002-turbo.test.ts --maxWorkers=1
```

Published asset revisions are immutable. A replacement for a published model requires a new revision.

## Featured cars and driving

Community → Featured cars opens a vehicle-specific Demo page with the shared Workshop viewer, photos and source credits. Public cover images are rendered from the licensed model. Reference photographs in a local presentation are not copied into production assets or member galleries.

**Drive this demo** selects the same native vehicle for miniature driving. Wheels use the installed model datums. Vehicle-specific mass, gearing and turbo response are arcade calibrations; the E92 customer’s power and exact gearing remain unconfirmed. Boost is a separate, temporary driving aid: hold B, the on-screen button or gamepad X, then release to recharge. Existing technical vehicle selections and account settings are unchanged by selecting a demo.
