// Run after npm run build. Only the intercepted test response exposes Game.
// The shipped JS has neither a test API nor a query-string level skip.
import assert from "node:assert/strict";
import fs from "node:fs";
const out = ".tmp/v21/";
fs.mkdirSync(out, { recursive: true });
import { chromium } from "playwright-core";
import { preview } from "vite";
const srv = await preview({
  base: "/white-house/",
  preview: { host: "127.0.0.1", port: 4212 },
});
const url =
  "http://127.0.0.1:" + srv.httpServer.address().port + "/white-house/";
const b = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: [
    "--use-gl=angle",
    "--use-angle=d3d11",
    "--enable-gpu",
    "--force_high_performance_gpu",
    "--ignore-gpu-blocklist",
    "--autoplay-policy=no-user-gesture-required",
  ],
});
const p = await b.newPage({ viewport: { width: 1440, height: 810 } });
const errors = [],
  resources = new Set();
p.on("pageerror", (e) => {
  console.log(e);
  errors.push(e.message);
});
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
  if (["error", "log"].includes(m.type())) console.log(m.text());
});
p.on("response", (r) => {
  if (r.status() !== 200 || !r.url().startsWith(url))
    errors.push([r.status(), r.url()]);
  else resources.add(r.url().slice(url.length));
});
p.on("requestfailed", (r) => errors.push([r.url(), r.failure()?.errorText]));
await p.route("**/assets/*.js", async (r) => {
  const a = await r.fetch();
  await r.fulfill({
    response: a,
    body: (await a.text()).replace(
      /await (\w+)\.audio\.load\(\)/,
      "window.g=$1;await $1.audio.load()",
    ),
  });
});
const wait = (ms) => p.waitForTimeout(ms);
const snap = (name) => p.screenshot({ path: out + name + ".png" });
try {
  // Hardware RAF and AudioContext clocks. The setup positions the player
  // near the phone after investigating the photograph. From here use E
  // and relative mouse motion through the game's regular DOM listeners.

  await p.goto(url);
  await p.click("#start", { timeout: 60000 });
  await wait(1300);
  await p.mouse.move(0, 200);
  await p.evaluate(() => {
    g.stage("yard");
    g.pos.set(2.1, 0, 1.74);
    g.yaw = 1.476;
    g.pitch = -0.062;
    g.torch = true;
    g.stage("photo");
    g.snap = true;
    g.subtitleEnd = 0;
    window.captureStart = () => {
      const c = g.audio.ctx,
        dest = c.createMediaStreamDestination();
      g.audio.compressor.connect(dest);
      const rec = new MediaRecorder(dest.stream, {
        mimeType: "audio/webm;codecs=opus",
      });
      window.blob = new Promise(
        (resolve) =>
          (rec.ondataavailable = async (e) =>
            resolve(Array.from(new Uint8Array(await e.data.arrayBuffer())))),
      );
      window.saveAudio = async () => {
        rec.stop();
        return blob;
      };
      const canvas = document.querySelector("canvas");
      const stream = canvas.captureStream(30);
      stream.addTrack(dest.stream.getAudioTracks()[0]);
      const film = new MediaRecorder(stream, {
        mimeType: "video/webm;codecs=vp8,opus",
        videoBitsPerSecond: 2900000,
      });
      const video = new Promise(
        (resolve) =>
          (film.ondataavailable = (e) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result.split(",").pop());
            reader.readAsDataURL(e.data);
          }),
      );
      window.saveFilm = async () => {
        film.stop();
        return video;
      };
      film.start();
      rec.start();
    };
    window.times = [];
    window.sampling = true;
    window.hitches = [];
    window.prev = performance.now();
    function sample(now) {
      if (!sampling) return;
      if (now - prev > 40)
        hitches.push({
          duration: now - prev,
          stage: g.anomaly.phase,
          elapsed: g.elapsed,
        });
      times.push(now - prev);
      window.prev = now;
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  });
  await wait(850);
  await snap("01-before");
  let mx = 0,
    my = 200;
  async function turn(yaw, pitch) {
    for (let i = 0; i < 3; i++) {
      const [dx, dy] = await p.evaluate(
        ([y, p]) => [(g.yaw - y) / 0.0021, (g.pitch - p) / 0.0021],
        [yaw, pitch],
      );
      if (Math.hypot(dx, dy) < 2) return;
      mx += Math.round(dx);
      my += Math.round(dy);
      await p.mouse.move(mx, my, { steps: i ? 1 : 19 });
    }
    console.log(
      "turn",
      await p.evaluate(() => [g.yaw, g.pitch, !!document.pointerLockElement]),
    );
  }
  await turn(-1.181, -0.352);
  await wait(500);
  await snap("02-phone");
  await p.evaluate(() => captureStart());
  await p.keyboard.press("e");
  console.log(
    await p.evaluate(() => [
      g.story.phone,
      g.free,
      g.yaw,
      g.callEnd - g.audio.ctx.currentTime,
    ]),
  );
  await p.waitForFunction(() => g.anomaly.steps >= 2, null, { timeout: 20000 });
  await turn(1.476, -0.062);
  await wait(1660);
  assert.equal(await p.evaluate(() => g.anomaly.phase), "watched");
  await snap("03-after");
  console.log(await p.evaluate(() => [g.anomaly, g.pos.toArray(), g.yaw]));
  await wait(1340);
  await turn(-1.1, -0.38);
  await wait(1450);
  await turn(1.43, -0.754);
  await wait(1780);
  assert.equal(await p.evaluate(() => g.anomaly.phase), "prints");
  await snap("04-prints");
  console.log(await p.evaluate(() => [g.anomaly, g.pos.toArray(), g.yaw]));
  await p.evaluate(() => (window.sampling = false));
  const [bytes, film] = await p.evaluate(() =>
    Promise.all([saveAudio(), saveFilm()]),
  );
  assert.ok(film.startsWith("GkXf") && film.length > 180000, "empty video");
  fs.writeFileSync(out + "return.webm", film, "base64");
  fs.writeFileSync(out + "call.webm", Buffer.from(bytes));
  const metrics = await p.evaluate(async () => {
    const gl = document.querySelector("canvas").getContext("webgl2");
    const gpu = gl.getParameter(
      gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
    );
    const c = await g.audio.ctx.decodeAudioData(
      new Uint8Array(await blob).buffer,
    );
    const rms = [];
    for (let i = 0; i < c.duration - 1; i++)
      rms.push(
        [0, 1].map((k) => {
          let total = 0,
            peak = 0;
          for (const v of c
            .getChannelData(k)
            .subarray(i * c.sampleRate, (i + 1) * c.sampleRate)) {
            total += v * v;
            peak = Math.max(peak, Math.abs(v));
          }
          return [
            +(10 * Math.log10(total / c.sampleRate)).toFixed(2),
            +peak.toFixed(3),
          ];
        }),
      );
    const frames = times.slice(2).sort((a, b) => a - b);
    return JSON.stringify({
      duration: c.duration,
      channels: c.numberOfChannels,
      rms,
      gpu,
      frames: frames.length,
      avg: frames.reduce((a, b) => a + b) / frames.length,
      percentiles: [0.5, 0.95, 0.99, 0.999].map(
        (n) => frames[Math.floor(n * frames.length)],
      ),
      worst: frames.at(-1),
      hitches,
    });
  });
  console.log(metrics);
  fs.writeFileSync(
    out + "audio-frames.json",
    JSON.stringify(JSON.parse(metrics), null, 2),
  );
  await p.keyboard.press("Escape");
  await wait(350);
  assert.deepEqual(
    await p.evaluate(() => [g.mode, g.held.size, g.audio.ctx.state]),
    ["pause", 0, "suspended"],
  );
  await p.click("#resume");
  await wait(400);
  assert.deepEqual(
    await p.evaluate(() => [g.mode, g.held.size, g.audio.ctx.state]),
    ["play", 0, "running"],
  );
  await p.keyboard.press("Escape");
  await p.click("#restart");
  await p.waitForSelector("#start:enabled", { timeout: 60000 });
  assert.deepEqual(
    await p.evaluate(() => [
      g.mode,
      g.s,
      g.story.clues.size,
      g.anomaly.phase,
      g.audio.sources.size,
    ]),
    ["title", "yard", 0, "still", 0],
  );
  console.log("pause, resume and restart OK");

  // Accelerated traversal with a 50-ms simulation step between WebGL shots.
  // The separate real-time pass above checks the actual phone audio clock.

  await p.addInitScript(() => {
    window.requestAnimationFrame = (f) => {
      window.next = f;
      return 1;
    };
  });
  await p.goto(url);
  await p.waitForFunction(
    () => document.querySelector("#start:enabled"),
    null,
    { polling: 200, timeout: 60000 },
  );
  function attachDriver() {
    const h = g.hunter;
    const frame = (n = 1, allowDeath = false) => {
      for (let i = 0; i < n; i++) {
        const prev = h.p.clone(),
          active = h.root.visible;
        g.elapsed += 0.05;
        g.phaseTime += 0.05;
        g.view(0.05);
        g.interactions(0.05);
        g.ambience(0.05);
        g.pursuit(0.05);
        g.telephone(0.05);
        if (active && h.p.distanceTo(prev) > 0.24)
          throw Error(
            "discontinuous hunt " + h.p.toArray() + " from " + prev.toArray(),
          );
        if (g.mode !== "play" || g.killTime >= 0) {
          if (allowDeath) break;
          throw Error(
            "dead " +
              g.s +
              " at " +
              g.pos.toArray() +
              " hunter " +
              h.p.toArray(),
          );
        }
      }
    };
    function look(x, z, pitch = 0) {
      g.yaw = Math.atan2(g.pos.x - x, g.pos.z - z);
      g.pitch = pitch;
    }
    function go(x, z, run = false) {
      g.held.add("KeyW");
      if (run === true) g.held.add("ShiftLeft");
      if (run === "low") g.held.add("KeyC");
      let last = Infinity;
      for (let i = 0; i < 240; i++) {
        const d = Math.hypot(g.pos.x - x, g.pos.z - z);
        if (d < 0.13 || g.s === "ending") break;
        if (last <= d + 0.00001)
          throw Error(
            "blocked " +
              [x, z] +
              " at " +
              g.pos.toArray() +
              " hunter " +
              h.p.toArray(),
          );
        last = d;
        look(x, z);
        frame();
      }
      g.held.clear();
    }
    function use(id, x, z, p = 0) {
      look(x, z, p);
      frame();
      const target = g.target()?.[0];
      if (target !== id)
        throw Error(
          "wanted " +
            id +
            " got " +
            target +
            " at " +
            g.pos.toArray() +
            " stage " +
            g.s,
        );
      g.interact();
      log("used " + id);
    }
    function log(name) {
      console.log(
        name,
        g.s,
        g.elapsed.toFixed(1),
        g.pos
          .toArray()
          .map((x) => x.toFixed(1))
          .join(","),
        h.attention.mode,
        h.p
          .toArray()
          .map((x) => x.toFixed(1))
          .join(","),
      );
    }
    const up = () => {
      go(3.25, 3.2, true);
      go(4.91, 3.62, true);
      go(4.91, -3.85, true);
    };
    const down = () => {
      go(4.91, -3.85, true);
      go(4.91, 3.72, true);
    };
    function flash() {
      const delta = h.p.clone().sub(g.pos);
      look(
        h.p.x,
        h.p.z,
        Math.atan2(delta.y - 0.08, Math.hypot(delta.x, delta.z)),
      );
      g.toggle();
      frame();
      g.shoot();
      render();
      g.toggle();
      log("flash " + h.stun);
      if (h.stun < 3.4) throw Error("flash failed");
    }
    function render() {
      g.snap = true;
      g.frame(0.016);
    }
    Object.assign(window, {
      frame,
      look,
      go,
      use,
      up,
      down,
      log,
      h,
      flash,
      render,
    });
  }
  await p.evaluate(attachDriver);
  await p.evaluate(() => {
    g.start();
    go(-6.34, 10);
    go(-6.34, 6.47);
    go(-7.98, 6.47);
    go(-7.98, -6.57);
    go(-3.71, -6.56);
    use("yard", -3.7, -5);
    frame(34);
    go(-0.5, -2.55);
    go(-0.5, -0.24);
    go(-2.71, 0.042);
    use("photo", -2.96, -1.1);
    use("clock", -1.93, -0.92);
    go(-2.7, 1.25);
    go(2, 1.4);
    use("rotary", 3.49, 1.17, -0.23);
    // Skip waiting for the call only in this accelerated pass.
    g.callEnd = g.audio.ctx.currentTime;
    g.audio.reset();
    frame(19);
    go(-2.7, 1.25);
    use("phone", -3.61, 1.21, -0.82);
    go(2, 1.49);
    look(2, -1);
    g.toggle();
    frame();
    g.shoot();
    render();
    g.toggle();
    if (g.s !== "key" || !g.visitor.root.visible) throw Error("mirror");
    go(2, 0.86);
    use("key", 2, -1, -0.34);
    up();
    go(2.61, -3.86);
    use("seal", 2.61, -2.72);
    frame(20);
    go(2.61, 1.82);
    use("letter", 2.61, 3.21, -0.53);
    go(2.61, -3.86);
    go(-3.61, -3.86);
    go(-3.61, -1.24);
    use("rope", -3, 0.1);
    go(-3.61, -3.86);
    down();
    go(3.32, 3.24);
    go(0.2, 3.12);
    go(-0.5, 0.23);
    go(-0.5, -2.47);
    go(-3.63, -2.81);
    use("window", -3.7, -4.86);
    go(-0.5, -2.47, true);
    go(-0.5, 0.23, true);
    log("run");
    look(h.p.x, h.p.z, -0.083);
    frame(7);
    log("pursuit");
    render();
  });
  await snap("05-chase");
  await p.evaluate(() => {
    flash();
    up();
    go(-3.62, -3.84, true);
    go(-3.62, 1.54, true);
    use("bed", -3.61, 2.41, -0.46);
    g.torch = false;
    g.held.add("Space");
    let i = 0;
    for (; i < 700 && g.searched < 1; i++) frame();
    if (!g.searched)
      throw Error(
        "stuck " +
          h.p.toArray() +
          " trail " +
          JSON.stringify(h.trail.slice(0, 3)),
      );
    log("feet");
    render();
  });
  await snap("06-feet");
  await p.evaluate(() => {
    frame(66);
    log("bed");
    render();
  });
  await snap("07-bed");
  await p.evaluate(() => {
    while (g.s === "search" && g.searched < 16) frame();
    if (g.s !== "bar") throw Error("bed search");
    g.interact();
    frame(20);
    go(-3.65, -3.84, "low");
    go(0.1, -3.87, "low");
    go(0.1, -1.21, "low");
    g.torch = true;
    go(0.51, -0.73);
    go(0.51, 1.55);
    use("bar", 0.1, 2.49, -0.78);
    go(0.5, -1.14);
    go(0.1, -1.61);
    go(0.1, -3.87);
    go(4.92, -3.85, true);
    go(4.92, -0.56, true);
    go(4.91, 3.19, true);
    log("landing");
    flash();
    go(4.91, 3.93, true);
    go(3.22, 3.77, true);
    go(0.08, 3.67, true);
    look(0, 5);
    g.held.add("KeyE");
    frame(66);
    g.held.clear();
    go(0, 7.44);
    if (g.s !== "ending") throw Error("escape " + g.s + " " + g.pos.toArray());
    for (let i = 0; i < 260; i++) g.frame(0.1);
    g.frame(0.1);
    if (g.mode !== "end") throw Error("no end");
    log("END");
  });

  // Repeat the indoor encounter from controlled start positions. Reuse
  // the input driver, not the first playthrough's story or audio state.
  await p.reload();
  await p.waitForFunction(
    () => document.querySelector("#start:enabled"),
    null,
    { polling: 200, timeout: 60000 },
  );
  await p.evaluate(attachDriver);
  await p.evaluate(() => {
    g.start();
    for (const e of [
      "yard",
      "photo",
      "clock",
      "phone",
      "rotary",
      "hangup",
      "mirror",
      "key",
      "seal",
      "letter",
      "rope",
      "window",
    ])
      g.stage(e);
    g.house.sealBlock.disabled = true;
    // Run each branch with the same geometry and hunter, resetting only the setup.
    const assert = (ok, msg) => {
      if (!ok) throw Error(msg);
    };
    const setup = () => {
      g.held.clear();
      g.audio.reset();
      g.hidden = "";
      g.hideBlend = 0;
      g.fear = 0;
      g.step = 0;
      g.killTime = -1;
      g.torch = false;
      g.story.stage = "hide";
      g.pos.set(0.4, 0, 0.33);
      h.appear(3.3, 0, 3.46);
      frame();
    };
    setup();
    go(1.48, 0.35, "low");
    log("crouch");
    assert(h.attention.mode === "patrol", "heard crouch");
    setup();
    go(1.48, 0.35, true);
    log("sprint");
    assert(h.attention.mode === "investigate", "sprint was silent");
    setup();
    g.pos.set(-3.5, 0, -2.81);
    h.appear(4.84, 0, 3.53);
    go(-0.5, -2.47);
    go(-0.5, -0.52, "low");
    go(-1.49, -0.19, "low");
    use("wind", -1.93, -0.9);
    go(-2.23, 0.36, "low");
    go(-2.23, 2.1, "low");
    go(-1.03, 2.26, "low");
    go(-0.51, 3.04, "low");
    frame(4);
    log("clock");
    assert(
      ["investigate", "search"].includes(h.attention.mode) &&
        h.attention.target.x === -1.86,
      "clock did not divert",
    );
    go(2.75, 3.18, "low");
    go(4.94, 3.44, "low");
    go(4.94, -3.91, "low");
    log("silent stairs");
    assert(h.attention.mode !== "chase", "caught silent player");
    go(-3.61, -3.89);
    go(-3.61, 1.24);
    use("bed", -3.61, 2.41, -0.48);
    g.torch = true;
    frame(700, true);
    assert(g.killTime >= 0, "expected bed failure");
    for (let i = 0; i < 12; i++) g.frame(0.1);
    assert(g.mode === "caught", "no failure screen");
    g.start();
    log("bed retry");
    assert(
      g.s === "hide" &&
        g.story.clues.size === 3 &&
        !g.hidden &&
        !g.audio.queue.length &&
        !g.capture &&
        !g.pry &&
        !g.torch &&
        !g.held.size &&
        !g.unsafe,
      "dirty retry",
    );
    use("bed", -3.61, 2.41, -0.48);
    g.held.add("Space");
    frame(190);
    assert(g.s === "search" && !g.audio.queue.length, "long replay");
    frame(300);
    assert(g.s === "bar", "retry search did not finish");
    g.interact();
    frame(20);
    g.story.stage = "chain";
    g.rooms.bar.visible = false;
    h.appear(-3.6, 3.2, -2.15);
    g.torch = true;
    g.pos.set(-3.61, 3.2, 1.3);
    h.root.rotation.y = 0;
    frame(110, true);
    assert(g.killTime >= 0, "no chase failure");
    for (let i = 0; i < 12; i++) g.frame(0.1);
    g.start();
    log("chain retry");
    assert(
      g.s === "chain" &&
        !g.rooms.bar.visible &&
        g.story.clues.size === 3 &&
        h.p.distanceTo(g.pos) > 4,
      "lost crowbar",
    );
  });
  const counts = Object.fromEntries(
    ["models", "audio", "textures"].map((name) => [
      name,
      [...resources].filter((r) => r.startsWith(name + "/")).length,
    ]),
  );
  console.log({ counts, resources: resources.size, errors });
  fs.writeFileSync(
    out + "requests.json",
    JSON.stringify(
      { counts, resources: [...resources].sort(), errors },
      null,
      2,
    ),
  );
  assert.deepEqual(counts, { models: 7, audio: 15, textures: 51 });
  assert.deepEqual(errors, []);
} finally {
  await b.close();
  srv.httpServer.close();
}
