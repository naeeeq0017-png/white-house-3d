import { addFringe } from "./complexion";
import * as T from "three";
import { body } from "./assets";
import { group, v, PI } from "./model";
import { clamp } from "./rules";

import { BodyPose } from "./rig";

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
  motion: BodyPose;
  hips = v();
  animated: { bone: T.Bone; q: T.Quaternion }[] = [];
  shapes: T.Mesh[] = [];
  neckYaw = 0;
  neckPitch = 0;
  tilt = 0;
  nextTwitch = 1.9;
  twitchEnd = 0;
  bend = 0;
  flinch = 0;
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
          const mat = n.material;
          n.material = mat.clone();
          n.material.onBeforeCompile = mat.onBeforeCompile;
          n.material.clippingPlanes = [this.mirrorPlane];
        }
      }
    });
    this.motion = new BodyPose(this.root, this.rig.model, this.bones);
    addFringe(this.bones.head);
    this.hips.copy(this.bones.pelvis.position);
    this.walk.play().setEffectiveWeight(0);
    this.idle.play();
  }
  get eye() {
    return this.motion.eye;
  }
  pose(
    dt: number,
    t: number,
    target: T.Vector3,
    speed = 0,
    bend = 0,
    stunned = false,
    kill = false,
    reachFor = 0,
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
    this.motion.start();
    this.flinch = T.MathUtils.damp(this.flinch, +stunned, stunned ? 19 : 9, dt);
    this.motion.solve(dt, t, speed, w, bend, this.flinch, reachFor);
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
    b.head.rotateY(this.neckYaw * 0.62 + this.flinch * 0.53);
    b.head.rotateX(
      T.MathUtils.lerp(
        this.neckPitch - (0.17 + w * 0.095 + 0.12 * reachFor) * (1 - bend),
        -0.46,
        this.flinch,
      ),
    );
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
                  0.18 * bend +
                  0.27 * reachFor,
                0.09,
                0.88,
              ),
      );
      set("look_left", clamp(this.neckYaw * 0.37));
      set("look_right", clamp(-this.neckYaw * 0.37));
      set("look_up", clamp(-this.neckPitch * 0.43));
      set("look_down", clamp(this.neckPitch * 0.49));
      set("blink_left", this.flinch * 0.87);
      set("blink_right", this.flinch * 0.97);
    }
  }
}
