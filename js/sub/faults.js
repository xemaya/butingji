// 故障。每种故障写清四件事：看见的（label）、病根（cause）、对全船的影响（fx）、怎么修（need/hint/down/move/hold）
import { THREE, V, TAU, clamp, lerp, rnd, mod } from '../kit.js';
import { WR, PL, WD, CO, OI, HM } from '../tools.js';
import { S as A } from './audio.js';
import L from './layout.js';
import { SILL, LINE, ELEC, GAS, MOTOR, PUMP, CREW } from './sim.js';
import { G, P, D2, NAME, COMPS, CORE, wall, quick } from './game.js';

const qt = (t, a, b, c) => t < a ? 4 : t < b ? 3 : t < c ? 2 : 1, hyp = Math.hypot;
const LK = { flange: .034, rift: .052, pane: .034 };

class Fault {
  constructor(o) { Object.assign(this, { t: 0, tw: 0, st: 0, p: 0, bad: 0, done: false, dead: false, rad: 54, idle: 0, fix: 3 }, o); }
  hit(x, y) { const s = G.scr(this.a()), d = D2(s, x, y); return d < Math.max(this.rad * G.fz, s.k * .15) ? d : 1e9; }
  upd(dt) { this.t += dt; if (this.touched) this.tw += dt; if (this.done) this.dead = true; }
  finish(q, w = 1) { if (this.done) return; this.done = true; if (G.held === this || G.weld === this) G.drop(); this.gone && this.gone(); G.rate(clamp(Math.round(q - Math.min(2, this.bad)), 1, 4), this.a(), { w }); }
  // 画圈：dir=1 顺时针，-1 逆时针；n 圈到位
  turn0(x, y) { const s = G.scr(this.a()); this.ta = Math.atan2(y - s.y, x - s.x); this.ac = this.wr = 0; G.grip = { turn: this }; A.click(); }
  turn(x, y, dir, n) {
    const s = G.scr(this.a()); if (D2(s, x, y) < 12) return 0; const a = Math.atan2(y - s.y, x - s.x); let d = a - this.ta; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; this.ta = a; d = clamp(d, -1, 1) * dir; this.idle = 0;
    if (d < 0) { this.wr -= d; if (this.wr > 2.2) { this.wr = 0; G.note(dir > 0 ? '反了，要顺时针' : '反了，要逆时针', this.a(), 1); A.slip(); } } else this.wr = 0;
    const p0 = this.p; this.p = clamp(this.p + d * quick() / TAU / n); this.ac += Math.abs(this.p - p0) * n * 12; if (this.ac > 1) { this.ac = 0; A.click(.6 + this.p * .4); } return (this.p - p0) * n * TAU;
  }
}

