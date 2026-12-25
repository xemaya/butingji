// 故障。每种写清四件事：看见的（label）、病根（cause）、对整台车的影响（fx）、怎么修（need/hint/down/move/hold）
// 有几种外面看不出来（hid 为真）：故障牌只写后果，不画圈，点了看穿自己找到以后才修得了
import { THREE, V, TAU, clamp, lerp, rnd, mod } from '../kit.js';
import { SK, PL, GL, WA, OI, TL } from './tools.js';
import { S as A } from './audio.js';
import L from './layout.js';
import { G, D2, quick } from './game.js';
import { BK } from './space.js';

const qt = (t, a, b, c) => t < a ? 4 : t < b ? 3 : t < c ? 2 : 1, xy = p => V(...p);
const no = (b, i) => b ? i * 2 + 2 : i * 2 + 1; // 第几排第几个 → 几缸

class Fault {
  constructor(o) { Object.assign(this, { t: 0, tw: 0, st: 0, p: 0, bad: 0, done: false, dead: false, idle: 0, fix: 3, view: 'all' }, o); }
  upd(dt) { this.t += dt; if (this.touched) this.tw += dt; if (this.done) this.dead = true; }
  finish(q, w = 1) { if (this.done) return; this.done = true; if (G.held === this || G.weld === this) G.drop(); this.gone && this.gone(); G.rate(clamp(Math.round(q - Math.min(2, this.bad)), 1, 4), this.a(), { w }); }
  // 画圈：dir 1 顺时针，-1 逆时针；n 圈到位
  turn0(x, y) { const s = G.scr(this.a()); this.ta = Math.atan2(y - s.y, x - s.x); this.ac = this.wr = 0; A.click(); }
  turn(x, y, dir, n) {
    const s = G.scr(this.a()); if (D2(s, x, y) < 12) return 0; const a = Math.atan2(y - s.y, x - s.x); let d = a - this.ta; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; this.ta = a; d = clamp(d, -1, 1) * dir; this.idle = 0;
    if (d < 0) { this.wr -= d; if (this.wr > 2.2) { this.wr = 0; G.note('反了', this.a(), 1); A.slip(); } } else this.wr = 0;
    const p0 = this.p; this.p = clamp(this.p + d * quick() / TAU / n); this.ac += Math.abs(this.p - p0) * n * 12; if (this.ac > 1) { this.ac = 0; A.click(.6 + this.p * .4); } return (this.p - p0) * n * TAU;
  }
}
const spin = (f, d) => { const n = f.part(); if (n) n.rotation[f.ax || 'z'] -= d; };

