// 故障。每种写清：看见的（label）、对整台的影响（fx）、一步一步怎么修（steps），和每一步样子怎么变
// 手势怎么算、一步接一步怎么走、焊完吹凉、冻脆趁冷敲，都是公用的 ../chain.js；这里只管零件长什么样、影响什么
// drum 是真的在鼓上：快转时每 0.9 秒被顶一下，让开红弧，在青弧动手能追拍加速。别的不受快慢影响
import { V, TAU, clamp, lerp, rnd } from '../kit.js';
import { IW, GR, TO, LN, XR, PU } from './tools.js';
import { Fault, Weld, Hot, WELD, CHILL, qt } from '../chain.js';
import { Xray } from '../xray.js';
import { S as A } from './audio.js';
import { L, colx, drumAt } from './layout.js';
import { G } from './game.js';
import { TUNE } from './sim.js';

const NAME = ['红排', '黄排', '绿排'], OUT = '往回拉，吸出来', IN = '往前推，打进去', SUCK = { k: PU, m: 'pump', dir: 1, oil: 'mud', h: OUT };
export const kind = f => f.constructor.name;

// ================= 在鼓上的 =================
class Drum extends Fault {
  constructor(r, c, o) { super({ r, c, drum: 1, slow: .6, ix: r * L.col.n + c, pos: V(...drumAt(r, c)), ...o }); }
  fx(e) { e.row[this.r] *= this.slow; }
  get green() {
    return G.sim.x > .5 && !G.hop && this.ph >= 1 - TUNE.grip && this.ph < .57 && !G.sim.open && !G.sim.hold && G.sim.trip <= 0 && !G.e.stop;
  }
  catchBeat() {
    if (this.started === this.st) return;
    this.started = this.st;
    if (this.green) this.caught = this.st;
  }
  down(x, y) { this.catchBeat(); return super.down(x, y); }
  next(q) {
    const moving = G.sim.x > .5 && this.s.m !== 'scan';
    const won = moving && this.caught === this.st && this.bad < .5 && q >= 3;
    const at = won ? this.pos.clone() : null;
    super.next(won ? 4 : moving ? Math.min(q, 3) : q);
    if (won) G.sync(this, at);
  }
}
export class Screw extends Drum { // 鼓松了，歪着晃：拧紧
  constructor(r, c) { super(r, c, { label: NAME[r] + '松了一个', steps: [{ k: IW, m: 'turn', n: 2.4, h: '顺时针画圈' }] }); }
  born() { G.body.wob[this.ix] = 1; } gone() { G.body.wob[this.ix] = 0; } on() { G.body.wob[this.ix] = 1 - this.p; }
}
export class Brush extends Drum { // 刷子磨断，碎毛卡在鼓边，烧着的碳粉直冒火花：先吸走碳粉，再把断刷毛夹出来
  constructor(r, c) { super(r, c, { slow: .65, label: NAME[r] + '冒火花', steps: [SUCK, { k: GR, m: 'pull', d: 92, way: Math.PI * .8, h: '夹住，往外拖' }] }); this.pos.add(V(-.30, -.24, -.16)); }
  born() { this.look = this.pos.clone().add(V(.18, .14, 0)); this.v = G.body.tuft(this.pos); } gone() { this.v.kill(); } put(p) { this.v.o.position.copy(p || this.pos); } on() { if (!this.st) this.v.coal(1 - this.p); } left(i) { if (!i) this.v.coal(0); }
  upd(dt) { super.upd(dt); if (!this.done && !this.st && Math.random() < dt * 6 * (1 - this.p)) { G.fx.spark(this.pos, 3, 1.2, [4, 1.8, .5]); A.nz(.014, 5200, 3, .10); } }
}
export class Skew extends Drum { // 震错半格，小窗里露着半个字：轻敲。慢转三下，快转四下；踩中青弧两拍就够
  constructor(r, c) { super(r, c, { label: NAME[r] + '字歪了', steps: [{ k: IW, m: 'tap', n: 3, h: '点一下敲一下' }] }); this.pos.add(V(.20, .30, -.14)); this.look = V(...drumAt(r, c)).add(V(0, .06, 0)); }
  born() { this.on(); } gone() { G.body.skew[this.ix] = 0; } on() { G.body.skew[this.ix] = .52 * (1 - this.p); }
  down() {
    this.touched = 1; this.idle = 0;
    if (G.hop || G.now < (this.after || 0)) return false;
    const strong = this.green && G.now >= (this.until || 0);
    this.after = G.now + .10;
    if (strong) { this.until = G.now + TUNE.jolt * .7; this.caught = this.st; }
    this.p = Math.min(1, this.p + (strong ? .5 : G.sim.x > .5 ? .25 : .334));
    G.knock(this); this.on();
    if (this.p >= .999) this.next(qt(this.tw, [1.8, 3.2, 6]));
    return false;
  }
}
export class Squeal extends Drum { // 油干了，结成泥，尖叫：吸出黑泥，打进新油
  constructor(r, c) { super(r, c, { label: NAME[r] + '干磨', steps: [{ k: PU, m: 'pump', dir: 1, oil: 'old', h: OUT }, { k: PU, m: 'pump', dir: -1, oil: 'new', h: IN }] }); }
  born() { this.v = G.body.hub(this.pos); this.paint(); } gone() { this.v.kill(); } on() { this.paint(); } paint() { this.v.set(this.st ? 0 : 1 - this.p, this.st ? 1 - this.p : 1); }
  upd(dt) { super.upd(dt); if (!this.done && !this.st && Math.random() < dt * 3) A.squeak(.5 - .4 * this.p); }
}
export class Tooth extends Drum { // 一排转不动，八个鼓一个样：有个鼓里的齿被锉平了。照出来是哪个，松开轴帽，换新齿轮
  constructor(c) {
    super(1, c, { slow: .2, blind: 1, view: 'row', label: '黄排转不动', off: V(.52, -.40, .30), steps: [{ k: XR, m: 'scan', h: '' }, { k: IW, m: 'turn', n: 1.6, dir: -1, h: '逆时针画圈' }, { k: GR, m: 'fit', want: 'gear', h: '拖回去装上' }] }); const z = this.pos.z - .2;
    this.x = new Xray(this, { view: 'row', kind: 'row', a: V(colx(2) - .12, 0, z), b: V(colx(7) + .12, 0, z), pos: V(colx(c), 0, z), half: .50, keep: .44, near: .5, hint: '外面看不出，照照鼓里面。', hint2: '找外圈不跟着转的那个。', beat: v => { A.nz(.02, 1700, 5, .05 + .6 * v); A.tn(520, .03, .03 + .2 * v, 'square', 260); } });
  }
  born() { G.body.tooth = { c: this.c, st: 0, at: null }; } gone() { if (G.state !== 'play') { this.x.shut = 1; return; } this.z = .5; if (G.body.tooth) G.body.tooth.st = 3; }
  find() { this.blind = 0; this.view = 'all'; this.t = 1; this.next(qt(this.x.tw, [6, 10, 16])); G.arrive(this); G.yell('齿是锉平的，有人动过！', 'panic'); }
  left(i) { if (G.body.tooth) G.body.tooth.st = i + 1; if (i === 1) { A.clink(); G.body.tooth.fall = .001; } } put(p) { if (G.body.tooth) G.body.tooth.at = p; } on() { if (this.st === 1) G.body.tooth.turn = this.p; }
  upd(dt) { if (this.x.upd(dt)) this.find(); if (this.done) { if ((this.z -= dt) <= 0) this.x.shut = 1; if (this.x.o <= 0) { this.dead = true; G.body.tooth = null; } return; } super.upd(dt); }
}

