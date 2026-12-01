export type TrackKind = "none" | "oval" | "circuit";
export function trackPath(
  kind: TrackKind,
  width: number,
  height: number,
  y = 0,
) {
  if (kind === "none") return [];
  const radius = Math.max(
    2.8,
    Math.min(width * 0.5 - 3.6, height * 0.25 - 2.8),
  );
  const top = y - height * 0.5 + 3.3 + radius,
    bottom = y + height * 0.5 - 3.3 - radius;
  const points: { x: number; y: number }[] = [];
  for (let i = 0; i <= 64; i++) {
    const u = i / 64;
    points.push({
      x:
        radius +
        (kind === "circuit"
          ? -(0.5 + 0.5 * Math.sin(u * Math.PI * 4)) *
            Math.sin(u * Math.PI) ** 2 *
            radius *
            0.24
          : 0),
      y: top + (bottom - top) * u,
    });
  }
  for (let i = 1; i <= 32; i++) {
    const a = (i / 32) * Math.PI;
    points.push({ x: Math.cos(a) * radius, y: bottom + Math.sin(a) * radius });
  }
  for (let i = 1; i <= 64; i++) {
    const u = i / 64;
    points.push({
      x:
        -radius +
        (kind === "circuit"
          ? (0.5 + 0.5 * Math.sin(u * Math.PI * 4)) *
            Math.sin(u * Math.PI) ** 2 *
            radius *
            0.24
          : 0),
      y: bottom - (bottom - top) * u,
    });
  }
  for (let i = 1; i <= 32; i++) {
    const a = Math.PI + (i / 32) * Math.PI;
    points.push({ x: Math.cos(a) * radius, y: top + Math.sin(a) * radius });
  }
  return points;
}
