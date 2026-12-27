import { street } from "./yard";
import { Professor } from "./professor";
import { showa, rotaryPosition } from "./showa";
import { lamp } from "./model";
import { AfterCall, retry } from "./encounter";
import { Haunting } from "./haunting";
import { searchCue } from "./rules";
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
  hide: "回二楼主卧，躲进床底　·　C 蹲行，F 关灯，Q 举机闪晕",
  search: "F 关手电，按住空格屏息　·　别动",
  bar: "关灯按 C 蹲行，去二楼中间的女儿房拿撬棍",
  chain: "回一楼正门，按住 E 撬断铁链",
  escape: "冲出大门！",
  ending: "",
};
const clueNames = { photo: "全家福", clock: "老钟", phone: "桌上的手机" };
const actions = [
  ["yard", "翻进厨房", -3.7, 1.49, -5, 2.05],
  ["rotary", "接起黑电话", 3.49, 1.07, 1.17, 2.13],
  ["photo", "查看全家福", -2.96, 1.73, -1.09, 2.63],
  ["wind", "给老钟上弦，三秒后引开脚步", -1.93, 1.63, -0.9, 2.23],
  ["clock", "检查停摆的老钟", -1.93, 1.86, -0.9, 2.39],
  ["phone", "播放武井的留言", -3.61, 0.47, 1.21, 2.15],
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
  hunter = new Hunter();
  visitor = new Professor(true);
  details = showa(this.m);
  finale = epilogue(this.m, this.visitor);
  rim = lamp(0x8eb0cf, 0, 0, 0, 0, 2.6);
  faceLight = lamp(0xc5ddec, 0, 0, 0, 0, 2.24);
  anomaly = new AfterCall();
  haunting = new Haunting();
  chimeAt = 0;
  chimes = 0;
  heardThreat = false;
  heardBed = false;
  breathGrace = 0;
  alarmReady = 0;
  callEnd = -1;
  ringTime = 0;
  killTime = -1;
  killPosition = v();
  killRotation = new T.Quaternion();
  street = street(this.m);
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
  bound = false;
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
    return (
      this.mode === "play" &&
      this.vault <= 0 &&
      this.s !== "ending" &&
      this.killTime < 0
    );
  }
  foliage = garden(this.m);
  constructor() {
    this.audio.caption = (text, duration) => this.say(text, duration);
    bake(world);
    bake(lower);
    bake(upper);
    bake(outside);
    this.rooms.key.visible = this.rooms.bar.visible = false;
    // Initialise the flashlight shadow atlas, skinned materials and rice
    // paper pass behind black before the first real-time encounter.
    camera.position.set(2.1, 1.65, 1.74);
    camera.lookAt(-5.68, 1.37, 1.003);
    this.haunting.prime(true);
    this.hunter.root.visible = this.visitor.root.visible = true;
    draw(0, 0.016, false, true, false, 0, 0, 0, 0, true);
    this.hunter.root.visible = this.visitor.root.visible = false;
    this.haunting.prime(false);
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
    this.street(t, true);
    draw(t, 0.016, true, false, false, 0, 0, 1, 0, true);
  }
  start() {
    if (this.mode === "title") {
      this.audio.start();
      this.say("凌晨两点。武井和唐泽先翻了进去。\n十分钟了，没人出来。", 5);
    } else if (this.mode === "caught") {
      const checkpoint = retry(this.s);
      this.audio.reset();
      this.killTime = -1;
      this.faceLight.intensity = this.rim.intensity = 0;
      this.hidden = "";
      this.held.clear();
      this.hideBlend =
        this.unsafe =
        this.searched =
        this.fear =
        this.pry =
        this.breathGrace =
          0;
      this.alarmReady =
        this.chimes =
        this.chimeAt =
        this.pant =
        this.heart =
        this.step =
        this.bobPhase =
          0;
      this.dv =
        this.capture =
        this.running =
        this.exhausted =
        this.torch =
          false;
      this.bound = false;
      this.stamina = 1;
      this.shootTime = -10;
      this.subtitleEnd = 0;
      this.house.chain.rotation.z = 0;
      this.visitor.root.visible = false;
      this.story.stage = checkpoint.stage;
      this.rooms.bar.visible = this.s === "bar";
      this.pos.fromArray(checkpoint.p);
      const [x, y, z] = checkpoint.h;
      this.hunter.appear(x, y, z);
      this.yaw = checkpoint.yaw;
      this.pitch = 0;
      camera.fov = 67;
      this.phaseTime = 0;
      this.eye = 1.65;
    }
    if (this.mode === "pause" && this.hidden) this.breathGrace = 0.95;
    void this.audio.ctx.resume();
    this.mode = "play";
    this.snap = true;
    for (const id of ["title", "pause", "end"]) el(id).hidden = true;
    el("hud").hidden = false;
  }
  pause() {
    if (this.mode !== "play" || this.s === "ending") return;
    this.mode = "pause";
    this.running = false;
    this.held.clear();
    el("pause").hidden = false;
    void this.audio.ctx.suspend();
    if (document.pointerLockElement) document.exitPointerLock();
  }
  finish(dead: boolean) {
    this.audio.reset();
    void this.audio.ctx.suspend();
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
    el("again").textContent = dead ? "从最近的检查点重试" : "再探一次";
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
        id === "wind"
          ? !this.hunter.root.visible ||
            this.elapsed < this.alarmReady ||
            this.pos.z < -1.1
          : id === "rotary"
            ? this.story.phone !== "ringing" ||
              this.pos.x > 3.82 ||
              this.elapsed < this.ringTime
            : id in clueNames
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
        (id === "bed" &&
          (this.pos.z > 2.24 || this.pos.x > -2.28 || this.pos.x < -4.92)) ||
        (id === "rotary" && this.pos.z < -1.1) ||
        (id === "seal" && this.pos.z > -2.7)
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
        if (!this.audio.queue.length)
          this.say(this.searched ? "脚还在那儿。" : "再等等。", 1.4);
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
      case "wind":
        this.chimeAt = this.elapsed + 3;
        this.chimes = 3;
        this.alarmReady = this.elapsed + 14;
        this.audio.play("click", v(-1.93, 1.68, -0.83));
        this.say("三秒。", 1.3);
        return;
      case "rotary":
        this.audio.ring?.stop();
        this.audio.play("click", rotaryPosition);
        this.dv = false;
        this.audio.ring = undefined;
        this.haunting.anchor.copy(this.pos);
        this.callEnd = this.audio.voice("rotary-call", rotaryPosition);
        break;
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

        break;
      case "key":
        this.audio.play("chain", undefined, 0.37);
        this.rooms.key.visible = false;
        this.say("黄铜钥匙上刻着「书斋」。");
        break;
      case "seal":
        this.sealTime = this.elapsed;
        this.house.sealBlock.disabled = true;
        this.audio.foley("door-slide", door);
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

        break;
      case "window":
        this.say("钉子从外面打了进来。", 2.1);
        this.hunter.appear(4.84, 0, 3.53);
        this.audio.voice("find", this.hunter.p);
        this.audio.play("ghost", this.hunter.p, 0.8, true);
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
        this.bound = false;
        if (id === "bed" && this.s === "hide") {
          this.stage("hide");
          this.hunter.attention.reset();
          this.hunter.planned.setScalar(99);
        }
        return;
      case "bar":
        this.audio.play("chain");
        this.rooms.bar.visible = false;
        this.say("它听得见铁链。先给相机充好电。");
        break;
      case "chain":
        return;
    }
    this.stage(id);
    if (this.story.phone === "ringing" && !this.ringTime)
      this.ringTime =
        this.elapsed +
        (id === "phone"
          ? Math.max(0.52, this.audio.lastVoice - this.audio.ctx.currentTime)
          : 1.35);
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
    this.hunter.hear("flash", this.pos);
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
      h.pending = undefined;
      h.attention.reset(0.55);
      this.say("趁现在，快走！", 1.7);
    }
    if (
      this.story.phone === "hung-up" &&
      this.pos.y < 0.3 &&
      this.pos.z > -0.99 &&
      hits(this.rooms.ghost)
    ) {
      this.reveal(false);
      if (this.s === "mirror") {
        this.stage("mirror");
        this.rooms.key.visible = true;
        this.audio.voice("camera-gasp", camera.position);
        this.audio.voice(
          "dont-look",
          camera.position.clone().add(v(0, 0, 0.68)),
        );
      }
    }
    if (this.pos.y > 3 && this.pos.z < -2.85 && hits(this.rooms.upstairs))
      this.reveal(true);
  }
  reveal(upstairs: boolean) {
    const actor = this.visitor;
    actor.root.visible = true;
    actor.root.scale.setScalar(1.29);
    // Project the lower rim into view space. The figure disappears behind
    // the frame even when the photograph is taken while crouched.
    const rim = upstairs ? v(-5.77, H + 0.865, -3.83) : v(2, 1.063, -1.071);
    const eye = camera.position;
    const slope =
      (eye.y - rim.y) / Math.max(0.1, upstairs ? eye.x - rim.x : eye.z - rim.z);
    actor.mirrorPlane.setFromNormalAndCoplanarPoint(
      (upstairs ? v(-slope, 1, 0) : v(0, 1, -slope)).normalize(),
      rim,
    );
    if (upstairs) actor.root.position.set(-5.65, H - 0.33, -3.82);
    else actor.root.position.set(2, -0.304, -0.988);
    actor.root.rotation.y = upstairs ? PI / 2 : 0;
    actor.pose(0.08, this.elapsed, camera.position);
    this.audio.sting();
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
    // Slide along his shoulder when squeezing by a stunned opponent.
    const body = this.hunter.p;
    if (
      this.hunter.root.visible &&
      this.pos.distanceTo(body) < 0.57 &&
      clear(this.pos, body, blocks)
    ) {
      const out = this.pos.clone().sub(body).setY(0).normalize();
      if (
        this.hunter.stun &&
        Math.abs(out.dot(this.pos.clone().sub(prev).normalize())) > 0.87
      ) {
        out.applyAxisAngle(v(0, 1, 0), 0.21);
      }
      const edge = body.clone().addScaledVector(out, 0.58);
      this.pos.copy(prev);
      move(this.pos, edge.x - prev.x, edge.z - prev.z, blocks);
    }
    const d = prev.distanceTo(this.pos);
    this.bobPhase += d * 4.9;
    this.step -= d;
    if (this.step <= 0 && d && !crouch) {
      this.hunter.hear(this.running ? "run" : "step", this.pos);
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
    } else if (this.free && !this.hidden && this.hideBlend <= 0.01)
      bob = this.walk(dt);
    this.hideBlend = damp(this.hideBlend, this.hidden ? 1 : 0, dt, 6.2);
    camera.position.copy(this.pos);
    if (this.pos.y === 0 && Math.abs(this.pos.x) < 1.49 && this.pos.z < 5)
      camera.position.y -= 0.13 * clamp((this.pos.z - 3.4) * 6);
    camera.position.y += this.eye + bob + 0.009 * Math.sin(this.elapsed * 2);
    camera.rotation.set(this.pitch, this.yaw, 0.002 * Math.sin(this.bobPhase));
    if (this.hideBlend > 0.01) {
      const f = this.hideBlend;
      const inBed = this.hidden ? this.hidden === "bed" : this.pos.x < -1.5;
      const target = inBed
        ? v(-3.61, H + 0.273, 2.916)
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
    camera.fov = damp(
      camera.fov,
      this.hidden === "bed" ? 60 : this.dv ? 54 : this.running ? 72 : 67,
      dt,
    );
    camera.updateProjectionMatrix();
    return bob;
  }

  telephone(dt: number) {
    if (
      this.story.phone === "listening" &&
      this.audio.ctx.currentTime >= this.callEnd
    ) {
      this.stage("hangup");
      this.audio.play("click", rotaryPosition, 0.4);
      this.anomaly.start();
    }
    this.haunting.update(this.anomaly, dt, this.elapsed, this.audio);
  }
  capturePlayer() {
    if (this.killTime >= 0) return;
    this.killTime = 0;
    this.killPosition.copy(camera.position);
    this.killRotation.copy(camera.quaternion);
    this.audio.reset();
    this.audio.foley("sting-scare");
    this.audio.play("thump");
    this.dv = false;
    el("hud").hidden = true;
    el("subtitle").style.opacity = "0";
  }
  killShot(dt: number) {
    const k = (this.killTime += dt),
      h = this.hunter;
    h.pose(dt, this.elapsed, this.killPosition, 0, h.bend, false, true);
    const eye = h.eye,
      forward = v(0, 0, 1).applyQuaternion(
        h.bones.head.getWorldQuaternion(new T.Quaternion()),
      );
    const f = 1 - Math.pow(1 - clamp(k / 0.24), 3);
    camera.position
      .copy(this.killPosition)
      .lerp(eye.clone().addScaledVector(forward, 0.42), f);
    camera.lookAt(eye.x, eye.y - 0.044, eye.z);
    camera.quaternion.copy(
      this.killRotation.clone().slerp(camera.quaternion, f),
    );
    camera.rotateZ(0.054 * Math.sin(k * 92));
    camera.rotateX(0.019 * Math.cos(k * 127));
    camera.fov = 55 + Math.sin(k * 31) * 2;
    camera.updateProjectionMatrix();
    this.faceLight.position.copy(eye).addScaledVector(forward, 0.39);
    this.faceLight.position.y += 0.133;
    this.faceLight.intensity = 0.87 + 0.34 * Math.sin(k * 91);
    draw(
      this.elapsed,
      dt,
      false,
      false,
      false,
      0,
      1,
      clamp((0.99 - k) * 9),
      0,
      false,
      Infinity,
      clamp((k - 0.71) * 5),
    );
    if (k > 1.07) this.finish(true);
  }
  pursuit(dt: number) {
    const h = this.hunter;
    if (!h.root.visible) return;
    const t = this.elapsed,
      s = this.s;
    const safe = concealed(!!this.hidden, this.torch, this.breathHeld);
    const goal =
      s === "search"
        ? searchCue(this.searched).leave
          ? v(2.67, H, -3.86)
          : v(-3.6, H, 1.746)
        : undefined;
    this.breathGrace = Math.max(0, this.breathGrace - dt);
    const target =
      this.hidden === "bed"
        ? v(-3.61, H, 2.09)
        : this.hidden === "closet"
          ? v(0.24, H, 0.45)
          : this.pos;
    h.update(dt, t, target, this.audio, {
      torch: this.torch,
      low: this.held.has("KeyC"),
      concealed: safe,
      script: goal,
      gaze: camera.position,
      bend: searchCue(this.searched).bend,
    });
    const distance = h.p.distanceTo(target);
    this.rim.position.copy(h.p).add(v(-0.19, 1.98, -0.39));
    this.rim.intensity = h.line && !this.hidden ? 0.56 : 0;
    const contact =
      h.line && !h.stun && !h.attention.grace && !this.breathGrace;
    if (!this.hidden || safe || !contact || distance > 1.7) this.unsafe = 0;
    this.fear = damp(
      this.fear,
      clamp(1 - distance / 8) * (h.line ? 1 : 0.36) + 0.06,
      dt,
      2,
    );
    if (s === "search") {
      this.faceLight.position.set(-3.43, H + 0.446, 2.801);
      this.faceLight.intensity =
        0.27 + 0.58 * (1 - h.bend) + 0.047 * Math.sin(t * 4);
      this.rim.position.set(-3.28, H + 0.88, 0.68);
      this.rim.intensity = 0.74;
      const near = h.p.distanceTo(goal!);
      if (!this.bound && near < 8.7 && h.p.y > 3.16) {
        this.bound = true;
        if (!this.heardThreat && near > 7.1) {
          this.heardThreat = true;
          this.audio.voice("bind", h.p, v(-3.61, H + 1.3, -2.25));
        }
      }
      if (this.searched || (near < 0.11 && !h.stun)) {
        const prev = this.searched;
        this.searched += dt;
        const cue = searchCue(this.searched);
        if (!cue.leave) {
          h.root.rotation.y = damp(
            Math.atan2(
              Math.sin(h.root.rotation.y),
              Math.cos(h.root.rotation.y),
            ),
            0,
            dt,
            13,
          );
          h.p.x = damp(h.p.x, -3.61, dt);
        }
        if (prev === 0 && !this.heardBed) {
          this.heardBed = true;
          this.audio.voice("under-bed", v(-3.61, H + 0.44, 2.24));
        }
        if (cue.done) {
          this.faceLight.intensity = 0;
          this.stage("search");
          this.rooms.bar.visible = true;
          h.attention.reset();
          h.patrol = 3;
          h.planned.setScalar(99);
          this.say("脚步远了。关灯，按住 C 轻轻走。", 3);
        }
      }
      if (
        this.phaseTime > 1.65 &&
        this.searched < 8.75 &&
        contact &&
        near < 0.48
      ) {
        this.unsafe = safe ? Math.max(0, this.unsafe - dt) : this.unsafe + dt;
        if (this.unsafe > (searchCue(this.searched).inspecting ? 0.43 : 0.79))
          this.capturePlayer();
      }
    } else if (
      s !== "escape" &&
      s !== "ending" &&
      contact &&
      h.attention.canGrab &&
      !this.hidden &&
      distance < 0.79 &&
      this.hideBlend < 0.5
    )
      this.capturePlayer();
    else if (this.hidden && !safe && contact && distance < 1.39) {
      if ((this.unsafe += dt) > 1.45) this.capturePlayer();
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
      (this.pry > 0 || a?.[0] === "chain") &&
      !this.hidden
    ) {
      const prev = this.pry;
      this.pry += dt;
      if (!prev || Math.floor(this.pry * 2) > Math.floor(prev * 2)) {
        this.audio.play("chain", front);
        this.hunter.hear("chain", this.pos);
      }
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
        ? this.story.phone === "ringing"
          ? this.elapsed < this.ringTime
            ? remaining.length
              ? "调查客厅的" + remaining.join("、")
              : ""
            : "楼梯旁的黑电话响了　·　E 接听"
          : this.story.phone === "listening"
            ? ""
            : "调查客厅的" + remaining.join("、")
        : this.s === "hide" && this.pos.y < 1 && this.pos.z < 0
          ? "回二楼躲进主卧床底　·　老钟上弦能引开它，关灯按 C 蹲行"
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
    const hush =
      this.anomaly.quiet ||
      this.story.phone === "listening" ||
      this.s === "search";
    if (this.chimes > 0 && t >= this.chimeAt) {
      this.chimes--;
      this.chimeAt += 1.17;
      this.audio.play("chime", v(-1.93, 1.68, -0.83));
      this.hunter.hear("clock", v(-1.86, 0, -0.24));
    }
    if (!hush && every(1.8)) this.audio.play("drip", v(-0.55, 1, -4.42));
    if (
      !hush &&
      !this.hunter.root.visible &&
      every(23.4) &&
      this.pos.y < 1 &&
      this.s !== "yard"
    )
      this.audio.foley("floor-creak", v(2.64, H, 1.26), 0.64);
    if (this.story.phone === "ringing" && t > this.ringTime && !this.audio.ring)
      this.audio.foley("rotary-ring", rotaryPosition, 0.54, true);
    const back =
      camera
        .getWorldDirection(v())
        .dot(this.details.rocker.position.clone().sub(camera.position)) < 0;
    if (
      this.details.update(
        t,
        dt,
        this.story.phone === "listening",
        !hush &&
          !this.hunter.root.visible &&
          this.s !== "yard" &&
          back &&
          this.pos.y < 1.4,
      )
    )
      this.audio.foley("floor-creak", this.details.rocker.position, 0.7);
    if (!hush && this.clock && every(1))
      this.audio.play("tick", v(-1.93, 1.64, -1), 0.54);
    if (this.fear > 0.13 && (this.heart -= dt) <= 0) {
      this.audio.play(
        "beat",
        undefined,
        this.breathHeld ? 0.12 : 0.24 + 0.54 * this.fear,
      );
      this.heart = 1.05 - 0.52 * this.fear;
    }
    if (
      (this.stamina < 0.67 || this.fear > 0.45) &&
      !this.breathHeld &&
      (this.pant -= dt) <= 0
    ) {
      this.audio.play("breath", undefined, 0.47 + 0.72 * this.fear);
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
    if (this.killTime >= 0) {
      this.killShot(dt);
      return;
    }
    if (this.s === "ending") {
      this.visitor.root.scale.setScalar(1);
      this.visitor.mirrorPlane.set(v(0, 1, 0), 10);
      const fade = this.finale(this.phaseTime, this.audio, (s, d) =>
        this.say(s, d),
      );
      this.audio.listen(camera.position, camera.getWorldDirection(v()));
      draw(t, dt, false, false, false, 0, 0, fade, 0);
      if (this.phaseTime > 25.9) this.finish(false);
      return;
    }
    const bob = this.view(dt);
    this.audio.listen(camera.position, camera.getWorldDirection(v()));
    this.interactions(dt);
    this.ambience(dt);
    this.pursuit(dt);
    const age = t - this.shootTime;
    const burst = this.capture ? 1 : clamp(1 - age / 0.16);
    if (!burst) this.visitor.root.visible = false;
    this.telephone(dt);
    const yard = this.s === "yard" || this.pos.z > 5;
    this.street(t, yard);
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
      this.hunter.root.visible &&
        this.hunter.line &&
        camera
          .getWorldDirection(v())
          .dot(this.hunter.p.clone().sub(this.pos).normalize()) > 0.42
        ? this.hunter.p.distanceTo(this.pos)
        : Infinity,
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
