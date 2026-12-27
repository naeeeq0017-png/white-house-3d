import * as T from "three";
import { Professor } from "./professor";
import { camera, renderer } from "./render";
import { v, face, group, lower, world, painted, PI, rand } from "./model";
import type { AudioField } from "./audio";
import type { AfterCall } from "./encounter";
import { clamp } from "./rules";

const screen = v(-5.68, 1.37, 1.003);
// Render a moving, jointed caster from the moon's direction. Only its
// penumbra reaches the rice paper, behind the physical wooden lattice.
function projection() {
  const scene = new T.Scene(),
    actor = new Professor();
  scene.add(actor.root);
  actor.root.visible = true;
  scene.background = new T.Color(0xffffff);
  scene.overrideMaterial = new T.MeshBasicMaterial({ color: 0 });
  const lens = new T.OrthographicCamera(-0.73, 0.73, 1.275, -1.275, 0.1, 8);
  lens.position.set(0, 1.37, 3.4);
  const map = new T.WebGLRenderTarget(192, 336);
  const ink = new T.ShaderMaterial({
    uniforms: { image: { value: map.texture }, density: { value: 0 } },
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D image;uniform float density;varying vec2 p;
      void main(){
        float shadow=0.;
        for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){
          shadow+=1.-texture2D(image,p+vec2(float(i)*.009,float(j)*.005)).r;
        }
        gl_FragColor=vec4(.001,.002,.004,density*shadow*.0397);
      }`,
  });
  const pane = face(
    ink,
    -5.686,
    screen.y,
    screen.z,
    1.46,
    2.55,
    group(),
    PI / 2,
  );
  pane.visible = false;
  const ray = new T.Raycaster();
  return {
    view() {
      const delta = screen.clone().sub(camera.position);
      const d = delta.length();
      const ndc = screen.clone().project(camera);
      const inView =
        ndc.z < 1 &&
        ndc.z > 0 &&
        Math.abs(ndc.x) < 1.08 + 0.6 / d &&
        Math.abs(ndc.y) < 1.06 + 1.3 / d;
      if (!inView) return { looking: false, inView };
      ray.set(camera.position, delta.normalize());
      ray.far = d - 0.09;
      const blocked = ray.intersectObjects([world, lower], true).some((hit) => {
        const mat = (hit.object as T.Mesh).material;
        return mat instanceof T.Material && !mat.transparent;
      });
      return {
        looking: !blocked && Math.abs(ndc.x) < 0.81 && Math.abs(ndc.y) < 0.84,
        inView: !blocked,
      };
    },
    draw(show: boolean, dt: number, t: number, age: number) {
      pane.visible = show;
      if (!show) return;
      actor.root.position.set(0.086, 0.058, 0);
      actor.root.rotation.y = -0.35;
      actor.root.scale.setScalar(1.25);
      actor.pose(dt, t, v(-0.63, 1.34, 2));
      ink.uniforms.density.value = clamp(age * 2);
      const old = renderer.getRenderTarget();
      renderer.setRenderTarget(map);
      renderer.render(scene, lens);
      renderer.setRenderTarget(old);
    },
  };
}

// Heel, lateral arch, metatarsals and five separate pads. Uneven transfer
// and a narrow rim of water catch the torch differently from the dry floor.
function wetFoot() {
  const map = painted(160, 320, (c) => {
    c.fillStyle = "#aaa186";
    c.shadowColor = "#a6bfca";
    c.shadowBlur = 3;
    const pad = (x: number, y: number, w: number, h: number, r: number) => {
      c.beginPath();
      c.ellipse(x, y, w, h, r, 0, 2 * PI);
      c.fill();
    };
    pad(77, 248, 36, 45, -0.16);
    pad(105, 184, 14, 60, 0.16);
    pad(75, 111, 54, 48, -0.23);
    pad(105, 144, 23, 44, -0.18);
    for (let i = 0; i < 5; i++)
      pad(32 + 25 * i, 35 + 2.6 * i * i, 14 - i * 1.9, 20 - i * 2.6, -0.14);
    c.shadowBlur = 0;
    for (let i = 0; i < 85; i++)
      pad(
        12 + rand() * 136,
        14 + rand() * 293,
        0.5 + rand() * 2,
        rand() * 3.6,
        rand(),
      );
    c.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 2100; i++) {
      c.globalAlpha = rand() * 0.92;
      pad(rand() * 160, rand() * 320, rand() * 3, rand() * 2.8, rand());
    }
    for (let i = 0; i < 9; i++) c.fillRect(0, rand() * 300, 160, rand() * 3);
  });
  return new T.MeshStandardMaterial({
    map,
    transparent: true,
    depthWrite: false,
    roughness: 0.18,
    color: 0x2e231a,
    emissive: 0x283037,
    emissiveIntensity: 0.5,
    opacity: 0.95,
  });
}

export class Haunting {
  anchor = v();
  private shadow = projection();
  private material = wetFoot();
  private tracks = Array.from({ length: 12 }, () => {
    const mark = face(this.material, 0, 0.007, 0, 0.177, 0.35, group());
    mark.visible = false;
    return mark;
  });
  prime(show: boolean) {
    this.shadow.draw(show, 0, 0, 0);
    const first = this.tracks[0];
    first.position.set(0, 0.007, 1.26);
    first.rotation.x = -PI / 2;
    first.visible = show;
  }
  private wetTime = 0;
  private printed = false;
  private reveal = 0;
  update(state: AfterCall, dt: number, t: number, audio: AudioField) {
    if (state.phase === "still" || this.printed) return;
    const prev = state.steps,
      view = state.cast ? this.shadow.view() : null;
    state.tick(dt, !!view?.looking, !!view?.inView);
    if (state.steps > prev) {
      const step = v(1.35 - prev * 2.37, 3.28, 0.83 + prev * 0.17);
      audio.play("ghost", step, 1.24, true);
      if (prev === 2) audio.foley("floor-creak", v(-5.45, 1.51, 1.11), 0.76);
    }
    if (state.cast) this.reveal += dt;
    this.shadow.draw(state.cast, dt, t, this.reveal);
    if (state.phase !== "prints") return;
    this.wetTime += dt;
    const a = v(-1.16, 0, 1.08),
      b = this.anchor;
    const n = Math.min(
      this.tracks.length,
      Math.ceil(a.distanceTo(b) / 0.435) + 1,
    );
    for (let i = 0; i < n; i++) {
      const q = i / (n - 1),
        side = i % 2 === 0 ? 1 : -1;
      const foot = this.tracks[i];
      if (this.wetTime < 0.21 * i) return;
      if (foot.visible) continue;
      foot.position.lerpVectors(a, b, q);
      foot.position.y = 0.006;
      foot.position.z += Math.sin(q * PI) * 0.21 + side * 0.087 * (1 - q ** 8);
      foot.rotation.set(
        -PI / 2,
        Math.atan2(a.x - b.x, a.z - b.z - 0.64 * Math.cos(q * PI)) +
          side * 0.11,
        0,
        "YXZ",
      );
      foot.scale.x = side;
      foot.visible = true;
    }
    this.printed = true;
  }
}
