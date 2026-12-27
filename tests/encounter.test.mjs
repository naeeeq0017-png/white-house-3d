import test from "node:test";
import assert from "node:assert/strict";
import { H, clear, Story } from "../src/rules.ts";
import {
  AfterCall,
  visible,
  audible,
  Attention,
  retry,
} from "../src/encounter.ts";
const origin = { x: 0, y: 0, z: 0 };
const p = { x: 0, y: 0, z: 3 };
const wall = [{ x: 0, z: 1.5, w: 4, d: 0.06, level: 0 }];
const wait = (s, n, see = false, within = see) => {
  for (let i = 0; i < n * 20; i++) s.tick(0.05, see, within);
};
test("phone shadow waits behind the lattice until the player looks away once", () => {
  const s = new AfterCall();
  wait(s, 20, true);
  assert.equal(s.phase, "still");
  s.start();
  wait(s, 2.2, true);
  assert.equal(s.steps, 3);
  assert.ok(!s.cast);
  wait(s, 3, true);
  assert.equal(s.phase, "watched");
  wait(s, 13, false, true);
  assert.ok(s.cast);
  wait(s, 0.15);
  wait(s, 0.1, true);
  assert.ok(s.cast);
  wait(s, 0.4);
  assert.equal(s.phase, "gone");
  wait(s, 1);
  assert.equal(s.phase, "prints");
  s.start();
  wait(s, 10, true);
  assert.equal(s.phase, "prints");
  assert.equal(s.steps, 3);
});
test("walking away without seeing the silhouette leaves the same trace and cannot block the mirror", () => {
  const story = new Story(),
    s = new AfterCall();
  for (const e of ["yard", "photo", "clock", "phone", "rotary", "hangup"])
    story.advance(e);
  s.start();
  assert.equal(story.stage, "mirror");
  wait(s, 8);
  assert.ok(s.cast);
  wait(s, 6);
  assert.equal(s.phase, "prints");
});
test("the stair slab, thin walls and corners obstruct sight and grabbing", () => {
  assert.equal(clear(origin, { ...origin, y: H }, []), false);
  assert.equal(visible(origin, 0, p, true, false, wall), false);
  assert.equal(
    clear(origin, { x: 2, y: 0, z: 2 }, [
      { x: 1, z: 1, w: 0.01, d: 0.01, level: 0 },
    ]),
    false,
  );
  assert.equal(audible(origin, { at: p, kind: "run" }, wall), true);
  assert.equal(audible(origin, { at: p, kind: "step" }, wall), false);
  assert.equal(
    audible(origin, { at: { ...p, z: 8 }, kind: "run" }, wall),
    false,
  );
  assert.equal(
    audible(origin, { at: { ...p, z: 8 }, kind: "clock" }, wall),
    true,
  );
});
test("darkness, crouching and facing change visual detection", () => {
  assert.ok(visible(origin, 0, p, false, false, []));
  assert.ok(!visible(origin, Math.PI, p, true, false, []));
  assert.ok(!visible(origin, 0, p, false, true, []));
  assert.ok(visible(origin, 0, p, true, true, []));
});
test("sound fixes one position, then the hunter searches, loses interest and forgets", () => {
  const mind = new Attention();
  const where = { ...p };
  mind.tick(0.1, origin, undefined, { kind: "run", at: where }, false, false);
  where.x = 7;
  assert.deepEqual(mind.target, p);
  assert.equal(mind.mode, "investigate");
  mind.tick(0.1, p, undefined, undefined, false, true);
  assert.equal(mind.mode, "search");
  for (let i = 0; i < 45; i++)
    mind.tick(0.1, p, undefined, undefined, false, true);
  assert.equal(mind.mode, "patrol");
});
test("a lit runner can break line of sight and divert a pursuer with the clock", () => {
  const a = new Attention();
  a.reset(2.4);
  for (let i = 0; i < 10; i++) a.tick(0.1, origin, p, undefined, true, false);
  assert.equal(a.mode, "chase");
  assert.ok(!a.canGrab);
  for (let i = 0; i < 15; i++) a.tick(0.1, origin, p, undefined, true, false);
  assert.ok(a.canGrab);
  a.tick(0.1, origin, undefined, undefined, false, true);
  assert.deepEqual(a.target, p);
  a.tick(
    0.1,
    origin,
    undefined,
    { kind: "clock", at: { ...p, x: -1 } },
    false,
    true,
  );
  assert.equal(a.target.x, -1);
  assert.ok(!a.canGrab);
  a.reset();
  assert.equal(a.mode, "patrol");
  assert.equal(a.memory, 0);
  assert.equal(a.notice, 0);
});
test("retry gives a safe separation without reverting clues or a collected crowbar", () => {
  const s = new Story();
  for (const e of [
    "yard",
    "phone",
    "clock",
    "photo",
    "rotary",
    "hangup",
    "mirror",
    "key",
    "seal",
    "letter",
    "rope",
    "window",
    "hide",
  ])
    s.advance(e);
  for (const stage of ["search", "hide", "bar", "chain"]) {
    const save = retry(stage);
    assert.equal(save.stage, stage === "search" ? "hide" : stage);
    assert.ok(Math.hypot(...save.h.map((x, i) => x - save.p[i])) > 4.1);
    assert.equal(s.clues.size, 3);
    assert.equal(s.phone, "hung-up");
  }
});

test("a close encounter has a warning, requires continuous sight and is interrupted by flash", () => {
  const mind = new Attention(),
    player = { x: 0.36, y: 0, z: 0.55 };
  const visibleFor = (seconds) => {
    for (let i = 0; i < Math.round(seconds * 50); i++)
      mind.tick(0.02, origin, player, undefined, true, false);
  };
  visibleFor(0.65);
  assert.equal(mind.mode, "chase");
  assert.ok(mind.reach > 0 && mind.reach < 1 && !mind.striking);
  mind.tick(0.02, origin, undefined, undefined, true, false);
  assert.equal(mind.reach, 0);
  visibleFor(0.58);
  assert.ok(!mind.striking);
  visibleFor(0.14);
  assert.ok(mind.striking);
  mind.reset(0.55);
  visibleFor(0.68);
  assert.ok(!mind.striking);
  visibleFor(0.72);
  assert.ok(mind.striking);
  mind.tick(0.02, origin, p, undefined, true, false);
  assert.ok(!mind.striking);
});
