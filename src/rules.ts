export const H = 3.2,
  radius = 0.23;
export type Point = { x: number; z: number };
export type Pos = Point & { y: number };
export type Block = Point & {
  w: number;
  d: number;
  level: number;
  disabled?: boolean;
};
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const clamp = (v: number, min = 0, max = 1) =>
  Math.max(min, Math.min(v, max));
export const onStairs = ({ x, z }: Point) =>
  x > 4 && x < 6 && z >= -3.3 && z <= 2.7;
export const stairHeight = (z: number) => H * clamp((2.7 - z) / 6);
export function blocksAt(
  blocks: Block[],
  x: number,
  z: number,
  level: number,
  r = radius,
) {
  return blocks.some(
    (b) =>
      !b.disabled &&
      (b.level === level || b.level === -1) &&
      Math.abs(b.x - x) < b.w * 0.5 + r &&
      Math.abs(b.z - z) < b.d * 0.5 + r,
  );
}
// The flight has a single walkable surface. Both storeys have a guard along
// its open side, so only the two landings can change the current floor.
export function move(p: Pos, dx: number, dz: number, blocks: Block[]) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.09));
  function tryStep(x: number, z: number) {
    const y = onStairs({ x, z }) ? stairHeight(z) : p.y > H / 2 ? H : 0;
    if (Math.abs(y - p.y) > 0.1 || blocksAt(blocks, x, z, y > H / 2 ? 1 : 0))
      return;
    Object.assign(p, { x, y, z });
  }
  for (let i = 0; i < n; i++) {
    tryStep(p.x + dx / n, p.z);
    tryStep(p.x, p.z + dz / n);
  }
}
// Floor height is measured at the feet. A vertical ray through a slab is
// obstructed even when the horizontal separation is zero.
export function clear(a: Pos, b: Pos, blocks: Block[], width = 0.008) {
  const n = Math.ceil(Math.hypot(dist(a, b), b.y - a.y) / 0.12);
  for (let i = 1; i < n; i++) {
    const f = i / n,
      x = a.x + (b.x - a.x) * f,
      z = a.z + (b.z - a.z) * f,
      y = a.y + (b.y - a.y) * f;
    const floor = onStairs({ x, z }) ? stairHeight(z) : y > H / 2 ? H : 0;
    if (Math.abs(floor - y) > (width > 0.1 ? 0.13 : 0.65)) return false;
  }
  // Clip the segment against each expanded rectangle, including grazing
  // corners between samples. Split at mid-flight for storey-specific walls.
  for (const wall of blocks) {
    if (wall.disabled) continue;
    let lo = 0,
      hi = 1;
    if (wall.level !== -1) {
      const up = wall.level === 1,
        startUp = a.y > H / 2,
        endUp = b.y > H / 2;
      if (startUp !== up && endUp !== up) continue;
      if (startUp !== endUp) {
        const split = (H / 2 - a.y) / (b.y - a.y);
        if (startUp === up) hi = split;
        else lo = split;
      }
    }
    for (const axis of ["x", "z"] as const) {
      const r = (axis === "x" ? wall.w : wall.d) / 2 + width,
        delta = b[axis] - a[axis],
        off = wall[axis] - a[axis];
      if (delta === 0) {
        if (Math.abs(off) >= r) lo = 2;
      } else {
        const u = (off - r) / delta,
          v = (off + r) / delta;
        lo = Math.max(lo, Math.min(u, v));
        hi = Math.min(hi, Math.max(u, v));
      }
      if (lo >= hi) break;
    }
    if (lo < hi) return false;
  }
  return true;
}
// Breadth first search over a 25 cm grid, with the same ramp and AABBs
// as the player. Fall back to the nearest reachable cell near furniture.
export function path(start: Pos, end: Pos, blocks: Block[]) {
  const key = (p: Pos) =>
    Math.round(p.x * 4) + 50 * Math.round(p.z * 4) + (p.y > H / 2 ? 2500 : 0);
  const root = {
    ...start,
  };
  const queue = [root],
    parents = [-1],
    used = new Set([key(root)]);
  let best = Infinity,
    index = 0;
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i],
      score = dist(p, end) + Math.abs(p.y - end.y) * 4;
    if (score < best) {
      best = score;
      index = i;
      if (best < 0.18) break;
    }
    for (const [dx, dz] of [
      [0, 0.25],
      [0, -0.25],
      [0.25, 0],
      [-0.25, 0],
    ]) {
      const x = Math.round(p.x * 4) / 4 + dx,
        z = Math.round(p.z * 4) / 4 + dz;
      if (Math.abs(x) > 5.75 || Math.abs(z) > 4.75) continue;
      const y = onStairs({ x, z }) ? stairHeight(z) : p.y > H / 2 ? H : 0;
      const q = { x, y, z };
      if (
        Math.abs(y - p.y) > 0.2 ||
        used.has(key(q)) ||
        blocksAt(blocks, x, z, y > H / 2 ? 1 : 0, 0.206) ||
        (i === 0 && !clear(start, q, blocks, 0.205))
      )
        continue;
      used.add(key(q));
      parents.push(i);
      queue.push(q);
    }
  }
  const points = [],
    last = queue[index];
  while (index > 0) {
    points.push(queue[index]);
    index = parents[index];
  }
  // Keep the continuous end point on the last segment when possible.
  if (clear(last, end, blocks, 0.205))
    points.unshift({ x: end.x, y: end.y, z: end.z });
  return points.reverse();
}
export const stages = [
  "yard",
  "living",
  "mirror",
  "key",
  "seal",
  "letter",
  "rope",
  "window",
  "hide",
  "search",
  "bar",
  "chain",
  "escape",
  "ending",
] as const;
export type Stage = (typeof stages)[number];
export const act = (s: Stage) =>
  stages.indexOf(s) < 4 ? 1 : stages.indexOf(s) < 8 ? 2 : 3;
export class Story {
  stage: Stage = "yard";
  clues = new Set<string>();
  phone: "silent" | "ringing" | "listening" | "hung-up" = "silent";
  advance(event: string) {
    const s = this.stage;
    if (s === "living") {
      if (["clock", "photo", "phone"].includes(event)) {
        this.clues.add(event);
        if (this.phone === "silent") this.phone = "ringing";
      } else if (event === "rotary" && this.phone === "ringing")
        this.phone = "listening";
      else if (event === "hangup" && this.phone === "listening")
        this.phone = "hung-up";
      if (this.clues.size !== 3 || this.phone !== "hung-up") return;
    } else if (s !== event || s === "ending") return;
    this.stage = stages[stages.indexOf(s) + 1];
  }
}
export function exposed(distance: number, cosAngle: number, visible: boolean) {
  return visible && distance <= 7 && cosAngle > 0.9;
}
export function concealed(inside: boolean, torch: boolean, breath: boolean) {
  return inside && !torch && breath;
}

export function searchCue(seconds: number) {
  const ease = (t: number) => {
    const f = clamp(t);
    return f * f * (3 - 2 * f);
  };
  return {
    bend: ease((seconds - 2.1) / 1.45) * (1 - ease((seconds - 7.2) / 1.55)),
    inspecting: seconds > 0 && seconds < 8.75,
    leave: seconds >= 9,
    done: seconds >= 15,
  };
}
