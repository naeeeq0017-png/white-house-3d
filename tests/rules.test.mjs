import test from "node:test";
import assert from "node:assert/strict";
import {
  move,
  clear,
  H,
  path,
  Story,
  searchCue,
  stairVisitor,
  act,
  exposed,
  concealed,
} from "../src/rules.ts";
test("large diagonal movement slides without tunnelling across a partition", () => {
  const wall = [{ x: 1, z: 0, w: 0.16, d: 8, level: 0 }];
  const p = { x: 0, y: 0, z: 0 };
  move(p, 3, 1, wall);
  assert.ok(p.x > 0.55 && p.x < 0.7 && Math.abs(p.z - 1) < 1e-5);
  assert.equal(clear(p, { x: 2, y: 0, z: 1 }, wall), false);
});
test("continuous stair travel in both directions and across the upper landing", () => {
  const rail = [{ x: 4, z: -0.28, w: 0.15, d: 6.06, level: -1 }];
  const p = { x: 4.9, y: 0, z: 3.6 };
  move(p, 0, -3.3, rail);
  assert.ok(p.y > 1 && p.y < 1.4);
  move(p, -2, 0, rail);
  assert.ok(p.x > 4.3);
  move(p, 0, -4.3, rail);
  assert.equal(p.y, H);
  move(p, -3, 0, rail);
  assert.ok(p.x < 2);
  const pathDown = path(p, { x: 2, y: 0, z: 3.5 }, rail);
  assert.ok(pathDown.some((p) => p.y > 0 && p.y < H));
  assert.equal(pathDown.at(-1).y, 0);
  move(p, 3, 0, rail);
  move(p, 0, 7.6, rail);
  assert.equal(p.y, 0);
});
test("the three clues can be investigated in any order, the hunt cannot be skipped", () => {
  const s = new Story();
  assert.equal(act(s.stage), 1);
  for (const event of ["key", "yard", "phone", "clock", "clock"])
    s.advance(event);
  assert.equal(s.stage, "living");
  for (const event of ["photo", "rotary", "hangup", "mirror", "key"])
    s.advance(event);
  assert.equal(s.stage, "seal");
  assert.equal(act(s.stage), 2);
  for (const event of ["seal", "letter", "rope", "window", "bar"])
    s.advance(event);
  assert.equal(s.stage, "hide");
  assert.equal(act(s.stage), 3);
  for (const event of ["hide", "search", "bar", "chain", "escape"])
    s.advance(event);
  assert.equal(s.stage, "ending");
});
test("flash requires visibility, central framing, and range", () => {
  assert.ok(exposed(4, 0.99, true));
  assert.ok(!exposed(3, 0.85, true));
  assert.ok(!exposed(2, 1, false));
  assert.ok(!exposed(7.1, 0.99, true));
});
test("only a dark hiding place with held breath masks the player", () => {
  for (const inside of [false, true])
    for (const torch of [false, true])
      for (const hold of [false, true])
        assert.equal(concealed(inside, torch, hold), inside && !torch && hold);
});

test("unplugged rotary rings once after the first unique clue and blocks the mirror until hangup", () => {
  const s = new Story();
  s.advance("yard");
  s.advance("rotary");
  assert.equal(s.phone, "silent");
  s.advance("photo");
  assert.equal(s.phone, "ringing");
  for (const event of ["clock", "phone", "hangup", "mirror"]) s.advance(event);
  assert.equal(s.stage, "living");
  s.advance("rotary");
  assert.equal(s.phone, "listening");
  s.advance("hangup");
  assert.equal(s.stage, "mirror");
  assert.ok(
    !stairVisitor(-0.01) &&
      stairVisitor(0) &&
      stairVisitor(0.84) &&
      !stairVisitor(0.85),
  );
});
test("the bedside search shows bare feet, bows, stares, rises, then clears the room", () => {
  assert.equal(searchCue(1.9).bend, 0);
  assert.ok(searchCue(2.8).bend > 0 && searchCue(2.8).bend < 1);
  assert.equal(searchCue(4).bend, 1);
  assert.ok(searchCue(7).inspecting && searchCue(7).bend === 1);
  assert.ok(
    !searchCue(9).inspecting && searchCue(9).leave && !searchCue(9).done,
  );
  assert.equal(searchCue(9).bend, 0);
  assert.ok(searchCue(15).done);
});
