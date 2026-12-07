# Interactive Workshop

The E30, E34 and E36 Workshops share one vehicle viewer and component workspace. Explore an assembly, inspect a source-catalog position, or follow an available repair without losing the selected vehicle and component.

The homepage keeps its complete-car exploded presentation. The Workshop adds closer inspection of systems, assemblies and individual parts. The standalone demo uses original sample models and coolant-pump drawings; the full catalog and vehicle assets are supplied separately.

## Find and inspect a component

Search by name, BMW number, assembly or an available repair. Common terms such as water pump/coolant pump, flex disc/guibo and control arm/wishbone share the same search vocabulary. Model matches, catalog records and guided repairs remain separate result groups. A symptom search can find a diagnostic reference; it does not confirm which component has failed.

Selecting a search result reveals the component, focuses the camera and opens a compact panel. The panel shows the name, source-listed number or ordering options, and source vehicle. Focus, Isolate, Hide, View diagram and an available repair sit beside the selection. **Expand details** opens specifications, tools, applicability conditions, catalog options, manual references and related service information. Community records load only when their section is opened.

The desktop panel can be resized by dragging its left edge or using its focused separator's arrow keys. On a phone, the panel sits below the model with its own scroll area. Expanding details or a drawing leaves the model usable above it.

**Orbit** rotates around the current target. **Move** shifts that target sideways or vertically. **Look** turns from the current position; its movement controls travel through the vehicle. Scroll and pinch zoom toward the current target. **Focus** and **Fit view** recover a useful view. Keyboard camera movement is available while the viewer has focus.

## Systems, assemblies and separation

The assembly breadcrumb follows the physical parent chain of the current component. Open a parent without resetting hidden parts or the separation of another assembly. The compact assembly list shows direct children, with more parts available on demand.

**Explode assembly** and the separation slider apply to the selected assembly, or the assembly being browsed. Several assemblies can remain separated independently; nested separation adds to its parent's authored movement. **Reassemble assembly** restores that group. **Reassemble car** restores every separation and closes opening panels. Source transforms are never rewritten.

**Isolate** temporarily shows the selected component and its modeled children. **Show in car** restores its vehicle location. **Restore hidden parts** changes visibility without discarding assembly separation. **Show all** restores the complete assembled inspection view.

Supported doors, hood, trunk, glove box, sunroof and fuel flap keep their opening controls and part information. Opening controls are available in the assembled view. Wiring views provide branch isolation, sleeve separation and the existing circuit references.

Inspection separation illustrates an assembly. It is not a removal order or proof that a part can travel along that path in a real car.

## Catalog diagrams and identity

The component panel displays the existing source drawing and its part positions. Selecting a callout or source row updates the modeled component where an explicit catalog binding exists. Selecting the model highlights its corresponding source position. A callout with alternatives retains each number, production restriction and equipment condition in the list; alternatives are not treated as interchangeable.

An ordering position can refer to an individual mesh, a containing assembly, a supplied-with item, a repair set or a reference. The panel identifies those distinctions. If there is no individual mesh, the catalog number, conditions and diagram remain available while the associated system is shown. No mesh or OEM identity is fabricated to fill that gap.

`ComponentContext` in `src/servicing/context.ts` carries existing part, position, assembly, catalog-context, node and immutable model identities. `workspace.ts` resolves those identities against the selected manifest. Changing car reference clears the previous component selection. A position from another source configuration cannot select a same-named mesh in the current car. With no part or assembly selected, Catalog mode opens the assembly chooser. Catalog adapters keep source hashes, quantities, restrictions and replacement records intact.

Explore, Catalog and Repair keep the same viewer mounted. Browser Back and Forward restore the requested component. Build Studio releases the inspection viewer before opening its own; returning restores a validated session snapshot, camera and supported repair step. Inspection state is scoped to the account, reference and model revision. It contains no Garage car, scan or photo records.

The scanner, standalone catalog, written guides and electrical library remain independently accessible. Their links carry the shared component context. Signed-in Garage saves retain their existing ownership rules. Public sharing strips private car and scan identifiers.

## Guided repairs

