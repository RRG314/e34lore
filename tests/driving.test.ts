import { Matrix4, Vector3 } from "three";
import { openingTransformForNode } from "../src/digital-twin/public/layout";
import { describe, it, expect, vi } from "vitest";
import {
  stockTune,
  tuningSchema,
  tuningPresets,
  eligibleTune,
} from "../src/driving/tuning";
import { DrivingInput } from "../src/driving/input";
import { assetSequence } from "../src/driving/asset-sequence";
import { DrivingSimulation, neutral } from "../src/driving/physics";
import { TireTrails } from "../src/driving/trails";
import { trackPath } from "../src/driving/tracks";
import {
  drivingPreferences,
  defaultPreferences,
} from "../src/driving/preferences";
const vehicle = {
  wheelbase: 2.76,
  length: 4.72,
  width: 1.75,
  mass: 1520,
  force: 8100,
  radius: 0.324,
};
function scene() {
  const s = new DrivingSimulation({ ...vehicle });
  s.resize(500, 500);
  return s;
}
function run(
  s: DrivingSimulation,
  seconds: number,
  controls = neutral(),
  fps = 60,
) {
  for (let i = 0; i < seconds * fps; i++) s.advance(1 / fps, controls);
}
describe("miniature driving", () => {
  it("adds steering lock at parking speeds while retaining the faster steering limit", () => {
    const slow = scene(),
      fast = scene();
    slow.car.vy = -1;
    fast.car.vy = -10;
    run(slow, 0.5, { ...neutral(), steer: 1, throttle: 0.05 });
    run(fast, 0.5, { ...neutral(), steer: 1, throttle: 0.1 });
    expect(slow.car.steer).toBeGreaterThan(0.7);
    expect(fast.car.steer).toBeLessThan(0.55);
    expect(slow.car.yawRate).toBeGreaterThan(0);
    run(slow, 0.5, { ...neutral(), steer: -1, throttle: -0.05 });
    expect(slow.car.steer).toBeLessThan(-0.65);
  });
  it("keeps tuning optional and applies bounded adjustments to the actual simulation", () => {
    const stock = scene(),
      powered = scene(),
      quick = scene(),
      braking = scene();
    powered.tuning = { ...stockTune(), power: 1.2 };
    run(stock, 1, { ...neutral(), throttle: 0.5 });
    run(powered, 1, { ...neutral(), throttle: 0.5 });
    expect(Math.hypot(powered.car.vx, powered.car.vy)).toBeGreaterThan(
      Math.hypot(stock.car.vx, stock.car.vy),
    );
    quick.tuning = { ...stockTune(), response: 1.3, steering: 1.15 };
    run(stock, 0.1, { ...neutral(), throttle: 1, steer: 1 });
    run(quick, 0.1, { ...neutral(), throttle: 1, steer: 1 });
    expect(quick.car.steer).toBeGreaterThan(stock.car.steer);
    stock.car = { ...braking.car, damage: [0, 0, 0, 0], vy: -8 };
    braking.car.vy = -8;
    braking.tuning = { ...stockTune(), brakes: 1.2 };
    run(stock, 0.4, { ...neutral(), brake: 1 });
    run(braking, 0.4, { ...neutral(), brake: 1 });
    expect(Math.hypot(braking.car.vx, braking.car.vy)).toBeLessThan(
      Math.hypot(stock.car.vx, stock.car.vy),
    );
    expect(eligibleTune(tuningPresets.drift, new Set())).toEqual(stockTune());
    expect(tuningSchema.safeParse({ ...stockTune(), power: 100 }).success).toBe(
      false,
    );
  });
  it("keeps stock, grip and drift setups stable through long alternating turns on each chassis", () => {
    for (const mass of [1220, 1400, 1520])
      for (const tune of Object.values(tuningPresets)) {
        const s = scene();
        s.vehicle.mass = mass;
        s.tuning = tune;
        for (let i = 0; i < 30; i++) {
          run(s, 1, {
            ...neutral(),
            throttle: i % 7 === 0 ? -1 : 1,
            steer: i % 6 < 3 ? 1 : -1,
            handbrake: i % 4 === 0,
          });
          for (const n of [
            s.car.x,
            s.car.y,
            s.car.yaw,
            s.car.vx,
            s.car.vy,
            s.car.slip,
          ])
            expect(Number.isFinite(n)).toBe(true);
          expect(Math.abs(s.car.yawRate)).toBeLessThanOrEqual(3.6);
          expect(Math.hypot(s.car.vx, s.car.vy)).toBeLessThan(20);
        }
      }
  });

  it("reverses steering promptly after a sustained turn in normal and slide driving", () => {
    for (const handbrake of [false, true])
      for (const direction of [-1, 1]) {
        const s = scene();
        run(s, 7, { ...neutral(), throttle: 1, steer: direction, handbrake });
        expect(s.car.yawRate * direction).toBeGreaterThan(0.1);
        run(s, 1.6, {
          ...neutral(),
          throttle: 1,
          steer: -direction,
          handbrake,
        });
        expect(s.car.steer * direction).toBeLessThan(-0.1);
        expect(s.car.yawRate * direction).toBeLessThan(-0.1);
        run(s, 5, { ...neutral(), throttle: 1, steer: -direction, handbrake });
        run(s, 1.6, { ...neutral(), throttle: 1, steer: direction, handbrake });
        expect(s.car.yawRate * direction).toBeGreaterThan(0.1);
      }
  });
  it("sustains tire-force slides in either direction without prescribing a circle", () => {
    for (const direction of [-1, 1]) {
      const s = scene();
      let angle = 0,
        previous = s.car.yaw,
        radius = 0;
      for (let i = 0; i < 1200; i++) {
        s.advance(1 / 120, {
          ...neutral(),
          throttle: 1,
          steer: direction,
          handbrake: true,
        });
        angle += Math.atan2(
          Math.sin(s.car.yaw - previous),
          Math.cos(s.car.yaw - previous),
        );
        previous = s.car.yaw;
        radius = Math.max(radius, Math.hypot(s.car.x, s.car.y));
      }
      expect(angle * direction).toBeGreaterThan(Math.PI * 2);
      expect(radius).toBeGreaterThan(4.5);
      expect(radius).toBeLessThan(40);
      expect(Math.hypot(s.car.vx, s.car.vy)).toBeGreaterThan(2);
      expect(s.car.impacts).toBe(0);
    }
  });
  it("steers relative to the car at every heading and reverses consistently", () => {
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2])
      for (const direction of [-1, 1])
        for (const reverse of [-1, 1]) {
          const s = scene();
          s.car.yaw = yaw;
          run(s, 1.5, {
            ...neutral(),
            throttle: reverse,
            steer: direction * 0.5,
          });
          expect(s.car.yawRate * direction * reverse).toBeGreaterThan(0.02);
        }
  });
  it("passes through screen-sized sections and collides only at the document ends", () => {
    const s = scene();
    s.resize(30, 24);
    s.setPageBounds(-12, 180);
    s.car.y = 10;
    s.car.yaw = Math.PI / 2;
    s.car.vy = 8;
    run(s, 2, { ...neutral(), throttle: 1 });
    expect(s.car.y).toBeGreaterThan(24);
    expect(s.car.impacts).toBe(0);
    s.car.y = 177;
    s.car.vy = 20;
    run(s, 0.4);
    expect(s.car.y).toBeLessThan(180);
    expect(s.car.impacts).toBeGreaterThan(0);
  });
  it("builds a closed circuit over the full document without widening the screen bounds", () => {
    for (const width of [18, 47]) {
      const points = trackPath("circuit", width, 180, 78);
      expect(Math.min(...points.map((p) => p.y))).toBeCloseTo(-8.7);
      expect(Math.max(...points.map((p) => p.y))).toBeCloseTo(164.7);
      expect(points.at(-1)!.x).toBeCloseTo(points[0].x);
      expect(points.at(-1)!.y).toBeCloseTo(points[0].y);
      expect(Math.max(...points.map((p) => Math.abs(p.x)))).toBeLessThan(
        width / 2 - 2.7,
      );
    }
  });
  it("keeps tire paths connected and expires bounded history", () => {
    const t = new TireTrails();
    for (let i = 0; i < 1200; i++)
      t.step(
        1 / 120,
        [-1, 1].map((tire) => ({
          tire,
          x: Math.cos(i / 100) * 3,
          y: Math.sin(i / 100) * 3 + tire,
          alpha: 0.4,
        })),
      );
    expect(t.trails).toHaveLength(2);
    expect(t.points).toBeLessThanOrEqual(1440);
    expect(t.points).toBeGreaterThan(500);
    t.step(13);
    expect(t.points).toBe(0);
    t.step(0, [{ tire: 1, x: 0, y: 0, alpha: 0.4 }]);
    t.step(0, [{ tire: 1, x: 50, y: 50, alpha: 0.4 }]);
    expect(t.trails).toHaveLength(2);
  });
  it("builds darker stationary burnout patches, caps storage and fades them after stopping", () => {
    const t = new TireTrails();
    const samples = [-1, 1].map((tire) => ({
      tire,
      x: 0,
      y: tire,
      alpha: 0.6,
    }));
    for (let i = 0; i < 60; i++) t.step(1 / 60, samples);
    expect(t.patches).toHaveLength(2);
    const early = t.patches[0].alpha;
    for (let i = 0; i < 600; i++) t.step(1 / 60, samples);
    expect(t.patches[0].alpha).toBeGreaterThan(early);
    expect(t.patches[0].alpha).toBeLessThanOrEqual(0.72);
    expect(t.points).toBe(2);
    t.shiftY(4);
    expect(t.patches[0].y).toBe(3);
    for (let i = 0; i < 100; i++) {
      const next = [{ tire: 1, x: i, y: 0, alpha: 0.6 }];
      t.step(0, next);
      t.step(0.1, next);
    }
    expect(t.patches.length).toBeLessThanOrEqual(64);
    t.step(13);
    expect(t.patches).toHaveLength(0);
    expect(t.points).toBe(0);
  });
  it("climbs the ramp, launches and lands without repeated ground-level kicks", () => {
    const s = scene();
    s.obstacles = [
      { id: "ramp", kind: "ramp", x: 0, y: 0, angle: 0, vx: 0, vy: 0 },
    ];
    s.car.y = 3;
    s.car.vy = -9;
    let peak = 0;
    for (let i = 0; i < 360; i++) {
      s.advance(1 / 120, neutral());
      peak = Math.max(peak, s.car.height);
    }
    expect(peak).toBeGreaterThan(0.65);
    expect(peak).toBeLessThan(2);
    expect(s.car.height).toBe(0);
  });
  it("composes attached glass after its own hinge and before its parent tailgate", () => {
    const parent = { id: "tailgate", parentId: null },
      glass = { id: "glass", parentId: "tailgate" };
    const nodes = new Map<string, { id: string; parentId: string | null }>([
      ["tailgate", parent],
      ["glass", glass],
    ]);
    const parentPose = new Matrix4().makeRotationZ(Math.PI / 2),
      childPose = new Matrix4().makeTranslation(1, 0, 0);
    const actual = openingTransformForNode(
      glass,
      nodes,
      new Map([
        ["tailgate", parentPose],
        ["glass", childPose],
      ]),
    )!;
    const point = new Vector3().applyMatrix4(actual);
    expect(point.x).toBeCloseTo(0);
    expect(point.y).toBeCloseTo(1);
    expect(parentPose.elements[12]).toBe(0);
  });
  it("uses the same fixed steps at 30, 60 and 120 Hz", () => {
    const rows = [30, 60, 120].map((fps) => {
      const s = scene();
      run(s, 3, { ...neutral(), throttle: 1, steer: 0.2 }, fps);
      return s.car;
    });
    for (const row of rows.slice(1)) {
      expect(row.x).toBeCloseTo(rows[0].x, 7);
      expect(row.y).toBeCloseTo(rows[0].y, 7);
      expect(row.yaw).toBeCloseTo(rows[0].yaw, 7);
    }
  });
  it("accelerates, steers and reverses without non-finite state", () => {
    const s = scene();
    run(s, 2, { ...neutral(), throttle: 1, steer: 0.5 });
    expect(s.car.yaw).toBeGreaterThan(-Math.PI / 2);
    expect(Math.hypot(s.car.vx, s.car.vy)).toBeGreaterThan(3);
    s.park();
    run(s, 2, { ...neutral(), throttle: -1 });
    expect(
      s.car.vx * Math.cos(s.car.yaw) + s.car.vy * Math.sin(s.car.yaw),
    ).toBeLessThan(-1);
    expect(
      Object.values(s.car)
        .flat()
        .filter((v) => typeof v === "number")
        .every(Number.isFinite),
    ).toBe(true);
  });
  it("brakes and immediately releases every motion on park", () => {
    const s = scene();
    run(s, 2, { ...neutral(), throttle: 1 });
    const before = Math.hypot(s.car.vx, s.car.vy);
    run(s, 0.5, { ...neutral(), brake: 1 });
    expect(Math.hypot(s.car.vx, s.car.vy)).toBeLessThan(before);
    s.park();
    expect(s.car.vx).toBe(0);
    expect(s.car.vy).toBe(0);
    expect(s.car.yawRate).toBe(0);
  });
  it("hits a narrow barrier at high speed instead of tunneling", () => {
    const s = scene();
    s.car.x = -7;
    s.car.y = 0;
    s.car.yaw = 0;
    s.car.vx = 80;
    s.obstacles = [
      {
        id: "wall",
        kind: "barrier",
        x: 0,
        y: 0,
        angle: Math.PI / 2,
        vx: 0,
        vy: 0,
      },
    ];
    run(s, 0.3);
    expect(s.car.x).toBeLessThan(0);
    expect(s.car.impacts).toBeGreaterThan(0);
    expect(s.car.damage[0]).toBeGreaterThan(0);
    s.repair();
    expect(s.car.damage).toEqual([0, 0, 0, 0]);
  });
  it("keeps a car inside all viewport boundaries", () => {
    const s = scene();
    s.resize(16, 18);
    for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      s.car.x = s.car.y = 0;
      s.car.yaw = angle;
      s.car.vx = 100 * Math.cos(angle);
      s.car.vy = 100 * Math.sin(angle);
      run(s, 0.5);
      expect(Math.abs(s.car.x)).toBeLessThan(8);
      expect(Math.abs(s.car.y)).toBeLessThan(9);
    }
  });
  it("bounds a delayed frame and does not catch up a hidden tab", () => {
    const s = scene();
    s.advance(60, { ...neutral(), throttle: 1 });
    expect(s.car.time).toBeLessThanOrEqual(0.101);
  });
  it("moves lightweight cones and leaves static barriers anchored", () => {
    const s = scene();
    s.obstacles = [
      { id: "cone", kind: "cone", x: 0, y: -4, angle: 0, vx: 0, vy: 0 },
    ];
    run(s, 2, { ...neutral(), throttle: 1 });
    expect(s.obstacles[0].y).not.toBe(-4);
  });
  it("spins only the rear road wheels during a stationary burnout", () => {
    const s = scene();
    run(s, 2, { ...neutral(), throttle: 1, brake: 1 });
    expect(Math.abs(s.car.rearWheel)).toBeGreaterThan(
      Math.abs(s.car.wheel) + 10,
    );
  });
  it("never scores a stationary handbrake or burnout", () => {
    const s = scene();
    run(s, 5, { ...neutral(), throttle: 1, brake: 1, handbrake: true });
    expect(s.car.drift).toBe(0);
  });
  it("has lower rear traction with the handbrake and remains recoverable", () => {
    const s = scene();
    run(s, 1.5, { ...neutral(), throttle: 1 });
    run(s, 1, { ...neutral(), steer: 0.8, handbrake: true });
    expect(s.car.slip).toBeGreaterThan(0.1);
    s.park();
    expect(s.car.yawRate).toBe(0);
  });
  it("scores a clean parking approach once per bay", () => {
    const s = scene();
    s.obstacles = [
      { id: "parking", kind: "gate", x: 0, y: 0, angle: 0, vx: 0, vy: 0 },
    ];
    s.car.y = -3;
    s.car.cleanDistance = 5;
    run(s, 3);
    expect(s.car.parking).toBe(1);
    run(s, 4);
    expect(s.car.parking).toBe(1);
  });
  it("limits reverse speed", () => {
    const s = scene();
    run(s, 15, { ...neutral(), throttle: -1 });
    expect(Math.hypot(s.car.vx, s.car.vy)).toBeLessThan(9);
  });
  it("rejects oversized or invalid persisted layouts", () => {
    expect(
      drivingPreferences.safeParse({
        ...defaultPreferences(),
        layout: [
          { id: "course-tree-top-0", kind: "cone", x: 0.5, y: 0.5, angle: 0 },
        ],
      }).success,
    ).toBe(false);
    expect(
      drivingPreferences.safeParse({
        ...defaultPreferences(),
        layout: Array.from({ length: 17 }, (_, i) => ({
          id: String(i),
          kind: "cone",
          x: 0.5,
          y: 0.5,
          angle: 0,
        })),
      }).success,
    ).toBe(false);
    expect(
      drivingPreferences.safeParse({ ...defaultPreferences(), scale: 20 })
        .success,
    ).toBe(false);
    expect(
      drivingPreferences.safeParse({
        ...defaultPreferences(),
        secret: "unexpected",
      }).success,
    ).toBe(false);
  });
});
describe("bounded vehicle downloads", () => {
  it("overlaps two downloads while preserving ordered, serial model installation", async () => {
    const started: number[] = [],
      installed: number[] = [];
    let finishFirst!: (value: number) => void;
    let loading = 0,
      peak = 0,
      installing = 0,
      peakInstalling = 0;
    const done = assetSequence(
      [0, 1, 2, 3, 4, 5],
      async (item) => {
        started.push(item);
        loading++;
        peak = Math.max(peak, loading);
        const result =
          item === 0
            ? await new Promise<number>((resolve) => {
                finishFirst = resolve;
              })
            : await Promise.resolve(item);
        loading--;
        return result;
      },
      async (item, data) => {
        installing++;
        peakInstalling = Math.max(peakInstalling, installing);
        expect(data).toBe(item);
        await Promise.resolve();
        installed.push(item);
        installing--;
      },
      new AbortController().signal,
    );
    expect(started).toEqual([0, 1]);
    expect(installed).toEqual([]);
    finishFirst(0);
    await done;
    expect(installed).toEqual([0, 1, 2, 3, 4, 5]);
    expect(peak).toBe(2);
    expect(peakInstalling).toBe(1);
  });
  it("cancels outstanding transfers after installation fails or the feature closes", async () => {
    for (const closing of [false, true]) {
      const parent = new AbortController(),
        stopped: number[] = [];
      const result = assetSequence(
        [0, 1, 2],
        (item, signal) => {
          if (!closing && item === 0) return Promise.resolve(0);
          return new Promise<number>((resolve, reject) => {
            signal.addEventListener(
              "abort",
              () => {
                stopped.push(item);
                reject(new DOMException("Aborted", "AbortError"));
              },
              { once: true },
            );
          });
        },
        async () => {
          throw Error("Invalid model");
        },
        parent.signal,
      );
      if (closing) parent.abort();
      await expect(result).rejects.toThrow(
        closing ? "Aborted" : "Invalid model",
      );
      expect(stopped).toContain(1);
      expect(stopped).not.toContain(2);
    }
  });
});
describe("driving input sessions", () => {
  function fixture() {
    const win = new EventTarget(),
      orientation = Object.assign(new EventTarget(), { angle: 0 }),
      doc = Object.assign(new EventTarget(), {
        querySelector: () => null,
        hidden: false,
      });
    class TestNode {}
    class TestElement extends TestNode {
      hit = false;
      contains() {
        return false;
      }
      closest() {
        return this.hit ? this : null;
      }
    }
    vi.stubGlobal("window", win);
    vi.stubGlobal("document", doc);
    vi.stubGlobal("screen", { orientation });
    vi.stubGlobal("Node", TestNode);
    vi.stubGlobal("Element", TestElement);
    vi.stubGlobal("navigator", { getGamepads: () => [] });
    const prefs = defaultPreferences(),
      stop = vi.fn(),
      input = new DrivingInput(
        new TestElement() as unknown as HTMLElement,
        prefs,
        stop,
      );
    const key = (code: string, type = "keydown") => {
      const e = new Event(type, { cancelable: true });
      Object.defineProperties(e, {
        code: { value: code },
        key: { value: code === "Space" ? " " : code },
      });
      win.dispatchEvent(e);
      return e;
    };
    return {
      win,
      orientation,
      doc,
      input,
      prefs,
      stop,
      key,
      element: () => new TestElement(),
      tilt: (permission?: () => Promise<string>) => {
        class OrientationEvent extends Event {
          static requestPermission = permission;
        }
        Object.assign(win, {
          isSecureContext: true,
          DeviceOrientationEvent: OrientationEvent,
        });
        vi.stubGlobal("DeviceOrientationEvent", OrientationEvent);
        input.prefs = { ...prefs, input: "tilt" };
        return (beta: number | null, gamma: number | null) => {
          const event = new Event("deviceorientation");
          Object.defineProperties(event, {
            beta: { value: beta },
            gamma: { value: gamma },
          });
          win.dispatchEvent(event);
        };
      },
      done: () => {
        input.dispose();
        vi.unstubAllGlobals();
      },
    };
  }
  it("keeps the chosen input and key mapping until the driver parks", () => {
    const f = fixture();
    try {
      f.input.active = true;
      f.key("KeyW");
      f.key("KeyD");
      f.input.prefs = { ...f.prefs, input: "touch", controls: "arrows" };
      expect(f.input.read(2)).toMatchObject({ throttle: 1, steer: 1 });
      f.input.park();
      expect(f.input.read(2)).toEqual(neutral());
      f.input.touch = { ...neutral(), throttle: 1, steer: -1 };
      f.input.active = true;
      expect(f.input.read(2)).toMatchObject({ throttle: 1, steer: -1 });
    } finally {
      f.done();
    }
  });
  it("uses the most recent held steering key and handles mixed arrow/WASD release order", () => {
    const f = fixture();
    try {
      f.input.active = true;
      f.key("KeyD");
      expect(f.input.read(3).steer).toBe(1);
      f.key("KeyA");
      expect(f.input.read(3).steer).toBe(-1);
      f.key("ArrowRight");
      expect(f.input.read(3).steer).toBe(1);
      f.key("KeyD", "keyup");
      expect(f.input.read(3).steer).toBe(1);
      f.key("ArrowRight", "keyup");
      expect(f.input.read(3).steer).toBe(-1);
      f.key("KeyA", "keyup");
      expect(f.input.read(3).steer).toBe(0);
    } finally {
      f.done();
    }
  });
  it("keeps each held touch independent when steering changes and old fingers release", () => {
    const f = fixture();
    try {
      f.input.prefs = { ...f.prefs, input: "touch" };
      f.input.active = true;
      f.input.holdTouch(1, { throttle: 1 });
      f.input.holdTouch(2, { steer: 1 });
      f.input.holdTouch(3, { steer: -1 });
      f.input.releaseTouch(2);
      expect(f.input.read(3)).toMatchObject({ throttle: 1, steer: -1 });
      f.input.holdTouch(4, { handbrake: true });
      f.input.releaseTouch(3);
      expect(f.input.read(3)).toMatchObject({
        throttle: 1,
        steer: 0,
        handbrake: true,
      });
      f.input.park();
      expect(f.input.read(3)).toEqual(neutral());
    } finally {
      f.done();
    }
  });
  it("keeps long multi-touch holds responsive through direction changes, cancelled contacts and retry", () => {
    const f = fixture();
    try {
      f.input.prefs = { ...f.prefs, input: "touch" };
      f.input.active = true;
      f.input.holdTouch(1, { throttle: 1 });
      for (let i = 0; i < 3600; i++) {
        const steer = i % 120 < 60 ? -1 : 1;
        f.input.holdTouch(2, { steer });
        f.input.updateTouch(1, { throttle: 1, handbrake: i % 40 < 20 });
        expect(f.input.read(2)).toMatchObject({
          throttle: 1,
          steer,
          handbrake: i % 40 < 20,
        });
      }
      f.input.holdTouch(3, { throttle: -1 });
      f.input.updateTouch(1, { throttle: 1, handbrake: true });
      expect(f.input.read(0).throttle).toBe(-1);
      f.input.releaseTouch(3);
      f.input.releaseTouch(2);
      f.input.releaseTouch(2);
      expect(f.input.read(2)).toMatchObject({
        throttle: 1,
        steer: 0,
        handbrake: true,
      });
      f.input.releaseTouch(1);
      f.input.updateTouch(1, { throttle: 1 });
      expect(f.input.read(0)).toEqual(neutral());
      f.input.holdTouch(4, { throttle: 1, steer: -1 });
      expect(f.input.read(2)).toMatchObject({ throttle: 1, steer: -1 });
      f.doc.hidden = true;
      f.doc.dispatchEvent(new Event("visibilitychange"));
      f.input.active = true;
      expect(f.input.read(0)).toEqual(neutral());
    } finally {
      f.done();
    }
  });
  it("does not park when a finger lands between driving buttons, but parks for page interaction", () => {
    const f = fixture();
    try {
      f.input.active = true;
      const target = f.element();
      target.hit = true;
      const event = () => {
        const e = new Event("pointerdown");
        Object.defineProperty(e, "target", { value: target });
        f.doc.dispatchEvent(e);
      };
      event();
      expect(f.input.active).toBe(true);
      target.hit = false;
      event();
      expect(f.input.active).toBe(false);
    } finally {
      f.done();
    }
  });
  it("uses tilt for steering and independent touch pedals, without changing axes on duplicate events", async () => {
    const f = fixture();
    try {
      const sensor = f.tilt();
      Object.assign(f.win, { orientation: 90 });
      const ready = f.input.enableTilt();
      sensor(50, 0);
      await ready;
      f.input.active = true;
      f.input.holdTouch(1, { throttle: 1, handbrake: true });
      for (let i = 0; i < 30; i++) sensor(70, 20);
      expect(f.input.read(2)).toMatchObject({ throttle: 1, handbrake: true });
      expect(f.input.read(2).steer).toBeGreaterThan(0.7);
      f.orientation.dispatchEvent(new Event("change"));
      f.win.dispatchEvent(new Event("orientationchange"));
      expect(f.input.active).toBe(true);
      f.input.releaseTouch(1);
      expect(f.input.read(2).throttle).toBe(0);
      f.input.calibrate();
      sensor(70, 20);
      expect(f.input.read(2).steer).toBe(0);
      f.orientation.angle = 90;
      sensor(70, 20);
      expect(f.input.active).toBe(false);
      expect(f.input.read(2)).toEqual(neutral());
    } finally {
      f.done();
    }
  });
  it("accepts motion permission after its system sheet blurs the page", async () => {
    const f = fixture();
    try {
      let grant!: (state: string) => void;
      const sensor = f.tilt(
        () =>
          new Promise((resolve) => {
            grant = resolve;
          }),
      );
      const ready = f.input.enableTilt();
      f.win.dispatchEvent(new Event("blur"));
      expect(f.input.pauseVersion).toBe(0);
      grant("granted");
      await Promise.resolve();
      sensor(40, 0);
      await ready;
      expect(f.input.status().calibrated).toBe(true);
    } finally {
      f.done();
    }
  });
  it("cannot attach a late sensor after the page is hidden or the input is disposed", async () => {
    for (const dispose of [false, true]) {
      const f = fixture();
      try {
        let grant!: (state: string) => void;
        const sensor = f.tilt(
          () =>
            new Promise((resolve) => {
              grant = resolve;
            }),
        );
        const ready = f.input.enableTilt();
        const rejected = expect(ready).rejects.toThrow("Tilt was stopped");
        if (dispose) f.input.dispose();
        else {
          f.doc.hidden = true;
          f.doc.dispatchEvent(new Event("visibilitychange"));
        }
        grant("granted");
        await rejected;
        sensor(40, 20);
        expect(f.input.status().tiltAvailable).toBe(false);
        expect(f.input.active).toBe(false);
      } finally {
        f.done();
      }
    }
  });
  it("retries after missing readings without keeping an old sensor listener", async () => {
    vi.useFakeTimers();
    const f = fixture();
    try {
      const sensor = f.tilt();
      const failed = expect(f.input.enableTilt()).rejects.toThrow(
        "No tilt readings",
      );
      sensor(null, null);
      await vi.advanceTimersByTimeAsync(2200);
      await failed;
      expect(f.input.status().tiltAvailable).toBe(false);
      const ready = f.input.enableTilt();
      sensor(40, 0);
      await ready;
      f.input.active = true;
      for (let i = 0; i < 30; i++) sensor(40, -24);
      expect(f.input.read(0).steer).toBeLessThan(-0.9);
    } finally {
      f.done();
      vi.useRealTimers();
    }
  });
  it("releases held controls on blur and orientation change instead of remapping them", () => {
    const f = fixture();
    try {
      f.input.active = true;
      f.key("ArrowUp");
      f.orientation.angle = 90;
      f.orientation.dispatchEvent(new Event("change"));
      expect(f.input.active).toBe(false);
      expect(f.input.read(2)).toEqual(neutral());
      f.input.active = true;
      expect(f.input.read(2)).toEqual(neutral());
      f.key("KeyA");
      f.win.dispatchEvent(new Event("blur"));
      expect(f.input.read(2)).toEqual(neutral());
      expect(f.stop).toHaveBeenCalledTimes(2);
    } finally {
      f.done();
    }
  });
  it("stops when the selected controller disappears instead of switching controllers", () => {
    const f = fixture();
    try {
      const pad = {
        connected: true,
        mapping: "standard",
        index: 0,
        axes: [0.6],
        buttons: Array.from({ length: 8 }, (_, i) => ({
          value: i === 7 ? 1 : 0,
          pressed: i === 7,
        })),
      };
      let pads = [pad];
      vi.stubGlobal("navigator", { getGamepads: () => pads });
      f.input.prefs = { ...f.prefs, input: "gamepad" };
      f.input.active = true;
      expect(f.input.read(2)).toMatchObject({ throttle: 1, steer: 0.6 });
      pads = [{ ...pad, index: 1 }];
      expect(f.input.read(2)).toEqual(neutral());
      expect(f.input.active).toBe(false);
    } finally {
      f.done();
    }
  });
});

