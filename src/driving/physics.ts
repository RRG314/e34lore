import { stockTune, type DrivingTune } from "./tuning";
import { jumpRamp, rampDimensions, rampGrade, rampHeight, rampLocal, type RampSetup } from "./ramps";
/** Planar rear-drive bicycle model. SI units; handling assists are arcade tuning. */
export type Controls = {
  throttle: number;
  brake: number;
  steer: number;
  handbrake: boolean;
  boost?: boolean;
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
  ramp?: RampSetup;
  anchor?:'left'|'right';
};
export type VehicleDynamics = {
  wheelbase: number;
  length: number;
  width: number;
  mass: number;
  force: number;
  radius: number;
  powertrain?: {powerKW:number;torqueNm:number;ratios:readonly number[];finalDrive:number;redline:number;spoolStart:number;spoolFull:number;spoolSeconds:number;offBoost:number;speedLimit:number};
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
  pitchRate: number;
  rollRate: number;
  height: number;
  vertical: number;
  grounded: boolean;
  compression: number;
  jumps: number;
  landings: number;
  airTime: number;
  lastJump: number;
  lastTrick: number;
  tricks: number;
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
  boostCharge:number;
  boostActive:boolean;
  turbo:number;
  rpm:number;
  gear:number;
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
export const obstacleShape = (kind: ObstacleKind,ramp?:RampSetup) =>
  ({
    cone: [0.36, 0.36, 12],
    barrier: [1.9, 0.45, 0],
    barrel: [0.45, 0.45, 18],
    tires: [0.65, 0.65, 35],
    gate: [2.5, 0.15, 0],
    ramp: [rampDimensions(ramp).halfWidth,rampDimensions(ramp).halfLength,0],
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
    pitchRate: 0,
    rollRate: 0,
    height: 0,
    vertical: 0,
    grounded: true,
    compression: 0,
    jumps: 0,
    landings: 0,
    airTime: 0,
    lastJump: 0,
    lastTrick: 0,
    tricks: 0,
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
    boostCharge:1,boostActive:false,turbo:0,rpm:900,gear:1,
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
  private boostLocked=false;
  private parkedGates = new Set<string>();
  private takeoff: { x: number; y: number } | null = null;
  private airDistance = 0;
  private airPitch = 0;
  private airRoll = 0;
  private lastRamp: RampSetup | undefined;
  private supportHeight=0;
  private supportingRamps = new Set<string>();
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
  }
  setPageBounds(top: number, bottom: number) {
    this.top = top;
    this.bottom = Math.max(top + 12, bottom);
  }
  park() {
    this.car.vx = this.car.vy = this.car.yawRate = this.car.wheelspin = 0;
    this.car.roll = this.car.pitch = this.car.braking = 0;
    this.car.boostActive=false;this.car.turbo=0;
    this.accumulator = 0;
  }
  repair() {
    this.car.damage.fill(0);
    this.car.impacts = 0;
    this.car.height = this.car.vertical = 0;
    this.car.grounded = true;
    this.car.compression = 0;
    this.takeoff = null;
    this.park();
    this.settle();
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
      for (const o of [...this.obstacles, ...this.courseObstacles]) {
        if (o.loading) continue;
        if (o.kind === "ramp") {
          if(this.supportingRamps.has(o.id)&&(c.grounded||(c.vertical<=0&&c.height+.12>=this.supportHeight)))continue;
          const p = rampLocal(x, y, o);
          const dimensions=rampDimensions(o.ramp);
          // The low lip is driveable. The sides and raised end are solid below the deck.
          if (c.height + 0.16 >= rampHeight(clamp(p.y,-dimensions.halfLength,dimensions.halfLength),o.ramp,p.x)) continue;
        } else if (c.height > (o.kind === "cabinet" ? 1.3 : o.kind === "barrier" ? 0.9 : 0.65)) continue;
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
        const [w, h] = obstacleShape(o.kind,o.ramp),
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
  private tireSupport() {
    const c = this.car, v = this.vehicle, cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
    // Four tire contact patches establish the support plane. Beyond the raised edge,
    // retain its tangent only while the rear tires are still on the deck.
    const tires = [
      [v.wheelbase / 2, -v.width * 0.39], [v.wheelbase / 2, v.width * 0.39],
      [-v.wheelbase / 2, -v.width * 0.39], [-v.wheelbase / 2, v.width * 0.39],
    ];
    let support = [0, 0, 0, 0];
    this.supportingRamps.clear();
    for (const ramp of this.obstacles) {
      if (ramp.kind !== "ramp" || ramp.loading) continue;
      const patches = tires.map(([x, y]) => rampLocal(c.x + cs * x - sn * y, c.y + sn * x + cs * y, ramp));
      const dimensions=rampDimensions(ramp.ramp);
      const inside = patches.some(p => Math.abs(p.x) < dimensions.halfWidth && Math.abs(p.y) <= dimensions.halfLength);
      if (!inside) continue;
      this.supportingRamps.add(ramp.id);
      this.lastRamp=ramp.ramp;
      support = support.map((h, i) => {
        const p = patches[i];
        if (Math.abs(p.x) >= dimensions.halfWidth || p.y > dimensions.halfLength) return h;
        if (p.y < -dimensions.halfLength && !c.grounded) return h;
        return Math.max(h,ramp.ramp?rampHeight(p.y,ramp.ramp,p.x,true):(jumpRamp.halfLength-p.y)*rampGrade);
      });
    }
    return support;
  }
  settle() {
    const c=this.car;
    c.grounded=true;
    const support=this.tireSupport(), front=(support[0]+support[1])/2, rear=(support[2]+support[3])/2;
    c.height=(front+rear)/2;c.vertical=0;c.compression=0;this.takeoff=null;
    c.pitchRate=c.rollRate=0;
    c.pitch=Math.atan2(front-rear,this.vehicle.wheelbase);
    c.roll=Math.atan2((support[0]+support[2]-support[1]-support[3])/2,this.vehicle.width*.78);
  }
  private verticalStep(dt: number, acceleration: number, lateralAcceleration: number,controls:Controls) {
    const c=this.car,v=this.vehicle,support=this.tireSupport();
    const front = (support[0] + support[1]) / 2, rear = (support[2] + support[3]) / 2;
    const floor = (front + rear) / 2, before = c.height;
    this.supportHeight=floor;
    const canReach = floor - before < 0.12;
    const attached = c.grounded && canReach && before - floor < 0.035;
    c.compression *= Math.exp(-dt * 10);
    if (attached) {
      c.height = floor;
      c.vertical = clamp((floor - before) / dt, -6, 6);
    } else {
      if (c.grounded && before > 0.15) {
        c.jumps++;
        this.takeoff = {x:c.x,y:c.y};
        this.airDistance=this.airPitch=this.airRoll=0;
        const type=this.lastRamp?.type;
        if(type==='bank-left'||type==='bank-right')c.rollRate=(type==='bank-left'?1:-1)*(5+(this.lastRamp!.angle-8)/12);
        if(type==='kicker')c.pitchRate=Math.max(c.pitchRate,1.4);
      }
      c.grounded = false;
      c.vertical -= 9.81 * dt;
      c.height += c.vertical * dt;
      c.airTime += dt;
      this.airDistance+=Math.hypot(c.vx,c.vy)*dt;
      if (canReach && c.height <= floor && c.vertical <= 0) {
        if (this.takeoff) {
          c.landings++;
          c.lastJump = this.airDistance;
          c.lastTrick=Math.floor((Math.abs(this.airPitch)+.15)/(2*Math.PI))+Math.floor((Math.abs(this.airRoll)+.15)/(2*Math.PI));
          c.tricks+=c.lastTrick;
          this.takeoff = null;
          c.compression = Math.min(0.085, -c.vertical * 0.012);
          if (c.vertical < -5) {
            this.contacts.push({ x: c.x, y: c.y, speed: -c.vertical, region: 0 });
            if (this.damageEnabled) c.damage[0] = clamp(c.damage[0] + (-c.vertical - 5) * 0.015, 0, 1);
          }
        }
        c.height = floor;
        c.vertical = 0;
        c.grounded = true;
        c.pitch=Math.atan2(Math.sin(c.pitch),Math.cos(c.pitch));
        c.roll=Math.atan2(Math.sin(c.roll),Math.cos(c.roll));
        c.pitchRate=c.rollRate=0;
      }
    }
    c.height = Math.max(0, c.height);
    if (c.grounded) {
      const beforePitch=c.pitch,beforeRoll=c.roll;
      const gradePitch = Math.atan2(front - rear, v.wheelbase);
      const gradeRoll = Math.atan2((support[0] + support[2] - support[1] - support[3]) / 2, v.width * 0.78);
      c.pitch += (gradePitch + clamp(acceleration * 0.008, -0.075, 0.075) - c.pitch) * Math.min(1, dt * 14);
      c.roll += (gradeRoll + clamp(lateralAcceleration * 0.008, -0.1, 0.1) - c.roll) * Math.min(1, dt * 10);
      c.pitchRate=clamp((c.pitch-beforePitch)/dt,-4,4);
      c.rollRate=clamp((c.roll-beforeRoll)/dt,-4,4);
      if(floor<.02)this.lastRamp=undefined;
    } else {
      if(controls.handbrake){c.rollRate+=controls.steer*4*dt;c.pitchRate+=(controls.throttle-controls.brake)*4*dt;}
      else if(!this.lastRamp||this.lastRamp.type==='straight'||this.lastRamp.type==='landing')c.pitchRate+=(-.18-c.pitchRate)*Math.min(1,dt*2);
      c.pitchRate=clamp(c.pitchRate,-8,8);c.rollRate=clamp(c.rollRate,-9,9);
      c.pitch+=c.pitchRate*dt;c.roll+=c.rollRate*dt;
      this.airPitch+=c.pitchRate*dt;this.airRoll+=c.rollRate*dt;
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
    if(!raw.boost&&c.boostCharge>.35)this.boostLocked=false;
    c.boostActive=!!raw.boost&&throttle>.1&&c.grounded&&!this.boostLocked&&c.boostCharge>0;
    if(c.boostActive){c.boostCharge=Math.max(0,c.boostCharge-dt/3);if(c.boostCharge===0)this.boostLocked=true;}
    else if(!raw.boost)c.boostCharge=Math.min(1,c.boostCharge+dt/9);
    let wheelForce=v.force;
    if(v.powertrain){
      const p=v.powertrain,roadRpm=(gear:number)=>Math.abs(u)/v.radius*p.ratios[gear-1]*p.finalDrive*60/(2*Math.PI);
      c.gear=clamp(c.gear,1,p.ratios.length);
      if(roadRpm(c.gear)>p.redline*.94&&c.gear<p.ratios.length)c.gear++;
      else if(c.gear>1&&roadRpm(c.gear)<2200&&roadRpm(c.gear-1)<p.redline*.9)c.gear--;
      c.rpm=clamp(Math.max(900,roadRpm(c.gear),Math.abs(throttle)*(2100+c.wheelspin*120)),900,p.redline);
      const spool=clamp((c.rpm-p.spoolStart)/(p.spoolFull-p.spoolStart),0,1)*Math.max(0,throttle);
      c.turbo+=(spool-c.turbo)*(1-Math.exp(-dt/(spool>c.turbo?p.spoolSeconds:.14)));
      const torque=p.torqueNm*(p.offBoost+(1-p.offBoost)*c.turbo);
      wheelForce=Math.min(v.force,torque*p.ratios[c.gear-1]*p.finalDrive*.88/v.radius,p.powerKW*1000*.88/Math.max(4,Math.abs(u)));
    }
    const speedLimit=(v.powertrain?.speedLimit??13)*(c.boostActive?1.28:1);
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
    const contact = c.grounded ? 1 : 0;
    const loadShift = c.pitch * v.mass * 2,
      frontLoad = v.mass * 9.81 * 0.51 - loadShift,
      rearLoad = v.mass * 9.81 * 0.49 + loadShift;
    const reverseLimit = throttle < 0 ? clamp((8 + u) / 3, 0, 1) : 1;
    const drive =
      (throttle *
        reverseLimit *
        (throttle > 0 ? clamp((speedLimit - u) / 2, 0, 1) : 1) *
        wheelForce * (c.boostActive?1.38:1) *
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
    const rearLimit = Math.max(0, rearLoad * rearGrip*(c.boostActive?1.12:1)),
      longForce = clamp(drive, -rearLimit, rearLimit) * contact;
    const lateralLimit = Math.sqrt(
      Math.max(
        0,
        rearLimit * rearLimit -
          Math.min(rearLimit * rearLimit * 0.9, longForce * longForce * 0.72),
      ),
    );
    const fyFront =
      -Math.tanh(frontSlip * 6) *
      Math.max(0, frontLoad * this.grip * this.tuning.grip) * contact;
    const fyRear = -Math.tanh(rearSlip * 5) * lateralLimit * contact;
    const braking =
      (brake * v.mass * 9 * this.tuning.brakes +
        (raw.handbrake ? v.mass * (throttle > 0.3 ? 0.35 : 4) : 0)) *
      Math.tanh(u * 3) * contact;
    const resistance = (100 * contact + speed * speed * 0.48) * Math.tanh(u * 3);
    const ax =
      (longForce - braking - resistance) / v.mass + lateral * c.yawRate;
    const ay = (fyFront + fyRear) / v.mass - u * c.yawRate;
    u += ax * dt;
    lateral += ay * dt;
    const inertia = (v.mass * (v.length * v.length + v.width * v.width)) / 12;
    let yawAccel = (lf * fyFront - lr * fyRear) / inertia;
    if (this.assist && c.grounded) {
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
    for (const o of this.obstacles) {
      if(Math.abs(o.vx)+Math.abs(o.vy)>1e-6){
        o.x=clamp(o.x+o.vx*dt,-this.width/2+.25,this.width/2-.25);
        o.y=clamp(o.y+o.vy*dt,this.top+.25,this.bottom-.25);
      }
      o.vx *= Math.exp(-dt * 4);
      o.vy *= Math.exp(-dt * 4);
    }
    this.verticalStep(dt, ax, -(fyFront + fyRear) / v.mass,raw);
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
