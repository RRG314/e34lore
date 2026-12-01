import { stockTune, type DrivingTune } from "./tuning";
/** Planar rear-drive bicycle model. SI units; handling assists are arcade tuning. */
export type Controls = {
  throttle: number;
  brake: number;
  steer: number;
  handbrake: boolean;
};
export type ObstacleKind =
  | "cone"
  | "barrier"
  | "barrel"
  | "tires"
  | "gate"
  | "ramp"
  | "cabinet";
export type Obstacle = {
  id: string;
  kind: ObstacleKind;
  x: number;
  y: number;
  angle: number;
  vx: number;
  vy: number;
  anchored?: boolean;
  loading?: boolean;
};
export type VehicleDynamics = {
  wheelbase: number;
  length: number;
  width: number;
  mass: number;
  force: number;
  radius: number;
};
export type CarState = {
  x: number;
  y: number;
  yaw: number;
  vx: number;
  vy: number;
  yawRate: number;
  steer: number;
  wheel: number;
  rearWheel: number;
  braking: number;
  wheelspin: number;
  slip: number;
  roll: number;
  pitch: number;
  height: number;
  vertical: number;
  damage: number[];
  distance: number;
  drift: number;
  bestDrift: number;
  chain: number;
  cleanDistance: number;
  time: number;
  impacts: number;
  parking: number;
  parkingHold: number;
};
export type Contact = { x: number; y: number; speed: number; region: number };
export const neutral = (): Controls => ({
  throttle: 0,
  brake: 0,
  steer: 0,
  handbrake: false,
});
export const clamp = (v: number, a: number, b: number) =>
  Math.max(a, Math.min(b, v));
export const obstacleShape = (kind: ObstacleKind) =>
  ({
    cone: [0.36, 0.36, 12],
    barrier: [1.9, 0.45, 0],
    barrel: [0.45, 0.45, 18],
    tires: [0.65, 0.65, 35],
    gate: [2.5, 0.15, 0],
    ramp: [1.3, 1.6, 0],
    cabinet: [0.7, 0.4, 120],
  })[kind];
