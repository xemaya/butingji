// 第一场　抢在封塔前
// 点着火试车，才看得见哪里漏；关了火，金属上留着霜印，照着去修。试过的进度不倒退，漏着烧就慢，口子也越撑越大
// 三处漏三个样子：霜围一圈，接头松了，拧；水往下淌，管子断了，换；白汽一条线，裂了，焊。烧得久一点，才看得见下一处
// 试够以后，渡鸦锁死泄压阀，关了火管子还在鼓：松开同一路的备用接头，等鼓包消下去，再拧紧。最后自己点火升空
// 车队一直在往塔下开，右上角看得见它过了几个路口。车队先到，或者管子撑破，就输
import { V, TAU, clamp, rnd, damp, mesh, cvTex } from '../kit.js';
import { IW } from './tools.js';
import { Fault } from '../chain.js';
import { Ep, fit, any, THREE, A, brackets, line, word, fuse, keep, GO } from './ep.js';
import { chart, spot, RED } from './orbit.js';
import * as F from './faults.js';
import L from './layout.js';

const N = {
  need: 14, at: [14, 10, 5],          // 要试车几秒；还差几秒的时候露出下一处漏
  limit: [104, 74], roads: 6,         // 车队几秒开到塔下，路上分几段
  up: .95, down: 1.7, show: .42,      // 推力起来、落下多快；到几成漏点才喷
  slow: [.27, .10], floor: .22,       // 漏一处慢几成，口子大了再慢几成；再慢也有这么快
  wide: [4, 3], tear: [[.035, .10], [.045, .12]], // 喷几秒口子变大；小口子、大口子每秒撑坏多少，撑满就破
  print: [16, 7],                     // 霜印留几秒
  swell: [24, 16], sink: .17,         // 鼓包几秒撑破；放了气每秒消多少
};
const P3 = L => L.map(([x, y]) => V(x, y, .12));
// 上路、下路：从燃料箱出来，过泵，到能拧松的那个接头
const WAY = [P3([[-3.7, .90], [-2.6, .86], [-1.75, .86], [-1.18, 1.23], [-.83, 1.21], [-.56, .98], [-.24, .84], [.10, .86], [1.0, .87], [1.92, .86]]), P3([[-3.8, -.88], [-2.6, -.88], [-1.75, -.88], [-1.16, -1.26], [-.83, -1.23], [-.5, -1.0], [-.01, -.90]])];
const BULGE = [V(.86, .872, .0), V(-1.97, -.885, .0)], RB = .135;

