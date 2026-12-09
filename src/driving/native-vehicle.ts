import * as T from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { boundedModelBytes } from "../graphics/bounded-model-bytes";
import { sha256Hex } from "../graphics/sha256";
import { assetSequence } from "./asset-sequence";
import {
  isExteriorNode,
  members,
  type ReferenceModel,
  type ReferenceNode,
} from "../digital-twin/public/model";
import {
  installedBounds,
  openingPose,
  openingTransformForNode,
} from "../digital-twin/public/layout";
import { appearanceRole, applyBuildMaterial } from "../build-studio/appearance";
import { splitPaintSurfaces } from "../build-studio/paint-surfaces";
import {
  defaultAppearance,
  type BuildAppearance,
} from "../build-studio/schema";
import { localWheelPackages } from "../build-studio/local-wheel-packages";
import wheelPackages from "../../data/build-studio/wheel-packages.json";
import type { CarState, VehicleDynamics } from "./physics";
import {demoDrivingProfiles} from './demo-profiles';
import {applyVehicleMaterials} from '../graphics/vehicle-materials';

const wheelPattern =
  /^(wheel:(front|rear)-(left|right)|e92:wheel:(front|rear)-(left|right)|e30assembly:(front|rear)-(left|right):wheel)$/;
export function nativeCapabilities(model: ReferenceModel) {
  const wheels = model.nodes.filter((n) => wheelPattern.test(n.id));
  const centers = wheels.map(n=>{
    const bounds=n.bounds?installedBounds(n):new T.Box3(),ids=members(model,n.id);
    if(!n.bounds)for(const child of model.nodes)if(ids.has(child.id)&&child.bounds)bounds.union(installedBounds(child));
    return{id:n.id,center:bounds.getCenter(new T.Vector3()),bounds};
  });
  const box = new T.Box3();
  model.nodes
    .filter((n) => isExteriorNode(n) && n.assetId)
    .forEach((n) => box.union(installedBounds(n)));
  if (box.isEmpty()) throw Error("This reference has no exterior to drive.");
  const size = box.getSize(new T.Vector3()),
    front = centers.filter((w) => w.id.includes("front")),
    rear = centers.filter((w) => w.id.includes("rear"));
  const wheelbase =
    front.length && rear.length
      ? Math.abs(front[0].center.x - rear[0].center.x)
      : 0;
  if (wheelbase < 2 || wheelbase > 3.5 || centers.length !== 4)
    throw Error(
      "This reference needs four separate road wheels before it can be driven.",
    );
  const series = model.id.split("-")[0];
  const profile=demoDrivingProfiles[model.id];
  // Relative arcade profiles; dimensions come from the pinned native geometry.
  const dynamics: VehicleDynamics = {
    wheelbase,
    length: size.x,
    width: Math.min(1.95, size.z),
    radius: Math.max(
      0.27,
      Math.min(0.38, centers[0].bounds.getSize(new T.Vector3()).y / 2),
    ),
    mass:profile?.mass??(series === "e30" ? 1220 : series === "e36" ? 1400 : 1520),
    force:profile?.force??(series === "e30" ? 7400 : 8100),
    ...(profile?{powertrain:profile.powertrain}:{}),
  };
  return { wheels: centers, panels: model.openingPanels || [], dynamics, box };
}
function primaryNode(n: ReferenceNode, wheelIds: Set<string>) {
  return (
    !!n.assetId &&
    !n.internal &&
    !n.behindTrim &&
    (isExteriorNode(n) || wheelIds.has(n.id) || !!n.cabinVisible)
  );
}
export class NativeVehicle {
  readonly root = new T.Group();
  readonly body = new T.Group();
  readonly capabilities;
  readonly parts = new Map<string, T.Group>();
  readonly open = new Map<string, number>();
  readonly targets = new Set<string>();
  readonly roots: T.Object3D[] = [];
  readonly loaded = new Set<string>();
  private ownedGeometry: T.BufferGeometry[] = [];
  private materials: T.Material[] = [];
  private wheelIds = new Set<string>();
  private panels = new Map<string, Set<string>>();
  private nodes = new Map<string, ReferenceNode>();
  private wheelParents = new Map<string, string>();
  private disposed = false;
  private gltfs = new Map<
    string,
    { scene: T.Group; materials: WeakMap<T.Material, number> }
  >();
  bytes = 0;
  triangles = 0;
  private wheelGeneration = 0;
  private lastDamage = "";
  private appearance = structuredClone(defaultAppearance);
  constructor(readonly model: ReferenceModel) {
    this.capabilities = nativeCapabilities(model);
    this.root.add(this.body);
    model.nodes.forEach((node) => this.nodes.set(node.id, node));
    for (const wheel of this.capabilities.wheels) {
      const ids = members(model, wheel.id);
      ids.forEach((id) => {
        this.wheelIds.add(id);
        this.wheelParents.set(id, wheel.id);
      });
    }
    for (const panel of this.capabilities.panels)
      this.panels.set(panel.id, members(model, panel.id));
  }
  async load(signal: AbortSignal) {
    await this.loadNodes(
      this.model.nodes.filter((n) => primaryNode(n, this.wheelIds)),
      signal,
    );
  }
  async detail(signal: AbortSignal) {
    const nodes = this.model.nodes.filter((n) => this.detailNode(n));
    await this.loadNodes(nodes, signal);
  }
  private async download(url: string, bytes: number, signal: AbortSignal) {
    const response = await fetch(url, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(25000)]),
    });
    if (!response.ok) throw Error("The vehicle could not load. Try again.");
    const buffer = await boundedModelBytes(response, bytes + 256);
    signal.throwIfAborted();
    return buffer;
  }
  private async asset(
    url: string,
    bytes: number,
    sha256: string,
    signal: AbortSignal,
    downloaded?: ArrayBuffer,
  ) {
    const buffer = downloaded ?? (await this.download(url, bytes, signal));
    if (buffer.byteLength !== bytes || (await sha256Hex(buffer)) !== sha256)
      throw Error("The vehicle file did not match its published version.");
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.parseAsync(buffer, "");
    applyVehicleMaterials(gltf.scene);
    gltf.scene.updateMatrixWorld(true);
    this.roots.push(gltf.scene);
    this.bytes += bytes;
    if (this.disposed || signal.aborted) {
      this.disposeRoot(gltf.scene);
      signal.throwIfAborted();
      throw Error("Vehicle loading stopped.");
    }
    return gltf;
  }
  private pruneAsset(gltf: GLTF, assetId: string) {
    const names = new Set(
      this.model.nodes
        .filter(
          (n) =>
            n.assetId === assetId &&
            (primaryNode(n, this.wheelIds) || this.detailNode(n)),
        )
        .flatMap((n) => n.meshNames),
    );
    const keep: T.Mesh[] = [],
      discard: T.Mesh[] = [],
      materials = new WeakMap<T.Material, number>();
    gltf.scene.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      let p: T.Object3D | null = o,
        wanted = false;
      while (p) {
        if (names.has(p.name)) {
          wanted = true;
          break;
        }
        p = p.parent;
      }
      (wanted ? keep : discard).push(o);
    });
    const geometries = new Map<T.BufferGeometry, T.BufferGeometry>(),
      keptMaterials = new Set<T.Material>(),
      textures = new Set<T.Texture>();
    for (const mesh of keep) {
      const old = mesh.geometry;
      if (!geometries.has(old)) geometries.set(old, old.clone());
      mesh.geometry = geometries.get(old)!;
      for (const m of Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material]) {
        materials.set(m, gltf.parser.associations.get(m)?.materials ?? -1);
        keptMaterials.add(m);
        Object.values(m).forEach((v) => {
          if (v instanceof T.Texture) textures.add(v);
        });
      }
    }
    const released = new Set<T.BufferGeometry>();
    for (const mesh of discard) {
      released.add(mesh.geometry);
      for (const m of Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material]) {
        if (keptMaterials.has(m)) continue;
        Object.values(m).forEach((v) => {
          if (v instanceof T.Texture && !textures.has(v)) v.dispose();
        });
        m.dispose();
      }
      mesh.removeFromParent();
    }
    geometries.forEach((_, geometry) => released.add(geometry));
    released.forEach((g) => g.dispose());
    return { scene: gltf.scene, materials };
  }
  private detailNode(n: ReferenceNode) {
    if (!n.assetId || n.internal || n.behindTrim) return false;
    const p = installedBounds(n).getCenter(new T.Vector3());
    return (
      /luggage|trunk|spare/.test(n.id) ||
      (p.x > 0.35 &&
        p.y > 0.35 &&
        n.systemIds.some((s) =>
          ["system:engine", "system:cooling"].includes(s),
        ))
    );
  }
  private async loadNodes(nodes: ReferenceNode[], signal: AbortSignal) {
    const assets = this.model.assets.filter((a) =>
      nodes.some((n) => n.assetId === a.id),
    );
    await assetSequence(
      assets,
      (asset, downloadSignal) =>
        this.gltfs.has(asset.id)
          ? Promise.resolve(undefined)
          : this.download(asset.url, asset.bytes, downloadSignal),
      async (asset, downloaded) => {
        signal.throwIfAborted();
        let gltf = this.gltfs.get(asset.id);
        if (!gltf) {
          const parsed = await this.asset(
            asset.url,
            asset.bytes,
            asset.sha256,
            signal,
            downloaded,
          );
          gltf = this.pruneAsset(parsed, asset.id);
          this.gltfs.set(asset.id, gltf);
        }
        const root = gltf.scene,
          materialIndices = gltf.materials;
        for (const node of nodes.filter(
          (n) => n.assetId === asset.id && !this.parts.has(n.id),
        )) {
          const wrapper = new T.Group();
          wrapper.name = node.id;
          wrapper.matrixAutoUpdate = false;
          root.traverse((o) => {
            if (!(o instanceof T.Mesh)) return;
            let p: T.Object3D | null = o,
              match = false;
            while (p) {
              if (node.meshNames.includes(p.name)) {
                match = true;
                break;
              }
              p = p.parent;
            }
            if (!match) return;
            const originals = (
              Array.isArray(o.material) ? o.material : [o.material]
            ) as T.Material[];
            const bindings = originals.map((mat) => ({
              assetId: asset.id,
              sha256: asset.sha256,
              nodeId: node.id,
              materialIndex: materialIndices.get(mat) ?? -1,
              name: mat.name,
            }));
            const clones = originals.map((mat, i) => {
              const clone = mat.clone();
              clone.userData = {
                source: mat,
                buildRole:
                  node.paintSurface && /Body|_Body_Paint/.test(mat.name)
                    ? "paint"
                    : appearanceRole(bindings[i]),
              };
              applyBuildMaterial(clone, this.appearance);
              return clone;
            });
            const surface = splitPaintSurfaces(o.geometry, clones, bindings);
            this.materials.push(...surface.materials);
            if (/lamp|light|indicator|turn.signal/i.test(node.id))
              wrapper.userData.lights = [
                ...(wrapper.userData.lights || []),
                ...surface.materials.filter((m) => "emissive" in m),
              ];
            if (surface.owned) this.ownedGeometry.push(surface.geometry);
            const mesh = new T.Mesh(
              surface.geometry,
              surface.materials.length === 1
                ? surface.materials[0]
                : surface.materials,
            );
            mesh.matrixAutoUpdate = false;
            mesh.matrix.copy(o.matrixWorld);
            mesh.userData.partId = node.id;
            wrapper.add(mesh);
            this.triangles +=
              (surface.geometry.index?.count ||
                surface.geometry.attributes.position?.count ||
                0) / 3;
          });
          if (wrapper.children.length) {
            wrapper.userData.installed = new T.Matrix4().fromArray(node.matrix);
            wrapper.userData.node = node;
            const center = installedBounds(node).getCenter(new T.Vector3());
            wrapper.userData.center = center;
            wrapper.userData.region =
              Math.abs(center.x) > 1.1
                ? center.x > 0
                  ? 0
                  : 1
                : center.z > 0
                  ? 2
                  : 3;
            this.parts.set(node.id, wrapper);
            (this.wheelIds.has(node.id) ? this.root : this.body).add(wrapper);
          }
        }
        this.loaded.add(asset.id);
      },
      signal,
    );
  }
  wheelRenderGroups() {
    return this.capabilities.wheels.map((wheel) => ({
      wheel,
      objects: [
        ...[...this.parts]
          .filter(
            ([id, part]) =>
              part.visible && this.wheelParents.get(id) === wheel.id,
          )
          .map(([, part]) => part),
        ...this.root.children.filter(
          (part) => part.visible && part.userData.replacementWheel === wheel.id,
        ),
      ],
    }));
  }
  async customize(appearance: BuildAppearance, signal: AbortSignal) {
    const sameWheels =
      this.appearance.wheels.packageId === appearance.wheels.packageId &&
      this.root.children.some((child) => child.userData.replacementWheel);
    this.appearance = structuredClone(appearance);
    for (const material of this.materials)
      applyBuildMaterial(material, this.appearance);
    if (sameWheels) return;
    const generation = ++this.wheelGeneration;
    this.root.children
      .filter((child) => child.userData.replacementWheel)
      .forEach((child) => {
        child.removeFromParent();
      });
    for (const [id, wrapper] of this.parts)
      if (this.wheelIds.has(id)) wrapper.visible = true;
    if (appearance.wheels.packageId === "reference") return;
    const chosen = [...localWheelPackages, ...wheelPackages].find(
      (w) => w.id === appearance.wheels.packageId,
    );
    if (!chosen)
      throw Error(
        "Those wheels are unavailable in this view. Select the reference wheels.",
      );
    const gltf = await this.asset(
      chosen.url,
      chosen.bytes,
      chosen.sha256,
      signal,
    );
    const right =
      "right" in chosen && chosen.right
        ? await this.asset(
            chosen.right.url,
            chosen.right.bytes,
            chosen.right.sha256,
            signal,
          )
        : gltf;
    if (generation !== this.wheelGeneration || this.disposed) return;
    for (const wheel of this.capabilities.wheels) {
      const replacement = new T.Group();
      replacement.userData.replacementWheel = wheel.id;
      const shape = new T.Group();
      shape.scale.setScalar(chosen.normalization);
      if (this.model.id.startsWith("e30-") && wheel.id.includes("left"))
        shape.rotation.y = Math.PI;
      (wheel.id.includes("right") ? right : gltf).scene.traverse((o) => {
        if (!(o instanceof T.Mesh)) return;
        const mats = (
          Array.isArray(o.material) ? o.material : [o.material]
        ).map((source: T.Material) => {
          const mat = source.clone();
          mat.userData = {
            source,
            buildRole:
              source.name === "original-alloy" ? "originalWheel" : null,
          };
          applyBuildMaterial(mat, appearance);
          this.materials.push(mat);
          return mat;
        });
        const mesh = new T.Mesh(o.geometry, mats.length === 1 ? mats[0] : mats);
        mesh.matrixAutoUpdate = false;
        mesh.matrix.copy(o.matrixWorld);
        shape.add(mesh);
      });
      replacement.add(shape);
      this.root.add(replacement);
      for (const [id, wrapper] of this.parts)
        if (this.wheelParents.get(id) === wheel.id) wrapper.visible = false;
    }
  }
  collisionProxies() {
    const poses = new Map(
      this.capabilities.panels.map((p) => [
        p.id,
        openingPose(p, this.open.get(p.id) || 0).transform,
      ]),
    );
    return this.capabilities.panels.flatMap((panel) => {
      const progress = this.open.get(panel.id) || 0,
        node = this.model.nodes.find((n) => n.id === panel.id);
      if (progress < 0.05 || !node || !isExteriorNode(node)) return [];
      const bounds = installedBounds(node).applyMatrix4(
        openingTransformForNode(node, this.nodes, poses) || new T.Matrix4(),
      );
      return [bounds.min.x, bounds.max.x].flatMap((x) =>
        [bounds.min.z, bounds.max.z].map((y) => ({ x, y, radius: 0.12 })),
      );
    });
  }
  panelFor(partId: string) {
    let node = this.nodes.get(partId);
    const seen = new Set<string>();
    while (node && !seen.has(node.id)) {
      seen.add(node.id);
      const panel = this.capabilities.panels.find((p) => p.id === node!.id);
      if (panel) return panel;
      node = node.parentId ? this.nodes.get(node.parentId) : undefined;
    }
    return this.capabilities.panels.find((p) =>
      this.panels.get(p.id)?.has(partId),
    );
  }
  toggle(id: string) {
    const panel = this.capabilities.panels.find((p) => p.id === id);
    if (!panel) return;
    if (this.targets.has(id)) {
      this.targets.delete(id);
      this.capabilities.panels
        .filter((p) => p.requires === id)
        .forEach((p) => this.targets.delete(p.id));
    } else {
      if (panel.requires) this.targets.add(panel.requires);
      this.targets.add(id);
    }
  }
  update(
    car: CarState,
    dt: number,
    lights: boolean,
    signals: "off" | "left" | "right" | "hazard",
    lightTime = car.time,
  ) {
    let animating = false;
    const damageKey = car.damage.join(",");
    if (damageKey !== this.lastDamage) {
      this.lastDamage = damageKey;
      for (const [id, part] of this.parts) {
        const dent = car.damage[part.userData.region] || 0;
        part.traverse((o) => {
          if (!(o instanceof T.Mesh)) return;
          for (const mat of Array.isArray(o.material)
            ? o.material
            : [o.material]) {
            applyBuildMaterial(mat, this.appearance);
            if (
              mat instanceof T.MeshStandardMaterial &&
              mat.userData.buildRole === "paint" &&
              dent > 0.02
            ) {
              mat.color.multiplyScalar(1 - dent * 0.16);
              mat.roughness = Math.min(1, mat.roughness + dent * 0.55);
            }
          }
        });
        if (/bumper/.test(id)) part.userData.bumperDamage = dent;
      }
    }
    for (const panel of this.capabilities.panels) {
      const before = this.open.get(panel.id) || 0,
        target = this.targets.has(panel.id) ? 1 : 0;
      const after =
        Math.abs(before - target) < 0.002
          ? target
          : before + (target - before) * Math.min(1, dt * 7);
      this.open.set(panel.id, after);
      if (after !== target) animating = true;
    }
    this.root.position.set(car.x, car.height, car.y);
    this.root.rotation.y = -car.yaw;
    this.body.rotation.set(car.roll, 0, car.pitch);
    this.body.position.y = -0.03 + this.appearance.rideHeight * 0.045 - car.compression;
    const openingPoses = new Map(
      this.capabilities.panels
        .filter((p) => (this.open.get(p.id) || 0) > 0)
        .map((p) => [p.id, openingPose(p, this.open.get(p.id) || 0).transform]),
    );
    const translation = new T.Matrix4(),
      reverseTranslation = new T.Matrix4(),
      rotation = new T.Matrix4();
    for (const [id, part] of this.parts) {
      part.matrix.copy(part.userData.installed);
      const wheelId = this.wheelParents.get(id);
      if (wheelId) {
        const wheel = this.capabilities.wheels.find((w) => w.id === wheelId)!;
        const center = wheel.center;
        rotation.makeRotationZ(
          -(wheel.id.includes("rear") ? car.rearWheel : car.wheel),
        );
        if (wheel.id.includes("front"))
          rotation.premultiply(new T.Matrix4().makeRotationY(-car.steer));
        const scale = new T.Matrix4().makeScale(
          this.appearance.wheels.scale,
          this.appearance.wheels.scale,
          this.appearance.wheels.scale * this.appearance.wheels.widthScale,
        );
        rotation.multiply(scale);
        translation.makeTranslation(center.x, center.y, center.z);
        reverseTranslation.makeTranslation(-center.x, -center.y, -center.z);
        part.matrix.premultiply(
          translation.clone().multiply(rotation).multiply(reverseTranslation),
        );
      }
      const opening = openingTransformForNode(
        part.userData.node,
        this.nodes,
        openingPoses,
      );
      if (opening) part.matrix.premultiply(opening);
      if (isExteriorNode(part.userData.node)) {
        const pos = part.userData.center as T.Vector3,
          dent = car.damage[part.userData.region];
        if (dent > 0.01 && /bumper|fender|quarter|door|hood|trunk/.test(id))
          part.matrix.premultiply(
            new T.Matrix4().makeTranslation(
              -Math.sign(pos.x) * dent * (id.includes("bumper") ? 0.16 : 0.045),
              -dent * 0.025,
              -Math.sign(pos.z) * dent * 0.04,
            ),
          );
      }
      part.matrixWorldNeedsUpdate = true;
      for (const material of (part.userData.lights || []) as T.Material[]) {
        const m = material as T.MeshStandardMaterial;
        if (!m.emissive || !/lamp|light|indicator|turn.signal/i.test(id))
          continue;
        const rear = /tail|brake|rear/.test(id),
          turn = /indicator|turn.signal/.test(id),
          side = /left/.test(id) ? "left" : "right";
        const blink =
          signals !== "off" &&
          (signals === "hazard" || signals === side) &&
          Math.floor(lightTime * 2.6) % 2 === 0;
        m.emissive.set(
          turn && blink
            ? "#ff9b13"
            : rear && car.braking > 0.1
              ? "#e02417"
              : lights
                ? rear
                  ? "#6d0802"
                  : "#fff4c3"
                : "#000000",
        );
        m.emissiveIntensity =
          car.damage[part.userData.region] > 0.65 ? 0 : 0.75;
      }
    }
    for (const child of this.root.children) {
      const wheel = this.capabilities.wheels.find(
        (w) => w.id === child.userData.replacementWheel,
      );
      if (!wheel) continue;
      child.position.copy(wheel.center);
      child.rotation.set(
        0,
        wheel.id.includes("front") ? -car.steer : 0,
        -(wheel.id.includes("rear") ? car.rearWheel : car.wheel),
      );
      child.scale.set(
        this.appearance.wheels.scale,
        this.appearance.wheels.scale,
        this.appearance.wheels.scale * this.appearance.wheels.widthScale,
      );
    }
    return animating;
  }
  private disposeRoot(root: T.Object3D) {
    const geometries = new Set<T.BufferGeometry>(),
      materials = new Set<T.Material>(),
      textures = new Set<T.Texture>();
    root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      geometries.add(o.geometry);
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        materials.add(m);
        Object.values(m).forEach((v) => {
          if (v instanceof T.Texture) textures.add(v);
        });
      }
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => {
      t.dispose();
      (t.source?.data as { close?: () => void })?.close?.();
    });
  }
  dispose() {
    this.disposed = true;
    this.wheelGeneration++;
    this.root.removeFromParent();
    this.roots.forEach((root) => this.disposeRoot(root));
    this.materials.forEach((m) => m.dispose());
    this.ownedGeometry.forEach((g) => g.dispose());
    this.parts.clear();
    this.gltfs.clear();
    this.roots.length = 0;
  }
}
