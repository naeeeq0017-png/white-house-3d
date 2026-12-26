import * as T from "three";
import { body } from "./assets";
import { group, v, PI } from "./model";
import { clamp } from "./rules";

// Offsets in the calibrated GLB head space. The bone pivot is at the throat.
const eyes = v(0, 0.216, 0.105);
const pitchAxis = v(1, 0, 0);
export class Professor {
  root = group();
  rig = body();
  mixer = new T.AnimationMixer(this.rig.model);
  walk = this.mixer.clipAction(
    T.AnimationClip.findByName(this.rig.actions, "walk")!,
  );
  idle = this.mixer.clipAction(
    T.AnimationClip.findByName(this.rig.actions, "idle_breathe")!,
  );
  bones: Record<string, T.Bone> = {};
  hips = v();
  animated: { bone: T.Bone; q: T.Quaternion }[] = [];
  shapes: T.Mesh[] = [];
  neckYaw = 0;
  neckPitch = 0;
  tilt = 0;
  nextTwitch = 1.9;
  twitchEnd = 0;
  bend = 0;
  mirrorPlane = new T.Plane(v(0, 1, 0), 10);
  constructor(mirror = false) {
    this.root.add(this.rig.model);
    this.root.visible = false;
    this.rig.model.traverse((n) => {
      if (n instanceof T.Bone) {
        this.bones[n.name] = n;
        this.animated.push({ bone: n, q: n.quaternion.clone() });
      }
      if (n instanceof T.Mesh) {
        if (n.morphTargetDictionary) this.shapes.push(n);
        if (mirror) {
          n.material = n.material.clone();
          n.material.clippingPlanes = [this.mirrorPlane];
        }
      }
    });
    this.hips.copy(this.bones.pelvis.position);
    this.walk.play().setEffectiveWeight(0);
    this.idle.play();
  }
  get eye() {
    return this.bones.head.localToWorld(eyes.clone());
  }
  // Rotate around the character's lateral axis, independent of each limb's bone roll.
  private flex(b: T.Bone, radians: number) {
    const inv = b.parent!.getWorldQuaternion(new T.Quaternion()).invert();
    const axis = pitchAxis
      .clone()
      .applyQuaternion(this.root.quaternion)
      .applyQuaternion(inv);
    b.quaternion.premultiply(
      new T.Quaternion().setFromAxisAngle(axis, radians),
    );
  }
  // Plant the elbows to either side of the face, then reach along the floor.
  private aimLimb(b: T.Bone, direction: T.Vector3, amount: number) {
    const inv = b.parent!.getWorldQuaternion(new T.Quaternion()).invert();
    const target = direction
      .normalize()
      .applyQuaternion(this.root.quaternion)
      .applyQuaternion(inv);
    const diff = new T.Quaternion().setFromUnitVectors(
      v(0, 1, 0).applyQuaternion(b.quaternion),
      target,
    );
    b.quaternion.premultiply(new T.Quaternion().slerp(diff, amount));
  }
  pose(
    dt: number,
    t: number,
    target: T.Vector3,
    speed = 0,
    bend = 0,
    stunned = false,
    kill = false,
  ) {
    const b = this.bones;
    // Mixer skips constant tracks. Restore the pre-overlay sample before evaluating it.
    for (const { bone, q } of this.animated) bone.quaternion.copy(q);
    b.pelvis.position.copy(this.hips);
    const w = T.MathUtils.damp(this.walk.weight, speed > 0 ? 1 : 0, 11, dt);
    this.walk
      .setEffectiveWeight(w)
      .setEffectiveTimeScale(speed > 1.3 ? 0.85 : 0.68);
    this.idle.setEffectiveWeight(1 - w);
    this.mixer.update(dt);
    for (const a of this.animated) a.q.copy(a.bone.quaternion);
    this.bend = bend;
    if (bend > 0) {
      const ankle = b.foot_l.getWorldPosition(v());
      for (const side of ["l", "r"]) {
        this.flex(b["thigh_" + side], -1.24 * bend);
        this.flex(b["calf_" + side], 2.52 * bend);
        this.flex(b["foot_" + side], -1.28 * bend);
      }
      // Countertranslate the pelvis through the rig root, pinning the ankle to the floor.
      const delta = ankle
        .sub(b.foot_l.getWorldPosition(v()))
        .applyQuaternion(this.root.quaternion.clone().invert());
      // Pelvis is parented to the rotated Root bone. Bring the foot correction into that space.
      b.pelvis.position.add(
        delta.applyQuaternion(b.Root.quaternion.clone().invert()),
      );
      this.flex(b.spine_01, 1.18 * bend);
      this.flex(b.spine_02, 0.56 * bend);
      this.flex(b.spine_03, 0.41 * bend);
      this.flex(b.neck_01, -0.82 * bend);
      this.flex(b.head, -1.33 * bend);
      for (const side of ["l", "r"]) {
        const sign = side === "l" ? 1 : -1;
        this.aimLimb(
          b["upperarm_" + side],
          v(sign * 0.187, -0.113, -0.08),
          bend,
        );
        this.aimLimb(
          b["lowerarm_" + side],
          v(sign * 0.014, -0.016, 0.23),
          bend,
        );
        this.aimLimb(b["hand_" + side], v(-sign * 0.033, 0.005, 0.135), bend);
      }
    }
    b.spine_02.rotateX(0.14 * (1 - bend));
    b.clavicle_r.rotateZ(0.132 * (1 - bend));
    // Relax the guard pose. Keep the right wrist hanging lower, and restore arm swing when moving.
    for (const side of ["l", "r"]) {
      const sign = side === "l" ? 1 : -1,
        rest = (1 - bend) * (1 - 0.73 * w);
      this.aimLimb(
        b["upperarm_" + side],
        v(sign * 0.071, -0.236, -0.023),
        rest * 0.78,
      );
      this.aimLimb(
        b["lowerarm_" + side],
        v(sign * 0.012, -0.225, sign === 1 ? 0.061 : 0.038),
        rest * 0.92,
      );
      this.aimLimb(b["hand_" + side], v(-sign * 0.017, -0.108, 0.051), rest);
    }
    const local = target
      .clone()
      .sub(this.eye)
      .applyQuaternion(this.root.quaternion.clone().invert());
    const dist = local.length();
    const k = kill || this.root.scale.x > 1 ? 1 : 1 - Math.exp(-dt * 3.2);
    const yaw = clamp(Math.atan2(local.x, local.z), -0.87, 0.87);
    const pitch = clamp(
      -Math.atan2(local.y, Math.hypot(local.x, local.z)),
      -0.46,
      0.6,
    );
    this.neckYaw += ((kill ? 0 : yaw) - this.neckYaw) * k;
    this.neckPitch += ((kill ? 0 : pitch) - this.neckPitch) * k;
    if (t > this.nextTwitch) {
      this.tilt =
        ((Math.random() < 0.5 ? -1 : 1) * (18 + Math.random() * 8) * PI) / 180;
      this.twitchEnd = t + 0.16;
      this.nextTwitch = t + 1.8 + Math.random() * 1.7;
    }
    const twitch = this.tilt * Math.exp(-Math.max(0, t - this.twitchEnd) * 8);
    b.neck_01.rotateY(this.neckYaw * 0.38);
    b.head.rotateY(this.neckYaw * 0.62);
    b.head.rotateX(stunned ? -0.72 : this.neckPitch - 0.14 * (1 - bend));
    b.head.rotateZ(-0.18 + twitch - 0.265 * bend);
    for (const mesh of this.shapes) {
      const set = (key: string, value: number) => {
        const i = mesh.morphTargetDictionary![key];
        if (i !== undefined) mesh.morphTargetInfluences![i] = value;
      };
      set(
        "jaw_open",
        kill
          ? 0.95
          : stunned
            ? 0.86
            : clamp(
                0.15 +
                  0.42 * clamp(1 - dist / 4) +
                  0.1 * Math.sin(t * 12) +
                  0.18 * bend,
                0.09,
                0.88,
              ),
      );
      set("look_left", clamp(this.neckYaw * 0.37));
      set("look_right", clamp(-this.neckYaw * 0.37));
      set("blink_left", stunned ? 0.84 : 0);
      set("blink_right", stunned ? 0.96 : 0);
    }
  }
}
