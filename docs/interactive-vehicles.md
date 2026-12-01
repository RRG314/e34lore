# Miniature vehicles

The **Drive** control in the top-left corner opens an optional miniature of a Workshop reference car. It is off until enabled. Play arms the controls; Esc, Park, a click into the page, loss of focus or a hidden tab releases them. Hide removes the renderer and leaves the small Drive button.

The page remains usable while the car is active. Search, forms, menus and dialogs retain their normal keyboard behavior. The scanner, account, administration and checkout pages park the miniature and do not load its renderer. Previously enabled cars return parked after document navigation; the settings panel stays closed.

## Driving between pages

Drive through a left or right screen edge to reach the neighboring main section: Home, Workshop, Parts & tools, Technical library, Community and Roadmap. Home’s left edge and Roadmap’s right edge are solid boundaries. “Switch pages with the car” turns horizontal navigation on or off independently of vertical scrolling. An edge label shows the destination as the car approaches. The selected chassis and account stay in place.

The next section's JavaScript is requested on approach. Crossing keeps the same car, keyboard and touch controls; physics pauses during the short page transition and resumes from the opposite edge. Only one page is mounted. Only the incoming page content animates; the car and live control buttons remain outside the animation. The car keeps its height, heading and velocity and enters partly beyond the opposite edge. Crossing requires the center to pass an additional one-fifth of the car’s length beyond the screen, leaving room to turn back. A load failure retains the current page and stops the car inside its edge.

Click or tap the page, or press Park, to use the page normally. Repair jobs, manual pages, catalog details and public discussions use their parent navigation section. Driving back reopens the last public page visited in that section. Workshop views and repair steps are retained in bounded memory for the current tab session; their models are disposed when leaving the page. Account pages, uploads, scanner sessions, new posts and saved Build projects are outside the driving route. Open dialogs and active saves block an edge crossing. Unsaved text or selected files require confirmation before leaving; clearing a draft or saving an autosaved inspection releases that warning. Ordinary links retain native document navigation. Browser Back and Forward restore driven sections and park the car without clearing account records.

## Vehicle selection and assets

`referencesForSeries` is the only source of eligible models. Selection can follow the current technical reference, the chassis default, or an explicitly retained My Garage car. A Garage configuration without an exact matching model is unavailable; another body style is never substituted automatically.

The native manifest supplies the component hierarchy, installed transforms, wheel positions, opening panels and hinge limits. The E30, E34 and E36 keep their different hood hinges and body configurations. Doors carry their glass, trim and attached components through the same hierarchy used by the Workshop. The enlarged parked view exposes panels, cabin, engine bay and luggage details. Part links open the corresponding full Workshop reference.

Saved Build Studio appearances reuse the existing paint/material bindings and wheel packages, including separate left and right wheel assets. Recognized Garage paint names, BMW paint codes and hex colors can supply paint when no saved Build is selected. Other changes to a real vehicle remain in My Garage; simulated damage never updates them.

Asset URLs, byte counts and SHA-256 hashes are checked against the pinned manifest. The miniature loads exterior, road-wheel and visible cabin nodes, then adds inspection details on request. Unused meshes and materials are removed from loaded source scenes; retained geometry uses compact copies. No separate generic car library or duplicated model pack is shipped. Original asset credits and licenses remain available in the controls.

## Views and rendering

| View | Representation |
| --- | --- |
| Paper | A transparent orthographic render of the actual selected vehicle, drawn on a 2D canvas. The sprite changes with panel state and damage. |
| 3D overhead | The native meshes under a fixed orthographic camera. |
| 3D fixed camera | The same meshes and ground coordinates under a stationary perspective camera. Depth changes projection rather than scaling a flat image. |

All views share one simulation, vehicle identity, obstacle layout, panel state and damage state. The enlarged parked inspection view is temporary. Returning to driving restores the selected driving camera.

The renderer schedules frames only while driving, animating a panel or fading an effect. Tab hiding pauses it. Paper mode does not render a 3D frame on every simulation step. Low graphics caps drawing at 30 fps and pixel ratio at 1; balanced graphics caps pixel ratio at 1.5 and adapts drawing to slower devices. Physics has its own fixed clock.

