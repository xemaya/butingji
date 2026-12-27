// 坏处。每种写清：看见的（label）、对整台火箭的影响（fx）、一步一步怎么修（steps）
// 手势怎么算、一步接一步怎么走、焊完吹凉、烤热趁热拧，都是公用的 ../chain.js；这里只管零件长什么样、影响什么
import { V, TAU, clamp, lerp, rnd } from '../kit.js';
import { IW, GR, TO, LN, XR, PU } from './tools.js';
import { Fault, Weld, Hot, WELD, CHILL, qt } from '../chain.js';
import { Xray } from '../xray.js';
import { S as A } from './audio.js';
import L from './layout.js';
import { TUNE } from './sim.js';
import { skin } from './wall.js';
import { PIPE, BL } from './inside.js';
import { G } from './game.js';

const xyz = p => V(...p), JOIN = { ...WELD, v: 21 }, TURN = '顺时针画圈';

// ================= 漏、没压力 =================
export class Leak extends Fault { // 接头松了
  constructor(k) { super({ k, label: `${L.fname[k]}漏了`, pos: xyz(L.flanges[k]), w: 1.2, steps: [{ k: IW, m: 'turn', n: 2, h: TURN }] }); } fx(e) { e.leak += TUNE.leak * (1 - this.p * .6); } part() { return G.body.n['flange' + this.k]; } jet() { return { p: this.hole(), n: V(.25, this.k === 'K' ? 1 : -1, .7).normalize(), q: 1 - this.p * .8 }; } born() { A.burst(); }
}
const AIR = { k: PU, m: 'pump', dir: -1, oil: 'air', h: '往前推，打气', t: [1.2, 2.4, 5] };
export class Press extends Fault { // 箱里没压力，两台泵都吸不上来。推两下
  constructor() { super({ label: '箱里没压力', pos: xyz(L.gas), w: 1.1, steps: [AIR, { ...AIR }] }); } fx(e) { e.press = lerp(TUNE.press, 1, this.fill * .8); } get fill() { return this.done ? 1 : (this.st + this.p) / 2; } born() { A.down(); } left(i) { if (i) { A.prime(); A.spin(1.2); } }
}

// ================= 冷的一头 =================
const FIRE = { k: TO, m: 'hold', v: .56, fire: 1, h: '按住，把冰烤化', or: { k: IW, m: 'tap', n: 12, t: [0, 0, 9], h: '硬敲，要敲很多下' } }, THAW = { k: TO, m: 'hold', v: .48, fire: 1, h: '按住，把冰烤化' }, OPEN = { k: IW, m: 'turn', n: 1.6, dir: -1, t: [3, 5, 9], h: '逆时针画圈' }, HIT = .42;
export class Ice extends Hot { // 阀上结冰。用火烤，或者拿扳手一下一下硬敲；长满就冻死，烤化了还要趁没冻回去拧开
  constructor(z) { super({ z, label: `${L.vname[z]}结冰`, pos: xyz(L.valves[z]), late: '又冻上了', steps: [FIRE], jam: false }); }
  fx(e) { e.valve[this.z] = this.jam ? 2 : 1; } part() { return this.jam ? G.body.n['valve' + this.z] : null; }
  get ice() { return this.st ? this.warm ? .08 + .50 * (1 - this.hot / this.secs) : .06 : lerp(1, .10, Math.max(this.heat, this.out)); } // 冰还剩几成，画面照它画
  freeze() { if (this.jam || this.done) return; this.jam = true; this.steps = [THAW, OPEN]; this.label = `${L.vname[this.z]}冻死了`; this.force = false; this.out = this.raw = 0; this.w = 1.5; this.p = this.heat; this.part().rotation.z = -OPEN.n * TAU; A.choke(); G.shake = Math.max(G.shake, 6); if (G.held === this) G.drop(.3); }
  gone() { const n = G.body.n['valve' + this.z]; n.rotation.z = 0; G.sim.ice[this.z] = 0; A.shatter(); }
  down(x, y) { if (this.force) { const t = G.now; if (t - (this.ht ?? -1) < HIT) return false; this.ht = t; } return super.down(x, y); } // 敲得再快也没用，冰一下只裂一道
  on(v) { super.on(v); if (this.force) { A.hit ? A.hit(1 + this.hit % 3) : A.crackle(); this.chips(5); } else if (this.prep) { if (Math.random() < .5) G.fx.steam(this.hole().add(V(rnd(-.2, .2), rnd(-.1, .2), .1)), 1, { s1: .5, a: .16 }); if (Math.random() < .10) { A.crackle(); this.chips(1); } } }
  chips(n) { for (let i = 0; i < n; i++) G.fx.spark(this.hole().add(V(rnd(-.2, .2), rnd(-.15, .1), .15)), 1, 1.4, [1.2, 1.7, 2.0]); }
  strain() { G.shake = Math.max(G.shake, 2); } left(i) { super.left(i); if (!i && this.jam) { A.shatter(); this.chips(14); } } cooled() { A.ice(); }
  next(q) { if (this.force && !this.jam) { this.force = false; this.w = .9; Fault.prototype.next.call(this, Math.min(q, 2)); return; } super.next(q); }
}