import {
  adjacentDrivingPage,
  drivingPages,
  drivingRoute,
  drivingSessionId,
  crossedPageEdge,
  pageEntryX,
} from "../src/driving/page-travel";
describe("driving between public sections", () => {
  it("creates history markers in local phone previews without randomUUID", () => {
    const getRandomValues = crypto.getRandomValues.bind(crypto);
    vi.stubGlobal("crypto", { getRandomValues });
    try {
      const first = drivingSessionId();
      expect(first).toMatch(/^[0-9a-f]{32}$/);
      expect(drivingSessionId()).not.toBe(first);
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("follows the main tab order and stops at Home and Roadmap", () => {
    expect(adjacentDrivingPage(drivingRoute("/"), "e30", 1)?.href).toBe(
      "/e30/workshop?mode=explore",
    );
    for (const series of ["e30", "e34", "e36"] as const) {
      const pages = drivingPages(series);
      for (let i = 0; i < pages.length; i++) {
        expect(
          adjacentDrivingPage(drivingRoute(pages[i].href), series, -1),
        ).toEqual(pages[i - 1] || null);
        expect(
          adjacentDrivingPage(drivingRoute(pages[i].href), series, 1),
        ).toEqual(pages[i + 1] || null);
      }
    }
    expect(drivingPages("e36").map((p) => p.label)).toEqual([
      "Home",
      "Workshop",
      "Parts & tools",
      "Technical library",
      "Community",
      "Roadmap",
    ]);
  });
  it("preserves the chassis in technical destinations", () => {
    expect(
      adjacentDrivingPage(drivingRoute("/e36/workshop?mode=explore"), "e36", 1)
        ?.href,
    ).toBe("/e36/parts/catalog");
    expect(
      adjacentDrivingPage(drivingRoute("/e30/parts/catalog"), "e30", 1)?.href,
    ).toBe("/library?series=e30");
  });
  it.each([
    "/account",
    "/garage",
    "/scanner",
    "/manage",
    "/community/new",
    "/community/thread/edit",
    "/community/settings",
    "/workshop?mode=build",
    "/workshop?mode=build&project=private",
    "/workshop/assets",
    "/workshop/inspections",
    "/workshop?configuration_revision=private",
  ])("does not drive away from editing or private work: %s", (href) => {
    expect(adjacentDrivingPage(drivingRoute(href), "e34", 1)).toBeNull();
  });
  it.each(["e30", "e34", "e36"] as const)(
    "keeps repair and reference pages connected in both directions for %s",
    (series) => {
      for (const href of [
        "/workshop?mode=repair",
        "/workshop?mode=repair&service=water-pump&task=inspection",
        "/workshop/repair",
        "/workshop?mode=build&preview=1",
      ]) {
        const route = drivingRoute("/" + series + href);
        expect(adjacentDrivingPage(route, series, -1)?.label).toBe("Home");
        expect(adjacentDrivingPage(route, series, 1)?.label).toBe(
          "Parts & tools",
        );
      }
      for (const href of [
        "/manual/170?pdf=213",
        "/repairs/water-pump",
        "/electrical?circuit=engine",
        "/guides/oil-service",
        "/quick-reference",
      ]) {
        const route = drivingRoute("/" + series + href);
        expect(adjacentDrivingPage(route, series, -1)?.label).toBe(
          "Parts & tools",
        );
        expect(adjacentDrivingPage(route, series, 1)?.label).toBe("Community");
      }
      expect(
        adjacentDrivingPage(drivingRoute("/parts/interchange"), series, -1)
          ?.label,
      ).toBe("Workshop");
      expect(
        adjacentDrivingPage(drivingRoute("/community/thread"), series, -1)
          ?.label,
      ).toBe("Technical library");
    },
  );
  it("returns to the last public page in a section without mixing chassis", () => {
    const visited = new Map([
      [
        "e30:1",
        {
          label: "Workshop",
          section: "workshop",
          href: "/e30/workshop?mode=repair&service=water-pump",
        },
      ],
    ]);
    expect(
      adjacentDrivingPage(
        drivingRoute("/e30/parts/catalog"),
        "e30",
        -1,
        visited,
      )?.href,
    ).toContain("mode=repair&service=water-pump");
    expect(
      adjacentDrivingPage(drivingRoute("/parts/catalog"), "e34", -1, visited)
        ?.href,
    ).toBe("/workshop?mode=explore");
    expect(
      adjacentDrivingPage(drivingRoute("/"), "e30", -1, visited),
    ).toBeNull();
    expect(
      adjacentDrivingPage(drivingRoute("/roadmap"), "e30", 1, visited),
    ).toBeNull();
  });
  it("allows room to turn back and enters the opposite edge without changing direction", () => {
    expect(crossedPageEdge(20.5, 10, 40, 4.72)).toBeNull();
    expect(crossedPageEdge(21, 10, 40, 4.72)).toBe(1);
    expect(crossedPageEdge(-21, -10, 40, 4.72)).toBe(-1);
    expect(crossedPageEdge(21, -10, 40, 4.72)).toBeNull();
    expect(crossedPageEdge(-21, 10, 40, 4.72)).toBeNull();
    expect(pageEntryX(21, 40, 4.72, 1)).toBeCloseTo(-20.888);
    expect(pageEntryX(-21, 40, 4.72, -1)).toBeCloseTo(20.888);
  });
  it("keeps page switching separate from vertical scrolling and accepts old settings", () => {
    const { pageTravel, ...legacy } = defaultPreferences();
    expect(pageTravel).toBe(true);
    expect(drivingPreferences.parse(legacy).pageTravel).toBe(true);
    expect(
      drivingPreferences.parse({ ...legacy, pageTravel: false }).edgeScroll,
    ).toBe(true);
    expect(
      drivingPreferences.parse({
        ...legacy,
        pageTravel: true,
        edgeScroll: false,
      }).pageTravel,
    ).toBe(true);
    expect(
      drivingPreferences.safeParse({ ...legacy, pageTravel: "false" }).success,
    ).toBe(false);
  });
  it("opens only requested side walls while retaining top and bottom collisions", () => {
    const s = scene();
    s.resize(40, 26);
    s.pageRightOpen = true;
    s.car.x = 19;
    s.car.y = 0;
    s.car.yaw = 0;
    s.car.vx = 10;
    run(s, 0.3);
    expect(s.car.x).toBeGreaterThan(20);
    expect(s.car.damage).toEqual([0, 0, 0, 0]);
    const closed = scene();
    closed.resize(40, 26);
    closed.car.x = 19;
    closed.car.yaw = 0;
    closed.car.vx = 10;
    run(closed, 0.3);
    expect(closed.car.x).toBeLessThan(20);
    const bottom = scene();
    bottom.resize(40, 26);
    bottom.pageRightOpen = true;
    bottom.car.y = 12;
    bottom.car.yaw = Math.PI / 2;
    bottom.car.vy = 10;
    run(bottom, 0.3);
    expect(bottom.car.y).toBeLessThan(13);
  });
});
