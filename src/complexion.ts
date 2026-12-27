import * as T from "three";

// Draw in millimetres on the undeformed head. The marks follow both the
// skinned surface and its facial morphs, including the lids and lower lip.
function skinDetail() {
  let seed = 24891;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = 600;
  const c = canvas.getContext("2d", { willReadFrequently: true })!;
  c.fillStyle = "#f6f2f0";
  c.fillRect(0, 0, 480, 600);
  c.setTransform(2, 0, 0, -2, 240, 3776);
  const mark = (
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    alpha: number,
    rot = 0,
  ) => {
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.scale(w, h);
    const fade = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    fade.addColorStop(0, color);
    fade.addColorStop(0.5, color + "78");
    fade.addColorStop(1, color + "00");
    c.globalAlpha = alpha;
    c.fillStyle = fade;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  };
  const line = (
    x: number,
    y: number,
    dx: number,
    dy: number,
    width: number,
    color: string,
    a: number,
    chaos = 1,
  ) => {
    c.save();
    c.lineCap = "round";
    c.strokeStyle = color;
    c.globalAlpha = a;
    let px = x,
      py = y;
    const steps = Math.max(4, Math.round(Math.hypot(dx, dy) * 0.27));
    for (let j = 1; j <= steps; j++) {
      c.beginPath();
      c.moveTo(px, py);
      px += dx / steps + (random() - 0.5) * chaos * 1.8;
      py += dy / steps + (random() - 0.5) * chaos * 1.8;
      c.lineTo(px, py);
      c.lineWidth =
        width * (1.17 - (0.99 * j) / steps) * (0.65 + 0.71 * random());
      c.stroke();
    }
    c.restore();
  };
  // Recess the sockets, give the eyelids and the edge of the lips a trace
  // of colour and let the moisture take a different path on each cheek.
  for (const k of [-1, 1]) {
    mark(k * 34, 1735, 39, 29, "#382026", 0.88, k * 0.07);
    mark(k * 33, 1733, 24, 12, "#170e11", 0.81, k * 0.07);
    mark(k * 33, 1727, 19, 4, "#5c1710", 0.8, k * 0.12);
    mark(k * 45, 1694, 33, 38, "#714f57", 0.64, k * 0.26);
    mark(k * 18, 1663, 31, 18, "#60291f", 0.66, k * -0.24);
    mark(k * 9, 1683, 8, 4, "#130608", 0.93);
    for (let j = 0; j < 10; j++)
      line(
        k * (21 + random() * 23),
        1728 + random() * 3,
        k * (random() * 9 - 5),
        -(12 + random() ** 2 * 64),
        0.65 + random() * 2.84,
        "#381515",
        0.16 + random() * 0.33,
        0.72,
      );
    for (let j = 0; j < 15; j++)
      line(
        k * (40 + random() * 25),
        1706 + random() * 44,
        k * (random() * 13 - 4),
        -(5 + random() * 23),
        0.31 + random() * 0.5,
        "#542329",
        0.24 + random() * 0.39,
        2.64,
      );
    line(k * 12, 1685, k * 18, -32, 1.5, "#523c37", 0.36, 0.58);
    line(
      k * 21,
      1661,
      k * (random() * 5 - 2),
      -18 - random() * 20,
      1.9,
      "#340707",
      0.84,
      0.78,
    );
  }
  mark(0, 1662, 28, 7, "#321015", 0.94);
  mark(6, 1657, 20, 3, "#7c3535", 0.74);
  mark(-5, 1620, 41, 25, "#75504b", 0.66);
  mark(0, 1764, 98, 20, "#332f31", 0.44);
  for (let i = 0; i < 275; i++) {
    const x = (random() - 0.5) * 174,
      y = 1610 + random() * 193;
    const r = 0.69 + random() ** 3 * 14;
    mark(
      x,
      y,
      r,
      r * 0.91,
      i % 3 ? "#69333b" : "#5a6570",
      0.047 + random() * 0.23,
    );
  }
  for (let i = 0; i < 940; i++) {
    const x = (random() - 0.5) * 141,
      y = 1612 + random() * 175;
    const r = 0.17 + random() ** 4 * 1.34;
    mark(x, y, r, r * 0.93, "#3c261d", 0.09 + random() * 0.51);
  }
  const pixels = c.getImageData(0, 0, 480, 600);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const grain = (random() + random() - 1) * 24 - 5;
    for (let n = 0; n < 3; n++) pixels.data[i + n] += grain;
  }
  c.putImageData(pixels, 0, 0);
  const map = new T.CanvasTexture(canvas);
  map.anisotropy = 4;
  return map;
}

