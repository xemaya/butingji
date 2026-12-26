// 咬住的接线：手势换算在 ../grip.js，用哪种手势在 ../chain.js，这里只说每种故障怎么咬：从哪边看、推多近、零件多大、工具多大
import { THREE, V, lerp } from '../kit.js';
import { IW, GR, TO, LN, XR, PU } from './tools.js';
import { Grip } from '../grip.js';
import { G } from './game.js';

export const DIR = V(.37, .10, .93).normalize(); // 从右前方看过去：看得见墙的切面，也看得进金库
export const FLAT = V(.06, .06, 1).normalize(); // 拿探针找的时候，正对着看
const TN = Math.tan(18 * Math.PI / 180), FRONT = V(.10, .10, 1), ROOM = V(.22, .06, .97), LEFT = V(-.12, .12, 1), kind = f => f.constructor.name;
export const buzz = v => G.hud.buzz(v);
// r 推近后画面半宽多少，p 零件半径，s 工具大小，都是世界单位；d 镜头在哪一边
const T = {
  Bolts: { r: .98, p: .17, s: .44, d: FRONT }, Clock: { r: .92, p: .30, s: .42, d: FRONT }, Vent: { r: 1.05, p: .24, s: .46, d: ROOM }, Pipe: { r: .84, p: .07, s: .44, d: ROOM }, Spring: { r: .98, p: .20, s: .44, d: FRONT },
  Damper: { r: .92, p: .17, s: .42, d: LEFT }, Shaft: { r: .92, p: .17, s: .42, d: FRONT }, Glass: { r: 1.10, p: .32, s: .46, d: FRONT }, Wire: { r: .80, p: .10, s: .40, d: FLAT }, Link: { r: .90, p: .18, s: .42, d: LEFT },
  Last: { r: 1.02, p: .22, s: .44, d: FRONT }, Back: { r: 1.10, p: .32, s: .46, d: FRONT }, Shot: { r: .86, p: .15, s: .42, d: FRONT },
};
for (const k in T) T[k].d = T[k].d.clone().normalize();
const row = f => T[kind(f)];
export const size = f => row(f).p;
// 推近以后看哪里：零件放进界面让出来的空处。一处修到底都是同一个机位，换一步不挪镜头
export function close(f) { if (!f.look) { f.look = f.pos ? f.pos.clone() : f.hole(); if (f.off) f.look.addScaledVector(f.off, .4); } const r = row(f), s = G.fit(G.hud.box.bite, f.look, r.r, r.r * .82, r.d); return s; }
// 一个方向在推近以后的画面里是多少像素（往下为正）。镜头还在路上时也按到位以后算
export const flat = (f, o) => { const n = row(f).d, R = V(0, 1, 0).cross(n).normalize(), q = G.h / 2 / TN / close(f).d; return { x: o.dot(R) * q, y: -o.dot(n.clone().cross(R)) * q }; };
// 拿在手里的样子：a 手柄朝向（逆时针），tilt 翘起多少。手柄一律朝右下，像从屏幕外面伸进来
const HOLD = []; HOLD[IW] = { a: -.42, tilt: .92 }; HOLD[GR] = { a: -.50, tilt: .20 }; HOLD[TO] = { a: -.30, tilt: .12 }; HOLD[LN] = { a: -.42, tilt: .42 }; HOLD[XR] = { a: -.10, tilt: .10 }; HOLD[PU] = { a: -.42, tilt: .30 };
export const PUMP = -HOLD[PU].a; // 气压枪的手柄在屏幕上朝哪边：往这边拉是吸，反过来推是打
export const grip = new Grip({
  at: f => G.scr(grip.mode === 'drag' ? f.hole() : f.a()), press: (f, x, y) => G.press(f, x, y), drag: (f, x, y) => G.drag(f, x, y), place: (f, x, y) => { G.vp.x = x; G.vp.y = y; }, lift: f => G.lift(f),
  notch: () => { if (grip.mode === 'pump') G.suck(grip.k); if (!G.hit) buzz(Math.round(5 + 18 * Math.min(1, G.tense()) ** 2)); }, stroke: (f, k, dk) => G.stroke(f, k, dk), // 越震，手上越麻
});
// 咬着的工具画在哪：p 屏幕位置，s 大小，a 手柄朝向，ty 翘起多少。枪身不跟着手指转，拧的时候只有套筒转；冲起来枪身往前一顿一顿
export function pose(f, tool) {
  const h = HOLD[tool], q = { s: row(f).s, a: h.a, tx: 0, ty: h.tilt, up: .34 }, v = f.a();
  if (tool === GR && G.held === f) { const c = G.scr(f.hole()), k = f.s.k2 || 1; q.p = { ...c, x: lerp(c.x, G.vp.x, k), y: lerp(c.y, G.vp.y, k), d: c.d - .2 }; return q; }
  if (tool === TO && G.weld === f && f.s.m === 'trace') { const s = G.scr(v), x = G.vp.x - s.x, y = G.vp.y - s.y, l = Math.hypot(x, y) || 1, m = Math.min(1, 46 / l); q.p = { x: s.x + x * m, y: s.y + y * m, d: s.d }; return q; }
  q.p = G.scr(v); const k = tool !== IW ? 0 : f.s.m === 'tap' ? 26 * G.kick : G.hit ? 13 * Math.max(0, 1 - (G.now - (G.beat || 0)) / .06) : 0; q.p.x += Math.cos(-h.a) * k; q.p.y += Math.sin(-h.a) * k; if (G.hit && k) q.a += .02 * Math.sin(G.now * 71); return q;
}
