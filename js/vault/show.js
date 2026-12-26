// 演示：镜头从锁栓摇到金库里等着的人，锁栓跟着一根一根退。start() 开始，stop() 停；点一下屏幕提前结束。灰盒里只有这一小段
import { V, lerp, sm } from '../kit.js';
const SEC = 10;
export class Show {
  constructor(G, end) { this.G = G; this.end = end; this.active = false; this.t = 0; }
  start() { this.active = true; this.t = 0; }
  stop() { if (!this.active) return; this.active = false; this.G.outV = this.G.sim.out = 0; this.G.go(.8); this.end(); }
  step(dt) { // 演示时机器照样转，只是镜头归这里管
    const G = this.G, c = G.cam, t = this.t += dt, k = sm(0, 1, t / SEC); G.now += dt; G.dtm = dt; G.tk += dt / .92; G.outV = G.sim.out = Math.min(14, t * 1.35);
    const a = lerp(-.25, .75, k), d = lerp(7.5, 13.5, k), at = V(lerp(-.6, 1.6, k), lerp(-.3, 0, k), 0); c.clearViewOffset(); c.aspect = G.w / G.h; c.position.set(at.x + Math.sin(a) * d, at.y + lerp(.4, 1.4, k), at.z + Math.cos(a) * d); c.lookAt(at); c.updateProjectionMatrix(); c.updateMatrixWorld(); if (t > SEC) this.stop();
  }
}