// ================= 热的一头 =================
const ZIG = [[-.29, .045], [-.17, -.035], [-.05, .05], [.08, -.03], [.18, .04], [.29, -.02]];
const cool = z => { const s = G.sim; s.T[z] = Math.min(s.T[z], .6); s.since[z] = s.red[z] = 0; };
export class Seam extends Weld { // 壁上裂了一道：焊上，趁红吹凉
  constructor(z) { const [x, y] = L.seams[z]; super({ z, label: `${L.zname[z]}裂了`, steps: [JOIN, CHILL] }, ZIG.map(([a, b]) => skin(x + a, y + b, .012)), 0, .018); } born() { this.split(); A.burst(); G.shake = Math.max(G.shake, 9); }
  fx(e) { e.seam[this.z] = 1; if (!this.st) e.leak += TUNE.seam * (1 - this.p * .7); } gone() { super.gone(); if (!this.burnt) cool(this.z); }
}
const RIM = [[-.19, -.10], [-.19, .11], [0, .12], [.19, .11], [.19, -.10]];
export class Hole extends Weld { // 烧穿了：接过钢板盖上，沿边焊，趁红吹凉
  constructor(z) { const [x, y] = L.seams[z]; super({ z, label: `${L.zname[z]}烧穿了`, pos: skin(x, y, .03), off: V(.62, -.16, .20), steps: [{ k: GR, m: 'fit', want: 'patch', h: '拖回去盖上' }, { ...JOIN, h: '沿着板边焊，别快' }, CHILL] }, RIM.map(([a, b]) => skin(x + a, y + b, .035)), 1, .02); }
  born() { G.body.hole(this.z, true, false); A.burst(); G.shake = 14; G.fx.spark(this.pos, 40, 5); } fx(e) { e.hole[this.z] = 1; e.leak += TUNE.hole * (this.st > 1 ? .1 : this.st ? .45 * (1 - this.p) + .1 : 1); }
  a() { return this.st ? super.a() : Fault.prototype.a.call(this); } hole() { return this.st ? super.hole() : this.pos.clone(); } put(p) { if (this.st) return; const n = G.body.n['patch' + this.z]; n.visible = !!p; if (p) n.position.copy(p); }
  left(i) { super.left(i); if (!i) { const n = G.body.n['patch' + this.z]; n.position.copy(n.userData.p0); G.body.hole(this.z, true, true); this.split(); A.clang(.8); } } gone() { super.gone(); G.body.hole(this.z, false, true); cool(this.z); }
}
export class Tube extends Fault { // 冷却管断了：拔掉旧的，接过新的装上，拧紧
  constructor(z) { const k = z > 1 ? 'b' : 'a'; super({ z, n: 'tube' + k, label: `${L.zname[z]}的管断了`, pos: xyz(L.tubes[k].p), off: V(.62, .02, .45), steps: [{ k: GR, m: 'pull', way: 0, h: '拔掉旧的' }, { k: GR, m: 'fit', want: 'tube', h: '拖回去装上' }, { k: IW, m: 'turn', n: 1.6, h: TURN }] }); }
  fx(e) { e.tube = this.z; e.leak += TUNE.tubeLeak * (this.st > 1 ? 1 - this.p * .8 : 1); } get node() { return G.body.n[this.n]; }
  born() { G.body.burnt(this.node, true); A.burst(); G.shake = Math.max(G.shake, 8); G.fx.spark(this.pos, 16, 3); } gone() { const n = this.node; G.body.burnt(n, false); n.visible = true; n.position.copy(n.userData.p0); if (this.done) G.sim.T[this.z] = Math.min(G.sim.T[this.z], .72); }
  put(p) { const n = this.node; this.inHand = this.st === 1 && p ? n : null; if (this.st > 1) return; n.visible = this.st ? !!p : true; n.position.copy(p || n.userData.p0); } left(i) { const n = this.node; if (!i) G.body.burnt(n, false); else if (i === 1) { n.visible = true; this.on(); } } on() { if (this.st < 2 && !(this.st === 1 && this.p === 0)) return; this.node.position.copy(this.node.userData.p0).add(V(.03, -.025, .05).multiplyScalar(1 - (this.st > 1 ? this.p : 0))); } // 装上还没拧紧：歪着一点，两头冒汽
  jet() { return this.st === 1 && G.held !== this ? { p: this.pos.clone().add(V(-.16, 0, .05)), n: V(-.2, .5, .8).normalize(), q: .7 } : { p: this.pos.clone().add(V(this.st > 1 ? .18 * (Math.random() < .5 ? 1 : -1) : 0, 0, .05)), n: V(.1, .7, .7).normalize(), q: this.st > 1 ? .6 * (1 - this.p) : .8 }; }
}