// ---------- 漏水 ----------
class Leak extends Fault { // 冷却瓶能把水柱冻住九秒，漏量剩一成多
  constructor(k, o) { super(Object.assign({ k, view: k, ice: 0, ft: 0, label: `${NAME[k]}进水` }, o)); }
  flow() { return this.q0 * (1 - this.p * .75) * (this.ft > 0 ? .12 : 1); } fx(e) { e.leak[this.k] += this.flow(); }
  wet(dt) { this.idle = 0; if (this.ft > 0) { this.ft = Math.min(this.hold_ice(), this.ft + dt * 6); return; } const uw = this.a().y < G.surf(this.k); this.ice = Math.min(1, this.ice + dt * 1.15 * quick() * (uw ? .6 : 1)); if (Math.random() < dt * 14) A.crackle(); if (this.ice >= 1) { this.ft = this.hold_ice(); A.ice(); G.note('冻住了', this.a(), 3); G.fx.shards(this.a(), 10); } }
  hold_ice() { return G.hard ? 7.5 : 9; }
  upd(dt) { super.upd(dt); if (this.ft > 0) { this.ft -= dt; this.ice = clamp(this.ft / 2.5); if (this.ft <= 0) { this.ice = 0; if (!this.done) { A.crackle(); G.fx.shards(this.a(), 14); G.note('冰化开了', this.a(), 1); if (G.weld === this) { this.cut = (this.cut || 0) + .5; A.slip(); G.drop(); } } } } else if (!G.spray) this.ice = Math.max(0, this.ice - dt * .5); }
  after() { const b = G.plan.base, s = G.sim, k = this.k, a = b.sill[k], c = b.line[k]; return s.lv[k] >= LINE ? '设备已经淹了' : s.lv[k] >= SILL ? c ? `${Math.ceil(c)} 秒后淹到设备` : '正往隔壁漫' : a ? `${Math.ceil(a)} 秒后漫过门槛` : '泵还压得住'; }
}
export class Flange extends Leak {
  constructor(k, alt) { super(k, { fix: 3, q0: LK.flange, cause: '法兰松了', alt }); this.xy = (alt ? L.flange2 : L.flange)[k]; this.key = (alt ? 'flangeB' : 'flangeA') + k; }
  a() { const [x, y] = this.xy; return P(this.k, x, y, wall(this.k, x, y) + .20); } jet() { const [x, y] = this.xy, n = V(-x, -y, 0).normalize().multiplyScalar(.75).add(V(0, .12, .75)).normalize(); return { p: this.a(), n, q: this.flow() / .03 }; }
  need() { return WR; } hint() { return [WR, '顺时针画圈，拧紧']; } tip() { return ['fl', '法兰松了，水从缝里喷出来。拧紧就停。']; } part() { return G.boat.n[this.key]; }
  down(x, y) { this.turn0(x, y); } move(x, y) { const d = this.turn(x, y, 1, 2), n = this.part(); if (n) n.rotation.z -= d; if (this.p >= 1) { A.seat(); this.finish(qt(this.tw, 5, 9, 15), 1.5); } } draw(o) { o.turn(o.at(this), this, 1); if (this.ice > 0) o.ice(o.at(this), this); }
}
// 沿缝走焊：焊点按自己的速度追着焊枪，走太快就断弧
const seam = (L, step) => { const o = []; for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], n = Math.max(1, Math.round(a.distanceTo(b) / step)); for (let j = 0; j < n; j++) o.push(a.clone().lerp(b, j / n)); } o.push(L[L.length - 1].clone()); return o; };
const weldy = {
  a() { return this.at(Math.min(this.L.length - 1, Math.floor(this.i))); }, at(i) { return this.L[Math.max(0, Math.min(this.L.length - 1, i))].clone(); },
  init(pts, step = .0125) { this.L = seam(pts, step); this.i = 0; this.dev = this.dn = 0; this.cut = 0; },
  weld(rd, x, y, v) {
    this.idle = 0; const s = G.scr(this.a()), d = D2(s, x, y); if (d > 88 * G.fz) { this.cut += .7; A.slip(); G.note('断弧', this.a(), 1); G.drop(); return; }
    let best = this.i, bd = d; for (let j = Math.floor(this.i); j < Math.min(this.L.length, this.i + 26); j++) { const e = D2(G.scr(this.at(j)), x, y); if (e < bd) { bd = e; best = j; } } this.dev += Math.min(40, bd) * rd; this.dn += rd; const i0 = Math.floor(this.i); this.i = Math.min(this.L.length - 1, this.i + clamp(best - this.i, 0, v * rd * quick())); this.p = this.i / (this.L.length - 1);
    for (let j = i0; j < Math.floor(this.i); j++) G.bead(this, j); G.fx.arc(this.a(), rd, this.uw && this.uw());
    if (this.i >= this.L.length - 1.01) { const m = this.dev / (this.dn || 1) / G.fz; A.seat(); this.finish((m < 11 ? 4 : m < 19 ? 3 : 2) - Math.min(2, this.cut), 2); }
  },
};
export class Rift extends Leak { // 耐压壳裂缝：先冻住水柱，再补焊。水里焊得慢
  constructor(k, alt) { super(k, { fix: 6.5, q0: LK.rift, cause: '耐压壳裂了', alt, st: 0 }); const [a, r] = (alt ? L.rift2 : L.rift)[k]; this.init(a.map((q, i) => { const x = Math.cos(q * Math.PI / 180) * r[i], y = Math.sin(q * Math.PI / 180) * r[i], z = wall(k, x, y), n = V(x, y, z).normalize(); return P(k, x, y, z).addScaledVector(n, -.03); })); }
  born() { this.mesh = G.boat.crack(this.L); A.burst(); G.shake = Math.max(G.shake, 9); } gone() { if (this.mesh && this.mesh.parent) this.mesh.parent.remove(this.mesh); }
  mid() { return this.at(Math.floor(lerp(this.i, this.L.length - 1, .4))); } uw() { return this.a().y < G.surf(this.k); }
  jet() { const c = COMPS[this.k].c, p = this.mid(), n = V(c[0] - p.x, c[1] - p.y, 0).normalize().multiplyScalar(.8).add(V(0, .05, .8)).normalize(); return { p, n, q: this.flow() / .03, len: this.L.length * .0125 * (1 - this.p) }; }
  need() { return this.ft > 0 ? WD : CO; } hint() { return this.ft > 0 ? [WD, '沿虚线慢慢走，别断'] : [CO, '按住喷，冻住水柱']; } tip() { return this.ft > 0 ? ['r1', `冰只能撑${G.hard ? '七八' : '九'}秒，趁现在焊。`] : ['r0', '水柱太猛，焊料挂不住。先用冷却瓶冻住，再焊。']; } part() { return this.mesh; }
  down() { if (this.ft <= 0) return false; A.zap(); G.weld = this; } hold(gd, x, y, rd) { this.weld(rd, x, y, this.uw() ? 17 : 28); } up() { G.weld = null; }
  draw(o) { const s = o.at(this); if (this.ft > 0) { o.path(this); if (!G.weld) o.ring(s, 26, 1); o.ice(s, this); } else if (this.ice > 0) { o.ice(s, this); } else o.ring(s, 40, 1); }
}
Object.assign(Rift.prototype, weldy);
export class Pane extends Leak { // 观察窗压圈的三个压块
  constructor(i) { super(CREW, { i, fix: 2.5, q0: LK.pane, cause: '观察窗压圈松了' }); } a() { return P(CREW, ...L.pane[this.i]); } jet() { return { p: this.a(), n: V(-.95, .16 - this.i * .06, -.02 - .05 * this.i).normalize(), q: this.flow() / .026, len: .05 }; }
  need() { return WR; } hint() { return [WR, '顺时针画圈，压紧']; } tip() { return ['pa', '观察窗的压圈松了，三个压块都要压紧。']; } part() { return G.boat.n['pane' + this.i]; }
  down(x, y) { this.turn0(x, y); } move(x, y) { const d = this.turn(x, y, 1, 1.5), n = this.part(); if (n) n.rotation.z -= d; if (this.p >= 1) { A.seat(); this.finish(qt(this.tw, 4, 7, 12)); } } draw(o) { o.turn(o.at(this), this, 1, 28); if (this.ice > 0) o.ice(o.at(this), this); }
}

