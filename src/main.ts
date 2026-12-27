import { loadModels } from "./assets";
import "./style.css";
import { Game, el } from "./game";
import { load } from "./model";
import { renderer, sampleFrame } from "./render";

async function boot() {
  const start = el("start") as HTMLButtonElement;
  await Promise.all([
    loadModels(),
    load((f) => (start.textContent = "载入中　" + Math.floor(f * 95) + "%")),
  ]);
  const game = new Game();
  await game.audio.load();
  game.intro(0);
  start.disabled = false;
  start.textContent = "踏入庭院";
  const canvas = renderer.domElement;
  function enter() {
    game.start();
    canvas.requestPointerLock()?.catch(() => {
      game.say("单击画面锁定视角，或拖动鼠标转身。");
    });
  }
  start.onclick = enter;
  el("resume").onclick = enter;
  function restart() {
    game.audio.reset();
    void game.audio.ctx.close();
    location.reload();
  }
  el("restart").onclick = restart;
  el("again").onclick = () => (game.mode === "end" ? restart() : enter());
  el("sensitivity").oninput = (e) =>
    (game.sensitivity = Number((e.target as HTMLInputElement).value) / 100);
  document.addEventListener("pointerlockchange", () => {
    if (!document.pointerLockElement) game.pause();
  });
  window.addEventListener("blur", () => game.pause());
  window.addEventListener("keydown", (e) => {
    if (e.code === "Escape") {
      game.pause();
      return;
    }
    if (!game.free || e.repeat) return;
    game.held.add(e.code);
    switch (e.code) {
      case "KeyF":
        game.torch = !game.torch;
        game.audio.play("click");
        break;
      case "KeyE":
        game.interact();
        break;
      case "KeyQ":
        game.toggle();
        break;
    }
  });
  window.addEventListener("keyup", (e) => game.held.delete(e.code));
  document.addEventListener("contextmenu", (e) => e.preventDefault());
  document.addEventListener("mousemove", (e) => {
    if (document.pointerLockElement || e.buttons)
      game.look(e.movementX, e.movementY);
  });
  canvas.addEventListener("mousedown", (e) => {
    if (!game.free) return;
    if (!document.pointerLockElement)
      canvas.requestPointerLock()?.catch(() => {});
    if (e.button === 2) game.toggle();
    if (e.button === 0) game.shoot();
  });
  let last = performance.now();
  function loop(now: number) {
    if (game.mode === "play" || game.mode === "title")
      sampleFrame((now - last) / 1000);
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    if (game.mode === "title") game.intro(now * 0.001);
    else game.frame(dt);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
boot().catch((err) => {
  console.error(err);
  el("start").textContent = "载入失败，请刷新页面";
});
