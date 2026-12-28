// 第二场　截住共振
// 上泵里被塞了一只黑盒子。点着火它就震，震动沿着管子一节一节往下泵跑；关了火，震动停在原地
// 所以是一笔账：多烧一秒，虚线多铺一截，能安静修的时间就长一点；可是震动也往下泵多跑一截
// 抢到它前面，把还好着的那一节夹住、拧紧；再点火，它撞上夹座掉头，从另一边绕回来。两头都夹住，它就困在中间
// 泵壳刚发颤时，液氮枪冻一下能争回一节。真冲进下泵就输；夹到一半它已经跑过去了，那一只夹座就当身后那头用，去夹前面
// 困住以后：点着火盒子才动，探针里才照得见；关了火才切得开泵壳、夹得出盒子。合上泵盖，自己点火飞进绿窗才赢
import { V, TAU, clamp, rnd, damp, sm, mesh, grp, box, cyl, at } from '../kit.js';
import { IW, GR, LN } from './tools.js';
import { Fault } from '../chain.js';
import { grip } from './bite.js';
import { Ep, any, THREE, A, brackets, line, word, fuse, keep, fit, GO, COLD } from './ep.js';
import { Course, INK, RED } from './orbit.js';
import { decal } from './raven.js';
import { U } from './glsl.js';
import * as F from './faults.js';
import { raven } from './ship.js';
import { G as M } from './game.js';
import L from './layout.js';

const N = 9, UP = 0, DOWN = 6, K = {
  start: 2, hop: [2.1, 1.8], loose: 2.5,     // 震动从哪一节开始；点着火几秒走一节；困住以后快几倍
  left: 5.5, gain: 2.9, grace: 1.5,          // 头一回关火能滑几秒；点着火每秒多铺几秒；虚线缩没了还撑几秒
  win: [32, 36], drift: .55, wide: 9,        // 绿窗从第几秒开始；绿窗自己每秒往前走多少；多宽
  near: [1.6, 1.14], frost: 1,                      // 离下泵几节时喊关火、几节时泵壳发颤（前面已经没有能夹的地方了）；冻一下争回几节
  knock: [.17, .22], thrust: 1.2,            // 夹座挨一下掉多少；最后要亲手点着火多久
};
// 一圈九节，往右数：0 上泵，6 下泵。p 夹在哪，r 夹座多大，v 竖着的管子
const NODE = [
  { name: '上泵', p: [-1.35, .86, .34], r: .30 }, { name: '冷却阀', p: [.10, .86, .10], r: .19 }, { name: '上接头', p: [1.92, .86, .08], r: .17 },
  { name: '粗环', p: [2.06, -.06, .60], r: .15, v: 1 }, { name: '细管', p: [1.00, -.91, .10], r: .13 }, { name: '下接头', p: [-.01, -.90, .08], r: .18 },
  { name: '下泵', p: [-1.35, -.88, .34], r: .30 }, { name: '下阀', p: [-2.64, -.89, .10], r: .22 }, { name: '上阀', p: [-2.6, .86, .10], r: .22 }];
const WAY = [[[-1.35, .86], [-1.18, 1.23], [-.83, 1.21], [-.565, .98], [-.236, .81], [.10, .86]], [[.10, .86], [1.92, .86]], [[1.92, .86], [2.04, .58], [2.10, -.06]], [[2.10, -.06], [2.04, -.60], [1.90, -.67], [1.54, -.92], [1.0, -.91]], [[1.0, -.91], [.62, -.90], [.57, -.64], [.40, -.76], [-.01, -.90]],
  [[-.01, -.90], [-.50, -1.0], [-.83, -1.23], [-1.16, -1.26], [-1.35, -.88]], [[-1.35, -.88], [-2.6, -.88]], [[-2.6, -.88], [-3.9, -.90], [-4.36, -.80], [-4.36, .74], [-3.8, .90], [-2.6, .86]], [[-2.6, .86], [-1.35, .86]]].map(P => P.map(([x, y]) => V(x, y, .12)));
const LEN = WAY.map(P => { let s = 0; return P.map((p, i) => i ? s += p.distanceTo(P[i - 1]) : 0); }), mod = i => (i % N + N) % N;
const at_ = (x, o = V()) => { const q = (x % N + N) % N, h = Math.min(N - 1, Math.floor(q)), S = LEN[h], d = (q - h) * S[S.length - 1]; let i = 1; while (i < S.length - 1 && S[i] < d) i++; return o.copy(WAY[h][i - 1]).lerp(WAY[h][i], (d - S[i - 1]) / (S[i] - S[i - 1] || 1)); };

