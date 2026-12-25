// 故障。每种写清四件事：看见的（label）、病根（cause）、对机器的影响（fx）、怎么修（need/hint/down/move/hold）
// heal(s) 是“假如这处修好了”，看穿拿它比较先救哪个；after() 是看穿时写的“不管它会怎样”
import { THREE, V, TAU, clamp, lerp, rnd, mod } from '../kit.js';
import { WR, PL, WD, HA, GB, HM } from './tools.js';
import { S as A } from './audio.js';
import L from './layout.js';
import { TUNE, CARD, RISK } from './sim.js';
import { skin } from './body.js';
import { G, D2, quick } from './game.js';

const qt = (t, a, b, c) => t < a ? 4 : t < b ? 3 : t < c ? 2 : 1;
export const LINE = .78, BEAT = 1.15; // 气压刻度线；燃烧抖动几秒一拍

class Fault {
  constructor(o) { Object.assign(this, { t: 0, tw: 0, st: 0, p: 0, bad: 0, done: false, dead: false, idle: 0, fix: 3 }, o); }
  upd(dt) { this.t += dt; if (this.touched) this.tw += dt; if (this.done) this.dead = true; }
  finish(q, w = 1) { if (this.done) return; this.done = true; if (G.held === this || G.weld === this) G.drop(); this.heal && this.heal(G.sim); this.gone && this.gone(); G.rate(clamp(Math.round(q - Math.min(2, this.bad)), 1, 4), this.a(), { w }); }
  // 画圈：dir=1 顺时针，-1 逆时针；n 圈到位
  turn0(x, y) { const s = G.scr(this.a()); this.ta = Math.atan2(y - s.y, x - s.x); this.ac = this.wr = 0; A.click(); }
  turn(x, y, dir, n) {
    const s = G.scr(this.a()); if (D2(s, x, y) < 12) return 0; const a = Math.atan2(y - s.y, x - s.x); let d = a - this.ta; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; this.ta = a; d = clamp(d, -1, 1) * dir; this.idle = 0;
    if (d < 0) { this.wr -= d; if (this.wr > 2.2) { this.wr = 0; G.note('反了', this.a(), 1); A.slip(); } } else this.wr = 0;
    const p0 = this.p; this.p = clamp(this.p + d * quick() / TAU / n); this.ac += Math.abs(this.p - p0) * n * 12; if (this.ac > 1) { this.ac = 0; A.click(.6 + this.p * .4); } return (this.p - p0) * n * TAU;
  }
}
const secs = (a, k) => { const b = G.plan && G.plan.base, v = b && b[a][k]; return v == null ? null : Math.max(1, Math.ceil(v)); };

// ---------- 漏燃料 ----------
export class Flange extends Fault { // 接头震松
  constructor(k) { super({ k, leaky: 1, fix: 2.2, label: `${L.fname[k]}漏了`, cause: '接头震松了' }); }
  flow() { return .9 * (1 - this.p * .8); } fx(e) { e.leak += this.flow(); e.near[this.k === 'K' ? 2 : 1] = 1; } after() { return `每秒漏掉 ${this.flow().toFixed(1)} 吨`; }
  a() { return V(...L.flanges[this.k]); } need() { return WR; } hint() { return [WR, '顺时针画圈']; } part() { return G.body.n['flange' + this.k]; }
  down(x, y) { this.turn0(x, y); } move(x, y) { const d = this.turn(x, y, 1, 2), n = this.part(); n.rotation.z -= d; if (this.p >= 1) { A.seat(); this.finish(qt(this.tw, 5, 9, 15), 1.5); } } draw(o) { o.turn(o.at(this), this, 1); }
}

