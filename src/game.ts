import * as T from "three";
import {
  v,
  PI,
  tex,
  bake,
  materials,
  world,
  lower,
  upper,
  outside,
  blocks,
} from "./model";
import {
  move,
  Story,
  clamp,
  dist,
  exposed,
  concealed,
  H,
  clear,
  type Stage,
} from "./rules";
import { AudioField } from "./audio";
import { Hunter } from "./hunter";
import { garden } from "./yard";
import { house } from "./house";
import { rooms } from "./rooms";
import { camera, renderer, draw } from "./render";
import { epilogue } from "./ending";
export const el = (id: string) => document.getElementById(id)!;
const lcd = el("lcd") as HTMLCanvasElement;
const door = v(2.61, H, -2.72),
  windowPos = v(-3.7, 0, -4.86),
  front = v(0, 0, 4.83);
const objectives: Record<Stage, string> = {
  yard: "绕到屋后，找唐泽撬开的厨房小窗　·　WASD 移动　F 手电",
  living: "调查客厅",
  mirror: "对准玄关的镜子　·　Q 举相机，左键闪光",
  key: "拿起镜子下的书房钥匙",
  seal: "从玄关右侧上楼，推开左手贴符的门",
  letter: "查看书房深处的手稿",
  rope: "走廊尽头，进主卧查看横梁",
  window: "快下楼，回厨房检查小窗　·　Shift 奔跑",
  hide: "回二楼主卧，躲进床底　·　Q 举相机，左键闪晕它",
  search: "F 关手电，按住空格屏息　·　别动",
  bar: "去二楼中间的女儿房，拿重型撬棍",
  chain: "回一楼正门，按住 E 撬断铁链",
  escape: "冲出大门！",
  ending: "",
};
const clueNames = { photo: "全家福", clock: "挂钟", phone: "桌上的手机" };
const actions = [
  ["yard", "翻进厨房", -3.7, 1.49, -5, 2.05],
  ["photo", "查看全家福", -3.78, 1.73, -1.09, 2.63],
  ["clock", "检查停摆的挂钟", -1.93, 1.86, -0.9, 2.39],
  ["phone", "播放武井的留言", -3.61, 0.96, 1.21, 2.15],
  ["key", "拾取书房钥匙", 2, 0.99, -0.9, 2.2],
  ["seal", "撕开黄符", 2.61, H + 1.47, -2.72, 2.16],
  ["letter", "读教授的绝笔", 2.64, H + 0.87, 3.14, 2.08],
  ["rope", "查看空绳圈", -3.03, H + 1.63, 0.1, 2.66],
  ["window", "检查厨房小窗", -3.7, 1.52, -4.84, 2.48],
  ["bed", "钻入床底", -3.61, H + 0.67, 2.41, 2.2],
  ["closet", "躲进衣柜", -0.17, H + 1.41, 0.45, 1.55],
  ["bar", "拿起重型撬棍", 0.1, H + 0.65, 2.49, 1.99],
  ["chain", "按住 E 撬断铁链", 0, 1.21, 4.78, 2.25],
] as const;
const damp = (a: number, b: number, dt: number, s = 9) =>
  T.MathUtils.lerp(a, b, 1 - Math.exp(-s * dt));
