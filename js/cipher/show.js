// 继电器、转鼓和主离合依次接力。两次停顿里，一次灯不亮，一次灯忽闪。
// 预演不揭晓最后四格，也不动玩家的计时与记录。
import { V, sm } from '../kit.js';
import { S as A } from './audio.js';

const TRACK = [
  [5.6,  [-1.9,.1,0],    [.3,-.1,0],     [-8,2,10.1],   [-4,.92,9.2]],
  [11,   [-3.65,1,.3],   [-.62,.84,.3],  [-1.6,.40,2.65],[.26,.33,2.95]],
  [16.4, [3.06,.8,-.37], [4.9,-.24,-.5], [-.9,.28,2.48], [.96,.76,3.74]],
  [22,   [3.8,-1.37,-.3],[2.17,-1.3,0], [1.10,1.25,3.48],[.1,.6,2.87]],
  [28,   [-2,-.52,.18],  [-1.45,.38,.12],[-1.1,-.55,5.82],[1.44,.35,6.48]],
  [34.2, [5,-1.34,-.2],  [4.81,-1.22,-.42],[-1.6,1.23,3.15],[.15,1.51,2.75]],
  [39.5, [2.24,1.86,-.3],[-.8,1.18,.04], [2,.75,3.45],     [-.4,1,5.3]],
  [45,   [-.9,.18,.05],  [.24,-.12,0],    [1.18,1.25,7.12], [5,1.98,11.5]],
];

export class Show {
  constructor(G, end) { this.G = G; this.end = end; this.active = false; this.t = 0; }
  start() {
    if (this.active || this.G.state !== 'menu') return;
    this.active = true; this.t = 0; this.dawn = .12;
    this.G.sim.got = 0; this.G.sim.half = 0; this.G.lamp = 0;
    A.start();
  }
  stop() {
    if (!this.active) return;
    const G = this.G; this.active = false;
    G.menu(); G.camera(0); this.end();
  }
  step(dt) {
    const G = this.G, s = G.sim, t0 = this.t, t = this.t += dt;
    const i = TRACK.findIndex(q => t < q[0]);
    if (i < 0) return this.stop();
    const [end, a, b, lo, hi] = TRACK[i], start = i ? TRACK[i - 1][0] : 0;
    const k = sm(start, end, t), hit = at => t0 < at && t >= at;
    G.now += dt; this.dawn = .08 + .86 * sm(2, 43, t);
    s.hold = t >= 16.45 && t < 20.3 || t >= 29.7 && t < 37.15;
    s.s = s.hold ? 0 : 1;
    // 三排鼓从慢到快，故障时按住，先从黄排重新咬合。
    G.body.wob[4] = sm(6, 8.2, t) * (1 - sm(10.6, 11.2, t));
    G.body.lax[1] = sm(12, 14, t) * (1 - sm(20, 21.2, t));
    G.body.plug(t < 16.42 || t > 20.34 ? null : V(1.17, -1.85, .35), 0);
    const hot = sm(26.8, 30.4, t) * (1 - sm(35.8, 38, t));
    G.body.boss = t > 27 && t < 38 ? { open: hot * .52, red: hot, hit: 0, frost: 0, hoop: false } : null;
    G.flick = t >= 34.1 && t < 37.1;
    G.lampTo = t >= 37.1 && t < 39.5 ? .85 : 0;
    if (hit(16.45) || hit(29.7)) A.brake();
    if (hit(20.3) || hit(37.15)) A.roll(.85);
    for (const [j, at] of [20.3, 20.6, 20.9].entries()) if (hit(at)) A.mesh(j);
    for (const at of [5.2, 14.1, 25.9]) if (hit(at)) { s.got++; A.lamp(s.got); }
    if (hit(35) || hit(35.8) || hit(36.6)) A.relay();
    if (hit(37.1)) A.found();
    if (hit(39.5)) { s.got = 0; A.lost(3); }
    G.shaft(dt * (.76 + .87 * sm(6, 15, t) - .58 * sm(37.1, 42, t)));
    const v = (p, q) => V(...p).lerp(V(...q), k);
    const c = G.cam, at = v(a, b), d = v(lo, hi).multiplyScalar(Math.max(1, 1.92 * G.h / G.w));
    c.clearViewOffset(); c.aspect = G.w / G.h;
    c.position.copy(at).add(d); c.lookAt(at); c.updateProjectionMatrix(); c.updateMatrixWorld();
    G.now_ = { at, d: d.length(), n: d.normalize(), x: G.w / 2, y: G.h / 2 };
  }
}