// ================= 藏在里面的两处：先探，再打开 =================
const found = (f, t) => { f.blind = 0; f.view = 'all'; f.t = 1; f.next(qt(f.x.tw, t)); G.mark(); G.view = 'all'; G.aim(f); };
export class Pump extends Fault { // 泵里断了一片叶子，外面那圈看不出来。泵在屏幕上小，绕圈找拇指会压住屏，所以当一块面来找；再切开泵壳，夹出半片
  constructor(k) {
    const o = xyz(L.pumps[k]), i = Math.floor(Math.random() * 8), a = i / 8 * TAU, u = V(Math.cos(a), Math.sin(a), 0), v = V(-u.y, u.x, 0), at = (r, s) => o.clone().addScaledVector(u, r).addScaledVector(v, s).add(V(0, 0, .04));
    super({ z: k, ang: a, blind: 1, view: 'pump' + k, w: 2.2, label: `${L.pname[k]}在抖`, pos: at(BL.R, 0), steps: [{ k: XR, m: 'scan', h: '' }, { k: TO, m: 'trace', v: 15, h: '顺着虚线切开' }, { k: GR, m: 'pull', d: 84, way: u.x < -.2 && Math.abs(u.x) > .5 ? Math.PI : 0, h: '夹出来' }] });
    this.cutline([-.15, -.075, 0, .075, .15].map(s => at(Math.sqrt((BL.R + .11) ** 2 - s * s * .6), s)), .0125);
    this.x = new Xray(this, { view: this.view, kind: 'pump', a: o.clone().add(V(-BL.R, BL.R, 0)), b: o.clone().add(V(BL.R, BL.R, 0)), c: o.clone().add(V(-BL.R, -BL.R, 0)), pos: this.pos, half: .30, keep: .24, hint: '拿X光探针，在泵上找一找。', hint2: '找只剩半截的那一片。', beat: v => { A.tn(70 + 40 * v, .10, .10 + .55 * v, 'sawtooth', 48, 0, 0, 1); A.nz(.04, 900, 2, .1 + .3 * v); } });
  }
  fx(e) { e.pump = TUNE.pump; } born() { A.burst(); G.jolt(.8); } a() { return this.st === 1 ? this.at(this.i) : this.pos.clone(); }
  put(p) { if (this.st < 2) return; const b = G.body.bits.half; b.visible = true; b.position.copy(p || this.pos); b.rotation.z = this.ang + 1.1; }
  left(i) { if (i === 1) { this.x.shut = 1; G.body.bits.flap(this, 1); this.st = 2; this.put(null); this.st = 1; A.pull(); A.nz(.8, 3000, .7, .5, 900); G.fx.steam(this.pos, 14, { s1: .5, a: .3 }); } if (i === 2) A.clink(); } gone() { this.x.shut = 1; G.body.bits.flap(this, 0); if (G.state !== 'play' || !this.done) { G.body.bits.half.visible = false; return; } G.reveal('half'); }
  jet() { return this.st === 2 ? { p: this.pos.clone(), n: V(Math.cos(this.ang) * .5, Math.sin(this.ang) * .5, .8).normalize(), q: .6 } : null; }
  upd(dt) { if (this.x.upd(dt)) found(this, [6, 10, 16]); if (this.done) { this.t += dt; if (this.x.o <= 0) this.dead = true; return; } super.upd(dt); }
}
export class Clog extends Fault { // 冷却管里冻着一整块冰，外面一点看不出来。顺着管子找，隔着切开的那一块烤碎，再推走
  constructor() { const i = Math.floor(Math.random() * PIPE.spots.length), s = PIPE.spots[i]; super({ s0: s, blind: 1, view: 'pipe', w: 2.2, label: '冷却管冻堵', pos: PIPE.at(s), steps: [{ k: XR, m: 'scan', h: '' }, { k: TO, m: 'hold', v: .54, fire: 1, h: '按住，把冰烤碎' }, { k: PU, m: 'pump', dir: -1, oil: 'new', h: '往前推，推走' }] }); this.x = new Xray(this, { view: 'pipe', kind: 'pipe', pts: PIPE.scan, pos: this.pos, half: .30, keep: .27, hint: '拿X光探针，顺着冷却管找。', hint2: '气泡不动了，就往下游找。', beat: v => { A.nz(.05, 500 + 900 * v, 3, .06 + .5 * v, 300); if (v > .5) A.creak(v); } }); }
  fx() { } get melt() { return this.st > 1 ? 1 : this.st ? this.p : 0; } get flush() { return this.done ? 1 : this.st > 1 ? this.p : 0; } on() { if (this.st === 1 && Math.random() < .12) A.crackle(); } left(i) { if (i === 1) A.shatter(); if (i === 2) { A.valve(true); A.prime(); } } gone() { this.x.shut = 1; }
  upd(dt) { if (this.x.upd(dt)) found(this, [5, 9, 15]); if (this.done) { this.t += dt; if (this.x.o <= 0) this.dead = true; return; } super.upd(dt); }
}

