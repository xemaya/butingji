// 咬住：星形发动机的接线。手势换算在 grip.js，这里只说每种故障怎么咬：镜头看哪一块、工具多大朝哪边、用哪种手势
import { THREE, V, TAU, clamp, lerp } from './kit.js';
import { WR, PL, WD, CO, OI, HM } from './tools.js';
import { P } from './engine.js';
import { Grip } from './grip.js';
import { Buzz } from './feel.js';
import { G } from './game.js';

const kind = f => f.constructor.name, cr = (x, y, z) => { const a = -G.e.ang; return V(x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z); };
export const buzz = v => { if (G.hud.touch) Buzz.play(v, 1); };

// r 推近后上下左右各要看清多远，p 零件半径，s 工具大小（都是世界单位）
const T = {
  Plug: { r: .62, p: .17, s: .62 }, Union: { r: .50, p: .12, s: .46 }, Seam: { r: .20, p: .06, s: .60 }, Crack: { r: .30, p: .05, s: .44 }, Valve: { r: .62, p: .14, s: .56 }, Fire: { r: 1.05, p: .40, s: .66 }, Heat: { r: 1.05, p: .45, s: .66 },
  Bolt: { r: .52, p: .14, s: .56 }, Door: { r: .20, p: .16, s: .62 }, Shard: { r: .46, p: .12, s: .40 }, Dry: { r: .44, p: .11, s: .38 }, Cap: { r: .95, p: .26, s: .74 }, Gate: { r: .26, p: .16, s: .66 },
};
export const size = f => T[kind(f)].p;

// 要看清的一圈点。碎片和油嘴跟着行星架转，裂纹跟着曲轴转：镜头也跟着一起转，零件在画面里就是稳的
const ring = (c, r) => [0, 1, 2, 3].map(i => V(c.x + Math.cos(i * TAU / 4) * r, c.y + Math.sin(i * TAU / 4) * r, c.z)), UP = V(0, 1, 0);
function look(f) {
  const r = T[kind(f)].r; switch (kind(f)) {
    case 'Seam': return { at: P(f.k, 0, 2.6, .5), n: V(0, .10, 1), up: UP, pts: f.L.flatMap(q => [P(f.k, q[0] * 1.6, q[1] - r, .6), P(f.k, q[0] * 1.6, q[1] + r, .6)]) };
    case 'Crack': { const X = f.L.map(q => q[0]), Y = f.L.map(q => q[1]), a = Math.min(...X) - r, b = Math.max(...X) + r, c = Math.min(...Y) - r, d = Math.max(...Y) + r; return { at: cr((a + b) / 2, (c + d) / 2, .27), n: V(0, 0, 1), up: cr(0, 1, 0), pts: [cr(a, c, .27), cr(b, c, .27), cr(a, d, .27), cr(b, d, .27)] }; }
    case 'Shard': case 'Dry': { const c = f.a(), o = V(c.x, c.y, 0).normalize(); return { at: c, n: V(0, 0, 1).addScaledVector(o, -.10), up: o, pts: ring(c, r) }; }
    case 'Bolt': { const c = f.a(); return { at: c, n: V(.03, .10, 1), up: UP, pts: ring(c, r) }; }
    case 'Door': return { at: V(-.1, 0, .6), n: V(.10, .10, 1), up: UP, pts: [V(0, -1.35, .6), V(1.5, 1.35, .6), V(-2.35, 0, 3)], l: .33 };
    case 'Gate': { const z = f.a().z; return { at: V(0, 0, z), n: V(0, .05, 1), up: UP, pts: [...ring(V(0, 0, z), 1.17 + r), V(0, 1.2 + r * 1.4, z)] }; }
    default: { const c = f.hole ? f.hole() : f.a(); return { at: c, n: V(0, .10, 1), up: UP, pts: ring(c, r) }; }
  }
}
export function close(f) { const l = look(f), B = G.ui.hold(); return G.place(l.pts, l.at, l.n, l.up, l.l ? { ...B, l: G.w * l.l } : B); } // 前盖往左拉开，左边让出来给左手拇指

