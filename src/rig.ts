import * as T from "three";
import { clamp, onStairs, stairHeight } from "./rules.ts";

export type Bones = Record<string, T.Bone>;
export type Side = "l" | "r";
const sides: Side[] = ["l", "r"];
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const Q = () => new T.Quaternion();
const axis = V(1, 0, 0);

// The exported mesh and the rest skeleton have different proportions.
// E.g. the elbow weight transition is at 1.311 m, while its authored
// pivot is at 1.140 m. Rebind each clone independently; never move the
// vertices or modify the GLB. Values are in metres for professor.glb.
export function fitBody(model: T.Object3D, bones: Bones) {
  for (const bone of Object.values(bones)) {
    const extremity =
      /^(hand|lowerarm|thumb|index|middle|ring|pinky|ball)/.test(bone.name);
    bone.position.multiplyScalar(extremity ? 1.073 : 1.14);
  }
  bones.neck_01.position.y -= 0.022;
  bones.head.position.y -= 0.061;
  for (const side of sides) {
    bones["upperarm_" + side].position.y -= 0.009;
    bones["thigh_" + side].position.x *= 0.93;
  }
  model.updateWorldMatrix(true, true);
  // SkeletonUtils.clone shares inverse bind matrices with the source.
  // Reusing or overwriting them would also deform the mirror reflection.
  const skeletons = new Map<T.Skeleton, T.Skeleton>();
  model.traverse((o) => {
    if (!(o instanceof T.SkinnedMesh)) return;
    let skeleton = skeletons.get(o.skeleton);
    if (!skeleton) {
      skeleton = new T.Skeleton(o.skeleton.bones);
      skeletons.set(o.skeleton, skeleton);
    }
    o.bind(skeleton, o.bindMatrix);
  });
  return {
    eyes: bones.head.worldToLocal(V(0, 1.736, 0.14)),
    foot: {
      l: bones.foot_l.getWorldQuaternion(Q()),
      r: bones.foot_r.getWorldQuaternion(Q()),
    },
  };
}

