import * as T from "three";
import {
  PI,
  v,
  box,
  oval,
  group,
  face,
  ring,
  rod,
  cord,
  mesh,
  lamp,
  solid,
  tex,
  painted,
  lower,
  upper,
  world,
  block,
  rand,
  type Mats,
} from "./model";
import { furniture } from "./assets";
import { H, clamp } from "./rules";
export const rotaryPosition = v(3.49, 1.07, 1.17);
const grime = new Map<string, T.MeshBasicMaterial>();
export function stain(
  x: number,
  y: number,
  z: number,
  size: number,
  angle = 0,
  blood = false,
  parent = world,
) {
  const name = blood ? "handprint-decal" : "grime-decal";
  if (!grime.has(name))
    grime.set(
      name,
      new T.MeshBasicMaterial({
        map: tex(name),
        color: blood ? 0xdb5341 : 0x231b1a,
        transparent: true,
        depthWrite: false,
        opacity: blood ? 0.93 : 0.66,
      }),
    );
  const o = face(grime.get(name)!, x, y, z, size, size, parent, angle);
  o.rotation.z = (rand() - 0.5) * 0.4;
  return o;
}
let shade: T.MeshBasicMaterial | undefined;
export function shadow(
  x: number,
  y: number,
  z: number,
  width: number,
  depth: number,
  parent = lower,
) {
  if (!shade)
    shade = new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      map: painted(96, 96, (c) => {
        const gradient = c.createRadialGradient(48, 48, 5, 48, 48, 48);
        gradient.addColorStop(0, "rgba(1,0,0,.91)");
        gradient.addColorStop(0.48, "rgba(1,0,0,.58)");
        gradient.addColorStop(1, "transparent");
        c.fillStyle = gradient;
        c.fillRect(0, 0, 96, 96);
      }),
    });
  const mark = face(shade, x, y, z, width, depth, parent);
  mark.rotation.x = -PI / 2;
  return mark;
}
export function shaft(
  x: number,
  y: number,
  z: number,
  length: number,
  width: number,
  yaw: number,
) {
  const g = group(x, y, z, world);
  g.rotation.y = yaw;
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 p; void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 p;void main(){float s=sin(3.14159*p.x);
 gl_FragColor=vec4(.1,.23,.46,.158*s*s*pow(p.y,1.7)*(1.-smoothstep(.9,1.,p.y)));}`,
  });
  const o = face(mat, 0, -length * 0.21, length * 0.45, width, length, g);
  o.rotation.x = -1.13;
}
function telephone(m: Mats) {
  const bakelite = solid(0x13100f, 0.24),
    rim = solid(0x352d24, 0.33, 0.55);
  const a = group(3.49, 0.886, 1.17, lower);
  a.rotation.y = -PI / 2 + 0.34;
  box(bakelite, 0, 0.032, 0, 0.362, 0.06, 0.276, a);
  for (const side of [-1, 1])
    rod(
      bakelite,
      v(-0.181, 0.032, side * 0.138),
      v(0.181, 0.032, side * 0.138),
      0.03,
      a,
    );
  const base = rod(
    bakelite,
    v(0, 0.048, 0),
    v(0, 0.181, -0.061),
    0.21,
    a,
    0.168,
    36,
  );
  base.scale.z = 0.71;
  const dial = group(0, 0.156, 0.125, a);
  dial.rotation.x = -0.924;
  rod(rim, v(0, 0, -0.012), v(0, 0, 0.014), 0.112, dial, 0.112, 48);
  ring(m.brass, 0, 0, 0.015, 0.106, 0.005, dial);
  ring(bakelite, 0, 0, 0.016, 0.051, 0.006, dial);
  const label = new T.MeshStandardMaterial({
    map: painted(256, 256, (c) => {
      c.fillStyle = "#d4c19d";
      c.fillRect(0, 0, 256, 256);
      c.textAlign = "center";
      c.fillStyle = "#362d20";
      c.font = "bold 32px serif";
      c.fillText("電話番号", 128, 104);
      c.fillText("03-0217", 128, 155);
    }),
  });
  mesh(new T.CircleGeometry(0.045, 32), label, 0, 0, 0.017, dial);
  for (let i = 0; i < 10; i++) {
    const t = i * 0.527 + 0.21,
      x = Math.cos(t) * 0.08,
      y = Math.sin(t) * 0.08;
    ring(m.brass, x, y, 0.018, 0.015, 0.002, dial);
    mesh(new T.CircleGeometry(0.014, 12), m.black, x, y, 0.017, dial);
  }
  box(m.brass, 0.068, -0.059, 0.027, 0.036, 0.013, 0.018, dial).rotation.z =
    -0.56;
  const handle = group(3.595, 1.145, 1.136);
  handle.rotation.y = a.rotation.y;
  cord(
    bakelite,
    [
      v(-0.216, -0.024, 0),
      v(-0.146, 0.011, 0),
      v(0, 0.028, 0),
      v(0.146, 0.011, 0),
      v(0.216, -0.024, 0),
    ],
    0.033,
    handle,
  );
  for (const s of [-1, 1]) {
    rod(
      bakelite,
      v(0.198 * s, 0, 0),
      v(0.228 * s, -0.088, 0),
      0.042,
      handle,
      0.076,
      26,
    );
    oval(bakelite, 0.228 * s, -0.08, 0, 0.079, 0.033, 0.078, handle);
    box(bakelite, 0.131 * s, -0.027, 0, 0.04, 0.096, 0.048, handle);
  }
  const coils = [];
  for (let i = 0; i < 410; i++) {
    const t = i / 409;
    coils.push(
      v(
        -0.204 - 0.287 * Math.sin(t * 2.67) + 0.013 * Math.cos(t * 237),
        0.242 - 0.407 * Math.sin(t * PI) + 0.012 * Math.sin(t * 237),
        0.15 * t,
      ),
    );
  }
  mesh(
    new T.TubeGeometry(new T.CatmullRomCurve3(coils), 540, 0.005, 5),
    bakelite,
    0,
    0,
    0,
    a,
  );
  // Cut lead dangles against the front edge.
  cord(
    m.black,
    [
      v(0.142, 0.04, 0),
      v(0.218, 0.033, 0.186),
      v(0.256, 0, 0.324),
      v(0.25, -0.28, 0.352),
    ],
    0.006,
    a,
  );
  return handle;
}
function hall(m: Mats) {
  // The west edge of the stair well doubles as the telephone wall.
  box(m.plaster, 3.96, 1.48, 0.661, 0.172, 2.96, 4.04, lower);
  box(m.panel, 3.86, 0.533, 0.66, 0.062, 1.066, 4.04, lower);
  for (const y of [0.11, 1.036, 1.12, 2.83])
    box(m.trim, 3.8, y, 0.66, 0.114, 0.074, 4.04, lower);
  for (const z of [-1.27, 0.62, 2.66])
    box(m.trim, 3.8, 1.5, z, 0.15, 3, 0.13, lower);
  block(3.9, 0.66, 0.18, 4);
  for (const y of [0.17, 0.811, 0.865])
    box(m.wood, 3.51, y, 1.2, 0.56, 0.046, 1.04, lower);
  for (const x of [3.29, 3.74])
    for (const z of [0.743, 1.655])
      rod(m.trim, v(x, 0, z), v(x, 0.83, z), 0.036, lower, 0.051);
  block(3.52, 1.2, 0.56, 1.04);
  box(m.trim, 3.51, 0.719, 1.2, 0.49, 0.15, 0.962, lower);
  box(m.brass, 3.24, 0.719, 1.2, 0.065, 0.036, 0.16, lower);
  const handle = telephone(m);
  const cal = face(
    new T.MeshStandardMaterial({ map: tex("showa-calendar") }),
    3.835,
    1.712,
    -0.051,
    0.59,
    0.884,
    lower,
    -PI / 2,
  );
  cal.rotation.z = -0.045;
  box(m.wood, 3.831, 2.15, -0.068, 0.04, 0.034, 0.65, lower);
  stain(3.855, 1.41, 1.44, 1.36, -PI / 2);
  stain(3.85, 2.39, -0.33, 0.84, -PI / 2);
  const pendant = group(2.734, 2.96, 0.463);
  rod(m.black, v(), v(0, -0.62, 0), 0.009, pendant);
  rod(m.iron, v(0, -0.65, 0), v(0, -0.55, 0), 0.058, pendant, 0.032);
  rod(m.dark, v(0, -0.727, 0), v(0, -0.61, 0), 0.232, pendant, 0.047, 36);
  ring(m.iron, 0, -0.727, 0, 0.232, 0.014, pendant).rotation.x = PI / 2;
  const filament = new T.MeshBasicMaterial({ color: 0xffdda1 });
  oval(filament, 0, -0.775, 0, 0.061, 0.085, 0.061, pendant).castShadow = false;
  const bulb = lamp(0xff8d3a, 4.1, 0, -0.86, 0, 5.6, pendant);
  // Genkan. Two pairs of boots, one cleaner and one caked in mud.
  box(m.tile, 0, -0.176, 4.203, 3.07, 0.095, 1.51, lower);
  box(m.trim, 0, -0.05, 3.46, 3.16, 0.16, 0.166, lower);
  box(m.wood, 0, 0.026, 3.41, 3.16, 0.035, 0.145, lower);
  for (const s of [-1, 1])
    box(m.trim, s * 1.52, -0.04, 4.19, 0.098, 0.16, 1.57, lower);
  furniture("rubber-boots", 0.36, 0.95, -0.121, 4.13, -0.71);
  box(m.trim, 2.32, 0.56, 4.53, 1.35, 1.1, 0.57, lower);
  block(2.32, 4.53, 1.35, 0.57);
  for (let j = 0; j < 16; j++)
    box(m.wood, 1.71 + j * 0.081, 0.566, 4.223, 0.064, 0.886, 0.04, lower);
  box(m.wood, 2.32, 1.11, 4.53, 1.47, 0.07, 0.68, lower);
  furniture("wooden-lantern", 0.55, 2.04, 1.15, 4.42, -0.43);
  const flame = lamp(0xffa54e, 1.45, 2.06, 1.38, 4.218, 3.7);
  oval(filament, 2.044, 1.36, 4.41, 0.033, 0.088, 0.033, lower);
  rod(
    m.iron,
    v(-1.18, -0.118, 4.38),
    v(-1.18, 0.32, 4.38),
    0.134,
    lower,
    0.149,
    24,
  );
  for (const y of [0.06, 0.32])
    ring(m.brass, -1.18, y, 4.38, 0.146, 0.013, lower).rotation.x = PI * 0.5;
  cord(
    m.black,
    [
      v(-1.18, 0.18, 4.38),
      v(-1.29, 0.89, 4.46),
      v(-1.35, 0.96, 4.44),
      v(-1.42, 0.86, 4.44),
    ],
    0.021,
    lower,
  );
  return { bulb, handle, pendant, flame, filament };
}
function washitsu(m: Mats) {
  box(m.tatami, -3.638, 0.017, 1.815, 4.48, 0.044, 6.112, lower);
  for (let i = 0; i <= 5; i++)
    box(m.dark, -5.83 + i * 0.879, 0.041, 1.815, 0.026, 0.009, 6.11, lower);
  for (let i = 0; i < 4; i++) {
    const panel = group(-5.69, 1.37, -0.475 + i * 1.478, lower);
    panel.rotation.y = PI / 2;
    m.shoji.alphaTest = 0.41;
    m.shoji.emissiveMap = tex("shoji-torn");
    m.shoji.emissive.set(0x739bbb);
    m.shoji.emissiveIntensity = 0.77;
    box(
      new T.MeshBasicMaterial({ color: 0x96c8ee }),
      0,
      0,
      -0.074,
      1.49,
      2.6,
      0.032,
      panel,
    );
    face(m.shoji, 0, 0, 0, 1.46, 2.55, panel);
    for (let j = -2; j <= 2; j++)
      box(m.trim, j * 0.364, 0, 0.015, 0.032, 2.63, 0.041, panel);
    for (let j = -3; j <= 3; j++)
      box(m.trim, 0, j * 0.364, 0.015, 1.46, 0.029, 0.041, panel);
    shaft(-5.64, 2.17, -0.55 + i * 1.48, 4.3, 0.68, PI / 2);
  }
  lamp(0x3c6288, 7.2, -5.34, 1.8, 1.74, 5.8);
  // Built-in tokonoma beneath a heavy lintel.
  box(m.trim, -4.66, 0.118, -0.784, 1.98, 0.173, 0.884, lower);
  box(m.wood, -4.66, 0.214, -0.784, 1.99, 0.052, 0.912, lower);
  block(-4.66, -0.784, 1.98, 0.91);
  box(m.trim, -4.66, 2.59, -0.39, 2, 0.31, 0.17, lower);
  for (const x of [-5.59, -3.67])
    box(m.trim, x, 1.38, -0.4, 0.115, 2.61, 0.114, lower);
  face(
    new T.MeshStandardMaterial({ map: tex("kakejiku-scroll") }),
    -4.126,
    1.47,
    -1.068,
    0.703,
    1.405,
    lower,
  );
  for (const y of [0.76, 2.18])
    rod(m.dark, v(-4.52, y, -1.06), v(-3.734, y, -1.06), 0.025, lower);
  const altar = furniture("butsudan-cabinet", 1.45, -5.01, 0.24, -0.804);
  altar.scale.x = 1.27;
  for (const s of [-1, 1]) {
    const door = altar.getObjectByName(
      "chinese_cabinet_door_0" + (s === 1 ? "2" : "1"),
    );
    if (door) door.rotation.y = s * 1.28;
  }
  const lacquer = solid(0x150d0b, 0.27);
  for (const s of [-1, 0, 1]) {
    const x = -5.01 + s * 0.158;
    box(lacquer, x, 1.18, -0.749, 0.119, 0.324, 0.043, lower);
    box(m.brass, x, 1.366, -0.741, 0.137, 0.041, 0.065, lower);
    box(m.brass, x, 1.191, -0.717, 0.012, 0.211, 0.006, lower);
  }
  const ember = new T.MeshBasicMaterial({ color: 0xff4719 });
  for (const s of [-1, 1]) {
    const x = -5.01 + s * 0.318;
    rod(m.brass, v(x, 0.983, -0.567), v(x, 1.15, -0.567), 0.046, lower, 0.026);
    oval(ember, x, 1.194, -0.567, 0.036, 0.068, 0.036, lower);
  }
  const red = lamp(0xc81a10, 1.09, -5.01, 1.27, -0.496, 2.94);
  oval(m.brass, -5, 0.341, -0.367, 0.132, 0.102, 0.114, lower);
  ring(m.brass, -5, 0.407, -0.367, 0.115, 0.012, lower).rotation.x = PI / 2;
  for (let i = -1; i <= 1; i++)
    rod(
      m.trim,
      v(-5, 0.41, -0.36),
      v(-5 + 0.038 * i, 0.688, -0.367),
      0.004,
      lower,
    );
  const geo = new T.BufferGeometry(),
    pos = new T.BufferAttribute(new Float32Array(3 * 104), 3);
  geo.setAttribute("position", pos);
  const smoke = new T.Points(
    geo,
    new T.PointsMaterial({
      transparent: true,
      depthWrite: false,
      color: 0xa4bcd0,
      opacity: 0.049,
      size: 0.104,
      map: painted(32, 32, (c) => {
        const g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
        g.addColorStop(0, "white");
        g.addColorStop(1, "transparent");
        c.fillStyle = g;
        c.fillRect(0, 0, 32, 32);
      }),
    }),
  );
  group(-5, 0.69, -0.37).add(smoke);
  smoke.frustumCulled = false;
  const rocker = furniture("rocking-chair", 1.02, -4.76, 0.046, 3.997, 2.38);
  block(-4.76, 3.997, 0.78, 0.85);
  for (const z of [3.12, 4.25]) {
    const g = group(-1.41, 1.26, z, lower);
    g.rotation.y = -PI / 2;
    box(m.fusuma, 0, 0, 0, 1.167, 2.46, 0.076, g);
    for (const s of [-1, 1])
      box(m.trim, s * 0.565, 0, 0, 0.043, 2.46, 0.108, g);
  }
  block(-1.41, 3.68, 0.12, 2.33);
  box(m.trim, -1.41, 2.54, 1.83, 0.13, 0.18, 6.12, lower);
  box(m.wood, -1.41, 0.044, 1.83, 0.128, 0.078, 6.12, lower);
  return { red, rocker, pos };
}
export function showa(m: Mats) {
  const { red, rocker, pos } = washitsu(m),
    hallway = hall(m);
  for (const x of [3.29, 3.74])
    for (const z of [0.743, 1.655]) shadow(x, 0.006, z, 0.38, 0.46);
  for (const x of [-4.73, -2.49]) shadow(x, H + 0.006, 2.49, 0.64, 0.72, upper);
  for (const z of [-1.16, 3.37]) shadow(1.2, 0.004, z, 7.14, 0.46);
  shadow(2, 0.006, -0.88, 2.71, 1.33);
  shadow(0.07, H + 0.007, 2.49, 2.64, 1.49, upper);
  shadow(2.63, H + 0.007, 3.21, 3.13, 1.91, upper);
  shadow(3.62, 0.005, 1.2, 1.51, 1.87);
  shadow(2.32, 0.007, 4.53, 2.67, 1.53);
  shadow(-4, 0.045, 1.77, 2.8, 3.72);
  shadow(-1.92, 0.049, -0.84, 1.43, 1.28);
  shadow(-4.63, 0.048, -0.79, 3.18, 1.95);
  shadow(-4.76, 0.045, 3.997, 1.5, 1.6);
  shadow(0.94, -0.123, 4.12, 1.36, 1.17);
  shadow(-3.61, H + 0.005, 3.42, 3.94, 4.8, upper);

  for (const z of [-4.68, -2.96]) shadow(0, H + 0.007, z, 17, 0.79, upper);
  for (const x of [-5.48, 3.44]) shadow(x, 0.048, 1.37, 1.24, 8.5);
  const { bulb, flame, filament, pendant, handle } = hallway;
  let creakAt = 0,
    rock = 0;
  return {
    rocker,
    update(t: number, dt: number, call: boolean, back: boolean) {
      pendant.rotation.z = 0.085 * Math.sin(t * 1.86);
      pendant.rotation.x = 0.034 * Math.sin(t * 1.4);
      const power =
        Math.sin(t * 1.06) > 0.912 && Math.cos(t * 34) > 0.26 ? 0.075 : 1;
      filament.color.setScalar(power * 1.2);
      filament.color.b *= 0.44;
      bulb.intensity = power * (4.35 + 0.29 * Math.sin(t * 13));
      flame.intensity = 1.52 + 0.11 * Math.sin(35 * t);
      red.intensity = 1.13 + 0.078 * Math.cos(t * 33);
      handle.visible = !call;
      for (let i = 0; i < pos.count; i++) {
        const h = (t * 0.23 + i / pos.count) % 1;
        pos.setXYZ(
          i,
          0.062 * Math.sin(7 * h + 2 * t) * h + 0.012 * Math.cos(i),
          h,
          0.022 * Math.cos(i + 4 * h),
        );
      }
      pos.needsUpdate = true;
      const start = back && t > creakAt;
      if (start) {
        creakAt = t + 14;
        rock = t;
      }
      rocker.rotation.x =
        0.127 * Math.sin((t - rock) * 4) * Math.exp(-0.36 * (t - rock));
      return start;
    },
  };
}
