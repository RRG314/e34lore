import backend, { demoBackend } from "./backend";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Preview = { title: string; description: string };
function text(value: unknown, limit: number) {
  return typeof value === "string"
    ? value
        .replace(/[\u0000-\u001f]/g, " ")
        .trim()
        .slice(0, limit)
    : "";
}
/** Public projections only. No member session or private photographs enter metadata. */
export async function publicContentMetadata(
  path: readonly string[],
  request: typeof fetch = fetch,
): Promise<Preview | null | undefined> {
  let table = "",
    params: Record<string, string> = {};
  if (
    path[0] === "community" &&
    uuid.test(path[1] || "") &&
    path.length === 2
  ) {
    table = "threads";
    params = { id: "eq." + path[1], hidden: "eq.false", select: "title,body" };
  }
  if (path[0] === "builds" && uuid.test(path[1] || "") && path.length === 2) {
    table = "build_publications";
    params = {
      id: "eq." + path[1],
      published: "eq.true",
      hidden: "eq.false",
      select: "snapshot",
    };
  }
  if (
    path[0] === "garages" &&
    uuid.test(path[1] || "") &&
    uuid.test(path[2] || "") &&
    path.length === 3
  ) {
    table = "garage_showcases";
    params = {
      user_id: "eq." + path[1],
      id: "eq." + path[2],
      published: "eq.true",
      hidden: "eq.false",
      select: "title,story",
    };
  }
  if (!table) return undefined;
  if (demoBackend) return null;
  try {
    const response = await request(
      backend.url +
        "/rest/v1/" +
        table +
        "?" +
        new URLSearchParams({ ...params, limit: "1" }),
      {
        headers: { apikey: backend.publishableKey },
        credentials: "omit",
        cache: "no-store",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(1500),
      },
    );
    if (!response.ok) return null;
    const rows: unknown = await response.json();
    if (!Array.isArray(rows) || !rows[0] || typeof rows[0] !== "object")
      return null;
    const row = rows[0],
      source = table === "build_publications" ? row.snapshot : row;
    if (!source || typeof source !== "object") return null;
    const title = text(source.title, 180);
    return title
      ? {
          title,
          description:
            text(source.description || source.story || source.body, 300) ||
            "A public owner contribution on E34 Lore.",
        }
      : null;
  } catch {
    return null;
  }
}