// ---------- 泵舱 ----------
export class Valve extends Fault { // 泵阀卡死：踩着柱塞到顶的那一下敲
  constructor() { super({ view: PUMP, beat: 1, fix: 4, label: '主泵不出水', cause: '泵阀卡死' }); this.n = this.er = 0; } fx(e) { e.pump = 0; } after() { return '全船排不了水'; } a() { return P(PUMP, ...L.valve); }
  need() { return HM; } hint() { return [HM, `红圈缩到底时敲，还差${['三', '两', '一'][this.n] || '一'}下`]; } tip() { return ['v', '泵还在转，阀没开。柱塞到顶的那一下敲，才敲得动。']; } part() { return G.boat.n.valve; } phase() { return mod(G.m.pump - 1 / 3, 1); }
  down() { const f = this.phase(), e = Math.min(f, 1 - f) / Math.max(.2, G.pr * G.slow), p = this.a(); G.swing = 1; if (e < .20 * (quick() > 1 ? 1.4 : 1)) { this.n++; this.er += e; A.clang(e < .1 ? 1 : .7); G.fx.spark(p, 16, 3); G.shake = 6; if (this.n >= 3) { const m = this.er / 3; this.finish(m < .075 ? 4 : m < .125 ? 3 : 2, 1.5); } else G.note(e < .1 ? '准' : '偏一点', p, e < .1 ? 4 : 2); } else { this.bad += .34; A.slip(); G.combo = 0; G.note(f < .5 ? '晚了' : '早了', p, 1); G.sink(6); } return false; }
  draw(o) { const f = this.phase(); o.beat(o.at(this), 1 - f, this.n, 3, Math.min(f, 1 - f) / Math.max(.2, G.pr) < .13); }
}
export class Chip extends Fault { // 滤筒里卡了碎片，跟着转
  constructor(i = 0) { super({ i, view: PUMP, fix: 2.2, label: '主泵没劲', cause: '滤网卡了碎片', rad: 56 }); this.f = i * 2.4; } fx(e) { e.pump *= .5; } after() { return '排量减半'; }
  born() { this.mesh = G.boat.chip(this); } gone() { this.mesh && this.mesh.parent && this.mesh.parent.remove(this.mesh); } c() { return P(PUMP, ...L.drum); } a() { const f = this.f + G.m.pump * TAU * .42, c = this.c(); return V(c.x + Math.cos(f) * L.drumR, c.y + Math.sin(f) * L.drumR, c.z + .16); }
  need() { return PL; } hint() { return [PL, '跟上去夹住，往外拽']; } tip() { return ['g', '滤网里卡着碎片，跟着滤筒转。跟上去夹出来。']; } part() { return this.mesh; }
  down() { this.hd = true; this.ht = this.q = 0; A.grab(); G.grip = { pull: 1 }; } hold(dt, x, y) { this.idle = 0; this.ht += dt; this.q = D2(G.scr(this.a()), x, y) / (92 * Math.min(1.2, G.fz)); if (this.q >= 1) { A.pull(); A.clink(); G.fx.spark(this.a(), 16, 3); this.finish(qt(this.t, 14, 24, 40), 1.5); } else if (this.ht > 2.4) { G.drop(); this.hd = false; this.bad += .5; A.slip(); G.note('滑脱', this.a(), 1); } } move(x, y) { if (this.hd && !this.done) this.hold(0, x, y); } up() { this.hd = false; }
  upd(dt) { super.upd(dt); if (this.done) return; if (this.mesh) this.mesh.position.copy(this.a()); if ((this.ck = (this.ck || 0) + dt) > .5) { this.ck = 0; A.nz(.03, 1700, 4, .16); } } draw(o) { const s = o.at(this); if (this.hd) o.gauge(s, this.q); else { o.ring(s, 30, 1); o.out(s, G.scr(this.c())); } }
}

