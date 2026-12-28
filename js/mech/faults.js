// 右前腿的锁只有抬空了才拔得动。烧红、补漏、灭火四脚站着也能做，先做哪样就看你怎么省那几秒。
import { THREE, V, TAU, clamp, rnd } from '../kit.js';
import { Fault, Hot, Weld, WELD, CHILL, seam } from '../chain.js';
import { VEIN, TANK, VALVE, RING, CUT, RIM } from './layout.js';
import { IW, GR, TO, LN, XR, PU } from './tools.js';
import { S as A } from './audio.js';
import { G } from './game.js';
const NAME = { knee: '膝盖锁死', ankle: '脚踝锁死', hip: '胯部锁死' };
const pull = { k: GR, m: 'pull', d: 92, way: 0, h: '向右拔出锁销', t: [3.5, 7, 13] };
const hub = id => G.mech.pin[id];
const place = (o, parent, p, home) => { if (p) o.position.copy(parent.worldToLocal(p.clone())); else o.position.copy(home); };
const ZERO = V();
// 腿吃着劲硬拔：锁销只动半寸就卡住，看得出它是活的，只是压死了
const tug = Base => class extends Base {
  move(x, y) { if (this.s.m === 'pull' && this.free === false) { const h = this.hole(), a = G.scr(h), d = clamp(Math.hypot(x - a.x, y - a.y) / 100) * .05, w = V(x - a.x, a.y - y, 0).normalize().multiplyScalar(d); this.put(h.add(w)); } super.move(x, y); }
};

