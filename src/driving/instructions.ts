import type { DrivingPreferences } from "./preferences";
export function drivingInstructions(
  p: Pick<DrivingPreferences, "input" | "controls">,
) {
  if (p.input === "touch")
    return "Hold ↑ forward · ↓ brake/reverse · ←/→ steer · Handbrake and Boost beside the pedals · Park at the top left";
  if (p.input === "tilt")
    return "Tilt to steer · Hold ↑ forward · ↓ brake/reverse · Handbrake / Boost beside the pedals · Park at the top left";
  if (p.input === "gamepad")
    return "Left stick steer · Right trigger forward · Left trigger brake/reverse · A handbrake · X boost · Park at the top left";
  const forward =
    p.controls === "arrows" ? "↑" : p.controls === "wasd" ? "W" : "W/↑";
  const reverse =
    p.controls === "arrows" ? "↓" : p.controls === "wasd" ? "S" : "S/↓";
  const steer =
    p.controls === "arrows"
      ? "←/→"
      : p.controls === "wasd"
        ? "A/D"
        : "A/D or ←/→";
  return `${forward} accelerate · ${reverse} brake/reverse · ${steer} steer · Space handbrake · B boost · Esc park`;
}
