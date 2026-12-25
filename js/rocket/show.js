// 演示，灰盒版：十六秒，绕着机器看一圈，喷管从暗红烧到亮黄，阀上长出冰。第二轮再细做
import { V, clamp, lerp, sm } from '../kit.js';
import { S as A } from './audio.js';
const E = k => k * k * (3 - 2 * k), mix = (P, k) => { const n = P.length - 1, x = clamp(k) * n, i = Math.min(n - 1, x | 0); return V(...P[i]).lerp(V(...P[i + 1]), E(x - i)); }, LONG = 16;
export class Show {
  constructor(o) { Object.assign(this, o); this.active = false; this.t = 0; this.onend = null; }
  start() { if (this.active) return; const { G } = this; A.start(); G.menu(); this.active = true; this.t = 0; G.app && (G.app.dataset.show = 1); G.sim.ice = [0, 0, 0]; }
  stop() { if (!this.active) return; this.active = false; A.quiet(); this.G.menu(); this.cam.clearViewOffset(); this.onend && this.onend(); }
  step(dt) {
    const { G, cam } = this, t = this.t += dt, k = t / LONG, s = G.sim; if (k >= 1) { this.stop(); return; } G.now += dt; const p = mix([[6.5, .6, 4.6], [3.2, .4, 5.2], [1.6, .3, 3.0], [-1.4, .9, 3.4], [-2.2, 1.1, 3.0], [1.2, 1.6, 9.5]], k), l = mix([[2.2, 0, 0], [1.5, 0, 0], [1.3, 0, 0], [-1.0, .3, 0], [-2.2, .6, 0], [.2, 0, 0]], k);
    cam.clearViewOffset(); cam.aspect = G.w / G.h; cam.fov = lerp(40, 34, k); cam.position.copy(p); cam.lookAt(l); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); G.dist = p.distanceTo(l); G.slow = 1; const h = sm(2, 7, t); s.T = [.2 + .3 * h, .3 + .62 * h, .2 + .45 * h]; s.ice = [0, 1, 2].map(i => sm(6 + i * .4, 12, t) * .9); s.v = k * .8; G.m.flame = sm(.3, 1.2, t); A.roar(G.m.flame * .9, 0, 0); A.pumps([G.m.flame, G.m.flame], []);
  }
}
