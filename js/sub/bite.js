// 咬住：深潜器这边的接线。手势换算在 ../grip.js，用哪种手势在 ../chain.js，这里只说每种故障怎么咬：推多近、零件多大、工具多大
import { THREE, V, lerp } from '../kit.js';
import { IW, GR, TO, LN, XR, PU } from './tools.js';
import { Grip } from '../grip.js'; export { way } from '../chain.js';
import { G } from './game.js';

const TN = Math.tan(18 * Math.PI / 180), kind = f => f.constructor.name, UP = V(0, 1, 0), FRONT = V(0, .07, 1).normalize(), R0 = UP.clone().cross(FRONT).normalize(), U0 = FRONT.clone().cross(R0);
export const buzz = v => G.hud.buzz(v);
// r 推近后画面半宽是多少，p 零件半径，s 工具大小，都是世界单位。五个球都是正面开窗，一律从正面看
const T = {
  Flange: { r: .60, p: .12, s: .34 }, Rift: { p: .05, s: .36 }, Pane: { r: .56, p: .08, s: .28 }, Fuse: { r: .54, p: .13, s: .30 }, Cell: { r: .74, p: .24, s: .42 }, Rope: { r: .60, p: .16, s: .34 }, Mud: { r: .66, p: .25, s: .42 },
  Bearing: { r: .50, p: .15, s: .32 }, Can: { r: .66, p: .21, s: .36 }, Wall: { r: .50, p: .12, s: .32 }, Foam: { r: .56, p: .14, s: .34 }, Crack: { p: .05, s: .36 }, Keep: { r: .60, p: .12, s: .34 }, Loose: { r: .60, p: .12, s: .34 }, Rack: { r: .80, p: .22, s: .40 }, Grab: { r: .92, p: .15, s: .36 }, Cut: { r: .95, p: .13, s: .36 }, Dock: { r: 1.05, p: .26, s: .44 }, Beam: { r: .95, p: .24, s: .42 }, Shear: { p: .06, s: .42 }, Valve: { r: .66, p: .13, s: .34 }, Bail: { r: .66, p: .16, s: .40 }, Draw: { r: .74, p: .16, s: .40 }, Puff: { r: .66, p: .16, s: .40 }, Chill: { r: .66, p: .20, s: .38 }, Tap: { r: .92, p: .15, s: .36 }, Sample: { r: .95, p: .15, s: .40 }, Scrap: { r: .95, p: .24, s: .42 }, Hang: { r: 1.75, p: .16, s: .42 },
  Core: { r: .46, p: .10, s: .28 }, Shot: { r: .46, p: .08, s: .30 },
};
const focus = f => f.aimSpec || T[kind(f)] || T.Flange;
export const size = f => focus(f).p;

// 推近以后看哪里：零件放进界面让出来的空处，工具栏沉下去以后的上面。一处修到底都是同一个机位，换一步不挪镜头
export function close(f) { // 描线的最长占画面宽两成七，拇指在旁边走得开
  const B = G.hud.box.bite, t = focus(f), wide = f.L && !t.r;
  if (!f.look) { if (wide) { const b = new THREE.Box3().setFromPoints(f.L); f.look = b.getCenter(V()); f.tall = 0; f.span = f.L.reduce((a, p) => { const o = p.clone().sub(f.look), y = Math.abs(o.dot(U0)); f.tall = Math.max(f.tall, y); return Math.max(a, Math.abs(o.dot(R0)), y); }, 0); } else { f.look = f.looks ? f.looks() : (f.pos || f.hole()).clone(); if (f.off && f.off.isVector3) f.look.addScaledVector(f.off, .5); } }
  const r = t.r || f.span, H = B.b - B.t, W = B.r - B.l, lo = Math.min(16, H * .08), k = wide ? Math.min(G.w * .135 / r, (H * .5 - lo - 36) / f.tall, H * .5 / .34) /* 竖着的裂缝，两头也要让开工具栏 */ : Math.min(W * .5 / r, H * .5 / (r * .82)), d = G.h / 2 / TN / k, pos = f.look.clone().addScaledVector(FRONT, d); const room = t.s * k * 1.55 + 14, top = B.t + (wide ? f.tall * k + 30 : 46), y = Math.max(Math.min(B.y + lo, B.b - room), Math.min(top, B.y + lo)); /* 工具往右下伸，枪尾也要在工具栏上面 */ return { pos, q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, f.look, UP)), d, x: B.x, y };
}
// 一个方向在推近以后的画面里是多少像素（往下为正）。镜头还在路上时也按到位以后算
export const flat = (f, o) => { const q = G.h / 2 / TN / close(f).d; return { x: o.dot(R0) * q, y: -o.dot(U0) * q }; };
// 拿在手里的样子：a 手柄朝向（逆时针），tilt 翘起多少。手柄一律朝右下，像从屏幕外面伸进来
const HOLD = []; HOLD[IW] = { a: -.42, tilt: .92 }; HOLD[GR] = { a: -.50, tilt: .20 }; HOLD[TO] = { a: -.30, tilt: .12 }; HOLD[LN] = { a: -.42, tilt: .42 }; HOLD[XR] = { a: -.10, tilt: .10 }; HOLD[PU] = { a: -.42, tilt: .30 };
export const PUMP = -HOLD[PU].a; // 气压枪的手柄在屏幕上朝哪边：往这边拉是吸，反过来推是打
export const grip = new Grip({
  at: f => G.scr(grip.mode === 'drag' ? f.hole() : f.a()),
  press: (f, x, y) => G.press(f, x, y), drag: (f, x, y) => G.drag(f, x, y), place: (f, x, y) => { G.vp.x = x; G.vp.y = y; }, lift: f => G.lift(f), notch: () => { buzz(6); if (grip.mode === 'pump') G.suck(grip.k); }, stroke: (f, k, dk) => G.stroke(f, k, dk),
});

// 咬着的工具画在哪：p 屏幕位置，s 大小，a 手柄朝向，ty 翘起多少，up 离零件多远。画到窗口法兰前面，手柄才不会被挡住
export function pose(f, tool) {
  const t = focus(f), h = HOLD[tool], v = f.a(), q = { s: t.s, a: h.a, tx: 0, ty: h.tilt, up: Math.max(.34, .85 - v.z) };
  if (tool === GR && G.held === f) { const c = G.scr(f.hole()), k = f.s.k2 || 1; q.p = { ...c, x: lerp(c.x, G.vp.x, k), y: lerp(c.y, G.vp.y, k), d: c.d - .2 }; return q; }
  if (tool === TO && G.weld === f && f.s.m === 'trace') { const s = G.scr(v), x = G.vp.x - s.x, y = G.vp.y - s.y, l = Math.hypot(x, y) || 1, m = Math.min(1, 46 / l); q.p = { x: s.x + x * m, y: s.y + y * m, d: s.d }; return q; }
  q.p = grip.nozzle(G.scr(v)); if (tool === IW && f.s.m === 'tap' && G.kick > 0) { const k = 26 * G.kick; q.p.x += Math.cos(-h.a) * k; q.p.y += Math.sin(-h.a) * k; } return q; // 敲一下，枪身往后顿
}
