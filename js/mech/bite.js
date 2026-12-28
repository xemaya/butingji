// 镜头推多近、工具多大、摆什么角度。手势全是公用的。
import { THREE, lerp } from '../kit.js';
import { Grip } from '../grip.js';
import { IW, GR, TO } from './tools.js';
import { G } from './game.js';
import { S as A } from './audio.js';
const T = { Pin: [1.18, .21, .50], Seized: [1.16, .21, .48], Remote: [1.12, .24, .48], Leak: [.98, .13, .42], Refill: [1.05, .22, .46], Blaze: [1.12, .30, .48], Probe: [1.9, .34, .46], Splice: [1.25, .22, .46], Strap: [1.15, .20, .46], Limit: [1.16, .21, .48], Shed: [1.18, .24, .48], Stump: [1.12, .26, .48], Press: [1.05, .20, .46], Shot: [1.0, .17, .44] };
const row = f => T[f.constructor.name] || T.Shot, TN = Math.tan(18 * Math.PI / 180);
export const size = f => row(f)[1], PUMP = .42;
export function close(f) {
  if(f.aimSpec)return G.fit(G.hud.box.bite,f.look||f.hole(),f.aimSpec.r||.80,.61,f.aimSpec.d||new THREE.Vector3(.08,.08,1));
  const h = f.scan ? f.wide() : f.mid ? f.mid() : f.hole(), r = row(f)[0], v = G.fit(G.hud.box.bite, h, r, r * .84, f.flat ? new THREE.Vector3(.02, 1.0, .8) : f.sideways ? new THREE.Vector3(.35, .16, 1) : undefined);
  if (f.L) v.d = Math.max(v.d, G.h / (2 * TN * (G.w * .237 / .9))); return v;
}
export const flat = (f, v) => { const k = G.h / (2 * TN * close(f).d); return { x: v.x * k, y: -v.y * k }; };
export const grip = new Grip({
  at: f => G.scr(grip.mode === 'drag' ? f.hole() : f.a()), press: (f, x, y) => G.press(f, x, y), drag: (f, x, y) => G.drag(f, x, y), place: (f, x, y) => { G.vp.x = x; G.vp.y = y; }, lift: f => G.lift(f),
  notch: () => { G.hud.buzz(6); if (grip.mode === 'pump') A.suck(grip.k); }, stroke: (f, k, dk) => { if (G.held === f && !f.done) f.stroke(k, dk); },
});
const ANGLE = [-.42, -.45, -.33, -.42, -.10, -PUMP];
export function pose(f, tool) {
  const p = grip.nozzle(G.scr(f.a())); if (tool === GR && G.held === f) { const q = G.scr(f.hole()); p.x = lerp(q.x, G.vp.x, f.s.k2 || 1); p.y = lerp(q.y, G.vp.y, f.s.k2 || 1); }
  if (tool === TO && G.weld === f && f.s.m === 'trace') { const dx = G.vp.x - p.x, dy = G.vp.y - p.y, k = Math.min(1, 40 / (Math.hypot(dx, dy) || 1)); p.x += dx * k; p.y += dy * k; }
  return { p, s: row(f)[2], a: ANGLE[tool] };
}