// blocked：现在这一步动不了，wait 说清楚差什么
export class Pin extends tug(Fault) {
  get blocked() { return !this.free; }
  constructor(id = 'knee') { super({ id, lock: 1, label: NAME[id], load: .30, steps: [{ ...pull }] }); this.pos = V(); }
  get free() { return G.sim.free; }
  hole() { return hub(this.id).hub.localToWorld(V(0, 0, .10)); }
  part() { return hub(this.id).o; }
  born() { const h = hub(this.id); h.hub.visible = h.o.visible = true; h.out = false; h.o.position.set(0, 0, 0); h.o.rotation.set(0, 0, 0); A.clang(.8); G.fx.spark(this.hole(), 14, 2.4); }
  put(p) { place(this.part(), hub(this.id).hub, p, ZERO); }
  upd(dt) { super.upd(dt); if (this.done) return; const h = hub(this.id), strain = G.sim.free ? 0 : 1; h.m.emissive.setRGB((.22 + .16 * Math.sin(G.now * 7)) * strain + .05, .015, .004); if (!strain) return; if (Math.random() < dt * 1.6 && G.cur === this) G.fx.spark(this.hole(), 1, 1); }
  gone() { const h = hub(this.id); h.o.visible = false; if (this.done) { h.out = true; G.body.toss(this.hole(), h.m); } else h.hub.visible = false; }
}
// 烧死的那只：先烧红，再撑住，趁热拔。凉了就得重烧
export class Seized extends tug(Hot) {
  get wait() { return '先点撑住，抬空再拔'; }
  get blocked() { return this.s.m === 'pull' && !this.free; }
  constructor(id = 'hip') { super({ id, lock: 1, label: '锁销烧死了', load: .30, secs: G.hard ? 9 : 13, late: '又凉了', steps: [{ k: TO, m: 'hold', v: .52, fire: 1, h: '按住，烧红锁销' }, { ...pull, h: '趁红向右拔' }] }); this.pos = V(); }
  get free() { return G.sim.free; }
  hole() { return hub(this.id).hub.localToWorld(V(0, 0, .10)); } part() { return hub(this.id).o; }
  born() { Pin.prototype.born.call(this); } put(p) { Pin.prototype.put.call(this, p); }
  tint() { const v = this.warm ? clamp(this.hot / this.secs) * .8 + .2 : this.heat; hub(this.id).m.emissive.setRGB(.06 + v * 2.8, .01 + v * v * .52, .004 + v * v * .05); this.label = this.warm ? '趁红拔出来' : '锁销烧死了'; }
  gone() { Pin.prototype.gone.call(this); }
}
// 渡鸦的遥控盒。拧松四角的螺栓也得等腿不吃劲，不然整块夹板都绷着
export class Remote extends tug(Fault) {
  get blocked() { return !this.free; }
  constructor() { super({ id: 'box', lock: 1, label: '渡鸦的遥控锁', load: .30, steps: [{ k: IW, m: 'turn', n: 1.5, dir: -1, h: '逆时针拧开' }, { ...pull, h: '向右扯下来' }] }); this.pos = V(); }
  get free() { return this.st === 0 || G.sim.free; }
  hole() { return G.mech.box.localToWorld(V(0, 0, .07)); } part() { return this.st ? null : this.knob; }
  born() { const b = G.mech.box; b.visible = true; b.position.set(0, .86, .47); b.rotation.set(0, 0, 0); this.knob = { rotation: { z: 0 } }; A.alarm(); }
  put(p) { place(G.mech.box, G.mech.legs.rf.thigh, p, V(0, .86, .47)); }
  upd(dt) { super.upd(dt); if (!this.done && this.st) G.mech.box.rotation.z = -.16; }
  left(i) { if (!i) { this.label = '扯下遥控锁'; G.yell('松了！再使把劲扯下来。', 'alert'); } }
  gone() { G.mech.box.visible = false; if (this.done) { G.body.toss(this.hole(), null); A.snap(); } }
}
// 右后腿的油缸裂了。漏着油时，三条腿撑不了那么久
export class Leak extends Weld {
  constructor() { super({ label: '后腿漏油', load: .34, steps: [WELD, CHILL], weak: 1 }, VEIN.map(p => V(...p)), 0, .021); }
  // 腿在走，焊缝也跟着走：L 每帧换成世界坐标，手指的参照点才不会漂
  sync() { this.L0 ||= this.L.map(p => p.clone()); const T = G.mech.legs.rr.thigh; this.L0.forEach((p, i) => T.localToWorld(this.L[i].copy(p))); }
  split(k) { const L = this.L; if (this.L0) this.L = this.L0; super.split(k); this.L = L; } // 裂缝画在腿上，用腿的坐标
  raw(i) { return this.L0[Math.max(0, Math.min(this.L0.length - 1, Math.floor(i)))].clone(); }
  born() { this.split(); this.sync(); A.snap(); }
  on(j) { if (this.st === this.ws) { G.body.seams.bead(this.raw(j), !j, this.id); return; } super.on(j); }
  upd(dt) { this.sync(); super.upd(dt); this.label = this.red ? '焊口还烫' : '后腿漏油'; this.weak = this.done ? 0 : this.red ? .35 : 1 - .6 * this.p; if (!this.done && !this.red && Math.random() < dt * 20 * (1 - this.p)) G.fx.oil(this.mid(rnd(.2, .9)), 1, V(rnd(-.2, .3), .25, 1), 1.5); }
}
export class Refill extends Fault {
  constructor() { super({ label: '后腿缺油', load: .22, weak: .6, steps: [{ k: PU, m: 'pump', dir: -1, oil: 'new', h: '向左上推，补满油' }] }); this.pos = V(); }
  hole() { return G.mech.legs.rr.thigh.localToWorld(V(0, .02, .40)); }
  on() { this.weak = .6 * (1 - this.p); }
}
export class Blaze extends Fault {
  constructor() { super({ label: '油管着火', load: .48, fire: 1, steps: [{ k: LN, m: 'paint', v: .56, hot: 1, h: '来回涂，扑灭火' }] }); this.pos = V(); }
  hole() { return G.mech.body.localToWorld(V(...TANK)); }
  born() { A.thunder(); }
  upd(dt) { super.upd(dt); if (this.done) return; if (Math.random() < dt * 30 * (1 - this.p * .8)) { const p = this.hole(); p.x += rnd(-.34, .34); G.fx.fire(p, 1, .8); if (Math.random() < .25) G.fx.smoke(p, 1, .04); } }
}

