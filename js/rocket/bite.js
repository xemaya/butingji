// 咬住：火箭这边的接线。手势换算在 ../grip.js，这里只说每种故障怎么咬：镜头推多近、零件多大、工具多大朝哪边、用哪种手势
import { THREE, V, TAU, clamp, lerp } from '../kit.js';
import { WR, PL, WD, HA, GB, HM } from './tools.js';
import { Grip } from '../grip.js';
import { G } from './game.js';

const TN = Math.tan(18 * Math.PI / 180), kind = f => f.constructor.name;
export const buzz = v => G.hud.buzz(v);
// r 推近后画面半宽是多少，p 零件半径，s 工具大小（都是世界单位），按工具不同可以写成 { 编号: 大小 }
const T = {
  Flange: { r: .62, p: .13, s: .92 }, Frost: { r: .74, p: .21, s: { [HA]: .62, [WR]: .84 } }, Press: { r: .60, p: .12, s: .56 }, Seam: { p: .05, s: .46 }, Burn: { r: .66, p: .17, s: { [PL]: .56, [WD]: .46 } },
  Tube: { r: .70, p: .15, s: .58 }, Rotor: { r: .86, p: .30, s: { [WR]: 1.05, [PL]: .72, [GB]: .62 } }, Shake: { r: .60, p: .14, s: .54 }, Clog: { r: .60, p: .14, s: .54 },
};
export const size = f => T[kind(f)].p;
const big = (f, k) => { const s = T[kind(f)].s; return typeof s === 'number' ? s : s[k]; };

function look(f) { if (f.L && !f.hole) { const B = new THREE.Box3().setFromPoints(f.L), s = B.getSize(V()); f.span = Math.max(s.x, s.y) / 2; return B.getCenter(V()); } return f.hole ? f.hole() : f.a(); }
const reach = f => { if (f.L && !f.hole) return [Math.max(...f.L.map(p => p.y)), Math.min(...f.L.map(p => p.y))]; const y = (f.hole ? f.hole() : f.a()).y; return [y, y]; }; // 要看清的一段最高、最低到哪
// 零件放进界面让出来的空处，工具栏沉下去以后的上面
export function close(f) {
  const B = G.hud.box.bite, l = (f.look = f.look || look(f)).clone(), r = T[kind(f)].r || f.span + .26, [hi, lo] = f.rg ??= reach(f), z = size(f) * 1.3, H = B.b - B.t, W = B.r - B.l;
  const k = Math.min(W * .5 / r, H * .5 / r, (H - 20) / (hi - lo + z * 2)); l.y -= Math.max(0, B.y + (l.y - lo + z) * k + 9 - B.b) / k; l.y += Math.max(0, B.t + 9 - B.y + (hi + z - l.y) * k) / k;
  if (f.fresh) l.x += clamp(W / 2 - z * k - 8, 0, 56) / k; // 换件要往右拔出来，右边多留点
  const d = G.h / 2 / TN / k, pos = l.clone().addScaledVector(V(0, .07, 1).normalize(), d); return { pos, q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, l, V(0, 1, 0))), d };
}
// 用哪种手势
export function spec(f, tool) {
  if (tool === WR) return { mode: 'turn' }; if (tool === WD) return { mode: 'trace', gain: 1, base: () => G.scr(f.L[0]) }; if (tool === HA || tool === GB) return { mode: 'hold' }; if (tool === HM) return { mode: 'tap' };
  return { mode: 'drag', gain: 1.25, max: 140, from: f.putting ? () => { const a = G.scr(f.a()), h = G.scr(f.hole()), x = a.x - h.x, y = a.y - h.y, l = Math.hypot(x, y) || 1, m = clamp(l, 96, 128) / l; return { x: x * m, y: y * m }; } : null };
}
// 拖的方向（屏幕角度，往下为正），给箭头和示范用
export const way = f => { if (f.putting) { const a = G.scr(f.jaw || f.fresh()), h = G.scr(f.hole()); return Math.atan2(h.y - a.y, h.x - a.x); } return 0; };
export const spin = f => kind(f) === 'Frost' ? -1 : 1;

export const grip = new Grip({
  at: f => G.scr(grip.mode === 'drag' && f.hole ? f.hole() : f.a()),
  press: (f, x, y) => G.press(f, x, y), drag: (f, x, y) => G.drag(f, x, y), place: (f, x, y) => { G.vp.x = x; G.vp.y = y; }, lift: f => G.lift(f), notch: () => buzz(6),
});

// 咬着的工具画在哪：p 屏幕位置，s 大小，a 手柄朝向（逆时针）。手柄一律朝右上，让开零件、进度和手；只有扳手跟着转
export function pose(f, tool) {
  const t = T[kind(f)], q = { s: big(f, tool), a: .42, tx: 0, ty: .25, up: .45 }; let v = f.a(); q.up = Math.max(.45, 1.0 - v.z);
  if (tool === WR) { q.a = -grip.ang; q.ty = .06; }
  else if (tool === PL) { if (f.jaw && G.held !== f) v = f.jaw; if (G.held === f) { q.p = { ...G.vp, d: G.scr(f.hole()).d - .25 }; return q; } }
  else if (tool === WD) { q.a = .62; if (G.weld === f) { const s = G.scr(v), x = G.vp.x - s.x, y = G.vp.y - s.y, l = Math.hypot(x, y) || 1, m = Math.min(1, 46 / l); q.p = { x: s.x + x * m, y: s.y + y * m, d: s.d }; return q; } }
  else if (tool === HA) { q.a = .46; const s = G.scr(v), w = G.held === f ? Math.sin(G.now * 5) * .05 : 0; q.p = { x: s.x + (t.p * .62 + w) * s.k, y: s.y - t.p * .34 * s.k, d: s.d }; return q; } // 隔着一点吹，来回扫
  else if (tool === GB) { q.a = .34; q.ty = .1; }
  else if (tool === HM) { const u = 1 - (G.swing || 0), s = G.scr(v), e = u * u * (3 - 2 * u); q.p = { x: s.x + e * t.p * s.k * 1.9, y: s.y - e * t.p * s.k * 1.5, d: s.d }; q.a = .42 + e * .5; q.ty = .15 + .5 * e; q.tx = -.2; return q; }
  q.p = G.scr(v); return q;
}