// 用哪种手势
export function spec(f, tool) {
  const k = kind(f); if (tool === CO) return { mode: 'hold', co: true }; if (tool === WR) return { mode: 'turn' }; if (tool === WD) return { mode: 'trace', gain: 1, base: () => G.scr(f.at(0)) }; if (tool === OI) return { mode: 'hold' }; if (tool === HM) return { mode: 'tap' };
  if (k === 'Door') return { mode: 'drag', flat: 1, gain: () => G.scr(V(0, 0, .6)).k * 1.75 / 108 }; if (k === 'Cap') return { mode: 'drag', gain: 1.4, max: 175 }; if (k === 'Shard') return { mode: 'drag', gain: 1.2, max: 130 };
  return { mode: 'drag', gain: 1.25, max: 140, from: f.st === 2 ? () => { const a = f.jaw ? G.scr(f.jaw) : null, h = G.scr(f.hole()), x = a ? a.x - h.x : 1, y = a ? a.y - h.y : 0, l = Math.hypot(x, y) || 1, m = clamp(l, 96, 128) / l; return { x: x * m, y: y * m }; } : null };
}
// 拖的方向（屏幕角度，往下为正），给箭头和示范用。画圈：1 顺时针，-1 逆时针
export const way = f => { const k = kind(f); if (k === 'Door') return f.out ? Math.PI : 0; if (k === 'Shard') return -TAU / 4; if (f.st === 2 && f.jaw) { const a = G.scr(f.jaw), h = G.scr(f.hole()); return Math.atan2(h.y - a.y, h.x - a.x); } return 0; };
export const spin = f => kind(f) === 'Bolt' ? f.out ? -1 : 1 : kind(f) === 'Plug' ? f.st ? 1 : -1 : 1;

export const grip = new Grip({
  at: f => grip.spec.flat ? { x: 0, y: 0 } : G.scr(grip.mode === 'drag' && f.hole ? f.hole() : f.a()),
  press: (f, x, y) => G.press(f, x, y), drag: (f, x, y) => G.drag(f, x, y), place: (f, x, y) => { G.vp.x = x; G.vp.y = y; }, lift: f => G.lift(f), notch: () => buzz(6),
});

// 焊枪的手柄拖在后面，压着焊过的那一段，前面的缝一直看得见
const trail = f => { const n = f.L.length - 1, i = Math.floor(f.i), a = G.scr(f.at(Math.max(0, i - 7))), b = G.scr(f.at(Math.min(n, i + 7))); return Math.atan2(b.y - a.y, a.x - b.x) + .32; };
// 咬着的工具画在哪：v 工具头的位置，s 大小，a 手柄朝向（逆时针），tilt 往镜头这边翘多少，up 离开零件多高；f 往镜头提多少，画面里大小位置都不变，只是不会陷进旁边的零件。
// 手柄一般朝右上，让开零件和提示；扳手跟着转
export function pose(f, tool) {
  const t = T[kind(f)], k = kind(f), q = { v: f.a(), s: t.s, a: .42, tilt: .30, up: .10, f: 0 };
  if (tool === WR) { q.a = -grip.ang; q.tilt = .06; q.up = .06; }
  else if (tool === PL) {
    if (k === 'Plug') { q.v = G.e.cyls[f.k].g.localToWorld(G.e.cyls[f.k].plug.position.clone()).add(V(0, 0, .22)); q.a = .36; q.w = .17; }
    else if (k === 'Door') { q.v = G.e.knob.getWorldPosition(V()); if (f.out) q.v = G.e.door.localToWorld(V(2.45, 0, .32)); else q.v = G.e.door.localToWorld(V(2.62, 0, .16)); q.a = .30; }
    else if (k === 'Shard' && G.held === f) { const s = G.scr(q.v); q.v = G.wld(lerp(s.x, G.vp.x, .22), lerp(s.y, G.vp.y, .22), s.d - .1); q.a = 1.1; }
    else if (k === 'Shard') q.a = 1.1;
  } else if (tool === WD) { q.a = trail(f); q.f = .24; q.tilt = .22; if (G.weld === f) { const s = G.scr(q.v), x = G.vp.x - s.x, y = G.vp.y - s.y, l = Math.hypot(x, y) || 1, m = Math.min(1, 30 / l); q.v = G.wld(s.x + x * m, s.y + y * m, s.d - .02); } }
  else if (tool === CO) { q.v = f.a(); q.v.add(V(.55, .35, .5).multiplyScalar(t.s)); q.a = .55; q.f = .15; }
  else if (tool === OI) { q.a = .52; q.v.y += .05; q.tilt = .12; q.f = .12; }
  else if (tool === HM) { q.a = .30; q.tilt = .15; q.up = .04; q.f = .14; }
  if (q.f) { q.v.lerp(G.cam.position, q.f); q.s *= 1 - q.f; } return q;
}
