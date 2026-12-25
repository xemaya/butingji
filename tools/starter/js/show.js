// 演示：镜头绕着转着的机器走一圈。start() 开始，stop() 停；点一下屏幕提前结束
import { V, lerp, sm } from '../kit.js';
const SEC = 8;
export class Show {
  constructor(G, end) { this.G = G; this.end = end; this.active = false; this.t = 0; }
  start() { this.active = true; this.t = 0; }
  stop() { if (!this.active) return; this.active = false; this.G.go(.8); this.end(); }
  step(dt) { // 演示时机器照样转，只是镜头归这里管
    const G = this.G, c = G.cam, k = sm(0, 1, (this.t += dt) / SEC); G.turn += dt * .8; const a = lerp(-.9, .9, k);
    G.cam.clearViewOffset(); c.aspect = G.w / G.h; c.position.copy(V(Math.sin(a) * 9, 2.4 - k, Math.cos(a) * 9)); c.lookAt(0, 0, .3); c.updateProjectionMatrix(); c.updateMatrixWorld(); if (this.t > SEC) this.stop();
  }
}