// ---- 漏点：点着火才喷。kin 是借谁的机位和手势，look_ 是漏出来的样子 ----
const hide = (f, E, look, name) => Object.assign(f, { E, look_: look, name, label: name, mark: 0, expo: 0, big: 0 });
class Joint extends F.Leak { get kin() { return 'Leak'; } constructor(E, k) { super(k); hide(this, E, 'ring', L.fname[k] + '接头漏了'); this.steps = [{ ...this.steps[0], n: 1.6 }]; } born() { } jet() { return null; } fx() { } wider() { this.steps[0].n *= 1.6; } }
class Cut extends F.Tube {
  get kin() { return 'Tube'; } constructor(E, z) { super(z); hide(this, E, 'pour', L.zname[z] + '的管断了'); this.steps = this.steps.map(s => ({ ...s })); this.steps[2].n = 1.2; any(this.steps[0], E.G); } born() { } jet() { return null; } fx() { } wider() { this.steps[2].n *= 1.8; }
  upd(dt) { super.upd(dt); if (!this.st && !this.done) this.E.G.body.burnt(this.node, this.E.live(this) || this.E.G.cur === this); } // 没点火时看不出断在哪
}
class Crack extends F.Seam {
  get kin() { return 'Seam'; } constructor(E, z) { super(z); this.dark = 1; hide(this, E, 'thin', L.zname[z] + '裂了'); this.steps = this.steps.map(s => ({ ...s })); } born() { this.split(); } fx() { } wider() { this.steps[0].v *= .62; }
  upd(dt) { super.upd(dt); if (this.mesh) this.mesh.visible = this.E.live(this) || this.E.G.cur === this; }
}
const SAY = { ring: '霜围着一圈，是接头松了。', pour: '水往下淌，是管子断了。', thin: '白汽细细一条，是裂了缝。' };
// ---- 备用接头：拧松了放气，鼓包消了再拧回去 ----
class Vent extends Fault {
  get kin() { return 'Vent'; }
  constructor(E, k, open) { super({ E, k, z: +(k === 'H'), pr: 6, w: .6, label: open ? '接头还松着' : '', t: 1, pos: V(...L.flanges[k]), steps: [{ k: IW, m: 'turn', n: E.hard ? 1.8 : 1.4, dir: open ? 1 : -1, t: [2.4, 4, 8], h: open ? '顺时针，拧紧' : '逆时针，拧松' }] }); this.was = open; }
  get flow() { return this.done ? +!this.was : this.was ? 1 - this.p : this.p; } part() { return this.E.G.body.n['flange' + this.k]; } gone() { this.E.turned(this); }
}
// ---- 鼓包：自己不能动手，松开同一路的接头它就消下去 ----
class Bulge extends Fault { get kin() { return 'Bulge'; } constructor(E, z) { super({ E, z, pr: 20, w: 1.6, label: '管子鼓起来了', pos: BULGE[z].clone().add(V(0, 0, RB)), steps: [{ k: IW, m: 'turn', n: 1, h: '' }] }); this.o = BULGE[z]; } }

// 发动机横着画，朝左是上：越往右越亮，是落日那一头。远处是两排塔架和灯
const dusk = () => {
  const c = document.createElement('canvas'); c.width = 768; c.height = 384; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 768, 0); [[0, '#070d1a'], [.45, '#121b30'], [.66, '#222840'], [.80, '#43344a'], [.90, '#5e404c'], [1, '#6f4a4c']].forEach(([a, b]) => q.addColorStop(a, b)); g.fillStyle = q; g.fillRect(0, 0, 768, 384);
  let s = 41; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (const [y, w, x0] of [[58, 20, 470], [330, 26, 430]]) { g.strokeStyle = '#0a0e13'; g.lineWidth = 3; g.beginPath(); g.moveTo(700, y); g.lineTo(x0, y); g.moveTo(700, y + w); g.lineTo(x0, y + w); for (let x = 700, k = 0; x > x0; x -= w, k ^= 1) { g.moveTo(x, y + (k ? w : 0)); g.lineTo(x - w, y + (k ? 0 : w)); } g.stroke(); for (let x = 690; x > x0; x -= 46) { g.fillStyle = '#ffe2ae'; g.fillRect(x, y - 4, 4, 4); } g.fillStyle = '#ff4a30'; g.fillRect(x0 - 5, y + w / 2 - 3, 6, 6); }
  return cvTex(c, 1, true);
};
// 漏过的地方留的一块霜印，三种漏三种样子
const print = kind => {
  const c = document.createElement('canvas'), n = c.width = c.height = 160, g = c.getContext('2d'); g.lineCap = 'round'; g.translate(n / 2, n / 2); let s = kind.length * 77; const R = () => (s = s * 16807 % 2147483647) / 2147483647, W = a => `rgba(226,246,255,${a})`;
  if (kind === 'ring') for (let i = 0; i < 46; i++) { const a = i / 46 * TAU + R() * .1, r = 44 + R() * 30; g.strokeStyle = W(.25 + R() * .6); g.lineWidth = 2 + R() * 3; g.beginPath(); g.moveTo(Math.cos(a) * 26, Math.sin(a) * 26); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); g.stroke(); }
  if (kind === 'pour') { for (let i = 0; i < 22; i++) { const x = -34 + i * 3.2, l = 30 + R() * 44; g.strokeStyle = W(.3 + R() * .6); g.lineWidth = 3 + R() * 3; g.beginPath(); g.moveTo(x, -14 + R() * 6); g.lineTo(x + R() * 4 - 2, l); g.stroke(); } g.fillStyle = W(.85); g.beginPath(); g.ellipse(0, -14, 40, 13, 0, 0, TAU); g.fill(); }
  if (kind === 'thin') { for (let i = 0; i < 9; i++) { g.strokeStyle = W(.35 + R() * .5); g.lineWidth = 2 + R() * 2; const x = -7 + i * 1.8; g.beginPath(); g.moveTo(x * .3, 20); g.lineTo(x * 1.4, -50 - R() * 24); g.stroke(); } g.strokeStyle = W(.95); g.lineWidth = 5; g.beginPath(); g.moveTo(-40, 24); g.lineTo(-14, 14); g.lineTo(10, 26); g.lineTo(40, 15); g.stroke(); }
  return cvTex(c, 1, true);
};

