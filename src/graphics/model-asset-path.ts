import platforms from "../../data/series/catalog-platforms.json";

const series = new Set(Object.values(platforms).map(platform => platform.id));
const legacyNamespaces = new Set(["e30", "e34"]);
const showcaseNamespaces = new Set(["e20", "e92"]);

export function minimumModelSchemaVersion(referenceId: string) {
  const namespace = referenceId.split("-")[0];
  return (showcaseNamespaces.has(namespace) || series.has(namespace) && !legacyNamespaces.has(namespace)) ? 2 : 1;
}

/** Packaged geometry and previews only; private uploads and external URLs use separate readers. */
export function isModelAssetPath(value: string, extension: "glb" | "png") {
  const match = /^\/models\/(e\d{2})-lore\/(r\d+|exterior-r1)\/([a-f0-9]{64})\.(glb|png)$/.exec(value);
  return !!match && (series.has(match[1]) || showcaseNamespaces.has(match[1])) && match[4] === extension &&
    (match[2] !== "exterior-r1" || match[1] === "e30");
}