// ---------- 散热 ----------
export class Clamp extends Fault { // 水管卡箍松了
  constructor(i = 0) { super({ i, fix: 3, label: '水管喷水', cause: '卡箍松了' }); } fx(e) { e.cool *= .80; } a() { return xy(L.clamp[this.i]); } jet() { return { p: this.a(), n: V(-.3, .5, .8).normalize(), q: 1 - this.p * .8 }; }
  need() { return SK; } hint() { return [SK, '顺时针画圈']; } part() { return G.body.n['clamp' + this.i]; }
  down(x, y) { this.turn0(x, y); } move(x, y) { spin(this, this.turn(x, y, 1, 2)); if (this.p >= 1) { A.seat(); this.finish(qt(this.tw, 4, 7, 13)); } } draw(o) { o.turn(o.at(this), this, 1); }
}
// 沿缝走胶：胶头按自己的速度追着手，走太快就断
const seam = (P, step) => { const o = []; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], n = Math.max(1, Math.round(a.distanceTo(b) / step)); for (let j = 0; j < n; j++) o.push(a.clone().lerp(b, j / n)); } o.push(P[P.length - 1].clone()); return o; };
class Seam extends Fault {
  init(P, step) { this.L = seam(P, step); this.i = this.dev = this.dn = this.cut = 0; }
  at(i) { return this.L[Math.max(0, Math.min(this.L.length - 1, Math.floor(i)))].clone(); } a() { return this.at(this.i); } mid() { return this.at(lerp(this.i, this.L.length - 1, .4)); }
  born() { this.mesh = G.body.crack(this.L); } gone() { this.mesh.removeFromParent(); } part() { return this.mesh; }
  need() { return GL; } hint() { return [GL, '顺着虚线拖，别快']; } down() { G.weld = this; A.grab(); } up() { G.weld = null; } draw(o) { o.path(this); }
  hold(gd, x, y, rd) {
    this.idle = 0; const s = G.scr(this.a()), d = D2(s, x, y); if (d > 88 * G.fz) { this.cut += .7; A.slip(); G.note('太快', this.a(), 1); G.drop(); return; }
    let best = this.i, bd = d; for (let j = Math.floor(this.i); j < Math.min(this.L.length, this.i + 26); j++) { const e = D2(G.scr(this.at(j)), x, y); if (e < bd) { bd = e; best = j; } } this.dev += Math.min(40, bd) * rd; this.dn += rd; const i0 = Math.floor(this.i); this.i = Math.min(this.L.length - 1, this.i + clamp(best - this.i, 0, 30 * rd * quick())); this.p = this.i / (this.L.length - 1);
    for (let j = i0; j < Math.floor(this.i); j++) G.body.bead(this.at(j)); if (this.i >= this.L.length - 1.01) { const m = this.dev / (this.dn || 1) / G.fz; A.seat(); this.finish((m < 11 ? 4 : m < 19 ? 3 : 2) - Math.min(2, this.cut), 1.5); }
  }
}
export class Core extends Seam { // 水箱接缝裂了
  constructor() { super({ fix: 5, label: '水箱漏水', cause: '接缝裂了' }); this.init(L.core.map(xy), .021); } fx(e) { e.cool *= .74; } jet() { return { p: this.mid(), n: V(-.75, .15, .55).normalize(), q: 1 - this.p * .8, wide: 1.6 * (1 - this.p) }; }
}
export class Gasket extends Seam { // 缸垫冲开了，缸压往外漏
  constructor(j = 0) { super({ j, fix: 5, label: '缸垫漏气', cause: '缸垫冲开了' }); const [a, b] = L.gasket[j]; this.init([0, .2, .42, .62, .82, 1].map((k, i) => BK(0, lerp(a, b, k), L.deck + (i % 2 ? .045 : -.035), L.half + .05)), .0095); }
  fx(e) { e.dead += 1; e.hot *= 1.10; } cyl() { return this.j ? 2 : 1; } jet() { return { p: this.mid(), n: V(0, -.35, .94), q: (1 - this.p * .8) * .7, hot: 1 }; }
}
export class Mud extends Fault { // 泥沙糊住进风口：按住冲
  constructor() { super({ fix: 3, label: '水箱糊住', cause: '泥沙糊住进风口' }); this.hp = 1; } fx(e) { e.cool *= lerp(1, .68, this.hp); } born() { G.body.mud(1); } gone() { G.body.mud(0); } a() { return xy(L.mud); } need() { return WA; } hint() { return [WA, '按住，冲干净']; } part() { return G.body.n.mud; } down() { }
  hold(gd, x, y, rd) { this.idle = 0; this.hp -= rd * .50 * quick(); this.p = 1 - this.hp; G.spray = 1; G.body.mud(Math.max(0, this.hp)); if (this.hp <= 0) this.finish(qt(this.tw, 3.2, 5.5, 10)); } draw(o) { if (this.touched) o.gauge(o.at(this), 1 - this.hp, this); else o.mark(o.at(this), this); }
}
export class Cap extends Fault { // 开锅以后水箱盖一直喷汽：浇凉
  constructor() { super({ fix: 3, label: '水箱开锅', cause: '水温到顶了' }); this.hp = 1; } fx(e) { e.cool *= .78; } a() { return xy(L.cap); } jet() { return { p: this.a(), n: V(0, 1, .1), q: .6 + this.hp * .7, steam: 1 }; } need() { return WA; } hint() { return [WA, '按住，浇凉']; } part() { return G.body.n.cap; } down() { }
  hold(gd, x, y, rd) { this.idle = 0; this.hp -= rd * .48 * quick(); this.p = 1 - this.hp; G.spray = 1; G.sim.T = Math.max(.5, G.sim.T - rd * .035); if (this.hp <= 0) this.finish(qt(this.tw, 3.4, 6, 10)); } draw(o) { if (this.touched) o.gauge(o.at(this), 1 - this.hp, this); else o.mark(o.at(this), this); }
}
class Out extends Fault { // 夹住往外拖，拖够了就下来
  down() { this.hd = true; A.grab(); } move(x, y) { this.idle = 0; const h = G.scr(this.hole()), q = D2(h, x, y) / (100 * Math.min(1.2, G.fz)); this.q = q; this.jaw = G.wld(x, y, h.d - .2); const n = this.part(); if (n) n.position.copy(this.jaw); if (q >= 1) { A.pull(); this.hd = false; this.finish(qt(this.t, 9, 15, 26)); } } up() { this.hd = false; this.jaw = null; const n = this.part(); if (n && !this.done) n.position.copy(this.hole()); } a() { return this.hole(); }
  draw(o) { const s = o.at(this); if (this.hd) o.gauge(s, this.q || 0, this); else o.mark(s, this); o.arrow(s, this); }
}
export class Rag extends Out { // 水箱上贴了块轮胎皮
  constructor() { super({ fix: 2.4, label: '水箱堵住', cause: '贴了块轮胎皮' }); } fx(e) { e.cool *= .64; } hole() { return xy(L.rag); } need() { return PL; } hint() { return [PL, '往外拖']; } part() { return G.body.n.rag; } born() { const n = this.part(); n.visible = true; n.position.copy(this.hole()); } gone() { this.part().visible = false; }
}
// ---------- 点火、排气 ----------
class In extends Fault { // 掉出来的东西夹住，拖回原位就装上
  hole() { return this.home; } fresh() { return this.home.clone().add(this.off); } a() { return this.jaw ? this.jaw.clone() : this.fresh(); } need() { return PL; } hint() { return [PL, '往回拖']; } part() { return G.body.n[this.key]; } born() { this.st = 1; this.put(); } gone() { const n = this.part(); n.position.copy(n.userData.p0); this.jaw = null; }
  put() { const n = this.part(); if (n) n.position.copy(this.a()); } down() { this.hd = true; A.grab(); } move(x, y) { this.idle = 0; const h = G.scr(this.home); this.jaw = G.wld(x, y, h.d - .2); this.put(); if (D2(h, x, y) < 24 * G.fz) { this.hd = false; A.seat(); G.fx.spark(this.home, 16, 3, [2, 4, 7]); this.finish(qt(this.tw, 3, 6, 11)); } } up() { this.hd = false; }
  upd(dt) { super.upd(dt); if (!this.done && !this.jaw) { const n = this.part(); n.position.copy(this.fresh()).add(V(Math.sin(this.t * 23) * .03, Math.sin(this.t * 31) * .03, 0).multiplyScalar(G.sim.rpm)); } }
  draw(o) { const h = G.scr(this.home), s = o.at(this); o.ring(h, this); if (!this.hd || D2(h, s.x, s.y) > 60) o.link(s, h); }
}
export class Lead extends In { // 点火线甩掉了
  constructor(b, i) { super({ b, i, fix: 2.4, label: `${no(b, i)}缸断火`, cause: '点火线甩掉了', key: 'lead' + (b * 4 + i) }); this.home = b ? BK(1, L.far[i], ...L.lead) : BK(0, L.near[i], ...L.coil); this.off = V(...L.loose); } fx(e) { if (!(e.cut && !this.b)) e.dead += 1; } cyl() { return this.b * 4 + this.i; }
  upd(dt) { super.upd(dt); if (!this.done && Math.random() < dt * 5) { G.fx.spark(this.a(), 5, 2, [2, 4, 7]); A.nz(.02, 5200, 3, .12); } }
}
export class Spring extends In { // 油门弹簧脱了，油门卡在全开
  constructor() { super({ fix: 2.4, label: '油门卡死', cause: '油门弹簧脱了', key: 'spring' }); this.home = xy(L.spring); this.off = V(-.339, .327, -.259); } fx(e) { e.stuck = true; }
}
export class Header extends Fault { // 排气管松了：红热的，先浇凉，再拧
  constructor(j = 0) { super({ j, fix: 6, label: '排气漏火', cause: '排气管松了' }); this.hp = 1; this.pos = BK(0, L.header[j], 2.02, L.pipe[1]); } fx(e) { if (!e.cut) e.dead += .6; } a() { return this.pos.clone(); } need() { return this.st ? SK : WA; } hint() { return this.st ? [SK, '顺时针画圈'] : [WA, '按住，浇凉']; } part() { return G.body.n['flange' + this.j]; } jet() { return { p: this.a(), n: V(0, -.1, 1), q: this.st ? .4 * (1 - this.p) : 1, fire: 1 }; }
  down(x, y) { if (this.st) this.turn0(x, y); } hold(gd, x, y, rd) { if (this.st) return; this.idle = 0; this.hp -= rd * .72 * quick(); G.spray = 1; if (this.hp <= 0) { this.st = 1; A.ice(); G.fx.steam(this.a(), 12); G.drop(); } } move(x, y) { if (!this.st) return; spin(this, this.turn(x, y, 1, 1.6)); if (this.p >= 1) { A.seat(); this.finish(qt(this.tw, 7, 11, 18), 1.5); } }
  draw(o) { if (this.st) o.turn(o.at(this), this, 1); else if (this.touched) o.gauge(o.at(this), 1 - this.hp, this); else o.mark(o.at(this), this); }
}
// ---------- 油 ----------
export const LINE = .78; // 刻度线
class Fill extends Fault { // 按住加，到线松手；一直不松就溢出来
  down() { } need() { return OI; } hint() { return [OI, '按住加油，到线松手']; }
  hold(gd, x, y, rd) { this.idle = 0; this.ok = true; this.p += rd * .60; if (Math.random() < rd * 26) G.fx.oil(this.a(), 1, V(0, -1, 0), .4); if (this.p >= 1) { this.ok = false; G.fx.oil(this.a(), 14); A.slip(); this.finish(1 + Math.min(2, this.bad), 1.2); } }
  up() { this.ok = false; if (this.done || this.p < LINE - .17) return; const e = Math.abs(this.p - LINE); A.seat(); this.finish(e < .035 ? 4 : e < .085 ? 3 : 2, 1.2); } draw(o) { const s = o.at(this); if (o.bit(this) || this.p > 0) o.level(s, this.p, LINE); else o.mark(s, this); }
}
export class Oil extends Fill { constructor() { super({ fix: 3, label: '机油见底', cause: '机油烧掉了' }); } fx(e) { e.cool *= .88; e.wear *= 2; } a() { return xy(L.oil); } part() { return G.body.n.filler; } }
export class Timing extends Fault { // 正时跑了：标记转到缺口那一下点
  constructor() { super({ beat: 1, fix: 4, label: '敲缸', cause: '正时跑了' }); this.n = this.er = 0; } fx(e) { e.pow *= .86; e.hot *= 1.15; } a() { return V(L.damper[0] - .06, L.damper[1] + L.damperR + .05, 0); } need() { return TL; } hint() { return [TL, '红圈缩到底时点']; } part() { return G.body.n.damper; } phase() { return mod(G.m.mark, 1); }
  down() { const f = this.phase(), e = Math.min(f, 1 - f) / Math.max(.2, G.mr * G.slow); G.flashT = 1; if (e < .19 * (quick() > 1.2 ? 1.25 : 1)) { this.n++; this.er += e; A.strobe(this.n); if (this.n >= 3) { const m = this.er / 3; this.finish(m < .075 ? 4 : m < .125 ? 3 : 2, 1.5); } } else { this.bad += .34; A.slip(); G.combo = 0; G.note(f < .5 ? '晚了' : '早了', this.a(), 1); G.fall(1.2); } return false; }
  draw(o) { const f = this.phase(); o.beat(o.at(this), 1 - f, this.n, 3, Math.min(f, 1 - f) / Math.max(.2, G.mr) < .13, this); }
}
// ---------- 断气门：停一排，拆开，夹出来 ----------
export class Cut extends Fault { // 断油把手：往下扳停掉近的一排，往上扳点着
  constructor(off) { super({ off, boss: 1, fix: 20, label: off ? '缸里打铁' : '等着点火', cause: off ? '气门断在缸里' : '近的一排停着' }); } fx(e) { if (this.off) { e.pow *= .90; e.wear *= 1.5; } } a() { const v = G.m.lever, [x, y, z] = L.lever; return V(x, y + lerp(.24, -.24, v), z + .16 * Math.sin(v * Math.PI)); } need() { return PL; } hint() { return [PL, this.off ? '往下拖' : '往上拖']; } part() { return G.body.n.lever; }
  down(x, y) { this.y0 = y; this.l0 = G.m.lever; A.grab(); } move(x, y) { this.idle = 0; const k = G.scr(this.a()).k * .50, v = clamp(this.l0 + (y - this.y0) / k); G.m.lever = v; if (this.off ? v > .9 : v < .1) { G.tween(G.m, 'lever', this.off ? 1 : 0, .1); A.clang(1); this.finish(qt(this.tw, 2.5, 5, 9), this.off ? 1 : 2.5); } } up() { if (!this.done) G.tween(G.m, 'lever', this.off ? 0 : 1, .3); }
  draw(o) { const s = o.at(this); if (G.held === this) o.gauge(s, this.off ? G.m.lever : 1 - G.m.lever, this); else o.mark(s, this); o.arrow(s, this); }
}
export class Nut extends Fault { // 缸盖两头的快拆
  constructor(i, out) { super({ i, out, row: 1, boss: 1, fix: 2, label: out ? '拆开缸盖' : '装回缸盖', cause: out ? '断气门在里面' : '缸盖没装好' }); this.pos = BK(0, L.nut[i], L.cover + .10, 0); } a() { return this.pos.clone(); } need() { return SK; } hint() { return [SK, this.out ? '逆时针画圈' : '顺时针画圈']; } part() { return G.body.n['nut' + this.i]; }
  down(x, y) { this.turn0(x, y); } move(x, y) { const d = this.turn(x, y, this.out ? -1 : 1, 1.2); G.m['nut' + this.i] = this.out ? this.p : 1 - this.p; spin(this, this.out ? -d : d); if (this.p >= 1) { this.out ? A.clink() : A.seat(); this.finish(qt(this.tw, 3, 5, 9), .5); } } draw(o) { o.turn(o.at(this), this, this.out ? -1 : 1); }
}
export class Shard extends Fault { // 断气门卡在缸口：活塞顶上来就把它压死，下去的空当才拖得动
  constructor(i) { super({ i, view: 'head', boss: 1, fix: 4, label: '夹出断气门', cause: '活塞下去才拔得动' }); this.k = L.shard[i]; this.home = BK(0, L.near[this.k] + (i ? .16 : -.16), L.deck + .10, i ? -.06 : .08); this.q = 0; } a() { return this.home.clone(); } hole() { return this.home.clone(); } need() { return PL; } hint() { return [PL, '活塞下去时往外拖']; } part() { return G.body.n['shard' + this.i]; }
  born() { this.part().visible = true; this.sit(); } gone() { this.part().visible = false; } sit() { G.body.shard(this.i, this.k); } get free() { return G.body.rise(this.k) < .60; } // 活塞在下半截，手里才松
  down() { this.hd = true; this.q = 0; A.grab(); } up() { this.hd = false; this.back(); } back() { this.q = 0; if (this.part() && !this.done) this.sit(); }
  move(x, y) { this.idle = 0; const h = G.scr(this.home), d = D2(h, x, y) / (88 * Math.min(1.2, G.fz)); if (!this.free) { if (d > .5 && !(this.pin > 0)) { this.pin = .5; this.bad += .2; A.slip(); G.note('顶住了', this.a(), 1); G.drop(); this.hd = false; this.back(); } return; } this.q = d; this.part().position.copy(G.wld(lerp(h.x, x, .6), lerp(h.y, y, .6), h.d - .15)); if (d >= 1) { A.pull(); A.clink(); G.fx.spark(this.home, 14, 3); this.finish(qt(this.tw, 4, 7, 13), 2); } }
  upd(dt) { super.upd(dt); if (this.pin > 0) this.pin -= dt; if (!this.hd && !this.done) this.sit(); } draw(o) { const s = o.at(this); if (this.hd) o.gauge(s, this.q, this); else o.mark(s, this); if (this.free) o.arrow(s, this); else o.shut(s, this); }
}
// ---------- 外面看不出来的：点看穿，找出不对劲的那个 ----------
// inner 是哪一个，cands 是摆出来给人挑的几个，found 是找到以后故障牌改成什么
const Inside = B => class extends B {
  hide(inner, found) { Object.assign(this, { hid: true, inner, found, see: 'front', label: '水温猛涨' }); } fx(e) { e.cool *= lerp(.50, .85, this.p); } a() { return xy(L.inner[this.inner]); } part() { return G.body.in.I[this.inner]; }
  cands() { return Object.entries(L.inner).map(([k, q]) => ({ k, p: xy(q), r: q[3] })); } open() { this.hid = false; this.label = this.found; this.t = 0; }
};
export class Belt extends Inside(Fault) { // 皮带打滑，水泵没转够
  constructor() { super({ fix: 3, cause: '皮带打滑，水泵没转够' }); this.hide('belt', '皮带打滑'); } need() { return SK; } hint() { return [SK, '顺时针画圈']; } born() { G.m.slack = 1; } gone() { G.m.slack = 0; } draw(o) { o.turn(o.at(this), this, 1); }
  down(x, y) { this.turn0(x, y); } move(x, y) { this.turn(x, y, 1, 2.2); G.m.slack = 1 - this.p; if (this.p >= 1) { A.seat(); this.finish(qt(this.tw, 4, 7.5, 13), 1.5); } }
}
export class Vane extends Inside(Fault) { // 水泵叶轮松了，轴在转，它不转
  constructor() { super({ fix: 3, cause: '叶轮松了，水不走' }); this.hide('vane', '叶轮松了'); } need() { return SK; } hint() { return [SK, '顺时针画圈']; } draw(o) { o.turn(o.at(this), this, 1); }
  down(x, y) { this.turn0(x, y); } move(x, y) { this.turn(x, y, 1, 2.2); if (this.p >= 1) { A.seat(); this.finish(qt(this.tw, 4, 7.5, 13), 1.5); } }
}
export class Therm extends Inside(Fault) { // 节温器被水垢糊死，不开了：按住冲开
  constructor() { super({ fix: 3, cause: '水垢糊死了，水过不去' }); this.hide('therm', '节温器卡死'); } need() { return WA; } hint() { return [WA, '按住，冲开']; } down() { } draw(o) { if (this.touched) o.gauge(o.at(this), this.p, this); else o.mark(o.at(this), this); }
  hold(gd, x, y, rd) { this.idle = 0; this.p = Math.min(1, this.p + rd * .48 * quick()); G.spray = 1; if (this.p >= 1) this.finish(qt(this.tw, 3.4, 6, 10), 1.5); }
}
export class Fan extends Inside(Out) { // 风扇里卡了块轮胎皮
  constructor() { super({ fix: 2.4, cause: '叶片里卡了块轮胎皮' }); this.hide('fan', '风扇卡住'); } hole() { return xy(L.inner.fan).add(V(-.10, .27, .20)); } need() { return PL; } hint() { return [PL, '往外拖']; } part() { return G.body.in.chunk; } a() { return this.hole(); }
}
export class Pump extends Inside(Fill) { // 机油泵吸空了，两只齿轮不转
  constructor() { super({ fix: 3, cause: '机油泵吸空了' }); this.hide('pump', '机油泵空转'); }
}
export class Copper extends Out { // 水道里卡着一只不该在那里的铜圈
  constructor() { super({ boss: 1, view: 'head', fix: 3, cause: '有人塞进来的' }); this.k = Math.floor(rnd(1, L.port.length - 1.001)); Object.assign(this, { hid: true, inner: this.k, found: '夹出铜圈', see: 'bank', label: '水道不通' }); } fx(e) { e.cool *= .7; } hole() { return BK(0, L.port[this.k], L.deck + .06, L.portO); } need() { return PL; } hint() { return [PL, '往外拖']; } part() { return G.body.in.ring; }
  cands() { return L.port.map((x, k) => ({ k, p: BK(0, x, 1.42, L.portO), r: .30 })); } open() { this.hid = false; this.label = this.found; this.t = 0; const n = this.part(); n.visible = true; n.scale.setScalar(1); n.quaternion.copy(G.body.in.lie); n.rotateX(.35); n.position.copy(this.hole()); } gone() { if (G.state !== 'play') { this.part().visible = false; return; } G.sim.clog = 1; G.reveal(); }
}
