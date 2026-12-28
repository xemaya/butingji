// 镜头和工具头的接线：推近看哪、工具画多大
import { THREE, V, clamp, lerp } from '../kit.js';
import { Grip } from '../grip.js';
import { GR } from '../gear.js';
import { polar } from './layout.js';
import { G } from './game.js';
import { S as A } from './audio.js';
export const TN = Math.tan(18 * Math.PI / 180), PUMP = .42;
export const size = f => f && f.size || .17;
// 近景：从环心上方往外看。磁靴在上半边，光在下半边，中间那道缝看得清
export function close(f) {
  const B=G.hud.box.bite;
  if(f.aimSpec){
    const q=f.aimSpec;
    return G.fit(B,f.look||f.hole(),q.r||.80,q.height||.58,q.d||V(0,.32,1));
  }
  const L = f.look && f.look(); if (L) return G.fit(B, L.at, L.w * (G.h < 320 ? .92 : 1), L.h, L.n); // 别的坏处自己说从哪看
  const a = f.fr.a, wide = G.h < 320 ? 1.36 : 1.52;
  return G.fit(B, polar(a, 3.60, .16).addScaledVector(f.fr.t, .16 * f.side), wide, .80, V(-Math.cos(a) * .78, .66, Math.sin(a) * .78));
}
const cam = new THREE.PerspectiveCamera(36, 1, .1, 220);
// 推近以后，世界里的一段在屏幕上有多长多斜。镜头还没到位时就要用
export function flat(f, v) {
  const s = close(f), n = s.n.clone().normalize(); cam.position.copy(s.at).addScaledVector(n, s.d); cam.up.set(0, 1, 0); cam.lookAt(s.at); cam.updateMatrixWorld(); const k = G.h / (2 * TN * s.d), q = v.clone().transformDirection(cam.matrixWorldInverse).multiplyScalar(v.length() * k); return { x: q.x, y: -q.y };
}
export const grip = new Grip({
  at: f => G.scr(grip.mode === 'drag' ? f.hole() : f.a()), press: (f, x, y) => G.press(f, x, y), drag: (f, x, y) => G.drag(f, x, y), place: (f, x, y) => { G.vp.x = x; G.vp.y = y; }, lift: f => G.lift(f),
  notch: () => G.hud.buzz(6), stroke: (f, k, dk) => { if (G.held === f && !f.done) f.stroke(k, dk); },
});
// 工具从上方斜着过来，不挡缝。坏处可以自己给 tilt（手柄朝哪边）和 grow（工具画多大）
export function pose(f, tool) { const p = G.scr(f.jaw && tool === GR ? f.jaw : f.a()), s = (tool === GR ? .46 : .44) * (f.grow || 1); if (G.shake > 0) { p.x += Math.sin(G.now * 90) * 2.4 * G.shake; } return { p, s: s * clamp(lerp(1, 1.12, G.h < 320 ? 1 : 0), 1, 1.2), a: f.tilt ?? (tool === GR ? .62 : .5) }; }
