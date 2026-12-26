import * as T from "three";
import { scene, at, v, rand } from "./model";
import { clamp } from "./rules";
export const renderer = new T.WebGLRenderer({
  powerPreference: "high-performance",
  antialias: false,
});
document.body.prepend(renderer.domElement);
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
const core = at(new T.SpotLight(0xfff1d7, 0, 17, 0.37, 0.8, 1.68), 0, 0, 0);
const spill = at(new T.SpotLight(0xe1e8ee, 0, 13, 0.95, 0.92, 1.72), 0, 0, 0);
const flash = at(new T.PointLight(0xe0eeff, 0, 14, 1.6), 0, 0, 0);
core.castShadow = true;
core.shadow.mapSize.set(1024, 1024);
core.shadow.camera.near = 0.06;
core.shadow.bias = -0.00022;
core.shadow.normalBias = 0.012;
core.shadow.focus = 1.35;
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
uniform float time,fear,dv,burst,fade,yard;
void main(){
vec2 p=st-.5;
float r=dot(p,p),beat=.5+.5*sin(time*6.8);
vec2 uv=.5+p*(.968+.07*r-fear*(.008+.012*beat));
vec2 delta=p*(.001+fear*(.002+.009*beat));
vec3 c=vec3(texture2D(frame,uv+delta).r,texture2D(frame,uv).g,texture2D(frame,uv-delta).b);
float y=dot(c,vec3(.28,.58,.14));
c=mix(c,vec3(y),.19);
c=mix(c,c*vec3(.78,.94,1.05),.5*yard);
c=mix(c,vec3(.48,1.,.74)*(4.3*y+.024)+.12*c,dv);
c+=burst*burst*.121;
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
float grain=fract(52.982*fract(dot(gl_FragCoord.xy+floor(time*24.)*13.,vec2(.06711056,.00583715))))-.5;
c=gl_FragColor.rgb;
c*=1.-smoothstep(.035,.53,r)*(.82+.13*fear);
c+=grain*(.042+dv*.043+fear*.025)-dv*.017*(1.+sin(gl_FragCoord.y*2.1));
gl_FragColor=vec4(c*fade,1.);
}`,
    }),
  ),
);
function resize() {
  const w = innerWidth,
    h = innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(
    Math.min(devicePixelRatio, 1.5, Math.sqrt(2100000 / (w * h))),
  );
  renderer.setSize(w, h);
  target.setSize(renderer.domElement.width, renderer.domElement.height);
}
resize();
window.addEventListener("resize", resize);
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
) {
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
    ? fear > 0.38 && Math.sin(t * 39) * Math.cos(t * 17) > 1.2 - fear
      ? 0.045
      : 1 - 0.05 * fear * rand()
    : 0;
  core.intensity = 32 * strength;
  spill.intensity = 10 * strength;
  flash.intensity = burst * 144;
  core.castShadow = !!strength;
  sky.position.copy(camera.position);
  sky.material.uniforms.time.value = t;
  moon.intensity = yard ? 3.55 : 0;
  hemi.intensity = yard ? 1.12 : 0.04;
  ambient.intensity = yard ? 0.09 : 0.022;
  const d = dust.material.uniforms;
  d.time.value = t;
  d.power.value = strength;
  d.yard.value = +yard;
  u.time.value = t;
  u.fear.value = clamp(fear);
  u.dv.value = +dv;
  u.burst.value = burst;
  u.fade.value = fade;
  u.yard.value = +yard;
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(post, screen);
}
