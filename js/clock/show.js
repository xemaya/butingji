// 标题页的实时演示，全程用同一台钟。镜头从甲板滑向摆轮，停一拍，再拉回全机。
import { V, lerp, sm } from '../kit.js';
import { S as A } from './audio.js';

// 秒、对焦点、视线方向、距离。一段内只有一件事在动。
const cuts = [
  [0, [0.05, 0.02, 0.25], [0.29, 0.26, 1], 10.1],
  [6, [-0.24, 0, 0.29], [-0.36, 0.23, 1], 7.0],
  [11, [-2.32, -0.04, 0.34], [-0.32, 0.27, 1], 3.26],
  [16, [-2.1, 0.05, 0.33], [0.19, -0.04, 1], 3.03],
  [22, [0.0, -0.04, 0.43], [0.12, 0.22, 1], 2.99],
  [29, [0.05, -0.02, 0.48], [-0.22, 0.03, 1], 2.89],
  [34, [2.24, 0.01, 0.31], [0.27, 0.22, 1], 3.6],
  [39, [0.13, 0.08, 0.43], [0.14, 0.42, 1], 5.34],
  [45, [0, 0.0, 0.32], [-0.072, 0.18, 1], 8.4],
];
export class Show {
  constructor(G, end) {
    this.G = G;
    this.end = end;
    this.active = false;
    this.t = 0;
  }
  start() {
    if (this.active || this.G.state !== 'menu') return;
    this.active = true;
    this.t = 0;
    if (!window.JH_BOT) A.start();
    A.loop('wind', 0.15);
    A.loop('hum', 0.17);
  }
  stop() {
    if (!this.active) return;
    this.active = false;
    A.quiet();
    const G = this.G;
    G.sim.delta = 0;
    G.go(0.65);
    this.end();
  }
  step(dt) {
    const G = this.G,
      c = G.cam,
      t = (this.t += dt);
    const i = cuts.findIndex(a => t < a[0]);
    if (i < 1) {
      this.stop();
      return;
    }
    const [a, A0, D, d] = cuts[i - 1],
      [b, B, E, e] = cuts[i];
    const k = sm(a, b, t),
      at = V(...A0).lerp(V(...B), k),
      n = V(...D).lerp(V(...E), k);
    G.now += dt;
    const was = G.turn;
    if (t < 24.5 || t > 26.15) G.turn += dt * (t < 24.5 ? 1 : 1.065);
    if (Math.floor(was * 2) !== Math.floor(G.turn * 2)) A.tick(!(Math.floor(G.turn * 2) % 2), 0, t > 19 && t < 24.5);
    if (t >= 26.15 && t - dt < 26.15) A.clearWater();
    G.sim.delta = Math.sin(t * 3.68) * 0.79 * sm(28, 32, t) * (1 - sm(33, 37, t));
    const distance = lerp(d, e, k) * Math.max(1, (1.73 * G.h) / G.w);
    c.clearViewOffset();
    c.aspect = G.w / G.h;
    c.position.copy(at).addScaledVector(n.clone().normalize(), distance);
    c.lookAt(at);
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    G.now_ = { at, n, d: distance, x: G.w / 2, y: G.h / 2 };
  }
}