// ---------- 配电舱 ----------
class Swap extends Fault { // 拔旧换新：钳子夹出来，再把新的塞回去
  pull(x, y, hole, fresh, need = 96) {
    this.idle = 0; const h = G.scr(hole), D = D2(h, x, y), n = this.part(), w = G.wld(x, y, h.d - .25); if (n) n.position.copy(n.parent.worldToLocal(w));
    if (this.st === 0) { if (D > need * Math.min(1.2, G.fz)) { this.st = 1; this.hd = false; G.drop(); A.pull(); this.took && this.took(w); if (n) { n.position.copy(n.parent.worldToLocal(fresh.clone())); this.skin && this.skin(n, 1); } } } else if (D < 34 * G.fz) { this.hd = false; G.drop(); if (n) n.position.copy(n.userData.p0); A.seat(); return true; }
  }
  rest(fresh) { this.hd = false; const n = this.part(); if (n && !this.done) n.position.copy(this.st === 1 ? n.parent.worldToLocal(fresh.clone()) : n.userData.p0); }
  drawSwap(o, hole, name) { const s = o.at(this); if (this.st === 0) { o.ring(s, 30, !this.hd); if (this.hd) o.gauge(s, D2(s, G.ptr.x, G.ptr.y) / 96); else o.arrow(s, -Math.PI / 5, 60); } else { const h = G.scr(hole); o.ring(h, 26, this.hd); if (!this.hd) { o.ring(s, 34, 1); o.link(s, h); o.text(s, name, 50); } } }
}
export class Fuse extends Swap {
  constructor(why) { super({ view: ELEC, fix: 5, label: '灯灭了', cause: why === 'wet' ? '保险泡过水' : why === 'trip' ? '保险烧断，被轴承拖垮' : '保险烧断', why }); } fx(e) { e.fuse = true; } after() { return '推进停，主泵剩四成'; }
  born() { this.skin(this.part(), 0); G.fx.spark(this.hole(), 22, 4); G.fx.smoke(this.hole(), 5); A.zap(); } gone() { this.skin(this.part(), 1); const n = this.part(); if (n) n.position.copy(n.userData.p0); } skin(n, ok) { G.boat.burnt && G.boat.burnt(n, !ok); } hole() { return P(ELEC, ...L.fuse); } fresh() { return P(ELEC, ...L.fuseNew); }
  a() { return this.st === 1 && !this.hd ? this.fresh() : this.hole(); } need() { return PL; } hint() { return [PL, this.st ? '夹新的，塞进座里' : '夹住烧断的，往外拔']; } tip() { return this.st ? null : ['fu', '保险烧断了。换上新的，全船就有电。']; } part() { return G.boat.n.fuse; } down() { this.hd = true; A.grab(); G.grip = { pull: 1 }; }
  move(x, y) { if (this.pull(x, y, this.hole(), this.fresh())) { A.zap(); G.fx.spark(this.hole(), 18, 3, [2, 4, 7]); this.finish(qt(this.tw, 5, 9, 15), 2); } } up() { this.rest(this.fresh()); } draw(o) { this.drawSwap(o, this.hole(), '新的'); }
}
export class Cell extends Fault { // 电池起火：冷却瓶按住喷
  constructor() { super({ view: ELEC, fix: 2.5, label: '配电舱冒烟', cause: '电池短路起火' }); this.hp = 1; this.bl = G.hard ? 13 : 18; } fx(e) { e.fire += 1; e.trip = Math.min(e.trip, Math.max(.1, this.bl)); } after() { return `吃氧气，${Math.max(1, Math.ceil(this.bl))} 秒后烧断保险`; } a() { return P(ELEC, ...L.cell); }
  need() { return CO; } hit(x, y) { return super.hit(x, y) + 20; } down() { return false; } hint() { return [CO, '按住喷，喷到灭']; } tip() { return ['ce', '电池短路起火，先灭火。它在吃氧气。']; } part() { return G.boat.n.cell; }
  wet(dt) { this.idle = 0; this.touched = 1; this.hp -= dt * .62 * quick(); if (Math.random() < .4) G.fx.steam(this.a(), 1, { s1: .5, a: .4 }); if (this.hp <= 0) { this.finish(qt(this.t, 8, 14, 24)); A.nz(.5, 3000, .6, .5, 700, 'highpass'); } }
  upd(dt) { super.upd(dt); if (this.done) return; this.hp = Math.min(1, this.hp + dt * .06); if (G.sim.lv[ELEC] > .45) { this.hp -= dt * .5; if (this.hp <= 0) { this.finish(2); return; } } if ((this.bl -= dt) <= 0) { this.bl = 12; G.spawn('Fuse', 'trip'); } if (Math.random() < dt * 34 * (.4 + this.hp)) G.fx.flame(this.a().add(V(rnd(-.32, .32), rnd(.06, .16), rnd(-.05, .14))), .5 + this.hp * .7); if (Math.random() < dt * 16) G.fx.smoke(this.a().add(V(rnd(-.3, .3), .45, 0)), 1, .03, { s0: .10, s1: .55, vy: rnd(.5, 1), a: .6 }); }
  draw(o) { if (this.touched) o.gauge(o.at(this), 1 - this.hp, 44); else o.ring(o.at(this), 40, 1); }
}

