// 第一场　抢在封塔前
// 加着压才看得见哪里漏，加着压又咬不住；泄了压漏点就不见了，凭记忆去修。漏没修好，气压上不去，所以要看三轮
// 然后管子里塞着东西，气压上不去：憋足再一松，一下冲一节，三下冲出去。这一段只用左下角的键
// 最后一次加压，渡鸦锁死了泄压阀，一根管子鼓起来：自己拧松同一路的好接头放气，补好管子，再拧回去
import { V, TAU, clamp, rnd, damp, mesh, grp, box, at, cvTex } from '../kit.js';
import { IW, GR, TO } from './tools.js';
import { Fault, Weld, WELD } from '../chain.js';
import { grip } from './bite.js';
import { Ep, fit, any, THREE, A, brackets, line, word, fuse, keep, GO } from './ep.js';
import * as F from './faults.js';
import L from './layout.js';

const N = { limit: [118, 74], stick: .72, puff: .62, cap: [.50, .76], show: [.18, .60], full: .90, up: .39, down: 1.5, shy: .12, print: [5, 3], wide: 4, hold: 3, rush: [24, 18], next: 12, cut: 12, swell: [17, 12], joint: { K: 0, H: 1 } };
const P3 = L => L.map(([x, y]) => V(x, y, .12));
// 上路、下路：从燃料箱出来，过泵，到能拧松的那个接头
const WAY = [P3([[-3.7, .90], [-2.6, .86], [-1.75, .86], [-1.18, 1.23], [-.83, 1.21], [-.56, .98], [-.24, .84], [.10, .86], [1.0, .87], [1.92, .86]]), P3([[-3.8, -.88], [-2.6, -.88], [-1.75, -.88], [-1.16, -1.26], [-.83, -1.23], [-.5, -1.0], [-.01, -.90]])];
// 塞着的东西一节一节往外走，停在这几处，最后一处是飞出去
const EXIT = P3([[-.56, .96], [.34, .86], [1.2, .87], [2.75, 1.05]]); // 走上路：下路那个弯会被工具栏挡住
const BULGE = [V(.86, .872, .0), V(-1.97, -.885, .0)], LINE = ['上面', '下面'];

