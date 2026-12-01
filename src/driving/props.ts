import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { boundedModelBytes } from "../graphics/bounded-model-bytes";
import { sha256Hex } from "../graphics/sha256";
import records from "../../data/driving/props.json";
import { obstacleShape, type ObstacleKind } from "./physics";
export const propCredits = records;
export class DrivingProps {
  private models = new Map<string, T.Group>();
  private pending = new Set<string>();
  private failedKinds = new Set<string>();
  private controller = new AbortController();
  constructor(
    private changed: () => void,
    private failed: () => void,
  ) {}
  supports(kind: ObstacleKind) {
    return records.some((p) => p.kind === kind);
  }
  ready(kind: ObstacleKind) {
    return this.models.has(kind);
  }
  retry() {
    this.failedKinds.clear();
  }
  status() {
    return { pending: [...this.pending], loaded: [...this.models.keys()] };
  }
  instance(kind: ObstacleKind) {
    const existing = this.models.get(kind);
    if (existing) return existing.clone(true);
    const record = records.find((p) => p.kind === kind);
    if (!record || this.pending.has(kind) || this.failedKinds.has(kind))
      return null;
    this.pending.add(kind);
    void (async () => {
      const response = await fetch(record.file, {
        signal: AbortSignal.any([
          this.controller.signal,
          AbortSignal.timeout(15000),
        ]),
      });
      if (!response.ok) throw Error("Obstacle unavailable");
      const bytes = await boundedModelBytes(response, record.bytes);
      if (
        bytes.byteLength !== record.bytes ||
        (await sha256Hex(bytes)) !== record.sha256
      )
        throw Error("Obstacle version mismatch");
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      const gltf = await loader.parseAsync(bytes, "");
      const root = gltf.scene;
      root.traverse((object) => {
        if (object instanceof T.Mesh) {
          const materials = Array.isArray(object.material)
            ? object.material
            : [object.material];
          for (const material of materials)
            if (material instanceof T.MeshStandardMaterial) {
              if (kind === "barrier") {
                material.color.set("#7a827d");
                material.roughness = 0.92;
                material.metalness = 0;
              }
              if (kind === "barrel") {
                material.onBeforeCompile = (shader) => {
                  shader.fragmentShader = shader.fragmentShader.replace(
                    "#include <map_fragment>",
                    "#include <map_fragment>\nif(diffuseColor.r>max(diffuseColor.g,diffuseColor.b)*1.4+.02)diffuseColor.rgb=vec3(diffuseColor.r,diffuseColor.r*.20,diffuseColor.r*.02);",
                  );
                };
                material.customProgramCacheKey = () =>
                  "driving-orange-barrel-v1";
              }
            }
        }
      });
      if (this.controller.signal.aborted) {
        this.disposeModel(root);
        return;
      }
      root.updateMatrixWorld(true);
      let box = new T.Box3().setFromObject(root),
        size = box.getSize(new T.Vector3());
      if (kind === "barrier" && size.z > size.x) {
        root.rotation.y += Math.PI / 2;
        root.updateMatrixWorld(true);
        box = new T.Box3().setFromObject(root);
        size = box.getSize(new T.Vector3());
      }
      const group = new T.Group(),
        [x, z] = obstacleShape(kind),
        height = kind === "cone" ? 0.8 : kind === "barrel" ? 1.05 : 0.8;
      group.add(root);
      group.scale.set((x * 2) / size.x, height / size.y, (z * 2) / size.z);
      root.position.sub(
        new T.Vector3(
          (box.min.x + box.max.x) / 2,
          box.min.y,
          (box.min.z + box.max.z) / 2,
        ),
      );
      group.updateMatrixWorld(true);
      this.models.set(kind, group);
      this.pending.delete(kind);
      this.changed();
    })().catch(() => {
      if (!this.controller.signal.aborted) {
        this.pending.delete(kind);
        this.failedKinds.add(kind);
        this.failed();
      }
    });
    return null;
  }
  private disposeModel(root: T.Object3D) {
    const geometry = new Set<T.BufferGeometry>(),
      materials = new Set<T.Material>(),
      textures = new Set<T.Texture>();
    root.traverse((o) => {
      if (o instanceof T.Mesh) {
        geometry.add(o.geometry);
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          materials.add(m);
          Object.values(m).forEach((v) => {
            if (v instanceof T.Texture) textures.add(v);
          });
        }
      }
    });
    geometry.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => {
      const image = t.image as { close?: () => void } | undefined;
      image?.close?.();
      t.dispose();
    });
  }
  dispose() {
    this.controller.abort();
    this.models.forEach((m) => this.disposeModel(m));
    this.models.clear();
  }
}