export class BodyPose {
  root: T.Object3D;
  bones: Bones;
  bind: ReturnType<typeof fitBody>;
  private localToWorld = Q();
  private bodyInverse = new T.Matrix4();
  private phase = 0.24;
  private stride = 0.54;
  private footfall: Side | undefined;
  constructor(root: T.Object3D, model: T.Object3D, bones: Bones) {
    this.root = root;
    this.bones = bones;
    this.bind = fitBody(model, bones);
  }
  get eye() {
    return this.bones.head.localToWorld(this.bind.eyes.clone());
  }
  start() {
    this.root.getWorldQuaternion(this.localToWorld);
    this.bodyInverse.copy(this.root.matrixWorld).invert();
  }
  private toParent(b: T.Bone) {
    return b
      .parent!.getWorldQuaternion(Q())
      .invert()
      .multiply(this.localToWorld);
  }
  private position(b: T.Bone) {
    return b.getWorldPosition(V()).applyMatrix4(this.bodyInverse);
  }
  flex(b: T.Bone, radians: number) {
    const local = axis.clone().applyQuaternion(this.toParent(b));
    b.quaternion.premultiply(Q().setFromAxisAngle(local, radians));
  }
  private aim(b: T.Bone, direction: T.Vector3) {
    const to = direction.normalize().applyQuaternion(this.toParent(b));
    const from = V(0, 1, 0).applyQuaternion(b.quaternion);
    b.quaternion.premultiply(Q().setFromUnitVectors(from, to));
  }
  // Two-link IK with a pole in character space. The same solve works for
  // knees, hanging elbows and bracing the palms as the torso folds.
  private reach(
    upper: T.Bone,
    lower: T.Bone,
    end: T.Bone,
    goal: T.Vector3,
    pole: T.Vector3,
  ) {
    const span = goal.sub(this.position(upper));
    const a = lower.position.length(),
      b = end.position.length();
    const d = clamp(span.length(), Math.abs(a - b) + 0.001, a + b - 0.001);
    const u = span.normalize();
    const along = (a * a + d * d - b * b) / (2 * d);
    const normal = pole.addScaledVector(u, -pole.dot(u)).normalize();
    const mid = normal
      .multiplyScalar(Math.sqrt(Math.max(0, a * a - along * along)))
      .addScaledVector(u, along);
    const last = u.multiplyScalar(d).sub(mid);
    this.aim(upper, mid);
    this.aim(lower, last);
  }
  reset() {
    this.phase = 0.24;
    this.stride = 0.54;
    this.footfall = undefined;
  }
  takeStep() {
    const step = this.footfall;
    this.footfall = undefined;
    return step;
  }
  solve(
    dt: number,
    t: number,
    speed: number,
    walk: number,
    bend: number,
    flinch: number,
    reachFor: number,
  ) {
    const b = this.bones;
    const run = clamp((speed - 1) / 1.56);
    this.stride = T.MathUtils.damp(this.stride, 0.54 + 0.23 * run, 7, dt);
    const oldPhase = this.phase;
    this.phase = (this.phase + (speed * dt) / (2 * this.stride)) % 1;
    if (this.phase < oldPhase) this.footfall = "l";
    else if (oldPhase < 0.5 && this.phase >= 0.5) this.footfall = "r";
    const w = walk * (1 - bend);
    const cycle = this.phase * 2 * Math.PI;
    const swing = Math.sin(cycle);
    // The right leg drags and makes a shorter, flatter swing.
    const at = this.root.position;
    const stairs = onStairs(at);
    const steps = sides.map((side) => {
      const sign = side === "l" ? 1 : -1;
      const p = (this.phase + (side === "l" ? 0 : 0.5)) % 1;
      const s = clamp((p - 0.5) * 2);
      const arc = Math.sin(s * Math.PI);
      const travel =
        p < 0.5 ? 0.5 - p * 2 : s - 0.5 - 0.159 * Math.sin(s * 2 * Math.PI);
      const z = T.MathUtils.lerp(
        side === "l" ? 0.061 : -0.026,
        this.stride * travel,
        w,
      );
      const x = sign * (0.146 - 0.033 * w + 0.034 * bend);
      const floor = stairs
        ? stairHeight(
            at.z +
              z * Math.cos(this.root.rotation.y) -
              x * Math.sin(this.root.rotation.y),
          ) - at.y
        : at.y === 0 && at.x < -1.4 && at.z > -1.3
          ? 0.043
          : at.y === 0 && Math.abs(at.x) < 1.5 && at.z > 3.48
            ? -0.128
            : 0;
      const y =
        0.079 +
        floor +
        arc * w * ((side === "l" ? 0.071 : 0.029) + run * 0.043);
      return { side, sign, x, y, z, floor, arc, travel, s };
    });
    const reach = Math.max(...steps.map((step) => Math.abs(step.z)));
    const drop =
      0.022 + 0.58 * reach * reach + 0.013 * swing * swing * w + 0.067 * flinch;
    const sink =
      T.MathUtils.lerp(drop + 0.046 * reachFor, 0.687, bend) -
      Math.min(...steps.map((s) => s.floor));
    const hips = V(
      swing * 0.025 * w + 0.008 * (1 - bend),
      -sink,
      -0.018 * bend + 0.014 * w,
    );
    b.pelvis.position.add(hips.applyQuaternion(this.toParent(b.pelvis)));
    for (const { side, sign, x, y, z, s, arc } of steps) {
      const foot = b["foot_" + side];
      this.reach(
        b["thigh_" + side],
        b["calf_" + side],
        foot,
        V(x, y, z),
        V(sign * (0.14 + 0.61 * bend), 0, 1),
      );
      const lean = w * arc * (0.42 - 0.61 * s);
      foot.quaternion
        .copy(this.toParent(foot))
        .multiply(Q().setFromEuler(new T.Euler(lean, 0.074 * sign, 0, "YXZ")))
        .multiply(this.bind.foot[side]);
    }
    this.flex(b.spine_01, 0.86 * bend);
    this.flex(
      b.spine_02,
      (0.17 + 0.124 * reachFor - 0.24 * flinch) * (1 - bend) + 0.742 * bend,
    );
    this.flex(b.spine_03, 0.095 * w + 0.44 * bend);
    this.flex(b.neck_01, -0.786 * bend);
    this.flex(b.head, -1.26 * bend);
    b.clavicle_r.rotateZ(0.103 * (1 - bend));
    b.spine_03.rotateZ((0.044 + 0.035 * swing * w) * (1 - bend));
    for (const { side, sign, travel } of steps) {
      const arm = b["upperarm_" + side],
        hand = b["hand_" + side];
      const loose = side === "l";
      const target = this.position(arm).add(
        V(
          sign * (loose ? 0.095 : 0.06),
          loose ? -0.491 : -0.515,
          0.075 +
            0.015 * Math.sin(t * 2.4) -
            w * travel * (loose ? 0.45 : 0.29),
        ),
      );
      const brace = V(
        sign * (loose ? 0.31 : 0.345),
        0.086,
        loose ? 0.707 : 0.645,
      );
      const grasp = reachFor * (loose ? 1 : 0.31);
      target.lerp(this.position(arm).add(V(-sign * 0.084, 0.177, 0.49)), grasp);
      const shield = loose ? 0 : flinch;
      target.lerp(this.position(arm).add(V(0.053, 0.061, 0.375)), shield);
      target.lerp(brace, bend);
      this.reach(
        arm,
        b["lowerarm_" + side],
        hand,
        target,
        V(sign * (0.45 + 0.88 * bend), 0.03, -1),
      );
      this.aim(
        hand,
        V(
          -sign * 0.027,
          -0.163 + 0.153 * bend + 0.186 * grasp,
          0.032 + 0.15 * bend + 0.137 * grasp,
        ).lerp(V(0.128, 0.154, -0.052), shield),
      );
      for (const [index, finger] of [
        "index",
        "middle",
        "ring",
        "pinky",
      ].entries()) {
        const curl =
          (0.081 +
            0.185 * grasp +
            0.032 * index +
            0.048 * Math.sin(1.8 * t + index * 0.32)) *
          (1 - bend);
        b[finger + "_02_" + side].rotateX(curl);
        b[finger + "_03_" + side].rotateX(0.61 * curl);
      }
    }
  }
}
