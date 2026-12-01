# Interactive Workshop

The E34 and E30 Workshops share a Three.js viewer with separate vehicle references and catalog contexts. Open a panel, select a component, explore its catalog drawing, or choose a guided repair.

The standalone demo includes an original model and sample coolant-pump drawing for each series. Select **Sample coolant pump** to follow the component into the demo catalog.

## Explore

The viewer supports rotation, zoom, pan, camera presets, component search, isolation, body visibility and an expanded view. Supported doors, hood, trunk, glove box, sunroof and fuel flap have opening controls. Selecting an opening panel also retains its part information.

Choose **Orbit** to rotate around the current target, **Move** to drag the centre point sideways or vertically, or **Look** to turn from the current position. In Look mode, Forward, Back, Left, Right, Up and Down move the camera through the model. Tap for a small adjustment or hold to travel. **Fit view** brings the current assembly back into view.

Scroll or pinch zooms toward the current centre point in every mode. Change that point with **Move** and a drag, right-drag on desktop, or select a component and choose **Focus**. Pinching keeps the centre point fixed. Forward and Back are separate travel controls. With the model focused, W/A/S/D or the arrow keys move, Q/E lower or raise the camera, and Shift increases travel speed. Movement works inside, outside and underneath the vehicle. The Workshop, guided repairs, Build Studio and homepage models use the same camera controls.

Exploded views separate modeled assemblies and their components. Restoring the assembled view returns them to their installed positions. Wiring views provide harness isolation, sleeve separation and links to the matching electrical references.

## Repair

The 1991 E30 325i Coupe and 1995 E34 525i automatic sedan references include guided transmission, brake, suspension, cooling, driveshaft, differential, wheel-bearing, hub and air-filter jobs.

Start a job from Repair or its matching catalog position. The walkthrough shows access steps, removal and refit operations, tools and manual references. Available jobs depend on the selected reference and modeled parts. Technical specifications retain their source and hardware restrictions.

## Connected part references

A selected component can carry its part number, catalog position, reference model and revision between the scanner, catalog, written guide and 3D repair. Signed-in members can save an identification to a car and reopen it in My Garage.

Public share links keep the public reference details. Private account, vehicle and scan identifiers are excluded from sharing.

## Views and revisions

Model files are immutable and checked against their manifest hashes. Saved views and build projects resolve their recorded revision. Rendering runs when the view changes, and the viewer releases its graphics resources when closed.

Model fit and movement illustrate the repair. Confirm the installed hardware and applicable manual before using a procedure on a car.

See [model development](digital-twin-workshop.md), [catalog data](owned-catalog.md), and [local development](local-development-and-release.md).
