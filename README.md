# E34 Lore

A BMW workshop reference for the **E30, E34 and E36**. Explore the car, identify its parts, follow a repair and keep the work in My Garage.

[Open E34 Lore](https://e34lore.com/) · [Workshop](https://e34lore.com/workshop) · [Part Scanner](https://e34lore.com/scanner) · [Roadmap](https://e34lore.com/roadmap)

![E34 Lore homepage with the selected 525i, vehicle navigation and interactive model](docs/screenshots/home.jpg)

## The cars

| E30 · 3 Series | E34 · 5 Series | E36 · 3 Series |
| --- | --- | --- |
| ![Red E30 325i Coupe reference](public/assets/vehicles/e30-325i-reference.jpg) | ![White E34 525i Sedan reference](public/assets/vehicles/e34-525i-reference.jpg) | ![Black E36 325i Coupe reference](public/assets/vehicles/e36-325i-reference.jpg) |
| [Explore the E30](https://e34lore.com/e30) | [Explore the E34](https://e34lore.com/e34) | [Explore the E36](https://e34lore.com/e36) |
| 325i Coupe, manual and automatic references | 525i, 530i, 535i and 540i references | 1995 325i Coupe / US 325is and 318ti Compact, manual |

Catalog and manual coverage extends beyond the available 3D cars. The vehicle selector distinguishes models you can explore from those whose 3D reference is still coming.

## Inside the Workshop

Open the doors, hood, trunk, sunroof and other supported panels. Separate the car, isolate a system, or select an individual component to open its part information. Move the camera into the cabin, engine bay or underneath the car. Follow assembly breadcrumbs, separate one assembly at a time, and inspect catalog drawings beside the model. The component panel resizes on desktop and expands below the model on a phone.

| Exploded E30 | E36 with opening panels |
| --- | --- |
| ![E30 325i with body panels, glass and assemblies separated](docs/screenshots/e30-workshop.jpg) | ![E36 325i Coupe with the hood and a front door open](docs/screenshots/e36-panels.jpg) |

Selecting a part also lists its service procedures, access operations and other documented uses. Each result retains its written step and manual link.

**Repair** places the car above the job choices and takes the model beyond an exploded view. Supported jobs show what must come off first, then let you remove and refit the parts in sequence. Tools, torque values and manual links accompany the steps where the sources establish them. Jobs include brakes, suspension, driveline, cooling and transmission service; availability depends on the selected reference.

![525i automatic transmission pan and filter service, with the selected part, repair step and manual link](docs/screenshots/guided-repair.jpg)

## Find the part. Keep the work.

- **Part Scanner:** photograph one part from one or more angles, read its markings and compare likely matches. Open the catalog, model location or repair information, then save a confirmed identification to your car.
- **OEM catalog:** search BMW numbers and descriptions, browse numbered assemblies, and check source conditions, restrictions and replacement references.
- **Technical library:** quick service information, repair walkthroughs, manual locators, wiring diagrams and selectable harness routes.
- **My Garage:** one account for your cars, photos, scans, build plans, maintenance schedules and service history. Garage records and photos stay private unless you choose to publish something.
- **Community:** discussions, repair experiences, member garages and published builds. The specialist finder adds nearby workshops, maps, directions and shop reviews.
- **Maintenance:** record work and mileage, track upcoming service and choose reminder settings. Email and push delivery require the site's notification service to be enabled.
- **Miniature driving:** drive the reference car over the page with keyboard, touch or supported phone tilt. Try a course, place obstacles or drive between sections. Page switching is optional.
- **Help:** choose a short guide for a task, or open the same feature directly. No tutorial is required.

The [browser app](https://e34lore.com/app) installs from the website and uses the same account and Garage. It receives site updates without a separate app-store installation.

Scanner suggestions need comparison with the actual part and catalog. Vehicle references have different levels of detail; they are not a dimensional guarantee or a replacement for the procedure for your car.

## Contribute

[Report a bug or correction](https://github.com/RRG314/e34lore/issues/new/choose), share an original part photo, or propose a repair or model improvement. Code changes use the normal fork-and-pull-request workflow. You do not need collaborator access.

See [Contributing](CONTRIBUTING.md) for sources, licenses and large-file submissions. Maintainers review and merge changes; merging a contribution does not deploy the website. Report vulnerabilities through the [private security process](SECURITY.md).

## Run locally

Use Node.js 22.13 or later and Python 3.12 or later.

```sh
npm run install:ci
npm run dev -- --host 127.0.0.1
```

Open [the local site](http://127.0.0.1:5173/). The included demo works without credentials or a live database. Full vehicle assets, catalog imports and third-party documents have separate distribution terms. Account and saving workflows need a local backend; production credentials and member data are not included.

[Local setup and checks](docs/local-development-and-release.md) · [Feature inventory](docs/feature-inventory.md) · [Architecture and documentation](docs/README.md)

## License and credits

Original application code is licensed under [Apache 2.0](LICENSE). Models, photographs and other third-party material retain their own licenses: see [NOTICE](NOTICE), [third-party notices](public/THIRD-PARTY-NOTICES.txt) and [image credits](docs/screenshots/README.md).

E34 Lore is an independent enthusiast project, not affiliated with BMW AG.