class Seat extends Fault { // 夹座拖过去，再拧紧
  get kin() { return 'Seat'; }
  constructor(E, i) { const n = NODE[i], y = n.p[1]; super({ E, nd: i, pr: 30, w: .9, t: 1, label: '夹住' + n.name, pos: V(...n.p), off: V(i === 3 ? -.60 : .58, y > .3 ? -.30 : .30, .34), steps: [{ k: GR, m: 'fit', h: '拖过去夹上' }, { k: IW, m: 'turn', n: 1.7, dir: 1, h: '顺时针，拧紧' }] }); }
  a() { return this.st ? this.hole() : this.jaw ? this.jaw.clone() : grip.t === this ? this.hole().add(this.off) : this.hole(); }
  left(i) { if (!i) { A.clang(.7); this.E.G.shake = Math.max(this.E.G.shake, 4); } } gone() { if (this.done) this.E.clamped(this.nd); }
}
class Tight extends Fault { // 夹座快撞松了，补拧
  get kin() { return 'Seat'; } constructor(E, i) { const n = NODE[i]; super({ E, nd: i, pr: 26, w: .5, t: 1, label: '夹座松了', pos: V(...n.p), steps: [{ k: IW, m: 'turn', n: 1.2, dir: 1, h: '顺时针，拧紧' }] }); } gone() { const c = this.E.node[this.nd].clamp; if (c && this.done) c.life = 1; }
}
class Frost extends Fault { // 下泵的壳在颤：冻一下，震动退回去一节
  get kin() { return 'Frost'; } constructor(E) { const n = NODE[DOWN]; super({ E, nd: DOWN, pr: 34, w: .6, t: 1, label: '下泵在颤', pos: V(n.p[0], n.p[1] + .10, n.p[2]), steps: [{ k: LN, m: 'paint', v: .95, h: '涂满，冻住' }] }); }
  gone() { if (this.done) this.E.iced(); } on() { if (Math.random() < .1) A.crackle(); }
}
class Shaker extends F.Pump { // 黑盒子：点着火在探针里找到，关了火切开泵壳，夹出来
  get kin() { return 'Pump'; }
  constructor(E) { const S = E.G.h < 330 ? [0, 4] : [0, 4, 5, 6, 7]; super(0, S[Math.floor(Math.random() * S.length)]); /* 不放在上半边：那里的圈会被故障牌盖住。矮屏上也不放下半边，圈会挨着工具栏 */ this.E = E; this.pr = 40; this.alien = 1; this.w = 2; this.label = '上泵里有东西'; this.x.hint = '拿探针，照上面的泵。'; this.x.hint2 = '找叶片中间那只盒子。'; this.x.ready = () => E.on; this.steps[1].h = '顺着虚线切开'; this.steps[2].h = '把盒子夹出来'; any(this.steps[2], E.G); }
  fx() { } born() { } put(p) { this.jaw_ = p || null; if (p) this.jl = p.clone(); } left(i) { super.left(i); M.body.bits.half.visible = false; if (i === 1) this.E.wake = 1; } gone() { super.gone(); if (this.done) { M.body.bits.flap(this, 1); this.E.toss(this.jl || this.pos); } } // 壳子切开就一直开着，等你合上
}
class Lid extends Fault { // 泵盖合上，拧紧
  get kin() { return 'Seat'; } constructor(E, f) { super({ E, f, pr: 30, w: .8, t: 1, label: '泵盖还开着', pos: f.pos.clone(), steps: [{ k: IW, m: 'turn', n: 1.5, dir: 1, h: '顺时针，合上泵盖' }] }); } on() { if (this.p > .25 && !this.sh) { this.sh = 1; M.body.bits.flap(this.f, 0); A.clang(.8); } }
  gone() { M.body.bits.flap(this.f, 0); if (this.done) for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.E.G.fx.spark(this.pos.clone().add(V(x * .14, y * .10, .06)), 5, 1.8); }
}