// ---- 藏着的漏：气压到了才喷。kin 是借谁的机位和手势 ----
const hide = (f, E, lay, look, name) => Object.assign(f, { E, lay, look_: look, name, mark: 0, expo: 0, big: 0 });
class Joint extends F.Leak { get kin() { return 'Leak'; } constructor(E, k, lay = 0) { super(k); hide(this, E, lay, 'ring', L.fname[k] + '接头漏了'); this.steps = [{ ...this.steps[0] }]; } born() { } jet() { return null; } fx() { } wider() { this.steps[0].n *= 1.6; } }
class Cut extends F.Tube {
  get kin() { return 'Tube'; } constructor(E, z) { super(z); hide(this, E, 0, 'pour', L.zname[z] + '的管断了'); this.steps = this.steps.map(s => ({ ...s })); any(this.steps[0], E.G); } born() { } jet() { return null; } fx() { } wider() { this.steps[2].n *= 1.6; }
  upd(dt) { super.upd(dt); if (!this.st && !this.done) this.E.G.body.burnt(this.node, this.E.live(this) || this.E.G.cur === this); } // 没加压时看不出断在哪
}
class Crack extends F.Seam {
  get kin() { return 'Seam'; } constructor(E, z) { super(z); this.dark = 1; hide(this, E, 1, 'thin', L.zname[z] + '裂了'); this.steps = this.steps.map(s => ({ ...s })); } born() { this.split(); } fx() { } wider() { this.steps[0].v *= .65; }
  upd(dt) { super.upd(dt); if (this.mesh) this.mesh.visible = this.E.live(this) || this.E.G.cur === this; }
}
// ---- 好接头：拧松了放气，拧回去接着憋 ----
class Vent extends Fault {
  get kin() { return 'Vent'; }
  constructor(E, k, open) { super({ E, k, z: N.joint[k], pr: 6, w: .6, label: open ? '接头还松着' : '', t: 1, pos: V(...L.flanges[k]), steps: [{ k: IW, m: 'turn', n: E.hard ? 2 : 1.5, dir: open ? 1 : -1, t: [2.4, 4, 8], h: open ? '顺时针，拧紧' : '逆时针，拧松' }] }); this.was = open; }
  get flow() { return this.done ? +!this.was : this.was ? 1 - this.p : this.p; } part() { return this.E.G.body.n['flange' + this.k]; } gone() { this.E.turned(this); }
}
// ---- 鼓包：同一路放了气才盖得住 ----
const RIM = [[-.19, -.055], [-.19, .06], [0, .075], [.19, .06], [.19, -.055]], RB = .135, on = (o, x, y) => V(o.x + x, o.y + y, Math.sqrt(Math.max(.001, RB * RB - y * y)) + o.z + .02);
class Bulge extends Weld {
  get kin() { return 'Bulge'; }
  constructor(E, z) { const o = BULGE[z]; super({ E, z, pr: 20, w: 1.6, label: LINE[z] + '鼓包了', pos: on(o, 0, 0), off: V(.62, z ? .20 : -.20, .30), steps: [{ k: GR, m: 'fit', want: 'patch', h: '拖回去盖上' }, { ...WELD, v: 21, h: '沿着板边焊，别快' }] }, RIM.map(([x, y]) => on(o, x, y)), 1, .02); this.o = o; }
  get want() { return this.E.q[this.z] < .5 ? this.s && this.s.want || null : null; } // 放了气才递钢板
  a() { return this.st ? super.a() : Fault.prototype.a.call(this); } hole() { return this.st ? super.hole() : this.pos.clone(); } split() { }
  put(p) { if (this.st) return; const m = this.E.plate; m.visible = !!p; if (p) m.position.copy(p).z -= RB; }
  left(i) { if (!i) { const m = this.E.plate; m.visible = true; m.position.copy(this.o); A.clang(.8); } } gone() { }
}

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
    super(G, id); const h = +this.hard; Object.assign(this, { keys: ['泄压', '加压'], limit: N.limit[h], left: N.limit[h], on: false, P: 0, max: 0, lock: false, stage: 0, look: 0, bad: 0, held: 0, q: [0, 0], leaks: [], bulge: null, need: 0, ran: false, wait: 4.4, more: '再快些' });
    const s = this.s; s.T = [.12, .12, .12]; s.spd = [0, 0]; s.ice = [0, 0, 0]; s.fuel = 232; s.thrust = 0;
    this.back = mesh(new THREE.PlaneGeometry(56, 28), new THREE.MeshBasicMaterial({ map: dusk(), depthWrite: false, fog: false, toneMapped: false }), false); this.back.position.set(-7, 0, -13); this.back.renderOrder = -20; this.root.add(this.back);
    this.vents = [new Vent(this, 'K', false), new Vent(this, 'H', false)];
    this.marks = {}; for (const k of ['ring', 'pour', 'thin']) { const m = this.marks[k] = mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: print(k), transparent: true, depthWrite: false, depthTest: false, opacity: 0 }), false); m.visible = false; m.renderOrder = 5; this.root.add(m); }
    // 鼓包和补上去的钢板
    const st = new THREE.MeshStandardMaterial({ color: 0x9aa3a6, metalness: 1, roughness: .34, envMapIntensity: 1.5 }); this.bm = new THREE.MeshStandardMaterial({ color: 0xb06a4c, metalness: .9, roughness: .34, envMapIntensity: 1.5, emissive: 0xff5a1e, emissiveIntensity: 0 });
    this.lump = mesh(new THREE.SphereGeometry(1, 32, 20), this.bm, false); this.lump.visible = false; const g = new THREE.CylinderGeometry(RB + .012, RB + .012, .42, 24, 1, true, -1.0, 2.0); g.rotateZ(TAU / 4); st.side = THREE.DoubleSide; this.plate = mesh(g, st, false); this.plate.visible = false; this.wad = grp(mesh(box(.26, .17, .17, .03), new THREE.MeshStandardMaterial({ color: 0x14181b, metalness: .5, roughness: .45 }), false), mesh(at(box(.05, .18, .18, .01), 0, 0, 0), new THREE.MeshStandardMaterial({ color: 0x5a1208, emissive: 0xff3a18, emissiveIntensity: 1.6 }), false)); this.wad.visible = false; this.root.add(this.lump, this.plate, this.wad);
  }

  // ================= 按顺序出什么事 =================
  *flow() {
    const G = this.G, H = G.hud, two = Math.random() < .5, z2 = two ? 2 : 0;
    this.film = { name: '塔下', t: 0 }; yield .5; this.bot('唐工，他们要封发射台了！', 'alert'); yield 2.3; this.yell('山里还在等救援。得把电台送上去！', 'alert', () => this.on); yield 1.6; this.film = null; G.ct = 1; G.flash = .25; yield .5; this.ran = true;
    // 一、大漏：一处接头，一处断管，一上一下，离得远
    this.goal_ = '找出漏点'; const make = () => { this.leaks = [this.add(new Joint(this, two ? 'H' : 'K')), this.add(new Cut(this, two ? 2 : 1))]; A.burst(); };
    if (this.first('key')) H.lesson({ text: '点「加压」，找冒气的地方', done: () => this.look > 2.4, after: '记住哪儿漏，点「泄压」才能修' }); else this.say('加压看漏，泄压再修。', 'alert', () => this.on);
    yield () => this.P > N.show[0]; make(); this.stage = 1; yield () => !this.on; this.goal_ = '修好漏点';
    yield () => this.leaks.every(f => f.done); this.yell('好好的接头，怎么全松了？', 'panic', () => this.on); // 修完才喊：左手时这句话的框正好压在右下那根断管上
    // 二、小漏：气压高了才喷
    this.stage = 2; this.goal_ = '再加压看'; yield 2.4; if (!this.on) this.say('再加压，看还漏不漏。', 'alert', () => this.on);
    yield () => this.P > N.show[1]; this.leaks = [this.add(new Crack(this, z2)), this.add(new Joint(this, two ? 'K' : 'H', 1))]; A.burst(); G.jolt(.6); this.goal_ = '修好漏点'; yield () => this.leaks.every(f => f.done);
    // 三、管子里塞着东西：憋足，一松，冲一节
    this.stage = 3; this.goal_ = '加满气压'; const z = Math.random() < .5 ? 0 : 1, k = this.plug = { n: 0, x: 0, ready: true, show: 0, out: 0 }; yield .5; if (!this.on) this.say('这回加满！', 'alert', () => this.on);
    yield () => this.P > N.stick - .03; k.show = 1; A.choke(); G.jolt(.8); this.goal_ = '冲掉堵塞'; this.yell('管子堵了！圈满时点「泄压」。', 'alert', () => k.n > 0);
    yield () => k.n >= 3; yield () => k.x >= 2.98; this.plug = null; this.goal_ = '加满气压';
    // 四、压满，阀锁死，管子鼓包
    yield () => this.P > N.full - .06; this.lock = true; G.go('all', .4); G.jolt(1.2); A.choke(); A.alarm(); this.bulge = this.add(new Bulge(this, z)); this.stage = 4; this.goal_ = '拧松放气'; this.wait_ = 0; this.first_ = this.first('vent');
    this.yell('泄压阀让渡鸦锁死了！', 'panic', () => !!G.cur); yield 1.9; this.yell(`拧松${LINE[this.bulge.z]}的接头，先把气放掉！`, 'alert', () => !!G.cur);
    yield () => this.q[this.bulge.z] < .5; this.goal_ = '补好鼓包'; this.say('不喷了，拿钢板盖住破口。', 'alert', () => this.bulge.st > 0 || !!G.held); yield () => this.bulge.done;
    this.stage = 5; this.goal_ = '拧紧接头'; if (this.vents.some(v => v.was || v.done)) this.yell('把接头拧紧！', 'alert', () => !!G.cur); yield () => this.held >= N.hold; this.yell('稳住了！我来点火。', 'joy'); yield .5; this.end = 'win';
  }

  // ================= 规则 =================
  live(f) { return !f.done && this.P >= N.show[f.lay]; } // 正喷着，看得见
  known(f) { return this.live(f) || f.found; } // 咬过一次就算找到了，泄了压也还认得
  get opened() { return this.vents.map(v => v.flow); }
  get cap() { const o = this.opened; if (this.lock) return o[0] > .15 || o[1] > .15 ? .42 : 1; return this.leaks.some(f => !f.done) ? N.cap[this.leaks[0].lay] : this.plug ? N.stick : 1; }
  press(on) { if (this.lock || this.film) return false; if (on === this.on) return true; this.on = on; A.valve(on); this.G.shake = Math.max(this.G.shake, 3); if (on && this.G.cur) this.G.go('all', .35); if (!on && this.plug && this.plug.show) this.puff(); return true; }
  // 一松：憋足了就冲走一节，没憋足就不动
  puff() {
    const k = this.plug, G = this.G, p = this.spot(k.x); if (k.n >= 3 || !k.ready) return; if (this.P < N.puff) { this.tag('圈没满，再加压', p, 1); A.slip(); return; }
    k.ready = false; k.n++; A.burst(); G.jolt(.6); G.fx.steam(p, 16, { s1: .7, a: .34 }); this.tag(['', '通了一截，再冲两次', '还差一下', '冲出去了！'][k.n], p, k.n > 2 ? 4 : 3);
  }
  get plugged() { const k = this.plug; return !!k && !!k.show && k.n < 3; }
  spot(x) { const W = EXIT, i = Math.min(2, Math.floor(x)); return W[i].clone().lerp(W[i + 1], x - i); }
  step(dt) {
    const G = this.G, s = this.s; if (!dt) return; const cap = this.cap, on = this.on || this.lock, to = on ? cap : 0, o = this.opened;
    this.P = this.P < to ? Math.min(to, this.P + dt * (this.lock ? .30 : N.up) * (this.P < .5 ? 1.25 : 1)) : Math.max(to, this.P - dt * (on ? .7 : N.down)); this.max = Math.max(this.max, this.P); this.look = this.P > N.show[0] + .1 ? this.look + dt : this.look;
    for (const i of [0, 1]) this.q[i] = damp(this.q[i], this.P * (this.lock ? o[i] > .5 ? .5 : o[1 - i] > .5 ? 1.9 : 1 : 1), 5, dt); // 每一路里的压力：拧松哪一路，哪一路才松下来
    s.ice[0] = s.ice[2] = .75 * Math.min(1, this.q[0]); s.ice[1] = .75 * Math.min(1, this.q[1]);
    const k = this.plug; if (k) { if (this.P < .18) k.ready = true; k.x = Math.min(k.n, k.x + dt * (k.n > 2 ? 2.2 : 3.4)); }
    // 塞住的这一段只有键管用。按到别处，手指一落下就指到键上，不等抬手
    if (this.plugged && grip.touch && G.hud.p.free) { if (!this.pd) { this.pd = 1; this.point(G.hud.p.x, G.hud.p.y, this.on ? '点「泄压」冲开它' : '点「加压」，等圈满'); } } else this.pd = 0; this.ring(this.plugged && !this.hard && (this.on ? this.P >= N.puff : this.P < .18));
    // 加着压，咬着的工具被喷开
    if (!this.lock && this.P > N.shy && grip.t && this.leaks.includes(grip.t)) { const f = grip.t; G.go('all', .35); G.note('喷开了', f.hole(), 1); A.slip(); }
    for (const f of this.leaks) { const v = this.live(f); if (G.cur === f && G.fl >= 1) f.found = 1; f.mark = v ? 1 : Math.max(0, f.mark - dt / N.print[+this.hard]); if (v && !G.hud.les && (f.expo += dt) > N.wide && !f.big) { f.big = 1; f.wider(); G.note('口子变大了', f.hole(), 0); A.creak(1); } f.label = v || f.found ? f.name : `还有${['', '一', '两'][this.leaks.filter(q => !q.done).length]}处漏`; }
    const b = this.bulge; if (b && !b.done) { const q = this.q[b.z], hot = q > .5; this.bad = clamp(this.bad + (hot ? dt / N.swell[+this.hard] * (b.st ? .7 : 1) : -dt * .10), hot ? 0 : Math.min(this.bad, .25)); if (this.bad >= 1) { G.fx.fire(b.o, 20, 1.6); G.fx.steam(b.o, 40, { s1: 1.2, a: .4, life: 1 }); G.shake = 30; A.burst(); this.end = '管子爆了'; return; } this.wait_ += dt; if (hot && (this.bt = (this.bt || 0) - dt) < 0) { this.bt = lerp3(1.1, .28, this.bad); A.creak(this.bad); if (this.bad > .6) A.beep(); G.shake = Math.max(G.shake, 5 * this.bad); } }
    if (this.stage === 5) { this.held = this.P >= N.full ? this.held + dt : 0; if (this.held && !this.hs) { this.hs = 1; A.prime(); } }
    if (this.ran && this.stage < 6) { const l0 = this.left; this.left = Math.max(0, this.left - dt); if (l0 > 20 && this.left <= 20) A.alarm(); /* 只响、只变红，不再出一句话 */ if (this.left <= 0) this.end = '封塔了，没赶上'; }
    this.score = clamp((this.left - 3) / (this.hard ? 14 : 34)); this.tail = `还剩 ${Math.ceil(this.left)} 秒`; if (this.ran && !this.end) this.rush(dt);
  }
  // 一直没进展，渡鸦的人就上塔来封。先喊一声，再把封塔时间往前提，左上角的数真的少一截
  rush(dt) {
    const h = +this.hard, k = this.plug, q = this.stage * 9 + 3 * Math.min(1, this.max / .6) + this.leaks.reduce((a, f) => a + (f.done ? 4 : (f.st || 0) + (f.found ? .5 : 0)), 0) + (k ? k.n : 0) + (this.bulge ? (this.bulge.st || 0) + (this.bulge.done ? 3 : 0) : 0) + this.vents.reduce((a, v) => a + (v.was || v.done ? 1 : 0), 0) + (this.stage === 5 ? this.held : 0);
    if (q !== this.q0) { if (q > (this.qm ?? -1)) { this.qm = q; this.idle_ = 0; } this.q0 = q; } const o = this.idle_ || 0, t = N.rush[h]; this.idle_ = o + dt; if (this.left < 8) return;
    if (o < t - 6 && this.idle_ >= t - 6) { A.alarm(); const go = this.flip(); this.yell('渡鸦的人上塔了，快！', 'panic', () => this.idle_ < 1 || go() || !!this.G.cur); }
    if (this.idle_ >= t) { this.idle_ -= N.next; this.left = Math.max(1, this.left - N.cut); A.alarm(); A.clang(1.2); this.G.jolt(.7); this.G.flash = .2; const go = this.flip(); this.yell('封塔提前了！', 'panic', () => go() || !!this.G.cur); }
  }
  turned(v) { const G = this.G; if (G.state !== 'play') return; const i = v.z; if (!v.was) { A.burst(); G.note('放气了', v.pos, 3); } else A.clang(.6); G.later(.05, () => { if (G.ep === this) this.vents[i] = new Vent(this, v.k, !v.was); }); }
  acts() { return this.lock ? this.vents : []; }
  shown(f) { return this.leaks.includes(f) ? this.known(f) : f === this.bulge ? this.q[f.z] < .5 : true; }
  deny(f) { if (this.lock) return f === this.bulge && this.q[f.z] >= .5 ? '先放气' : f === this.bulge ? '' : ''; return this.leaks.includes(f) && this.P > N.shy ? '先泄压' : ''; }
  hide(f) { if (this.lock) return f === this.bulge && !f.done && this.q[f.z] >= .5 ? `先拧松${LINE[f.z]}的接头。` : ''; return this.leaks.includes(f) ? this.P > N.shy ? '先泄压，再去修。' : f.found ? '' : '点「加压」才看得见。' : ''; } // 点故障牌也不告诉你在哪
  miss(x, y) { // 泄着压乱点：说一声，不退镜头
    const G = this.G; if (this.plugged) return true; /* 手指一按下去就指过路了，见 step */ if (this.lock || !this.ran || this.plug || G.tool < 0) return false; if (!this.leaks.some(f => !f.done)) { if (!this.on && G.sayT > 1.5) this.say('先加压，才看得见漏。', 'alert', () => this.on); return true; } if (!this.on) { const p = G.wld(x, y, 7); G.note('这里没漏', p, 1); A.click(.6); return true; } return false;
  }
  get hint() { return this.wait_ > (this.first_ ? 3 : 6); }
  // 眼下最该动手的：前三段听气压的；鼓包以后先放气、再补、再拧紧
  top() {
    if (!this.lock) return undefined; const b = this.bulge, v = this.vents.find(v => v.was && !v.done && v.z !== b.z); if (b.done) return this.vents.find(v => v.was && !v.done) || null;
    if (this.q[b.z] < .5) return b; if (v) return v; const w = this.vents[b.z]; return this.hint && !w.done ? w : null; // 先让人自己认是哪一路，几秒还没动再指
  }
  flame() { return this.G.state === 'win' ? 1 : 0; } get tight() { return !!this.bulge && !this.bulge.done && this.bad > .55; }

  // ================= 给界面 =================
  get gauge() { return { v: Math.ceil(this.left), name: '封塔前', unit: '秒', bar: this.left / this.limit, low: this.left < 20 }; }
  get avoid() { const b = this.bulge; return b && !b.done && this.G.view === 'all' ? [b] : []; }
  eye(v) { // 屏幕够高就把八处坏处一起放大、挪到中间，最右边那根断管不贴边；矮屏用原来的
    const h = this.G.hud, id = h.box && h.box.id; if (!id || v !== 'all' || h.H < 330) return null; if (this.eid !== id) { this.eid = id; const b = h.box; /* 唐工说话的那一条也空出来 */ this.ea = { ...fit({ box: { ...b, solid: [...b.solid, { l: 0, r: 190, t: b.solid[5].t - 46, b: h.H }] } }, [[1.92, .86, 0, .16], [1, -.91, 0, .10], [.43, -.01, 0, .53], [-.01, -.90, 0, .18], [.86, .87, 0, .15], [2.96, -.88, 0, .46], [2.17, .03, 0, .64], [-1.97, -.89, 0, .15]], [.3, 0], 27), look: [.3, 0, 0] }; } return this.ea;
  }
  get goal() {
    if(this.plugged)return '冲掉堵塞 '+this.plug.n+'/3';
    if(this.held>0 && this.stage===5)return this.held>=N.hold?'准备起飞':'稳住 '+Math.ceil(N.hold-this.held)+' 秒';
    if(this.stage===5 && !this.on && !this.lock)return '重新加压';
    return this.goal_ || '准备发射';
  } get progress() { const v = clamp([0, .06, .36, .58, .66, .88][this.stage] + (this.stage === 1 || this.stage === 2 ? .11 * this.leaks.filter(f => f.done).length : 0) + (this.stage === 3 && this.plug ? .025 * this.plug.n : 0) + (this.stage === 5 ? .12 * this.held / N.hold : 0)); return this.pm = Math.max(this.pm || 0, v); } // 只往前走，修好的不倒退
  act() { const n = this.leaks.some(f => !f.done), k = this.plug; if (k && k.show) return { v: k.n > 2 ? this.P : clamp(this.P / N.puff), line: k.n > 2 ? N.full : null, want: false, on: this.on, busy: '', advice: k.n > 2 ? '' : this.on ? this.P >= N.puff ? '圈满了' : '' : this.P < .18 ? '再加压' : '' }; /* 憋到几成，看键外面那一圈 */ return { v: this.P, line: N.full, want: false, on: this.on, busy: this.lock ? '锁死了' : '', advice: this.film || this.lock ? '' : this.on ? n && this.P > .3 ? '看清再泄' : '' : n ? '' : this.stage > 2 ? '再加压' : '找漏点' }; }
  // 右上小图换成一只气压表：绿的那段是要撑住的，红牙是漏着的时候最多到哪
  get mini() {
    return g => {
      const cx = 59, cy = 62, r = 45, a = v => Math.PI * (1 + clamp(v, 0, 1.06)), arc = (u, v, c, w) => { g.beginPath(); g.arc(cx, cy, r, a(u), a(v)); g.strokeStyle = c; g.lineWidth = w; g.stroke(); }; g.fillStyle = 'rgba(12,20,19,.72)'; g.beginPath(); g.roundRect(0, 0, 118, 78, 6); g.fill(); g.lineCap = 'butt';
      arc(0, 1, 'rgba(236,232,214,.28)', 9); arc(0, this.P, '#a8e8ff', 9); arc(N.full, 1.06, '#5fe08c', 9); if (!this.lock && this.cap < 1) { const q = a(this.cap); g.strokeStyle = '#ff5a3a'; g.lineWidth = 4; g.beginPath(); g.moveTo(cx + Math.cos(q) * (r - 9), cy + Math.sin(q) * (r - 9)); g.lineTo(cx + Math.cos(q) * (r + 9), cy + Math.sin(q) * (r + 9)); g.stroke(); }
      const q = a(this.P + (this.lock ? .008 * Math.sin(this.G.now * 40) : 0)); g.lineCap = 'round'; g.strokeStyle = '#0c1413'; g.lineWidth = 7; const nd = () => { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(q) * (r - 4), cy + Math.sin(q) * (r - 4)); g.stroke(); }; nd(); g.strokeStyle = this.P >= N.full ? '#5fe08c' : '#fff4d2'; g.lineWidth = 3.5; nd(); g.fillStyle = '#fff4d2'; g.beginPath(); g.arc(cx, cy, 5, 0, TAU); g.fill();
    };
  }
  draw(p) { // 盖在画面上：鼓包以后，把鼓包和同一路的接头连起来；两个好接头用方框
    const G = this.G; this.pointer(p); if (G.cur || G.view !== 'all' || !this.lock) return; keep(p); this.ways(p); p.g.restore();
  }
  ways(p) {
    const G = this.G, b = this.bulge, now = G.now, S = P => P.map(v => G.scr(v)); if (this.hard) return;
    for (const i of [0, 1]) { const mine = i === b.z, W = S(WAY[i]), hot = this.q[i] > .5; if (!b.done) { line(p, W, '#0c1413', mine ? .5 : .25, mine ? 9 : 6); line(p, W, mine ? hot ? '#ff8a4a' : '#8dffcf' : '#ece8d6', mine ? .95 : .35, mine ? 4.5 : 3, [13, 11], -now * (mine && hot ? 70 : 25)); } }
    for (const v of this.vents) { if (v.done || b.done && !v.was) continue; const s = G.scr(v.pos), mine = v.z === b.z, want = b.done ? v.was : v.was ? !mine : mine; if (!want && !v.was) continue; const sure = v.was || this.hint, c = sure && want ? GO : '#ece8d6', r = 19 + (want || !sure ? 1.8 * Math.sin(now * 6) : 0); brackets(p, s.x, s.y, r, c, want || !sure ? 1 : .5); if (sure && want) word(p, s.x, s.y - 33, v.was ? '拧紧' : '放气', c); } // 先自己顺着管子认，几秒还没动再指
    if (!b.done && this.q[b.z] > .5) { const s = G.scr(b.pos); fuse(p, s.x, s.y, 30, 1 - this.bad); }
  }
  // 漏的样子：散开一圈、往下淌一大股、一条细线
  flows(gd) {
    const X = this.G.fx; for (const f of this.leaks) {
      if (!this.live(f)) continue; const p = f.hole(), z = .7 + .5 * f.big, n = Math.random() < gd * 60 ? 1 : 0;
      if (f.look_ === 'ring') for (let i = 0; i < 2 * n + 1; i++) { const a = rnd(TAU), v = rnd(2.2, 3.4) * z; X.steam(p, 1, { x: p.x + Math.cos(a) * .12, y: p.y + Math.sin(a) * .12, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: rnd(.1, .5), s0: .05, s1: rnd(.22, .38), life: rnd(.22, .38), a: .40, c: [.80, .94, 1.0] }); }
      else if (f.look_ === 'pour') for (let i = 0; i < 2 * n + 1; i++) X.steam(p, 1, { x: p.x + rnd(-.16, .16), y: p.y - .03, vx: rnd(-.25, .25), vy: rnd(-2.6, -1.6) * z, vz: rnd(.1, .5), s0: .10, s1: rnd(.30, .55) * z, life: rnd(.35, .60), a: .40, c: [.42, .70, .95] });
      else for (let i = 0; i < 2 * n + 1; i++) { const q = f.mid(rnd(.2, .8)); X.steam(q, 1, { vx: rnd(-.12, .12), vy: rnd(3.2, 4.8) * z, vz: rnd(.1, .3), s0: .025, s1: rnd(.08, .15) * z, life: rnd(.22, .36), a: .62, c: [.92, 1.02, 1.1] }); }
    }
    if (this.lock) for (const v of this.vents) { const w = v.flow; if (w > .1 && Math.random() < gd * 90 * w) { const a = rnd(TAU), u = rnd(2, 3.6); X.steam(v.pos, 1, { vx: Math.cos(a) * u, vy: Math.sin(a) * u + .4, vz: rnd(.2, .8), s0: .06, s1: rnd(.3, .5), life: rnd(.25, .45), a: .34 * w, c: [.80, .94, 1.0] }); } }
  }
  get hiss() { return this.leaks.reduce((a, f) => a + (this.live(f) ? .45 + .3 * f.big : 0), 0) + (this.lock ? this.vents.reduce((a, v) => a + v.flow * .8, 0) : 0); }
  sound(live) { A.loop('gas', live && (this.on || this.lock) ? .25 + .75 * clamp((this.cap - this.P) * 3) : 0); }
  get needle() { return this.P; }
  frame(dt) { // 霜印、鼓包
    const G = this.G; this.back.visible = !this.film; G.body.sky.visible = false; for (const k in this.marks) this.marks[k].visible = false; for (const f of this.leaks) { const m = this.marks[f.look_]; if (f.done || this.live(f) || f.mark <= 0 || G.cur === f) continue; m.visible = true; m.position.copy(f.pos || f.mid()); m.position.z += .25; m.quaternion.copy(G.cam.quaternion); m.scale.setScalar(.95); m.material.opacity = .95 * Math.min(1, f.mark * 1.6); }
    const b = this.bulge, w = this.plug && this.plug.show ? this.plug : null; this.wad.visible = !!w && w.x > 2; if (this.wad.visible) { this.wad.position.copy(this.spot(w.x)); this.wad.rotation.set(w.x * 7, w.x * 4, w.x * 9); this.wad.scale.setScalar(1.25); } this.lump.visible = !!w && w.x <= 2 || !!b && !b.done && !b.st; if (this.lump.visible && w) { const k = clamp(this.P / N.puff), j = 1 + .04 * k * Math.sin(G.now * 40); this.lump.position.copy(this.spot(w.x)).setZ(.02); this.lump.scale.set(.19 + .03 * k, (.16 + .03 * k) * j, (.16 + .03 * k) * j); this.bm.emissiveIntensity = .5 * k * k; this.bm.color.setHex(0xb06a4c); } else if (this.lump.visible) { const k = this.bad, w = 1 + .05 * k * Math.sin(G.now * (18 + 20 * k)); this.lump.position.copy(b.o); this.lump.scale.set(.20 + .13 * k, (RB - .015 + .11 * k) * w, (RB - .01 + .12 * k) * w); this.bm.emissiveIntensity = this.q[b.z] > .5 ? .25 + 1.6 * k * (.6 + .4 * Math.sin(G.now * 9)) : 0; this.bm.color.setHex(b.z ? 0x9aa3a6 : 0xb06a4c); }
    for (const v of this.vents) { const n = v.part(); if (n && (this.lock || v.flow)) { const w = v.flow; n.position.copy(n.userData.p0).add(V(.05 * w, 0, .07 * w)); } }
  }
  after(dt, t) { if (this.G.state !== 'win') return; this.film = { name: '离架', t: this.film ? this.film.t + dt : .1 }; }
  log() { return `段${this.stage} 压${this.P.toFixed(2)}${this.on ? '开' : '关'} 剩${this.left.toFixed(0)} 鼓${this.bad.toFixed(2)} 路${this.q.map(v => v.toFixed(1))} ${this.leaks.map(f => f.big ? '大' : '').join('')}${this.plug ? ' 塞' + this.plug.n : ''}`; } // 测试时看的
  gone() { const n = this.G.body.n; this.G.body.sky.visible = true; for (const k of ['flangeK', 'flangeH']) n[k].position.copy(n[k].userData.p0); }
}
const lerp3 = (a, b, k) => a + (b - a) * clamp(k);
