export type TirePoint = { x: number; y: number; age: number };
export type TireTrail = { tire: number; points: TirePoint[]; alpha: number };
type RubberPatch = { x: number; y: number; age: number; alpha: number };
/** Connected tire paths: one stroke per contact run, with a bounded twelve-second history. */
export class TireTrails {
  trails: TireTrail[] = [];
  patches: RubberPatch[] = [];
  private active = new Map<number, TireTrail>();
  get points() {
    return this.trails.reduce((n, t) => n + t.points.length, 0);
  }
  clear() {
    this.trails = [];
    this.patches = [];
    this.active.clear();
  }
  shiftY(delta: number) {
    for (const trail of this.trails) for (const p of trail.points) p.y += delta;
    for (const patch of this.patches) patch.y += delta;
  }
  step(
    dt: number,
    samples: { tire: number; x: number; y: number; alpha: number }[] = [],
  ) {
    for (const trail of this.trails) {
      trail.points.forEach((p) => {
        p.age += dt;
      });
      while (trail.points[0]?.age >= 12) trail.points.shift();
    }
    this.trails = this.trails.filter((t) => t.points.length > 0);
    this.patches.forEach((patch) => {
      patch.age += dt;
    });
    this.patches = this.patches.filter((patch) => patch.age < 12);
    const live = new Set(samples.map((p) => p.tire));
    for (const tire of this.active.keys())
      if (!live.has(tire)) this.active.delete(tire);
    for (const p of samples) {
      let trail = this.active.get(p.tire),
        last = trail?.points.at(-1);
      if (!last || Math.hypot(last.x - p.x, last.y - p.y) > 1.5) {
        trail = { tire: p.tire, points: [], alpha: p.alpha };
        this.trails.push(trail);
        this.active.set(p.tire, trail);
        last = undefined;
      }
      if (!last || Math.hypot(last.x - p.x, last.y - p.y) > 0.015)
        trail!.points.push({ x: p.x, y: p.y, age: 0 });
      else if (dt > 0) {
        // A spinning tire deposits rubber even when its contact patch stays still.
        let patch = this.patches.find(
          (q) => Math.hypot(q.x - p.x, q.y - p.y) < 0.08,
        );
        if (!patch) {
          patch = { x: p.x, y: p.y, age: 0, alpha: 0 };
          this.patches.push(patch);
        }
        patch.age = 0;
        patch.alpha = Math.min(0.72, patch.alpha + dt * p.alpha * 0.45);
      }
      trail!.alpha = Math.max(trail!.alpha, p.alpha);
    }
    while (this.trails.length > 32) {
      const old = this.trails.shift()!;
      if (this.active.get(old.tire) === old) this.active.delete(old.tire);
    }
    if (this.patches.length > 64)
      this.patches.splice(0, this.patches.length - 64);
    let excess = this.points - 1440;
    for (const trail of this.trails) {
      if (excess <= 0) break;
      const n = Math.min(excess, trail.points.length);
      trail.points.splice(0, n);
      excess -= n;
    }
  }
}
