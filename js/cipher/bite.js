// 咬住的接线：每种故障从哪边看、镜头推多近、工具多大、怎么拿。手势换算在 ../grip.js，用哪种手势在 ../chain.js，点按规则在 ../hud.js
import { V, lerp, clamp, sm } from '../kit.js';
import { IW, GR, TO, LN, XR, PU } from './tools.js';
import { Grip } from '../grip.js';
import { G } from './game.js';

const TN = Math.tan(18 * Math.PI / 180), kind = f => f.constructor.name;
// r 推近后画面半高多少，p 零件半径，s 工具大小，都是世界单位；d 镜头在哪一边
const DRUM = V(.10, .14, 1), SIDE = V(-.22, .24, 1), T = {
  Screw: { r: .74, p: .12, s: .36, d: DRUM }, Brush: { r: .78, p: .11, s: .36, d: DRUM }, Skew: { r: .76, p: .12, s: .36, d: DRUM }, Squeal: { r: .74, p: .15, s: .38, d: DRUM }, Tooth: { r: .84, p: .17, s: .38, d: V(.06, .08, 1) },
  Leak: { r: .66, p: .07, s: .34, d: SIDE }, Slip: { r: .68, p: .16, s: .36, d: SIDE }, Cut: { r: .52, p: .06, s: .28, d: V(-.14, .10, 1) }, Relay: { r: .66, p: .15, s: .36, d: V(.05, .32, 1) }, Bar: { r: .66, p: .07, s: .34, d: V(-.10, .22, 1) }, Lamp: { r: .72, p: .07, s: .34, d: V(.05, .10, 1) },
  Motor: { r: .68, p: .12, s: .36, d: V(.08, .52, 1) }, Plug: { r: .74, p: .15, s: .38, d: DRUM }, Clutch: { r: .55, p: .20, s: .34, d: V(-.10, .56, 1) }, Shot: { r: .66, p: .12, s: .36, d: V(-.10, .28, 1) },
};
for (const k in T) T[k].n = T[k].d.clone().normalize();
const of = f => T[kind(f)] || T.Screw;
export const size = f => of(f).p;
export function close(f) { // 零件放进界面让出来的空处。一处修到底都是同一个机位，换一步不挪镜头
  const t = of(f); f.look ||= (f.L ? f.mid() : f.pos).clone(); return G.fit(G.hud.box.bite, f.look, t.r * 1.2, t.r, t.d);
}
// 一个方向在推近以后的画面里是多少像素，往下为正。镜头还在路上也按到位以后算
export const flat = (f, o) => { const n = of(f).n, R = V(0, 1, 0).cross(n).normalize(), q = G.h / 2 / TN / close(f).d; return { x: o.dot(R) * q, y: -o.dot(n.clone().cross(R)) * q }; };

// 拿在手里的样子：a 手柄朝向（逆时针），tilt 翘起多少。手柄一律朝右下，像从屏幕外面伸进来
const HOLD = []; HOLD[IW] = { a: -.42, tilt: .92 }; HOLD[GR] = { a: -.50, tilt: .20 }; HOLD[TO] = { a: -.30, tilt: .12 }; HOLD[LN] = { a: -.42, tilt: .42 }; HOLD[XR] = { a: -.10, tilt: .10 }; HOLD[PU] = { a: -.42, tilt: .30 };
export const PUMP = -HOLD[PU].a; // 气压枪的手柄在屏幕上朝哪边：往这边拉是吸，反过来推是打
export const grip = new Grip({
  at: f => G.scr(grip.mode === 'drag' ? f.hole() : f.a()), press: (f, x, y) => G.press(f, x, y), drag: (f, x, y) => G.drag(f, x, y),
  place: (f, x, y) => { G.vp = { x, y }; }, lift: f => G.lift(f), notch: () => G.hud.buzz(6), stroke: (f, k, dk) => { if (G.held === f) f.stroke(k, dk); },
});

// 咬着的工具画在哪：p 屏幕位置，s 大小，a 手柄朝向，ty 翘起多少
export function pose(f, tool) {
  const t = of(f), h = HOLD[tool], q = { s: t.s, a: h.a, ty: h.tilt, up: .34 }, v = f.a();
  if (tool === GR && G.held === f) { const c = G.scr(f.hole()), k = f.s.k2 || 1; q.p = { ...c, x: lerp(c.x, G.vp.x, k), y: lerp(c.y, G.vp.y, k), d: c.d - .2 }; }
  else if (tool === TO && G.weld === f && f.s.m === 'trace') { const s = G.scr(v), x = G.vp.x - s.x, y = G.vp.y - s.y, l = Math.hypot(x, y) || 1, m = Math.min(1, 46 / l); q.p = { x: s.x + x * m, y: s.y + y * m, d: s.d }; }
  else q.p = G.scr(v);
  if (tool === IW && f.s.m === 'tap' && G.kick > 0) push(q, h.a, 26 * G.kick); // 敲一下，枪身往后顿
  if (G.hop) { const k = G.hop.t / G.hop.d, u = k < .14 ? sm(0, .14, k) : 1 - sm(.14, 1, k) ** 1.6, l = clamp(G.hop.x); push(q, h.a, 34 * u * l); q.a -= .30 * u * l; q.up += .16 * u * l; } // 被凸块顶起来：一下弹开，再慢慢落回去
  return q;
}
const push = (q, a, k) => { q.p.x += Math.cos(-a) * k; q.p.y += Math.sin(-a) * k; };
