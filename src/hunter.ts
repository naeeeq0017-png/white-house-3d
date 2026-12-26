import * as T from "three";
import { blocks, v } from "./model";
import { Professor } from "./professor";
import { H, path, dist, clear, clamp, type Pos } from "./rules";
import type { AudioField } from "./audio";
const route = [
  v(-3.6, H, 1.72),
  v(0.25, H, -4),
  v(4.89, 0, 3.47),
  v(0.13, 0, -3.18),
  v(-1.56, 0, 1.18),
  v(4.98, H, -4.04),
  v(2.41, H, 1.84),
];
export class Hunter extends Professor {
  stun = 0;
  memory = 0;
  target = v();
  trail: Pos[] = [];

  patrol = 2;
  rethink = 0;
  step = 0;
  get p() {
    return this.root.position;
  }
  appear(x: number, y: number, z: number) {
    this.root.visible = true;
    this.p.set(x, y, z);
    this.stun = this.rethink = this.memory = 0;
    this.trail = [];
  }
  update(
    dt: number,
    t: number,
    player: T.Vector3,
    audio: AudioField,
    lit: boolean,
    running: boolean,
    noise: boolean,
    script?: T.Vector3,
    hidden = false,
    gaze = player,
    bend = 0,
  ) {
    if (!this.root.visible) return;
    this.stun = Math.max(0, this.stun - dt);
    const d = this.p.distanceTo(player);
    this.memory -= dt;
    this.rethink -= dt;
    if (
      !hidden &&
      !script &&
      !this.stun &&
      (noise ||
        (running && d < 11) ||
        (d < (lit ? 9 : 3.65) && clear(this.p, player, blocks)))
    ) {
      this.target.copy(player);
      this.memory = noise ? 10 : 4;
    }
    let dest = script ?? (this.memory > 0 ? this.target : route[this.patrol]);
    if (!script && this.memory <= 0 && this.p.distanceTo(dest) < 0.48) {
      this.patrol = (this.patrol + 1) % route.length;
      dest = route[this.patrol];
      this.rethink = 0;
    }
    const speed = this.stun
      ? 0
      : script
        ? 1.08
        : noise
          ? 3.54
          : this.memory > 0
            ? 1.84
            : 0.99;
    let moving = false;
    if (this.rethink <= 0) {
      this.trail = path(this.p, dest, blocks);
      this.rethink = 0.43;
    }
    if (speed && this.trail.length) {
      const next = this.trail[0],
        delta = v(next.x, next.y, next.z).sub(this.p);
      const f = Math.min(1, (dt * speed) / Math.max(0.001, delta.length()));
      this.p.addScaledVector(delta, f);
      if (f === 1) this.trail.shift();

      moving = true;
      if ((this.step -= dt * speed) <= 0) {
        audio.play("ghost", this.p);
        this.step = 0.78;
      }
    }
    let look = this.trail[Math.min(3, this.trail.length - 1)] ?? dest;
    if (!script && d < 2 && this.memory > 0) look = player;
    if (dist(look, this.p) > 0.025) {
      const diff =
        Math.atan2(look.x - this.p.x, look.z - this.p.z) - this.root.rotation.y;
      this.root.rotation.y +=
        Math.atan2(Math.sin(diff), Math.cos(diff)) * clamp(dt * 8);
    }
    this.pose(dt, t, gaze, moving ? speed : 0, bend, this.stun > 0);
  }
}
