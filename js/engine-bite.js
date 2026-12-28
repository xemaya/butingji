// 咬住：星形发动机的接线。手势换算在 grip.js，用哪种手势在 chain.js，这里只说每种故障怎么咬：从哪边看、推多近、零件多大、工具多大
import { V, TAU, lerp } from './kit.js';
import { P } from './engine.js';
import { IW, GR, TO, LN, XR, PU } from './gear.js';
import { Grip } from './grip.js';
import { G } from './game.js';

const kind = f => f.cameraKind || f.constructor.name, UP = V(0, 1, 0);
export const buzz = v => G.hud.buzz(v), cr = (x, y, z) => { const a = -G.e.ang; return V(x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z); };
// r 推近后上下左右各要看清多远，p 零件半径，s 工具大小（都是世界单位）
const T = {
  Joint: { r: .85, p: .16, s: .39 },
  Union: { r: .66, p: .12, s: .42 }, Wet: { r: .82, p: .22, s: .50 }, Plug: { r: .78, p: .17, s: .46 }, Fire: { r: 1.05, p: .40, s: .60 }, Seam: { r: .20, p: .06, s: .50 }, Flood: { r: .4, p: .15, s: .56 }, Valve: { r: .70, p: .15, s: .44 },
  Pull: { r: .78, p: .17, s: .46 }, Fit: { r: .78, p: .17, s: .46 },
  Well: { r: .4, p: .15, s: .56 }, Soak: { r: .82, p: .22, s: .50 }, Leak: { r: .66, p: .12, s: .42 }, Case: { r: .20, p: .06, s: .46 }, Flange: { r: .62, p: .12, s: .42 },
  Rod: { r: .4, p: .09, s: .50 }, Core: { r: 1, p: .2, s: .5 }, Gears: { r: 1, p: .26, s: .60 }, Hoop: { r: .72, p: .30, s: .46 }, Crack: { r: .30, p: .05, s: .36 }, Gate: { r: .26, p: .16, s: .56 }, Shot: { r: .9, p: .14, s: .54 },
};
export const size = f => (T[kind(f)] || T.Union).p;

// 要看清的一圈点。一处修到底都是同一个机位，换一步不挪镜头
const ring = (c, r) => [0, 1, 2, 3].map(i => V(c.x + Math.cos(i * TAU / 4) * r, c.y + Math.sin(i * TAU / 4) * r, c.z));
function look(f) {
  const r = T[kind(f)].r, k = f.k; switch (kind(f)) {
    case 'Seam': return { at: P(k, 0, 2.6, .5), n: V(0, .10, 1), pts: [[-.5, 1.9], [.5, 1.9], [-.5, 3.3], [.5, 3.3]].map(q => P(k, q[0], q[1], .6)), pad: 34 };
    case 'Case': { const X = f.L.map(q => q.x), Y = f.L.map(q => q.y), a = Math.min(...X) - .34, b = Math.max(...X) + .34, c = Math.min(...Y) - .34, d = Math.max(...Y) + .34, z = f.L[0].z; return { at: V((a + b) / 2, (c + d) / 2, z), n: V(0, .08, 1), pts: [V(a, c, z), V(b, c, z), V(a, d, z), V(b, d, z)], pad: 20 }; }
    case 'Flood': case 'Well': return { at: P(k, 0, 3, .5), n: V(0, .06, 1), pts: [[-.6, 2.3], [.6, 2.3], [-.6, 4.62], [.6, 4.62]].map(q => P(k, q[0], q[1], .6)), pad: 8 };
    case 'Rod': return { at: P(k, f.x0, 2.82, .6), n: V(0, .06, 1), pts: [[-.5, 1.95], [.5, 1.95], [-.5, 3.7], [.5, 3.7]].map(q => P(k, f.x0 + q[0], q[1], .6)), pad: 34 };
    case 'Gears': case 'Gate': { const z = kind(f) === 'Gears' ? .78 : f.hole().z; return { at: V(0, 0, z), n: V(0, .05, 1), pts: [...ring(V(0, 0, z), 1.17 + r * .3), V(0, 1.72, z)] }; }
    case 'Crack': { const X = f.C.map(q => q.x), Y = f.C.map(q => q.y), a = Math.min(...X) - r, b = Math.max(...X) + r, c = Math.min(...Y) - r, d = Math.max(...Y) + r; return { at: cr((a + b) / 2, (c + d) / 2, .27), n: V(0, 0, 1), up: cr(0, 1, 0), pts: [cr(a, c, .27), cr(b, c, .27), cr(a, d, .27), cr(b, d, .27)], pad: 14 }; }
    case 'Hoop': return { at: V(0, 0, .3), n: V(0, .04, 1), pts: ring(V(.2, -.1, .3), r) };
    default: { const c = f.pos.clone(); if (f.off && f.off.isVector3) c.addScaledVector(f.off, .4); return { at: c, n: V(0, .10, 1), pts: ring(c, r) }; }
  }
}
export function close(f) {
  const l=look(f), p=l.pad||0, short=G.h<320;
  // 手指焊着时沿用这一次的取景框，工具栏的升降不再改变倍率。
  // 仍要跟着曲轴转动。转屏或松手后，才按新尺寸取景。
  const trace=grip.touch && grip.t===f && grip.mode==='trace';
  if(!trace || !f.traceBox || f.traceBox.w!==G.w || f.traceBox.h!==G.h)
    f.traceBox=trace ? {w:G.w,h:G.h,box:{...G.hud.box.bite}} : null;
  const B=f.traceBox?.box || G.hud.box.bite;
  // 矮屏上切套管的下端和夹装行程需要避开收下去的工具栏。
  const extra=short && (kind(f)==='Rod'||kind(f)==='Seam') ? 11 : 0;
  return G.place(l.pts,l.at,l.n,l.up||UP,{
    l:B.l+p, r:B.r-p, t:B.t+p*.3+(short?12:0), b:B.b-p*(short?.7:1)-extra,
  });
}
// 一个方向在推近以后的画面里是多少像素（往下为正）。镜头还在路上时也按到位以后算
export const flat = (f, o) => { const t = close(f), q = G.h / 2 / Math.tan(18 * Math.PI / 180) / t.d; return { x: o.x * q, y: -o.y * q }; };