Tire marks use connected, smoothed paths rather than separate dashes. Their history is capped at 1,440 points across 32 contact runs and expires after 12 seconds. Burnouts deposit darker rubber at stationary tire contact patches; sliding tires leave connected paths. Both fade after contact ends, with at most 64 stationary patches and 1,440 path points. Tire smoke uses two small procedural soft-puff sprites, expands and drifts from the rear tires, and fades within 2.7 seconds. Emission follows wheelspin and slip, with fewer puffs on Low quality and a shared particle cap. Reduced motion and the effects switch disable both smoke and marks. Smoke, sparks and debris share a bounded pool of 96 particles. Fading uses elapsed time, so returning from a hidden tab does not revive old marks. Removing obstacles disposes their geometry and materials. Hiding the feature disposes source scenes, material copies, canvases, observers, input listeners, the WebGL context and audio.

## Handling

`physics.ts` implements a rear-drive planar bicycle model in metres and seconds. It runs at 120 fixed steps per second, with a bounded accumulator and no background catch-up. Front and rear slip angles feed smoothed, saturating lateral tire forces. Longitudinal force uses the available rear grip; braking, rear handbrake, drag and rolling resistance act separately. Additional steering lock below 7 m/s makes low-speed turns tighter; the existing steering limit remains above that speed. Weight transfer changes axle load, with visual pitch and roll. Optional assistance damps rotation, with extra damping while countersteering. It does not brake in corners, force a turn rate or set a prescribed sliding speed or path. Forward speed is bounded at 13 m/s. Throttle, rear grip and the handbrake determine sliding behavior; releasing throttle retains stopping behavior. Dry, wet and gravel settings change grip.

Wheelbase, wheel centres, tire radius and exterior bounds come from native geometry. Mass, drive force, grip, steering assistance and damage response are arcade tuning, not validated factory driving characteristics. This is a browsing feature, not a vehicle engineering simulator.

The collision solver uses three overlapping vehicle proxies plus proxies derived from open native panels. Fixed substeps prevent normal driving speeds from crossing thin barriers. Cones, tire stacks and cabinets can move; barriers and gate posts remain anchored. Ramps provide a bounded vertical launch and gravity response. Reset recovers a stuck car.

The car, marks, track and obstacles use document coordinates. Scrolling translates the camera without resetting the car position, heading or velocity. With page scrolling enabled, vertical collisions occur at the actual document ends. Browser-bar height changes preserve the car position in page coordinates.

Damage uses the native component regions: progressive offsets, paint scuffing, roughness changes and light failure. Repair restores the selected appearance and component transforms. Damage is cosmetic simulation state. It does not deform or overwrite authoritative model files. Full soft-body deformation, detachable body panels and a four-wheel suspension solver are not implemented.

### Research references