// ---------- 冷的一头 ----------
export class Frost extends Fault { // 阀上结冰，冻死以后化开还要拧一下
  constructor(k, as) { super({ k, as, ice: 1, cause: '冰堵住了阀' }); } get label() { return G.sim.jam[this.k] ? `${L.vname[this.k]}冻死了` : this.as || `${L.vname[this.k]}结冰`; } get fix() { return .5 + G.sim.ice[this.k] / TUNE.melt + (G.sim.jam[this.k] ? 3.2 : 0); } set fix(v) { }
  fx(e) { if (this.on) { e.blow = this.k; e.melt = quick(); } } heal(s) { s.ice[this.k] = 0; s.jam[this.k] = 0; } after() { if (G.sim.jam[this.k]) return this.k < 2 ? '推力少了四成' : '冷却只剩两成'; const n = secs('jam', this.k); return n ? `${n} 秒后冻死` : '阀越开越小'; }
  a() { return V(...L.valves[this.k]); } need() { return this.st ? WR : HA; } hint() { return this.st ? [WR, '逆时针画圈'] : [HA, '按住，吹到化']; } part() { return G.body.n['valve' + this.k]; }
  down(x, y) { if (this.st) this.turn0(x, y); else this.on = true; } up() { this.on = false; }
  hold(gd) { if (this.st) return; this.idle = 0; this.on = true; const v = G.sim.ice[this.k]; if (Math.random() < .5) G.fx.steam(this.a().add(V(rnd(-.2, .2), rnd(-.1, .2), .1)), 1, { s1: .5, a: .16 }); if (Math.random() < gd * 9) A.crackle(); if (v > .02) return; this.on = false; if (G.sim.jam[this.k]) { this.st = 1; this.p = 0; A.shatter(); G.drop(); } else { A.shatter(); this.finish(qt(this.tw, 4, 7, 12)); } }
  move(x, y) { if (!this.st) return; const d = this.turn(x, y, -1, 1.5); this.part().rotation.z += d; if (this.p >= 1) { A.seat(); this.finish(qt(this.tw, 8, 13, 20) - .4, 1.5); } }
  draw(o) { const s = o.at(this); if (this.st) o.turn(s, this, -1); else if (this.touched) o.gauge(s, 1 - G.sim.ice[this.k], this); else o.mark(s, this); }
}
export class Press extends Fault { // 燃料箱压力不够，两台泵都吸不上来
  constructor() { super({ fix: 1.8, label: '两台泵都没劲', cause: '燃料箱压力不够' }); } fx(e) { e.press = TUNE.press; } after() { return '推力只剩六成'; } a() { return V(...L.gas); } need() { return GB; } hint() { return [GB, '按住加压，到线松手']; } part() { return G.body.n.gas; } down() { }
  hold(gd, x, y, rd) { this.idle = 0; this.ok = true; this.p += rd * .62; if (this.p >= 1) { this.ok = false; G.fx.steam(this.a(), 14, { s1: .5 }); A.slip(); this.finish(1 + Math.min(2, this.bad), 1.5); } }
  up() { this.ok = false; if (this.done || this.p < LINE - .17) return; const e = Math.abs(this.p - LINE); A.seat(); this.finish(e < .035 ? 4 : e < .085 ? 3 : 2, 1.5); } draw(o) { const s = o.at(this); if (o.bit(this) || this.p > 0) o.level(s, this.p, LINE); else o.mark(s, this); }
}