let paint: T.Texture | undefined;
export function ageMaterials(part: T.SkinnedMesh) {
  const mat = part.material as T.MeshStandardMaterial;
  switch (mat.name) {
    case "Skin":
      mat.color.setRGB(1, 0.86, 0.77);
      mat.roughness = 0.74;
      mat.onBeforeCompile = (s) => {
        s.uniforms.detail = { value: (paint ??= skinDetail()) };
        s.vertexShader =
          "varying vec3 rest;\n" +
          s.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\nrest=position;",
          );
        s.fragmentShader =
          "uniform sampler2D detail;varying vec3 rest;\n" +
          s.fragmentShader
            .replace(
              "#include <map_fragment>",
              `#include <map_fragment>
          vec2 faceUV=vec2(.5+rest.x/.240,(rest.y-1.588)/.3);
          vec3 stain=texture2D(detail,faceUV).rgb;
          float front=smoothstep(.044,.122,rest.z)*smoothstep(1.59,1.63,rest.y);
          diffuseColor.rgb*=mix(vec3(1.),stain,front);
          float toes=(1.-smoothstep(.006,.085,rest.y))*smoothstep(.02,.22,rest.z);
          float hands=smoothstep(.421,.552,abs(rest.x))*(1.-smoothstep(1.12,1.23,rest.y));
          diffuseColor.rgb*=mix(vec3(1.),vec3(.56,.38,.34),max(toes,hands));
        `,
            )
            .replace(
              "#include <roughnessmap_fragment>",
              `#include <roughnessmap_fragment>
          float wet=front*(1.-smoothstep(.06,.69,stain.g));
          roughnessFactor=mix(roughnessFactor,.38,wet);
        `,
            );
      };
      break;
    case "Eye":
      mat.color.setRGB(0.43, 0.37, 0.29);
      mat.roughness = 0.33;
      break;
    case "Iris":
      mat.roughness = 0.37;
      mat.onBeforeCompile = (s) => {
        s.vertexShader =
          "varying vec2 iris;\n" +
          s.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\niris=(vec2(abs(position.x),position.y)-vec2(.031,1.736))/.006;",
          );
        s.fragmentShader =
          "varying vec2 iris;\n" +
          s.fragmentShader.replace(
            "#include <map_fragment>",
            `#include <map_fragment>
            float r=length(iris);
            float pupil=smoothstep(.33,.43,r)*(1.-smoothstep(.81,.96,r));
            diffuseColor.rgb=vec3(.004,.003,.002)+pupil*(.46*diffuseColor.rgb+vec3(.034,.029,.025));
          `,
          );
      };
      break;
    case "Cornea":
      mat.color.setRGB(0.12, 0.11, 0.1);
      mat.depthWrite = false;
      mat.opacity = 0.145;
      mat.roughness = 0.11;
      mat.side = T.FrontSide;
      break;
    case "Cloth_shirt": {
      // Sleeves are entirely inside the jacket. Their independent weights can
      // expose shirt triangles when the shoulders extend towards the floor.
      const geo = part.geometry,
        idx = geo.getIndex()!;
      const pos = geo.getAttribute("position");
      const inside = (i: number) => Math.abs(pos.getX(i)) < 0.113;
      const keep = [];
      for (let i = 0; i < idx.count; i += 3) {
        const a = idx.getX(i),
          b = idx.getX(i + 1),
          c = idx.getX(i + 2);
        if (inside(a) || inside(b) || inside(c)) keep.push(a, b, c);
      }
      geo.setIndex(keep);
      mat.color.multiplyScalar(0.71);
      break;
    }
    case "Hair_short02":
      mat.color.multiplyScalar(0.45);
      mat.roughness = 0.59;
      break;
  }
}

// Narrow, irregular clumps trace the curve of the scalp and break up the
// silhouette of the scanned hair. Their roots live in the head bone space.
let fringe: T.BufferGeometry | undefined;
const hair = new T.MeshStandardMaterial({
  color: 0xffffff,
  vertexColors: true,
  roughness: 0.75,
  side: T.DoubleSide,
});
export function addFringe(head: T.Bone) {
  if (!fringe) {
    const coords: number[] = [],
      colors: number[] = [],
      indices: number[] = [];
    let seed = 4567;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const p = new T.Vector3();
    const inv = head.matrixWorld.clone().invert();
    for (let i = 0; i < 41; i++) {
      const bundle = (i - 20) * 3.93 + rand() * 3;
      const drop = rand() ** 3 * 37 - 12 * Math.sin(bundle * 0.058);
      const sway = rand() * 13;
      for (let strand = 0; strand < 5; strand++) {
        const x = bundle + rand() * 3.8 - 1.9;
        const temple = Math.max(0, (Math.abs(x) - 52) / 32);
        const root = 1842 + rand() * 6 - 0.006 * x * x;
        const tip =
          1766 - drop - rand() * 7 - 38 * temple - 7 * Math.sin(x * 0.13);
        const dx = 14 * Math.sin(bundle * 0.08) + rand() * 4 + 16;
        const wobble = sway - 9 + rand() * 1.9;
        const gap = rand() * 5;
        const shade = 0.003 + 0.013 * rand() ** 3;
        const width = 0.35 + 0.81 * rand() ** 2;
        const start = coords.length / 3;
        for (let j = 0; j <= 8; j++) {
          const t = j / 8,
            mid = Math.sin(t * Math.PI);
          const y = root + (tip - root) * t;
          const u =
            x +
            dx * (1 - t) +
            wobble * mid +
            3.4 * Math.sin(bundle * 0.057) * Math.sin(2 * Math.PI * t);
          const z =
            180 +
            gap -
            0.013 * Math.max(0, y - 1799) ** 2 -
            0.122 * Math.max(0, 1791 - y) -
            0.0065 * u * u -
            1.1 * Math.max(0, Math.abs(u) - 65) -
            49 * (1 - t) ** 5;
          for (const side of [-1, 1]) {
            p.set(u + side * width * (1.09 - t * t), y, z + side * 0.24);
            p.multiplyScalar(0.001).applyMatrix4(inv);
            coords.push(p.x, p.y, p.z);
            colors.push(shade, shade * 0.91, shade * 0.79);
          }
          if (j > 0) {
            const id = start + j * 2;
            indices.push(id - 2, id - 1, id, id, id - 1, id + 1);
          }
        }
      }
    }
    fringe = new T.BufferGeometry();
    fringe.setIndex(indices);
    fringe.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
    fringe.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    fringe.computeVertexNormals();
  }
  const mesh = new T.Mesh(fringe, hair);
  mesh.receiveShadow = true;
  head.add(mesh);
}