export class Ep2 extends Ep {
  constructor(G, id) {
    super(G, id); const h = this.h = +this.hard; Object.assign(this, { keys: ['关火', '点火'], on: true, P: 1, live: 0, w: { x: K.start, d: 1 }, amp: 0, n: 0, hits: 0, ices: 0, offs: 0, fall: 0, burn: 0, rest: 0, tq: 0, goal_: '守住下泵', more: '早点夹住前面', wait: 5 });
    this.c = new Course({ x: 0, r: K.left, up: 1, win: [K.win[h], K.win[h] + K.wide], view: [-3.4, 40], h0: .34, past: [[-3, .14], [-2, .21], [-1, .28]] }); const s = this.s; s.fuel = 120; s.v = .30; s.T = [.52, .56, .50];
    this.node = NODE.map((n, i) => ({ i, clamp: null, seat: null, tight: null }));
    // 夹座：两片半圆的抱箍，张开的时候中间有一条缝
    const m = this.cm = new THREE.MeshStandardMaterial({ color: 0x35c08c, metalness: .25, roughness: .42, emissive: 0x1d8f63, emissiveIntensity: .35, side: THREE.DoubleSide }), d = new THREE.MeshStandardMaterial({ color: 0x2a3234, metalness: .9, roughness: .4 });
    const shell = new THREE.CylinderGeometry(1, 1, 1.15, 20, 1, true, 0, Math.PI * .96); shell.rotateY(-TAU / 4); shell.rotateZ(TAU / 4); const lip = [-.46, .46].map(x => at(new THREE.TorusGeometry(1.03, .10, 5, 16, Math.PI * .96), 0, 0, 0, 0, TAU / 4, 0).translate(x, 0, 0));
    this.cs = NODE.map((n, i) => { if (i === UP || i === DOWN) return null; const half = k => { const g = grp(mesh(shell, m, false), ...lip.map(l => mesh(l, m, false)), mesh(at(new THREE.BoxGeometry(.95, .24, .30), 0, .16, 1.10), m, false), mesh(at(cyl(.13, .20, 6), 0, .34, 1.12), d, false)); g.scale.y = k; return g; }, u = half(1), v = half(-1), o = grp(u, v); o.userData = { u, v, open: 1 }; o.scale.setScalar(n.r); if (n.v) o.rotation.z = TAU / 4; o.visible = false; this.root.add(o); return o; });
    this.im = new THREE.MeshStandardMaterial({ color: 0xcfeeff, metalness: 0, roughness: .16, transparent: true, opacity: .82, envMapIntensity: 1.6, emissive: 0x2a6a88, emissiveIntensity: .4, flatShading: true });
    this.is = NODE.map(n => { const o = grp(...Array.from({ length: 8 }, (_, j) => { const a = j / 8 * TAU, q = mesh(new THREE.IcosahedronGeometry(rnd(.10, .17), 0), this.im, false); q.position.set(Math.cos(a) * n.r * 1.05, Math.sin(a) * n.r * 1.05, rnd(-.02, .16)); q.rotation.set(rnd(TAU), rnd(TAU), 0); return q; })); o.position.set(...n.p); o.visible = false; this.root.add(o); return o; });
    const bk = new THREE.MeshStandardMaterial({ color: 0x1b2126, metalness: .6, roughness: .35 }), legs = [-1, 1].flatMap(s => [-.13, 0, .13].map(x => { const l = mesh(at(box(.035, .17, .035, .008), x, s * .15, -.03, 0, 0, s * x * 2.4), bk, false); l.userData.s = s; return l; })), mark = decal(.19); mark.position.set(-.05, 0, .085); // 黑盒子：六条腿，一只红眼，盖上印着渡鸦
    this.legs = legs; this.bug = grp(mesh(box(.36, .22, .16, .03), bk, false), mesh(at(box(.05, .10, .03, .01), .13, 0, .075), new THREE.MeshStandardMaterial({ color: 0x300000, emissive: 0xff2a10, emissiveIntensity: 5 }), false), mark, ...legs); this.bug.visible = false; this.root.add(this.bug);
  }

  // ================= 按顺序出什么事 =================
  *flow() {
    const G = this.G, Hd = G.hud, off = () => !this.on; Hd.hold(true); yield .4; this.live = 1; this.bot('唐工，它在往下跑。', 'alert', off); yield () => this.w.x > K.start + .55 || !this.on;
    if (this.first('key') && this.on) { Hd.lesson({ target: false, text: '点「关火」，让震动停住', done: () => false }); yield off; Hd.les = null; } else yield () => !this.on || this.w.x > 4; if (this.on) this.yell('太近了，关火！', 'panic', off);
    yield off; this.go = 1; if (!this.n) this.yell('趁它停着，夹住它前面。', 'alert', () => !!G.cur || this.on);
    yield () => this.n > 0; yield .5; if (!this.trapped) this.say(this.ahead ? '它会掉头，后面也夹一头。' : '这只在它后面，前面还得夹。', 'alert', () => !!G.cur || this.on);
    yield () => this.trapped; this.goal_ = '照照上面的泵'; yield .6; const f = this.shaker = this.add(new Shaker(this)); this.yell('困住了！点火，拿探针照上泵。', 'joy', () => G.view !== 'all' || !f.blind);
    yield () => !f.blind || f.done; this.goal_ = '取出黑盒子'; if (this.on) this.yell('就是它！关火，切开。', 'alert', off);
    yield () => f.done; this.calm = 1; this.goal_ = '合上泵盖'; A.kill && A.kill(); yield 1.0; this.yell('又是渡鸦。', 'alert', () => !!G.cur); this.lid = this.add(new Lid(this, f));
    yield () => this.lid.done; this.shut = 1; this.goal_ = '点火，飞进绿窗'; this.burn = 0; if (!this.on) this.yell('盖好了。点火！', 'joy', () => this.on);
    yield () => this.on && this.burn > K.thrust && this.c.r >= this.c.win[0] + 1; this.safe = 1; this.goal_ = '飞进绿窗了'; this.clean(); G.flash = .2; yield 1; this.end = 'win';
  }

