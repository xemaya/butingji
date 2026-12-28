// 咬住：火箭这边的接线。手势换算在 ../grip.js，用哪种手势在 ../chain.js，这里只说每种坏处怎么咬：从哪边看、推多近、零件多大、工具多大
import { THREE, V, lerp } from '../kit.js';
import { IW, GR, TO, LN, XR, PU } from './tools.js';
import { Grip } from '../grip.js'; export { way } from '../chain.js';
import { G } from './game.js';

const TN = Math.tan(18 * Math.PI / 180), kind = f => f.kin || f.constructor.name;
export const buzz = v => G.hud.buzz(v);
// r 推近后画面半宽是多少，p 零件半径，s 工具大小（都是世界单位），d 镜头在哪一边
const FRONT = V(0, .07, 1), UP = V(.10, .22, 1), T = {
  Leak: { r: .64, p: .13, s: .30, d: FRONT }, Ice: { r: .74, p: .20, s: .34, d: FRONT }, Press: { r: .66, p: .12, s: .32, d: FRONT }, Seam: { p: .05, s: .36, d: FRONT }, Hole: { r: .70, p: .17, s: .36, d: FRONT },
  Tube: { r: .80, p: .15, s: .36, d: FRONT }, Pump: { r: .56, p: .10, s: .32, d: FRONT }, Clog: { r: .56, p: .11, s: .32, d: FRONT }, Port: { r: .50, p: .12, s: .29, d: V(-.10, .10, 1) }, Shot: { r: .66, p: .11, s: .32, d: UP }, Red: { r: .84, p: .17, s: .36, d: FRONT }, Vent: { r: .64, p: .15, s: .30, d: FRONT }, Bulge: { r: .72, p: .15, s: .34, d: FRONT }, Seat: { r: .74, p: .17, s: .34, d: FRONT }, Bent: { r: .70, p: .17, s: .34, d: FRONT }, Frost: { r: .74, p: .17, s: .34, d: FRONT }, Claw: { r: .86, p: .20, s: .40, d: FRONT }, Rip: { r: .80, p: .15, s: .38, d: FRONT },
};
for (const k in T) T[k].d = T[k].d.clone().normalize();
const focus=f=>f.aimSpec?{d:FRONT,...f.aimSpec}:T[kind(f)]||T.Leak;
export const size=f=>focus(f).p;

// 推近以后看哪里、从哪边看：零件放进界面让出来的空处，工具栏沉下去以后的上面。一处修到底都是同一个机位，换一步不挪镜头
export function close(f) { // 描线的最长占画面宽两成七，拇指在旁边走得开
  const B = G.hud.box.bite, t = focus(f), n = t.d, R = V(0, 1, 0).cross(n).normalize(), U = n.clone().cross(R), wide = f.L && !t.r; if (!f.look) { if (wide) { const b = new THREE.Box3().setFromPoints(f.L); f.look = b.getCenter(V()); f.span = f.L.reduce((a, p) => { const o = p.clone().sub(f.look); return Math.max(a, Math.abs(o.dot(R)), Math.abs(o.dot(U))); }, 0); } else { f.look = (f.pos || f.hole()).clone(); if (f.off && f.off.isVector3) f.look.addScaledVector(f.off, .42); } }
  const r = t.r || f.span, H = B.b - B.t, W = B.r - B.l, k = wide ? Math.min(G.w * .135 / r, H * .5 / .34) : Math.min(W * .5 / r, H * .5 / (r * .82)), d = G.h / 2 / TN / k, pos = f.look.clone().addScaledVector(n, d); return { pos, q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, f.look, V(0, 1, 0))), d, x: B.x, y: B.y + Math.min(16, H * .08) };
}
// 一个方向在推近以后的画面里是多少像素（往下为正）。镜头还在路上时也按到位以后算
export const flat = (f, o) => { const n = focus(f).d, R = V(0, 1, 0).cross(n).normalize(), q = G.h / 2 / TN / close(f).d; return { x: o.dot(R) * q, y: -o.dot(n.clone().cross(R)) * q }; };
// 拿在手里的样子：a 手柄朝向（逆时针），tilt 翘起多少。手柄一律朝右下，像从屏幕外面伸进来
const HOLD = []; HOLD[IW] = { a: -.42, tilt: .92 }; HOLD[GR] = { a: -.50, tilt: .20 }; HOLD[TO] = { a: -.30, tilt: .12 }; HOLD[LN] = { a: -.42, tilt: .42 }; HOLD[XR] = { a: -.10, tilt: .10 }; HOLD[PU] = { a: -.42, tilt: .30 };
export const PUMP = -HOLD[PU].a; // 气压枪的手柄在屏幕上朝哪边：往这边拉是吸，反过来推是打
export const grip = new Grip({
  at: f => G.scr(grip.mode === 'drag' ? f.hole() : f.a()),
  press: (f, x, y) => G.press(f, x, y), drag: (f, x, y) => G.drag(f, x, y), place: (f, x, y) => { G.vp.x = x; G.vp.y = y; }, lift: f => G.lift(f), notch: () => { buzz(6); if (grip.mode === 'pump') G.suck(grip.k); }, stroke: (f, k, dk) => G.stroke(f, k, dk),
});

// 咬着的工具画在哪：p 屏幕位置，s 大小，a 手柄朝向，ty 翘起多少。枪身不跟着手指转，拧的时候只有套筒转
export function pose(f, tool) {
  const t = focus(f), h = HOLD[tool], v = f.a(), q = { s: t.s, a: h.a, tx: 0, ty: h.tilt, up: Math.max(.34, .80 - v.z) }; // 藏在支架后面的零件，工具画到支架前面来
  if (tool === GR && G.held === f) { const c = G.scr(f.hole()), k = f.s.k2 || 1; q.p = { ...c, x: lerp(c.x, G.vp.x, k), y: lerp(c.y, G.vp.y, k), d: c.d - .2 }; return q; }
  if (tool === TO && G.weld === f && f.s.m === 'trace') { const s = G.scr(v), x = G.vp.x - s.x, y = G.vp.y - s.y, l = Math.hypot(x, y) || 1, m = Math.min(1, 46 / l); q.p = { x: s.x + x * m, y: s.y + y * m, d: s.d }; return q; }
  q.p = grip.nozzle(G.scr(v)); if (tool === IW && f.s.m === 'tap' && G.kick > 0) { const k = 26 * G.kick; q.p.x += Math.cos(-h.a) * k; q.p.y += Math.sin(-h.a) * k; } return q; // 敲一下，枪身往后顿
}