// ---------- 热的一头：沿缝走焊，焊点按自己的速度追着焊枪，走太快就断弧 ----------
const line = (P, step) => { const o = []; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], n = Math.max(1, Math.round(a.distanceTo(b) / step)); for (let j = 0; j < n; j++) o.push(a.clone().lerp(b, j / n)); } o.push(P[P.length - 1].clone()); return o; };
const weldy = {
  init(P, step = .0125) { this.L = line(P, step); this.i = 0; this.dev = this.dn = 0; this.cut = 0; }, at(i) { return this.L[Math.max(0, Math.min(this.L.length - 1, Math.floor(i)))].clone(); }, // i 是焊到哪了，可以带小数
  weld(rd, x, y, v) {
    this.idle = 0; const s = G.scr(this.at(this.i)), d = D2(s, x, y); if (d > 88 * G.fz) { this.cut += .7; A.slip(); G.note('太快', this.at(this.i), 1); G.drop(); return; }
    let best = this.i, bd = d; for (let j = Math.floor(this.i); j < Math.min(this.L.length, this.i + 26); j++) { const e = D2(G.scr(this.at(j)), x, y); if (e < bd) { bd = e; best = j; } } this.dev += Math.min(40, bd) * rd; this.dn += rd; const i0 = Math.floor(this.i); this.i = Math.min(this.L.length - 1, this.i + clamp(best - this.i, 0, v * rd * quick())); this.p = this.i / (this.L.length - 1);
    for (let j = i0; j < Math.floor(this.i); j++) if (j % 2 === 0) G.body.bead(this.at(j), G.now); if (Math.random() < rd * 60) G.fx.spark(this.at(this.i), 2, 2.2, [3, 5, 8]);
    if (this.i >= this.L.length - 1.01) { const m = this.dev / (this.dn || 1) / G.fz; A.seat(); this.finish((m < 11 ? 4 : m < 19 ? 3 : 2) - Math.min(2, this.cut), 2); }
  },
};
const ZIG = [[-.29, .045], [-.17, -.035], [-.05, .05], [.08, -.03], [.18, .04], [.29, -.02]];
export class Seam extends Fault { // 壁上裂了一道
  constructor(z, why) { super({ z, why, fix: 3, label: `${L.zname[z]}裂了` }); const [x, y] = L.seams[z]; this.init(ZIG.map(([a, b]) => skin(x + a, y + b, .012))); } get cause() { return G.sim.ice[2] > CARD ? '冷却阀结冰，壁太热' : this.why === 'hot' ? '壁太热，自己裂开' : '震裂了一道'; } set cause(v) { }
  born() { this.mesh = G.body.crack(this.L.filter((_, i) => i % 6 === 0 || i === this.L.length - 1)); A.burst(); G.shake = Math.max(G.shake, 9); } gone() { this.mesh && this.mesh.removeFromParent(); G.sim.red[this.z] = 0; }
  fx(e) { e.seam[this.z] += 1 - this.p * .7; } after() { const n = secs('burn', this.z); return n ? `${n} 秒后烧穿` : '漏一点燃料'; } a() { return G.cur === this ? this.at(this.i) : V().addVectors(this.L[0], this.L[this.L.length - 1]).multiplyScalar(.5); } need() { return WD; } hint() { return [WD, '顺着虚线拖，别快']; } part() { return this.mesh; }
  down() { A.zap(); G.weld = this; } hold(gd, x, y, rd) { this.weld(rd, x, y, 28); } up() { G.weld = null; } draw(o) { o.path(this); }
}
Object.assign(Seam.prototype, weldy);

