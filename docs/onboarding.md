# Help and guided tasks

Help is available in the header, footer and account page. `/help` lists feature guides and direct links. Nothing opens automatically on a first visit. Visitors can use every public reference without completing a guide or creating an account.

The guides use the existing Workshop, catalog, scanner, Build Studio, maintenance, diagnostics, community and miniature car. They introduce one task at a time. Closing, skipping and repeating a guide are supported. A skipped step is not marked complete.

## Interaction

The Help menu starts with model exploration, part-number lookup, photo identification and First Drive. Other tasks are under **More guided tasks**. Each guide has at most six steps.

Action steps advance when the application reports the relevant interaction. Reading steps use Continue. Show control scrolls to and focuses a usable control, then collapses the guide card. A guide pauses on unrelated pages. Unavailable controls remain skippable; they do not count as successful actions.

The card is non-modal so the page remains usable. Only the requested Help menu uses the shared modal dialog. The interface supports keyboard controls, visible focus, reduced motion and touch targets of at least 44 CSS pixels. Viewpoint controls and the searchable parts list provide alternatives to dragging a WebGL canvas.

First Drive uses the active miniature and its actual input bindings. It teaches movement, steering, reverse, the handbrake and parking. Page travel follows the user's saved preference during the lesson as well. A guide pauses on unrelated pages and can be resumed from Help. The advanced guide covers views, articulated panels, page travel, existing progression and hiding or repairing simulated damage. Completing a guide awards no separate points or currency.

## Records and sample assets

Opening a guide does not create a vehicle, installation, service record, discussion or build. Community practice stops at a draft; publication remains an explicit action in the normal editor. Maintenance uses the member's real selected car.

Build Studio has a temporary appearance preview. Only an explicit Save as a build creates an account project. Signing in from that preview can carry its appearance through the sign-in return within the same browser tab. It carries no owned-vehicle identifier or private build record.

The scanner's optional coolant-pump example uses the existing licensed photograph by Maly LOLek, [CC BY-SA 3.0](https://commons.wikimedia.org/wiki/File:Pompa_wody2.jpg). Attribution and its resized/re-encoded status appear next to the image. It runs through the normal recognition pipeline. This demonstration is not an independent accuracy evaluation, an OEM identification or evidence of vehicle fitment. A sample scan cannot be uploaded as an owner photo or saved to My Garage. Existing recoverable photos must be handled explicitly before replacing them with a sample.

## State and privacy

Guest progress stays in local storage. Active guide state uses session storage to survive document navigation within the tab. State is scoped separately for guests and each account. Guide definitions and progress are versioned per feature; changing one guide does not reset the others.

Confirmed members can synchronize preferences through `guidance_account`. The server derives ownership from the authenticated session. No owner ID is accepted in the payload. The private table has row-level security and no direct browser grants. Its narrow RPC validates a fixed guide registry, bounded step bitmasks, an overall payload limit and a storage budget. Reading does not create a row. Concurrent completed steps merge, and completed steps take precedence over skipped steps. Account deletion removes the associated preferences.

Guide state contains no VINs, photos, service details, discussion text or browsing history. If storage or synchronization is unavailable, the guide remains optional and usable on the device.

## Integration

`src/guidance/tasks.ts` defines the registry, public destinations, steps, target names and matching events. `GuidanceAccess` provides the small entry point and lazy-loads the controller. `Guidance` manages the chooser, progress, card and bounded target lookup. Presentation is in `guidance.css`; persistence and validation are in `state.ts` and the corresponding database migration.

Controls declare stable `data-guide` targets. Existing application events pass through `src/lib/feature-activity.ts`; action detection does not depend on analytics consent or a network response. Target lookup observes asynchronous rendering for at most ten seconds and disconnects after finding the control. Resize/scroll handlers and scheduled frames are removed on step, route or guide changes. There is no continuous tutorial animation loop.

To add a guide:

1. Register a fixed ID, version and real public destination. Do not route a practice guide into an existing private project.
2. Keep the sequence short. Declare a target, a fallback where needed, and either an actual event or an explicit reading step.
3. Emit success from the feature's existing action. Do not infer repair completion, correct fitment or successful identification from a click alone.
4. Update server validation and analytics identities together. Add focused contract and account-isolation checks.
5. Test the real controls on desktop and phone layouts, including delayed loading, missing references, skip, close and navigation.

## Measurement and research

The existing daily activity counters record guide starts, actual actions, reading acknowledgements, skips, closes and finishes. Consented journey analytics add fixed guide IDs, step numbers and capped elapsed durations. Elapsed time starts when a guide is chosen. Time to the first actual action is separate from opening the tutorial; skips and reading acknowledgements do not qualify. No new visitor identifier is introduced. Aggregate counters contain only an action category and chassis, including for private-page guides; no private URL is sent. They count an action at most once per document and cannot establish unique people or prove task success. Detailed journey collection retains its existing consent and public-page restrictions.

The design follows [NN/G contextual-help guidance](https://www.nngroup.com/articles/onboarding-tutorials/), [Apple onboarding guidance](https://developer.apple.com/design/human-interface-guidelines/onboarding) and [WCAG 2.2](https://www.w3.org/TR/WCAG22/). It favors optional practice using real controls over a compulsory tour. Automated functional checks are not a human usability study or an accessibility certification. Installed-device notification delivery, tilt permissions, real touch ergonomics and assistive-technology behavior require checks on those devices.
