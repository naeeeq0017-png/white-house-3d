import { stain, shaft } from "./showa";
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
  tex,
  type Mats,
} from "./model";
import { H } from "./rules";
export function house(m: Mats) {
  const boards = group(-3.7, 1.56, -4.83),
    papers: T.Mesh<T.PlaneGeometry>[] = [];
  function wall(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    level: number,
  ) {
    const base = level * H;
    block(x, z, w, d, level);
    const exterior = Math.abs(x) > 5.98 || Math.abs(z) > 4.92;
    box(exterior ? m.wall : m.plaster, x, base + y * 0.5, z, w, y, d);
    const across = w > d,
      length = Math.max(w, d);
    for (const side of [-1, 1]) {
      if (exterior && side === Math.sign(across ? z : x)) continue;
      const cx = across ? x : x + (side * w) / 2,
        cz = across ? z + (side * d) / 2 : z;
      const g = group(cx, base, cz, world);
      g.rotation.y = across ? (side > 0 ? 0 : PI) : (side * PI) / 2;
      const kitchen = !level && (cz < -1.35 || cz === -1.45);
      box(kitchen ? m.tile : m.panel, 0, 0.524, 0.013, length, 1.048, 0.027, g);
      for (const h of [1.02, 1.082])
        box(m.trim, 0, h, 0.036, length, 0.048, 0.067, g);
      const count = Math.ceil(length / 2.42);
      for (let i = 0; i <= count; i++) {
        const u = (i / count - 0.5) * length;
        if (length > 1.1) box(m.trim, u, 1.48, 0.029, 0.112, 2.96, 0.102, g);
      }
      if (length > 0.79) {
        stain(0, 2.494, 0.012, Math.min(1.6, length), 0, false, g);
        stain(
          -length * 0.21,
          0.56,
          0.032,
          Math.min(1, length * 0.6),
          0,
          false,
          g,
        );
      }
    }
    for (const [height, size, gap] of [
      [0.095, 0.19, 0.065],
      [0.21, 0.035, 0.075],
      [2.94, 0.105, 0.09],
      [2.85, 0.05, 0.04],
    ]) {
      box(m.trim, x, base + height, z, w + gap, size, d + gap);
    }
  }
  function row(
    level: number,
    z: number,
    a: number,
    b: number,
    openings: number[][],
  ) {
    let edge = a;
    const base = level * H,
      side = Math.sign(z);
    for (const [x, w, bottom, top] of openings) {
      const l = x - w / 2,
        r = x + w / 2;
      wall((edge + l) / 2, 3, z, l - edge, 0.2, level);
      edge = r;
      box(m.wall, x, base + (3 + top) / 2, z, w, 3 - top, 0.2);
      for (const j of [-1, 1]) {
        box(
          m.trim,
          x + j * (w * 0.5 + 0.045),
          base + (top + bottom) * 0.5,
          z,
          0.13,
          top - bottom + 0.17,
          0.32,
        );
        box(
          m.wood,
          x + j * (w * 0.5 + 0.108),
          base + (top + bottom) * 0.5,
          z,
          0.022,
          top - bottom + 0.21,
          0.33,
        );
      }
      box(m.trim, x, base + top + 0.07, z, w + 0.32, 0.17, 0.34);
      if (!bottom) {
        for (const s of [-1, 1]) {
          box(m.dark, x, base + 2.766, z + s * 0.105, w, 0.367, 0.045);
          for (let j = 0; j <= 12; j++)
            box(
              m.wood,
              x + w * (j / 12 - 0.5),
              base + 2.756,
              z + s * 0.146,
              0.036,
              0.353,
              0.062,
            );
          for (const h of [2.57, 2.93])
            box(m.trim, x, base + h, z + s * 0.157, w + 0.11, 0.061, 0.071);
        }
        continue;
      }
      box(m.wall, x, base + bottom / 2, z, w, bottom, 0.2);
      block(x, z, w, 0.2, level);
      box(
        level || z > 0 ? m.panel : m.tile,
        x,
        base + bottom / 2,
        z - side * 0.118,
        w,
        bottom,
        0.028,
      );
      stain(
        x,
        base + bottom * 0.57,
        z - side * 0.14,
        bottom,
        side < 0 ? 0 : PI,
      );
      box(m.trim, x, base + 0.1, z, w, 0.2, 0.27);
      box(m.wood, x, base + bottom, z, w + 0.42, 0.125, 0.49);
      const ht = top - bottom,
        win = group(x, base + bottom + ht / 2, z, world);
      win.rotation.y = side < 0 ? PI : 0;
      const broken = x === -3.7 && z < 0 && !level;
      if (!broken) {
        box(m.glass, 0, 0, 0.034, w, ht, 0.045, win);
        for (let j = -1; j <= 1; j++)
          box(m.trim, (j * w) / 4, 0, 0.08, 0.048, ht, 0.065, win);
        box(m.trim, 0, 0.08, 0.08, w, 0.072, 0.065, win);
      }
      if (!level) {
        const parent = broken ? boards : win;
        for (let i = 0; i < 5; i++) {
          const board = group(
            (rand() - 0.5) * 0.12,
            (i - 2) * ht * 0.189,
            broken ? i * 0.018 : 0.165 + i * 0.023,
            parent,
          );
          box(
            i % 2 ? m.board : m.wood,
            0,
            0,
            0,
            w + 0.36,
            0.19 * ht,
            0.066,
            board,
          );
          board.rotation.z = (rand() - 0.5) * 0.22;
          if (!broken)
            box(
              m.board,
              0,
              (i - 2) * ht * 0.188,
              -0.14 - i * 0.022,
              w + 0.34,
              ht * 0.173,
              0.055,
              win,
            ).rotation.z = board.rotation.z;
          for (const s of [-1, 1])
            oval(m.iron, s * w * 0.52, 0, 0.036, 0.022, 0.022, 0.01, board);
        }
        if (broken) {
          box(m.board, 0, 0.41, 0.14, w + 0.44, 0.23, 0.062, win).rotation.z =
            0.27;
          box(m.wood, -0.68, -0.26, 0.14, 0.26, 1, 0.08, win).rotation.z = 0.22;
          rod(
            m.iron,
            v(0, -1.46, 0.72),
            v(0.35, -1.46, 0.72),
            0.065,
            win,
            0.09,
          );
          oval(
            new T.MeshBasicMaterial({ color: 0xffedcd }),
            0.36,
            -1.46,
            0.72,
            0.02,
            0.076,
            0.076,
            win,
          );
          lamp(0xffdda1, 2.8, x + 0.64, 0.22, z - 0.76, 2.8);
        }
      } else {
        const g = new T.PlaneGeometry(w + 0.035, ht + 0.03, 18, 14);
        const p = new T.Mesh(g, m.paper);
        p.rotation.y = side > 0 ? PI : 0;
        p.position.set(x, base + bottom + ht / 2, z - side * 0.115);
        p.receiveShadow = true;
        p.castShadow = true;
        group().add(p);
        papers.push(p);
        if (z < 0) {
          const moon = new T.MeshBasicMaterial({ color: 0x638eb6 });
          for (const s of [-1, 1])
            box(
              moon,
              x + s * (w * 0.5 - 0.03),
              base + 1.59,
              z + 0.123,
              0.013,
              1.59,
              0.005,
            );
          shaft(x - 0.62, base + 2.18, z + 0.18, 2.97, 0.6, 0);
          if (x === 2.18 || x === 0)
            stain(x + 0.29, base + 1.59, z + 0.171, 0.726, 0, true);
        }
        if (z > 0 && x === 0) {
          const glint = new T.MeshBasicMaterial({ color: 0x846343 });
          box(glint, -0.39, 0, 0.059, 0.17, ht * 0.92, 0.01, win);
          box(glint, -0.19, 0, 0.059, 0.048, ht * 0.92, 0.01, win);
        }
      }
    }
    if (b > edge) wall((edge + b) * 0.5, 3, z, b - edge, 0.2, level);
  }
  for (const l of [0, 1]) {
    for (const s of [-1, 1]) wall(s * 6, 3, 0, 0.2, 9.8, l);
    row(l, 5, -6.1, 6.1, [
      [-3.8, 2, 0.71, 2.45],
      l ? [0, 1.64, 0.71, 2.45] : [0, 1.62, 0, 2.43],
      [3.8, 2, 0.71, 2.45],
    ]);
    row(
      l,
      -5,
      -6.1,
      6.1,
      l
        ? [-4.4, -2.18, 0, 2.18, 4.4].map((x) => [x, 1.75, 0.76, 2.42])
        : [
            [-3.7, 1.65, 0.92, 2.25],
            [1.24, 1.7, 0.84, 2.32],
          ],
    );
  }
  row(0, -1.35, -5.9, 4, [[-0.5, 1.56, 0, 2.35]]);
  row(1, -2.72, -5.9, 4, [
    [-3.64, 1.37, 0, 2.37],
    [0.03, 1.23, 0, 2.37],
    [2.61, 1.4, 0, 2.37],
  ]);
  wall(-1.08, 3, 1.14, 0.17, 7.35, 1);
  wall(1.14, 3, 1.14, 0.17, 7.35, 1);
  wall(3.95, 3, -3.15, 0.16, 3.5, 0);
  wall(3.95, 3, 0.15, 0.16, 5.65, 1);
  wall(4.94, 3, 2.88, 1.96, 0.14, 1);
  // Close the exposed edge of the slab along the outer stair wall.
  box(m.plaster, 6, 3.1, -0.3, 0.2, 0.22, 6.16);
  // Stairwell open through both slabs, landing returns into the newspaper corridor.
  box(m.tile, 0, -0.091, -3.175, 12, 0.182, 3.65);
  box(m.floor, 0, -0.085, 1.05, 12, 0.17, 4.8);
  for (const side of [-1, 1])
    box(m.floor, side * 3.75, -0.085, 4.225, 4.5, 0.17, 1.55);
  for (const base of [0, H]) {
    for (const x of [-5.67, -3.44, -1.29, 1.16, 3.81])
      box(m.trim, x, base + 2.94, 0, 0.149, 0.133, 9.84);
    for (const z of [-4.74, -2.51, -0.72, 1.54, 3.83])
      box(m.trim, -1, base + 2.946, z, 9.84, 0.109, 0.173);
  }
  stain(1.551, H + 1.47, -2.839, 0.597, PI, true);
  stain(3.649, H + 1.873, -2.839, 0.458, PI, true);
  stain(1.566, H + 2.154, -2.842, 0.747, PI);
  stain(3.651, H + 1.256, -2.842, 0.648, PI);
  box(m.ceil, 0, 6.3, 0, 12, 0.2, 10);
  for (const [x, z, w, d] of [
    [-1, 0, 10, 10],
    [5, -4.15, 2, 1.7],
    [5, 3.85, 2, 2.3],
  ]) {
    box(m.floor, x, 3.15, z, w, 0.1, d);
    box(m.ceil, x, 3.05, z, w, 0.1, d);
  }
  block(4, -0.28, 0.15, 6.06, -1);
  block(5, -3.4, 2, 0.12, 0);
  for (let i = 0; i < 18; i++) {
    const y = ((i + 1) * H) / 18,
      z = 2.7 - (i + 0.5) / 3;
    box(m.wood, 4.97, y - 0.1, z, 1.87, 0.196, 0.335);
    box(m.trim, 4.97, y - 0.025, z + 0.157, 1.9, 0.05, 0.07);
    box(m.trim, 4.1, y + 0.42, z, 0.068, 0.87, 0.068);
    if (i % 3 === 0) oval(m.brass, 4.1, y + 0.76, z, 0.054, 0.093, 0.054);
  }
  for (const x of [4.1, 5.83])
    rod(m.wood, v(x, 0.94, 2.76), v(x, 4.13, -3.3), 0.061);
  for (const z of [2.64, -3.22]) {
    const y = z > 0 ? 0 : H;
    box(m.trim, 4.1, y + 0.49, z, 0.15, 1, 0.15);
    oval(m.wood, 4.1, y + 1.03, z, 0.12, 0.14, 0.12);
  }
  // The two doors turn away from their approach side.
  const entry = group(-0.81, 0, 5),
    chain = group(0, 1.28, 4.78);
  box(m.trim, 0.81, 1.22, 0, 1.62, 2.44, 0.16, entry);
  for (const s of [-1, 1])
    for (const y of [0.58, 1.78])
      for (const x of [0.43, 1.19]) {
        box(m.wood, x, y, s * 0.084, 0.62, 0.92, 0.047, entry);
        box(m.trim, x, y, s * 0.109, 0.52, 0.82, 0.034, entry);
      }
  const gate = block(0, 5, 1.62, 0.21);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 26; i++) {
      const x = (i - 12.5) * 0.075;
      const link = ring(
        m.iron,
        x,
        0.26 * x * x - 0.12,
        side > 0 ? 0.445 : 0,
        0.058,
        0.014,
        chain,
      );
      link.rotation.x = i % 2 ? 1.12 : 0.18;
    }
    const z = side > 0 ? 0.49 : -0.055;
    ring(m.brass, 0, -0.14, z, 0.086, 0.019, chain);
    box(m.brass, 0, -0.24, z, 0.2, 0.164, 0.072, chain);
    oval(m.black, 0, -0.24, z - 0.043, 0.018, 0.03, 0.01, chain);
  }
  const door = group(3.31, H, -2.72);
  box(m.wood, -0.7, 1.18, 0, 1.4, 2.36, 0.099, door);
  face(m.seal, -0.7, 1.18, -0.052, 1.4, 2.36, door, PI);
  oval(m.brass, -1.24, 1, -0.12, 0.069, 0.069, 0.077, door);
  const seals: T.Mesh[] = [];
  for (let i = 0; i < 9; i++) {
    const mat = m.seal.clone();
    mat.map = tex("talisman-door").clone();
    mat.map.repeat.set(0.095, 0.19);
    mat.map.offset.set(i * 0.096, 0.42);
    mat.map.needsUpdate = true;
    mat.side = T.DoubleSide;
    const f = face(
      mat,
      -0.11 - i * 0.154,
      2.19 - rand() * 0.32,
      -0.081,
      0.118,
      0.42,
      door,
      PI,
    );
    f.geometry.translate(0, -0.21, 0);
    f.rotation.z = rand() - 0.5;
    seals.push(f);
  }
  const sealBlock = block(2.61, -2.72, 1.4, 0.17, 1);
  boards.visible = false;
  let settled = false;
  const cold = lamp(0x89bada, 2.94, 2.45, 5.76, -4.12, 5);
  lamp(0xb0c6dd, 1.54, -1.42, 4.95, -4.43, 4.5);
  lamp(0x88b4d9, 1.25, 4.83, 2.38, 1.76, 4.34);
  lamp(0x91b9dd, 1.54, -0.22, 2.09, -1.59, 4.9);
  lamp(0x8cb1cc, 1.46, 0.08, H + 1.72, 2.21, 3.62);
  lamp(0xab8d64, 1.48, 2.34, H + 2.23, 3.09, 4.27);
  lamp(0x97b2cb, 1.14, -3.7, 1.85, -4.34, 4);
  lamp(0xcbd6f1, 0.46, 4.9, 3.9, -3.76, 5);
  lamp(0xaca295, 1.84, -2.92, 2.41, 0.92, 4.3);
  return {
    boards,
    gate,
    sealBlock,
    chain,
    entry,
    door,
    update(t: number, attack: number, opening: number) {
      for (const [i, s] of seals.entries()) {
        s.rotation.x = 0.17 + 0.15 * Math.sin(2 * t + i);
        if (opening > 0)
          s.position.y = Math.max(0.04, 2 - opening * opening * (2 + i * 0.12));
      }
      door.rotation.y = 1.55 * Math.min(1, opening * 1.24);
      cold.intensity = 2.94 + attack * (0.78 + 0.76 * Math.sin(t * 47));
      if (attack > 0 || (boards.visible && !settled)) {
        settled = attack === 0;
        for (const [i, p] of papers.entries()) {
          const a = p.geometry.attributes.position,
            uv = p.geometry.attributes.uv;
          for (let j = 0; j < a.count; j++)
            a.setZ(
              j,
              Math.sin(PI * uv.getX(j)) *
                Math.sin(PI * uv.getY(j)) *
                (0.045 +
                  attack *
                    (0.21 +
                      0.17 * Math.sin(t * 16 + i) +
                      0.034 * Math.cos(j + t * 38))),
            );
          a.needsUpdate = true;
          p.geometry.computeVertexNormals();
        }
      }
    },
  };
}