export class Game {
  audio = new AudioField();
  story = new Story();
  m = materials();
  house = house(this.m);
  rooms = rooms(this.m);
  hunter = new Hunter(this.m);
  finale = epilogue(this.m);
  mode: "title" | "play" | "pause" | "caught" | "end" = "title";
  elapsed = 0;
  phaseTime = 0;
  pos = v(0, 0, 12.56);
  yaw = 0;
  pitch = 0;
  eye = 1.65;
  stamina = 1;
  exhausted = false;
  running = false;
  torch = false;
  dv = false;
  held = new Set<string>();
  hidden = "";
  hideBlend = 0;
  hideOrigin = v();
  hideYaw = 0;
  hidePitch = 0;
  searched = 0;
  unsafe = 0;
  fear = 0;
  shootTime = -10;
  capture = false;
  pry = 0;
  vault = 0;
  vaultStart = v();
  clock = 0;
  bobPhase = 0;
  step = 0;
  heart = 0;
  pant = 0;
  subtitleEnd = 0;
  sealTime = -1;
  slamTime = -1;
  crooked = false;
  snap = true;
  sensitivity = 1;
  get s() {
    return this.story.stage;
  }
  get breathHeld() {
    return !!this.hidden && this.held.has("Space");
  }
  get free() {
    return this.mode === "play" && this.vault <= 0 && this.s !== "ending";
  }
  foliage = garden(this.m);
  constructor() {
    bake(world);
    bake(lower);
    bake(upper);
    bake(outside);
    this.rooms.key.visible = this.rooms.bar.visible = false;
  }
  stage(event: string) {
    const before = this.s;
    this.story.advance(event);
    if (before !== this.s) this.phaseTime = 0;
  }
  say(text: string, duration = 3.4) {
    this.subtitleEnd = this.elapsed + duration;
    el("subtitle").textContent = text;
    el("subtitle").style.opacity = "1";
  }
  intro(t: number) {
    const push = 1.42 * Math.sin(t * 0.095);
    camera.fov = 66;
    camera.updateProjectionMatrix();
    camera.position.set(
      -6.83 + 0.62 * Math.cos(t * 0.075),
      1.42 + Math.sin(t * 0.14) * 0.087,
      13.59 - push * 0.41,
    );
    camera.lookAt(-4.18, 3.79, 3.1);
    draw(t, 0.016, true, false, false, 0, 0, 1, 0, true);
  }
  start() {
    if (this.mode === "title") {
      this.audio.start();
      this.say("凌晨两点。武井和唐泽先翻了进去。\n十分钟了，没人出来。", 5);
    } else if (this.mode === "caught") {
      this.hidden = "";
      this.hideBlend = 0;
      this.torch = true;
      this.dv = false;
      this.pry = this.fear = this.unsafe = this.searched = 0;
      this.shootTime = -10;
      this.stamina = 1;
      this.exhausted = false;
      if (this.s === "hide" || this.s === "search") {
        this.story.stage = "hide";
        this.pos.set(-2.87, 0, -3.05);
        this.yaw = PI + 0.86;
        this.hunter.appear(-4.9, 0, 3.84);
      } else {
        this.pos.set(-3.6, H, 1.79);
        this.yaw = 0;
        this.hunter.appear(-2.48, 0, -3.15);
      }
      this.pitch = 0;
      this.phaseTime = 0;
      this.eye = 1.65;
    }
    void this.audio.ctx.resume();
    this.mode = "play";
    this.snap = true;
    for (const id of ["title", "pause", "end"]) el(id).hidden = true;
    el("hud").hidden = false;
  }
  pause() {
    if (this.mode !== "play" || this.s === "ending") return;
    this.mode = "pause";
    this.held.clear();
    el("pause").hidden = false;
    void this.audio.ctx.suspend();
    if (document.pointerLockElement) document.exitPointerLock();
  }
  finish(dead: boolean) {
    this.mode = dead ? "caught" : "end";
    if (document.pointerLockElement) document.exitPointerLock();
    this.held.clear();
    el("end").hidden = false;
    el("hud").hidden = true;
    el("subtitle").style.opacity = "0";
    el("result").textContent = dead ? "被找到了" : "白房子";
    el("summary").textContent = dead
      ? this.hidden
        ? "躲好后，关掉手电，持续按住空格。"
        : "举起相机，对准它的脸闪光。"
      : "三人去，一人回　　／　　取材自 2ch 洒落怖《幽霊屋敷》";
    el("again").textContent = dead ? "从搜查前重试" : "再探一次";
    if (dead) {
      this.audio.play("thump");
      this.audio.voice("under-bed", camera.position);
    }
  }
  look(dx: number, dy: number) {
    if (!this.free) return;
    this.yaw -= dx * 0.0021 * this.sensitivity;
    this.pitch = clamp(
      this.pitch - dy * 0.0021 * this.sensitivity,
      -1.44,
      1.44,
    );
    if (this.hidden) {
      this.pitch = clamp(this.pitch, -0.27, 0.28);
      const base = this.hidden === "bed" ? 0 : -PI / 2;
      this.yaw = base + clamp(this.yaw - base, -1.09, 1.09);
    }
  }
  target() {
    const dir = camera.getWorldDirection(v());
    let score = -2,
      choice: (typeof actions)[number] | undefined;
    for (const a of actions) {
      const [id, , x, y, z, r] = a;
      if (
        (id === "yard" && this.s !== "yard") ||
        (id !== "yard" && this.s === "yard")
      )
        continue;
      if (
        id in clueNames
          ? this.story.clues.has(id)
          : id === "bed" || id === "closet"
            ? false
            : id !== this.s
      )
        continue;
      const delta = v(x, y, z).sub(camera.position),
        d = Math.hypot(delta.x, delta.z);
      if (
        d > r ||
        Math.abs(delta.y) > 1.99 ||
        (id in clueNames && this.pos.z < -1.1) ||
        (id === "key" && this.pos.z < -1.1) ||
        (id === "yard" && Math.abs(this.pos.x - x) > 1.17) ||
        ((id === "bar" || id === "closet") &&
          (this.pos.x < -1.08 || this.pos.x > 1.14)) ||
        (id === "letter" && this.pos.x < 1.14) ||
        (id === "rope" && this.pos.x > -1.08) ||
        (id === "chain" && this.pos.z > 5) ||
        (id === "bed" && this.pos.z > 2.7)
      )
        continue;
      const angle = delta.normalize().dot(dir);
      if (angle < (d < 1.28 ? 0.03 : 0.49)) continue;
      const next = angle - 0.13 * d;
      if (next > score) {
        score = next;
        choice = a;
      }
    }
    return choice;
  }
  interact() {
    if (!this.free) return;
    if (this.hidden) {
      if (this.s === "search") {
        this.say("脚还在那儿。", 1.4);
        return;
      }
      this.hidden = "";
      this.audio.play("cloth");
      this.eye = 1.65;
      return;
    }
    if (this.hideBlend > 0.01) return;
    const a = this.target();
    if (!a) {
      if (dist(this.pos, front) < 2.3 && this.pos.y < 1)
        this.say("锁链锈死了，得找东西撬开。");
      else if (this.pos.distanceTo(door) < 2.2 && this.sealTime < 0)
        this.say("锁着。钥匙还在楼下。");
      return;
    }
    const [id] = a;
    this.audio.play("cloth");
    switch (id) {
      case "yard":
        this.vault = 1.55;
        this.vaultStart.copy(this.pos);
        this.audio.play("glass", windowPos);
        return;
      case "photo":
        this.say(
          "两年前，教授杀了妻子和两个女儿。\n照片里，他的手搭在谁肩上？",
          4.3,
        );
        break;
      case "clock":
        this.clock = this.elapsed;
        this.audio.play("thump", v(-1.93, 2, -1));
        this.say("两点十七分。它又开始走了。");
        break;
      case "phone":
        this.audio.voice("phone-msg", v(-3.6, 1, 1.2));
        this.say("「高桥……唐泽不见了……别推开二楼那扇贴符的门……」", 6.2);
        break;
      case "key":
        this.audio.play("chain", undefined, 0.37);
        this.rooms.key.visible = false;
        this.say("黄铜钥匙上刻着「书斋」。");
        break;
      case "seal":
        this.sealTime = this.elapsed;
        this.house.sealBlock.disabled = true;
        this.audio.play("door", door);
        break;
      case "letter":
        this.say(
          "「妻子和两个女儿，都死在我手里。\n我会把自己绑在卧室的梁上。别让她们看见。」",
          7.3,
        );
        break;
      case "rope":
        this.slamTime = this.elapsed;
        this.house.boards.visible = true;
        this.rooms.image.map = tex("family-portrait-cursed");
        this.rooms.photo.rotation.z = -0.115;
        this.audio.voice("window-shut", camera.position);
        this.say("糟了……进来的厨房窗户……", 4.45);
        break;
      case "window":
        this.say("钉子从外面打了进来。\n「你在找我吗……」", 4);
        this.hunter.appear(4.85, 0.107, 2.5);
        this.audio.voice("find", v(2, 1, -2));
        this.audio.play("ghost", this.hunter.p);
        break;
      case "closet":
      case "bed":
        this.hidden = id;
        this.dv = false;
        this.hideOrigin.copy(camera.position);
        this.hideYaw = this.yaw;
        this.hidePitch = this.pitch;
        this.yaw = id === "bed" ? 0 : -PI / 2;
        this.pitch = 0;
        this.searched = this.unsafe = 0;
        if (id === "bed" && this.s === "hide") {
          this.stage("hide");
          this.hunter.appear(-3.61, H, -3.7);
          this.hunter.root.rotation.y = 0;
          this.rooms.bar.visible = true;
        }
        return;
      case "bar":
        this.audio.play("chain");
        this.rooms.bar.visible = false;
        this.say("从玄关出去。它听得见铁链声。");
        break;
      case "chain":
        return;
    }
    this.stage(id);
  }
  toggle() {
    if (!this.free || this.hidden) return;
    this.dv = !this.dv;
    this.audio.play("click", undefined, 0.32);
  }
  shoot() {
    if (!this.free || !this.dv || this.elapsed - this.shootTime < 4.5) return;
    this.capture = true;
    this.shootTime = this.elapsed;
    this.audio.play("camera");
    const dir = camera.getWorldDirection(v());
    const hits = (p: T.Vector3) => {
      const d = p.clone().sub(camera.position);
      return exposed(d.length(), d.normalize().dot(dir), true);
    };
    const h = this.hunter;
    if (
      h.root.visible &&
      hits(h.p.clone().add(v(0, 1.57, 0))) &&
      clear(this.pos, h.p, blocks)
    ) {
      h.stun = 3.5;
      this.say("趁现在，快走！", 1.7);
    }
    if (
      this.pos.y < 0.3 &&
      this.pos.z > -0.99 &&
      hits(this.rooms.ghost.position)
    ) {
      this.rooms.ghost.visible = true;
      if (this.s === "mirror") {
        this.stage("mirror");
        this.rooms.key.visible = true;
        this.audio.voice(
          "dont-look",
          camera.position.clone().add(v(0, 0, 0.87)),
        );
        this.say("「别回头……」　镜子下面有把钥匙。", 3.6);
      }
    }
    if (
      this.pos.y > 3 &&
      this.pos.z < -2.85 &&
      hits(this.rooms.upstairs.position)
    )
      this.rooms.upstairs.visible = true;
  }
  walk(dt: number) {
    const key = (code: string) => +this.held.has(code);
    const x = key("KeyD") - key("KeyA"),
      z = key("KeyS") - key("KeyW");
    const crouch = !!key("KeyC");
    if (this.stamina > 0.3) this.exhausted = false;
    this.running =
      !!(x || z) &&
      !crouch &&
      !this.exhausted &&
      !!(key("ShiftLeft") || key("ShiftRight"));
    this.stamina = clamp(this.stamina + dt * (this.running ? -0.171 : 0.107));
    if (!this.stamina) this.exhausted = true;
    const speed =
      (crouch ? 0.97 : this.running ? 4.25 : 2.12) * (this.dv ? 0.79 : 1);
    const a = (speed * dt) / (Math.hypot(x, z) || 1),
      s = Math.sin(this.yaw),
      c = Math.cos(this.yaw);
    const prev = this.pos.clone();
    move(this.pos, (x * c + z * s) * a, (z * c - x * s) * a, blocks);
    const d = prev.distanceTo(this.pos);
    this.bobPhase += d * 4.9;
    this.step -= d;
    if (this.step <= 0 && d && !crouch) {
      this.audio.play("step", this.pos, this.running ? 1.25 : 0.7);
      if (this.pos.y % H !== 0 || (this.s !== "yard" && Math.random() < 0.28))
        this.audio.play("creak", this.pos, 0.54);
      this.step = this.running ? 0.85 : 0.69;
    }
    this.eye = damp(this.eye, crouch ? 0.78 : 1.65, dt);
    return (
      Math.sin(this.bobPhase) *
      (d && !crouch ? (this.running ? 0.047 : 0.026) : 0)
    );
  }
  view(dt: number) {
    let bob = 0;
    this.running = false;
    if (this.vault > 0) {
      this.vault = Math.max(0, this.vault - dt);
      const f = 1 - this.vault / 1.55;
      // Centre on the opening before crossing the sill, even from an oblique approach.
      if (f < 0.31)
        this.pos.lerpVectors(this.vaultStart, v(-3.7, 0, -5.47), f / 0.31);
      else
        this.pos.lerpVectors(
          v(-3.7, 0, -5.47),
          v(-3.67, 0, -3.58),
          (f - 0.31) / 0.69,
        );
      this.eye = 1.65 - 0.31 * Math.sin(f * PI);
      this.yaw +=
        Math.atan2(Math.sin(PI - this.yaw), Math.cos(PI - this.yaw)) *
        clamp(dt * 9);
      this.pitch = -0.52 * Math.sin(f * PI);
      if (!this.vault) {
        this.torch = true;
        this.stage("yard");
      }
    } else if (!this.hidden && this.hideBlend <= 0.01) bob = this.walk(dt);
    this.hideBlend = damp(this.hideBlend, this.hidden ? 1 : 0, dt, 6.2);
    camera.position.copy(this.pos);
    camera.position.y += this.eye + bob + 0.009 * Math.sin(this.elapsed * 2);
    camera.rotation.set(this.pitch, this.yaw, 0.002 * Math.sin(this.bobPhase));
    if (this.hideBlend > 0.01) {
      const f = this.hideBlend;
      const inBed = this.hidden ? this.hidden === "bed" : this.pos.x < -1.5;
      const target = inBed
        ? v(-3.61, H + 0.42, 3.35)
        : v(-0.54, H + 1.37, 0.45);
      if (this.hidden) {
        camera.position.copy(this.hideOrigin);
        camera.rotation.y =
          this.yaw +
          (1 - f) *
            Math.atan2(
              Math.sin(this.hideYaw - this.yaw),
              Math.cos(this.hideYaw - this.yaw),
            );
        camera.rotation.x = T.MathUtils.lerp(this.hidePitch, this.pitch, f);
      }
      camera.position.y = T.MathUtils.lerp(
        camera.position.y,
        target.y,
        clamp(f * 2.4),
      );
      const height = camera.position.y;
      camera.position.lerp(target, clamp((f - 0.41) / 0.59));
      camera.position.y = height;
    }
    camera.fov = damp(camera.fov, this.dv ? 54 : this.running ? 72 : 67, dt);
    camera.updateProjectionMatrix();
    return bob;
  }