- [Rapier vehicle controller](https://rapier.rs/javascript3d/classes/DynamicRayCastVehicleController.html): evaluated for wheel raycasts and suspension. The current implementation avoids an additional physics runtime for this small planar environment.
- [NVIDIA PhysX vehicle documentation](https://nvidia-omniverse.github.io/PhysX/physx/5.6.1/docs/Vehicles.html): reference for slip, axle loads and combined tire-force limits. The miniature uses its own simplified solver.
- [Fixed-timestep integration](https://gafferongames.com/post/fix_your_timestep/): accumulator and bounded catch-up design.

## Controls

Keyboard controls support WASD, arrows or both, with Space for the handbrake. Holding accelerate and brake produces wheelspin. Reverse first brakes a moving car before engaging reverse. Held inputs clear on blur, visibility change, navigation and cancellation. When opposing steering keys overlap, the newest held direction takes priority. Touch pointers are tracked separately, so releasing an older finger does not cancel a newer steering input. The input source and keyboard mapping are fixed for each driving session. Orientation changes or a selected controller disconnect park the car rather than silently switching axes or devices. Late account preferences and saved appearances cannot replace an active driving session.

Touch controls use two groups of large buttons. A thumb can slide between steering directions without lifting. Holding throttle and sliding toward Handbrake adds the handbrake while keeping throttle applied. The separate handbrake button also supports an independent held contact. Pointer capture keeps each contact active across button edges; cancellation releases only that contact. Button groups suppress scrolling, text selection and long-press menus without blocking the rest of the page.

Phone tilt is enabled only by pressing Play with tilt selected. It requests browser motion permission where required and waits for a valid sensor sample. Holding the phone comfortably establishes the neutral position. Tilt steers; on-screen buttons control throttle, braking, reverse and the handbrake. Recenter resets calibration. Orientation changes park the car. Missing, denied or insecure sensor access starts touch controls with a short explanation. Permission-sheet focus changes are handled before arming controls; hiding the page or closing the feature cancels a pending permission request. Duplicate orientation notifications do not interrupt a drive, while an actual screen rotation parks the car. Sensor readings stay in the browser and stop when parked.

Tilt requires a secure context under the [Device Orientation specification](https://www.w3.org/TR/orientation-event/). An ordinary local Wi-Fi HTTP address can test touch controls but cannot establish working phone tilt. Physical sensor behavior needs testing on a phone over HTTPS. A resized desktop browser does not validate a phone's sensors.

Standard-mapped gamepads use the left stick, triggers, A handbrake and B brake. A connected controller must first be activated with one of its buttons. Controller identifiers are not recorded. Vehicle sound is synthesized locally and starts only after an explicit audio action; it defaults to muted.

## Layouts, achievements and privacy

Up to 16 obstacles can be placed, dragged, rotated and removed. Positions are stored as fractions of viewport size, not fixed screen pixels. The page starts without obstacles. Available objects include traffic cones, concrete Jersey barriers, orange barrels, tire stacks, parking gates and a wedge ramp. The three traffic models are licensed Sketchfab assets, loaded once per type when requested and shared by instances. Their provenance and changes are recorded in `data/driving/props.json` and displayed in Model credits. Their compressed files total 188,520 bytes; no model viewer from another site runs in the page. A loading obstacle has no collision until its model is ready.

Optional Oval and Club circuit overlays span the full document, from the top turn to the bottom turn. The course has textured asphalt, road-width edges, red-and-white curbs, a perpendicular checkered line, original tree and tire-wall scenery, and anchored corner collisions. Its geometry adapts to document height and viewport width. The track does not capture page clicks, enforce track limits or place obstacles across the driving lane. Place car at the start deliberately moves the parked car and view to the starting position. A tool cabinet unlocks after a part photo has been approved for the reference library.

Contribution rewards are computed on the server from existing reviewed records. Submitting a photo or listing is insufficient. Withdrawn photo permission revokes eligibility. Approved specialist listings and corrections have their own badge. Garage collection and completed-service milestones are labelled owner-recorded, separate from reviewed contributions.

Guests keep drift chains, clean distance and precision-parking results on their device. Members can enable driver progress to retain bounded session summaries with their account. Stationary wheelspin does not score as drifting. Parking requires a clean approach, alignment and two seconds stopped in a marked bay; a bay scores once per session. Driving reports have their own modest daily rewards and never count as approved technical contributions. There is no public leaderboard. Maintainers can record accepted model, repair-documentation and parts-correction pull requests using a public contributor username and the merged PR URL. This requires a current MFA-backed moderator session, records an audit event and prevents the same PR being credited to different people. Acceptance, authorship and contribution permissions are checked by the maintainer, not inferred from a submitted link. Credits can be withdrawn. This process does not merge code or publish application changes.

Device preferences and local challenges use account-scoped keys. Confirmed members can explicitly save preferences and layouts to their account through `driving_account`. Account settings use optimistic revisions to prevent silent overwrites. New devices can restore saved account preferences; existing device choices take priority until explicitly saved. Audio always returns muted.

The private preferences table has RLS enabled and no direct client grants. The RPC validates the current confirmed session, ownership of any Garage car or Build, field ranges, layout limits and collectible eligibility. It returns only the caller's settings and rewards. Clients cannot write reward grants. Deleting the account cascades to its driving settings. No frame-by-frame telemetry, sensor readings, gamepad identifiers or driving positions are sent while driving.

## Verification

`tests/driving.test.ts` covers fixed-step equivalence at 30/60/120 Hz, forward and reverse movement, braking and parking, steering and slip, high-speed collisions, viewport bounds, movable objects, bounded delayed frames, parking scoring and preference limits. Browser checks should also cover actual native models and panels, all views, keyboard focus, held touch cancellation, obstacle editing, damage/repair, effect expiry, account persistence and resource cleanup. Phone tilt, physical gamepads and audio perception require actual device testing.

## Installed browser app updates

The installed app uses the same application and account records as the website. Its identity, scope and start URL are unchanged. The service worker activates a new public offline shell without requiring reinstallation, removes only obsolete public-shell caches, and continues to fetch navigation from the network without caching private records. Returning online or bringing the app forward checks for an update, at most once per minute. A reload notice lets the member save work before refreshing the open document. E36 Workshop and maintenance are included in the installation shortcuts. Changes reach the live installed app only after the application is deployed; this local preview does not update an installation of the production site.


## Driver progress

Driver progress is optional and uses the existing member account. It is accessible from the driving menu, My Garage and account settings. One XP total covers all reference cars; miniature setups and driving totals are stored separately for each reference. Miniature changes do not edit Garage configurations, maintenance records or technical specifications.

| Activity | XP | Limit |
| --- | ---: | --- |
| Technical discovery | 10 | Once per supported chassis and subject; a visible reading period and a second technical interaction are required |
| VIN guide | 5 | Once |
| First Garage car, saved build or service schedule | 15 each | Once |
| Completed service | 10 | Three different jobs, at most one per day |
| Restoration update | 20 | Three published updates, at most one per day |
| Discussion participation | 10 | Once, after a substantive reply has remained visible for a day |
| Approved photo, parts/repair correction or business correction | 50 | Ten per category, at most two per day |
| Accepted model, repair or parts contribution | 100 | At most three per day |
| Drive 25 m / clean 80 m / drift chain 50 / park in a bay | 5 / 10 / 15 / 15 | Each milestone once per day |

Levels start at 0, 20, 60, 120, 220, 400, 700, 1,100 and 1,700 XP. Paint is available at 20 XP. Engine, tire, steering, differential and brake tuning follow at 60, 120, 220, 400 and 700 XP. A tool cabinet follows at 1,100 XP. Related discovery activities can unlock a setup earlier, so technical exploration and driving are alternative paths. All ordinary course objects, repairs, panels and driving controls are available immediately.

The tuning workbench has stock, drift and grip presets plus bounded power, tire grip, rear traction, differential locking, steering angle, response and brake-force controls. Every control changes the shared physics calculation. Stock preserves the underlying handling. Paint and supported wheel choices reuse Build Studio assets, with chassis-specific wheel lists. E36 currently retains its reference wheels. Suspension spring/damper simulation, new body accessories, transmission-ratio tuning and additional lighting geometry are not offered as working upgrades.

Three named obstacle layouts can be retained per member. Guest discovery transfers once, for at most three chassis. Account tuning uses revisions to prevent silent overwrites from another device. Account exports include progression and setups; account deletion cascades to all new private tables.

### Eligibility and storage

A private event ledger holds configured awards with unique member/activity/source keys. Repeated refreshes and repeat claims do not award XP. Existing review records provide contribution eligibility; withdrawn or removed sources revoke their XP on reconciliation. Removed rewards do not erase unrelated awards. Previously earned level items retain their original threshold when administrators rebalance the curve.

Browser driving and discovery reports are bounded self-reports, not proof of skill or reading. Short-lived activity tickets, elapsed-time checks, one-use completion, range checks, daily limits and lifetime limits constrain them. A client cannot choose its XP value or award itself a reviewed contribution. No continuous position or input stream is stored.

Tables are in the private schema with RLS and no direct browser grants. Authenticated RPCs validate a confirmed current session and expose only the caller's records. Configuration, corrections and aggregate reports require a current MFA-backed maintainer session and write to the existing audit log. A 16 MiB progression allocation stops new writes before this feature can grow without bound; the site and guest driving remain available.

### Management and reporting

`/manage/driving` edits activity rewards, goals, limits, ranks and supported item availability. New discovery missions can reuse an existing qualifying activity without rebuilding the application. Revocation and restoration use a public username and an existing award, with a recorded reason. The report shows participating members, returning-day activity, saved driving records, awards by activity and storage use, and supports printing. Existing daily analytics counters cover public driving activation, guest/member participation and customization without a user identity. These counts are feature-use indicators, not unique visitors or proof of learning. No browsing history is provided to sponsors.

Level and item notices use the existing private Garage notifications. Individual XP awards do not send email or push messages. Weekly rotations, shared courses, more challenge types and expanded suspension physics remain future work.
