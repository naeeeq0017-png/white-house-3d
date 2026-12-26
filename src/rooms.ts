import * as T from "three";
import {
  PI,
  rand,
  group,
  box,
  rod,
  ring,
  face,
  oval,
  block,
  v,
  lamp,
  world,
  upper,
  lower,
  tex,
  painted,
  solid,
  cord,
  type Mats,
} from "./model";
import { H } from "./rules";
function table(
  m: Mats,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h = 0.8,
) {
  const a = group(x, y, z, y ? upper : lower);
  block(x, z, w, d, y ? 1 : 0);
  box(m.wood, 0, h, 0, w, 0.082, d, a);
  box(m.trim, 0, h - 0.098, 0, w - 0.13, 0.16, d - 0.13, a);
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      const px = s * (w / 2 - 0.104),
        pz = t * (d / 2 - 0.104);
      rod(m.trim, v(px, 0, pz), v(px, h, pz), 0.043, a, 0.064);
      for (const f of [0.12, 0.65])
        oval(m.wood, px, f * h, pz, 0.073, 0.064, 0.073, a);
    }
  return a;
}
const print = (map: T.Texture) =>
  new T.MeshStandardMaterial({ map, roughness: 0.56 });
const flat = (map: T.Texture) =>
  new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
function documents(m: Mats) {
  const note = print(
    painted(384, 512, (c) => {
      c.fillStyle = "#bba787";
      c.fillRect(0, 0, 384, 512);
      c.fillStyle = "#49382e";
      c.font = "17px KaiTi,serif";
      const text =
        "再也不要推開那扇門白色的房子沒有出口她們還在樓下等我這是最後一次實驗";
      for (let i = 0; i < 14; i++)
        for (let j = 0; j < 8 + rand() * 17; j++)
          c.fillText(
            text[Math.floor(rand() * text.length)],
            342 - i * 24,
            40 + j * 18,
          );
      c.fillStyle = "#6d291c";
      c.fillRect(38, 401, 36, 38);
    }),
  );
  const child = print(
    painted(512, 368, (c) => {
      c.fillStyle = "#cec19c";
      c.fillRect(0, 0, 512, 368);
      c.lineWidth = 6;
      for (let i = 0; i < 4; i++) {
        const x = 64 + i * 82,
          y = 108 + i * 19;
        c.strokeStyle = ["#382d25", "#923d28", "#415669", "#923d28"][i];
        c.beginPath();
        c.arc(x, y, 32, 0, PI * 2);
        c.moveTo(x, y + 32);
        c.lineTo(x, 266);
        c.lineTo(x - 22, 326);
        c.moveTo(x, 266);
        c.lineTo(x + 18, 328);
        c.moveTo(x - 42, y + 48);
        c.lineTo(x + 42, y + 66);
        c.stroke();
      }
      c.strokeStyle = "#312520";
      c.strokeRect(352, 35, 124, 186);
      for (let i = 0; i < 55; i++) {
        c.beginPath();
        c.moveTo(386 + rand() * 52, 60 + rand() * 32);
        c.lineTo(380 + rand() * 67, 215);
        c.stroke();
      }
      c.fillStyle = "#d6cdba";
      c.fillRect(400, 101, 6, 7);
      c.fillRect(422, 101, 6, 7);
    }),
  );
  for (let i = 0; i < 18; i++) {
    const a = face(
      note,
      1.86 + rand() * 1.53,
      H + 0.845 + i * 0.002,
      2.92 + rand() * 0.52,
      0.32,
      0.43,
      upper,
    );
    a.rotation.order = "YXZ";
    a.rotation.x = -PI * 0.5;
    a.rotation.y = rand() * 2.2;
  }
  for (let i = 0; i < 5; i++) {
    const a = face(
      child,
      -0.55 + rand() * 1.13,
      H + 0.01,
      rand() * 3.5,
      0.48,
      0.35,
      upper,
    );
    a.rotation.x = -PI * 0.5;
    a.rotation.z = rand() * 5;
  }
  face(child, -0.976, H + 1.38, 1.42, 0.85, 0.61, upper, PI / 2).rotation.z =
    0.09;
}
function chair(m: Mats, x: number, y: number, z: number, back = true) {
  const a = group(x, y + 0.244, z, y ? upper : lower);
  a.rotation.z = 1.54;
  a.rotation.y = -0.53;
  box(m.wood, 0, 0.49, 0, 0.48, 0.062, 0.48, a);
  for (const s of [-1, 1])
    for (const t of [-1, 1])
      box(
        m.trim,
        s * 0.19,
        back && t === 1 ? 0.48 : 0.24,
        t * 0.19,
        0.055,
        back && t === 1 ? 0.96 : 0.48,
        0.055,
        a,
      );
  if (back)
    for (const h of [0.74, 0.91])
      box(m.wood, 0, h, 0.19, 0.48, 0.083, 0.043, a);
  block(x - 0.4, z - 0.2, back ? 1 : 0.54, 0.6, y ? 1 : 0);
}
function kitchen(m: Mats) {
  const steel = solid(0x7e8381, 0.37, 0.56);
  box(m.paint, 0.67, 0.44, -4.44, 4.82, 0.88, 0.8, lower);
  block(0.67, -4.44, 4.82, 0.8);
  for (let i = 0; i < 7; i++) {
    box(m.cloth, -1.39 + i * 0.682, 0.48, -4, 0.63, 0.72, 0.054, lower);
    box(m.iron, -1.39 + i * 0.682, 0.716, -3.956, 0.24, 0.034, 0.06, lower);
  }
  box(m.trim, 0.67, 0.92, -4.44, 4.96, 0.083, 0.91, lower);
  box(steel, -0.56, 0.967, -4.44, 1.23, 0.05, 0.73, lower);
  box(m.dark, -0.56, 0.996, -4.44, 1.1, 0.024, 0.61, lower);
  cord(
    steel,
    [
      v(-0.55, 1, -4.79),
      v(-0.55, 1.32, -4.73),
      v(-0.55, 1.34, -4.49),
      v(-0.55, 1.23, -4.42),
    ],
    0.031,
    lower,
  );
  const drop = oval(steel, -0.55, 1.2, -4.42, 0.011, 0.022, 0.011, group());
  for (let i = 0; i < 8; i++) {
    const a = group(
      i < 4 ? 1.33 + rand() : rand() * 2,
      i < 4 ? 0.997 + i * 0.025 : 0.062,
      -(i < 4 ? 4.43 : 3.34 + rand() * 0.5),
      lower,
    );
    oval(m.porcelain, 0, 0, 0, 0.16, 0.03, 0.16, a);
    ring(m.porcelain, 0, 0.012, 0, 0.15, 0.014, a).rotation.x = PI / 2;
    a.rotation.z = i < 4 ? 0 : rand() * 0.3;
  }
  box(m.cloth, -5.33, 1.03, -2.18, 1.02, 2.06, 1.07, lower);
  block(-5.33, -2.18, 1.02, 1.07);
  for (const y of [0.68, 1.7]) {
    box(m.paint, -4.79, y, -2.18, 0.09, y === 0.68 ? 1.31 : 0.66, 1.05, lower);
    box(steel, -4.706, y, -2.59, 0.065, 0.46, 0.052, lower);
  }
  const mud = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.71,
    depthWrite: false,
    map: painted(96, 200, (c) => {
      c.fillStyle = "#130c09";
      for (let i = 0; i < 850; i++) {
        const a = rand() * 2 * PI,
          r = Math.sqrt(rand());
        c.fillRect(
          44 + Math.sin(a) * r * 36,
          52 + Math.cos(a) * r * 48,
          rand() * 6,
          rand() * 6,
        );
        c.fillRect(
          42 + Math.sin(a) * r * 27,
          151 + Math.cos(a) * r * 38,
          rand() * 5,
          rand() * 5,
        );
      }
    }),
  });
  for (let i = 0; i < 12; i++) {
    const stair = i >= 6;
    const p = face(
      mud,
      stair ? 4.87 : -3.4 + i * 0.52,
      stair ? ((i - 5) * H) / 18 + 0.005 : 0.006,
      stair ? 2.53 - (i - 6) / 3 : -3.8 + i * 0.46,
      0.136,
      0.267,
      lower,
    );
    p.position.x += i % 2 ? 0.13 : -0.13;
    p.rotation.x = -PI / 2;
    p.rotation.z = stair ? rand() * 0.24 : 2.25;
  }
  return drop;
}
function clock(m: Mats) {
  const a = group(-1.93, 1.94, -1.06);
  box(m.trim, 0, -0.25, 0, 0.568, 1.15, 0.248, a);
  box(m.dark, 0, -0.42, 0.13, 0.447, 0.67, 0.045, a);
  for (const s of [-1, 1])
    rod(
      m.wood,
      v(s * 0.242, -0.77, 0.137),
      v(s * 0.242, 0.32, 0.137),
      0.036,
      a,
    );
  for (const h of [-0.843, 0.302])
    for (let j = 0; j < 3; j++)
      box(m.wood, 0, h + j * 0.043, 0, 0.61 + 0.037 * j, 0.043, 0.378, a);
  oval(m.trim, 0, 0.41, 0, 0.287, 0.132, 0.136, a);
  const dial = print(
    painted(512, 512, (c) => {
      c.fillStyle = "#d1bb90";
      c.fillRect(0, 0, 512, 512);
      c.translate(256, 256);
      c.fillStyle = "#211913";
      c.textAlign = "center";
      c.font = "bold 45px Georgia";
      for (let i = 0; i < 60; i++) {
        c.rotate(PI / 30);
        c.fillRect(-2, -241, 4, i % 5 ? 10 : 22);
        if (i % 5 === 4)
          c.fillText(
            [
              "I",
              "II",
              "III",
              "IV",
              "V",
              "VI",
              "VII",
              "VIII",
              "IX",
              "X",
              "XI",
              "XII",
            ][Math.floor(i / 5)],
            0,
            -167,
          );
      }
    }),
  );
  rod(dial, v(0, 0, 0.154), v(0, 0, 0.207), 0.248, a, 0.248, 48);
  ring(m.brass, 0, 0, 0.214, 0.248, 0.017, a);
  for (const [h, r] of [
    [0.16, -1.13],
    [0.207, -1.78],
  ]) {
    const hand = group(0, 0, 0.225, a);
    box(m.black, 0, h * 0.43, 0, 0.015, h, 0.01, hand);
    hand.rotation.z = r;
  }
  const pend = group(0, -0.217, 0.173, a);
  box(m.brass, 0, -0.21, 0, 0.02, 0.412, 0.016, pend);
  oval(m.brass, 0, -0.4, 0, 0.112, 0.112, 0.032, pend);
  return { a, pend };
}
function belongings(m: Mats) {
  const phone = group(-3.61, 0.865, 1.21, lower);
  phone.rotation.y = 0.54;
  box(m.iron, 0, 0, 0, 0.108, 0.032, 0.169, phone);
  for (let i = 0; i < 12; i++)
    box(
      m.porcelain,
      (i % 3) * 0.028 - 0.028,
      0.019,
      Math.floor(i / 3) * 0.029 - 0.04,
      0.021,
      0.004,
      0.018,
      phone,
    );
  const lid = group(0, 0.011, -0.084, phone);
  lid.rotation.x = -0.65;
  box(m.dark, 0, 0.083, 0, 0.117, 0.18, 0.022, lid);
  face(
    new T.MeshBasicMaterial({
      map: painted(128, 164, (c) => {
        c.fillStyle = "#82acaa";
        c.fillRect(0, 0, 128, 164);
        c.fillStyle = "#173739";
        c.font = "32px monospace";
        c.fillText("02:17", 14, 94);
        for (let i = 0; i < 9; i++) {
          c.beginPath();
          c.moveTo(40, 60);
          c.lineTo(rand() * 128, rand() * 164);
          c.stroke();
        }
      }),
    }),
    0,
    0.086,
    0.012,
    0.096,
    0.126,
    lid,
  );
  const key = group(2, 0.926, -0.908);
  ring(m.brass, 0, 0, 0, 0.051, 0.011, key);
  box(m.brass, 0.127, 0, 0, 0.166, 0.025, 0.021, key);
  box(m.brass, 0.188, 0.022, 0, 0.034, 0.037, 0.02, key);
  key.rotation.x = PI / 2;
  key.rotation.z = -0.57;
  const bar = group(0.1, H + 0.677, 2.49);
  cord(
    m.iron,
    [
      v(-0.66, 0, 0.02),
      v(-0.62, 0, -0.095),
      v(-0.52, 0, -0.12),
      v(-0.42, 0, 0),
      v(0.46, 0, 0.035),
      v(0.71, 0, -0.034),
    ],
    0.032,
    bar,
  );
  rod(solid(0x592115), v(-0.29, 0, 0.014), v(0.38, 0, 0.034), 0.036, bar);
  box(m.iron, 0.707, 0, -0.034, 0.127, 0.023, 0.076, bar).rotation.y = 0.28;
  return { key, bar };
}
function bedroom(m: Mats) {
  const a = group(-3.61, H, 3.55, upper);
  block(-3.61, 3.55, 2.44, 2.32, 1);
  for (const x of [-1.12, 1.12])
    for (const z of [-1.06, 1.06]) {
      box(m.trim, x, 0.4, z, 0.153, 0.8, 0.153, a);
      oval(m.wood, x, 0.83, z, 0.104, 0.125, 0.104, a);
    }
  box(m.wood, 0, 0.64, 0, 2.41, 0.18, 2.27, a);
  box(m.cloth, 0, 0.864, 0, 2.39, 0.27, 2.3, a);
  box(m.trim, 0, 1.1, 1.07, 2.38, 0.88, 0.128, a);
  for (const x of [-0.55, 0.54])
    oval(m.cloth, x, 1.02, 0.63, 0.55, 0.118, 0.355, a);
  const sheet = m.cloth.clone();
  sheet.side = T.DoubleSide;
  const fabric = face(sheet, 0, 1.005, -1.171, 2.46, 1, a);
  fabric.geometry.dispose();
  fabric.geometry = new T.PlaneGeometry(2.46, 1, 108, 9);
  const pos = fabric.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      u = 0.5 - pos.getY(i);
    const length =
      0.565 +
      0.036 * Math.cos(15 * x) +
      0.01 * Math.sin(31 * x) +
      0.132 * x * x;
    pos.setXYZ(
      i,
      x,
      -length * u,
      0.024 * Math.sin(31 * x) * u - 0.013 * Math.sin(7 * x),
    );
  }
  fabric.geometry.computeVertexNormals();
  lamp(0x9ac2df, 1.66, -4.24, H + 0.35, 2.27, 3.6);
  box(m.trim, -3.52, H + 2.77, 0.1, 4.8, 0.29, 0.32, upper);
  const loop = group(-3.03, H + 2.75, 0.1);
  const hemp = solid(0x866844);
  for (let j = 0; j < 3; j++) {
    const arr = [];
    for (let i = 0; i < 94; i++) {
      const t = i * 0.069,
        r = i < 47 ? 0 : 0.169,
        theta = ((i - 47) * PI * 2) / 46,
        spin = t * 21 + (j * PI * 2) / 3;
      arr.push(
        v(
          Math.sin(theta) * r + 0.013 * Math.sin(spin),
          i < 47 ? -i * 0.022 : -1.034 - 0.258 * (1 - Math.cos(theta)),
          0.013 * Math.cos(spin),
        ),
      );
    }
    cord(hemp, arr, 0.013, loop);
  }
  for (let i = 0; i < 8; i++)
    ring(hemp, 0, -0.89 - i * 0.022, 0, 0.039, 0.014, loop).rotation.x =
      PI * 0.5;
  chair(m, -2.52, H, 0.5, false);
  block(-0.55, 0.45, 0.85, 1.55, 1);
  box(m.dark, -0.94, H + 1.18, 0.45, 0.09, 2.36, 1.5, upper);
  for (const s of [-1, 1]) {
    box(m.wood, -0.55, H + 1.18, 0.45 + s * 0.72, 0.78, 2.36, 0.09, upper);
    box(
      m.trim,
      -0.17,
      H + 1.18,
      0.45 + s * 0.415,
      0.085,
      2.36,
      0.632,
      upper,
    ).rotation.y = s * 0.13;
  }
  box(m.wood, -0.55, H + 2.36, 0.45, 0.86, 0.09, 1.57, upper);
  return loop;
}
function noh(m: Mats) {
  const a = group(1.36, H + 1.68, 1.49);
  oval(m.porcelain, 0, 0, 0, 0.168, 0.235, 0.122, a);
  oval(m.porcelain, 0, -0.028, 0.117, 0.036, 0.065, 0.029, a);
  for (const s of [-1, 1]) {
    oval(m.black, s * 0.068, 0.021, 0.109, 0.039, 0.01, 0.013, a).rotation.z =
      -s * 0.15;
    oval(m.trim, s * 0.074, 0.087, 0.088, 0.045, 0.012, 0.017, a).rotation.z =
      -s * 0.18;
  }
  oval(solid(0x3b0d0b), 0, -0.117, 0.098, 0.046, 0.016, 0.012, a);
  return a;
}
export function rooms(m: Mats) {
  const drop = kitchen(m);
  table(m, -4, 0, 1.77, 1.62, 2.32);
  chair(m, -2.22, 0, 2.2);
  table(m, 2, 0, -0.926, 1.54, 0.54, 0.868);
  const photo = group(-3.78, 1.73, -1.152);
  box(m.trim, 0, 0, 0, 1.978, 1.49, 0.113, photo);
  const image = print(tex("family-portrait"));
  face(image, 0, 0, 0.06, 1.979, 1.49, photo);
  const { a, pend } = clock(m);
  box(m.trim, 2, 1.897, -1.177, 1.51, 1.86, 0.135, lower);
  const mirror = m.ceil.clone();
  mirror.color.set(0x33383a);
  mirror.roughness = 0.18;
  box(mirror, 2, 1.897, -1.096, 1.367, 1.71, 0.04, lower);
  const ghost = face(
    flat(tex("apparition-face")),
    2,
    1.83,
    -1.05,
    1.03,
    1.38,
    group(),
  );
  ghost.visible = false;
  const upstairs = face(
    flat(tex("apparition-face")),
    -5.81,
    4.91,
    -3.83,
    1,
    1.33,
    group(),
    PI / 2,
  );
  box(m.trim, -5.844, 4.95, -3.83, 0.07, 1.91, 1.63, upper);
  box(mirror, -5.802, 4.95, -3.83, 0.04, 1.78, 1.48, upper);
  upstairs.position.x = -5.764;
  upstairs.visible = false;
  table(m, 2.63, H, 3.21, 2.28, 0.94);
  table(m, 0.07, H, 2.49, 1.71, 0.71, 0.59);
  documents(m);
  const loop = bedroom(m),
    mask = noh(m);
  const { key, bar } = belongings(m);
  for (let i = 0; i < 6; i++) {
    box(m.trim, 3.62, H + 0.17 + i * 0.426, 0.02, 0.37, 0.063, 3.15, upper);
    for (let j = 0; j < 25; j++)
      box(
        [m.dark, m.wood, m.trim, m.board][(i * j) % 4],
        3.61,
        H + 0.353 + i * 0.426,
        j * 0.12 - 1.46,
        0.31,
        0.25 + rand() * 0.11,
        0.089,
        upper,
      );
  }
  block(3.62, 0.02, 0.4, 3.15, 1);
  return {
    photo,
    image,
    ghost,
    upstairs,
    key,
    bar,
    mask,
    update(t: number, ticking: boolean) {
      pend.rotation.z = ticking ? 0.36 * Math.sin(t * PI * 2) : 0.06;
      a.rotation.z = ticking ? 0.035 * Math.sin(t * PI * 2) : 0;
      loop.rotation.z = 0.086 * Math.sin(t * 1.58);
      loop.rotation.x = 0.054 * Math.cos(t * 1.35);
      drop.position.y = 1.236 - 0.224 * ((t % 1.8) / 1.8) ** 5;
    },
  };
}