// ---- 第二场：照横梁、焊断梁 ----
const deck = (b, z = .95, y = .10) => G.body.world.deck.localToWorld(V(b, G.body.world.height(b) + y, z));
export class Probe extends Fault {
  constructor() { super({ label: '看不清桥板', load: 0, flat: 1, scan: 1, steps: [{ k: XR, m: 'hold', v: .75, h: '按住，照出底下的横梁', t: [2, 3.5, 6] }] }); this.r = G.scan(); this.pos = V(); }
  hole() { const [a, c] = this.r; return deck(a + (Math.min(c, RIM - .2) - a) * (this.touched ? .15 + .7 * this.p : .42)); }
  wide() { const [a, c] = this.r; return deck((a + Math.min(c, RIM)) / 2); }
  upd(dt) { if (!this.touched) this.r = G.scan(); super.upd(dt); if (this.done) return; const s = G.sim, [a, c] = this.r, to = a + (c - a) * (.15 + .85 * this.p); if (this.touched) for (const m of s.beams) if (!m.seen && !m.broken && m.b >= a - .4 && m.b <= to) { m.seen = true; G.body.world.rib(m); A.sel?.(); } }
  gone() { if (!this.done) return; const s = G.sim; s.scans.push(this.r); for (const m of s.beams) if (!m.broken && m.b >= this.r[0] - .4 && m.b <= this.r[1] + .3) { m.seen = true; G.body.world.rib(m); } }
}
// 沿着一条线走的活：焊牢断梁、切断连接梁。线钉在哪个零件上，就跟着哪个零件动
const along = Base => class extends Base {
  pin(P, node, step = .021) { this.node = node; this.L0 = seam(P, step); this.L = this.L0.map(p => node().localToWorld(p.clone())); this.i = this.dev = this.dn = this.cut = 0; this.dots = []; }
  sync() { if (this.L0) this.L0.forEach((p, i) => this.node().localToWorld(this.L[i].copy(p))); }
  mark(j) { if (j % 2) return; const o = new THREE.Mesh(G.body.bead, MARK); o.position.copy(this.L0[Math.min(j, this.L0.length - 1)]); o.scale.setScalar(this.thick || 1); this.node().add(o); this.dots.push(o); }
  sweep() { (this.dots || []).forEach(o => o.removeFromParent()); this.dots = []; }
};
const MARK = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 1.1, .25), toneMapped: false });
export class Splice extends along(Fault) {
  constructor(b, jam = false, again = false) { super({ label: jam ? '后脚陷住了' : again ? '后脚没梁踩' : '横梁断了一半', load: jam ? .5 : 0, flat: 1, opt: !jam && !again, again, jam_: jam || again, steps: [...(again ? [{ k: GR, m: 'pull', d: 92, way: -TAU / 4, h: '往上拖，把断梁拉平' }] : []), { k: TO, m: 'trace', v: again ? 20 : 30, h: '沿缝描一道，焊牢横梁' }] }); this.b = b; this.jam = jam; this.thick = 1.7; this.pos = V(); const z = .75; this.pin([[-.30, z], [-.08, z + .06], [.12, z - .05], [.32, z + .03]].map(([x, q]) => V(b + x * (jam || again ? 1.8 : 1), .13, q)), () => G.body.world.deck, .022); }
  mid() { return this.L[this.L.length >> 1].clone(); } hole() { return this.mid(); } a() { return this.touched && this.s.m === 'trace' ? this.at(this.i) : this.mid(); } on(j) { if (this.s.m === 'trace') this.mark(j); }
  upd(dt) { this.sync(); super.upd(dt); if (this.done || this.jam) return; const m = G.sim.beams.find(q => q.b === this.b); if (!m || m.broken && !this.again || G.sim.tail > this.b + 1) this.dead = true; }
  gone() { this.sweep(); if (!this.done) return; const s = G.sim; if (this.jam) { s.shore(); G.body.world.rib(s.beams.at(-1)); } else { const m = s.beams.find(q => q.b === this.b); if (m) { m.kind = 'F'; m.w = .42; if (m.broken) { m.broken = false; m.seen = true; G.body.world.mend(m.b); G.body.world.rib(m); } } G.say?.('焊牢了，谁都能踩。', 'joy'); } }
}

// ---- 第三场：救生舱近侧的扣带。右脚抬起来，舱往回滑，带子才松 ----
export class Strap extends Fault {
  constructor(i) { super({ label: i ? '后扣带断了' : '前扣带断了', load: .10, lift: 1, sideways: 1, steps: [{ k: GR, m: 'pull', d: 88, way: TAU * .19, h: '往右下拖，挂进环里', t: [3.5, 7, 13] }, { k: IW, m: 'turn', n: 2.2, h: '顺时针收紧', t: [4, 7, 12] }, { k: TO, m: 'hold', v: .8, fire: 1, h: '按住，点牢固定片' }] }); this.i_ = i; this.pos = V(); this.kept = 0; }
  get rig() { return G.mech.straps[this.i_]; } get free() { return this.st === 2 || G.sim.free && G.sim.lead === 'rf'; } get blocked() { return !this.free; }
  get wait() { return G.sim.lead === 'rf' ? '先点撑住，舱滑回来才松' : '带子绷着，先迈左脚'; }
  hole() { return G.mech.body.localToWorld(this.rig.end.clone()); } part() { return this.st === 1 ? this.rig.reel : null; }
  put(p) { this.rig.jaw = p ? G.mech.body.worldToLocal(p.clone()) : null; }
  move(x, y) { if (this.st === 1 && !this.free) { if (!(this.pin > 0)) { this.pin = .6; G.note('顶住了', this.a(), 1); G.drop(.25); } return; } super.move(x, y); }
  // 棘齿：收过的格子不会退
  on() { if (this.st !== 1) return; const n = Math.floor(this.p * 6); if (n > this.kept) { this.kept = n; A.bite?.(); G.hud.buzz(14); } }
  left(i) { this.put(null); if (i === 0) A.seat(); }
  upd(dt) { super.upd(dt); const s = G.sim; s.strap[this.i_] = this.done ? 1 : this.st === 0 ? 0 : this.st === 1 ? .25 + .55 * this.p : .85; this.load = .10 * (1 - s.strap[this.i_]); if (!this.done && this.st === 1) this.label = '扣带还松着'; if (!this.done && this.st === 2) this.label = '固定片没点牢'; }
  gone() { this.put(null); if (this.done) { G.sim.strap[this.i_] = 1; A.clang(1); } }
}