export class Ep1 extends Ep {
  constructor(G, id) {
    super(G, id); const h = this.h = +this.hard; Object.assign(this, { keys: ['关火', '点火'], limit: N.limit[h], left: N.limit[h], need: N.need, on: false, P: 0, stage: 0, bad: 0, q: [0, 0], leaks: [], bulge: null, ran: false, wait: 5, more: '漏点小的时候就修，能更快', road: 0, reach: .28, idle: 0, lit: 0 });
    const s = this.s; s.T = [.12, .12, .12]; s.spd = [0, 0]; s.ice = [0, 0, 0]; s.fuel = 232; s.thrust = 0;
    this.back = mesh(new THREE.PlaneGeometry(56, 28), new THREE.MeshBasicMaterial({ map: dusk(), depthWrite: false, fog: false, toneMapped: false }), false); this.back.position.set(-7, 0, -13); this.back.renderOrder = -20; this.root.add(this.back);
    const two = Math.random() < .5, z = Math.random() < .5 ? 0 : 2; this.next_ = two ? [() => new Joint(this, 'K'), () => new Crack(this, z), () => new Cut(this, z ? 1 : 2)] : [() => new Cut(this, 2), () => new Joint(this, z ? 'K' : 'H'), () => new Crack(this, 0)]; // 头一处总在右边那头，三处三个样子
    this.vents = [new Vent(this, 'K', false), new Vent(this, 'H', false)];
    this.marks = {}; for (const k of ['ring', 'pour', 'thin']) { const m = this.marks[k] = mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: print(k), transparent: true, depthWrite: false, depthTest: false, opacity: 0 }), false); m.visible = false; m.renderOrder = 5; this.root.add(m); }
    this.bm = new THREE.MeshStandardMaterial({ color: 0xb06a4c, metalness: .9, roughness: .34, envMapIntensity: 1.5, emissive: 0xff5a1e, emissiveIntensity: 0 }); this.lump = mesh(new THREE.SphereGeometry(1, 32, 20), this.bm, false); this.lump.visible = false; this.root.add(this.lump);
  }

  // ================= 按顺序出什么事 =================
  *flow() {
    const G = this.G, H = G.hud;
    if (this.first('open')) { this.film = { name: '塔下', t: 0 }; yield .9; this.bot('山里来电：“这里是松岭村……”', 'alert'); yield 1.9; this.dark = 1; A.nz(.5, 2600, .7, .4, 300); yield .9; this.yell('他们来封塔了。', 'panic'); yield 1.4; this.yell('看看这老家伙还飞不飞得动。', 'alert', () => this.on); yield 1.5; this.film = null; G.ct = 1; G.flash = .2; yield .4; } else yield .5;
    this.ran = true; this.stage = 1;
    if (this.first('key')) { H.lesson({ text: '点「点火」，看这台发动机哪里漏', done: () => false }); yield () => this.on; H.les = null; }
    yield () => this.leaks.some(f => this.live(f)); yield .9; if (this.on && this.first('off')) this.yell('漏了！关了火，才能去修。', 'alert', () => !this.on);
    yield () => this.need <= 0;
    // 试够了：管子鼓起来，关了火也不停
    this.stage = 2; this.bulge = this.add(new Bulge(this, Math.random() < .5 ? 0 : 1)); this.yell('试够了，关火！', 'joy', () => !this.on); yield () => !this.on;
    G.go('all', .4); yield .5; this.stage = 3; this.wait_ = 0; this.bad = .38; this.first_ = this.first('vent'); A.choke(); A.alarm(); G.jolt(1.1); this.yell('泄压阀让渡鸦锁死了！', 'panic', () => !!G.cur); yield 1.7; if (this.q[this.bulge.z] > .5) this.yell('顺着这根管，松开备用接头。', 'alert', () => !!G.cur || this.q[this.bulge.z] < .5);
    yield () => this.bulge.ok; this.stage = 4; if (this.vents.some(v => v.was)) this.yell('消下去了，把接头拧紧。', 'alert', () => !!G.cur);
    yield () => !this.vents.some(v => v.was && !v.done || !v.was && v.done) && !this.open.length; yield .3; this.stage = 5; G.go('all', .5); A.clang(1.2); G.jolt(.5); this.yell('夹臂松开了，点火！', 'joy', () => this.on);
    yield () => this.on && this.P > .62; this.end = 'win';
  }

  // ================= 规则 =================
  live(f) { return !f.done && this.on && this.P >= N.show; } // 正喷着，看得见
  known(f) { return this.live(f) || f.found || f.mark > 0; } // 霜印还在，或者动过手，就认得
  get open() { return this.leaks.filter(f => !f.done); }
  get eff() { const o = this.open; return Math.max(N.floor, 1 - o.length * N.slow[0] - o.filter(f => f.big).length * N.slow[1]); } // 试车走得多快
  still() { return this.on && this.P > .1; } // 点着火，手上的活停在那里，关了火接着做
  press(on) { if (this.film) return false; if (on === this.on) return true; this.on = on; this.idle = 0; if (on) { A.ignite(); this.G.shake = Math.max(this.G.shake, 5); } else A.cut(); return true; }
  step(dt) {
    const G = this.G, s = this.s, h = this.h; if (!dt || !this.ran) return; const on = this.on, open = this.open, to = on ? this.stage > 2 && this.stage < 5 ? .5 : 1 - .10 * open.length : 0;
    this.P = this.P < to ? Math.min(to, this.P + dt * N.up) : Math.max(to, this.P - dt * N.down); this.lit = on ? this.lit + dt : 0; this.idle = G.cur || on ? 0 : this.idle + dt;
    s.thrust = this.P; for (let i = 0; i < 3; i++) s.T[i] = damp(s.T[i], .12 + [.24, .46, .34][i] * this.P, this.P > .1 ? .7 : .35, dt); s.spd[0] = s.spd[1] = damp(s.spd[0], this.P, 2.5, dt);
    // 试车：点着火才走，漏得越厉害走得越慢，关了火停在原处
    if (this.stage === 1) {
      if (on && this.P > N.show) { this.need = Math.max(open.length ? Math.min(1, this.need) : 0, this.need - dt * this.eff * Math.min(1, this.P / .85)); if (open.length && this.need <= 1 && !this.nag) { this.nag = 1; this.yell('还漏着，最后一秒过不去。', 'alert', () => !this.on); } } // 漏着就试不完：鼓包和漏点不会一起来
      if (on && this.P > N.show && this.next_.length && this.need <= N.at[this.leaks.length]) { const f = this.add(this.next_.shift()()); this.leaks.push(f); A.burst(); G.jolt(.5); }
      for (const f of this.leaks) {
        const v = this.live(f); if (f.done) { if (!f.paid) { f.paid = 1; this.bad *= .4; } continue; } f.mark = v ? N.print[h] : Math.max(0, f.mark - (G.cur === f ? 0 : dt)); if (G.cur === f && G.fl >= 1) f.found = 1;
        if (v) { f.expo += dt; this.bad += dt * N.tear[h][f.big]; if (f.expo > N.wide[h] && !f.big && !f.st) { f.big = 1; f.wider(); G.note('口子变大了', f.hole(), 0); A.creak(1); } } else if (!on && f.mark > 0 && !G.cur && this.idle > .5 && !(G.hud.sayT > 0) && this.first('k-' + f.look_)) this.yell(SAY[f.look_], 'alert', () => !!G.cur || this.on);
      }
      if (this.bad > .58 && on && !this.cry) { this.cry = 1; A.alarm(); this.yell('管子要撑破了，关火！', 'panic', () => !this.on); } if (this.bad < .4) this.cry = 0;
      if (this.bad >= 1) return this.blow(open.find(f => f.big) || open[0]);
    }
    // 鼓包：同一路放了气才消
    const b = this.bulge; for (const i of [0, 1]) { const o = this.vents[i].flow; this.q[i] = damp(this.q[i], b ? i === b.z && !b.ok ? o > .5 ? .1 : 1 : .3 : this.P, 5, dt); } s.ice[0] = s.ice[2] = .7 * Math.min(1, this.q[0]); s.ice[1] = .7 * Math.min(1, this.q[1]);
    if (b && !b.ok) {
      const up = this.q[b.z] > .5; this.wait_ += dt; this.bad = clamp(this.bad + (up ? dt / N.swell[h] * (on && this.stage > 2 ? 3 : this.stage < 3 ? .3 : 1) : -dt * N.sink)); if (this.bad >= 1) return this.blow(b); if (up && (this.bt = (this.bt || 0) - dt) < 0) { this.bt = 1.1 - .8 * this.bad; A.creak(this.bad); if (this.bad > .6) A.beep(); G.shake = Math.max(G.shake, 5 * this.bad); }
      if (!up && this.bad <= .02 && this.stage === 3) { b.ok = b.dead = true; A.seat(); }
    } else if (this.stage === 1 && !on) this.bad = Math.max(0, this.bad - dt * .012);
    // 车队：一直在走。过一个路口响一声，只剩两个、一个的时候才喊
    this.left = Math.max(0, this.left - dt); const k = Math.floor((1 - this.left / this.limit) * N.roads); if (k > this.road && this.left > 0) { this.road = k; this.ping = 1.2; A.tn(660, .09, .12, 'square', 520); const n = N.roads - k; if (n < 3) A.alarm(); if (n < 3 && !G.cur && !(G.hud.sayT > 0)) this.yell(n > 1 ? '车队还有两个路口！' : '车队过最后一个路口了！', 'panic', () => !!G.cur || G.sayT > 2); } this.ping = Math.max(0, (this.ping || 0) - dt);
    if (this.left <= 0) { this.end = '车队先到了塔下'; this.late = 1; }
    const done = 1 - this.need / N.need, aim = this.stage > 4 ? .80 : .12 + (.16 + .46 * done) * (1 - .22 * open.length) * (b && !b.ok ? .75 : 1); this.reach = damp(this.reach, aim, 3, dt);
    this.score = clamp((this.left - 3) / (this.hard ? 26 : 56)); this.tail = `车队还差 ${Math.ceil(this.left)} 秒`;
  }
  blow(f) { const p = f ? f.hole() : V(1, -.9, .2), X = this.G.fx; X.fire(p, 20, 1.6); X.steam(p, 40, { s1: 1.2, a: .4, life: 1 }); this.G.shake = 30; A.burst(); this.end = '管子撑破了'; }
  turned(v) { const G = this.G, b = this.bulge; if (G.state !== 'play') return; const i = v.z; if (!v.was) { A.burst(); G.note(b && b.z === i ? '放气了' : '鼓的不是这一路', v.pos, b && b.z === i ? 3 : 1); } else A.clang(.6); G.later(.05, () => { if (G.ep === this) this.vents[i] = new Vent(this, v.k, !v.was); }); }
  acts() { return this.stage === 3 || this.stage === 4 ? this.vents : []; }
  shown(f) { return this.leaks.includes(f) ? this.known(f) : f !== this.bulge; }
  deny(f) { const b = this.bulge; if (f === b) return '松开备用接头，它就消了'; if (b && !b.ok && f.was && f.z === b.z) return '等鼓包消下去'; return ''; }
  hide(f) { if (f === this.bulge) return '顺着这根管，松开备用接头。'; return this.leaks.includes(f) && !this.known(f) ? '短点一次火，再看一眼漏在哪。' : ''; }
  miss(x, y) { const G = this.G; if (this.stage !== 1 || G.tool < 0 || !this.open.length) return false; G.note('这里没漏', G.wld(x, y, 7), 1); A.click(.6); return true; }
  get hint() { return this.wait_ > (this.first_ ? 3 : 6); }
  top() { // 眼下最该动手的：漏点听轻重的；鼓包以后先松开同一路，再等，再拧紧
    if (this.stage < 3) return undefined; const b = this.bulge, w = this.vents[b.z]; if (b.ok) return this.vents.find(v => v.was && !v.done) || undefined; if (this.q[b.z] < .5) return null; return this.hint && !w.was && !w.done ? w : null; // 先让人自己顺着管子认，几秒还没动再指
  }
  flame() { return this.G.state === 'win' ? 1 : this.on ? .3 + .7 * this.P : 0; }

  // ================= 给界面 =================
  get gauge() { return this.stage < 3 ? { v: Math.ceil(this.need), name: '试车还差', unit: '秒', bar: 1 - this.need / N.need, low: false } : { v: Math.ceil(this.left), name: '车队还有', unit: '秒', bar: this.left / this.limit, low: this.left < 15 }; }
  get avoid() { const b = this.bulge; return b && !b.ok && this.G.view === 'all' ? [b] : []; }
  eye(v) { // 屏幕够高就把八处坏处一起放大、挪到中间，最右边那根断管不贴边；矮屏用原来的
    const h = this.G.hud, id = h.box && h.box.id; if (!id || v !== 'all' || h.H < 330) return null; if (this.eid !== id) { this.eid = id; const b = h.box; /* 唐工说话的那一条也空出来 */ this.ea = { ...fit({ box: { ...b, solid: [...b.solid, { l: 0, r: 190, t: b.solid[5].t - 46, b: h.H }] } }, [[1.92, .86, 0, .16], [1, -.91, 0, .10], [.43, -.01, 0, .53], [-.01, -.90, 0, .18], [.86, .87, 0, .15], [2.96, -.88, 0, .46], [2.17, .03, 0, .64], [-1.97, -.89, 0, .15]], [.3, 0], 27), look: [.3, 0, 0] }; } return this.ea;
  }
  get goal() { const n = this.open.length; if (this.stage > 4) return '点火升空'; if (this.stage === 4) return this.vents.some(v => v.was) ? '拧紧接头' : '修好漏点'; if (this.stage === 3) return this.q[this.bulge.z] > .5 ? '松开备用接头' : '等鼓包消下去'; if (this.stage === 2) return '关火'; return n ? this.on ? '看清漏点再关火' : '修好漏点' : this.leaks.length ? this.on ? '继续试车' : '接着试车' : '点火试车'; }
  get progress() { return this.pm = Math.max(this.pm || 0, clamp([0, .70 * (1 - this.need / N.need), .72, .76, .88, .95][this.stage])); }
  act() { // 键旁边的小字只说看得见的情形，不催
    const n = this.open.length, g = this.G.cur; return { v: this.P, line: null, want: false, on: this.on, busy: '', even: !(this.on && (this.bad > .5 || this.stage === 2)), advice: this.film || g ? '' : this.stage === 5 ? this.on ? '' : '能飞了' : this.stage === 2 && this.on ? '试够了' : this.stage === 1 ? this.on ? n && this.lit > 2.2 ? this.bad > .5 ? '要破了' : '在漏' : '' : !n && this.idle > .8 ? '能接着试' : '' : '' };
  }
  get mini() { // 还没起飞：画的是预计的发射路径。地上那一串灯是车队，短杠是路口
    const t = this.G.now, k = 1 - this.left / this.limit, X = v => .97 - .74 * v; return chart({
      now: t, x: .12, h: 0, r: this.reach, win: [.60, .88],
      under: g => { g.strokeStyle = '#9fb0aa'; g.lineWidth = 2; for (let i = 1; i < N.roads; i++) { const a = spot(X(i / N.roads), -.10), b = spot(X(i / N.roads), .07); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); } const p = spot(.12, 0); g.strokeStyle = '#c9d3cf'; g.lineWidth = 2; g.beginPath(); g.moveTo(p[0] - 7, p[1] + 3); g.lineTo(p[0] - 7, p[1] - 17); g.stroke(); },
      extra: g => { const hot = this.left < 18 || this.ping > 0; for (let i = 0; i < 4; i++) { if (i && k - i * .055 < 0) continue; const [x, y] = spot(X(k - i * .055), .03); g.beginPath(); g.arc(x, y, i ? 2.4 : 3.6, 0, TAU); g.fillStyle = hot && Math.sin(t * 10) > -.2 ? RED : '#ffb45a'; g.fill(); g.lineWidth = 1.2; g.strokeStyle = '#0c1413'; g.stroke(); } },
    });
  }
  draw(p) { // 盖在画面上：快撑破的漏点一圈红弧；鼓包以后，把鼓包和同一路的接头连起来
    const G = this.G; this.pointer(p); this.ring(!this.hard && this.stage === 5 && !this.on); if (G.cur || G.view !== 'all') return; keep(p); if (this.stage === 1 && this.bad > .4) { const f = this.open.find(f => f.big && this.live(f)); if (f) { const s = G.scr(f.hole()); fuse(p, s.x, s.y, 32, 1 - this.bad); } } if (this.stage === 3 || this.stage === 4) this.ways(p); p.g.restore();
  }
  ways(p) {
    const G = this.G, b = this.bulge, now = G.now, up = this.q[b.z] > .5; if (!b.ok) { const W = WAY[b.z].map(v => G.scr(v)); if (!this.hard) { line(p, W, '#0c1413', .5, 9); line(p, W, up ? '#ff8a4a' : GO, .95, 4.5, [13, 11], -now * (up ? 70 : 25)); } const s = G.scr(b.pos); fuse(p, s.x, s.y, 30, 1 - this.bad, up); }
    for (const v of this.vents) { if (v.done || !v.was && (b.ok || v.z !== b.z && !up)) continue; const s = G.scr(v.pos), want = b.ok ? v.was : up && v.z === b.z && !v.was, sure = !this.hard && want && (v.was || this.hint); brackets(p, s.x, s.y, 19 + (sure ? 1.8 * Math.sin(now * 6) : 0), sure ? GO : '#ece8d6'); if (sure) word(p, s.x, s.y - 33, v.was ? '拧紧' : '松开', GO); }
  }
  // 漏的样子：散开一圈、往下淌一大股、一条细线
  flows(gd) {
    const X = this.G.fx; for (const f of this.leaks) {
      if (!this.live(f)) continue; const p = f.hole(), z = .7 + .5 * f.big, n = Math.random() < gd * 60 ? 1 : 0;
      if (f.look_ === 'ring') for (let i = 0; i < 2 * n + 1; i++) { const a = rnd(TAU), v = rnd(2.2, 3.4) * z; X.steam(p, 1, { x: p.x + Math.cos(a) * .12, y: p.y + Math.sin(a) * .12, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: rnd(.1, .5), s0: .05, s1: rnd(.22, .38), life: rnd(.22, .38), a: .40, c: [.80, .94, 1.0] }); }
      else if (f.look_ === 'pour') for (let i = 0; i < 2 * n + 1; i++) X.steam(p, 1, { x: p.x + rnd(-.16, .16), y: p.y - .03, vx: rnd(-.25, .25), vy: rnd(-2.6, -1.6) * z, vz: rnd(.1, .5), s0: .10, s1: rnd(.30, .55) * z, life: rnd(.35, .60), a: .40, c: [.42, .70, .95] });
      else for (let i = 0; i < 2 * n + 1; i++) { const q = f.mid(rnd(.2, .8)); X.steam(q, 1, { vx: rnd(-.12, .12), vy: rnd(3.2, 4.8) * z, vz: rnd(.1, .3), s0: .025, s1: rnd(.08, .15) * z, life: rnd(.22, .36), a: .62, c: [.92, 1.02, 1.1] }); }
    }
    if (this.bulge && !this.bulge.ok) for (const v of this.vents) { const w = v.flow; if (w > .1 && Math.random() < gd * 90 * w) { const a = rnd(TAU), u = rnd(2, 3.6); X.steam(v.pos, 1, { vx: Math.cos(a) * u, vy: Math.sin(a) * u + .4, vz: rnd(.2, .8), s0: .06, s1: rnd(.3, .5), life: rnd(.25, .45), a: .34 * w, c: [.80, .94, 1.0] }); } }
  }
  get hiss() { return this.leaks.reduce((a, f) => a + (this.live(f) ? .45 + .3 * f.big : 0), 0) + (this.bulge && !this.bulge.ok ? this.vents.reduce((a, v) => a + v.flow * .8, 0) : 0); }
  sound(live) { A.loop('gas', live && this.bulge && !this.bulge.ok && this.q[this.bulge.z] > .5 ? .5 * this.bad : 0); }
  get needle() { return this.P; }
  get far() { return this.G.state === 'win' ? { lamp: 1, convoy: .93 } : { lamp: this.dark ? 0 : 1, convoy: this.late ? 1 : .22 + .10 * (this.film ? this.film.t : 0) }; } // 外景里：山那边的灯、山路上的车灯，见 ascent.js
  frame() { // 霜印、鼓包
    const G = this.G; this.back.visible = !this.film; G.body.sky.visible = false; for (const k in this.marks) this.marks[k].visible = false; for (const f of this.leaks) { const m = this.marks[f.look_]; if (f.done || this.live(f) || f.mark <= 0 || G.cur === f) continue; m.visible = true; m.position.copy(f.pos || f.mid()); m.position.z += .25; m.quaternion.copy(G.cam.quaternion); m.scale.setScalar(.95); m.material.opacity = .95 * Math.min(1, f.mark / 4); }
    const b = this.bulge; this.lump.visible = !!b && !b.ok; if (this.lump.visible) { const k = this.bad, w = 1 + .05 * k * Math.sin(G.now * (18 + 20 * k)); this.lump.position.copy(b.o); this.lump.scale.set(.20 + .13 * k, (RB - .015 + .13 * k) * w, (RB - .01 + .13 * k) * w); this.bm.emissiveIntensity = this.q[b.z] > .5 ? .25 + 1.6 * k * (.6 + .4 * Math.sin(G.now * 9)) : 0; this.bm.color.setHex(b.z ? 0x9aa3a6 : 0xb06a4c); }
    for (const v of this.vents) { const n = v.part(); if (n && (this.bulge || v.flow)) { const w = v.flow; n.position.copy(n.userData.p0).add(V(.05 * w, 0, .07 * w)); } }
  }
  after(dt, t) { if (this.G.state === 'win') this.film = { name: '离架', t: this.film ? this.film.t + dt : .1 }; else if (this.late && t > .5) this.film = { name: '塔下', t: 3 }; }
  log() { return `段${this.stage} 差${this.need.toFixed(1)} 推${this.P.toFixed(2)}${this.on ? '开' : '关'} 车${this.left.toFixed(0)} 撑${this.bad.toFixed(2)} ${this.leaks.map(f => (f.done ? '好' : f.big ? '大' : '小')).join('')}`; } // 测试时看的
  gone() { const n = this.G.body.n; this.G.body.sky.visible = true; for (const k of ['flangeK', 'flangeH']) n[k].position.copy(n[k].userData.p0); }
}
