import type { Pos } from "./rules";
type Voice =
  | "camera-gasp"
  | "rotary-call"
  | "bind"
  | "dont-look"
  | "ending"
  | "find"
  | "phone-msg"
  | "under-bed"
  | "wait"
  | "window-shut";
const subtitles: Record<Voice, string> = {
  "camera-gasp": "刚刚……那里有人！",
  "phone-msg": "「高桥……唐泽不见了……别推开二楼那扇贴符的门……快走！」",
  "rotary-call":
    "「别开二楼的门……爸爸手里还拿着绳子……\n他已经站在楼梯口看着你了……」",
  bind: "「别跑啊……把你绑在这里……」",
  "under-bed": "「呼吸声……藏在床底下吗……\n我看见你的眼睛了……」",
  "dont-look": "「嘘……别回头……他在你后面……」",
  find: "「你……是在找我吗……」",
  "window-shut": "不可能！这扇窗刚才明明是我自己撬开的！",
  wait: "「我……一直……在等你……」",
  ending: "三个人去，只有我一个人回来。\n可我……真的逃出来了吗？",
};
type Foley = "rotary-ring" | "floor-creak" | "door-slide" | "sting-scare";
type Sound =
  | "chime"
  | "step"
  | "creak"
  | "ghost"
  | "rasp"
  | "chain"
  | "snap"
  | "thump"
  | "glass"
  | "camera"
  | "click"
  | "tick"
  | "drip"
  | "beat"
  | "breath"
  | "cloth"
  | "door"
  | "wind";