  // ================= 震动怎么走 =================
  get speed() { return (this.trapped ? K.loose : 1) / K.hop[this.h]; }
  way(d) { const w = this.w; for (let i = d > 0 ? Math.floor(w.x + 1e-6) + 1 : Math.ceil(w.x - 1e-6) - 1, k = 0; k < N; k++, i += d) { const j = mod(i); if (this.node[j].clamp) return { j, k, stop: 1, far: Math.abs(i - w.x) }; if (j === DOWN) return { j, k, far: Math.abs(i - w.x) }; } return { far: 99, stop: 1 }; } // 往 d 那边走，先碰到夹座还是下泵，还有几节
  get ahead() { return !!this.way(this.w.d).stop; } get trapped() { return this.ahead && !!this.way(-this.w.d).stop; }
  seat(i) { const n = this.node[i]; return n.seat && !n.seat.done && !n.seat.dead ? n.seat : n.seat = new Seat(this, i); }
  // 请你夹哪一节：前面没人挡，就夹前面最近的一节；前面挡住了，夹身后最近的一节
  pick() { if (this.calm || this.trapped) return null; const d = this.ahead ? -this.w.d : this.w.d, w = this.w; for (let i = d > 0 ? Math.floor(w.x + .12) + 1 : Math.ceil(w.x - .12) - 1, k = 0; k < N; k++, i += d) { const j = mod(i); if (j === DOWN) return null; if (j === UP || this.node[j].clamp) continue; return this.seat(j); } return null; }
  clamped(i) { const G = this.G; this.node[i].clamp = { life: 1 }; this.n++; A.clang(1); G.jolt(.3); this.tag(this.trapped ? '困住了' : '夹住了', V(...NODE[i].p), 3); }
  iced() { const w = this.w; this.ices++; A.ice(); A.shatter(); const p = V(...NODE[DOWN].p); for (let k = 0; k < 14; k++) this.G.fx.spark(p.clone().add(V(rnd(-.2, .2), rnd(-.2, .2), .2)), 1, 1.8, [1.2, 1.7, 2.0]); w.x -= w.d * K.frost; this.frost = null; this.warn = 0; this.tag('退回去一节', p, 3); }
  turn(i) { const w = this.w, n = this.node[mod(i)], p = V(...NODE[mod(i)].p), G = this.G; w.d = -w.d; this.hits++; n.clamp.life -= K.knock[this.h]; G.jolt(.5); G.fx.spark(p, 18, 3, [2, 4, 3]); A.clang(1.2); if (this.hits < 3) this.tag('掉头了', p, 3); if (n.clamp.life <= 0) this.fly(n.i); else if (n.clamp.life < .4 && !(n.tight && !n.tight.done)) n.tight = this.add(new Tight(this, n.i)); }
  fly(i) { const n = this.node[i], o = this.cs[i]; n.clamp = null; if (n.tight) { n.tight.dead = true; if (this.G.cur === n.tight) this.G.go('all', .35); } n.tight = n.seat = null; o.userData.fly = { t: 0, v: V(rnd(-1, 1), rnd(1.5, 2.5), 3) }; A.burst(); this.G.jolt(1); this.yell('夹座震掉了，关火再夹！', 'panic', () => !this.on); }
  past(i) { const n = this.node[mod(i)], f = n.seat; if (!f || f.done || !f.st) return; const G = this.G; f.dead = true; n.seat = null; if (G.cur === f) G.go('all', .35); G.note('没拧紧，震飞了', V(...NODE[n.i].p), 1); this.cs[n.i].userData.fly = { t: 0, v: V(rnd(-1, 1), 2, 3) }; A.slip(); } // 只套上、没拧紧的，它一过就震飞
  still() { return this.on; } why() { return '关火接着修'; }
  press(on) {
    if (on === this.on) return true; if (this.safe || !this.live) return false; const G = this.G; this.on = on; this.burn = 0; if (on) { A.ignite(); G.flash = .25; G.shake = 10; G.fx.fire(V(L.lip, 0, .2), 5, 1); } else { this.offs++; A.cut(); A.quiet(); G.shake = 0; G.flash = 0; } return true;
  }
  step(dt) {
    const G = this.G, s = this.s, w = this.w, c = this.c, on = this.on; this.sync(); if (!dt) return; this.cut = !on; this.P = on ? Math.min(1, this.P + dt * 5) : Math.max(0, this.P - dt * 4); s.thrust = this.P; s.v = damp(s.v, .30 + .28 * clamp(c.x / 30), .8, dt); for (let k = 0; k < 2; k++) s.spd[k] = damp(s.spd[k], this.P * (k ? 1 : .85 + .2 * Math.sin(this.t * 9) * +!this.calm), 1.8, dt); for (let i = 0; i < 3; i++) s.T[i] = damp(s.T[i], .16 + [.36, .42, .34][i] * this.P, on ? .6 : .12, dt);
    this.amp = damp(this.amp, this.calm ? 0 : on ? 1 : .12, 7, dt); if (this.safe || !this.live) return; this.burn += dt;
    // 航程
    c.step(dt, on, K.gain); for (const i of [0, 1]) c.win[i] += dt * K.drift; c.view = [c.x - 3.4, Math.max(c.win[1] + 1, c.x + 24)];
    if (this.low && !this.cry) { this.cry = 1; A.alarm(); this.yell('快掉下去了，点火！', 'panic', () => this.on); } if (c.left > 4) this.cry = 0;
    if (c.left <= .02) { if (!this.fall) G.jolt(.8); this.fall += dt; G.shake = Math.max(G.shake, 8); if (this.fall > K.grace) { this.end = '掉回去了'; return; } } else if (c.left > 2) this.fall = 0;
    // 震动：点着火才走
    if (on && !this.calm) {
      const x0 = w.x, x1 = x0 + w.d * this.speed * this.P * dt, i = w.d > 0 ? Math.floor(x0 + 1e-6) + 1 : Math.ceil(x0 - 1e-6) - 1; w.x = x1; if ((x1 - i) * w.d >= -2e-6) { /* 差一点点也算到了，不然正好停在边上，这一节就被跳过去 */ const j = mod(i); if (this.node[j].clamp) { w.x = i; this.turn(i); w.x = i + w.d * 1e-3; } else if (j === DOWN) { w.x = i; G.fx.fire(V(...L.pumps[1]), 16, 1.4); G.fx.spark(V(...L.pumps[1]), 20, 4); A.burst(); G.jolt(1.6); this.end = '震动冲进下泵了'; return; } else { w.x = i + w.d * 1e-5; this.past(i); G.fx.spark(V(...NODE[j].p), 6, 2); G.shake = Math.max(G.shake, 5); if (j !== UP) A.clang(.5); } }
      if ((this.tq -= dt) <= 0) { const near = this.ahead ? .2 : clamp(1 - this.way(w.d).far / 4); this.tq = .52 - .3 * near; A.tn(52 + 46 * near, .13, .34 + .4 * near, 'sine', 36, 0, 0, 1); }
    }
    const a = this.way(w.d), run = !this.calm && !a.stop, near = run && a.far < K.near[1]; if (run && on && a.far < K.near[0] && !this.warn) { this.warn = 1; A.alarm(); this.yell('快到下泵了，关火！', 'panic', () => !this.on); } if (near && !on && !this.low && !this.cold) { this.cold = 1; this.yell('下泵在颤，冻它一下。', 'alert', () => this.on || this.low || !!G.cur); } if (!a.stop && a.far > 1.9) this.warn = 0;
    if (near && !this.frost) this.frost = this.add(new Frost(this)); else if (!near && this.frost && !this.frost.p && G.cur !== this.frost) { this.frost.dead = true; this.frost = null; }
    this.rec = this.go ? this.pick() : null; this.score = clamp(1 - Math.max(0, G.time - (this.h ? 42 : 45)) / 60); this.tail = `关了 ${this.offs} 次火`;
  }
  get urge() { return !!this.low; }
  get low() { return !this.on && this.live && !this.safe && this.c.left < 2.2; }
  get loose() { return this.node.map(n => n.tight).find(t => t && !t.done && !t.dead) || null; }
  acts() { if (this.on || !this.go || this.calm || this.trapped) return []; return this.node.filter(n => n.i !== UP && n.i !== DOWN && !n.clamp && !(mod(Math.round(this.w.x)) === n.i && Math.abs(this.w.x - Math.round(this.w.x)) < .12)).map(n => this.seat(n.i)); }
  top() { const G = this.G; if (G.cur) return G.cur; if (this.on) return null; if (this.frost && !this.frost.done) return this.frost; const f = this.shaker, l = this.loose; if (this.lid) return this.lid; if (l && this.node[l.nd].clamp.life < .3) return l; if (f && (this.trapped || this.calm)) return f.blind ? undefined : f; return this.rec || undefined; } // 夹座快掉了先拧紧；真掉了，先夹回去再管黑盒子
  flame() { return this.on || this.G.state === 'win' ? .3 + .7 * this.P : 0; } get tight() { return this.low; }
  shown(f) { return !(this.on && f !== this.G.cur) && !(f instanceof Seat && f !== this.rec && !f.st); }

