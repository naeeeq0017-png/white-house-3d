import * as T from "three";
import { blocks, scene, at, v, rand, tex } from "./model";
import { clamp, blocksAt, H } from "./rules";
export const renderer = new T.WebGLRenderer({
  powerPreference: "high-performance",
  antialias: false,
});
document.body.prepend(renderer.domElement);
renderer.localClippingEnabled = true;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.85;
scene.fog = new T.FogExp2(0x030507, 0.088);
scene.background = new T.Color(0x030507);
const ambient = at(new T.AmbientLight(0xb9cadf, 0.022), 0, 0, 0);
const hemi = at(new T.HemisphereLight(0xabc9ff, 0x554438, 0.04), 0, 0, 0);
const moon = at(new T.DirectionalLight(0xafcee7, 1.3), -9, 11, 6);
const sky = at(
  new T.Mesh(
    new T.SphereGeometry(67, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { time: { value: 0 } },
      vertexShader: `varying vec3 ray;
void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 ray;
uniform float time;
float hash(vec2 p){return fract(sin(dot(p,vec2(41.31,73.79)))*4529.51);}
float noise(vec2 p){
vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);}
void main(){
vec3 d=normalize(ray);
float h=max(.0,d.y),r=length(d-normalize(vec3(.53,.76,-1.)));
vec2 p=d.xz/(h+.11)*2.+time*.004;
float n=0.,s=.54;for(int i=0;i<6;i++){n+=noise(p)*s;p=mat2(1.8,1.1,-1.1,1.8)*p;s*=.51;}
vec3 c=vec3(.14,.2,.24)*exp(-h*3.)+vec3(.009,.015,.029);
c+=vec3(.6,.74,.85)*(.004/(r*r+.007)+2.*(1.-smoothstep(.041,.043,r)));
c*=mix(.18,1.12,smoothstep(.16,.83,n));
gl_FragColor=vec4(c,1.);}`,
    }),
  ),
  0,
  0,
  0,
);
export const camera = new T.PerspectiveCamera(68, 1, 0.035, 90);
camera.rotation.order = "YXZ";
const core = at(new T.SpotLight(0xffedce, 0, 17, 0.49, 0.59, 1.68), 0, 0, 0);
const spill = at(new T.SpotLight(0xe1e8ee, 0, 13, 0.95, 0.92, 1.72), 0, 0, 0);
const flash = at(new T.PointLight(0xe0eeff, 0, 14, 1.6), 0, 0, 0);
core.castShadow = true;
core.shadow.mapSize.set(1024, 1024);
core.shadow.camera.near = 0.06;
core.shadow.bias = -0.00022;
core.shadow.normalBias = 0.012;
core.shadow.focus = 1.05;
scene.add(core.target);
spill.target = core.target;
const aim = v(),
  velocity = v(),
  forward = v();
