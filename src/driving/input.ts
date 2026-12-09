import { clamp, neutral, type Controls } from "./physics";
import { typingTarget, type DrivingPreferences } from "./preferences";
type TiltEvent = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<string>;
};
function screenAngle() {
  const angle = screen.orientation?.angle ?? window.orientation ?? 0;
  return ((angle % 360) + 360) % 360;
}
export class DrivingInput {
  private keys = new Set<string>();
  touch = neutral();
  private touchPointers = new Map<number, Partial<Controls>>();
  private armed = false;
  private sessionInput: DrivingPreferences["input"] = "keys";
  private sessionControls: DrivingPreferences["controls"] = "both";
  private gamepadIndex = -1;
  get active() {
    return this.armed;
  }
  set active(on: boolean) {
    this.armed = on;
    if (on) {
      this.sensorAngle = screenAngle();
      this.sessionInput = this.prefs.input;
      this.sessionControls = this.prefs.controls;
      this.gamepadIndex =
        navigator
          .getGamepads?.()
          .find((p) => p?.connected && p.mapping === "standard")?.index ?? -1;
    }
  }
  pauseVersion = 0;
  private tilt = { steer: 0 };
  private calibration: { beta: number; gamma: number } | null = null;
  private sensorStarted = false;
  private firstReading: (() => void) | null = null;
  private cancelReading: (() => void) | null = null;
  private angle = 0;
  private sensorAngle = screenAngle();
  private tiltAttempt = 0;
  private permissionPending = false;
  constructor(
    private root: HTMLElement,
    public prefs: DrivingPreferences,
    private stop: () => void,
  ) {
    window.addEventListener("keydown", this.keydown);
    window.addEventListener("keyup", this.keyup);
    window.addEventListener("blur", this.blur);
    document.addEventListener("visibilitychange", this.visibility);
    document.addEventListener("pointerdown", this.pointer, true);
    document.addEventListener("focusin", this.focus);
    window.addEventListener("orientationchange", this.orientation);
    screen.orientation?.addEventListener("change", this.orientation);
    window.addEventListener("gamepaddisconnected", this.disconnected);
  }
  clear() {
    this.keys.clear();
    this.touch = neutral();
    this.touchPointers.clear();
    this.tilt = { steer: 0 };
  }
  holdTouch(id: number, patch: Partial<Controls>) {
    this.touchPointers.delete(id);
    this.touchPointers.set(id, patch);
    this.combineTouch();
  }
  updateTouch(id: number, patch: Partial<Controls>) {
    if (!this.touchPointers.has(id)) return;
    this.touchPointers.set(id, patch);
    this.combineTouch();
  }
  releaseTouch(id: number) {
    this.touchPointers.delete(id);
    this.combineTouch();
  }
  private combineTouch() {
    const value = neutral();
    for (const patch of this.touchPointers.values()) {
      if (patch.steer !== undefined) value.steer = patch.steer;
      if (patch.throttle !== undefined) value.throttle = patch.throttle;
      value.brake = Math.max(value.brake, patch.brake || 0);
      value.handbrake ||= !!patch.handbrake;
      if(patch.boost)value.boost=true;
    }
    this.touch = value;
  }
  park() {
    this.tiltAttempt++;
    this.permissionPending = false;
    this.cancelReading?.();
    this.active = false;
    this.clear();
    if (this.sensorStarted) {
      window.removeEventListener("deviceorientation", this.sensor);
      this.sensorStarted = false;
    }
  }
  private blur = () => {
    // A system permission sheet can blur the page before any controls are armed.
    if (this.permissionPending && !this.active && !document.hidden) return;
    this.pauseVersion++;
    this.park();
    this.stop();
  };
  private visibility = () => {
    if (document.hidden) this.blur();
  };
  private pointer = (e: PointerEvent) => {
    if (
      this.active &&
      e.target instanceof Node &&
      !this.root.contains(e.target) &&
      !(e.target instanceof Element && e.target.closest("[data-driving-hit]"))
    )
      this.blur();
  };
  private focus = (e: FocusEvent) => {
    if (
      this.active &&
      (typingTarget(e.target) ||
        (e.target instanceof Node &&
          !this.root.contains(e.target) &&
          !(
            e.target instanceof Element &&
            e.target.closest("[data-driving-hit]")
          )))
    )
      this.blur();
  };
  private orientation = () => {
    const angle = screenAngle();
    if (angle === this.sensorAngle) return;
    this.sensorAngle = angle;
    this.calibration = null;
    this.blur();
  };
  private disconnected = (event: GamepadEvent) => {
    if (
      this.active &&
      this.sessionInput === "gamepad" &&
      event.gamepad.index === this.gamepadIndex
    )
      this.blur();
  };
  private keydown = (e: KeyboardEvent) => {
    if (
      !this.active ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      typingTarget(e.target) ||
      document.querySelector('dialog[open],[aria-modal="true"]')
    )
      return;
    if (e.key === "Tab") {
      this.blur();
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      this.blur();
      return;
    }
    const arrow = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(
        e.code,
      ),
      wasd = ["KeyW", "KeyA", "KeyS", "KeyD"].includes(e.code);
    if (
      (arrow && this.sessionControls !== "wasd") ||
      (wasd && this.sessionControls !== "arrows") ||
      e.code === "Space" || e.code === 'KeyB'
    ) {
      e.preventDefault();
      this.keys.add(e.code);
    }
  };
  private keyup = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };
  private sensor = (e: DeviceOrientationEvent) => {
    if (
      e.beta === null ||
      e.gamma === null ||
      !Number.isFinite(e.beta) ||
      !Number.isFinite(e.gamma)
    )
      return;
    const orientation = screenAngle();
    if (orientation !== this.sensorAngle) {
      this.orientation();
      return;
    }
    if (!this.calibration) this.calibration = { beta: e.beta, gamma: e.gamma };
    const radians = (this.sensorAngle * Math.PI) / 180;
    const db = e.beta - this.calibration.beta,
      dg = e.gamma - this.calibration.gamma;
    const roll = dg * Math.cos(radians) + db * Math.sin(radians);
    const dz = (v: number, dead: number, range: number) =>
      Math.sign(v) * clamp((Math.abs(v) - dead) / range, 0, 1);
    this.tilt.steer += (dz(roll, 2, 22) - this.tilt.steer) * 0.2;
    this.angle = roll;
    this.firstReading?.();
  };
  async enableTilt() {
    this.park();
    const attempt = this.tiltAttempt;
    if (!window.isSecureContext)
      throw Error("Tilt needs HTTPS. Touch controls are ready on this link.");
    if (!("DeviceOrientationEvent" in window))
      throw Error("This browser has no tilt controls. Use touch controls.");
    const api = DeviceOrientationEvent as TiltEvent;
    if (api.requestPermission) {
      this.permissionPending = true;
      try {
        if ((await api.requestPermission()) !== "granted")
          throw Error("Motion access is off. Touch controls are ready.");
      } finally {
        if (this.tiltAttempt === attempt) this.permissionPending = false;
      }
    }
    if (this.tiltAttempt !== attempt)
      throw Error("Tilt was stopped. Press Play when you are ready.");
    this.calibration = null;
    this.sensorAngle = screenAngle();
    if (!this.sensorStarted) {
      window.addEventListener("deviceorientation", this.sensor);
      this.sensorStarted = true;
    }
    await new Promise<void>((resolve, reject) => {
      const finish = () => {
        clearTimeout(timeout);
        this.firstReading = null;
        this.cancelReading = null;
      };
      const timeout = setTimeout(() => {
        finish();
        this.park();
        reject(
          Error(
            "No tilt readings arrived. Use touch controls, or enable motion access in your browser.",
          ),
        );
      }, 2200);
      this.firstReading = () => {
        finish();
        resolve();
      };
      this.cancelReading = () => {
        finish();
        reject(Error("Tilt was stopped. Press Play when you are ready."));
      };
    });
  }
  calibrate() {
    this.calibration = null;
    this.tilt = { steer: 0 };
  }
  read(forwardSpeed: number): Controls {
    if (!this.active) return neutral();
    const forward = this.keys.has("ArrowUp") || this.keys.has("KeyW"),
      backward = this.keys.has("ArrowDown") || this.keys.has("KeyS");
    let throttle = Number(forward) - Number(backward);
    const lastSteer = [...this.keys]
      .reverse()
      .find((key) => ["ArrowRight", "KeyD", "ArrowLeft", "KeyA"].includes(key));
    let steer = lastSteer
      ? ["ArrowRight", "KeyD"].includes(lastSteer)
        ? 1
        : -1
      : 0;
    let brake = this.touch.brake,
      handbrake = this.keys.has("Space") || this.touch.handbrake;
    let boost=this.keys.has('KeyB')||!!this.touch.boost;
    if (forward && backward) {
      throttle = 1;
      brake = 1;
    }
    if (this.sessionInput === "tilt" && this.sensorStarted) {
      throttle = this.touch.throttle;
      steer = this.tilt.steer;
    }
    if (this.sessionInput === "touch") {
      throttle = this.touch.throttle;
      steer = this.touch.steer;
    }
    if (this.sessionInput === "gamepad") {
      const pad = navigator
        .getGamepads?.()
        .find(
          (p) =>
            p?.connected &&
            p.mapping === "standard" &&
            p.index === this.gamepadIndex,
        );
      if (pad) {
        const axis = pad.axes[0] || 0;
        steer = Math.abs(axis) < 0.12 ? 0 : axis;
        throttle = (pad.buttons[7]?.value || 0) - (pad.buttons[6]?.value || 0);
        handbrake = !!pad.buttons[0]?.pressed;
        brake = pad.buttons[1]?.value || 0;
        boost=!!pad.buttons[2]?.pressed;
      } else {
        this.blur();
        return neutral();
      }
    }
    if (
      (throttle < -0.05 && forwardSpeed > 0.45) ||
      (throttle > 0.05 && forwardSpeed < -0.45)
    ) {
      brake = Math.max(brake, Math.abs(throttle));
      throttle = 0;
    }
    return {
      throttle: clamp(throttle, -1, 1),
      steer: clamp(steer, -1, 1),
      brake,
      handbrake,
      ...(boost?{boost:true}:{}),
    };
  }
  status() {
    return {
      tiltAvailable: this.sensorStarted,
      calibrated: !!this.calibration,
      angle: this.angle,
    };
  }
  dispose() {
    this.park();
    window.removeEventListener("keydown", this.keydown);
    window.removeEventListener("keyup", this.keyup);
    window.removeEventListener("blur", this.blur);
    document.removeEventListener("visibilitychange", this.visibility);
    document.removeEventListener("pointerdown", this.pointer, true);
    document.removeEventListener("focusin", this.focus);
    window.removeEventListener("orientationchange", this.orientation);
    screen.orientation?.removeEventListener("change", this.orientation);
    window.removeEventListener("gamepaddisconnected", this.disconnected);
    if (this.sensorStarted)
      window.removeEventListener("deviceorientation", this.sensor);
  }
}
