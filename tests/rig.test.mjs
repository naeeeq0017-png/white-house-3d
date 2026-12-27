import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { BodyPose } from "../src/rig.ts";

// Read the actual model. Leave the binary chunk untouched and strip texture
// references in the in-memory JSON chunk because Node has no ImageBitmap.
const raw = readFileSync(
  new URL("../public/models/professor.glb", import.meta.url),
);
const end = 20 + raw.readUInt32LE(12);
const json = JSON.parse(raw.toString("utf8", 20, end));
json.materials = json.materials.map((m) => ({ name: m.name }));
delete json.textures;
delete json.images;
raw.fill(32, 20, end);
raw.write(JSON.stringify(json), 20);
const { scene } = await new GLTFLoader().parseAsync(
  raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length),
  "",
);

function body() {
  const root = new T.Group();
  const model = clone(scene);
  root.add(model);
  const bones = {};
  model.traverse((o) => {
    if (o.isBone) bones[o.name] = o;
  });
  const motion = new BodyPose(root, model, bones);
  const original = Object.values(bones).map((b) => [
    b,
    b.position.clone(),
    b.quaternion.clone(),
  ]);
  function pose(time, speed, bend, reach = 0) {
    for (const [b, p, q] of original) {
      b.quaternion.copy(q);
      b.position.copy(p);
    }
    motion.start();
    motion.solve(1 / 60, time, speed, speed > 0 ? 1 : 0, bend, 0, reach);
  }
  function pos(name) {
    return root.worldToLocal(bones[name].getWorldPosition(new T.Vector3()));
  }
  return { root, bones, motion, pose, pos };
}
test("calibration leaves the GLB source intact, including inverse binds on other clones", () => {
  let source;
  scene.traverse((o) => {
    if (o.isSkinnedMesh) source = o.skeleton;
  });
  const inverses = source.boneInverses.map((m) => m.clone());
  const a = body(),
    b = body();
  b.pose(0, 0, 1);
  a.pose(0, 0, 0);
  assert.ok(a.motion.eye.y > 1.62 && b.motion.eye.y < 0.38);
  assert.ok(inverses.every((m, i) => m.equals(source.boneInverses[i])));
  for (const root of [a.root, b.root])
    root.traverse((o) => {
      if (o.isSkinnedMesh)
        assert.notEqual(o.skeleton.boneInverses, source.boneInverses);
    });
});
test("a sleeping player sees the eyes between planted palms, with no heel drift through the bow", () => {
  const a = body();
  a.root.position.set(-3.61, 3.2, 1.746);
  a.root.rotation.y = 0.032;
  for (let i = 0; i <= 100; i++) {
    a.pose(i / 60, 0, i / 100);
    const l = a.pos("foot_l"),
      r = a.pos("foot_r");
    assert.ok(Math.abs(l.y - 0.079) < 0.002 && Math.abs(r.y - 0.079) < 0.002);
    assert.ok(Math.abs(l.z - 0.061) < 0.003 && Math.abs(r.z + 0.026) < 0.003);
    assert.equal(a.motion.takeStep(), undefined);
  }
  const eye = a.root.worldToLocal(a.motion.eye);
  assert.ok(eye.y > 0.22 && eye.y < 0.38 && eye.z > 0.51 && eye.z < 0.68);
  for (const k of ["hand_l", "hand_r"]) {
    const hand = a.pos(k);
    assert.ok(
      hand.y < 0.105 &&
        hand.y > 0.058 &&
        hand.z > eye.z &&
        Math.abs(hand.x) > 0.28,
    );
  }
});
test("foot contacts follow distance and alternate even when slowing down to reach", () => {
  const a = body();
  const hits = [];
  for (let i = 0; i < 230; i++) {
    const speed = i < 120 ? 2.51 : 0.93;
    a.pose(i / 60, speed, 0, i > 205 ? 0.95 : 0);
    const hit = a.motion.takeStep();
    if (hit) {
      assert.notEqual(hit, hits.at(-1));
      assert.ok(a.pos("foot_" + hit).y < 0.094);
      hits.push(hit);
    }
  }
  assert.ok(hits.length >= 8 && hits.length < 15);
  assert.ok(a.pos("hand_l").z > 0.45);
  a.motion.reset();
  for (let i = 0; i < 180; i++) {
    a.pose(i / 60, 0, 0);
    assert.equal(a.motion.takeStep(), undefined);
  }
});
