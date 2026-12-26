import * as T from "three";
import {
  box,
  lamp,
  cord,
  oval,
  block,
  rod,
  rand,
  PI,
  v,
  outside as yard,
  mesh,
  group,
  face,
  painted,
  type Mats,
} from "./model";

// A skirt of leaning grass, broken pine boughs and bare branches.
function thicket(m: Mats) {
  const vertices: number[] = [],
    colors: number[] = [];
  function blade(a: T.Vector3, b: T.Vector3, c: T.Vector3, k: number) {
    vertices.push(...a.toArray(), ...b.toArray(), ...c.toArray());
    for (const f of [0.36, 0.5, 1])
      colors.push(k * f * 0.85, k * f, k * f * 0.73);
  }
  for (let i = 0; i < 15500; i++) {
    const x = rand() * 34 - 17,
      z = rand() * 32 - 14;
    if (
      (Math.abs(x) < 6.25 && Math.abs(z) < 5.2) ||
      (Math.abs(x) < 1.25 + rand() * 0.48 && z > 4)
    )
      continue;
    const tall = rand() ** 3 * 0.56 + 0.06;
    for (let j = 0; j < 5; j++) {
      const a = v(x + rand() * 0.12, 0, z + rand() * 0.12);
      blade(
        a,
        a.clone().add(v(0.035, 0, rand() * 0.05 - 0.025)),
        a
          .clone()
          .add(v((rand() - 0.5) * tall, tall * rand(), (rand() - 0.5) * tall)),
        0.01 + 0.052 * rand(),
      );
    }
  }
  function limb(a: T.Vector3, dir: T.Vector3, r: number, depth: number) {
    const b = a.clone().add(dir);
    rod(m.dark, a, b, r, yard, r * 0.57, 5);
    if (depth > 0)
      for (let i = 0; i < 2; i++)
        limb(
          b,
          dir
            .clone()
            .multiplyScalar(0.62)
            .add(
              v(rand() - 0.5, rand() * 0.47, rand() - 0.5).multiplyScalar(
                dir.length() * 0.66,
              ),
            ),
          r * 0.54,
          depth - 1,
        );
  }
  for (let i = 0; i < 86; i++) {
    const angle = i * 2.4,
      x = Math.sin(angle) * (12 + rand() * 7),
      z = Math.cos(angle) * (14 + rand() * 6);
    if (z > 8 && x > -11 && x < 8) continue;
    const h = 6 + rand() * 11,
      base = v(x, -0.18, z),
      top = v(x + rand() - 0.5, h, z + rand() - 0.5);
    rod(m.dark, base, top, 0.13 + h * 0.009, yard, 0.03, 7);
    if (i % 4 === 0) {
      for (let j = 0; j < 6; j++)
        limb(
          base.clone().lerp(top, rand() * 0.48 + 0.33),
          v(rand() * 3 - 1.5, 1.3, rand() * 3 - 1.5),
          0.108,
          3,
        );
      continue;
    }
    for (let j = 0; j < 90; j++) {
      const f = 0.26 + rand() * 0.74,
        a = base.clone().lerp(top, f),
        theta = rand() * 2 * PI;
      const w = (1 - f) * 3.2 * (0.4 + rand()) + 0.24;
      const b = a
        .clone()
        .add(v(Math.sin(theta) * w, -w * 0.45, Math.cos(theta) * w));
      for (let k = 0; k < 10; k++) {
        const c = a.clone().lerp(b, k * 0.1);
        blade(
          a,
          c.clone().add(v(rand() - 0.5, 0.45, rand() - 0.5)),
          b.clone().add(v(rand() - 0.5, rand() - 0.6, rand() - 0.5)),
          0.004 + rand() * 0.014,
        );
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const foliage = mesh(
    geo,
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    0,
    0,
    0,
    group(),
  );
  foliage.castShadow = false;
  return foliage;
}
export function garden(m: Mats) {
  box(m.soil, 0, -0.19, 0, 50, 0.32, 50, yard);
  for (let i = 0; i < 18; i++) {
    box(
      m.ceil,
      (rand() - 0.5) * 0.09,
      -0.055,
      5.4 + i * 0.69,
      1.84,
      0.12,
      0.65,
      yard,
    ).rotation.y = rand() * 0.07 - 0.035;
  }
  for (const side of [-1, 1]) {
    block(side * 10.5, 2, 1, 30);
    block(0, side * 12.5 + 2, 25, 1);
    for (const axis of [0, 1]) {
      const fence = group(
        axis ? side * 10.5 : 0,
        0,
        axis ? 2 : side * 12.5 + 2,
        yard,
      );
      fence.rotation.y = (axis * PI) / 2;
      box(m.fence, 0, 0.822, 0, 25, 1.68, 0.191, fence);
      box(m.ceil, 0, 1.72, 0, 25, 0.13, 0.252, fence);
      for (let k = -6; k <= 6; k++)
        box(m.fence, k * 2, 0.884, 0, 0.143, 1.77, 0.268, fence);
      for (let k = 1; k <= 5; k++)
        box(m.dark, 0, k * 0.307, 0, 25, 0.012, 0.193, fence);
    }
  }
  const foliage = thicket(m);
  const mist = new T.MeshBasicMaterial({
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    blending: T.AdditiveBlending,
    opacity: 0.085,
    fog: false,
    map: painted(1024, 160, (c) => {
      for (let i = 0; i < 1300; i++) {
        const x = rand() * 1024,
          y = 52 + rand() * 108,
          r = 8 + rand() * 36;
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, "rgba(140,169,180,.21)");
        g.addColorStop(1, "rgba(120,145,180,0)");
        c.fillStyle = g;
        c.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }),
  });
  for (const z of [6.84, 9.1, 11.1]) face(mist, 0, 0.68, z, 25, 2.13, yard);
  // Gabled eaves, ridge caps and deep fascia shadows.
  function roof(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
  ) {
    const p = group(x, y, z, yard),
      a = w / 2,
      b = d / 2;
    for (const s of [-1, 1]) {
      const q = box(
        m.roof,
        0,
        h * 0.5,
        s * b * 0.5,
        w,
        0.12,
        Math.hypot(h, b),
        p,
      );
      q.rotation.x = s * Math.atan(h / b);
      box(m.trim, 0, -0.08, s * b, w, 0.22, 0.14, p);
      rod(m.dark, v(-a, 0, s * b), v(a, 0, s * b), 0.09, p);
      for (const side of [-1, 1]) {
        rod(m.dark, v(a * side, 0, b * s), v(side * a, h, 0), 0.13, p);
      }
      for (let i = 1; i < 13; i++)
        box(
          m.dark,
          0,
          (h * i) / 13 + 0.065,
          s * b * (1 - i / 13),
          w,
          0.045,
          0.055,
          p,
        );
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 16; i++)
        box(
          m.paint,
          side * (a - 0.34),
          (h * (i + 0.5)) / 16,
          0,
          0.11,
          h / 16 + 0.003,
          d * (1 - i / 16),
          p,
        );
    }
    rod(m.dark, v(-a, h, 0), v(a, h, 0), 0.15, p);
  }
  roof(0, 6.42, 0, 13, 11, 1.86);
  box(m.ceil, -4, 7.5, -1.1, 0.87, 2.7, 1, yard);
  for (const y of [8.43, 8.8]) box(m.dark, -4, y, -1.1, 1, 0.13, 1.15, yard);
  for (const s of [-1, 1]) {
    for (const y of [0.18, 3.13, 6.24]) {
      box(m.trim, 0, y, s * 5.14, 12.45, 0.23, 0.18, yard);
      box(m.paint, 0, y + 0.115, s * 5.17, 12.46, 0.054, 0.22, yard);
      box(m.trim, s * 6.14, y, 0, 0.18, 0.23, 10.3, yard);
    }
    for (const x of [-5.95, 5.95, -1.85, 1.85])
      box(m.paint, x, 3.21, s * 5.13, 0.24, 6.28, 0.15, yard);
    rod(m.iron, v(s * 5.7, 0, 5.29), v(s * 5.7, 6.42, 5.29), 0.06, yard);
    for (const y of [1, 2, 3.6, 5.5])
      box(m.dark, s * 5.7, y, 5.25, 0.18, 0.046, 0.18, yard);
    for (const z of [-2.8, 2.8])
      for (const y of [1.6, 4.8]) {
        const frame = group(s * 6.13, y, z, yard);
        frame.rotation.y = (s * PI) / 2;
        box(m.trim, 0, 0, 0, 1.62, 2, 0.09, frame);
        box(m.glass, 0, 0, 0.056, 1.42, 1.78, 0.05, frame);
        for (let j = 0; j < 5; j++)
          box(
            m.wood,
            0,
            j * 0.35 - 0.7,
            0.12,
            1.78,
            0.28,
            0.06,
            frame,
          ).rotation.z = (rand() - 0.5) * 0.18;
      }
  }
  roof(0, 2.76, 5.94, 3.76, 2, 0.63);
  for (const s of [-1, 1]) {
    const x = s * 1.46;
    block(x, 6.53, 0.32, 0.32);
    box(m.paint, x, 1.4, 6.53, 0.22, 2.75, 0.22, yard);
    for (const y of [0.27, 2.52])
      box(m.trim, x, y, 6.53, 0.33, 0.38, 0.33, yard);
    rod(m.wood, v(x, 2.02, 6.53), v(s * 0.88, 2.68, 6.53), 0.082, yard);
  }
  box(m.ceil, 0, 0.04, 5.91, 3.52, 0.14, 1.97, yard);
  // Irregular water streaks below the fascia.
  const stain = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: painted(512, 256, (c) => {
      for (let i = 0; i < 1800; i++) {
        const x = rand() * 512,
          g = c.createLinearGradient(0, 0, 0, rand() ** 3 * 255 + 10);
        g.addColorStop(0, "rgba(6,5,3,.19)");
        g.addColorStop(1, "rgba(6,5,3,0)");
        c.fillStyle = g;
        c.fillRect(x, 0, rand() * 7, 256);
      }
    }),
  });
  for (let i = 0; i < 6; i++)
    for (const y of [2.59, 5.74])
      face(stain, i * 2 - 5, y, 5.107, 2, 0.96, yard);
  return foliage;
}
export function street(m: Mats) {
  const gate = group(-8.65, 0, 8.64, yard);
  block(-8.65, 8.64, 3.36, 0.24);
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 6; j++) {
      box(
        m.fence,
        (j - 2.5) * 0.554,
        i * 0.268 + 0.131,
        0,
        0.55,
        0.263,
        0.21,
        gate,
      );
    }
  box(m.fence, 0, 1.365, 0, 3.46, 0.107, 0.31, gate);
  box(m.fence, 1.61, 0.87, 0, 0.336, 1.74, 0.334, gate);
  box(m.ceil, 1.61, 1.77, 0, 0.395, 0.102, 0.384, gate);
  const pole = group(-7.18, 0, 7.1, yard);
  block(-7.18, 7.1, 0.37, 0.37);
  rod(m.fence, v(), v(0, 7.7, 0), 0.166, pole, 0.087);
  for (const h of [5.58, 6.65, 7.16]) {
    box(m.dark, 0, h, 0, 1.92, 0.094, 0.141, pole);
    for (const s of [-1, 1]) {
      const x = 0.77 * s;
      rod(m.porcelain, v(x, h, 0), v(x, h + 0.19, 0), 0.068, pole);
      cord(
        m.black,
        [
          v(x - 11, h + 1.1, -12),
          v(x - 6, h - 0.91, -6),
          v(x, h + 0.188, 0),
          v(x + 8, h - 1, 4.5),
          v(x + 19, h + 0.16, 11),
        ],
        0.015,
        pole,
      );
    }
  }
  for (let j = 0; j < 8; j++)
    box(
      j % 2 ? m.dark : m.board,
      0,
      0.4 + j * 0.143,
      0,
      0.322,
      0.136,
      0.32,
      pole,
    );
  rod(m.iron, v(0, 3.5, 0), v(1.13, 4.11, 0), 0.047, pole);
  rod(m.iron, v(0, 3.83, 0), v(1.39, 4.22, 0), 0.051, pole);
  rod(m.iron, v(1.35, 4.14, 0), v(1.35, 4.27, 0), 0.295, pole, 0.117);
  const lit = new T.MeshBasicMaterial({ color: 0xadffe6 });
  oval(lit, 1.35, 4.076, 0, 0.186, 0.096, 0.187, pole);
  const lampPost = lamp(0x72dacb, 12, -5.83, 3.92, 8.97, 7.8);
  const ground = new T.BufferGeometry(),
    verts = new Float32Array(2500 * 6);
  for (let i = 0; i < verts.length; i += 6) {
    const x = rand() * 26 - 13,
      y = rand() * 10,
      z = rand() * 28 - 12;
    verts.set([x, y, z, x + 0.012, y + 0.09 + rand() * 0.098, z], i);
  }
  ground.setAttribute("position", new T.BufferAttribute(verts, 3));
  const rain = new T.LineSegments(
    ground,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { time: { value: 0 } },
      vertexShader: `uniform float time; varying float a;
 void main(){vec3 p=position;
 float h=mod(p.y-time*7.,10.);
 p.y=h;p.x-=mod(time*.72,4.);
 a=step(.16,h)*step(h,9.74)*smoothstep(1.,5.,distance(p,cameraPosition));
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying float a;void main(){gl_FragColor=vec4(.18,.235,.27,a*.097);}`,
    }),
  );
  group().add(rain);
  rain.frustumCulled = false;
  return (t: number, visible: boolean) => {
    rain.visible = visible;
    rain.material.uniforms.time.value = t;
    const power = visible
      ? Math.sin(t * 17) * Math.sin(t * 4.1) > 0.84
        ? 0.08
        : 1
      : 0;
    lit.color.setRGB(0.44 * power, power, 0.86 * power);
    lampPost.intensity = power * 21;
  };
}
