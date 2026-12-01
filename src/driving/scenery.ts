import * as T from "three";
import type { Obstacle } from "./physics";
import type { TrackKind } from "./tracks";
export function trackDressing(
  kind: TrackKind,
  width: number,
  height: number,
  y: number,
): Obstacle[] {
  if (kind === "none") return [];
  const r = Math.max(2.8, Math.min(width * 0.5 - 3.6, height * 0.25 - 2.8)),
    top = y - height * 0.5 + 3.3 + r,
    bottom = y + height * 0.5 - 3.3 - r;
  const objects: Obstacle[] = [];
  for (const [end, center, sign] of [
    ["top", top, -1],
    ["bottom", bottom, 1],
  ] as const) {
    for (const [i, a] of (r < 7 ? [0.5] : [0.24, 0.5, 0.76]).entries()) {
      const angle = a * Math.PI,
        inside = Math.max(0.8, r - 4.1);
      objects.push({
        id: `course-tires-${end}-${i}`,
        kind: "barrier",
        x: Math.cos(angle) * inside,
        y: center + sign * Math.sin(angle) * inside,
        angle: sign * (angle + Math.PI / 2),
        vx: 0,
        vy: 0,
        anchored: true,
      });
    }
    for (const side of r < 7 ? [0] : [-1, 1])
      objects.push({
        id: `course-tree-${end}-${side}`,
        kind: "cabinet",
        x: side * Math.max(0.9, r * 0.24),
        y: center + sign * (r < 7 ? -1.4 : Math.max(0.7, r * 0.15)),
        angle: 0,
        vx: 0,
        vy: 0,
        anchored: true,
      });
  }
  return objects;
}
export function courseProp(tree: boolean, wall: boolean) {
  const group = new T.Group(),
    resources: (T.BufferGeometry | T.Material)[] = [];
  const material = (color: string, roughness = 0.9) => {
    const m = new T.MeshStandardMaterial({ color, roughness });
    resources.push(m);
    return m;
  };
  const mesh = (
    g: T.BufferGeometry,
    m: T.Material,
    x: number,
    y: number,
    z: number,
  ) => {
    resources.push(g);
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    group.add(o);
    return o;
  };
  if (tree) {
    mesh(
      new T.CylinderGeometry(0.13, 0.18, 1.4, 7),
      material("#756046"),
      0,
      0.7,
      0,
    );
    const leaves = [
      material("#4a7950"),
      material("#668a50"),
      material("#365e40"),
    ];
    for (const [i, [x, y, z, r]] of [
      [0, 1.8, 0, 0.9],
      [-0.55, 1.45, 0.15, 0.65],
      [0.5, 1.5, 0.15, 0.7],
      [0.05, 1.55, -0.55, 0.7],
      [0.1, 2.35, 0.05, 0.5],
    ].entries())
      mesh(new T.IcosahedronGeometry(r, 1), leaves[i % 3], x, y, z);
  } else {
    const rubber = material("#202b27"),
      band = material("#b9b9a2");
    const g = new T.TorusGeometry(0.28, 0.11, 7, 18);
    resources.push(g);
    for (let column = 0; column < (wall ? 5 : 1); column++)
      for (let row = 0; row < 3; row++) {
        const m = new T.Mesh(g, row === 1 ? band : rubber);
        m.rotation.x = Math.PI / 2;
        m.position.set((column - (wall ? 2 : 0)) * 0.72, 0.13 + row * 0.22, 0);
        group.add(m);
      }
  }
  group.userData.resources = resources;
  return group;
}
