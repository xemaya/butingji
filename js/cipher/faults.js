// 故障。每种写清四件事：看见的（label）、病根（cause）、拖慢谁（fx）、怎么修
// x、y 是换算以后的虚拟指针（见 ../grip.js），一直在零件旁边，手指其实在屏幕别处
// 让林姐按住一排，松开它就接着走。若转着修，避开红弧，接着白凸块的尾巴就有追拍加速。
import { V, TAU, clamp, lerp, mod } from '../kit.js';
import { S as A } from './audio.js';
import { L, drumAt } from './layout.js';
import { toolFor } from './tools.js';
import { TUNE } from './sim.js';
import { G } from './game.js';

export const KICK = [1.7, 2.1, 2.6]; // 凸块几秒转过来一回：红排最勤，绿排最少
export const DANGER = .34;           // 凸块过来那一下有多长，秒
const NAME = ['红排', '黄排', '绿排'], byTime = (t, a, b, c) => t < a ? 4 : t < b ? 3 : t < c ? 2 : 1;

export class Fault {
  // by 哪种手势；label 故障牌：在哪、怎么了；cause 看穿时写的病根；secs 大约几秒修好；r 哪一排，-1 不属于哪排
  constructor(o) { Object.assign(this, { p: 0, st: 0, t: 0, used: 0, bad: 0, sl: 0, numb: 0, r: -1, c: -1, done: false, way: 0, secs: 3, note: 0 }, o); }
  get kind() { return this.constructor.name; } need() { return toolFor(this.by); } fx() { } sub() { return ''; } born() { } gone() { }
  // ---- 停和不停 ----
  get run() { return this.r >= 0 && !G.sim.off[this.r] && !G.sim.hold && !G.sim.loose[this.r]; } // 这排还在转
  get clearBeat() { const d = this.late(); return this.run && d > DANGER / 2 && d < DANGER / 2 + .40; }
  get rate() { return this.run ? (this.clearBeat ? 1.36 : TUNE.moving) : TUNE.still; }
  hub() { return this.a(); } // 凸块绕着谁转
  phase() { return mod(G.lug[this.r] + (this.c >= 0 ? G.body.off[this.r * L.col.n + this.c] / TAU : 0) - (this.notch || 0), 1); } // 0 就是凸块正好过来
  late() { const f = this.phase(); return (f > .5 ? f - 1 : f) / Math.max(.05, G.lugv[this.r]); } // 离凸块过来差几秒，负数是还没到
  get kick() { return this.run && Math.abs(this.late()) < DANGER / 2; }
  jolt(cut = TUNE.cut) {
    if (!this.kick || this.numb > 0) return false;
    this.numb = .43; this.sl++; this.p = Math.max(0, this.p - cut);
    this.slid('避开红弧'); return true;
  }
  get lag() { return (this.by === 'drag' ? .65 : this.by === 'tap' ? KICK[this.r] * 1.9 : 2.15) * (1 - this.p); }
  slid(text) { G.jam(this.r); this.slip(text); G.slips++; G.shake = 6; }
  // ---- 通用 ----
  upd(dt) {
    this.t += dt;
    if (G.held === this) this.used += dt;
    if (G.cur === this) {
      this.near = (this.near || 0) + dt;
      const lead = this.run && this.late() < -.18 && this.late() > -.35;
      if (lead && !this.lead) A.cue(this.r);
      this.lead = lead;
    }
    this.numb = Math.max(0, this.numb - dt);
  }
  finish(q) { if (this.done) return; this.done = true; this.gone(); A.seat(); G.rate(clamp(Math.round(q - Math.min(2, this.bad)), 1, 4), this.a()); G.fixed(this); }
  kill() { this.done = true; this.gone(); } // 收场时一起收走
  slip(text) { this.bad = Math.min(2, this.bad + .4); A.slip(); G.note(text, this.a()); }
  draw(pen, s, r) { pen.mark(s.x, s.y, r, true); if (this.p > 0) pen.gauge(s.x, s.y, r, this.p); }
}
// 画圈：顺时针 n 圈拧紧，way 是 -1 就逆时针
class Turn extends Fault {
  constructor(o) { super({ by: 'turn', way: 1, n: 2.2, secs: 3, ...o }); }
  get text() { return this.way > 0 ? '顺时针画圈' : '逆时针画圈'; }
  look(x, y) { const s = G.scr(this.a()); return Math.atan2(y - s.y, x - s.x); } down(x, y) { this.ang = this.look(x, y); this.ac = 0; A.click(); }
  move(x, y) {
    const b = this.look(x, y), d = mod(b - this.ang + Math.PI, TAU) - Math.PI; this.ang = b; if (Math.abs(d) > .02 && this.jolt()) { G.drop(.21); return; } if (this.numb > .20) return;
    const was = this.p; this.p = clamp(this.p + d * this.way * this.rate / TAU / this.n); const g = this.p - was; if (g > 0) { this.spin(g * this.n * TAU * this.way); if ((this.ac += g * this.n * 12) > 1) { this.ac = 0; A.click(.6 + this.p * .4); } } if (this.p >= 1) this.finish(byTime(this.near, 6, 11, 18));
  }
  spin() { } draw(pen, s, r) { super.draw(pen, s, r); if (!G.hud.grip.touch) pen.turn(s.x, s.y, r, this.way); }
}
// 不论转不转，抓准时机一次就能夹出来。
class Pull extends Fault {
  constructor(o) { super({ by: 'drag', secs: 3, q: 0, ...o }); } get text() { return '顺着箭头拖'; } down() { A.grab(); this.q = 0; }
  move() {
    const g = G.hud.grip, far = Math.max(0, g.dx * Math.cos(this.way) + g.dy * Math.sin(this.way));
    if (this.jolt(0)) { this.q = 0; G.drop(.21); return; }
    this.q = clamp(far / 92);
    if (this.q >= 1) { this.p = 1; A.pull(); this.end(); }
  }
  up() { this.q = 0; } get out() { return clamp(this.p + this.q * (1 - this.p)); } end() { this.finish(byTime(this.near, 5, 10, 17)); }
  draw(pen, s, r) { super.draw(pen, s, r); if (!G.hud.grip.touch) pen.arrow(s.x, s.y, r, this.way); }
}
// 描线：顺着线走，走太快就断
class Trace extends Fault {
  constructor(o) { super({ by: 'trace', secs: 5, i: 0, dn: 0, dev: 0, ...o }); this.P = this.path.flatMap((q, j, S) => j ? Array.from({ length: 14 }, (_, n) => V(...S[j - 1]).lerp(V(...q), (n + 1) / 14)) : [V(...q)]); }
  get text() { return '顺着虚线拖，别快'; } at(i) { return this.P[clamp(Math.floor(i), 0, this.P.length - 1)].clone(); } a() { return this.at(this.by === 'trace' ? this.i : this.P.length / 2); } mid() { return this.at(this.P.length / 2); }
  down() { if (this.by === 'trace') { G.weld = this; A.zap(); } } up() { G.weld = null; }
  hold(dt, x, y) {
    if (this.by !== 'trace') return; const far = i => { const s = G.scr(this.at(i)); return Math.hypot(s.x - x, s.y - y); }, off = far(this.i); if (off > 110) { G.drop(.4); this.slip('太快'); return; }
    let to = this.i; for (let j = this.i; j < Math.min(this.P.length, this.i + 12); j++) if (far(j) < far(to)) to = j; this.dn += dt; this.dev += off * dt; this.i = Math.min(this.P.length - 1, this.i + clamp(to - this.i, 0, 19 * dt)); this.p = this.i / (this.P.length - 1); this.line && G.body.trail(this.line, this.p); if (this.p > .99) { const m = this.dev / this.dn; this.finish(m < 24 ? 4 : m < 38 ? 3 : 2); }
  }
  draw(pen, s, r) { if (this.by !== 'trace') { super.draw(pen, s, r); return; } const P = [G.scr(this.a())]; for (let j = Math.ceil(this.i) + 2; j < this.P.length; j += 3) P.push(G.scr(this.P[j])); P.push(G.scr(this.P[this.P.length - 1])); pen.path(P, true, G.weld === this); }
}
// 按到刻度线：到线松手，过头就溢出来
class Fill extends Fault {
  constructor(o) { super({ by: 'fill', secs: 3, line: .78, ...o }); } get text() { return '按住，到线松手'; } down() { } get ok() { return this.numb <= 0; }
  hold(dt) { this.jolt(); if (this.numb > .17) return; this.p += dt * .56 * this.rate; if (this.p > 1) { this.slip('溢出'); this.finish(2); } }
  up() { const e = Math.abs(this.p - this.line); if (!this.done && this.p > this.line - .15) this.finish(e < .045 ? 4 : e < .10 ? 3 : 2); } // 不够就留着，再按接着加
  draw(pen, s, r) { pen.mark(s.x, s.y, r, true); pen.level(s.x - Math.max(r, this.R0 || 0) - 74, s.y, this.p, this.line); }
}
const drum = K => class extends K { a() { const [x, y, z] = drumAt(this.r, this.c), o = this.o || [0, 0, 0]; return V(x + o[0], y + o[1], z + o[2]); } hub() { const [x, y, z] = drumAt(this.r, this.c); return V(x, y, z); } get i0() { return this.r * L.col.n + this.c; } };

