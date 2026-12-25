// 咬住：深潜器这边的接线。手势换算在 ../grip.js，这里只说每种故障怎么咬：镜头推多近、零件多大、工具多大朝哪边、用哪种手势
import { THREE, V, TAU, clamp, lerp } from '../kit.js';
import { WR, PL, WD, CO, OI, HM } from '../tools.js';
import { Grip } from '../grip.js';
import { shell } from '../shell.js';
import L from './layout.js';
import { MOTOR, CREW, ELEC, PUMP } from './sim.js';
import { G, P, CORE } from './game.js';

const TN = Math.tan(18 * Math.PI / 180), kind = f => f.constructor.name, mid = P => P.reduce((a, p) => a.add(p), V()).multiplyScalar(1 / P.length);
export const buzz = v => { if (G.ptr.touch) shell.buzz(v); };

// r 推近后画面半宽是多少，p 零件半径，s 工具大小（都是世界单位）
const T = {
  Flange: { r: .60, p: .12, s: .84 }, Pane: { r: .46, p: .08, s: .56 }, Bolt: { r: .66, p: .062, s: .44 }, Flood: { r: .50, p: .10, s: .46 }, Wheel: { r: .72, p: .18, s: .60 },
  Fuse: { r: .46, p: .13, s: .50 }, Can: { r: .62, p: .23, s: .66 }, Chip: { r: .52, p: .09, s: .44 }, Main: { r: .52, p: .09, s: .50 }, Cover: { r: .98, p: .16, s: .70 }, Cap: { r: .70, p: .17, s: .62 },
  Rift: { p: .05, s: .44 }, Crack: { p: .03, s: .30 }, Cell: { r: .62, p: .24, s: .50 }, Bearing: { r: .42, p: .06, s: .36 }, Valve: { r: .50, p: .10, s: .46 }, Seat: { r: .58, p: .10, s: .50 },
};
export const size = f => T[kind(f)].p;

// 推近以后看哪里。零件自己在转的（油杯、碎片）看转轴，成组的（压块、螺栓）往整组中间靠一点，换下一颗时镜头不会甩
function look(f) {
  switch (kind(f)) {
    case 'Pane': return mid(L.pane.map(q => P(CREW, ...q))).lerp(f.a(), .55); case 'Bolt': return V(CORE.x, CORE.y, CORE.z + .08).lerp(f.a(), .30);
    case 'Chip': return P(PUMP, ...L.drum); case 'Bearing': return P(MOTOR, ...L.bear); case 'Fuse': case 'Can': return f.hole(); case 'Main': return P(ELEC, ...L.main); case 'Cover': return V(CORE.x - .28, 0, CORE.z); case 'Seat': return V(CORE.x, CORE.y + .26, .22);
    case 'Rift': case 'Crack': { const B = new THREE.Box3().setFromPoints(f.L), s = B.getSize(V()); f.span = Math.max(s.x, s.y) / 2; return B.getCenter(V()); }
    default: return f.a();
  }
}
// 要看清的一段最高、最低到哪：会转的按转轴算，会扳的按行程算
const reach = f => {
  const o = (c, u, d = u) => [c.y + u, c.y - d]; switch (kind(f)) { case 'Chip': return o(P(PUMP, ...L.drum), L.drumR * .8); case 'Bearing': return o(P(MOTOR, ...L.bear), L.bearR); case 'Main': return o(P(ELEC, ...L.main), .16); case 'Rift': case 'Crack': return [Math.max(...f.L.map(p => p.y)), Math.min(...f.L.map(p => p.y))]; default: return o(f.hole ? f.hole() : f.a(), 0); }
};
export function close(f) {
  if (G.wide) return near(f); const l = (f.look = f.look && kind(f) !== 'Bearing' ? f.look : look(f)).clone(), r = T[kind(f)].r || f.span + (f.view === 'spool' ? .15 : .24), [hi, lo] = f.rg ??= reach(f), z = size(f) * 1.3, a = tipline() + 30, b = G.port ? G.h * .6 : G.h * .86; // 提示牌以下、手以上，零件要整个落在这一段里
  const k = Math.min(G.w * .5 / r, G.h * .36 / r, (b - a - 14) / (hi - lo + z * 2)), e = eyeline(); l.y -= Math.max(0, e + (l.y - lo + z) * k + 7 - b) / k; l.y += Math.max(0, a + 7 - e + (hi + z - l.y) * k) / k;
  const d = G.h / 2 / TN / k, pos = l.clone().addScaledVector(V(0, f.view === 'spool' ? .02 : .07, 1).normalize(), d); return { pos, q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, l, V(0, 1, 0))), d };
}
// 手机横屏：零件放进工具栏和手之间的空处，上面让出提示牌
function near(f) {
  const B = G.ui.hold(), l = (f.look = f.look && kind(f) !== 'Bearing' ? f.look : look(f)).clone(), r = T[kind(f)].r || f.span + (f.view === 'spool' ? .15 : .24), [hi, lo] = f.rg ??= reach(f), z = size(f) * 1.3, H = B.b - B.t, W = B.r - B.l;
  const k = Math.min(W * .5 / r, H * .5 / r, (H - 20) / (hi - lo + z * 2)); l.y -= Math.max(0, B.y + (l.y - lo + z) * k + 9 - B.b) / k; l.y += Math.max(0, B.t + 9 - B.y + (hi + z - l.y) * k) / k;
  if (f.fresh) l.x += clamp(W / 2 - z * k - 8, 0, 56) / k; // 保险、吸收罐要往右拔出来，右边多留点
  const d = G.h / 2 / TN / k, pos = l.clone().addScaledVector(V(0, f.view === 'spool' ? .02 : .07, 1).normalize(), d); return { pos, q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, l, V(0, 1, 0))), d };
}
export const tipline = () => G.wide ? G.ui.tipY : G.port ? (G.top || 0) + 30 : 40; // 咬住以后提示牌的位置
export const eyeline = () => G.wide ? G.ui.hold().y : G.h * (G.port ? clamp(Math.max(.40, ((G.top || 0) + 128) / G.h), .35, .46) : .47); // 零件放在离顶多高：下半屏留给手