Available jobs depend on the exact reference revision and the geometry required by the procedure. The vehicle appears above the repair choices and job preparation. Choose a job below the viewer, use **View repair** from a component, or browse the full repair list. Access dependencies, preparation, tools, replacement parts, removal, installation and final checks stay with the authored procedure and its manual sources.

Repair progress uses the existing service-step transforms and access definitions, separately from free inspection separation. Explore can be used during a repair, then Repair resumes the same step. An unsupported assembly keeps its written guide or manual locator rather than receiving an invented sequence.

Tool sizes, torque values and production restrictions come from the linked source records. A generic manual locator is distinguishable from an authored guide. Model detail and catalog coverage do not certify dimensions or fitment; check the installed hardware and applicable manual before work.

## Loading and storage

Manifests and model files use immutable, hash-checked URLs. The reader retains up to four validated manifests. Catalog page and search caches are bounded to 24 and six entries. Broad assembly bindings keep their source-option count without fetching every parts list; opening an assembly loads its own positions. Drawings already embedded in a static catalog page need no database request. Earlier snapshots use their existing public drawing records only when the diagram is opened, with a bounded five-minute cache and a source-context filter.

The current four principal references contain 38 asset references, representing 37 unique model files and about 77 MiB of geometry in total. Shared bytes are reused by immutable URL. A car's declared geometry is about 17–24 MiB; the viewer loads the current car and optional systems rather than all vehicles together. No additional mesh or texture pack is required for these Workshop changes.

The renderer draws on changes and releases graphics resources when closed. Explore, Catalog and Repair do not create additional WebGL viewers or refetch the manifest on each mode change. Build and miniature driving use their existing representations; this interface does not make another copy of the full car for a selected part.

These changes require no database migration, account transfer or media move. Catalog and model coverage remain distinct. A catalog binding can cover an assembly with many ordering positions; it is not a count of exact OEM replicas.

## Coverage

The principal reference manifests declare the following geometry and catalog bindings. These counts describe the model data, not measured fidelity or verified fitment for every production car.

| Reference | Modeled nodes | Catalog bindings | Bindings marked as individual components |
| --- | ---: | ---: | ---: |
| E34 525i automatic | 1,274 | 1,270 | 846 |
| E30 325i manual | 1,219 | 1,219 | 825 |
| E36 325i Coupe manual | 1,373 | 1,373 | 444 |
| E36 318ti Compact manual | 1,322 | 1,322 | 286 |

An individual-component binding may still contain several production-specific ordering options. Assembly bindings, supplied-with parts and reference geometry make up the remaining coverage. Not every shape is dimension checked, every source position has its own mesh, or every repair topic has an interactive procedure. Exact coverage appears in the component's expanded details; the assembly catalog and source manual remain available where an individual model or authored procedure is missing.

## Interaction references

The Workshop uses established assembly and technical-catalog patterns:

- [Onshape exploded views](https://cad.onshape.com/help/Content/Assembly/exploded_views.htm): staged groups, independent transforms and return to installed positions.
- [Autodesk Inventor presentations](https://help.autodesk.com/cloudhelp/2026/ENU/Inventor-Help/files/GUID-D4F96206-7AFD-42FB-A471-E59B17566EE2.htm): separate model hierarchy, scenes and presentation changes.
- [SOLIDWORKS Composer selection](https://help.solidworks.com/2024/English/DSSWXComposerDoc/Cps1UserMap/cps-t-GettingStarted-ActorsHighlightSelect.htm): linked assembly-tree and viewport selection.
- [Cortona3D RapidCatalog](https://www.cortona3d.com/en/rapidcatalog): synchronized 3D, illustrations and parts-list positions.
- [partslink24 mobile](https://www.partslink24.com/partlink24mobile/index.html): vehicle-first catalog access on phone and desktop.

The implementation reuses E34 Lore's identifiers, viewer, diagrams and service data. It does not copy these products' interface assets or procedures.

See [architecture](architecture.md), [model development](digital-twin-workshop.md), [catalog data](owned-catalog.md) and [local development](local-development-and-release.md).