export class AudioField {
  ctx = new AudioContext();
  master = this.ctx.createGain();
  compressor = this.ctx.createDynamicsCompressor();
  effects = this.ctx.createGain();
  sources = new Set<AudioScheduledSourceNode>();
  noise = this.ctx.createBuffer(
    1,
    this.ctx.sampleRate * 2,
    this.ctx.sampleRate,
  );
  clips = new Map<string, AudioBuffer>();
  rain = this.ctx.createBiquadFilter();
  lastVoice = 0;
  queue: {
    source: AudioBufferSourceNode;
    at: number;
    end: number;
    text: string;
  }[] = [];
  caption = (text: string, duration: number) => {};
  ring?: AudioBufferSourceNode;
  nextSting = 0;
  constructor() {
    const c = this.ctx;
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const compressor = this.compressor;
    compressor.threshold.value = -16;
    compressor.knee.value = 12;
    compressor.ratio.value = 5;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.23;
    this.effects.connect(this.master);
    this.master.gain.value = 0.69;
    this.master.connect(compressor).connect(c.destination);
  }
  async load() {
    const names = [
      ...Object.keys(subtitles).map((v) => "vo-" + v),
      "sfx-rotary-ring",
      "sfx-floor-creak",
      "sfx-door-slide",
      "sfx-sting-scare",
      "amb-night-rain",
    ];
    await Promise.all(
      names.map(async (name) => {
        const res = await fetch("./audio/" + name + ".mp3");
        if (!res.ok) throw Error(name);
        this.clips.set(
          name,
          await this.ctx.decodeAudioData(await res.arrayBuffer()),
        );
      }),
    );
  }
  start() {
    void this.ctx.resume();
    const rain = this.ctx.createBufferSource();
    rain.buffer = this.clips.get("amb-night-rain")!;
    rain.loop = true;
    this.rain.type = "lowpass";
    const level = this.ctx.createGain();
    level.gain.value = 0.32;
    rain.connect(this.rain).connect(level).connect(this.effects);
    rain.start();

    for (const f of [39, 41, 53]) {
      const o = this.ctx.createOscillator(),
        g = this.ctx.createGain();
      o.frequency.value = f;
      g.gain.value = 0.021;
      o.connect(g).connect(this.effects);
      o.start();
    }
    const hum = this.ctx.createOscillator(),
      g = this.ctx.createGain();
    hum.frequency.value = 106;
    g.gain.value = 0.014;
    hum.connect(g).connect(this.pan({ x: -5, y: 1, z: -2 }));
    hum.start();
  }
  listen(p: Pos, d: Pos) {
    const now = this.ctx.currentTime;
    this.rain.frequency.setTargetAtTime(
      Math.max(Math.abs(p.x), Math.abs(p.z)) > 6
        ? 9400
        : Math.abs(p.z) > 3.7
          ? 4100
          : 1050,
      now,
      0.32,
    );
    for (const clip of this.queue)
      if (clip.at <= now && clip.text) {
        this.caption(clip.text, Math.max(0.8, clip.end - now));
        clip.text = "";
      }
    while (this.queue.length && this.queue[0].end < now) this.queue.shift();
    const l = this.ctx.listener;
    l.positionX.value = p.x;
    l.positionY.value = p.y;
    l.positionZ.value = p.z;
    l.forwardX.value = d.x;
    l.forwardY.value = d.y;
    l.forwardZ.value = d.z;
  }
  private track(source: AudioScheduledSourceNode) {
    this.sources.add(source);
    source.onended = () => this.sources.delete(source);
  }
  pan(p?: Pos, voice = false, muffled = false) {
    const dest = voice ? this.master : this.effects;
    if (!p) return dest;
    const node = this.ctx.createPanner();
    node.panningModel = "HRTF";
    node.refDistance = 1.63;
    node.rolloffFactor = 0.76;
    node.positionX.value = p.x;
    node.positionY.value = p.y;
    node.positionZ.value = p.z;
    if (muffled) {
      const filter = this.ctx.createBiquadFilter();
      filter.frequency.value = 485;
      filter.Q.value = 0.35;
      const gain = this.ctx.createGain();
      gain.gain.value = 0.61;
      node.connect(filter).connect(gain).connect(dest);
    } else node.connect(dest);
    return node;
  }
  foley(name: Foley, p?: Pos, vol = 1, loop = false) {
    const c = this.ctx,
      src = c.createBufferSource(),
      level = c.createGain();
    src.buffer = this.clips.get("sfx-" + name)!;
    this.track(src);
    src.loop = loop;
    level.gain.value = vol * (name === "sting-scare" ? 0.57 : 1);
    src.connect(level).connect(this.pan(p));
    src.start();
    if (loop) this.ring = src;
    return src;
  }
  sting() {
    if (this.ctx.currentTime < this.nextSting) return;
    this.nextSting = this.ctx.currentTime + 1.6;
    this.foley("sting-scare");
  }
  reset() {
    for (const source of this.sources) source.stop();
    this.sources.clear();
    this.ring = undefined;
    this.nextSting = 0;
    this.silence();
  }
  silence() {
    const gain = this.effects.gain;
    gain.cancelScheduledValues(this.ctx.currentTime);
    gain.setTargetAtTime(1, this.ctx.currentTime, 0.08);
    this.queue.forEach((q) => q.source.stop());
    this.queue = [];
    this.lastVoice = 0;
  }
  voice(name: Voice, p: Pos, end?: Pos) {
    const c = this.ctx,
      src = c.createBufferSource(),
      pan = this.pan(p, true) as PannerNode;
    if (name === "rotary-call" || name === "under-bed") this.silence();
    this.track(src);
    src.buffer = this.clips.get("vo-" + name)!;
    const at = Math.max(c.currentTime, this.lastVoice);
    this.lastVoice = at + src.buffer.duration + 0.12;
    const gain = this.effects.gain;
    gain.setTargetAtTime(0.51, at, 0.055);
    gain.setTargetAtTime(1, this.lastVoice, 0.24);
    pan.refDistance = 3.6;
    pan.rolloffFactor = 0.55;
    this.queue.push({
      source: src,
      at,
      end: this.lastVoice,
      text: subtitles[name],
    });
    if (end) {
      const t = at + src.buffer.duration * 0.84;
      pan.positionX.setValueAtTime(p.x, at);
      pan.positionY.setValueAtTime(p.y, at);
      pan.positionZ.setValueAtTime(p.z, at);
      pan.positionX.linearRampToValueAtTime(end.x, t);
      pan.positionY.linearRampToValueAtTime(end.y, t);
      pan.positionZ.linearRampToValueAtTime(end.z, t);
    }
    src.connect(pan);
    src.start(at);
    return this.lastVoice;
  }
  play(name: Sound, p?: Pos, volume = 1, muffled = false) {
    const c = this.ctx,
      dest = this.pan(p, false, muffled),
      track = (s: AudioScheduledSourceNode) => this.track(s),
      now = c.currentTime;
    function envelope(
      node: AudioNode,
      t: number,
      len: number,
      amp: number,
      attack = 0.01,
    ) {
      const g = c.createGain();
      node.connect(g).connect(dest);
      g.gain.setValueAtTime(0.00001, t);
      g.gain.exponentialRampToValueAtTime(amp * volume, t + attack);
      g.gain.exponentialRampToValueAtTime(0.00001, t + len);
    }
    function tone(
      f: number,
      to: number,
      len: number,
      amp: number,
      delay = 0,
      wave: OscillatorType = "sine",
      attack = 0.008,
    ) {
      const o = c.createOscillator(),
        t = now + delay;
      o.type = wave;
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(to, t + len);
      envelope(o, t, len, amp, attack);
      track(o);
      o.start(t);
      o.stop(t + len);
    }
    const noise = (
      f: number,
      len: number,
      amp: number,
      delay = 0,
      attack = 0.009,
      q = 0.75,
    ) => {
      const src = c.createBufferSource(),
        filter = c.createBiquadFilter(),
        t = now + delay;
      src.buffer = this.noise;
      src.loop = true;
      filter.type = "bandpass";
      filter.frequency.value = f;
      filter.Q.value = q;
      src.connect(filter);
      envelope(filter, t, len, amp, attack);
      track(src);
      src.start(t, Math.random());
      src.stop(t + len);
    };
    const r = Math.random();
    switch (name) {
      case "chime":
        for (const [f, g] of [
          [216, 0.14],
          [433, 0.09],
          [571, 0.071],
          [927, 0.043],
          [1314, 0.023],
        ]) {
          tone(f, f * 0.996, 2.68, g, 0.02);
        }
        noise(590, 0.24, 0.12);
        break;
      case "creak":
      case "door":
        for (let i = 0; i < 6; i++)
          tone(
            156 + 53 * r + i * 5,
            410 - i * 18,
            0.29 + r * 0.34,
            0.026,
            i * 0.026,
            "triangle",
            0.07,
          );
        noise(522, 0.86, 0.19);
        break;
      case "rasp":
        // A short wet intake of breath and the scrape of a sleeve.
        noise(415 + r * 83, 1.4, 0.41, 0, 0.23, 0.17);
        noise(1120, 1.9, 0.32, 0.037, 0.15, 0.146);
        noise(3016, 0.63, 0.26, 0.06, 0.045, 0.21);
        tone(85 + r * 13, 137, 0.31, 0.063, 0.08, "triangle", 0.149);
        break;
      case "ghost":
        noise(544, 0.95, 0.29, 0, 0.28);
        noise(1430, 0.29, 0.18, 0.07, 0.028);
        tone(87, 36, 0.69, 0.33, 0.16);
        noise(126, 0.59, 0.8, 0.18);
        break;
      case "step":
        noise(143, 0.33, 0.51);
        noise(960 + r * 440, 0.31, 0.076, 0.056);
        tone(92 + r * 24, 46, 0.24, 0.13);
        break;
      case "snap":
      case "chain":
        for (let i = 0; i < 12; i++) {
          const f = 528 + Math.random() * 3700;
          tone(f, f * 0.94, 0.29 + r * 0.51, 0.034, i * 0.022);
        }
        noise(2380, 0.5, 0.33);
        if (name === "snap") tone(156, 32, 1.6, 0.54);
        break;
      case "thump":
        tone(142, 33, 1.1, 0.52);
        noise(191, 0.8, 1.3);
        noise(950, 0.42, 0.28);
        break;
      case "glass":
        for (let i = 0; i < 32; i++) {
          const f = 1632 + Math.random() * 4647;
          tone(f, f, 0.25 + r * 0.41, 0.052, Math.random() * 0.68);
        }
        noise(3350, 0.91, 0.34);
        break;
      case "camera":
        noise(1600, 0.13, 0.46);
        noise(740, 0.19, 0.38, 0.099);
        tone(1800, 6800, 4.5, 0.012, 0.14, "sine", 1.24);
        tone(3450, 3450, 0.12, 0.025, 4.5);
        break;
      case "tick":
        tone(885 + r * 160, 631, 0.068, 0.086);
        noise(1800, 0.07, 0.14);
        break;
      case "click":
        noise(1230, 0.16, 0.43);
        tone(714, 170, 0.22, 0.14, 0.085);
        noise(3333, 0.1, 0.36, 0.09);
        break;
      case "drip":
        tone(571, 1488, 0.22, 0.096);
        tone(1220, 1610, 0.2, 0.051, 0.05);
        break;
      case "beat":
        tone(84, 38, 0.46, 0.35);
        tone(66, 41, 0.32, 0.21, 0.19);
        break;
      case "breath":
        noise(783, 1.11, 0.21, 0, 0.34, 1.75);
        noise(495, 1.37, 0.19, 0.56, 0.26, 1.9);
        break;
      case "cloth":
        noise(1710, 0.61, 0.16, 0, 0.09);
        break;
      case "wind":
        noise(240, 5.3, 0.12, 0, 1.65);
        noise(738, 4, 0.023, 1, 1.2);
        break;
    }
  }
}
