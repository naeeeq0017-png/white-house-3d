import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Block } from "./rules";
export const PI = Math.PI;
export const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const scene = new T.Scene();
export const blocks: Block[] = [];
export function block(x: number, z: number, w: number, d: number, level = 0) {
  const b: Block = { x, z, w, d, level };
  blocks.push(b);
  return b;
}
export function at<TObj extends T.Object3D>(
  obj: TObj,
  x: number,
  y: number,
  z: number,
  parent: T.Object3D = scene,
) {
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}
export const group = (x = 0, y = 0, z = 0, parent: T.Object3D = scene) =>
  at(new T.Group(), x, y, z, parent);
export const world = group(),
  outside = group(),
  upper = group(),
  lower = group();
let seed = 12345;
export function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
const loader = new T.TextureLoader();
const textures = new Map<string, T.Texture>();
export async function load(report: (n: number) => void) {
  const list = [
    "wall-plaster",
    "wood-floor",
    "wood-plank",
    "ceiling-mold",
    "newspaper-wall",
    "talisman-door",
    "tatami-mat",
    "wainscot-wood",
    "decrepit-wall",
    "showa-floor",
    "kitchen-tile",
    "concrete-wall",
    "yard-mud",
    "fusuma-door",
  ]
    .flatMap((s) => [s, s + "-normal", s + "-rough"])
    .concat(
      "family-portrait",
      "family-portrait-cursed",
      "flashlight-cookie",
      "showa-calendar",
      "kakejiku-scroll",
      "shoji-torn",
      "shoji-torn-normal",
      "grime-decal",
      "handprint-decal",
    );
  await Promise.all(
    list.map(async (name) => {
      const tex = await loader.loadAsync(
        "./textures/" +
          name +
          (/decal$|shoji-torn$/.test(name) ? ".png" : ".jpg"),
      );
      if (!/-rough|-normal|flashlight-cookie/.test(name))
        tex.colorSpace = T.SRGBColorSpace;
      tex.wrapS = tex.wrapT = T.RepeatWrapping;
      tex.anisotropy = 4;
      textures.set(name, tex);
      report(textures.size / list.length);
    }),
  );
}
export const tex = (name: string) => textures.get(name)!;
export function painted(
  w: number,
  h: number,
  paint: (c: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext("2d")!);
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export const solid = (color: number, roughness = 0.72, metalness = 0) =>
  new T.MeshStandardMaterial({ color, roughness, metalness });
export function surface(name: string, tint: number, tile: number) {
  const mat = new T.MeshStandardMaterial({
    map: tex(name),
    color: tint,
    normalMap: tex(name + "-normal"),
    normalScale: new T.Vector2(0.68, 0.68),
    roughnessMap: tex(
      tex(name + "-rough") ? name + "-rough" : "ceiling-mold-rough",
    ),
    roughness: 0.91,
  });
  mat.userData.tile = tile;
  return mat;
}
export const materials = () => {
  const plank = (tint: number, tile = 1.8) => surface("wood-plank", tint, tile);
  return {
    wall: surface("wall-plaster", 0xdddcd5, 2.8),
    floor: surface("showa-floor", 0x796651, 2.05),
    panel: surface("wainscot-wood", 0xc9b39e, 2.4),
    plaster: surface("decrepit-wall", 0xf1efe7, 2.6),
    tile: surface("kitchen-tile", 0xc2c6bb, 2.2),
    fence: surface("concrete-wall", 0xd9ddd8, 2.6),
    fusuma: surface("fusuma-door", 0xe2d3b9, 0),
    shoji: surface("shoji-torn", 0xecdfc2, 0),
    tatami: surface("tatami-mat", 0xead5b6, 1.82),
    cedar: surface("wood-floor", 0x877360, 2.05),
    ceil: surface("ceiling-mold", 0xaca8a2, 2.7),
    wood: plank(0x91705c),
    trim: plank(0x543829, 1.25),
    board: plank(0xc0ab90),
    paint: plank(0xdddbd3),
    dark: plank(0x2f2c2a),
    roof: plank(0x292b31, 3),
    paper: surface("newspaper-wall", 0xffefd6, 0),
    seal: surface("talisman-door", 0xffecd8, 0),
    iron: solid(0x42372f, 0.52, 0.56),
    brass: solid(0xad7944, 0.39, 0.54),
    black: solid(0x090909),
    porcelain: solid(0xbcb8aa, 0.32),
    cloth: surface("ceiling-mold", 0xb5b1a9, 1.4),
    soil: surface("yard-mud", 0x847a70, 3.5),
    glass: solid(0x0d1217, 0.18, 0.32),
  };
};
export type Mats = ReturnType<typeof materials>;
type Mat = T.Material;
export function mesh(
  g: T.BufferGeometry,
  m: Mat,
  x: number,
  y: number,
  z: number,
  parent: T.Object3D = world,
) {
  const o = at(new T.Mesh(g, m), x, y, z, parent);
  o.castShadow = !m.transparent;
  o.receiveShadow = true;
  return o;
}
export function box(
  m: Mat,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  parent: T.Object3D = world,
) {
  const g = new T.BoxGeometry(w, h, d),
    tile = m.userData.tile;
  if (tile) {
    const uv = g.attributes.uv;
    const off = rand(),
      offY = rand();
    for (let i = 0; i < 24; i++) {
      const a = i < 8 ? d : w,
        b = i >= 8 && i < 16 ? d : h;
      const vertical = a < b && m.userData.tile < 2;
      uv.setXY(
        i,
        off + (vertical ? uv.getY(i) * b : uv.getX(i) * a) / tile,
        offY + (vertical ? -uv.getX(i) * a : uv.getY(i) * b) / tile,
      );
    }
  }
  return mesh(g, m, x, y, z, parent);
}
export function face(
  m: Mat,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  parent: T.Object3D = world,
  angle = 0,
) {
  const o = mesh(new T.PlaneGeometry(w, h), m, x, y, z, parent);
  o.rotation.y = angle;
  return o;
}
export function oval(
  m: Mat,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  parent: T.Object3D = world,
) {
  const o = mesh(new T.SphereGeometry(1, 16, 12), m, x, y, z, parent);
  o.scale.set(w, h, d);
  return o;
}
export function rod(
  m: Mat,
  a: T.Vector3,
  b: T.Vector3,
  r: number,
  parent: T.Object3D = world,
  end = r,
  n = 12,
) {
  const p = a.clone().lerp(b, 0.5),
    dir = b.clone().sub(a);
  const o = mesh(
    new T.CylinderGeometry(end, r, dir.length(), n),
    m,
    p.x,
    p.y,
    p.z,
    parent,
  );
  o.quaternion.setFromUnitVectors(v(0, 1, 0), dir.normalize());
  return o;
}
export function ring(
  m: Mat,
  x: number,
  y: number,
  z: number,
  r: number,
  t: number,
  parent: T.Object3D = world,
) {
  return mesh(new T.TorusGeometry(r, t, 7, 36), m, x, y, z, parent);
}
export function cord(
  m: Mat,
  pts: T.Vector3[],
  r: number,
  parent: T.Object3D = world,
) {
  return mesh(
    new T.TubeGeometry(
      new T.CatmullRomCurve3(pts),
      Math.max(36, pts.length * 3),
      r,
      8,
    ),
    m,
    0,
    0,
    0,
    parent,
  );
}
export const lamp = (
  color: number,
  power: number,
  x: number,
  y: number,
  z: number,
  range = 5,
  parent: T.Object3D = scene,
) => at(new T.PointLight(color, power, range), x, y, z, parent);
// Bake static props per zone, keeping animated pivots independent.
export function bake(root: T.Group) {
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert();
  const sets = new Map<Mat, T.BufferGeometry[]>();
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (!sets.has(o.material)) sets.set(o.material, []);
    sets.get(o.material)!.push(g);
    o.geometry.dispose();
  });
  root.clear();
  sets.forEach((gs, m) => mesh(mergeGeometries(gs), m, 0, 0, 0, root));
}
