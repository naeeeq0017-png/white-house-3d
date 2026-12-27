// Normal RAF and Web Audio clocks from the title to the ending. The driver
// reads state for navigation, timing and assertions. All input goes through
// Playwright keyboard/mouse with pointer lock, including the two flashes.
import { openGame } from "./browser.mjs";
import fs from "node:fs";
import assert from "node:assert/strict";
const { b, p, srv, url, errors, resources, wait } = await openGame(4221);
const silent = process.argv.includes("--silent");
const dir = silent ? ".tmp/quiet/" : ".tmp/live/";
fs.mkdirSync(dir, { recursive: true });
const snap = (name) =>
  !process.argv.includes("--shots")
    ? Promise.resolve()
    : p.screenshot({ path: dir + name + ".png" });
const status = async (label) => {
  const a = await p.evaluate(() => [
    g.elapsed.toFixed(2),
    g.mode,
    g.s,
    g.pos
      .toArray()
      .map((n) => +n.toFixed(2))
      .join(","),
    g.hunter.root.visible
      ? g.hunter.p
          .toArray()
          .map((n) => +n.toFixed(2))
          .join(",")
      : "none",
    g.hunter.attention.mode,
    Math.round(g.hunter.stun * 10) / 10,
    g.target()?.[0],
    g.audio.queue.length,
    g.anomaly.phase,
  ]);
  const line = label + " " + a.join(" ");
  fs.appendFileSync(dir + "actions.log", line + "\n");
  console.log(line);
};
const key = (k) => p.keyboard.press(k);
const until = (test, ms = 18000) =>
  p.waitForFunction(test, null, { timeout: ms });
let mx = 0,
  my = 200;
async function turn(yaw, pitch = 0, smooth = false) {
  for (let i = 0; i < 4; i++) {
    const [dx, dy] = await p.evaluate(
      ([y, p]) => [
        Math.atan2(Math.sin(g.yaw - y), Math.cos(g.yaw - y)) / 0.0021,
        (g.pitch - p) / 0.0021,
      ],
      [yaw, pitch],
    );
    if (Math.hypot(dx, dy) < 1.2) return;
    mx += Math.round(dx);
    my += Math.round(dy);
    await p.mouse.move(mx, my, { steps: i === 0 && smooth ? 12 : 1 });
  }
}
const look = async (x, z, pitch = 0, smooth = false) => {
  const yaw = await p.evaluate(
    ([x, z]) => Math.atan2(g.pos.x - x, g.pos.z - z),
    [x, z],
  );
  await turn(yaw, pitch, smooth);
};
async function go(x, z, how = "w", pitch = 0) {
  const modifier = how === "run" ? "Shift" : how === "low" ? "c" : null;
  const [u, w] = await p.evaluate(() => [g.pos.x, g.pos.z]);
  const ax = x - u,
    az = z - w,
    d = Math.hypot(ax, az);
  if (d < 0.14) return;
  await look(x, z, pitch);
  if (modifier) await p.keyboard.down(modifier);
  await p.keyboard.down("w");
  try {
    await p.waitForFunction(
      ([x, z, ax, az, d, tol]) =>
        ((x - g.pos.x) * ax + (z - g.pos.z) * az) / d < tol ||
        g.killTime >= 0 ||
        g.mode !== "play" ||
        g.s === "ending",
      [x, z, ax, az, d, how === "run" ? 0.17 : 0.105],
      { timeout: Math.max(2000, 1700 * d + 1000) },
    );
  } finally {
    await p.keyboard.up("w");
    if (modifier) await p.keyboard.up(modifier);
  }
  const [a, b, mode, death] = await p.evaluate(() => [
    g.pos.x,
    g.pos.z,
    g.mode,
    g.killTime,
  ]);
  if (Math.hypot(a - x, b - z) > 0.4 || mode !== "play" || death >= 0)
    throw Error("failed go " + [x, z, how, a, b, mode, death]);
}
const use = async (id, x, z, pitch = 0, slow = false) => {
  await look(x, z, pitch, slow);
  await wait(slow ? 450 : 35);
  const target = await p.evaluate(() => g.target()?.[0]);
  if (target !== id) throw Error("wanted " + id + " got " + target);
  if (slow) await snap(id);
  await key("e");
  await status("used " + id);
};
const flash = async () => {
  const [x, z, a] = await p.evaluate(() => {
    const q = g.hunter.p.clone().sub(g.pos);
    return [
      g.hunter.p.x,
      g.hunter.p.z,
      Math.atan2(q.y - 0.08, Math.hypot(q.x, q.z)),
    ];
  });
  await look(x, z, a);
  await key("q");
  await wait(32);
  await p.mouse.down();
  await p.mouse.up();
  await key("q");
  await status("flash");
  assert.ok(await p.evaluate(() => g.hunter.stun > 3));
};
const up = async () => {
  await go(3.25, 3.27, "run");
  await go(4.91, 3.62, "run");
  await go(4.91, -3.85, "run");
};
const down = async () => {
  await go(4.91, -3.85, "run");
  await go(4.91, 3.72, "run");
};

