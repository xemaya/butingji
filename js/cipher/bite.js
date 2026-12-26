// 咬住的接线：每种故障从哪边看、镜头推多近、工具多大。手势怎么换算在 ../grip.js，点按规则在 ../hud.js
import { V } from '../kit.js';
import { Grip, BY, MODE } from '../grip.js';
import { G } from './game.js';

// r 推近后画面半宽多少，p 零件半径，s 工具大小，都是世界单位；d 镜头在哪一边；up 往哪边多让一点，凸块转一圈要看得全
const DRUM = V(.10, .16, 1), SIDE = V(-.24, .26, 1), T = {
  Copper: { r: .70, p: .17, s: .4, d: DRUM },
  Screw: { r: .74, p: .10, s: .34, d: DRUM }, Hair: { r: .80, p: .12, s: .42, d: DRUM, hub: .6 }, Skew: { r: .74, p: .10, s: .36, d: DRUM }, Cup: { r: .74, p: .10, s: .36, d: DRUM },
  Slip: { r: .62, p: .17, s: .42, d: SIDE }, Leak: { r: .64, p: .14, s: .40, d: SIDE }, Relay: { r: .72, p: .14, s: .40, d: V(.10, .34, 1) }, Wire: { r: .82, p: .10, s: .34, d: V(-.10, .16, 1) }, Lamp: { r: .90, p: .10, s: .34, d: DRUM },
  Motor: { r: .62, p: .11, s: .38, d: V(0, .34, 1) }, Plug: { r: .74, p: .15, s: .44, d: DRUM }, Ring: { r: .74, p: .26, s: .50, d: V(-.10, .52, 1) }, Plate: { r: .82, p: .24, s: .46, d: V(-.10, .52, 1) }, Join: { r: .78, p: .22, s: .46, d: V(-.10, .40, 1) },
};
const row = f => T[f.kind];
export const size = f => row(f).p;
export function close(f) { // 零件放进界面让出来的空处
  const t = row(f), at = f.mid ? f.mid() : f.kind === 'Plug' || f.kind === 'Plate' ? (f.home ||= f.a()).clone() : f.a(); if (t.hub) at.lerp(f.hub(), t.hub); return G.fit(G.hud.box.bite, at, t.r * 1.25, t.r, t.d);
}
export function spec(f) {
  const mode = MODE[BY.indexOf(f.by)]; if (mode === 'trace') return { mode, gain: 1, base: () => G.scr(f.at(0)) }; if (mode === 'drag') return { mode, gain: 1.2, max: 130 }; return { mode };
}
export const grip = new Grip({
  at: f => G.scr(f.a()), press: (f, x, y) => G.press(f, x, y), drag: (f, x, y) => G.drag(f, x, y),
  place: (f, x, y) => { G.vp = { x, y }; }, lift: f => G.lift(f), notch: () => G.hud.buzz(6),
});
export function pose(f) { // 咬着的工具画在哪：v 工具头，s 大小，a 手柄朝向（逆时针，朝右上才不挡零件和提示），tilt 往外翘多少
  const q = { v: f.a(), s: row(f).s, a: .42, tilt: .25 };
  if (f.by === 'turn') { q.a = -grip.ang; q.tilt = .06; }
  if (f.by === 'drag') { if (f.kind === 'Hair') q.v.add(V(.16 + .16 * f.out, -.06 - .10 * f.out, .06)); q.a = f.kind === 'Hair' ? -.12 : .5; }
  if (f.by === 'trace') { q.a = .5; if (G.weld === f) { const s = G.scr(q.v), x = G.vp.x - s.x, y = G.vp.y - s.y, k = Math.min(1, 40 / (Math.hypot(x, y) || 1)); q.v = G.wld(s.x + x * k, s.y + y * k, s.d); } }
  if (f.kind === 'Skew') q.v.add(V(0, .34, -.06));
  q.v.add(V(0, 0, .10)); return q;
}