// ================= 剖面里的 =================
export class Leak extends Weld { // 油管裂了，一滴一滴落在黄排离合上。它不修好，黄排修了还会滑
  constructor() { super({ label: '上面滴油', steps: [WELD, CHILL], wait: 7 }, L.pipe.map(p => V(...p, L.pz + .075))); } fx() { }
  born() { this.split(); } upd(dt) { super.upd(dt); if (this.done) return; const wet = !this.st; G.body.drip(wet ? this.t : -1); if (!wet) return; if ((this.wait -= dt) <= 0) { this.wait = G.hard ? 5 : 7; G.oily(); } } gone() { super.gone(); G.body.drip(-1); }
}
export class Slip extends Fault { // 油滴在离合上，打滑：吸掉油，还在滑，再把压紧螺母拧上
  constructor(r) { super({ r, label: NAME[r] + '打滑', pos: V(L.disc + .22, L.row[r], L.shaft.z + .30), steps: [{ k: PU, m: 'pump', dir: 1, oil: 'old', h: OUT }, { k: IW, m: 'turn', n: 1.8, h: '顺时针画圈' }] }); this.nut = V(L.nut, L.row[r], L.shaft.z + .22); this.look = V(L.disc + .46, L.row[r], L.shaft.z + .25); }
  fx(e) { e.row[this.r] *= .4; } hole() { return (this.st ? this.nut : this.pos).clone(); } born() { G.body.smear(this.r, 1); G.body.lax[this.r] = 1; } gone() { G.body.smear(this.r, 0); G.body.lax[this.r] = 0; } on() { if (this.st) { G.body.lax[this.r] = 1 - this.p; G.body.nut[this.r].rotation.x = this.p * TAU * 1.8; } else G.body.smear(this.r, 1 - this.p); }
}
export class Cut extends Weld { // 绿排没信号，线看着都好：里面断了一根。照出断在哪，焊上，吹凉，线皮合上
  constructor() {
    const W = L.wire, j = Math.floor(rnd(W.n)), y = rnd(W.b + .26, W.t - .30), x = W.x + (j - (W.n - 1) / 2) * W.d, p = V(x, y, W.z);
    super({ r: 2, j, y0: y, blind: 1, view: 'wire', label: '绿排没信号', pos: p, steps: [{ k: XR, m: 'scan', h: '' }, WELD, CHILL], dark: 1 }, [V(x, y + .13, W.z + .05), V(x, y, W.z + .05), V(x, y - .13, W.z + .05)], 1, .012);
    this.x = new Xray(this, { view: 'wire', kind: 'wire', a: V(W.x, W.t - .10, W.z), b: V(W.x, W.b + .10, W.z), pos: V(W.x, y, W.z), half: .34, keep: .30, near: .3, hint: '线看着都好，照照里面。', hint2: '顺着光点走，看断在哪。', beat: v => A.nz(.03, 2600 + 1800 * v, 3, .04 + .4 * v) });
  }
  fx(e) { e.row[2] *= .1; } born() { G.body.cut = { j: this.j, y: this.y0, q: 0 }; } gone() { super.gone(); this.z = G.state === 'play' ? .5 : 0; if (!this.z) this.x.shut = 1; if (G.body.cut) G.body.cut.q = 1; }
  a() { return this.st ? super.a() : this.pos.clone(); } hole() { return this.st ? super.hole() : this.pos.clone(); }
  find() { this.blind = 0; this.view = 'all'; this.t = 1; this.next(qt(this.x.tw, [5, 9, 15])); G.arrive(this); }
  on(j) { super.on(j); if (this.st === 1 && G.body.cut) G.body.cut.q = this.p; } left(i) { super.left(i); if (i === 1) G.body.cut.q = 1; }
  upd(dt) { if (this.x.upd(dt)) this.find(); if (this.done) { if ((this.z -= dt) <= 0 && !this.x.shut) { this.x.shut = 1; G.body.seams.unbead(99, this.id); } if (this.x.o <= 0) { this.dead = true; G.body.cut = null; } return; } super.upd(dt); if (this.st === 1 && G.body.cut) G.body.cut.q = this.p; }
}
export class Relay extends Hot { // 触点烧粘了，三排一顿一顿：冻脆，趁冷敲三下。不冻也能硬敲，十二下，最高合格
  constructor() { super({ label: '继电器粘住', late: '霜化了', pos: V(L.relay[0], L.relay[1], L.relay[2] + .14), secs: 6, steps: [{ k: LN, m: 'hold', v: .66, h: '按住，冻脆', or: { k: IW, m: 'tap', n: 12, t: [98, 99, 100], h: '硬敲，要敲很多下' } }, { k: IW, m: 'tap', n: 3, h: '趁冷敲' }] }); }
  fx(e) { e.all *= .6; } born() { G.body.weldlump = this.v = { frost: 0, hit: 0 }; } gone() { this.v.hit = 1; G.body.weldlump = null; G.body.chip(this.pos, 5, .05); }
  tint() { this.v.frost = this.st ? .45 + .55 * clamp(this.hot / this.secs) : this.heat; } on(n) { super.on(n); if (this.force || this.warm) { this.v.hit = this.p; G.body.chip(this.pos, this.force ? 1 : 3, .035); } }
  upd(dt) { super.upd(dt); if (!this.done && Math.random() < dt * 4 * (1 - this.v.frost)) A.nz(.012, 4200, 5, .14); }
}
export class Bar extends Weld { // 铜条烧裂了，三排一起慢
  constructor() { super({ label: '铜条裂了', steps: [WELD, CHILL] }, L.bar.map(p => V(...p, L.bz + .045))); } fx(e) { e.all *= .65; } born() { this.split(); }
  upd(dt) { super.upd(dt); if (!this.done && !this.st && Math.random() < dt * 5) G.fx.spark(this.at(lerp(this.i, this.L.length - 1, rnd())), 2, 1, [2, 3, 6]); }
}
export class Motor extends Fault { // 碳刷磨没了：拔掉旧的，吸干净槽里的碳粉，插上新的
  constructor() { super({ label: '电机没劲', pos: V(...L.brush), off: V(.34, .30, .22), steps: [{ k: GR, m: 'pull', d: 88, way: -Math.PI * .36, h: '拔掉旧的' }, SUCK, { k: GR, m: 'fit', want: 'brush', h: '拖回去插上' }] }); this.look = this.pos.clone().add(V(-.04, .10, 0)); }
  fx(e) { e.all *= .55; } born() { G.body.carbon = this.v = { st: 0, at: null, dust: 1 }; } gone() { G.body.carbon = null; } put(p) { this.v.at = p; } on() { if (this.st === 1) this.v.dust = 1 - this.p; } left(i) { this.v.st = i + 1; this.v.at = null; if (!i) A.clink(); }
}
export class Plug extends Fault { // 插头被震出来，三排齐停，大灯没亮：推回去
  constructor() { super({ label: '插头松了', stop: 1, w: 1, pos: V(L.plug[0], L.plug[1], L.plug[2]), off: V(-.46, -.16, .12), steps: [{ k: GR, m: 'fit', h: '拖回去插好' }] }); this.look = this.pos.clone().add(V(-.2, -.02, 0)); }
  fx(e) { e.stop = true; } a() { return this.jaw ? this.jaw.clone() : this.hole().add(this.off); } born() { this.put(null); } put(p) { G.body.plug(p || this.hole().add(this.off), p ? 1 - clamp(p.distanceTo(this.pos) / .5) : 0); } gone() { G.body.plug(null); }
}
export class Lamp extends Weld { // 大灯的线烧断了，灯一亮一灭：焊上，吹凉，亮着不灭才算数
  constructor() { super({ label: '大灯忽闪', stop: 1, steps: [WELD, CHILL] }, L.lampwire.map(p => V(...p, L.lz + .03))); } fx(e) { e.stop = true; } born() { this.split(); G.body.lampcut = 1; } gone() { super.gone(); G.body.lampcut = 0; }
}

