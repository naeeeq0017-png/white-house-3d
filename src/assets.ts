import { ageMaterials } from "./complexion";
import * as T from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { group, v } from "./model";

const names = [
  "professor",
  "butsudan-cabinet",
  "grandfather-clock",
  "picture-frame",
  "rocking-chair",
  "rubber-boots",
  "wooden-lantern",
] as const;
type Asset = (typeof names)[number];
const cache = new Map<Asset, GLTF>();
export async function loadModels() {
  const loader = new GLTFLoader();
  await Promise.all(
    names.map(async (name) => {
      const model = await loader.loadAsync("./models/" + name + ".glb");
      model.scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.castShadow = o.receiveShadow = true;
          if (o instanceof T.SkinnedMesh) {
            o.frustumCulled = false;
            if (name === "professor") ageMaterials(o);
          }
          if (o.material.name.includes("glass")) {
            o.material.transparent = true;
            o.material.opacity = 0.24;
            o.material.depthWrite = false;
          }
        }
      });
      cache.set(name, model);
    }),
  );
}
export function furniture(
  name: Exclude<Asset, "professor">,
  height: number,
  x: number,
  y: number,
  z: number,
  yaw = 0,
) {
  const obj = cache.get(name)!.scene.clone();
  const pivot = group(x, y, z);
  const bounds = new T.Box3().setFromObject(obj, true);
  const scale = height / bounds.getSize(v()).y;
  const center = bounds.getCenter(v());
  obj.scale.multiplyScalar(scale);
  obj.position.sub(v(center.x, bounds.min.y, center.z).multiplyScalar(scale));
  pivot.add(obj);
  pivot.rotation.y = yaw;
  return pivot;
}
export function body() {
  const gltf = cache.get("professor")!;
  return { model: clone(gltf.scene), actions: gltf.animations };
}
