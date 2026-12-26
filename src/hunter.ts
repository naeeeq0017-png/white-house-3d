import * as T from "three";
import {
  blocks,
  group,
  v,
  rod,
  box,
  oval,
  face,
  tex,
  solid,
  type Mats,
} from "./model";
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
export class Hunter {
  root = group();
  body = group(0, 1.06, 0, this.root);
  legs: T.Group[] = [];
  arms: T.Group[] = [];
  head = group(0, 0.84, 0.21, this.body);
  stun = 0;
  memory = 0;
  target = v();
  trail: Pos[] = [];
  walk = 0;
  patrol = 2;
  rethink = 0;
  step = 0;
  get p() {
    return this.root.position;
  }
  constructor(m: Mats) {
    const suit = m.cloth.clone();
    suit.color.set(0x211f20);
    const skin = m.cloth.clone();
    skin.color.set(0xb4aaa0);
    const nail = solid(0x544842);
    this.root.visible = false;
    for (const s of [-1, 1]) {
      const leg = group(s * 0.12, 0.98, 0, this.root);
      this.legs.push(leg);
      rod(suit, v(0, -0.87, 0), v(0, 0, 0), 0.089, leg, 0.122);
      for (let j = 0; j < 5; j++)
        oval(suit, 0, -0.83 + j * 0.047, 0.006, 0.095, 0.044, 0.099, leg);
      oval(skin, 0, -0.924, 0.043, 0.072, 0.055, 0.153, leg).rotation.x = 0.1;
      oval(skin, 0, -0.892, 0.006, 0.062, 0.088, 0.092, leg);
      oval(skin, 0, -0.944, 0.132, 0.076, 0.034, 0.069, leg);
      for (let i = 0; i < 5; i++) {
        const x = s * (i - 2) * 0.028,
          z = 0.198 - i * i * 0.0023;
        oval(
          skin,
          x,
          -0.956,
          z,
          0.019 - i * 0.0014,
          0.021 - i * 0.0015,
          0.048 - i * 0.004,
          leg,
        );
        oval(
          nail,
          x,
          -0.94 - i * 0.001,
          z + 0.017,
          0.012 - i * 0.0012,
          0.004,
          0.013,
          leg,
        );
      }
      const arm = group(s * 0.292, 0.54, 0.06, this.body);
      this.arms.push(arm);
      rod(suit, v(), v(s * 0.066, -0.45, 0.015), 0.115, arm, 0.077);
      rod(
        suit,
        v(s * 0.066, -0.45, 0.015),
        v(s * 0.044, -0.94, 0.137),
        0.078,
        arm,
        0.063,
      );
      oval(skin, s * 0.044, -1.015, 0.144, 0.051, 0.111, 0.044, arm);
      for (let i = 0; i < 5; i++)
        rod(
          skin,
          v(s * 0.042, -1.036, 0.145),
          v(s * (i * 0.02 + 0.003), -1.18, 0.194),
          0.012,
          arm,
          0.009,
        );
    }
    oval(suit, 0, 0.194, 0, 0.34, 0.54, 0.208, this.body);
    oval(suit, 0, 0.57, 0.056, 0.393, 0.178, 0.221, this.body);
    for (const side of [-1, 1]) {
      const jacket = oval(
        suit,
        side * 0.147,
        -0.092,
        0,
        0.18,
        0.379,
        0.182,
        this.body,
      );
      jacket.rotation.z = side * 0.08;
      const lapel = box(
        m.dark,
        side * 0.098,
        0.418,
        0.21,
        0.086,
        0.42,
        0.041,
        this.body,
      );
      lapel.rotation.z = -side * 0.39;
    }
    for (const y of [0.16, 0.04, -0.08])
      oval(m.iron, 0, y, 0.209, 0.017, 0.017, 0.009, this.body);
    oval(m.black, 0, 0, -0.048, 0.151, 0.204, 0.151, this.head);
    const image = new T.MeshBasicMaterial({
      map: tex("apparition-face"),
      transparent: true,
      depthWrite: false,
      color: 0x969399,
    });
    face(image, 0, -0.092, 0.113, 0.67, 0.893, this.head);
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
      this.walk += dt * speed * 4.2;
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
    const stride = moving ? Math.sin(this.walk) : 0;
    this.body.rotation.set(
      0.125 + 0.056 * Math.sin(t * 2.6),
      0.07 * Math.sin(t),
      0.073 * Math.cos(this.walk),
    );
    this.head.rotation.set(
      this.stun ? -0.83 : 0.023,
      0.26 * Math.sin(t * 2.3),
      -0.21 + 0.06 * Math.cos(t * 4),
    );
    for (let i = 0; i < 2; i++) {
      this.legs[i].rotation.x = (i ? 1 : -1) * stride * 0.34;
      this.arms[i].rotation.x =
        (i ? -1 : 1) * stride * 0.23 - (d < 2 && !this.stun ? 0.95 : 0);
    }
  }
}