const dustGeo = new T.BufferGeometry();
const particles = new Float32Array(550 * 3).map(() => rand() * 8 - 4);
dustGeo.setAttribute("position", new T.BufferAttribute(particles, 3));
const dust = at(
  new T.Points(
    dustGeo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: {
        time: { value: 0 },
        dir: { value: aim },
        power: { value: 0 },
        yard: { value: 0 },
      },
      vertexShader: `uniform float time,power,yard;uniform vec3 dir;
varying float a;
void main(){vec3 p=mod(position-cameraPosition+vec3(.08*sin(time*.7+position.z),time*.053,.05*time)+4.,8.)-4.;
float d=length(p);a=(.12*yard+.31*power*smoothstep(.78,.98,dot(normalize(p),dir)))*smoothstep(.12,.8,d)*(1.-smoothstep(2.7,4.,d));
gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+p,1.);
gl_PointSize=clamp(4./d,1.,6.);}`,
      fragmentShader: `varying float a;void main(){gl_FragColor=vec4(.85,.87,.9,a*(1.-smoothstep(.05,.5,length(gl_PointCoord-.5))));}`,
    }),
  ),
  0,
  0,
  0,
);
dust.frustumCulled = false;
const target = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType });
const post = new T.Scene(),
  screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const u = {
  adapted: { value: 0 },
  tear: { value: 0 },
  frame: { value: target.texture },
  time: { value: 0 },
  fear: { value: 0 },
  dv: { value: 0 },
  burst: { value: 0 },
  fade: { value: 1 },
  yard: { value: 1 },
};
post.add(
  new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: u,
      vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `
varying vec2 st;
uniform sampler2D frame;
uniform float time,fear,dv,burst,fade,yard,tear,adapted;
void main(){
vec2 p=st-.5;
float r=dot(p,p),beat=.5+.5*sin(time*6.8);
vec2 uv=.5+p*(.968+.07*r-fear*(.008+.012*beat));
float panic=smoothstep(.4,.98,fear);
float line=step(.905,fract(sin(floor(time*11.))*199.51))*panic;
uv.x+=line*.034*sin(floor(st.y*107.)*9.+time*118.)*step(.7,sin(st.y*29.+time*21.));
uv.x+=tear*(.057*sin(st.y*226.+time*60.)+.086*step(.63,fract(st.y*4.+time*11.)));
vec2 delta=p*(.00068+panic*(.004+.015*beat));
vec3 c=vec3(texture2D(frame,uv+delta).r,texture2D(frame,uv).g,texture2D(frame,uv-delta).b);
float y=dot(c,vec3(.28,.58,.14));
// Lift dim wood and door frames after the torch goes out. Leave highlights alone.
c+=(.069+adapted*.099)*(1.-yard)*vec3(.8,1.,1.1)*sqrt(max(y,0.))*(1.-smoothstep(.01,.133,y));
c=mix(c,vec3(y),.21);
c+=vec3(.0021,.004,.0051)*(1.-smoothstep(.002,.18,y))*(1.-.56*yard);
c=mix(c,c*vec3(.78,.94,1.05),.5*yard);
c=mix(c,vec3(.48,1.,.74)*(3.57*y+.021)+.12*c,dv);
c+=burst*burst*.07;
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
float grain=fract(52.982*fract(dot(gl_FragCoord.xy+floor(time*24.)*13.,vec2(.06711056,.00583715))))-.5;
c=gl_FragColor.rgb;
c*=1.-smoothstep(.035,.53,r)*(.52+.14*fear);
c+=grain*(.032+dv*.043+fear*.025)-dv*.017*(1.+sin(gl_FragCoord.y*2.1));
gl_FragColor=vec4(c*fade,1.);
}`,
    }),
  ),
);
let sceneScale = 1,
  sampledTime = 0,
  sampledFrames = 0;