// ---------- 气舱、推进舱 ----------
export class Can extends Swap { // 二氧化碳吸收罐：拔旧、装新、拧紧
  constructor() { super({ view: GAS, fix: 7, label: '氧气掉得快', cause: '吸收罐饱和' }); } fx(e) { e.scrub = false; } after() { return `氧气还剩 ${Math.round(G.sim.o2 * 100)}%`; } born() { G.boat.burnt && G.boat.burnt(this.part(), true); } gone() { const n = this.part(); if (n) { n.position.copy(n.userData.p0); G.boat.burnt && G.boat.burnt(n, false); } }
  hole() { return P(GAS, ...L.can); } fresh() { return P(GAS, ...L.canNew); } skin(n) { G.boat.burnt && G.boat.burnt(n, false); } a() { return this.st === 1 && !this.hd ? this.fresh() : this.hole(); } need() { return this.st === 2 ? WR : PL; } hint() { return [[PL, '夹住旧罐，往外拔'], [PL, '夹新罐，装回座里'], [WR, '顺时针画圈，锁紧']][this.st]; } tip() { return this.st ? null : ['cn', '吸收罐饱和，二氧化碳排不掉。换一罐新的。']; } part() { return G.boat.n.can; }
  down(x, y) { if (this.st === 2) { this.turn0(x, y); return; } this.hd = true; A.grab(); G.grip = { pull: 1 }; } move(x, y) { if (this.st === 2) { const d = this.turn(x, y, 1, 1.5), n = this.part(); if (n) n.rotation.z -= d; if (this.p >= 1) { A.seat(); this.finish(qt(this.tw, 9, 14, 22), 2); } } else if (this.pull(x, y, this.hole(), this.fresh())) { this.st = 2; this.p = 0; } } up() { if (this.st < 2) this.rest(this.fresh()); } draw(o) { if (this.st === 2) o.turn(o.at(this), this, 1); else this.drawSwap(o, this.hole(), '新罐'); }
}
export class Bearing extends Fault { // 电机轴承干磨：油杯跟着轴转。不管它，过一会儿就把保险拖断
  constructor() { super({ view: MOTOR, dry: 1, fix: 2.8, label: '推力在掉，灯发抖', cause: '电机轴承干磨', rad: 50 }); this.bl = G.hard ? 11 : 15; this.on = this.al = 0; } fx(e) { e.motor *= .45; e.trip = Math.min(e.trip, Math.max(.1, this.bl)); } after() { return `${Math.max(1, Math.ceil(this.bl))} 秒后拖断保险`; }
  a() { const f = G.m.motor * TAU, [x, y, z] = L.bear; return P(MOTOR, x + Math.cos(f) * L.bearR, y + Math.sin(f) * L.bearR, z); } need() { return OI; } hint() { return [OI, '按住，跟着油杯走']; } tip() { return ['be', '电机轴承干了，电流一直在涨。跟着油杯把油滴进去。']; } part() { return G.boat.n.crank; } down() { }
  hold(gd, x, y, rd) { this.idle = 0; this.ok = D2(G.scr(this.a()), x, y) < 46 * G.fz; this.al += rd; if (this.ok) { this.on += rd; this.p = Math.min(1, this.p + rd * quick() / 1.4); if (Math.random() < rd * 26) G.fx.oil(this.a(), 1); } else this.p = Math.max(0, this.p - rd * .15); if (this.p >= 1) { A.seat(); const k = this.on / this.al; this.finish(k > .86 ? 4 : k > .62 ? 3 : 2, 1.5); } } up() { this.ok = false; }
  upd(dt) { super.upd(dt); if (this.done) return; if ((this.bl -= dt) <= 0) { this.bl = 13; G.spawn('Fuse', 'trip'); } if (Math.random() < dt * 8 * (1 - this.p)) G.fx.smoke(this.a(), 1, .05, { s0: .05, s1: .3, a: .35 }); if (Math.random() < dt * 9) G.fx.spark(this.a(), 2, 1.6); } draw(o) { const s = o.at(this); if (G.held === this) o.gauge(s, this.p); else o.ring(s, 26, 1); }
}