// ---------- 拔旧换新：旧的拖出来扔掉，新的自己到钳口，再拖回去就装上。s0 是“拔”那一步的编号 ----------
class Swap extends Fault {
  get taking() { return this.st === (this.s0 || 0); } get putting() { return this.st === (this.s0 || 0) + 1; }
  pull(x, y) {
    this.idle = 0; const hole = this.hole(), h = G.scr(hole), D = D2(h, x, y); this.jaw = G.wld(x, y, h.d - .25); this.put();
    if (this.taking) { if (D > 96 * Math.min(1.2, G.fz)) { this.st++; this.sw = .3; this.hd = false; G.drop(); A.pull(); } } else if (D < 34 * G.fz) { const n = this.part(); this.hd = false; this.jaw = null; G.drop(); n.position.copy(n.userData.p0); A.seat(); return true; }
  }
  put() { const n = this.part(), u = this.sw > 0 ? 1 - Math.abs(this.sw / .15 - 1) : 0; if (n && this.jaw) n.position.copy(this.jaw).add(V(u * 1.1, u * .5, u * .3)); }
  upd(dt) { super.upd(dt); if (this.sw > 0) { const a = this.sw; this.sw -= dt; if (a > .15 && this.sw <= .15) this.skin(1); } }
  rest() { this.hd = false; this.jaw = null; const n = this.part(); if (n && !this.done) { if (this.putting) { this.sw = 0; this.skin(1); n.position.copy(this.fresh()); } else n.position.copy(n.userData.p0); } }
  skin(ok) { G.body.burnt(this.part(), !ok); }
  a() { return this.putting && !this.hd && G.cur === this ? this.jaw ? this.jaw.clone() : this.fresh() : this.hole(); }
  drawSwap(o) { const h = G.scr(this.hole()); if (this.taking) { if (this.hd) o.gauge(h, D2(h, G.vp.x, G.vp.y) / (96 * Math.min(1.2, G.fz)), this); else o.mark(h, this); o.arrow(h, this); } else { o.ring(h, 0, 1, this); const s = o.at(this); if (!this.hd || D2(h, s.x, s.y) > 60) o.link(s, h); } }
}
export class Burn extends Swap { // 烧穿了：钢板拖上去，再焊一圈。st 从 1 起，没有“拔”那一步
  constructor(z) { super({ z, st: 1, leaky: 1, fix: 5, label: `${L.zname[z]}烧穿了` }); const [x, y] = L.seams[z]; this.w = [x, y]; this.init([[-.19, -.10], [-.19, .11], [0, .12], [.19, .11], [.19, -.10]].map(([a, b]) => skin(x + a, y + b, .035))); } get cause() { return G.sim.ice[2] > CARD ? '冷却阀结冰，壁太热' : '壁太热，烧穿了'; } set cause(v) { }
  born() { G.sim.hole[this.z] = 1; G.body.hole(this.z, true); this.part().visible = false; A.burst(); G.shake = 14; G.fx.spark(this.hole(), 40, 5); } heal(s) { s.hole[this.z] = 0; s.red[this.z] = 0; s.T[this.z] = Math.min(s.T[this.z], .6); } gone() { G.body.hole(this.z, false, true); }
  flow() { return TUNE.holeLeak; } fx() { } after() { return `每秒漏掉 ${TUNE.holeLeak} 吨`; } hole() { return skin(...this.w, .03); } fresh() { return skin(...this.w, .03).add(V(.62, -.16, .20)); }
  need() { return this.st === 1 ? PL : WD; } hint() { return this.st === 1 ? [PL, '拖过去盖住'] : [WD, '顺着虚线拖，别快']; } part() { return G.body.n['patch' + this.z]; }
  upd(dt) { super.upd(dt); if (this.done || this.st > 1) return; const n = this.part(), on = G.cur === this; if (on && !n.visible) { n.position.copy(this.fresh()); } n.visible = on; }
  down() { if (this.st === 1) { this.hd = true; A.grab(); } else { A.zap(); G.weld = this; } } move(x, y) { if (this.st === 1 && this.pull(x, y)) { this.st = 2; this.p = 0; G.body.hole(this.z, true, true); } } hold(gd, x, y, rd) { if (this.st === 2) this.weld(rd, x, y, 30); } up() { G.weld = null; if (this.st === 1) this.rest(); } skin() { }
  a() { return this.st === 2 && G.cur === this ? this.at(this.i) : super.a(); } draw(o) { if (this.st === 2) o.path(this); else this.drawSwap(o); }
}
Object.assign(Burn.prototype, weldy);
export class Tube extends Swap { // 冷却管断了，那一段壁几秒就红
  constructor(k) { const t = L.tubes[k]; super({ k, z: t.z, fix: 1.8, label: `${L.zname[t.z]}的管断了`, cause: '冷却管断了' }); } born() { this.skin(0); A.burst(); G.shake = Math.max(G.shake, 8); G.fx.spark(this.hole(), 16, 3); } gone() { this.skin(1); const n = this.part(); n.position.copy(n.userData.p0); }
  fx(e) { e.tube[this.z] = Math.min(e.tube[this.z], TUNE.tube); } after() { const n = secs('burn', this.z); return n ? `${n} 秒后烧穿` : '这一段壁没有冷却'; } hole() { return V(...L.tubes[this.k].p); } fresh() { return this.hole().add(V(.66, .16, .20)); }
  need() { return PL; } hint() { return [PL, this.st ? '往回拖' : '往外拖']; } part() { return G.body.n['tube' + this.k]; } down() { this.hd = true; A.grab(); } move(x, y) { if (this.pull(x, y)) this.finish(qt(this.tw, 5, 9, 15), 2); } up() { this.rest(); } draw(o) { this.drawSwap(o); }
}
export class Rotor extends Swap { // 泵的叶片断了：关阀停泵、拔旧、装新、吹转。停着的时候推力和冷却都少一半
  constructor(k) { super({ k, s0: 1, fix: 9, label: `${L.pname[k]}在抖`, cause: '叶片断了' }); } born() { this.skin(0); A.burst(); G.jolt(1); } gone() { this.skin(1); const n = this.part(); n.position.copy(n.userData.p0); G.m.shut[this.k] = 0; }
  fx(e) { if (this.st) e.off[this.k] = 1; else e.wear[this.k] = TUNE.wear; } risk() { return this.st ? 0 : -RISK.stop * (1 + 3 * clamp(G.sim.hot - .5)); } after() { return this.st ? '推力和冷却少一半' : '停泵修，冷却会减半'; } hole() { return V(...L.pumps[this.k]); } fresh() { return this.hole().add(V(.80, .06, .45)); }
  need() { return [WR, PL, PL, GB][this.st]; } hint() { return [[WR, '顺时针画圈'], [PL, '往外拖'], [PL, '往回拖'], [GB, '按住吹转，到线松手']][this.st]; } part() { return G.body.n['rotor' + this.k]; }
  down(x, y) { if (this.st === 0) this.turn0(x, y); else if (this.st < 3) { this.hd = true; A.grab(); } }
  move(x, y) { if (this.st === 0) { this.turn(x, y, 1, 1.5); G.m.shut[this.k] = this.p; if (this.p >= 1) { this.st = 1; this.p = 0; A.clang(.7); A.down(); G.drop(); } } else if (this.st < 3 && this.pull(x, y)) { this.st = 3; this.p = 0; } }
  hold(gd, x, y, rd) { if (this.st !== 3) return; this.idle = 0; this.ok = true; this.p += rd * .55; G.sim.spd[this.k] = Math.max(G.sim.spd[this.k], this.p * .75); if (this.p >= 1) { this.ok = false; A.slip(); this.finish(1, 3); } }
  up() { if (this.st < 3) { if (this.st) this.rest(); return; } this.ok = false; if (this.done || this.p < LINE - .17) return; const e = Math.abs(this.p - LINE); A.seat(); this.finish((e < .05 ? 4 : e < .10 ? 3 : 2) - (this.tw > 26 ? 1 : 0), 3); }
  draw(o) { if (this.st === 0) o.turn(o.at(this), this, 1); else if (this.st < 3) this.drawSwap(o); else { const s = o.at(this); if (o.bit(this) || this.p > 0) o.level(s, this.p, LINE); else o.mark(s, this); } }
}

