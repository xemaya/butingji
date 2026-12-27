// 工作台的推近范围、接触点与握持方向。工具只缩进中心工位，不跟着零件的回摆漂移。
import { V, clamp, lerp } from '../kit.js';
import { IW, GR, TO } from './tools.js';
import { Grip } from '../grip.js';
import { G } from './game.js';

// 视野半宽、接触半径、工具比例
const TABLE = {
  Nut: [0.65, 0.15, 0.42],
  Stop: [0.65, 0.15, 0.42],
  Pin: [0.95, 0.17, 0.49],
  Catch: [0.8, 0.16, 0.43],
  Prime: [0.81, 0.18, 0.45],
  Cart: [0.75, 0.16, 0.4],
  Cup: [0.68, 0.15, 0.39],
  Dust: [0.83, 0.25, 0.42],
  Block: [0.86, 0.19, 0.43],
  Jam: [0.62, 0.112, 0.32],
  Ring: [0.62, 0.108, 0.32],
  Seam: [0.72, 0.052, 0.44],
  Flux: [0.8, 0.083, 0.44],
  Shot: [0.68, 0.124, 0.39],
};
const dimensions = f => TABLE[f.aid ? 'Shot' : f.key];
export const size = f => dimensions(f)[1];
export function close(f) {
  const r = dimensions(f)[0],
    center = f.site || f.hole();
  return G.fit(G.hud.box.bite, center, r, r, f.x ? V(0, 0, 1) : V(0.03, 0.09, 1));
}
export function flat(f, v) {
  const k = G.h / (2 * Math.tan(Math.PI / 10) * close(f).d);
  return { x: k * v.x, y: -k * v.y };
}
export const PUMP = 0.42;
export const grip = new Grip({
  at: f => G.scr(grip.mode === 'drag' ? f.hole() : f.a()),
  press: (f, x, y) => G.press(f, x, y),
  drag: (f, x, y) => G.drag(f, x, y),
  place: (f, x, y) => {
    G.vp = { x, y };
  },
  lift: f => G.lift(f),
  notch: () => {
    G.hud.buzz(6);
    if (grip.mode === 'pump') G.suck(grip.k);
  },
  stroke: (f, k, dk) => {
    if (G.held === f && !f.done) f.stroke(k, dk);
  },
});
export function pose(f, k) {
  const a = -[0.42, 0.48, 0.3, 0.42, 0.1, PUMP][k],
    tilt = [0.92, 0.2, 0.12, 0.42, 0.1, 0.3][k];
  const p = grip.nozzle(G.scr(f.a()));
  if (k === GR && G.held === f) {
    const q = G.scr(f.hole()),
      weight = f.s.k2 || 1;
    p.x = lerp(q.x, G.vp.x, weight);
    p.y = lerp(q.y, G.vp.y, weight);
    p.d = q.d - 0.16;
  }
  if (k === TO && G.weld === f && f.s.m === 'trace') {
    const dx = G.vp.x - p.x,
      dy = G.vp.y - p.y;
    const gain = Math.min(1, 38 / (Math.hypot(dx, dy) || 1));
    p.x += gain * dx;
    p.y += gain * dy;
  }
  if (k === IW && f.s.m === 'tap') {
    p.x += Math.cos(a) * G.kick * 24;
    p.y -= Math.sin(a) * G.kick * 24;
  }
  const mag = dimensions(f)[2];
  return { p, a, tilt, s: clamp(mag, 56 / p.k, 128 / p.k) };
}
