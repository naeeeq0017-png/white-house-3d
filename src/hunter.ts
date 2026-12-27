import * as T from "three";
import { blocks, v } from "./model";
import { shadow } from "./showa";
import { Professor } from "./professor";
import {
  H,
  path,
  dist,
  clear,
  clamp,
  type Pos,
  stairHeight,
  onStairs,
} from "./rules";
import { Attention, audible, visible, type SoundEvent } from "./encounter";
import type { AudioField } from "./audio";

const route = [
  v(-3.6, H, 1.72),
  v(0.25, H, -4),
  v(4.89, 0, 3.47),
  v(-0.43, 0, -3.18),
  v(-1.56, 0, 1.18),
  v(4.98, H, -4.04),
  v(2.41, H, 1.84),
];
type Senses = {
  torch: boolean;
  low: boolean;
  concealed: boolean;
  gaze: T.Vector3;
  script?: T.Vector3;
  bend: number;
};
export class Hunter extends Professor {
  private soles = ["foot_l", "foot_r"].map((name) => ({
    bone: this.bones[name],
    shade: shadow(0, 0, 0, 0.44, 0.58, this.root),
  }));
  attention = new Attention();
  stun = 0;
  patrol = 2;
  reaching = 0;
  trail: Pos[] = [];
  planned = v(99);
  pending?: SoundEvent;
  scan = 0;
  line = false;
  get p() {
    return this.root.position;
  }
  appear(x: number, y: number, z: number) {
    this.root.visible = true;
    this.p.set(x, y, z);
    this.root.rotation.y = Math.PI / 2;
    this.attention.reset(2.4);
    this.motion.reset();
    this.flinch =
      this.stun =
      this.reaching =
      this.bend =
      this.neckPitch =
      this.neckYaw =
        0;
    this.pending = undefined;
    this.patrol = y > 2 ? 1 : 2;
    this.planned.setScalar(99);
    this.trail = [];
    this.line = false;
  }
  hear(kind: SoundEvent["kind"], p: Pos) {
    const event = { kind, at: { x: p.x, y: p.y, z: p.z } };
    if (this.root.visible && !this.stun && audible(this.p, event, blocks))
      this.pending = event;
  }
  // Follow clear segments only, spending the entire distance budget even
  // across a corner. Don't re-run BFS when the player is out of sight.
  travel(goal: Pos, meters: number) {
    const dest = v(goal.x, goal.y, goal.z);
    if (clear(this.p, dest, blocks, 0.205)) {
      this.trail = [dest];
      this.planned.copy(dest);
    } else if (this.planned.distanceTo(dest) > 0.32) {
      this.trail = path(this.p, dest, blocks);
      this.planned.copy(dest);
    }
    const start = this.p.clone();
    while (meters > 0 && this.trail.length) {
      for (let i = Math.min(6, this.trail.length - 1); i > 0; i--) {
        if (clear(this.p, this.trail[i], blocks, 0.205)) {
          this.trail.splice(0, i);
          break;
        }
      }
      const q = this.trail[0],
        delta = v(q.x, q.y, q.z).sub(this.p),
        d = delta.length();
      this.p.addScaledVector(delta, Math.min(1, meters / Math.max(0.00001, d)));
      if (d <= meters) this.trail.shift();
      meters -= d;
      this.p.y = onStairs(this.p)
        ? stairHeight(this.p.z)
        : this.p.y > H / 2
          ? H
          : 0;
    }
    return start.distanceTo(this.p);
  }
  update(
    dt: number,
    t: number,
    player: T.Vector3,
    audio: AudioField,
    s: Senses,
  ) {
    const a = this.attention;
    this.stun = Math.max(0, this.stun - dt);
    this.line = clear(this.p, player, blocks);
    const seeing =
      !s.concealed &&
      !s.script &&
      !this.stun &&
      visible(this.p, this.root.rotation.y, player, s.torch, s.low, blocks);
    const noise = this.pending;
    this.pending = undefined;
    if (!s.script && !this.stun) {
      const before = a.mode;
      const primed = a.reach > 0;
      a.tick(dt, this.p, seeing ? player : undefined, noise, s.torch, s.low);
      if (!primed && a.reach > 0 && !a.warning) {
        audio.play("rasp", this.eye, 0.85);
        a.warning = 1.34;
      }
      if (a.mode === "search" && before !== "search")
        this.scan = this.root.rotation.y;
    }
    const patrol = a.mode === "patrol";
    if (!s.script && patrol && this.p.distanceTo(route[this.patrol]) < 0.43)
      this.patrol = (this.patrol + 1) % route.length;
    const dest = s.script ?? (patrol ? route[this.patrol] : a.target);
    const speed = this.stun
      ? 0
      : s.script
        ? s.script.z < 0
          ? 1.53
          : dist(this.p, dest) > 4.4
            ? 2.26
            : 1.1
        : a.mode === "search"
          ? 0
          : a.mode === "chase"
            ? a.striking
              ? 3.46
              : a.reach
                ? 1.45
                : 2.51
            : a.mode === "investigate"
              ? a.source === "chain"
                ? 3.2
                : 1.97
              : 0.96;
    const budget =
      s.script || s.concealed || !this.line
        ? dt * speed
        : Math.min(
            dt * speed,
            Math.max(
              0,
              this.p.distanceTo(player) -
                (a.reach && !a.striking ? 0.98 : 0.63),
            ),
          );
    const moved = budget ? this.travel(dest, budget) : 0;
    this.line = clear(this.p, player, blocks);
    const look = seeing ? player : (this.trail[0] ?? dest);
    const sweep = !s.script && a.mode === "search";
    if (!this.stun && (sweep || dist(look, this.p) > 0.03)) {
      const yaw = sweep
        ? this.scan + Math.sin(a.sweep * 1.61) * 1.84
        : Math.atan2(look.x - this.p.x, look.z - this.p.z);
      const diff = yaw - this.root.rotation.y;
      this.root.rotation.y +=
        Math.atan2(Math.sin(diff), Math.cos(diff)) * clamp(dt * 8);
    }
    const gaze =
      seeing || s.bend
        ? s.gaze
        : v(
            Math.sin(this.root.rotation.y) * 3,
            1.54,
            Math.cos(this.root.rotation.y) * 3,
          ).add(this.p);
    this.reaching = T.MathUtils.damp(
      this.reaching,
      Math.min(1, a.reach * 1.84),
      14,
      dt,
    );
    this.pose(
      dt,
      t,
      gaze,
      moved > 0.00001 ? moved / dt : 0,
      s.bend,
      this.stun > 0,
      false,
      this.reaching,
    );
    const step = this.motion.takeStep();
    if (step)
      audio.play(
        "ghost",
        this.bones["foot_" + step].getWorldPosition(v()),
        (speed > 2 ? 0.95 : 0.78) * (step === "l" ? 1 : 0.73),
        !this.line,
      );
    for (const { bone, shade } of this.soles) {
      const step = this.root.worldToLocal(bone.getWorldPosition(v()));
      shade.visible = !onStairs(this.p) && s.bend < 0.2;
      const raised = this.p.y === 0 && this.p.x < -1.4 && this.p.z > -1.3;
      const sunk =
        this.p.y === 0 && Math.abs(this.p.x) < 1.5 && this.p.z > 3.48;
      shade.position.set(
        step.x,
        sunk ? -0.121 : raised ? 0.049 : 0.009,
        step.z + 0.057,
      );
    }
  }
}