  // ================= 给界面 =================
  eye(v) { // 九节都离工具栏和故障牌远一点，震起来也压不住
    const h = this.G.hud, id = h.box && h.box.id; if (v === 'done' && id) { const t = this.G.wt || 0, s = Math.min(h.H / 3.5, h.W / 8.0) * (1 + .012 * t); return { s, look: [.95, .02, 0], x: h.W * (.5 - .09 * sm(2.2, 3.8, t)), y: h.H * (.5 + .05 * sm(2.2, 3.8, t)), n: [.20 - .015 * t, .10, 1] }; } if (!id || v !== 'all') return null; /* 赢了：两只泵、燃烧室、尾焰一起看 */ if (this.eid !== id) { this.eid = id; const low = h.H < 330, b = { ...h.box, solid: h.box.solid.map((q, i) => i === 1 && low ? { ...q, b: q.b + 10 } : q) }; /* 矮屏上再离故障牌远一点：牌子底下看不见的可点范围不压着上排的圈 */ this.ea = { ...fit({ box: b }, NODE.map(q => [q.p[0], q.p[1], q.r, q.p[2]]), [-.3, 0], low ? 25 : 38), look: [-.3, 0, 0] }; } return this.ea;
  }
  get gauge() { const c = this.c, d = Math.max(0, c.win[0] - c.r); this.d0 ??= d; return { v: this.safe ? 0 : Math.ceil(d * 10), name: '离目标轨道', unit: '公里', bar: clamp(1 - d / this.d0), low: false }; }
  get goal() {
    const f = this.shaker; if (this.safe || !this.go) return this.goal_; if (this.shut) return this.on ? '飞进绿窗' : this.goal_; if (this.low) return '点火，别掉下去'; if (this.lid) return this.on ? '关火，合上泵盖' : '合上泵盖'; if (f && (this.trapped || this.calm)) return f.done ? '取出来了' : f.blind ? this.on ? '拿探针照上泵' : '点火，照上泵' : this.on ? '关火，取出黑盒子' : f.st > 1 ? '夹出黑盒子' : '切开泵壳';
    if (this.trapped) return '困住了'; if (this.frost) return this.on ? '关火，冻住下泵' : '冻住下泵'; return (this.on ? '关火，' : '') + (this.ahead ? '夹住它后面' : '夹住它前面');
  }
  get progress() { const f = this.shaker, v = this.safe ? 1 : Math.min(2, this.node.filter(n => n.clamp).length) * .2 + (f ? .06 + .12 * Math.min(3, f.st) : 0) + (this.calm ? .10 : 0) + (this.shut ? .10 : 0); return this.pm = Math.max(this.pm || 0, Math.min(1, v)); }
  act() { const low = this.low; return { v: 0, line: null, want: false, on: this.on, busy: '', now: low, even: !low, advice: low ? '快点火' : '' }; }
  get mini() {
    const c = this.c, q = Math.max(0, c.left), low = this.low; return c.mini(this.G.now, { low, extra: g => {
      if (this.shut) return; g.textBaseline = 'middle'; g.textAlign = 'left'; g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = 'rgba(8,16,20,.9)'; g.font = '700 11px "Noto Sans SC",sans-serif'; g.fillStyle = '#d9e2dc'; g.strokeText('能滑', 8, 12); g.fillText('能滑', 8, 12); g.font = '900 16px "Noto Sans SC",sans-serif'; g.fillStyle = low ? RED : INK; g.strokeText(Math.floor(q) + ' 秒', 35, 12); g.fillText(Math.floor(q) + ' 秒', 35, 12);
    } });
  }
  draw(p) { if (this.G.view !== 'all') { this.pointer(p); return; } keep(p); this.trail(p); p.g.restore(); this.pointer(p); }
  trail(p) { // 震动到哪了、往哪走、离下泵几节；请你夹的那一节用绿方框
    const G = this.G, w = this.w, now = G.now, on = this.on; if (this.calm) return; const S = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => G.scr(at_(a + (b - a) * i / n))), a = this.way(w.d), T = this.trapped;
    if (!G.cur) { const e = Math.min(a.far, 6), W = S(w.x, w.x + w.d * e, Math.ceil(e * 8)); line(p, W, '#0c1413', .5, 8); line(p, W, a.stop ? '#ffd23a' : '#ff8a4a', on ? .95 : .55, 4, [9, 12], on ? -now * 60 : 0); if (!a.stop) { const d = G.scr(V(...NODE[DOWN].p)); g_ring(p, d, 30 + (a.far < 1.6 ? 3 * Math.sin(now * 14) : 0), a.far < 1.6 ? RED : '#ff8a4a'); } }
    const j = on ? 1 : .22, B = S(w.x - .22, w.x + .22, 14).map((q, i) => ({ x: q.x + Math.sin(now * 61 + i * 2.1) * 3 * j, y: q.y + (i % 2 ? 1 : -1) * (5 + 3 * Math.sin(now * 47 + i)) * Math.sin(Math.PI * i / 14) * (on ? 1 : .7) })); line(p, B, '#0c1413', .8, 10); line(p, B, a.far < 1.6 && !a.stop ? '#ff5a3a' : '#ffd23a', 1, 5);
    if (!G.cur && !T) { const q = G.scr(at_(w.x)), n = Math.max(1, Math.ceil(a.far - .02)), y = q.y > G.h * .5 ? -30 : 32, s = this.rec && !on ? G.scr(this.rec.a()) : null, dx = s && Math.abs(q.x - s.x) < 74 ? (q.x < s.x ? -1 : 1) * (74 - Math.abs(q.x - s.x)) : 0; /* 别和“夹这儿”叠在一起 */ word(p, clamp(q.x + dx, 60, G.w - 60), q.y + y, a.stop ? '要掉头' : `离下泵 ${n} 节`, a.stop ? GO : a.far < 1.6 ? RED : '#ffd23a', 14); }
    const r = this.rec; if (!this.urge && r && !r.done && !on && !G.cur && !(this.frost && !this.frost.done)) { const s = G.scr(r.a()), z = 26; brackets(p, s.x, s.y, z + 2.5 * Math.sin(now * 6), GO, 1); word(p, s.x, s.y + (NODE[r.nd].p[1] > .3 || r.nd === 3 ? 44 : -42), this.ahead ? '夹这头' : '夹这儿', GO); }
    for (const n of this.node) if (n.clamp && !G.cur && n.clamp.life < .7) { const s = G.scr(V(...NODE[n.i].p)); fuse(p, s.x, s.y, 22, n.clamp.life, n.clamp.life < .4); }
  }
  // ================= 夹出来以后 =================
  toss(p) { this.fling_ = { p: p.clone(), t: 0 }; this.wake = 0; this.bug.position.copy(p); }
  tossed(dt) { // 盒子翻到镜头前，盖上的渡鸦晃一下，再往外飘走
    const b = this.bug, f = this.fling_, G = this.G; f.t += dt; b.visible = f.t < 3.2; if (!b.visible) return; const k = sm(0, .55, f.t), q = sm(1.25, 3.2, f.t), e = G.wld(G.w * (.56 + .62 * q), G.h * (.40 - .30 * q), 3.4); b.position.lerpVectors(f.p, e, k); b.quaternion.copy(G.cam.quaternion); b.rotateZ((1 - k) * 5 - .22 + q * 3); b.rotateY(.35 * Math.sin(f.t * 2.2) + q * 2); b.scale.setScalar(1 + .35 * k);
  }
  get last() { return 'done'; }
  after(dt, t) {
    const G = this.G, s = this.s; if (G.state !== 'win') return; this.chase_(t); for (const k of [0, 1]) s.spd[k] = damp(s.spd[k], 1, 3, dt); this.amp = 0;
    const q = (t - .5) / 1.6; if (q > 0 && q < 1) { const x = q * N, p = at_(x).add(V(0, 0, .22)); G.fx.pop(p, .30, [1.0, 3.6, 2.4]); G.fx.spark(p, 2, .9, [.7, 3.0, 2.0]); const i = Math.floor(x); if (i !== this.li) { this.li = i; A.tn(392 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16, 19][i] / 12), .22, .10, 'triangle', 0, 0, 0, 1); } } // 一道亮走完整圈，没有哪一节再抖
  }
  chase_(t) { // 收尾最后两秒：渡鸦的回收船从远处追上来，红灯一明一暗
    if (t < 2.6) return; if (!this.ship) { this.ship = raven(); this.ship.traverse(o => { if (o.material && o.material.emissiveIntensity > 3) this.eyes = o.material; }); this.root.add(this.ship); A.alarm(); }
    const G = this.G, k = clamp((t - 2.6) / 2.2), u = 1 - (1 - k) ** 2, s = this.ship, now = G.now, m = (a, b) => a + (b - a) * u; s.position.copy(G.wld(G.w * m(1.02, .80), G.h * (m(.06, .23) + .008 * Math.sin(now * 2.3)), 1 / m(1 / 40, 1 / 12.5))); /* 照画面上的位置走：哪种屏幕都整只看得见 */ s.rotation.set(.10, .30 * (1 - u) + .10, .10 * (1 - u) + .02 * Math.sin(now * 1.7)); this.eyes.emissiveIntensity = 4 + 3.4 * Math.sin(now * 9);
    if (Math.random() < .5) G.fx.fire(s.localToWorld(V(2.2, .12, .70)), 1, .10 + .26 * u);
  }
  // ================= 画面和声音 =================
  frame(dt) {
    const G = this.G, w = this.w, now = G.now, p = at_(w.x); if (this.fling_) this.tossed(dt); else this.crawl_(); if (this.amp > .01) U.uWv.value.set(p.x, p.y, .030 * this.amp, 0); else U.uWv.value.z = damp(U.uWv.value.z, 0, 5, dt);
    for (const n of this.node) {
      const o = this.cs[n.i], ice = this.is[n.i], fr = this.frost; if (ice) { const f = n.i === DOWN && fr && G.cur === fr ? fr.p : 0; ice.visible = f > .03; ice.scale.setScalar(.35 + .65 * f); } if (!o) continue; const q = o.userData, f = n.seat, live = f && !f.done && !f.dead && (this.rec === f && !this.on || G.cur === f || f.st);
      if (q.fly) { q.fly.t += dt; o.visible = q.fly.t < .9; q.fly.v.y -= 9 * dt; o.position.addScaledVector(q.fly.v, dt); o.rotation.x += dt * 9; if (q.fly.t >= .9) { q.fly = null; o.rotation.set(0, 0, NODE[n.i].v ? TAU / 4 : 0); } continue; }
      o.visible = !!n.clamp || !!live; if (!o.visible) continue; if (n.clamp || !f) o.position.set(...NODE[n.i].p); else o.position.copy(f.st || G.cur !== f ? f.pos : f.a()); const gap = n.clamp ? .06 + .16 * clamp(1 - n.clamp.life) : f.st ? .5 - .44 * f.p : .62 + .10 * Math.sin(now * 5); q.open = damp(q.open, gap, 14, dt); q.u.position.y = q.open; q.v.position.y = -q.open;
      if (n.clamp && this.on && !this.calm) { const d = o.position.distanceTo(p), a = .02 * Math.exp(-d * d * 4); o.position.x += Math.sin(now * 71) * a; o.position.y += Math.cos(now * 63) * a; }
    }
    this.cm.emissiveIntensity = .35 + .25 * Math.sin(now * 6);
  }
  crawl_() { // 泵壳切开以后，看得见盒子；关着火它不动
    const b = this.bug, f = this.shaker, now = this.G.now; b.visible = !!this.wake && !!f; if (!b.visible) return; const u = V(...NODE[UP].p), g = f.jaw_; b.position.copy(g || f.pos.clone().lerp(u, .3).setZ(u.z + .16)); b.rotation.set(0, 0, g ? .5 * Math.sin(now * 30) : .3); this.legs.forEach((l, i) => l.rotation.x = g ? .7 * Math.sin(now * 34 + i * 2.1) : 0);
  }
  flows(gd) { if (!this.on && this.burn < 1.6 && this.offs && Math.random() < gd * 26) this.G.fx.smoke(V(L.lip + rnd(-.1, .4), rnd(-.5, .5), .2), 1, .5, { a: .10, vx: rnd(.3, 1.2), vy: rnd(-.1, .1), vz: 0, w: .2, s0: .2, s1: rnd(.5, .9) }); if (this.calm || !this.on) return; const p = at_(this.w.x); if (Math.random() < gd * 26) this.G.fx.spark(p.clone().add(V(rnd(-.1, .1), rnd(-.1, .1), .15)), 1, 1.6, [3.4, 2.5, .6]); }
  sound(live) { A.loop('quake', live && this.on && !this.calm ? .30 + .5 * (this.ahead ? 0 : clamp(1 - this.way(this.w.d).far / 4)) : 0); }
  log() { const c = this.c, w = this.w; return `震${w.x.toFixed(1)}${w.d > 0 ? '→' : '←'} ${this.on ? '点' : '关'} 滑${c.left.toFixed(1)} 差${(c.win[0] - c.r).toFixed(1)} 夹${this.node.filter(n => n.clamp).map(n => n.i + ':' + n.clamp.life.toFixed(2))} 冻${this.ices}${this.shaker ? ' 盒' + this.shaker.st : ''}`; }
  gone() { if (this.shaker) this.G.body.bits.flap(this.shaker, 0); U.uWv.value.set(0, 0, 0, 0); }
}
const g_ring = (p, s, r, c) => { p.g.beginPath(); p.g.arc(s.x, s.y, r, 0, TAU); p.ink(3, c, .95); };
