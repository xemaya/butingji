// 演示：镜头从左边扫过三排鼓，停在剖开的那边。start() 开始，stop() 停；点一下屏幕提前结束
import { V, lerp, sm } from '../kit.js';
const SEC = 9;
export class Show {
  constructor(G, end) { this.G = G; this.end = end; this.active = false; this.t = 0; }
  start() { this.active = true; this.t = 0; }
  stop() { if (!this.active) return; this.active = false; this.G.go(.8); this.end(); }
  step(dt) { // 演示时机器照样转，只是镜头归这里管
    const G = this.G, c = G.cam, k = sm(0, 1, (this.t += dt) / SEC), at = V(lerp(-3.6, 3.9, k), lerp(.5, -.3, k), 0); G.now += dt; G.shaft(dt); G.lit = Math.min(9, Math.floor(this.t * 1.1)); c.aspect = G.w / G.h; c.clearViewOffset(); c.position.copy(at).add(V(lerp(-3.4, -1.2, k), lerp(1.2, 1.5, k), lerp(5.2, 6.6, k))); c.lookAt(at); c.updateProjectionMatrix(); c.updateMatrixWorld(); if (this.t > SEC) this.stop();
  }
}