// 拿在手里的样子：a 手柄朝向（逆时针），tilt 翘起多少。手柄一律朝右下，像从屏幕外面伸进来
const HOLD = []; HOLD[IW] = { a: -.42, tilt: .92 }; HOLD[GR] = { a: -.50, tilt: .20 }; HOLD[TO] = { a: -.30, tilt: .12 }; HOLD[LN] = { a: -.42, tilt: .42 }; HOLD[XR] = { a: -.10, tilt: .10 }; HOLD[PU] = { a: -.42, tilt: .30 };
export const PUMP = -HOLD[PU].a; // 气压枪的手柄在屏幕上朝哪边：往这边拉是吸，反过来推是打
export const grip = new Grip({
  at: f => G.scr(grip.mode === 'drag' ? f.hole() : f.a()),
  press: (f, x, y) => G.press(f, x, y), drag: (f, x, y) => G.drag(f, x, y), place: (f, x, y) => { G.vp.x = x; G.vp.y = y; }, lift: f => G.lift(f), notch: () => { buzz(6); if (grip.mode === 'pump') G.suck(grip.k); }, stroke: (f, k, dk) => { if (G.held === f && f.stroke) f.stroke(k, dk); },
});

// 咬着的工具画在哪：p 屏幕位置，s 大小，a 手柄朝向，ty 翘起多少。枪身不跟着手指转，拧的时候只有套筒转
export function pose(f, tool) {
  const t = T[kind(f)] || T.Union, h = HOLD[tool], q = { s: t.s, a: h.a, tx: 0, ty: h.tilt, up: .5 }, v = f.a();
  if (tool === GR && G.held === f) { const c = G.scr(f.hole()), k = f.s.k2 || 1; q.p = { ...c, x: lerp(c.x, G.vp.x, k), y: lerp(c.y, G.vp.y, k), d: c.d - .2 }; return q; }
  if (tool === TO && G.weld === f) { const s = G.scr(v), x = G.vp.x - s.x, y = G.vp.y - s.y, l = Math.hypot(x, y) || 1, m = Math.min(1, 46 / l); q.p = { x: s.x + x * m, y: s.y + y * m, d: s.d }; return q; }
  q.p = grip.nozzle(G.scr(v)); if (tool === IW && f.s.m === 'tap' && G.kick > 0) { const k = 26 * G.kick; q.p.x += Math.cos(-h.a) * k; q.p.y += Math.sin(-h.a) * k; } return q; // 敲一下，枪身往后顿
}