  pursuit(dt: number) {
    const h = this.hunter;
    if (!h.root.visible) return;
    const t = this.elapsed,
      s = this.s;
    const safe = concealed(!!this.hidden, this.torch, this.breathHeld);
    const goal =
      s === "search"
        ? this.searched > 4.7
          ? v(-3.61, H, -3.8)
          : v(-3.61, H, 1.89)
        : undefined;
    h.update(
      dt,
      t,
      this.pos,
      this.audio,
      this.torch && !safe,
      this.running,
      this.pry > 0,
      goal,
      safe,
    );
    const distance = h.p.distanceTo(this.pos);
    this.fear = damp(this.fear, clamp(1 - distance / 8) + 0.1, dt, 2);
    if (s === "search") {
      if (this.searched || h.p.distanceTo(goal!) < 0.29) {
        const prev = this.searched;
        this.searched += dt;
        if (prev === 0) this.audio.voice("bind", v(-3.6, H + 0.76, 2));
        if (prev < 3.55 && this.searched >= 3.55)
          this.audio.voice("under-bed", v(-3.23, H + 0.62, 1.88));
        if (this.searched > 10.35) {
          this.stage("search");
          h.memory = 0;
          h.patrol = 3;
          h.rethink = 0;
          this.say("等它走远。衣柜旁的桌上有根撬棍。", 3);
        }
      }
      if (this.phaseTime > 2.2 && this.searched < 5.7) {
        this.unsafe = safe ? Math.max(0, this.unsafe - dt) : this.unsafe + dt;
        if (this.unsafe > 0.73) this.finish(true);
      }
    } else if (
      s !== "escape" &&
      s !== "ending" &&
      !h.stun &&
      !safe &&
      distance < 0.83 &&
      clear(this.pos, h.p, blocks) &&
      this.hideBlend < 0.5
    )
      this.finish(true);
    else if (this.hidden && !safe && distance < 1.68) {
      if ((this.unsafe += dt) > 1.45) this.finish(true);
    }
  }
  interactions(dt: number) {
    const a = this.target();
    const t = this.elapsed;
    const key = this.held.has("KeyE");
    if (
      key &&
      this.s === "chain" &&
      this.pos.distanceTo(front) < 2.25 &&
      !this.hidden
    ) {
      const prev = this.pry;
      this.pry += dt;
      if (!prev || Math.floor(this.pry * 3) > Math.floor(prev * 3))
        this.audio.play("chain", front);
      this.house.chain.rotation.z = 0.06 * Math.sin(47 * t);
      if (this.pry >= 3.2) {
        this.audio.play("snap", front);
        this.house.chain.visible = false;
        this.house.gate.disabled = true;
        this.stage("chain");
        this.pry = 0;
      }
    } else this.pry = 0;
    if (this.s === "escape") {
      this.house.entry.rotation.y = -1.65 * clamp(this.phaseTime * 2.75);
      if (this.pos.z > 7.11) {
        this.stage("escape");
        this.torch = false;
        this.dv = false;
        el("hud").hidden = true;
      }
    }
    const remaining = Object.entries(clueNames)
      .filter(([id]) => !this.story.clues.has(id))
      .map(([, name]) => name);
    const goal =
      this.s === "living"
        ? "调查客厅的" + remaining.join("、")
        : this.s === "seal" && this.pos.y > 3
          ? "走廊左侧，撕开门上的黄符"
          : objectives[this.s];
    el("goal").textContent =
      this.hidden && this.s !== "search" ? "F 关手电　·　按住空格屏息" : goal;
    el("prompt").textContent = this.hidden
      ? this.s === "search"
        ? this.torch
          ? "F　关手电"
          : this.breathHeld
            ? ""
            : "按住空格"
        : "E　离开"
      : a
        ? a[0] === "chain"
          ? a[1]
          : "E　" + a[1]
        : this.s === "yard" && dist(this.pos, front) < 2.3
          ? "正门被铁链锁死了"
          : "";
    el("dv").hidden = !this.dv;
    el("dot").hidden = !!this.hidden;
    (el("charge") as HTMLProgressElement).value =
      clamp((t - this.shootTime) / 4.5) * 4.5;
    el("pry").hidden = !this.pry;
    (el("pry") as HTMLProgressElement).value = this.pry;
    lcd.hidden = t - this.shootTime > 3 || this.capture;
  }
  ambience(dt: number) {
    const t = this.elapsed;
    const every = (n: number) => Math.floor(t / n) > Math.floor((t - dt) / n);
    if (every(1.8)) this.audio.play("drip", v(-0.55, 1, -4.42));
    if (every(4.5)) this.audio.play("wind", v(-2, 5, -4));
    if (this.clock && every(0.5)) this.audio.play("tick", v(-1.93, 1.64, -1));
    if (this.fear > 0.13 && (this.heart -= dt) <= 0) {
      this.audio.play(
        "beat",
        undefined,
        this.breathHeld ? 0.12 : 0.38 + this.fear,
      );
      this.heart = 1.05 - 0.52 * this.fear;
    }
    if (
      (this.stamina < 0.67 || this.fear > 0.45) &&
      !this.breathHeld &&
      (this.pant -= dt) <= 0
    ) {
      this.audio.play("breath", undefined, 0.75 + this.fear);
      this.pant = 1.76;
    }
    const attack = this.slamTime < 0 ? 0 : t - this.slamTime;
    if (this.slamTime >= 0 && attack < 4) {
      if (every(0.34)) this.audio.play("thump", v(1.7, H + 1.4, -4.8), 0.43);
      if (
        attack < 1.42 &&
        Math.floor(attack / 0.48) > Math.floor((attack - dt) / 0.48)
      )
        this.audio.play("thump", windowPos, 2.41);
      this.fear = 0.91;
    } else if (!this.hunter.root.visible)
      this.fear = damp(this.fear, 0, dt, 1.28);
    this.house.update(
      t,
      this.slamTime < 0 ? 0 : clamp(1 - attack / 5),
      this.sealTime < 0 ? 0 : t - this.sealTime,
    );
    this.rooms.update(t, !!this.clock);
    const dir = camera.getWorldDirection(v());
    if (
      !this.crooked &&
      this.story.clues.has("photo") &&
      dir.dot(
        this.rooms.photo.position.clone().sub(camera.position).normalize(),
      ) < -0.06
    ) {
      this.crooked = true;
      this.rooms.photo.rotation.z = -0.076;
    }
    const d = camera.position.clone().sub(this.rooms.mask.position);
    if (d.dot(dir) > 0 && d.length() < 5)
      this.rooms.mask.rotation.y = clamp(Math.atan2(d.x, d.z), 0.17, 2.98);
  }
  frame(dt: number) {
    if (this.mode !== "play") return;
    this.elapsed += dt;
    this.phaseTime += dt;
    const t = this.elapsed;
    if (t > this.subtitleEnd) el("subtitle").style.opacity = "0";
    if (this.s === "ending") {
      const fade = this.finale(this.phaseTime, this.audio, (s, d) =>
        this.say(s, d),
      );
      this.audio.listen(camera.position, camera.getWorldDirection(v()));
      draw(t, dt, false, false, false, 0, 0, fade, 0);
      if (this.phaseTime > 19.4) this.finish(false);
      return;
    }
    const bob = this.view(dt);
    this.audio.listen(camera.position, camera.getWorldDirection(v()));
    this.interactions(dt);
    this.ambience(dt);
    this.pursuit(dt);
    const age = t - this.shootTime;
    const burst = this.capture ? 1 : clamp(1 - age / 0.16);
    if (!burst) this.rooms.ghost.visible = this.rooms.upstairs.visible = false;
    const yard = this.s === "yard" || this.pos.z > 5;
    outside.visible = this.foliage.visible =
      yard ||
      this.s === "escape" ||
      (!this.house.boards.visible && this.pos.z < -0.8);
    draw(
      t,
      dt,
      yard,
      this.torch,
      this.dv,
      burst,
      this.fear,
      this.s === "escape" ? clamp((7.15 - this.pos.z) / 1.35) : 1,
      bob,
      this.snap,
    );
    this.snap = false;
    if (this.capture) {
      lcd
        .getContext("2d")!
        .drawImage(renderer.domElement, 0, 0, lcd.width, lcd.height);
      lcd.hidden = false;
      this.capture = false;
    }
  }
}