// ---------- 喷注盘：踩着点敲 ----------
class Beat extends Fault {
  constructor(o) { super({ beat: 1, n: 0, er: 0, ...o }); } a() { return V(...L.jet); } need() { return HM; } hint() { return [HM, '红圈缩到底时点']; } part() { return G.body.n.jet; } phase() { return mod(G.m.pulse, 1); }
  down() { const f = this.phase(), e = Math.min(f, 1 - f) * BEAT, p = this.a(); G.swing = 1; if (e < .20 * (quick() > 1 ? 1.4 : 1)) { this.n++; this.er += e; A.clang(e < .1 ? 1 : .7); G.fx.spark(p, 16, 3); G.shake = 6; if (this.n >= this.m) { const m = this.er / this.m; this.finish(m < .075 ? 4 : m < .125 ? 3 : 2, this.m * .5); } } else { this.bad += .34; A.slip(); G.combo = 0; G.note(f < .5 ? '晚了' : '早了', p, 1); G.waste(1); } return false; }
  draw(o) { const f = this.phase(); o.beat(o.at(this), 1 - f, this.n, this.m, Math.min(f, 1 - f) * BEAT < .13, this); }
}
export class Shake extends Beat { // 燃烧抖起来：不管它，十二秒震松一个接头
  constructor() { super({ m: 3, fix: 3.2, label: '燃烧在抖', cause: '火焰自己抖起来了' }); this.bl = G.hard ? 9 : 12; } fx(e) { e.shake = 1; } risk() { return RISK.shake * (1 - clamp(this.bl / 16)); } after() { return `${Math.max(1, Math.ceil(this.bl))} 秒后震松接头`; }
  upd(dt) { super.upd(dt); if (!this.done && (this.bl -= dt) <= 0) { this.bl = 12; G.loosen(); } }
}
export class Clog extends Beat { constructor() { super({ m: 2, fix: 2.2, label: '火焰偏了', cause: '喷嘴堵了' }); } fx(e) { e.lean = 1; } after() { return '燃烧室越来越烫'; } }