// ---------- 鼓上的四种 ----------
export class Screw extends drum(Turn) { // 轴帽松了，整个鼓在晃
  constructor(r, c) { super({ r, c, label: NAME[r] + '松了', cause: '轴帽松了' }); } fx(e) { e.row[this.r] *= .42; } upd(dt) { super.upd(dt); G.body.wob[this.i0] = 1 - this.p; } gone() { G.body.wob[this.i0] = 0; }
}
export class Hair extends drum(Pull) { // 鼓刷断了一撮毛，卡在鼓边上打火。不管它，这排就卡死
  constructor(r, c) { super({ r, c, o: [.35, -.30, -.22], notch: .365, way: .55, cause: '断了的刷毛卡在里面' }); this.left = G.hard ? 11 : 15; } get label() { return NAME[this.r] + (this.left > 0 ? '打火' : '卡死'); } get stuck() { return this.left <= 0; }
  fx(e) { e.row[this.r] *= this.stuck ? .05 : .55; } sub() { return this.stuck ? '' : `${Math.ceil(this.left)} 秒后卡死`; } born() { this.mesh = G.body.tuft(); } gone() { this.mesh.removeFromParent(); }
  upd(dt) { super.upd(dt); if (this.done) return; if (this.left > 0 && G.cur !== this && (this.left -= dt) <= 0) { A.clang(.7); G.shake = 8; } const q = this.out; this.mesh.position.copy(this.a()).add(V(Math.cos(this.way) * .16 * q, -Math.sin(this.way) * .16 * q, .02 + .10 * q)); if (Math.random() < dt * 9 && !G.sim.off[this.r]) G.fx.spark(this.a(), 3, 1.1, [2, 3, 6]); }
}
export class Skew extends drum(Fault) { // 字母错开一格，这排对不上字。转着就等凸块到顶上那一下拨；停下来随便拨
  constructor(r, c) { super({ by: 'tap', r, c, n: 0, err: 0, label: NAME[r] + '错字', cause: '字母错开了一格' }); } get text() { return this.run ? '红圈缩到底时点' : '点三下'; } fx(e) { e.row[this.r] *= .45; } get kick() { return false; }
  upd(dt) { super.upd(dt); G.body.skew[this.i0] = (1 - this.n / 3) * 1.4 * (.75 + .25 * Math.sin(this.t * 9)); } gone() { G.body.skew[this.i0] = 0; }
  down() {
    if (this.done || this.t < (this.after || 0)) return false;
    G.swing = 1; this.after = this.t + .15;
    if (!this.run) { this.hit(.08); return false; }
    const e = Math.abs(this.late());
    if (e > .22) { this.sl++; this.slid(this.late() < 0 ? '早了' : '晚了'); return false; }
    if (this.t < (this.lastHit ?? -1) + .62) return false;
    this.lastHit = this.t; this.hit(e);
    if (e < .085 && !this.done && !this.dual) { this.dual = true; this.hit(e); G.hud.buzz([14, 24, 16]); }
    return false;
  }
  hit(e) { this.n++; this.err += e; this.p = this.n / 3; A.clang(e < .1 ? 1 : .7); if (this.n > 2) this.finish(this.err / 3 < .09 ? 4 : this.err / 3 < .14 ? 3 : 2); }
  draw(pen, s, r) { pen.mark(s.x, s.y, r, true); if (this.run) pen.beat(s.x, s.y, r, 1 - this.phase(), this.n, 3, Math.abs(this.late()) < .13); else pen.gauge(s.x, s.y, r, this.p); }
}
export class Cup extends drum(Fill) { // 鼓轴干了，越转越涩
  constructor(r, c) { super({ r, c, label: NAME[r] + '缺油', cause: '鼓轴干了，越转越慢' }); } fx(e) { e.row[this.r] *= lerp(.75, .30, clamp(this.t / 15)); } upd(dt) { super.upd(dt); G.body.wob[this.i0] = .35; } gone() { G.body.wob[this.i0] = 0; }
}
// ---------- 剖开那边 ----------
export class Slip extends Turn { // 离合打滑：螺母拧紧。沾了上面漏下来的油，不先堵上面，过一会儿又滑
  constructor(r, oil) { super({ r, label: NAME[r] + '打滑', oil }); } get cause() { return this.oil ? '上面漏油，滴在离合上' : '离合松了'; } fx(e) { e.row[this.r] *= .38; } sub() { return this.oil && G.faults.some(f => f.kind === 'Leak') ? '先堵上面' : ''; } a() { return V(L.nut, L.row[this.r], L.shaft.z + .10); } spin(d) { G.body.nut[this.r].rotation.x += d; }
}
export class Leak extends Turn { // 红排轴承漏油，一滴一滴落在黄排离合上
  constructor() { super({ label: '红排漏油', cause: '滴在黄排的离合上', n: 2, wait: 3 }); } a() { return V(...L.leak); } sub() { return '先修这处'; }
  upd(dt) { super.upd(dt); if (this.done) return; G.body.drip(this.t); if ((this.wait -= dt) <= 0) { this.wait = G.hard ? 5 : 7; G.oily(); } } gone() { G.body.drip(-1); }
}
export class Relay extends Fault { // 触点粘住，三排一顿一顿
  constructor() { super({ by: 'hold', label: '继电器乱跳', cause: '触点粘住了', text: '按住' }); } fx(e) { for (let r = 0; r < 3; r++) e.row[r] *= .60; } a() { return V(...L.relay); } hold(dt) { this.p = clamp(this.p + dt / 1.9); if (this.p >= 1) this.finish(byTime(this.t, 9, 16, 26)); } upd(dt) { super.upd(dt); if (G.held !== this) this.p = Math.max(0, this.p - dt * .12); if (Math.random() < dt * 7) { G.fx.spark(this.a(), 2, .8, [2, 3, 6]); A.nz(.012, 4200, 5, .16); } }
}
export class Wire extends Trace { // 红线断了一根：先用试灯找出是哪根，再顺着补一道锡。鼓还在转，只是不走字
  constructor(r) { super({ r: -1, row: r, by: 'hold', label: NAME[r] + '没信号', cause: '红线断了一根', secs: 6, path: L.wire.map(q => [...q, L.wz]) }); } get text() { return this.st ? '顺着虚线拖，别快' : '按住，找断的那根'; } fx(e) { e.row[this.row] *= .06; }
  born() { this.line = G.body.strand(this.P, 0x5c0f0b); G.body.trail(this.line, 0); } gone() { this.line.userData.done = 1; }
  hold(dt, x, y) { if (this.st) { super.hold(dt, x, y); return; } this.p = clamp(this.p + dt / 1.5); if (this.p >= 1) { this.st = 1; this.by = 'trace'; this.p = 0; G.body.hot(this.line); A.clink(); G.next(this); } }
}
export class Lamp extends Trace { // 大灯那根线虚接：灯一亮一灭，机器不知道算没算对，停着等
  constructor() { super({ by: 'trace', label: '大灯忽闪', cause: '灯线虚接', secs: 5, path: L.lampwire.map(q => [...q, L.lz]) }); } sub() { return '补好才算数'; } fx() { } born() { this.line = G.body.strand(this.P, 0x6b1a10, 1); G.body.trail(this.line, 0); G.body.hot(this.line); } gone() { this.line.userData.done = 1; }
}
export class Motor extends Fill { constructor() { super({ label: '电机发闷', cause: '电机缺油' }); } fx(e) { e.shaft *= lerp(.85, .45, clamp(this.t / 14)); } sub() { return '三排一起变慢'; } a() { return V(...L.cup); } }
export class Plug extends Pull { // 电机插头松脱：三排齐停，可大灯没亮
  constructor() { super({ label: '全停了', cause: '电机插头松了', way: 0 }); } fx(e) { e.shaft = 0; } a() { return V(L.plug[0] - .34 + .34 * this.out, L.plug[1], L.plug[2]); } born() { G.body.plug(0); } upd(dt) { super.upd(dt); G.body.plug(this.done ? 1 : this.out); if (!this.done && Math.random() < dt * 4) G.fx.spark(this.a(), 3, 1, [2, 3, 6]); } gone() { G.body.plug(1); }
}
// ---------- 主离合烧了：松开压环，三排全停往回溜；换片，压紧，再一排一排合上 ----------
export class Ring extends Turn {
  constructor(out) { super({ out, boss: 1, way: out ? -1 : 1, n: 1.6, label: out ? '主离合冒烟' : '压紧离合', cause: out ? '离合片烧了，要全停才能换' : '新片还没压住' }); } a() { return V(L.clutch[0], L.clutch[1] + .06, L.shaft.z + .33); } sub() { return this.out ? '松开就往回溜' : ''; } fx(e) { if (this.out) e.shaft *= lerp(.75, .38, clamp(this.t / 20)); } spin(d) { G.body.lift = this.out ? this.p : 1 - this.p; } upd(dt) { super.upd(dt); if (this.out && Math.random() < dt * 9) G.fx.smoke(this.a(), .5); }
}
export class Plate extends Pull {
  constructor() { super({ boss: 1, label: '换离合片', cause: '旧片烧焦了', way: 0, secs: 4 }); } get text() { return this.st ? '拖回去' : '往外拖'; } a() { return V(L.clutch[0], L.clutch[1], L.shaft.z + .33); } end() { if (!this.st) { this.st = 1; this.p = 0; this.q = 0; this.way = Math.PI; A.clink(); G.body.fresh(); G.next(this); } else this.finish(byTime(this.near, 5, 9, 15)); } upd(dt) { super.upd(dt); G.body.slide(this.st ? 1 - this.out : this.out); } gone() { G.body.slide(0); }
}
export class Join extends Fault { // 踩着点一排一排合上，合上哪排，哪排就不溜了
  constructor() { super({ by: 'tap', boss: 1, label: '合上离合', cause: '三排都还松着', n: 0, err: 0, text: '红圈缩到底时点' }); } a() { return V(L.clutch[0], L.clutch[1], L.shaft.z + .33); } phase() { return mod(G.now / 1.15, 1); } late() { const f = this.phase(); return (f > .5 ? f - 1 : f) * 1.15; }
  down() {
    const e = Math.abs(this.late()), beat = Math.round(G.now / 1.15);
    if (this.done || this.lastBeat === beat) return false;
    G.swing = 1; if (e > .22) { this.slip(this.late() < 0 ? '早了' : '晚了'); return false; }
    this.lastBeat = beat; this.err += e; G.join(this.n); this.n++;
    this.p = this.n / 3; A.clang(1); G.shake = 9;
    if (this.n > 2) this.finish(this.err / 3 < .09 ? 4 : this.err / 3 < .14 ? 3 : 2);
    return false;
  }
  draw(pen, s, r) { pen.mark(s.x, s.y, r, true); pen.beat(s.x, s.y, r, 1 - this.phase(), this.n, 3, Math.abs(this.late()) < .12); }
}
export class Copper extends Pull {
  constructor(c) { super({ c, by: 'drag', way: -TAU / 4, label: '铜圈压着鼓', cause: '铜圈卡住了' }); }
  a() { return V(...drumAt(1, this.c)).add(V(0, 0, .14)); }
  upd(dt) {
    super.upd(dt);
    G.body.copper.position.copy(this.a()).add(V(0, this.out * .43, this.out * .25));
  }
  end() { G.hasRing = true; G.body.copper.visible = false; super.end(); }
}
