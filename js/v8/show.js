// 演示：灰盒先用一条简单的绕机镜头，约二十秒。start() 开始，stop() 停，active 表示正在演；点一下或按任意键提前结束
import { V, clamp, lerp, sm } from '../kit.js';
import { S as A } from './audio.js';
import { Core, Clamp } from './faults.js';
import { G } from './game.js';
const E = k => k * k * (3 - 2 * k), REEL = [ // 每个镜头：时长、镜头从哪到哪、看哪里
  { d: 6, p: [[-8.5, 1.2, 4.2], [-6.2, 1.6, 6.4]], l: [[-2.4, .6, 0], [-.8, .6, 0]] }, { d: 5, p: [[-1.6, 1.6, 4.4], [1.4, 1.5, 4.6]], l: [[-1.2, .9, 1], [1.1, .9, 1]] },
  { d: 5, p: [[-6.4, 1.9, 2.8], [-6.0, 1.4, 3.6]], l: [[-3.6, 1.2, .2], [-3.4, 1.1, .2]], leak: 1 }, { d: 6, p: [[-3.4, 3.6, 7.4], [-4.6, 3.3, 9.6]], l: [[0, .7, 0], [0, .5, 0]] } ];
export class Show {
  constructor(c) { this.c = c; this.active = false; }
  start() { if (this.active) return; A.start(); G.menu(); this.c.ui.st('show'); this.active = true; this.t = 0; this.F = []; G.fx.a.length = 0; }
  stop() { if (!this.active) return; this.active = false; for (const f of this.F) f.gone && f.gone(); this.F = []; G.fx.a.length = 0; A.quiet(); G.menu(); this.c.ui.st('menu'); this.onend && this.onend(); }
  step(dt) {
    this.t += dt; G.now += dt; let i = 0, t = this.t; while (i < REEL.length && t >= REEL[i].d) t -= REEL[i++].d; if (i >= REEL.length) { this.stop(); return; } const R = REEL[i], k = E(t / R.d), P = a => V(...a[0].map((v, j) => lerp(v, a[1][j], k))), cam = G.cam, as = G.w / G.h, look = P(R.l), pos = P(R.p).sub(look).multiplyScalar(as < 1.5 ? 1.5 / as : 1).add(look);
    if (R.leak && !this.F.length) { this.F = [new Core(), new Clamp(0)]; this.F[0].born(); A.burst(); G.shake = 6; } if (!R.leak && this.F.length) { this.F.forEach(f => f.gone && f.gone()); this.F = []; } this.F.forEach(f => this.c.spray(f.jet(), dt));
    G.machines(dt); G.body.frame(dt); G.fx.step(dt); cam.position.copy(pos); cam.clearViewOffset(); cam.aspect = as; cam.fov = 36; cam.updateProjectionMatrix(); cam.lookAt(look); cam.updateMatrixWorld(); G.dist = pos.distanceTo(look); A.roar(.7, .8); A.loop('jet', this.F.length ? 1 : 0);
  }
}
