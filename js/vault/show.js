// 金库里只听得见钟声。先让玩家看懂一根栓怎么退，再让它自己弹回来。
// 每一镜记录结束时间、起止焦点和相机相对焦点的位移。镜头只碰展示局，不发成绩。
import { V, lerp, sm } from '../kit.js';
import { S as A } from './audio.js';

const TRACK = [
  [5.5,  [1, 0, 0],      [.25,.20,0],    [6.4,1.1,12], [3,.65,9.8]],       // 门板和门后的人
  [10,   [.45,.8,.15],   [-.38,.8,.12], [1.22,.4,3.3],[-.64,.11,2.48]],  // 钟停了一只
  [16,   [-1,-1,.10],    [-1.2,-.3,0],  [-1,.32,2.5], [.30,.68,3.55]],   // 套筒、过轮、大轮
  [21,   [1.45,1.87,0],  [2.18,.16,0],  [1.2,.4,3.2], [1.62,.27,3.09]],   // 一根根收进门里
  [27,   [5.2,1.10,-.7], [5.55,-1.2,-2],[1.54,.20,4.0],[1.1,.65,4.45]], // 风扇到小野的账本
  [33,   [.75,-.71,.08], [.94,-.74,.04],[.50,.48,2.6],[1.03,.08,2.22]], // 风扇带裂玻璃
  [38,   [-2.15,-.65,0], [-1.93,.1,0],  [-.83,.65,3.3],[.30,.9,3.16]],    // 备用栓猛地弹出
  [44,   [-.75,-.1,0],   [1,.08,0],     [-1.6,.7,6.6],[5.6,1.65,11.6]], // 退回全景，等玩家接手
];
const BOLTS = [11.6, 12.52, 14.36, 16.2, 17.12, 18.04, 19.88, 20.8];

export class Show {
  constructor(G, end) { this.G = G; this.end = end; this.active = false; this.t = 0; }
  start() {
    if (this.active || this.G.state !== 'menu') return;
    this.active = true; this.t = 0; this.G.tk = 0; this.G.glow = 1;
    A.start();
  }
  stop() {
    if (!this.active) return;
    const G = this.G;
    this.active = false;
    G.fx.a.length = 0; G.body.fanV = 0; G.fired = G.jolt = G.tk = 0;
    G.menu(); G.camera(0); this.end();
  }
  step(dt) {
    const G = this.G, s = G.sim, t0 = this.t, t = this.t += dt;
    const i = TRACK.findIndex(q => t < q[0]);
    if (i < 0) return this.stop();
    const [end, a, b, lo, hi] = TRACK[i], start = i ? TRACK[i - 1][0] : 0;
    const k = sm(start, end, t), hit = at => t0 < at && t >= at;
    G.now += dt; G.dtm = dt;
    const tick = Math.floor(G.tk);
    G.tk += dt / .92;
    G.body.clocks[0].dust = sm(6.7, 7.7, t);
    if (tick !== Math.floor(G.tk)) {
      for (let j = 0; j < 3; j++) if (G.ticks(j)) A.tick(j, .75);
    }
    if (hit(7.7)) A.stop();
    if (hit(10.3)) A.impact(1);
    s.out = G.outV = BOLTS.reduce((n, at) => n + sm(at - .46, at, t), 0);
    BOLTS.forEach((at, j) => { if (hit(at)) { A.bolt(j); G.seat(j); } });
    if (hit(21.0)) A.fan(true);
    s.on = t >= 21 && t < 32;
    s.q = .76 * sm(22, 29, t) * (1 - sm(30, 34.2, t));
    if (hit(25.1)) A.knock(0, .8);
    if (hit(29.65)) { G.body.glazed('crack'); A.crack(); }
    if (hit(32.8)) A.taut();
    if (hit(33.44)) { G.pop(); G.body.link(1); A.shoot(); }
    A.room(s, G.e, s.q); G.fx.step(dt);

    const v = (p, q) => V(...p).lerp(V(...q), k), c = G.cam, at = v(a, b), d = v(lo, hi);
    if (t > 33.44 && t < 34) at.y += Math.sin((t - 33.44) * 59) * lerp(.06, 0, sm(33.44, 34, t));
    const zoom = Math.max(1, 1.86 * G.h / G.w);
    d.multiplyScalar(zoom);
    c.clearViewOffset(); c.aspect = G.w / G.h;
    c.position.copy(at).add(d); c.lookAt(at); c.updateProjectionMatrix(); c.updateMatrixWorld();
    G.now_ = { at, d: d.length(), n: d.normalize(), x: G.w / 2, y: G.h / 2 };
  }
}
