import * as T from "three";
import { box, group, lamp, oval, type Mats } from "./model";
import { clamp } from "./rules";
import { camera } from "./render";
import type { AudioField } from "./audio";
import { Professor } from "./professor";
export function epilogue(m: Mats, actor: Professor) {
  const room = group(50, 0, 0);
  room.visible = false;
  box(m.floor, 0, -0.09, 0, 6, 0.18, 6, room);
  box(m.wall, -2.14, 1.55, -2, 2, 3.1, 0.15, room);
  box(m.wall, 2.14, 1.55, -2, 2, 3.1, 0.15, room);
  box(m.wall, 0, 0.428, -2, 2.32, 0.86, 0.15, room);
  box(m.wall, 0, 2.81, -2, 2.32, 0.58, 0.15, room);
  box(m.ceil, 0, 3.15, 0, 6, 0.1, 6, room);
  for (const side of [-1, 1])
    box(m.wall, side * 3, 1.55, 0, 0.15, 3.1, 6, room);
  box(m.trim, 0, 0.86, -2, 2.6, 0.12, 0.43, room);
  box(m.glass, 0, 1.68, -3.34, 5.12, 4.1, 0.1, room);
  for (const x of [-1.12, 0, 1.12])
    box(m.paint, x, 1.68, -2, 0.074, 1.72, 0.11, room);
  for (const s of [-1, 1])
    for (let i = 0; i < 12; i++)
      box(
        m.cloth,
        s * (1.04 + i * 0.065),
        1.55,
        -1.75 + 0.048 * Math.sin(i * 1.98),
        0.071,
        2.88,
        0.083,
        room,
      );
  box(m.wood, -1.32, 0.38, -1.04, 0.73, 0.76, 0.75, room);
  box(m.cloth, -0.87, 0.44, 1, 2.64, 0.84, 1.99, room);
  oval(m.cloth, -1.37, 0.88, 0.512, 0.38, 0.175, 0.63, room);
  box(m.brass, -1.36, 1.06, -1, 0.05, 0.62, 0.05, room);
  oval(
    new T.MeshBasicMaterial({ color: 0xffc988 }),
    -1.36,
    1.33,
    -1,
    0.21,
    0.2,
    0.21,
    room,
  );
  lamp(0xffb26b, 1.85, -1.39, 1.28, -0.68, 4, room);
  const latch = box(m.brass, 0.04, 1.41, -1.91, 0.248, 0.046, 0.075, room);
  let prev = 0;
  const cold = lamp(0xacc6e9, 0, 50.29, 1.81, -1.829, 1.8);
  return (
    t: number,
    audio: AudioField,
    say: (s: string, d: number) => void,
  ) => {
    room.visible = true;
    const cue = (time: number) => prev < time && t >= time;
    if (cue(0.96)) say("三天后　·　你的卧室　·　凌晨 02:17", 2.94);
    camera.position.set(50.57, 1.18 + 0.23 * clamp((t - 4) / 3), 0.78);
    camera.rotation.set(
      -0.38 + 0.47 * clamp((t - 4) / 4),
      0.49 - 0.45 * clamp((t - 5) / 3.6),
      -0.12 + 0.12 * clamp((t - 4) / 2),
    );
    latch.position.x = 0.04 + 0.154 * clamp((t - 7.48) * 5);
    if (cue(7.48)) audio.play("click", { x: 50, y: 1.4, z: -2 });
    actor.root.visible = t > 8.47 && t < 9.38;
    cold.intensity = actor.root.visible ? 2.17 : 0;
    if (actor.root.visible) {
      actor.root.position.set(50.49, 0, -2.96 + 0.54 * clamp((t - 8.47) * 4));
      actor.root.rotation.y = 0;
      actor.pose(Math.min(0.1, t - prev), t, camera.position);
    }
    if (cue(8.5)) {
      audio.play("thump");
      audio.voice(
        "wait",
        { x: 49.6, y: 1.51, z: 0.94 },
        { x: 51.56, y: 1.45, z: 0.96 },
      );
    }
    if (cue(12.48)) {
      audio.voice("ending", camera.position);
    }
    prev = t;
    return clamp((t - 4) * 0.79) * clamp((9.39 - t) * 14);
  };
}