// ---------- 中间的主阀 ----------
export class Bolt extends Fault { // 护板螺栓：对角着来
  constructor(i, out) { super({ i, out, bolt: 1, view: 'core', label: out ? '拆开护板' : '装回护板', cause: out ? '毛病在护板后面' : '护板没装好' }); this.n = G.boat.n['bolt' + i]; if (this.n && !out) { this.n.visible = true; this.n.position.z = this.n.userData.p0.z + .22; } } a() { const q = L.bolts[this.i] * Math.PI / 180; return V(CORE.x + Math.cos(q) * L.boltR, CORE.y + Math.sin(q) * L.boltR, CORE.z + .08); }
  need() { return WR; } hint() { return [WR, this.out ? '逆时针画圈，拧下来' : '顺时针画圈，拧紧']; } tip() { return this.out ? ['b0', '四颗螺栓，拆完一颗去拆对角那颗，受力才匀。'] : ['b1', '还是对角着来，护板才压得平。']; } part() { return this.n; }
  down(x, y) { this.turn0(x, y); } move(x, y) { const d = this.turn(x, y, this.out ? -1 : 1, 1.15), n = this.n; if (n) { n.rotation.z += this.out ? d : -d; n.position.z = n.userData.p0.z + (this.out ? this.p : 1 - this.p) * .22; } if (this.p < 1) return; const ok = G.boltN % 2 === 0 || mod(this.i - G.lastBolt, 4) === 2; G.boltN++; G.lastBolt = this.i; if (this.out) { if (n) n.visible = false; A.clink(); } else { A.seat(); if (n) n.position.z = n.userData.p0.z; } this.finish(ok ? 4 : 3, .5); } draw(o) { o.turn(o.at(this), this, this.out ? -1 : 1, 24); }
}
export class Cover extends Fault { // 护板像舱门一样开合
  constructor(out) { super({ out, view: 'core', label: out ? '拆开护板' : '装回护板', cause: '护板', rad: 60 }); } a() { return this.out ? V(CORE.x + .30, 0, CORE.z + .14) : V(CORE.x - .86, 0, CORE.z + .72); } need() { return PL; } hint() { return [PL, this.out ? '夹住把手，往左拉开' : '夹住边，往右合上']; } part() { return G.boat.n.cover; }
  down(x) { this.x0 = x; this.o0 = G.m.open; A.creak(); G.grip = { pull: 1 }; } move(x) { this.idle = 0; const k = G.scr(CORE).k * .85, v = clamp(this.o0 + (this.x0 - x) / k); G.m.open = v; if (this.out ? v > .82 : v < .1) { G.tween(G.m, 'open', this.out ? 1 : 0, .25); A.clang(.6); G.shake = 5; this.finish(qt(this.tw, 2.5, 5, 9)); } } up() { if (!this.done) G.tween(G.m, 'open', this.out ? 0 : 1, .4); } draw(o) { const s = o.at(this); o.ring(s, 34, 1); if (G.held !== this) o.arrow(s, this.out ? Math.PI : 0, 90); }
}
export class Main extends Fault { // 总闸：往下拉断电，往上推合闸
  constructor(off) { super({ off, view: ELEC, fix: 2, label: off ? '要先断电' : '等着合闸', cause: off ? '总闸还合着' : '总闸拉着', rad: 60 }); } a() { const [x, y, z] = L.main, v = G.m.lever; return P(ELEC, x, y + lerp(.22, -.22, v), z + .14 + .16 * Math.sin(v * Math.PI)); } need() { return PL; } hint() { return [PL, this.off ? '夹住闸刀，往下拉' : '夹住闸刀，往上推']; } part() { return G.boat.n.lever; }
  down(x, y) { this.y0 = y; this.l0 = G.m.lever; A.grab(); G.grip = { pull: 1 }; } move(x, y) { this.idle = 0; const k = G.scr(this.a()).k * .46, v = clamp(this.l0 + (y - this.y0) / k); G.m.lever = v; if (this.off ? v > .9 : v < .1) { G.tween(G.m, 'lever', this.off ? 1 : 0, .1); A.clang(1); this.finish(qt(this.tw, 2.5, 5, 9)); } } up() { if (!this.done) G.tween(G.m, 'lever', this.off ? 0 : 1, .3); } draw(o) { const s = o.at(this); o.ring(s, 32, 1); if (G.held !== this) o.arrow(s, this.off ? Math.PI / 2 : -Math.PI / 2, 70); }
}
export class Flood extends Fault { // 阀腔放水：里外压平，盖子才拔得开
  constructor() { super({ view: 'core', fix: 3, label: '阀腔没有放水', cause: '里外压差顶着盖子' }); } a() { return V(CORE.x + L.flood[0], CORE.y + L.flood[1], L.flood[2]); } need() { return WR; } hint() { return [WR, '逆时针画圈，放水']; } tip() { return ['fw', '把水放进来，里外压平，盖子才拔得动。']; } part() { return G.boat.n.floodw; }
  down(x, y) { this.turn0(x, y); A.flood(); } move(x, y) { const d = this.turn(x, y, -1, 2), n = this.part(); if (n) n.rotation.z += d; G.m.cw = Math.max(G.m.cw, this.p); if (this.p >= 1) { G.m.cw = 1; A.seat(); this.finish(qt(this.tw, 4, 7, 12), 1.5); } } draw(o) { o.turn(o.at(this), this, -1); }
}
export class Cap extends Fault { // 把分配盘整个抽出来
  constructor() { super({ view: 'core', fix: 2, label: '拔出阀盖', cause: '阀芯在盖子后面', rad: 62 }); this.q = 0; } a() { return V(CORE.x, CORE.y, CORE.z + .02); } need() { return PL; } hint() { return [PL, '夹住中间的把手，往外拽']; } part() { return G.boat.n.disc; } down() { A.grab(); G.grip = { pull: 1 }; } move(x, y) { this.idle = 0; this.q = D2(G.scr(this.a()), x, y) / (130 * Math.min(1.2, G.fz)); if (this.q >= 1) { G.tween(G.m, 'out', 1, 1); A.pull(); A.creak(); this.finish(4); } } draw(o) { const s = o.at(this); if (G.held === this) o.gauge(s, this.q, 44); else o.ring(s, 40, 1); }
}
export class Crack extends Fault { // 阀芯裂纹：水下补焊，弧光是唯一的亮
  constructor(pts) { super({ view: 'spool', fix: 5, label: '阀芯开裂', cause: '阀芯裂了' }); this.init(pts.map(([x, y]) => V(CORE.x + x, CORE.y + y, G.boat.spoolZ(x, y) + .008)), .0065); } born() { this.mesh = G.boat.crack(this.L, .006, 1); } gone() { this.mesh && this.mesh.parent && this.mesh.parent.remove(this.mesh); } uw() { return true; }
  need() { return WD; } hint() { return [WD, '沿虚线慢慢走，别断']; } tip() { return ['c', '水下焊，别急，断了弧要重新起。']; } down() { A.zap(); G.weld = this; } hold(gd, x, y, rd) { this.weld(rd, x, y, 28); } up() { G.weld = null; } draw(o) { o.path(this); if (!G.weld) o.ring(o.at(this), 26, 1); }
}
Object.assign(Crack.prototype, weldy);
export class Seat extends Fault { // 把阀芯敲回阀座：水锤每来一下，压力松一瞬
  constructor() { super({ view: 'spool', beat: 1, fix: 3, label: '阀芯没到位', cause: '阀芯没到位', rad: 80 }); this.n = this.er = 0; } a() { return V(CORE.x, CORE.y + .43 - G.m.spool * .1, .22); } need() { return HM; } phase() { return mod(G.m.pulse, 1); } hint() { return [HM, `红圈缩到底时敲，还差${this.n ? '一' : '两'}下`]; } tip() { return ['se', '水锤到的那一下压力会松，那时候敲。']; }
  down() { const f = this.phase(), e = Math.min(f, 1 - f) * 1.35; G.swing = 1; if (e < .22 * (quick() > 1 ? 1.4 : 1)) { this.n++; this.er += e; A.clang(1); G.shake = 12; G.fx.bubbles(this.a(), 26); G.tween(G.m, 'spool', this.n > 1 ? 0 : .5, .16); if (this.n > 1) this.finish(this.er / 2 < .09 ? 4 : this.er / 2 < .15 ? 3 : 2, 2); else G.note('进去一半，再来', this.a(), 3); } else { this.bad += .34; A.slip(); G.note(f < .5 ? '晚了' : '早了', this.a(), 1); G.sink(8); } return false; }
  draw(o) { const f = this.phase(); o.beat(o.at(this), 1 - f, this.n, 2, Math.min(f, 1 - f) * 1.35 < .13); }
}

