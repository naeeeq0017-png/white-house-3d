// Only the intercepted response exposes the Game instance to test code.
import { chromium } from "playwright-core";
import { preview } from "vite";

export async function openGame(port) {
  const srv = await preview({
    base: "/white-house/",
    preview: { host: "127.0.0.1", port },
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

  return { b, p, srv, url, errors, resources, wait };
}