// 用哪种手势
export function spec(f, tool) {
  const k = kind(f), px = f.p != null ? G.scr(f.a()).k : 1; if (tool === CO) return { mode: 'hold', co: true }; if (tool === WR) return { mode: 'turn' }; if (tool === WD) return { mode: 'trace', gain: 1, base: () => G.scr(f.L[0]) }; if (tool === OI) return { mode: 'hold' }; if (tool === HM) return { mode: 'tap' };
  if (k === 'Cover') return { mode: 'drag', gain: () => G.scr(CORE).k * .70 / 120, flat: 1 }; if (k === 'Main') return { mode: 'drag', gain: () => G.scr(f.a()).k * .42 / 100, flat: 1 };
  if (k === 'Cap') return { mode: 'drag', gain: 1.4 }; if (k === 'Chip') return { mode: 'drag', gain: 1.2 };
  return { mode: 'drag', gain: 1.25, max: 140, from: f.st === 1 ? () => { const a = G.scr(f.a()), h = G.scr(f.hole()), x = a.x - h.x, y = a.y - h.y, l = Math.hypot(x, y) || 1, m = clamp(l, 96, 128) / l; return { x: x * m, y: y * m }; } : null };
}
// 拖的方向（屏幕角度，往下为正），给箭头和示范用
export const way = f => { const k = kind(f); if (k === 'Cover') return f.out ? Math.PI : 0; if (k === 'Main') return f.off ? TAU / 4 : -TAU / 4; if (f.st === 1 && f.hole) { const a = G.scr(f.jaw || f.a()), h = G.scr(f.hole()); return Math.atan2(h.y - a.y, h.x - a.x); } return 0; };
export const spin = f => f.wheel ? f.shut ? -1 : 1 : f instanceof Object && (kind(f) === 'Flood' || kind(f) === 'Bolt' && f.out) ? -1 : 1;

export const grip = new Grip({
  at: f => { if (grip.spec.flat) return { x: 0, y: 0 }; const k = kind(f); return G.scr(grip.mode === 'drag' && f.hole ? f.hole() : f.a()); },
  press: (f, x, y) => G.press(f, x, y), drag: (f, x, y) => G.drag(f, x, y), place: (f, x, y) => { G.vp.x = x; G.vp.y = y; }, lift: f => G.lift(f), notch: () => buzz(6),
});

// 咬着的工具画在哪：p 屏幕位置，s 大小，a 手柄朝向（逆时针）。手柄一律朝右上，让开零件、进度和手；只有扳手跟着转
export function pose(f, tool) {
  const t = T[kind(f)], q = { s: t.s, a: .42, tx: 0, ty: .25, up: .45 }; let v = tool === CO && f.mid ? f.mid() : f.a(); if (f.mid) q.up = .85 - v.z; // 裂缝在球壁上，工具要画到窗口法兰前面才不会被挡住
  if (tool === WR) { q.a = -grip.ang; q.ty = .06; }
  else if (tool === PL) { const k = kind(f); if (f.hole && f.jaw && G.held !== f) v = f.jaw; if (k === 'Cover') { const a = G.m.open * 1.85; v = V(CORE.x - .65 + Math.cos(a) * .95, 0, CORE.z + .12 + Math.sin(a) * .95); } if (k === 'Cap') v.z += .12; if (f.hole && G.held === f) { q.p = { ...G.vp, d: G.scr(f.hole()).d - .25 }; return q; } if (k === 'Chip' && G.held === f) { const s = G.scr(v); q.p = { x: lerp(s.x, G.vp.x, .18), y: lerp(s.y, G.vp.y, .18), d: s.d }; return q; } }
  else if (tool === WD) { q.a = .62; if (G.weld === f) { const s = G.scr(v), x = G.vp.x - s.x, y = G.vp.y - s.y, l = Math.hypot(x, y) || 1, m = Math.min(1, 46 / l); q.p = { x: s.x + x * m, y: s.y + y * m, d: s.d }; return q; } }
  else if (tool === CO) { q.a = .50; q.s = .50; if (f.view === 'spool') q.s = .3; } else if (tool === OI) { q.a = .30; q.ty = .1; }
  else if (tool === HM) { const u = 1 - (G.swing || 0), s = G.scr(v), e = u * u * (3 - 2 * u); q.p = { x: s.x + e * t.p * s.k * 1.9, y: s.y - e * t.p * s.k * 1.5, d: s.d }; q.a = .42 + e * .5; q.ty = .15 + .5 * e; q.tx = -.2; return q; }
  q.p = G.scr(v); return q;
}
