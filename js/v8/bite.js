// 咬住：V8 这边的接线。手势换算在 ../grip.js，这里只说每种故障怎么咬：从哪边看、推多近、零件多大、工具多大、用哪种手势
import { THREE, V, TAU, clamp, lerp } from '../kit.js';
import { SK, PL, GL, WA, OI, TL } from './tools.js';
import { Grip } from '../grip.js';
import L from './layout.js';
import { G } from './game.js';
import { DOWN } from './space.js';

const TN = Math.tan(18 * Math.PI / 180), kind = f => f.constructor.name;
export const buzz = v => G.hud.buzz(v);
// r 推近后画面半宽是多少，p 零件半径，s 工具大小（都是世界单位），d 镜头在哪一边
const FRONT = V(-.86, .20, .48), T = {
  Clamp: { r: .60, p: .13, s: .46, d: V(-.30, .28, .91) }, Belt: { r: .70, p: .18, s: .50, d: V(-.64, .16, .75) }, Mud: { r: 1.0, p: .40, s: .60, d: FRONT }, Cap: { r: .64, p: .16, s: .50, d: V(-.60, .42, .68) }, Rag: { r: 1.0, p: .30, s: .62, d: FRONT }, Core: { p: .04, s: .46, d: FRONT },
  Lead: { r: .82, p: .10, s: .42, d: V(-.32, .46, .83) }, Spring: { r: .74, p: .13, s: .42, d: V(-.40, .50, .77) }, Header: { r: .60, p: .13, s: .50, d: V(-.30, .12, .95) }, Gasket: { p: .03, s: .38, d: V(-.18, .10, .98) }, Oil: { r: .60, p: .16, s: .52, d: V(-.20, .42, .88) }, Timing: { r: .74, p: .13, s: .50, d: V(-.44, .22, .87) },
  Cut: { r: .72, p: .14, s: .50, d: V(-.12, .20, .97) }, Nut: { r: .62, p: .14, s: .52, d: V(-.18, .68, .71) }, Shard: { r: .70, p: .12, s: .42, d: DOWN }, Copper: { r: .66, p: .13, s: .42, d: DOWN },
  Vane: { r: .74, p: .20, s: .50, d: V(-.88, .24, .42) }, Therm: { r: .66, p: .18, s: .50, d: V(-.74, .26, .62) }, Fan: { r: .84, p: .16, s: .50, d: V(-.86, .24, .46) }, Pump: { r: .70, p: .20, s: .50, d: V(-.90, .06, .42) }, // 看穿找到的几处
};
for (const k in T) T[k].d = T[k].d.clone().normalize();
export const size = f => T[kind(f)].p;

// 推近以后看哪里、从哪边看：零件放进界面让出来的空处，工具栏沉下去以后的上面
export function close(f) { // 描线的最长占画面宽两成七，拇指在旁边走得开
  const B = G.hud.box.bite, t = T[kind(f)], n = t.d, R = V(0, 1, 0).cross(n).normalize(), U = n.clone().cross(R); if (!f.look) { if (f.L) { const b = new THREE.Box3().setFromPoints(f.L); f.look = b.getCenter(V()); f.span = f.L.reduce((a, p) => { const o = p.clone().sub(f.look); return Math.max(a, Math.abs(o.dot(R)), Math.abs(o.dot(U))); }, 0); } else { f.look = kind(f) === 'Cut' ? V(...L.lever) : (f.home || f.a()).clone(); if (f.off && f.off.isVector3) f.look.addScaledVector(f.off, .5); if (kind(f) === 'Timing') f.look.y -= .18; } }
  const r = t.r || f.span, H = B.b - B.t, W = B.r - B.l, k = f.L ? Math.min(G.w * .135 / r, H * .5 / .34) : Math.min(W * .5 / r, H * .5 / (r * .82)), d = G.h / 2 / TN / k, pos = f.look.clone().addScaledVector(n, d); return { pos, q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, f.look, V(0, 1, 0))), d, x: B.x, y: B.y + Math.min(16, H * .08) };
}
// 用哪种手势
export function spec(f, tool) {
  const k = kind(f); if (tool === WA || tool === OI) return { mode: 'hold', co: tool === WA }; if (tool === SK) return { mode: 'turn' }; if (tool === GL) return { mode: 'trace', gain: 1, base: () => G.scr(f.L[0]) }; if (tool === TL) return { mode: 'tap' };
  if (k === 'Cut') return { mode: 'drag', gain: () => G.scr(V(...L.lever)).k * .50 / 105, flat: 1 }; if (k === 'Shard' || k === 'Rag' || k === 'Fan' || k === 'Copper') return { mode: 'drag', gain: 1.25 };
  return { mode: 'drag', gain: 1.25, max: 140, from: () => { const o = f.a().sub(f.hole()), n = T[k].d, R = V(0, 1, 0).cross(n).normalize(), q = G.h / 2 / TN / close(f).d, x = o.dot(R) * q, y = -o.dot(n.clone().cross(R)) * q, l = Math.hypot(x, y) || 1, m = clamp(l, 72, 128) / l; return { x: x * m, y: y * m }; } }; // 按推近以后的画面算，这时候镜头还在路上
}
// 拖的方向（屏幕角度，往下为正），给箭头和示范用
export const way = f => { const k = kind(f); if (k === 'Cut') return f.off ? TAU / 4 : -TAU / 4; if (k === 'Shard') return f.i ? 0 : Math.PI; if (f.home && f.off) { const a = G.scr(f.a()), h = G.scr(f.home); return Math.atan2(h.y - a.y, h.x - a.x); } return 0; };
export const spin = f => kind(f) === 'Nut' && f.out ? -1 : 1;

export const grip = new Grip({
  at: f => grip.spec.flat ? { x: 0, y: 0 } : G.scr(grip.mode === 'drag' && f.hole ? f.hole() : f.a()),
  press: (f, x, y) => G.press(f, x, y), drag: (f, x, y) => G.drag(f, x, y), place: (f, x, y) => { G.vp.x = x; G.vp.y = y; }, lift: f => G.lift(f), notch: () => buzz(6),
});

// 咬着的工具画在哪：p 屏幕位置，s 大小，a 手柄朝向（逆时针）。手柄一律朝右上，让开零件、进度和手；只有套筒跟着转
export function pose(f, tool) {
  const t = T[kind(f)], q = { s: t.s, a: .42, tx: 0, ty: .25, up: .34 }; const v = f.a();
  if (tool === SK) { q.a = -grip.ang; q.ty = .06; }
  else if (tool === PL) { if (f.hole && G.held === f) { q.p = { ...G.vp, d: G.scr(f.hole()).d - .2 }; if (kind(f) === 'Shard') { const s = G.scr(v); q.p.x = lerp(s.x, G.vp.x, .6); q.p.y = lerp(s.y, G.vp.y, .6); } return q; } }
  else if (tool === GL) { q.a = .62; if (G.weld === f) { const s = G.scr(v), x = G.vp.x - s.x, y = G.vp.y - s.y, l = Math.hypot(x, y) || 1, m = Math.min(1, 46 / l); q.p = { x: s.x + x * m, y: s.y + y * m, d: s.d }; return q; } }
  else if (tool === WA) { q.a = .50; q.off = t.p * 1.1 + .10; } else if (tool === OI) { q.a = .30; q.ty = .1; } else if (tool === TL) { q.a = .46; q.off = t.p + .12; }
  q.p = G.scr(v); if (q.off) { q.p.x += Math.cos(q.a) * q.off * q.p.k; q.p.y -= Math.sin(q.a) * q.off * q.p.k; } return q; // 水枪和正时灯不贴着零件
}
