// 深潜器用的粒子：在公用粒子上加水雾、冰、气泡、弧光
import { V, rnd, TAU } from '../kit.js';
import { Fx } from '../fx.js';
export class SubFx extends Fx {
  frost(p, hit) { this.add({ ty: 0, x: p.x, y: p.y, z: p.z, vx: rnd(-.25, .25), vy: rnd(-.25, .2), vz: rnd(-.9, -.2), s0: .05, s1: hit ? rnd(.22, .4) : rnd(.14, .26), life: rnd(.35, .7), c: [.72, .92, 1.0], a: hit ? .5 : .3, dr: 1.5 }); }
  shards(p, n) { for (let i = 0; i < n; i++) { const a = rnd(TAU), v = rnd(.4, 1.6); this.add({ ty: 3, x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * v, vy: Math.sin(a) * v + .4, vz: rnd(.2, 1), g: 4, s0: rnd(.012, .035), s1: .01, life: rnd(.4, .8), c: [.75, .95, 1.1], a: .9 }); } }
  arc(p, dt, wet) { if (Math.random() < dt * 60) this.pop(p, wet ? .10 : .09, [1.6, 2.4, 3.2]); if (wet) { if (Math.random() < dt * 60) this.bubbles(p, 1, .5); } else { if (Math.random() < dt * 50) this.spark(p, 2, 1.9, [5, 5.5, 7]); if (Math.random() < dt * 10) this.smoke(p, 1, .12, { a: .22, s0: .04, s1: .3 }); } }
  bubbles(p, n = 6, k = 1) { for (let i = 0; i < n; i++) this.add({ ty: 3, x: p.x + rnd(-.05, .05) * k, y: p.y + rnd(-.03, .03), z: p.z + rnd(0, .08), vx: rnd(-.25, .25) * k, vy: rnd(.35, .9), vz: rnd(0, .3) * k, s0: rnd(.008, .022), s1: rnd(.012, .03), life: rnd(.5, 1.1), c: [.45, .75, .85], a: .55, dr: .6 }); }
  jet(j, dt, slow) { const n = 90 * j.q * dt; for (let i = 0; i < n || Math.random() < n - i; i++) { const v = rnd(3.2, 5), s = .16; this.add({ ty: 2, x: j.p.x + rnd(-1, 1) * (j.len || 0) * .3, y: j.p.y + rnd(-1, 1) * (j.len || 0) * .18, z: j.p.z, vx: (j.n.x + rnd(-s, s)) * v, vy: (j.n.y + rnd(-s, s)) * v, vz: (j.n.z + rnd(-s, s)) * v, g: 5, s0: .012, s1: .02, el: rnd(8, 16), life: rnd(.18, .34), c: [.35, .6, .72], a: .55 }); if (Math.random() < .25) this.add({ ty: 0, x: j.p.x + j.n.x * .5, y: j.p.y + j.n.y * .5, z: j.p.z + j.n.z * .5, vx: j.n.x + rnd(-.4, .4), vy: j.n.y + rnd(-.3, .4), vz: j.n.z, s0: .08, s1: rnd(.3, .55), life: rnd(.4, .8), c: [.55, .72, .8], a: .13, dr: 1 }); } }
}