export function newCar(x = 0, y = 0): CarState {
  return {
    x,
    y,
    yaw: -Math.PI / 2,
    vx: 0,
    vy: 0,
    yawRate: 0,
    steer: 0,
    wheel: 0,
    rearWheel: 0,
    braking: 0,
    wheelspin: 0,
    slip: 0,
    roll: 0,
    pitch: 0,
    height: 0,
    vertical: 0,
    damage: [0, 0, 0, 0],
    distance: 0,
    drift: 0,
    bestDrift: 0,
    chain: 0,
    cleanDistance: 0,
    time: 0,
    impacts: 0,
    parking: 0,
    parkingHold: 0,
  };
}
export class DrivingSimulation {
  car = newCar();
  obstacles: Obstacle[] = [];
  courseObstacles: Obstacle[] = [];
  panelProxies: { x: number; y: number; radius: number }[] = [];
  contacts: Contact[] = [];
  width = 40;
  height = 26;
  top = -13;
  bottom = 13;
  grip = 1;
  tuning: DrivingTune = stockTune();
  scrollTopOpen = false;
  scrollBottomOpen = false;
  pageLeftOpen = false;
  pageRightOpen = false;
  assist = true;
  damageEnabled = true;
  private accumulator = 0;
  private parkedGates = new Set<string>();
  readonly dt = 1 / 120;
  constructor(public vehicle: VehicleDynamics) {}
  resize(width: number, height: number) {
    this.width = Math.max(12, width);
    this.height = Math.max(12, height);
    this.top = -this.height / 2;
    this.bottom = this.height / 2;
    const { car: c } = this,
      r = this.vehicle.length * 0.51;
    c.x = clamp(c.x, -this.width / 2 + r, this.width / 2 - r);
    c.y = clamp(c.y, -this.height / 2 + r, this.height / 2 - r);
    for (const o of this.obstacles) {
      o.x = clamp(o.x, -this.width / 2 + 2.5, this.width / 2 - 2.5);
      o.y = clamp(o.y, -this.height / 2 + 2, this.height / 2 - 2);
    }
  }
  setPageBounds(top: number, bottom: number) {
    this.top = top;
    this.bottom = Math.max(top + 12, bottom);
  }
  park() {
    this.car.vx = this.car.vy = this.car.yawRate = this.car.wheelspin = 0;
    this.car.roll = this.car.pitch = this.car.braking = 0;
    this.accumulator = 0;
  }
  repair() {
    this.car.damage.fill(0);
    this.car.impacts = 0;
    this.car.height = this.car.vertical = 0;
    this.park();
  }
  advance(seconds: number, controls: Controls) {
    this.contacts.length = 0;
    this.accumulator += clamp(seconds, 0, 0.1);
    let steps = 0;
    while (this.accumulator + 1e-10 >= this.dt && steps++ < 12) {
      this.step(this.dt, controls);
      this.accumulator -= this.dt;
    }
    this.accumulator = Math.max(0, this.accumulator);
  }
  private hit(
    nx: number,
    ny: number,
    penetration: number,
    x: number,
    y: number,
    other?: Obstacle,
  ) {
    const c = this.car,
      v = this.vehicle;
    const ovx = other?.vx || 0,
      ovy = other?.vy || 0;
    const closing = (c.vx - ovx) * nx + (c.vy - ovy) * ny;
    c.x += nx * penetration;
    c.y += ny * penetration;
    if (closing >= 0) return;
    const mass = other && !other.anchored ? obstacleShape(other.kind)[2] : 0;
    const transfer = mass ? mass / (mass + v.mass) : 1;
    const impulse = -closing * 1.22 * transfer;
    c.vx += nx * impulse;
    c.vy += ny * impulse;
    c.yawRate = clamp(
      c.yawRate + ((x - c.x) * ny - (y - c.y) * nx) * impulse * 0.08,
      -3,
      3,
    );
    if (other && mass) {
      const kick = Math.min(12, -closing * (1 - transfer));
      other.vx -= nx * kick;
      other.vy -= ny * kick;
    }
    if (-closing < 1.4) return;
    const longitudinal =
      Math.cos(c.yaw) * (x - c.x) + Math.sin(c.yaw) * (y - c.y);
    const lateral = -Math.sin(c.yaw) * (x - c.x) + Math.cos(c.yaw) * (y - c.y);
    const region =
      Math.abs(longitudinal) > Math.abs(lateral)
        ? longitudinal > 0
          ? 0
          : 1
        : lateral > 0
          ? 2
          : 3;
    if (this.damageEnabled)
      c.damage[region] = clamp(
        c.damage[region] + -closing * 0.025 * Math.max(0.15, transfer),
        0,
        1,
      );
    c.cleanDistance = 0;
    c.chain = 0;
    c.impacts++;
    if (this.contacts.length < 12)
      this.contacts.push({ x, y, speed: -closing, region });
  }
  private collide() {
    const c = this.car,
      v = this.vehicle,
      cs = Math.cos(c.yaw),
      sn = Math.sin(c.yaw);
    // Three overlapping swept-step proxies cover nose, cabin and tail, including open-panel clearance.
    const proxies = [-v.length * 0.3, 0, v.length * 0.3]
      .map((x) => ({ x, y: 0, radius: v.width * 0.49 }))
      .concat(this.panelProxies);
    for (const proxy of proxies) {
      const radius = proxy.radius;
      let x = c.x + cs * proxy.x - sn * proxy.y,
        y = c.y + sn * proxy.x + cs * proxy.y;
      for (const [nx, ny, gap] of [
        [1, 0, -this.width / 2 + radius - x],
        [-1, 0, x + radius - this.width / 2],
        [0, 1, this.top + radius - y],
        [0, -1, y + radius - this.bottom],
      ]) {
        if (
          (nx === 1 && this.pageLeftOpen) ||
          (nx === -1 && this.pageRightOpen) ||
          (ny === 1 && this.scrollTopOpen) ||
          (ny === -1 && this.scrollBottomOpen)
        )
          continue;
        if (gap > 0) {
          this.hit(nx, ny, gap, x - nx * radius, y - ny * radius);
          x = c.x + cs * proxy.x - sn * proxy.y;
          y = c.y + sn * proxy.x + cs * proxy.y;
        }
      }
      if (c.height > 0.5) continue;
      for (const o of [...this.obstacles, ...this.courseObstacles]) {
        if (o.loading) continue;
        if (o.kind === "ramp") continue;
        if (o.kind === "gate") {
          const cs = Math.cos(o.angle),
            sn = Math.sin(o.angle);
          for (const side of [-1, 1]) {
            const gx = o.x + cs * side * 2.5,
              gy = o.y + sn * side * 2.5,
              dx = x - gx,
              dy = y - gy,
              dist = Math.hypot(dx, dy);
            if (dist < radius + 0.16)
              this.hit(
                dx / Math.max(0.001, dist),
                dy / Math.max(0.001, dist),
                radius + 0.16 - dist,
                gx,
                gy,
              );
          }
          continue;
        }
        const [w, h] = obstacleShape(o.kind),
          oc = Math.cos(o.angle),
          os = Math.sin(o.angle);
        const dx = x - o.x,
          dy = y - o.y,
          lx = oc * dx + os * dy,
          ly = -os * dx + oc * dy;
        const qx = clamp(lx, -w, w),
          qy = clamp(ly, -h, h),
          ex = lx - qx,
          ey = ly - qy,
          dist = Math.hypot(ex, ey);
        if (dist >= radius) continue;
        let nx: number, ny: number, depth: number;
        if (dist > 0.0001) {
          nx = ex / dist;
          ny = ey / dist;
          depth = radius - dist;
        } else if (w - Math.abs(lx) < h - Math.abs(ly)) {
          nx = lx >= 0 ? 1 : -1;
          ny = 0;
          depth = radius + w - Math.abs(lx);
        } else {
          nx = 0;
          ny = ly >= 0 ? 1 : -1;
          depth = radius + h - Math.abs(ly);
        }
        this.hit(
          oc * nx - os * ny,
          os * nx + oc * ny,
          depth,
          o.x + oc * qx - os * qy,
          o.y + os * qx + oc * qy,
          o,
        );
        x = c.x + cs * proxy.x - sn * proxy.y;
        y = c.y + sn * proxy.x + cs * proxy.y;
      }
    }
  }
  private step(dt: number, raw: Controls) {
    const c = this.car,
      v = this.vehicle,
      cs = Math.cos(c.yaw),
      sn = Math.sin(c.yaw);
    let u = cs * c.vx + sn * c.vy,
      lateral = -sn * c.vx + cs * c.vy;
    const speed = Math.hypot(u, lateral),
      throttle = clamp(raw.throttle, -1, 1),
      brake = clamp(raw.brake, 0, 1);
    const parkingSteer = 0.15 * Math.max(0, 1 - speed / 7);
    const maxSteer =
        ((0.65 + parkingSteer) * this.tuning.steering) / (1 + speed * 0.025),
      desired = clamp(raw.steer, -1, 1) * maxSteer;
    c.steer += (desired - c.steer) * Math.min(1, dt * 9 * this.tuning.response);
    const lf = v.wheelbase * 0.49,
      lr = v.wheelbase - lf;
    const regular = Math.max(2.6, Math.abs(u));
    const frontSlip =
      Math.atan2(lateral + lf * c.yawRate, regular) -
      c.steer * Math.tanh(u * 1.5);
    const rearSlip = Math.atan2(lateral - lr * c.yawRate, regular);
    const loadShift = c.pitch * v.mass * 2,
      frontLoad = v.mass * 9.81 * 0.51 - loadShift,
      rearLoad = v.mass * 9.81 * 0.49 + loadShift;
    const reverseLimit = throttle < 0 ? clamp((8 + u) / 3, 0, 1) : 1;
    const drive =
      (throttle *
        reverseLimit *
        (throttle > 0 ? clamp((13 - u) / 2, 0, 1) : 1) *
        v.force *
        this.tuning.power *
        (1 - Math.min(0.2, c.damage.reduce((a, b) => a + b) * 0.04))) /
      (1 + Math.max(0, u - 13) * 0.075);
    const rearGrip =
      this.grip *
      this.tuning.grip *
      this.tuning.rearGrip *
      (1 - this.tuning.differential * Math.max(0, throttle) * 0.16) *
      (raw.handbrake ? (throttle > 0.3 ? 0.48 : 0.24) : 1) *
      (brake > 0.1 && throttle > 0.3 ? 0.55 : 1);
    const rearLimit = Math.max(0, rearLoad * rearGrip),
      longForce = clamp(drive, -rearLimit, rearLimit);
    const lateralLimit = Math.sqrt(
      Math.max(
        0,
        rearLimit * rearLimit -
          Math.min(rearLimit * rearLimit * 0.9, longForce * longForce * 0.72),
      ),
    );
    const fyFront =
      -Math.tanh(frontSlip * 6) *
      Math.max(0, frontLoad * this.grip * this.tuning.grip);
    const fyRear = -Math.tanh(rearSlip * 5) * lateralLimit;
    const braking =
      (brake * v.mass * 9 * this.tuning.brakes +
        (raw.handbrake ? v.mass * (throttle > 0.3 ? 0.35 : 4) : 0)) *
      Math.tanh(u * 3);
    const resistance = (100 + speed * speed * 0.48) * Math.tanh(u * 3);
    const ax =
      (longForce - braking - resistance) / v.mass + lateral * c.yawRate;
    const ay = (fyFront + fyRear) / v.mass - u * c.yawRate;
    u += ax * dt;
    lateral += ay * dt;
    const inertia = (v.mass * (v.length * v.length + v.width * v.width)) / 12;
    let yawAccel = (lf * fyFront - lr * fyRear) / inertia;
    if (this.assist) {
      // Damp rotation; leave translation and tire slip to the tire forces.
      // Countersteering can catch a long slide without prescribing its path.
      const countersteering = c.steer * u * c.yawRate < 0;
      yawAccel -= c.yawRate * (countersteering ? 3.5 : 0.8);
    }
    c.yawRate = clamp(c.yawRate + yawAccel * dt, -3.6, 3.6);
    if (speed < 0.12 && !throttle) {
      u *= 0.9;
      lateral *= 0.8;
      c.yawRate *= 0.85;
    }
    c.yaw += c.yawRate * dt;
    c.yaw = Math.atan2(Math.sin(c.yaw), Math.cos(c.yaw));
    const nc = Math.cos(c.yaw),
      ns = Math.sin(c.yaw);
    c.vx = nc * u - ns * lateral;
    c.vy = ns * u + nc * lateral;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.slip = Math.max(Math.abs(frontSlip), Math.abs(rearSlip));
    c.wheelspin +=
      (((Math.abs(drive) > rearLimit * 0.95 && Math.abs(u) < 5) ||
      (brake > 0.1 && throttle > 0.3)
        ? throttle * 20
        : 0) -
        c.wheelspin) *
      Math.min(1, dt * 5);
    c.wheel += (u / v.radius) * dt;
    c.rearWheel +=
      (raw.handbrake && throttle <= 0.3 ? 0 : u / v.radius + c.wheelspin) * dt;
    c.braking = brake;
    c.roll +=
      (clamp((-(fyFront + fyRear) / v.mass) * 0.008, -0.1, 0.1) - c.roll) *
      dt *
      6;
    c.pitch += (clamp(ax * 0.008, -0.075, 0.075) - c.pitch) * dt * 5;
    for (const o of this.obstacles) {
      o.x = clamp(o.x + o.vx * dt, -this.width / 2 + 2, this.width / 2 - 2);
      o.y = clamp(o.y + o.vy * dt, this.top + 1.7, this.bottom - 1.7);
      o.vx *= Math.exp(-dt * 4);
      o.vy *= Math.exp(-dt * 4);
      if (o.kind === "ramp") {
        const oc = Math.cos(o.angle),
          os = Math.sin(o.angle),
          dx = c.x - o.x,
          dy = c.y - o.y;
        const ly = -dx * os + dy * oc,
          rise = ((1.6 - ly) / 3.2) * 0.65;
        if (
          Math.abs(dx * oc + dy * os) < 1.3 &&
          Math.abs(ly) < 1.6 &&
          c.height < rise + 0.1
        ) {
          c.height = Math.max(c.height, rise);
          c.vertical = Math.max(
            0,
            Math.min(3.4, ((c.vx * os - c.vy * oc) * 0.65) / 3.2),
          );
        }
      }
    }
    c.vertical -= 9.81 * dt;
    c.height = Math.max(0, c.height + c.vertical * dt);
    if (!c.height) c.vertical = 0;
    this.collide();
    const traveled = speed * dt;
    c.distance += traveled;
    c.cleanDistance += traveled;
    c.time += dt;
    const gate = this.obstacles.find((o) => {
      if (o.kind !== "gate" || this.parkedGates.has(o.id)) return false;
      const dx = c.x - o.x,
        dy = c.y - o.y,
        a = Math.cos(o.angle),
        b = Math.sin(o.angle),
        ly = -b * dx + a * dy;
      const heading = Math.abs(Math.cos(c.yaw - o.angle));
      return (
        Math.abs(a * dx + b * dy) < 0.85 &&
        ly < -1.8 &&
        ly > -4.5 &&
        heading < 0.15 &&
        speed < 0.16 &&
        c.cleanDistance > 3
      );
    });
    c.parkingHold = gate ? c.parkingHold + dt : 0;
    if (gate && c.parkingHold > 2) {
      this.parkedGates.add(gate.id);
      c.parking++;
      c.parkingHold = 0;
    }
    const angle = Math.abs(Math.atan2(lateral, Math.max(0.01, Math.abs(u))));
    if (speed > 3 && speed < 25 && angle > 0.16 && angle < 1.3 && !c.height) {
      const score = traveled * angle * 10;
      c.drift += score;
      c.chain += score;
      c.bestDrift = Math.max(c.bestDrift, c.chain);
    } else c.chain = Math.max(0, c.chain - dt * 20);
  }
}
