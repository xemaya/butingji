// 把规则里的数变成看得见的：机身往哪边压、脚陷多深、桥板弯多少、哪条腿发红。
import { THREE, V, TAU, grp, clamp, lerp, sm, rnd } from '../kit.js';
import { Seams } from '../chain.js';
import { Mech } from './model.js';
import { World } from './world.js';
import { LEG, SIDE, PIN } from './layout.js';
export class Machine {
  constructor(scene, M) { this.scene = scene; this.mech = new Mech(M); this.world = new World(scene, M); this.root = this.mech.root; scene.add(this.root); this.seams = new Seams(this.mech.crack, { r: .026 }); this.bead = new THREE.SphereGeometry(.026, 8, 6); this.bits = []; this.b = { x: 0, y: 0, z: 0, roll: 0, pitch: 0 }; this.M = M; }
  reset(ep = 1, sim = null) { this.world.reset(ep); this.seams.clear(); this.mech.wholeLeg(); this.mech.strapsOn(ep === 3); this.mech.valve.visible = this.mech.ring.visible = ep === 4; this.mech.straps.forEach(s => { s.jaw = null; }); this.mech.crack.children.slice().forEach(o => o !== this.seams.b && o.removeFromParent()); for (const k in PIN) { const p = this.mech.pin[k]; p.hub.visible = p.o.visible = false; p.out = false; } this.mech.box.visible = false; this.bits.forEach(b => b.o.removeFromParent()); this.bits.length = 0; Object.assign(this.b, { x: 0, y: 0, z: 0, roll: 0, pitch: 0 }); this.fresh = 1; }
  // 拔下来的东西翻着跟头掉下桥
  toss(p, m) { const o = m ? new THREE.Mesh(new THREE.CylinderGeometry(.105, .105, .34, 14), m.clone()) : new THREE.Mesh(new THREE.BoxGeometry(.34, .24, .12), this.M.black); o.position.copy(p); this.scene.add(o); this.bits.push({ o, v: V(rnd(.9, 1.6), 2.2, 2.6), w: rnd(5, 9), t: 0 }); }
  step(dt, s, now) {
    const b = this.b, k = s.k, q = 1 - Math.exp(-dt * 7), idle = Math.sin(now * 1.7) * .012, W = s.phase === 'walk' ? Math.sin((s.walkQ || 0) * Math.PI * 6) : s.phase === 'off' ? Math.sin(s.pt * 9) : 0, sink = (s.feetY || 0);
    // 撑住：机身往抬脚的对角压过去；热了以后越抖越厉害
    const [dx, dz] = SIDE[s.lead], lame = s.gone ? 1 : 0;
    const jit = s.over > .6 && k > .5 ? (s.over - .6) * .05 : 0, T = { x: -.40 * k * dx + .10 * lame + W * .03, y: sink - (s.kneel||0)*.54 - .06 * k - s.dip * .62 + idle + W * .025 - s.over * .10, z: -.34 * k * dz - .10 * lame - W * .07, roll: (-.050 * k - s.over * .018) * dz - .02 * lame + (s.pod || 0) * .012 + W * .012, pitch: (.042 * k + s.over * .010) * dx - .025 * lame + (s.phase === 'stuck' && s.pt < .5 ? -.09 : 0) + (s.jam || s.phase === 'sunk' ? .11 : 0) };
    for (const a in b) b[a] = this.fresh ? T[a] : lerp(b[a], T[a], q); this.fresh = 0;
    const feet = {}, m = s.mark; for (const n of LEG) { const f = s.feet[n]; feet[n] = { x: f.x, y: f.y, z: f.z, tilt: f.tilt }; if (f.y < .3 && f.y >= 0) feet[n].y += this.world.height(f.x + s.travel) * clamp(1 - f.y / .3); }
    let hy = 0; for (const n of LEG) if (n !== s.lead && s.feet[n].y < .05) hy += feet[n].y; s.feetY = lerp(s.feetY || 0, hy / 3, q);
    const strain = {}; for (const n of LEG) strain[n] = s.strain(n);
    this.world.step(dt, { travel: s.travel, loads: s.loads, feet: s.gone ? { rf: s.feet.rf, lf: s.feet.lf, lr: s.feet.lr, rr: { x: 0, y: -9, z: 0 } } : s.feet, strain, burn: s.burn, sag: s.sag, ghost: s.ghost, mark: m ? { x: m.b - s.travel, y: this.world.height(m.b), z: s.feet[s.lead].z, ok: m.ok, dim: m.dim, a: .95 } : null });
    const press = {}; for (const n of LEG) press[n] = n === s.lead && s.air > .2 ? 0 : clamp((strain[n] - .30) / .6); this.mech.pose({ feet, press, soft: Math.min(1, dt * 9), body: { ...b, x: b.x + rnd(-jit, jit), y: b.y + rnd(-jit, jit) } }); this.mech.cargo(s.pod || 0, s.strap, now); this.mech.pipes(); this.mech.fallLeg(dt); for (const n of LEG) this.mech.tint(n, n === s.lead ? s.strain(n) * (1 - k) : s.strain(n), now);
    this.mech.beacon.material.color.setRGB(...(Math.sin(now * 5) > .2 ? [3.4, 1.1, .1] : [.5, .16, .02])); this.seams.step(dt);
    for (let i = this.bits.length; i--;) { const c = this.bits[i]; c.t += dt; c.v.y -= 9 * dt; c.o.position.addScaledVector(c.v, dt); c.o.rotation.x += c.w * dt; c.o.rotation.z += c.w * .6 * dt; if (c.t > 2.5) { c.o.removeFromParent(); this.bits.splice(i, 1); } }
  }
}
