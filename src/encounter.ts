import { clear, dist, H, type Block, type Pos, type Stage } from "./rules.ts";

// A glance and a departure have different thresholds. Looking along the
// edge of the screen should never make the shadow disappear in view.
export class AfterCall {
  phase: "still" | "steps" | "waiting" | "watched" | "gone" | "prints" =
    "still";
  age = 0;
  away = 0;
  steps = 0;
  get cast() {
    return this.phase === "waiting" || this.phase === "watched";
  }
  get quiet() {
    return this.phase !== "still" && this.phase !== "prints";
  }
  start() {
    if (this.phase === "still") this.phase = "steps";
  }
  tick(dt: number, looking: boolean, inView: boolean) {
    if (!this.quiet) return;
    this.age += dt;
    if (this.phase === "steps") {
      if (this.age >= [0.52, 1.29, 2.17][this.steps]) this.steps++;
      if (this.age >= 2.32) {
        this.phase = "waiting";
        this.age = 0;
      }
    } else if (this.phase === "waiting") {
      if (looking) {
        this.phase = "watched";
        this.age = 0;
      } else if (this.age > 10 && !inView) {
        this.phase = "gone";
        this.age = 0;
      }
    } else if (this.phase === "watched") {
      this.away = inView ? 0 : this.away + dt;
      if (this.away > 0.22) {
        this.phase = "gone";
        this.age = 0;
      }
    } else if (this.phase === "gone" && this.age > 0.68) {
      this.phase = "prints";
      this.age = 0;
    }
  }
}
export type SoundEvent = {
  at: Pos;
  kind: "step" | "run" | "clock" | "chain" | "flash";
};
const range = { step: 2.85, run: 10, clock: 16, chain: 20, flash: 5 };
const separation = (a: Pos, b: Pos) => Math.hypot(dist(a, b), a.y - b.y);
export function audible(observer: Pos, event: SoundEvent, blocks: Block[]) {
  const d = separation(observer, event.at);
  const transmission = clear(observer, event.at, blocks)
    ? 1
    : Math.abs(observer.y - event.at.y) > 2
      ? 0.46
      : 0.63;
  return d < range[event.kind] * transmission;
}
export function visible(
  observer: Pos,
  yaw: number,
  p: Pos,
  lit: boolean,
  low: boolean,
  blocks: Block[],
) {
  const d = separation(observer, p);
  if (d > (lit ? 9.5 : low ? 2.25 : 4.8) || !clear(observer, p, blocks))
    return false;
  const dot =
    (p.x - observer.x) * Math.sin(yaw) + (p.z - observer.z) * Math.cos(yaw);
  return (
    d < 0.94 || dot > dist(p, observer) * (lit ? -0.25 : low ? 0.55 : 0.29)
  );
}
export type Mode = "patrol" | "investigate" | "chase" | "search";
export class Attention {
  mode: Mode = "patrol";
  source?: SoundEvent["kind"];
  target: Pos = { x: 0, y: 0, z: 0 };
  notice = 0;
  memory = 0;
  sweep = 0;
  grace = 0;
  reach = 0;
  warning = 0;
  reset(grace = 0) {
    this.mode = "patrol";
    this.notice = this.memory = this.sweep = 0;
    this.grace = grace;
    this.reach = this.warning = 0;
    this.source = undefined;
    this.target = { x: 0, y: 0, z: 0 };
  }
  tick(
    dt: number,
    observer: Pos,
    seen: Pos | undefined,
    noise: SoundEvent | undefined,
    lit: boolean,
    low: boolean,
  ) {
    this.grace = Math.max(0, this.grace - dt);
    this.warning = Math.max(0, this.warning - dt);
    this.notice = seen
      ? Math.min(1, this.notice + dt / (lit ? 0.29 : low ? 0.86 : 0.51))
      : Math.max(0, this.notice - dt * 1.6);
    if (seen && (this.notice >= 1 || this.mode === "chase")) {
      this.mode = "chase";
      this.target = { x: seen.x, y: seen.y, z: seen.z };
      this.memory = 6;
    } else if (noise && (this.mode !== "chase" || !seen)) {
      this.target = { x: noise.at.x, y: noise.at.y, z: noise.at.z };
      this.source = noise.kind;
      this.mode = "investigate";
      this.memory =
        noise.kind === "chain" ? 12 : noise.kind === "clock" ? 9 : 5.25;
    } else if (this.mode === "chase" || this.mode === "investigate") {
      this.memory -= dt;
      if (this.memory <= 0 || separation(observer, this.target) < 0.35) {
        this.mode = "search";
        this.sweep = 3.9;
      }
    } else if (this.mode === "search" && (this.sweep -= dt) <= 0) this.reset();
    // A blind corner must offer the same reaction window as a straight hall.
    // Breaking sight cancels the reach, even if the chase still has a target.
    this.reach =
      this.canGrab && seen && separation(observer, seen) < 1.54
        ? Math.min(1, this.reach + dt / 0.68)
        : 0;
  }
  get striking() {
    return this.canGrab && this.reach >= 1;
  }
  get canGrab() {
    return this.mode === "chase" && !this.grace;
  }
}
export function retry(stage: Stage): {
  stage: Stage;
  p: number[];
  yaw: number;
  h: number[];
} {
  if (stage === "search")
    return {
      stage: "hide",
      p: [-3.61, H, 0.95],
      yaw: Math.PI,
      h: [4.8, H, -3.94],
    };
  if (stage === "hide")
    return {
      stage,
      p: [-2.87, 0, -3.05],
      yaw: Math.PI + 0.86,
      h: [4.9, 0, 3.61],
    };
  if (stage === "bar")
    return { stage, p: [-3.6, H, 1.79], yaw: 0, h: [-2.48, 0, -3.15] };
  return { stage: "chain", p: [0.5, H, 1.32], yaw: 0, h: [-2.48, 0, -3.15] };
}