function fitTarget() {
  const { width, height } = renderer.domElement;
  target.setSize(Math.ceil(width * sceneScale), Math.ceil(height * sceneScale));
}
// Scale just the 3D buffer, preserving the film pass, captions and viewfinder
// at native resolution. Long averaging windows avoid resizing during a scare.
export function sampleFrame(seconds: number) {
  if (seconds <= 0 || seconds > 0.3 || document.hidden) return;
  sampledTime += seconds;
  if (++sampledFrames < 105) return;
  const fps = sampledFrames / sampledTime;
  const next = clamp(
    sceneScale + (fps < 50 ? -0.1 : fps > 58 ? 0.05 : 0),
    0.65,
    1,
  );
  if (next !== sceneScale) {
    sceneScale = next;
    fitTarget();
  }
  sampledTime = sampledFrames = 0;
}
function resize() {
  const w = innerWidth,
    h = innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(
    Math.min(devicePixelRatio, 1.5, Math.sqrt(2100000 / (w * h))),
  );
  renderer.setSize(w, h);
  fitTarget();
}
resize();
window.addEventListener("resize", resize);
// Only six local lights enter the PBR shader. Keep the count stable across
// floors so crossing a doorway does not compile a new family of programs.
const pool = Array.from({ length: 6 }, () => at(new T.PointLight(), 0, 0, 0));
const lights: { light: T.PointLight; p: T.Vector3; weight: number }[] = [];
function localLights() {
  if (!lights.length)
    scene.traverse((n) => {
      if (n instanceof T.PointLight && n !== flash && !pool.includes(n)) {
        n.layers.set(2);
        lights.push({ light: n, p: v(), weight: 0 });
      }
    });
  for (const entry of lights) {
    const { light, p } = entry;
    light.getWorldPosition(p);
    const d = p.distanceTo(camera.position);
    entry.weight =
      (light.intensity * Math.max(0, 1 - d / (light.distance + 2)) ** 2) /
      (0.4 + d * d);
  }
  lights.sort((a, b) => b.weight - a.weight);
  for (const [i, l] of pool.entries()) {
    const { light, p } = lights[i];
    l.position.copy(p);
    l.color.copy(light.color);
    l.intensity = light.intensity;
    l.distance = light.distance;
  }
}
export function draw(
  t: number,
  dt: number,
  yard: boolean,
  torch: boolean,
  dv: boolean,
  burst: number,
  fear: number,
  fade: number,
  bob: number,
  snap = false,
  distance = Infinity,
  tear = 0,
) {
  if (!core.map) core.map = tex("flashlight-cookie");
  camera.getWorldDirection(forward);
  if (snap || aim.lengthSq() < 0.1) {
    aim.copy(forward);
    velocity.setScalar(0);
  }
  for (let left = dt; left > 0; left -= 0.01) {
    const step = Math.min(0.01, left);
    velocity
      .addScaledVector(forward.clone().sub(aim), step * 1000)
      .multiplyScalar(Math.exp(-step * 48));
    aim.addScaledVector(velocity, step);
  }
  const dir = aim.clone().normalize();
  const hand = v(0.115, -0.135 + bob * 0.35, 0.025).applyQuaternion(
    camera.quaternion,
  );
  core.position.copy(camera.position).add(hand);
  spill.position.copy(core.position);
  flash.position.copy(camera.position);
  core.target.position.copy(camera.position).addScaledVector(dir, 3.5);
  core.target.position.y += bob;
  const strength = torch
    ? fear > 0.38 && Math.sin(t * 39) * Math.cos(t * 17) > 1.43 - fear * 0.7
      ? 0.26
      : 1 - 0.05 * fear * rand()
    : 0;
  const compensation = clamp((distance - 0.42) / 1.85, 0.055, 1) ** 1.68;
  // Expose for nearby walls and doors as well as the approaching face.
  let bounce = 1;
  if (strength) {
    const p = camera.position;
    for (let r = 0.22; r < 1.78; r += 0.07) {
      const y = p.y + dir.y * r;
      if (
        y < 0.05 ||
        y > 6.12 ||
        blocksAt(
          blocks,
          p.x + dir.x * r,
          p.z + dir.z * r,
          p.y > H ? 1 : 0,
          0.025,
        )
      ) {
        bounce = clamp((r / 1.75) ** 1.48, 0.07, 1);
        break;
      }
    }
  }
  const ev = Math.min(bounce, compensation);
  core.intensity = 46 * strength * ev;
  spill.intensity = 6.4 * strength * Math.sqrt(ev);
  flash.intensity = burst * 64;
  // Changing castShadow recompiles every lit material during a hiding sequence.
  renderer.shadowMap.autoUpdate = !!strength;
  sky.visible = yard;
  sky.position.copy(camera.position);
  sky.material.uniforms.time.value = t;
  moon.intensity = yard ? 3.55 : 0;
  hemi.intensity = yard ? 1.12 : 0.082;
  ambient.intensity = yard ? 0.09 : 0.022;
  const d = dust.material.uniforms;
  d.time.value = t;
  d.power.value = strength;
  d.yard.value = +yard;
  u.tear.value = tear;
  u.adapted.value = T.MathUtils.damp(
    u.adapted.value,
    !yard && !torch && !dv && !burst ? 1 : 0,
    torch ? 9 : 1.28,
    dt,
  );
  u.time.value = t;
  u.fear.value = clamp(fear);
  u.dv.value = +dv;
  u.burst.value = burst;
  u.fade.value = fade;
  u.yard.value = +yard;
  localLights();
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(post, screen);
}