try {
  fs.writeFileSync(dir + "actions.log", new Date().toISOString() + "\n");
  await p.goto(url);
  await p.waitForSelector("#start:enabled", { timeout: 60000 });
  await p.click("#start");
  await wait(300);
  await p.mouse.move(0, 200);
  await until(() => !!document.pointerLockElement);
  await p.evaluate(() => {
    window.stats = {
      times: [],
      hitches: [],
      jumps: 0,
      alert: [],
      dvHitches: [],
      events: [],
      order: [],
      stages: [],
    };
    let last = performance.now(),
      lastMode = "",
      lastPhase = "",
      prev = g.hunter.p.clone(),
      active = false,
      winding = false;
    document.addEventListener("keydown", (e) => {
      stats.events.push([+g.elapsed.toFixed(3), e.code]);
    });
    const monitor = (now) => {
      const dt = now - last;
      if (dt > 36) stats.hitches.push({ t: g.elapsed, stage: g.s, dt });
      if (dt > 0) stats.times.push(dt);
      const h = g.hunter;
      if (active && h.root.visible && h.p.distanceTo(prev) > 0.5) stats.jumps++;
      active = h.root.visible;
      if (h.attention.reach > 0 !== winding) {
        winding = h.attention.reach > 0;
        stats.alert.push([
          +g.elapsed.toFixed(3),
          winding,
          h.p.distanceTo(g.pos),
        ]);
      }
      if (g.dv && dt > 32) stats.dvHitches.push([+g.elapsed.toFixed(3), dt]);
      prev = h.p.clone();
      if (lastMode !== h.attention.mode) {
        lastMode = h.attention.mode;
        stats.order.push([
          +g.elapsed.toFixed(2),
          lastMode,
          h.attention.source || "",
        ]);
      }
      if (lastPhase !== g.s) {
        lastPhase = g.s;
        stats.stages.push([+g.elapsed.toFixed(2), lastPhase]);
      }
      last = now;
      if (g.mode !== "end") requestAnimationFrame(monitor);
    };
    requestAnimationFrame(monitor);
  });
  await status("spawn");
  await key("f");
  await go(-6.34, 10);
  await go(-6.34, 6.47);
  await go(-7.98, 6.47);
  await look(-7.98, -6.57, -0.08, true);
  await wait(200);
  await snap("side");
  await go(-7.98, -6.57);
  await go(-3.71, -6.56);
  await use("yard", -3.7, -5, -0.1, true);
  await until(() => g.s === "living");
  await wait(420);
  await snap("kitchen");
  await go(-0.5, -2.55);
  await go(-0.5, -0.24);
  await look(-5.68, 1.003, -0.094, true);
  await wait(520);
  await snap("room");
  await go(-2.71, 0.042);
  await use("photo", -2.96, -1.1, -0.08, true);
  await wait(1850);
  await use("clock", -1.93, -0.92, 0.16, true);
  await go(-2.7, 1.25);
  await go(2.1, 1.74);
  await use("rotary", 3.49, 1.17, -0.35, true);
  await until(() => g.anomaly.steps === 2);
  await look(-5.68, 1.003, -0.032, true);
  await until(() => g.anomaly.phase === "watched");
  await wait(1450);
  await snap("watched");
  await look(3.49, 1.17, -0.34, true);
  await wait(1650);
  await look(-1, 0.89, -0.79, true);
  await wait(1450);
  await snap("trail");
  await go(-2.7, 1.25);
  await use("phone", -3.61, 1.21, -0.82, true);
  await wait(3500);
  await go(2, 1.49);
  await look(2, -1, 0.034, true);
  await wait(850);
  await snap("mirror");
  await key("q");
  await wait(290);
  await until(() => !g.audio.queue.length, 15000);
  await p.mouse.down();
  await p.mouse.up();
  await wait(530);
  await snap("lcd");
  await key("q");
  await go(2, 0.86);
  await use("key", 2, -1, -0.34, true);
  await up();
  await go(2.61, -3.86);
  await use("seal", 2.61, -2.72, -0.12, true);
  await wait(1100);
  await look(2.61, 3.14, -0.13, true);
  await wait(500);
  await snap("study");
  await go(2.61, 1.82);
  await use("letter", 2.61, 3.21, -0.53, true);
  await wait(4100);
  await go(2.61, -3.86);
  await look(-3.61, -3.86, -0.05, true);
  await wait(510);
  await snap("up");
  await go(-3.61, -3.86);
  await go(-3.61, -1.24);
  await use("rope", -3, 0.1, -0.08, true);
  await wait(2100);
  await go(-3.61, -3.86);
  await down();
  await go(3.32, 3.24);
  await go(0.2, 3.12);
  await go(-0.5, 0.23);
  await go(-0.5, -2.47);
  await go(-3.63, -2.81);
  await use("window", -3.7, -4.86, -0.06, true);
  if (silent) {
    await key("f");
    await go(-0.5, -2.47);
    await go(-0.5, -0.52, "low");
    await go(-1.49, -0.19, "low");
    await use("wind", -1.93, -0.9, 0.55);
    await go(-2.23, 0.36, "low");
    await go(-2.23, 2.1, "low");
    await go(-1.03, 2.26, "low");
    await go(-0.51, 3.04, "low");
    await status("clock");
    await go(2.75, 3.18, "low");
    await go(4.94, 3.44, "low");
    await go(4.94, -3.91, "low");
    await status("quiet upstairs");
  } else {
    await go(-0.5, -2.47, "run");
    await go(-0.5, 0.23, "run");
    await status("run");
    await flash();
    await up();
  }
  await go(-3.62, -3.84, "run");
  await go(-3.62, 1.54, "run");
  await use("bed", -3.61, 2.41, -0.46);
  if (await p.evaluate(() => g.torch)) await key("f");
  await p.keyboard.down("Space");
  await until(() => g.searched > 0.8 || g.killTime >= 0, 45000);
  await status("feet");
  await snap("feet");
  await until(() => g.searched >= 4 || g.killTime >= 0);
  await snap("face");
  await until(() => g.s === "bar" || g.killTime >= 0);
  await status("leaving");
  await p.keyboard.up("Space");
  await key("e");
  await wait(1060);
  await go(-3.65, -3.84, "low");
  await go(0.1, -3.87, "low");
  await go(0.1, -1.21, "low");
  await key("f");
  await go(0.51, -0.73);
  await go(0.51, 1.55);
  await use("bar", 0.1, 2.49, -0.78, true);
  await go(0.5, -1.14);
  await go(0.1, -1.61);
  await go(0.1, -3.87);
  await go(4.92, -3.85, "run");
  await go(4.92, -0.56, "run");
  await status("downstairs");
  if (await p.evaluate(() => g.hunter.line && g.hunter.p.distanceTo(g.pos) < 5))
    await flash();
  await go(4.91, 3.19, "run");
  await status("landing");
  if (
    await p.evaluate(
      () =>
        g.hunter.line &&
        g.hunter.p.distanceTo(g.pos) < 5 &&
        g.hunter.stun === 0,
    )
  )
    await flash();
  await go(4.91, 3.93, "run");
  if (
    await p.evaluate(
      () =>
        g.hunter.line &&
        g.hunter.p.distanceTo(g.pos) < 5 &&
        g.hunter.stun === 0 &&
        g.elapsed - g.shootTime >= 4.5,
    )
  )
    await flash();
  await go(3.22, 3.77, "run");
  await go(0.08, 3.67, "run");
  await look(0, 5, -0.24);
  await wait(52);
  await status("pry");
  await p.keyboard.down("e");
  await until(() => g.s === "escape" || g.killTime >= 0, 5000);
  await p.keyboard.up("e");
  await status("door");
  await go(0, 7.44);
  await until(() => g.s === "ending");
  await until(() => g.phaseTime > 8.56);
  await snap("ending");
  await until(() => g.mode === "end", 25000);
  await status("complete");
  assert.equal(await p.evaluate(() => g.s), "ending");
  assert.equal(
    await p.evaluate(() => stats.jumps),
    0,
    "unexplained hunter position jump",
  );
  assert.deepEqual(errors, []);
  await snap("complete");
} catch (err) {
  await status("fail");
  await snap("fail");
  console.log(err);
  process.exitCode = 1;
} finally {
  const results = await p
    .evaluate(() => {
      if (!window.stats) return {};
      const { times, ...summary } = stats;
      times.sort((a, b) => a - b);
      return {
        ...summary,
        frames: times.length,
        avg: times.reduce((a, b) => a + b, 0) / times.length,
        percentiles: [0.5, 0.95, 0.99, 1].map(
          (x) =>
            times[Math.min(times.length - 1, Math.floor(x * times.length))],
        ),
      };
    })
    .catch(() => ({}));
  fs.writeFileSync(
    dir + "metrics.json",
    JSON.stringify({ ...results, errors, resources: [...resources] }, null, 2),
  );
  console.log({
    frames: results.frames,
    avg: results.avg,
    percentiles: results.percentiles,
    errors,
    resources: resources.size,
  });
  await b.close();
  srv.httpServer.close();
}