// ---------- 水密门手轮：不是故障，随时能动 ----------
export class Wheel extends Fault {
  constructor(k) { super({ k, view: k, wheel: 1 }); const c = COMPS[k], q = c.wheel * Math.PI / 180; this.pos = V(c.c[0] + Math.cos(q) * (c.r + .02), c.c[1] + Math.sin(q) * (c.r + .02), L.cut + .16); }
  a() { return this.pos.clone(); } get shut() { return G.sim.sealed[this.k]; } part() { return G.boat.n['wheel' + this.k]; } need() { return WR; } hit(x, y) { const s = G.scr(this.a()), d = D2(s, x, y); return d < Math.max((G.view === 'all' ? 30 : 46) * G.fz, s.k * .2) ? d : 1e9; }
  down(x, y) { this.p = 0; this.turn0(x, y); } move(x, y) { const dir = this.shut ? -1 : 1, d = this.turn(x, y, dir, 1.7), n = this.part(); if (n) n.rotation.z -= d * dir; if (this.p >= 1) { G.drop(); this.set(!this.shut); this.p = 0; } } up() { this.p = 0; }
  set(on) {
    const s = G.sim, k = this.k; s.sealed[k] = on; G.sealN += on; A.door(on); G.shake = Math.max(G.shake, 7); G.plan = null; if (G.held && G.held.k === k && G.held !== this) G.cancel(); G.ui.toast(on ? `${NAME[k]}已封` : `${NAME[k]}已开`); G.ui.tickets(G.faults);
    if (on) G.say(['配电舱封了。没有主电，灯灭了，泵只剩四成。', '气舱封了。吸收罐停了，氧气掉得更快。', '推进舱封了。没有推力，下沉加快。', '泵舱封了。主泵停转，哪个舱都排不了水。'][k], 'alert'); else if (s.lv[k] > .3) G.say(`${NAME[k]}打开了，里面的水会往隔壁漫。`, 'alert');
  }
}