// ================= 最险的一段：半片叶子卡在点火口，关了火才能拿 =================
export class Port extends Fault {
  constructor() { super({ blind: 1, boss: 1, w: 5, label: '火偏了', pos: xyz(L.jet), steps: [{ k: LN, m: 'hold', v: .5, h: '按住，冻脆' }, { k: IW, m: 'tap', n: 3, h: '敲碎' }, { k: GR, m: 'pull', d: 88, way: 0, h: '夹出来' }, { k: TO, m: 'hold', v: .60, fire: 1, h: '伸进去，按住' }] }); }
  open() { this.blind = 0; this.t = 1; this.label = '火灭了'; this.steps[0] = { ...this.steps[0], v: 1 / G.sim.frost }; const b = G.body.bits.port; Object.assign(b, { open: 1, frost: 0, hit: 0, ring: 1, glow: 1, fire: 0 }); A.pull(); A.clang(.5); }
  fx() { } on(n) { const b = G.body.bits.port; if (!this.st) { b.frost = this.p; if (Math.random() < .08) A.crackle(); } else if (this.st === 1) { b.hit = n; A.hit ? A.hit(n) : A.shatter(); G.fx.spark(this.pos, 10, 2, [2.4, 3.4, 4.2]); G.shake = 4; } else if (this.st === 3) { b.fire = this.p; A.hiss(this.p); } }
  put(p) { if (this.st !== 2) return; const r = G.body.bits.ring; r.visible = true; r.position.copy(p || this.pos.clone().add(V(0, 0, -.03))); } left(i) { const b = G.body.bits.port; if (!i) A.ice(); if (i === 1) { A.shatter(); b.hit = 3; this.st = 2; this.put(null); this.st = 1; } if (i === 2) { b.ring = 0; G.reveal('ring'); } }
  gone() { const b = G.body.bits.port; if (G.state !== 'play' || !this.done) { b.open = 0; return; } b.open = 0; G.relight(); }
}

// 液氮枪压红的：不算一处坏，不出牌子。拿着液氮枪点哪一段红的，就压哪一段
export class Red extends Fault {
  constructor(z) { const [x, y] = L.seams[z]; super({ z, aid: 1, red: 1, label: '', t: 1, pos: skin(x, y, .02), steps: [{ k: LN, m: 'hold', v: 1.05, h: '按住，压住红的', hot: 1 }] }); }
  get live() { const s = G.sim; return s.T[this.z] > .62 && !s.off && !G.has('Hole', this.z) && !(G.has('Seam', this.z) || {}).st; } next() { this.done = true; G.held = null; G.sim.press(this.z); A.ice(); G.fx.steam(this.pos, 8, { s1: .5, a: .25 }); } on() { G.sim.hold[this.z] = Math.max(G.sim.hold[this.z], .1); }
}
