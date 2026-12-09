import { seriesHref, seriesRoute, type Series } from "../series/registry";

export type DriveDirection = -1 | 1;
export type DrivePage = { label: string; href: string; section: string };
export type PageRoute = {
  path: string[];
  query: Record<string, string | undefined>;
  platformHome: boolean;
};

export function drivingSessionId() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (value) =>
    value.toString(16).padStart(8, "0"),
  ).join("");
}

/** The driving route follows the public main navigation, never account actions. */
export function drivingPages(series: Series): DrivePage[] {
  return [
    { label: "Home", href: "/", section: "" },
    {
      label: "Workshop",
      href: seriesHref("/workshop?mode=explore", series),
      section: "workshop",
    },
    {
      label: "Parts & tools",
      href: seriesHref("/parts/catalog", series),
      section: "parts",
    },
    {
      label: "Technical library",
      href: "/library?series=" + series,
      section: "library",
    },
    {
      label: "Community",
      href: "/community?series=" + series,
      section: "community",
    },
    { label: "Roadmap", href: "/roadmap", section: "roadmap" },
  ];
}

export function drivingPageIndex(route: PageRoute) {
  const section = route.path[0] || "";
  if (route.query.project || route.query.configuration_revision) return -1;
  if (section === "workshop") {
    if (["assets", "inspections"].includes(route.path[1])) return -1;
    if (route.query.mode === "build" && route.query.preview !== "1") return -1;
    return 1;
  }
  if (["parts", "diagnostics", "search"].includes(section)) return 2;
  if (
    [
      "library",
      "manual",
      "electrical",
      "repairs",
      "guides",
      "quick-reference",
      "encyclopedia",
      "resources",
      "models",
    ].includes(section)
  )
    return 3;
  if (["community", "garages", "builds", "specialists"].includes(section)) {
    if (
      route.path.some((part) =>
        ["new", "edit", "settings", "manage", "admin", "submissions"].includes(part),
      )
    )
      return -1;
    return 4;
  }
  if (!section || section === "vehicles" || section === "help") return 0;
  return section === "roadmap" ? 5 : -1;
}

export function adjacentDrivingPage(
  route: PageRoute,
  series: Series,
  direction: DriveDirection,
  visited?: ReadonlyMap<string, DrivePage>,
) {
  const pages = drivingPages(series),
    index = drivingPageIndex(route);
  const next = index < 0 ? null : pages[index + direction] || null;
  return next ? visited?.get(series + ":" + (index + direction)) || next : null;
}

export function drivingRoute(href: string): PageRoute {
  const url = new URL(href, "https://e34lore.com"),
    { path } = seriesRoute(url.pathname.split("/").filter(Boolean));
  return {
    path,
    query: Object.fromEntries(url.searchParams),
    platformHome: url.pathname === "/",
  };
}

/** Preserve the driving workspace only for ordinary, same-chassis public links. */
export function drivingNavigationPage(href: string, currentHref: string, series: Series): DrivePage | null {
  const current = new URL(currentHref), url = new URL(href, current);
  if (url.origin !== current.origin || url.username || url.password || url.hash) return null;
  const explicitSeries = /^\/(e30|e34|e36)(?:\/|$)/.exec(url.pathname)?.[1];
  if ((explicitSeries && explicitSeries !== series) ||
      (url.searchParams.has("series") && url.searchParams.get("series") !== series)) return null;
  const index = drivingPageIndex(drivingRoute(url.pathname + url.search));
  return index < 0 ? null : { ...drivingPages(series)[index], href: url.pathname + url.search };
}

/** Scroll positions can be clamped when the destination document is shorter. */
export function pageEntryY(viewportFraction: number, offset: number, height: number) {
  return offset + viewportFraction * height;
}

export const pageEdgeMargin = (carLength: number) => carLength * 0.2;

/** Leave some room to turn back after the center crosses the screen edge. */
export function crossedPageEdge(
  x: number,
  vx: number,
  width: number,
  carLength: number,
): DriveDirection | null {
  const edge = width / 2 + pageEdgeMargin(carLength);
  if (x > edge && vx > 0.3) return 1;
  if (x < -edge && vx < -0.3) return -1;
  return null;
}

/** Enter at the opposite edge, retaining the distance traveled past the exit. */
export function pageEntryX(
  x: number,
  width: number,
  carLength: number,
  side: DriveDirection,
) {
  return x - side * (width + 2 * pageEdgeMargin(carLength));
}