// ================= 主离合：松开压环，冻脆旧片，敲碎，夹出卡在里面的铜圈 =================
export class Clutch extends Hot { // 压环一松，三排全停，已经亮着的字母一格一格灭掉
  constructor() { const [x, y] = L.clutch, z = L.shaft.z; super({ label: '主离合烧了', late: '霜化了', boss: 1, w: 4, hs: 1, secs: 6, pos: V(x, y, z), steps: [{ k: IW, m: 'turn', n: 2, dir: -1, h: '逆时针画圈' }, { k: LN, m: 'hold', v: .62, h: '按住，冻脆' }, { k: IW, m: 'tap', n: 3, h: '趁冷敲' }, { k: GR, m: 'pull', d: 96, way: -Math.PI * .22, h: '夹出来' }].map(s => ({ ...s })) }); this.look = V(x, y + .10, z + .1); }
  fx(e) { if (!G.sim.open) e.all *= .4; } hole() { const f = this.pos.clone(); return f.add(V(0, this.st ? .02 : .14, .34 - .06 * (this.st > 2))); }
  born() { this.v = G.body.boss = { open: 0, frost: 0, hit: 0, at: null, hoop: 1, red: 1 }; } on(n) { super.on(n); if (!this.st) this.v.open = this.p; if (this.st === 2) { this.v.hit = this.p; G.body.chip(this.hole(), 5, .06); G.shake = Math.max(G.shake, 5); } }
  left(i) { if (!i) { this.v.open = 1; this.steps[1].v = G.sim.h > .55 ? .31 : .62; this.v.red = clamp(G.sim.h); G.unclutch(); } super.left(i); if (i === 1) A.ice(); if (i === 2) { this.v.hit = 1; this.tw = 0; A.clink(); } }
  tint() { this.v.frost = this.st === 2 ? .4 + .6 * clamp(this.hot / this.secs) : this.st === 1 ? this.heat : 0; } put(p) { this.v.at = p; } gone() { if (G.state !== 'play') return; this.v.hoop = 0; G.reveal(this.v.at || this.hole()); }
}