// ---- 第四场：限位销和卸腿，两条路摆在一起 ----
export class Limit extends Seized {
  constructor(n) { super('lim'); this.lock = 0; this.lift = 1; this.n = n; this.opt = 0; }
  tint() { super.tint(); if (!this.warm) this.label = this.n > 1 ? '限位销焊死了' : '限位销又锁了'; }
  upd(dt) { super.upd(dt); if (G.sim.gone) this.dead = true; }
  gone() { super.gone(); if (this.done) { G.sim.good = this.n; G.yell(this.n > 1 ? '松了！能好好走两步。' : '松了，只够走一步！', 'joy'); } }
}
export class Shed extends along(Fault) {
  constructor() { super({ label: '卸掉右后腿', load: 0, lift: 1, shed: 1, steps: [{ k: LN, m: 'paint', v: .5, h: '来回涂，冻住油管' }, { k: IW, m: 'turn', n: 3, dir: -1, h: '逆时针，松开螺栓圈', t: [5, 9, 15] }, { k: TO, m: 'trace', v: 26, h: '沿线切断连接梁' }] }); this.pos = V(); this.thick = 1.3; this.pin(CUT.map(p => V(...p)), () => G.mech.legs.rr.thigh); }
  get free() { return this.st < 2 || G.sim.free; } get blocked() { return !this.free; } get wait() { return '先点撑住，腿抬空才能切'; }
  hole() { const T = G.mech.legs.rr.thigh; return this.st === 2 ? this.L[this.L.length >> 1].clone() : T.localToWorld(V(...(this.st ? RING : VALVE))); } mid() { return this.hole(); } a() { return this.st === 2 && this.touched ? this.at(this.i) : this.hole(); }
  part() { return this.st === 1 ? G.mech.ring : null; }
  hold(...q) { if (this.blocked) { if (!(this.pin_ > 0)) { this.pin_ = .7; G.note('顶住了', this.a(), 1); G.drop(.3); } return; } super.hold(...q); }
  on(j) { if (this.st === 2) this.mark(j); }
  left(i) { if (i === 0) { G.mech.valve.visible = false; A.snap(); G.yell('油管断了。接着松螺栓，不急，拧到哪算哪。', 'calm'); } if (i === 1) { G.mech.ring.visible = false; A.clang(1); G.yell('就剩一根梁。抬空了再切。', 'alert'); } }
  upd(dt) { this.sync(); super.upd(dt); if (this.pin_ > 0) this.pin_ -= dt; if (this.st === 1) this.label = '拧松了一圈螺栓'; if (this.st === 2) this.label = '还连着一根梁'; }
  gone() { this.sweep(); if (!this.done) return; const s = G.sim; G.fx.spark(this.hole(), 40, 4); s.shed(); G.mech.dropLeg(); A.snap(); A.stomp(1.3); G.hud.hold(false); G.hud.buzz([60, 30, 80]); G.yell('……轻了。剩下的三条，够用。', 'calm'); }
}

// 卸完以后：断口喷油，三条腿的油压掉得快。先冻住断口，再把油压补上
export class Stump extends Fault {
  constructor() { super({ label: '断口喷油', load: .30, weak: 1, steps: [{ k: LN, m: 'paint', v: .56, h: '来回涂，冻住断口' }] }); this.pos = V(); }
  hole() { return G.mech.body.localToWorld(V(-1.62, 2.72, 1.24)); }
  upd(dt) { super.upd(dt); this.weak = this.done ? 0 : 1 - .6 * this.p; if (!this.done && Math.random() < dt * 24 * (1 - this.p)) G.fx.oil(this.hole(), 1, V(rnd(-.4, .1), .2, 1), 1.6); }
}
export class Press extends Fault {
  constructor() { super({ label: '油压不够', load: .22, weak: .7, steps: [{ k: PU, m: 'pump', dir: -1, oil: 'new', h: '向左上推，补足油压' }] }); this.pos = V(); }
  hole() { return G.mech.body.localToWorld(V(.56, 2.80, 1.0)); } on() { this.weak = .7 * (1 - this.p); }
}
