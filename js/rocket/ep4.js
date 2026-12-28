// 第四场　关火喊话
// 点着火，尾焰挡在天线和中继站中间，一个字也过不去；关了火才听得见山里。三句话：在哪、要几副担架、从哪条路进
// 一条航程两个数：还能滑多久、绿窗还有多久。小的那个就是现在关火能安静几秒，写在右上角；每句大约要五秒。点火拉长滑行，可是窗口也走得更快
// 断了不要紧，听清的留着。点火一震天线歪了，拧正；关火太久点火口结霜，趁薄先烤开，冻死了就点不着
// 两句发完，渡鸦切断频段，只剩断爪上那盏灯。探针照出里面一截天线，取下来接上，用渡鸦自己的频道喊最后一句
// 三句都送到，再点火让虚线够到绿窗，中继留在轨道上才赢。最后一段窗口过去了，或者掉回大气层，就输
import { V, TAU, clamp, lerp, rnd, sm, mesh, grp, box, cyl, at } from '../kit.js';
import { IW, GR, TO, XR } from './tools.js';
import { Fault, qt } from '../chain.js';
import { Xray, shell, inner, plate } from '../xray.js';
import { Ep, any, THREE, A, damp, word, keep, fit, GO, COLD } from './ep.js';
import { Course, INK, RED } from './orbit.js';
import { claw, blink, CLAW } from './raven.js';
import { Night } from './night.js';
import { U } from './glsl.js';
import L from './layout.js';

const K = {
  say: [5, 5.6], hush: .7,                   // 一句话要安静几秒；火收住以后几秒才听得见
  left: 7, gain: 3.3, grace: 1.5,            // 头一回关火能滑几秒；点着火每秒多铺几秒；虚线缩没了还撑几秒
  win: [13, 11], gap: 3.5, last: [22, 17],   // 头一段绿窗还有多长；到最后一段中间隔多远；最后一段多长
  slide: [.5, .9],                           // 关着火、点着火，每秒走过多长一截窗口：烧得越久，窗口过去得越快
  orbit: 9,                                  // 最后要能滑几秒，中继才留得住
  rime: [7, .11, .22],                       // 关火几秒开始结霜，每秒结几成，几成的时候看得见、可以烤
};
export const LINES = ['松岭村，', '六副担架，', '从东边进。'];
const N = LINES.length, X = 4.98, Y0 = .10, H = 1.12, DISH = V(2.92, 1.14, .45), PORT = V(...L.jet), CP = V(CLAW[0], CLAW[1], CLAW[2] + .40);

class Thaw extends Fault { // 点火口结霜：越薄烤得越快
  get kin() { return 'Port'; } constructor(E) { super({ E, label: '点火口结霜了', t: 1, w: .6, pr: 12, pos: PORT.clone(), steps: [{ k: TO, m: 'hold', v: 1, fire: 1, h: '对着霜，按住' }] }); }
  upd(dt) { super.upd(dt); if (this.done) return; const E = this.E; if (!this.p) this.steps[0].v = .62 / Math.max(.3, E.frost); this.label = E.frost >= 1 ? '点火口冻住了' : '点火口结霜了'; this.pr = E.frost >= 1 ? 40 : 12; }
  on() { this.E.rime = 1 - this.p; if (Math.random() < .1) A.hiss(this.p); } gone() { if (this.done) { this.E.frost = this.E.rime = 0; this.E.still_ = 0; } this.E.thaw = null; }
}
class Dish extends Fault { // 点火那一下震歪了，拧正
  get kin() { return 'Leak'; } constructor(E) { super({ E, label: '天线歪了', w: 1.4, pr: 20, pos: DISH.clone().add(V(-.05, .13, 0)), steps: [{ k: IW, m: 'turn', n: 1.3, dir: 1, h: '顺时针，拧正' }] }); }
  upd(dt) { super.upd(dt); this.E.turn = this.done ? 0 : 1 - this.p; } gone() { if (this.done) { this.E.turn = 0; A.clang(.7); } }
}
class Root extends Fault { // 断爪里藏着一截天线：照出来，夹出来
  get kin() { return 'Pump'; }
  constructor(E) {
    super({ E, blind: 1, view: 'claw', w: 1.6, pr: 30, label: '断爪还亮着灯', pos: CP.clone().add(V(.03, -.05, 0)), steps: [{ k: XR, m: 'scan', h: '' }, any({ k: GR, m: 'pull', d: 88, h: '把天线夹出来' }, E.G)] }); const p = CP, r = .25;
    this.x = new Xray(this, { view: 'claw', kind: 'claw', a: p.clone().add(V(-r, r, 0)), b: p.clone().add(V(r, r, 0)), c: p.clone().add(V(-r, -r, 0)), pos: this.pos, half: .26, keep: .22, ready: () => !E.on, hint: '拿探针，照一照断爪里面。', hint2: '找那一截绕着线圈的杆子。', beat: v => { A.tn(520 + 420 * v, .07, .06 + .25 * v, 'sine', 0, 0, 0, 1); A.nz(.05, 1800, 2, .05 + .2 * v); } });
  }
  upd(dt) { const G = this.E.G; if (this.x.upd(dt)) { this.blind = 0; this.view = 'all'; this.t = 1; this.next(qt(this.x.tw, [6, 10, 16])); G.mark(); G.view = 'all'; G.aim(this); } if (this.done) { this.t += dt; if (this.x.o <= 0) this.dead = true; return; } super.upd(dt); }
  put(p) { this.jaw_ = p ? p.clone() : null; } gone() { this.x.shut = 1; if (this.done) this.E.took(this.jaw_ || this.pos); }
}
class Plug extends Fault { // 接到中继的天线座上
  get kin() { return 'Leak'; } constructor(E) { super({ E, label: '接上这截天线', w: 1.4, pr: 30, pos: DISH.clone().add(V(-.05, .13, 0)), steps: [{ k: IW, m: 'turn', n: 1.5, dir: 1, h: '顺时针，拧紧' }] }); }
  gone() { if (this.done) { A.clang(.8); A.prime(); } }
}

export class Ep4 extends Ep {
  constructor(G, id) {
    super(G, id); const h = this.h = +this.hard; Object.assign(this, { keys: ['关火', '点火'], on: true, P: 1, live: 0, heard: [0, 0, 0], n: 0, still_: 0, frost: 0, rime: 0, turn: 0, black: 0, chan: 0, fall: 0, g: 0, offs: 0, burn: 0, last_: 0, rings: [], sosT: .4, sosI: 0, sent: 0, wave: [], goal_: '听听山里说什么', wait: 9.4, more: '少断一次，就能更快' });
    this.c = new Course({ x: 0, r: K.left, up: 1, win: [-6, K.win[h]], view: [-3.4, 20], h0: 1, past: [[-3, .97], [-2, .98], [-1, 1]] }); this.c.hs = 1; const s = this.s; s.T = [.50, .54, .48]; s.v = .6; s.fuel = 40; this.build();
  }
  // ================= 按顺序出什么事 =================
  *flow() {
    const G = this.G, Hd = G.hud, off = () => !this.on; Hd.hold(true);
    if (this.first('open')) { G.go('claw', .01); yield 1.8; G.go('all', 1.1); yield .9; } else yield .3;
    A.nz(.4, 2200, 1, .3, 900); this.bot('电台：“有……”', 'alert', off); yield 1.1; if (this.on) this.yell('尾焰盖住了，听不见。', 'alert', off);
    if (this.first('key')) { yield 1.1; if (this.on) { Hd.lesson({ target: false, text: '点「关火」，让山里的声音进来', done: () => false }); yield off; Hd.les = null; } }
    this.live = 1; yield () => !this.on && this.still_ > .4; if (!this.n && !this.heard[0]) this.bot('山里：“有人吗？”', 'alert', () => this.heard[0] > .5 || this.on);
    // 头一句清楚了。再点火，那一下把天线震歪
    yield () => this.n >= 1; yield 1.5; if (!this.on) this.yell('记下了。先点火，飞远一点。', 'alert', () => this.on);
    yield () => this.n >= 2; yield 1.4; // 两句发完，频段断了
    this.cut_ = 1; this.goal_ = '频段断了'; this.black = 1; this.freeze = 1; Hd.sayT = 0; A.down(); A.quiet(); G.cancel(); this.rings.length = 0; this.nextWin(); yield 1.0; G.go('claw', .01); G.jolt(.2); yield .7; this.yell('渡鸦把频段掐了。', 'panic'); yield 1.6;
    this.root_ = this.add(new Root(this)); this.goal_ = '照照断爪'; this.freeze = 0; this.yell('那盏灯还亮着，照照它。', 'alert', () => G.tool === XR || this.on || !!G.cur);
    yield () => this.root_.done; this.plug = this.add(new Plug(this)); this.goal_ = '接上天线'; yield () => this.plug.done; this.cut_ = 0; this.chan = 1; this.goal_ = '关火，喊完最后一句'; this.yell('走渡鸦的频道，喊！', 'joy', () => this.sending || this.on);
    yield () => this.n >= 3; yield 1.2; this.sent = 1; for (let i = 0; i < 4; i++) this.wave.push(-i * .6);
    const c = this.c, d = Math.max(0, K.orbit - c.left); c.win = [c.x + K.orbit, c.x + K.orbit + 7]; this.goal_ = '点火，留在轨道上'; if (d > .5) this.yell('送到了！点火，留在轨道上。', 'joy', () => this.on);
    yield () => c.left >= K.orbit; this.goal_ = '留在轨道上了'; this.safe = 1; this.clean(); yield .8; this.end = 'win';
  }
  nextWin() { const c = this.c, w = K.last[this.h]; if (this.last_) c.win[1] = Math.max(c.win[1], c.x + w * .8); else { this.last_ = 1; c.win = [c.x + K.gap, c.x + K.gap + w]; } } // 渡鸦一掐，或者头一段过完了，就等最后一段
  took(p) { this.fly = { t: 0, a: p.clone() }; this.root_t = 1; }

  // ================= 规则 =================
  get inWin() { const c = this.c; return c.x >= c.win[0] && c.x <= c.win[1]; }
  get quiet() { const c = this.c; return Math.max(0, Math.min(c.left, (c.win[1] - c.x) / K.slide[0])); } // 现在关火，能安静几秒
  get need() { return this.n < N ? K.say[this.h] * (1 - this.heard[this.n]) : 0; } // 这句还差几秒
  get urge() { return !!this.low && !this.freeze && this.frost<1 && !(this.thaw?.p>0); }
  get low() { return !this.on && this.live && !this.safe && this.c.left < 2.2; }
  still() { return this.on; } why() { return '关火接着弄'; }
  press(on) {
    if (on === this.on) return true; if (this.freeze || this.safe) return false; const G = this.G; if (!this.live && !on) this.live = 1;
    if (on && this.frost >= 1) { G.note('冻住了，先烤开', PORT, 1); A.choke(); A.slip(); this.G.hud.hold(false); return false; }
    this.on = on; if (on) { A.ignite(); G.flash = .3; G.shake = 12; this.burn = 0; if (this.thaw) { this.thaw.dead = true; if (G.cur === this.thaw) G.go('all'); this.thaw = null; } G.fx.fire(V(L.lip, 0, .2), 5, 1); } else { this.offs++; this.still_ = 0; A.cut(); A.quiet(); G.shake = 0; G.flash = 0; this.sosT = .5; this.sosI = 0; this.rings.length = 0; }
    return true;
  }
  step(dt) {
    const G = this.G, s = this.s, h = this.h, c = this.c; this.sync(); if (!dt) return; const on = this.on; this.cut = !on; this.P = on ? Math.min(1, this.P + dt * 5) : Math.max(0, this.P - dt * 4); s.thrust = this.P; for (let k = 0; k < 2; k++) s.spd[k] = damp(s.spd[k], this.P, 1.6, dt); for (let i = 0; i < 3; i++) s.T[i] = damp(s.T[i], .16 + [.36, .42, .34][i] * this.P, on ? .5 : .12, dt);
    this.black = this.cut_ ? Math.max(.30, this.black - dt * (this.root_ ? .8 : 0)) : Math.max(0, this.black - dt * 1.4); if (this.fly && this.fly.t < 1) this.fly.t = Math.min(1, this.fly.t + dt / .9);
    if (this.safe || !this.live || this.freeze) return;
    // 航程和窗口
    const v = K.slide[+on]; c.step(dt, on, K.gain); for (const i of [0, 1]) c.win[i] += dt * (1 - v); c.view = [c.x - 3.4, c.x + 20]; if (!on) this.still_ += dt; else this.burn += dt;
    if (this.n < N && c.x > c.win[1]) { if (this.last_) { this.end = '最后一段窗口过去了'; return; } this.nextWin(); this.yell('窗口滑过去了，还有最后一段！', 'panic', () => this.inWin); A.alarm(); }
    if (this.last_ && this.n < N && !this.warn && (c.win[1] - c.x) / K.slide[0] < 11) { this.warn = 1; A.alarm(); if (!G.cur) this.yell('窗口快过去了！', 'panic', () => !on && this.sending); }
    // 听山里说话：火收住、天线正、在窗口里、频段通
    const o = this.sending; this.sending = !on && this.still_ > K.hush && this.inWin && !this.turn && !this.cut_ && this.n < N; if (this.sending && !o) A.nz(.3, 1600, 1, .16, 600);
    if (this.sending) { const i = this.n, a = this.heard[i], b = this.heard[i] = Math.min(1, a + dt / K.say[h]), w = LINES[i].length; if (Math.floor(a * w) !== Math.floor(b * w)) A.tn(300 + 60 * (Math.floor(b * w) % 3), .10, .10, 'triangle', 260, 0, 0, 1); if (b >= 1) this.done_(i); }
    // 点火那一下把天线震歪了
    if (on && this.n >= 1 && this.burn > .7 && !this.dish) { this.dish = this.add(new Dish(this)); this.turn = 1; A.creak(1); G.jolt(.6); this.yell('天线震歪了，关了火再拧。', 'alert', () => G.cur === this.dish || this.sending); }
    // 点火口结霜
    if (on) this.frost = Math.max(0, this.frost - dt * 2); else if (this.still_ > K.rime[0] && !(this.thaw && this.thaw.p > 0)) { const f = this.frost; this.frost = Math.min(1, f + dt * K.rime[1]); if (f < 1 && this.frost >= 1) { A.ice(); A.choke(); if (!G.cur) this.bot('点火口冻死了，先烤开！', 'panic', () => G.cur === this.thaw); } } if (this.thaw && this.thaw.p > 0) this.frost = this.rime || this.frost;
    if (!on && this.frost > K.rime[2] && !this.thaw) { this.thaw = this.add(new Thaw(this)); if (this.first('ice')) this.bot('点火口在结霜，趁薄烤开。', 'alert', () => this.on || G.cur === this.thaw); }
    if (this.urge && !this.cry) {
      this.cry = 1;
      A.alarm();
      this.yell('快掉下去了，点火！','panic',()=>!this.urge);
    }
    if (c.left > 4 || this.frost>=1) this.cry = 0;
    if (c.left <= .02) { if (!this.fall) G.jolt(.8); this.fall += dt; G.shake = Math.max(G.shake, 8); if (this.fall > K.grace) { this.end = '掉回大气层了'; return; } } else if (c.left > 2) this.fall = 0;
    this.g = damp(this.g, on ? 0 : .62 * clamp(1 - c.left / 3), 1.6, dt);
    // 山里一直在敲：点一下、停一下。烧着火听着发闷
    if (!this.cut_ && !this.sent && (this.sosT -= dt) <= 0) { const l = [1, 1, 1, 3, 3, 3, 1, 1, 1][this.sosI], q = this.sosI = (this.sosI + 1) % 9; if (!this.sending) this.beep(l); else this.rings.push({ t: 0, l }); this.sosT = l * .11 + (q % 3 ? .13 : q ? .34 : .95); if (this.rings.length > 14) this.rings.shift(); }
    this.score = clamp(1 - Math.max(0, G.time - (h ? 44 : 48)) / 60); this.tail = `关了 ${this.offs} 次火`;
  }
  done_(i) { const G = this.G; this.n = i + 1; this.pulse = 1; G.hud.buzz([20, 40, 20]); [0, 4, 7].forEach((k, j) => A.tn(523 * 2 ** ((k + i * 2) / 12), .45, .16, 'triangle', 0, j * .08, 0, 1)); G.fx.spark(this.at(i), 14, 1.8, [2, 3.2, 2.6]); this.flash_ = { i, t: 0 }; }
  beep(l) { const c = !this.on, v = c ? .16 : .04; A.tn(c ? 880 : 440, l * .10, v, 'sine', 0, 0, 0, c ? 1 : 0); if (!c) A.nz(l * .09, 1400, 1, .05); this.rings.push({ t: 0, l }); }
  top() { const G = this.G; if (G.cur) return G.cur; if (this.on) return null; return this.thaw && this.frost >= 1 ? this.thaw : undefined; }
  shown(f) { return !(this.on && f !== this.G.cur); }
  flame() { return this.on || this.G.state === 'win' ? .3 + .7 * this.P : 0; } get tight() { return this.low; }

  // ================= 给界面 =================
  get gauge() { return { v: this.n, name: '消息传出', unit: '/ 3 句', bar: (this.n + (this.n < N ? this.heard[this.n] : 0)) / N, low: false }; }
  get goal() {
    if (!this.safe && this.live && !this.freeze && !this.on) {
      if (this.frost>=1 || this.thaw?.p>0) return '烤开点火口';
      if (this.urge) return '点火，别掉下去';
    }
    if (this.sent && this.on && !this.safe) return '飞到轨道上'; if (this.safe || this.sent || !this.live || this.freeze) return this.goal_; if (this.n >= N) return '三句都传出去了'; if (this.frost >= 1) return '烤开点火口'; if (this.cut_) return this.on && this.root_ ? '关火，' + this.goal_ : this.goal_; if (this.turn) return this.on ? '关火，拧正天线' : '拧正天线';
    if (!this.inWin) return '等绿窗过来'; return this.on ? '关火，接着听' : ['听清是哪个村', '听清要几副担架', '喊完最后一句'][this.n];
  }
  get progress() { return this.pm = Math.max(this.pm || 0, this.safe ? 1 : clamp(.26 * (this.n + (this.n < N ? this.heard[this.n] : 0)) + (this.root_ && this.root_.done ? .06 : 0) + (this.plug && this.plug.done ? .06 : 0))); }
  act() { const low = this.urge, f = this.frost >= 1; return { v: this.frost, line: null, want: false, on: this.on, busy: this.freeze ? '没信号' : '', now: low, even: !low, advice: !this.live || this.safe || this.freeze ? '' : f && !this.on ? '冻住了' : low ? '快点火' : '' }; }
  get mini() {
    const t = this.G.now, q = this.quiet, c = this.c, w = this.inWin; return c.mini(t, { h: 1, low: this.low, extra: g => {
      const far = Math.max(0, (c.win[0] - c.x) / K.slide[+this.on]), T = this.safe || this.sent ? ['', ''] : w ? ['能安静', Math.floor(q) + ' 秒'] : ['绿窗还有', Math.ceil(far) + ' 秒']; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = '700 11px "Noto Sans SC",sans-serif'; g.fillStyle = '#d9e2dc'; g.lineWidth = 3; g.strokeStyle = 'rgba(8,16,20,.9)'; g.lineJoin = 'round'; g.strokeText(T[0], 8, 69); g.fillText(T[0], 8, 69); g.font = '900 16px "Noto Sans SC",sans-serif'; g.strokeText(T[1], w ? 46 : 57, 69); g.fillStyle = w && q < this.need && !this.cut_ ? '#ffb45a' : w ? '#8dffcf' : INK; if (this.low) g.fillStyle = RED; g.fillText(T[1], w ? 46 : 57, 69);
    } });
  }
  get strip() { const h = this.G.hud, S = h.box && h.box.solid; if (!S) return null; const l = S[0].r + 10, r = S[2].l - 10, w = Math.min(r - l, 420); return { x: (l + r) / 2 - w / 2, y: Math.max(S[1].b, 44) + 4, w, h: 42 }; } // 三句话写在这一条上
  get last() { return 'night'; }
  eye(v) {
    const h = this.G.hud, id = h.box && h.box.id; if (v === 'night') return this.night ? this.night.eye(h, this.G.wt || 0) : null; if (!id) return null; if (v === 'claw') { const t = this.strip, a = t.y + t.h, b = h.box.solid[3].t; return { s: Math.min(h.H * .60, (b - a) / .72), look: [CP.x + .03, CP.y, CP.z], x: h.W * .5, y: (a + b) / 2, n: [.16, .12, 1] }; }
    if (v !== 'all') return null; if (this.eid !== id) {
      this.eid = id; const S = h.box.solid, r = S[2].r, t = this.strip, b = { ...h.box, solid: [...S.filter((q, i) => i !== 1 && i !== 4 && i !== 6), { l: t.x, r: t.x + t.w, t: 0, b: t.y + t.h + 2 }, { l: 0, t: 0, r: S[0].l + 150, b: h.H }, { l: r, t: 0, r: h.W, b: h.H }] };
      const P = [[-.62, .05, .16, .6], [DISH.x - .05, DISH.y + .13, .2, DISH.z], [X, Y0 + H * .50, .40, 0], [X, Y0 - H * .55, .40, 0], [X + 1.05, 0, .1, 0]]; this.ea = { ...fit({ box: b }, P, [2.4, .1], 18), look: [2.4, .1, 0] };
    } return this.ea;
  }
  get spot() { return V(X, Y0 + this.g * H, 0); } at(i) { const a = TAU / 4 + (i + .5) / N * TAU, p = this.spot; return V(p.x - Math.cos(a) * .47, p.y + Math.sin(a) * .47, .12); }
  draw(p) {
    const G = this.G, g = p.g, now = G.now, Hd = G.hud, W = Hd.W, Q = Hd.H;
    if (this.black > .01) { const s = G.view === 'claw' || G.cur === this.root_ ? G.scr(CP) : null, r = Q * (.30 + .5 * (1 - this.black)); if (s) { const q = g.createRadialGradient(s.x, s.y, r * .2, s.x, s.y, r * 1.7); q.addColorStop(0, `rgba(2,4,8,${this.black * .25})`); q.addColorStop(1, `rgba(2,4,8,${this.black * .97})`); g.fillStyle = q; } else g.fillStyle = `rgba(2,4,8,${this.black > .5 ? .97 * this.black : this.black * .8})`; g.fillRect(0, 0, W, Q); }
    this.pointer(p); if (!this.freeze && !G.cur && !(G.view === 'claw' && Hd.tool === XR && !this.on)) this.words(p); if (this.flash_) { const f = this.flash_; f.t += Math.min(.1, now - (f.n ?? now)); f.n = now; const k = Math.min(1, f.t * 5, (2.1 - f.t) * 3); if (k > 0) { g.globalAlpha = k; word(p, W * .5, Q * .47, `“${LINES[f.i].slice(0, -1)}”`, '#fff4d2', Math.min(40, Q * .12)); g.globalAlpha = 1; } else this.flash_ = null; }
    if (G.view !== 'all' || G.cur && this.on || G.ct < .9) return; keep(p); g.beginPath(); { const t = this.strip; if (t && !G.cur) { g.rect(-9, -9, W + 18, Q + 18); g.rect(t.x, t.y, t.w, t.h); g.clip('evenodd'); } }
    const a = G.scr(this.horn), c = G.scr(this.spot), px = G.scr(V(X + 1, 0, 0)).x - G.scr(V(X, 0, 0)).x, ang = this.turn ? -1.25 : Math.atan2(c.y - a.y, c.x - a.x), far = Math.hypot(c.x - a.x, c.y - a.y), tint = this.chan ? '#ff9a5a' : GO;
    for (const r of this.rings) { // 一圈一圈的信号。烧着火，碰到尾焰就碎
      const k = r.t * 1.5, R = px * (.15 + k * 1.7); if (k > 1.9 || !this.turn && !this.on && R > far) continue; const broke = this.on && R > px * .85, al = clamp(1.4 - k * (broke ? 1.6 : .75)), w = r.l > 1 ? 5 : 3; if (al <= 0) continue;
      if (!broke) { g.beginPath(); g.arc(a.x, a.y, R, ang - .34, ang + .34); p.ink(w, this.turn ? '#ffb45a' : tint, al); continue; }
      const z = clamp((R - px * .85) / (px * 2.3)), c0 = this.turn ? '#ffb45a' : tint; for (let i = 0; i < 9; i++) { const q = ang - .36 + i * .09, e = Math.sin(i * 7.3), x = a.x + Math.cos(q) * px * .85 + z * px * (1.1 + .5 * e), y = a.y + Math.sin(q) * px * .85 + z * px * (.10 * Math.cos(i * 5.1) - .12 * (i - 4) / 4); g.globalAlpha = 1 - z * z; g.fillStyle = 'rgba(10,16,15,.8)'; g.beginPath(); g.arc(x, y, 5.6 * (1 - .5 * z), 0, TAU); g.fill(); g.fillStyle = z < .18 ? c0 : z < .5 ? '#ffb45a' : '#ff5a3a'; g.beginPath(); g.arc(x, y, 4 * (1 - .5 * z), 0, TAU); g.fill(); g.globalAlpha = 1; }
    }
    if (this.frost > .03 && !G.cur && this.black < .5) { const q = G.scr(PORT), f = this.frost, w = 64, x = q.x - w / 2, y = q.y - 48; g.fillStyle = 'rgba(10,16,15,.85)'; g.beginPath(); g.roundRect(x - 3, y - 3, w + 6, 13, 4); g.fill(); g.fillStyle = f >= 1 ? RED : f > .65 ? '#ffb45a' : COLD; g.fillRect(x, y, w * f, 7); word(p, q.x, y - 12, f >= 1 ? '冻死了' : '结霜', f >= 1 ? RED : COLD, 13); }
    p.g.restore();
  }
  words(p) { // 三句话：听清的留着原话、亮一盏灯；正在听的一个字一个字出来；没听到的是一串点
    const t = this.strip, g = p.g, now = this.G.now; if (!t) return; const w = t.w / 3, fs = Math.min(20, (w - 34) / 4.4); g.save(); g.fillStyle = 'rgba(6,14,17,.80)'; g.beginPath(); g.roundRect(t.x, t.y, t.w, t.h, 8); g.fill(); g.textBaseline = 'middle'; g.textAlign = 'left';
    LINES.forEach((s, i) => {
      const x = t.x + w * i, k = this.heard[i], ok = k >= 1, cur = i === this.n && !this.sent, y = t.y + (cur ? 15 : 21), T = s.slice(0, -1); if (i) { g.fillStyle = 'rgba(236,232,214,.18)'; g.fillRect(x - .5, t.y + 8, 1, t.h - 16); }
      g.beginPath(); g.arc(x + 13, y, 5, 0, TAU); g.fillStyle = ok ? (i === 2 ? '#ff9a5a' : GO) : '#2c3c3d'; g.fill(); if (ok) { g.globalAlpha = .3; g.beginPath(); g.arc(x + 13, y, 9, 0, TAU); g.fill(); g.globalAlpha = 1; }
      g.font = `900 ${fs}px "Noto Sans SC",sans-serif`; const n = Math.floor(k * T.length + .001); [...T].forEach((ch, j) => { const X = x + 25 + j * (fs + 1), on = ok || j < n; if (on) { g.fillStyle = '#fff4d2'; g.fillText(ch, X, y); } else { const q = cur && this.sending && j === n ? .5 + .5 * Math.sin(now * 16) : .35; g.fillStyle = `rgba(236,232,214,${q})`; g.beginPath(); g.arc(X + fs / 2, y, cur && this.sending && j === n ? 4 : 2.5, 0, TAU); g.fill(); } });
      if (cur) { g.fillStyle = 'rgba(236,232,214,.16)'; g.fillRect(x + 25, t.y + 30, w - 72, 5); g.fillStyle = this.sending ? GO : '#9fb0aa'; g.fillRect(x + 25, t.y + 30, (w - 72) * k, 5); g.font = '700 11px "Noto Sans SC",sans-serif'; g.fillStyle = '#d9e2dc'; g.fillText(`差${Math.ceil(this.need)}秒`, x + w - 42, t.y + 33); }
    }); g.restore();
  }

  // ================= 画面和声音 =================
  build() {
    const M = (c, m, r, o) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r, envMapIntensity: 1.4, ...o }), wh = M(0xc9cfd0, .35, .42), dk = M(0x252c30, .6, .4), gd = M(0xc99a45, .9, .3), st = M(0xa7afb2, .9, .3);
    // 中继站：一只圆环，三盏大灯，两翼电池板
    const S = this.st = new THREE.Group(); S.add(mesh(new THREE.TorusGeometry(.47, .075, 10, 44), wh, false), mesh(at(cyl(.21, .52, 24), 0, 0, -.08, TAU / 4), wh, false), mesh(at(cyl(.15, .60, 24), 0, 0, -.06, TAU / 4), gd, false), ...[0, 1, 2, 3].map(i => mesh(at(box(.94, .045, .05, .01), 0, 0, 0, 0, 0, i * TAU / 8 + TAU / 16), st, false)), mesh(at(cyl(.014, .5, 6), 0, .72, 0), st, false));
    this.pv = new THREE.ShaderMaterial({ uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 q;uniform float k;void main(){vec2 g=abs(fract(q*vec2(5.,4.))-.5);float l=smoothstep(.44,.48,max(g.x,g.y));vec3 c=mix(vec3(.012,.035,.11),vec3(.30,.34,.38),l*.6)+vec3(.02,.05,.10)*q.y;c+=k*mix(vec3(1.7,.95,.26),vec3(.6,.3,.1),l);gl_FragColor=vec4(c,1.);}' });
    for (const x of [-1, 1]) S.add(mesh(new THREE.PlaneGeometry(.58, .46).translate(x * .90, 0, .03), this.pv, false), mesh(at(box(.62, .50, .03, .01), x * .90, 0, 0), dk, false), mesh(at(cyl(.02, .16, 8), x * .56, 0, 0, 0, 0, TAU / 4), st, false));
    this.lm = Array.from({ length: N }, (_, i) => { const m = mesh(new THREE.SphereGeometry(.095, 16, 12), new THREE.MeshStandardMaterial({ color: 0x0d1513, emissive: i === 2 ? 0xff8a4a : 0x52ffb4, emissiveIntensity: 0, roughness: .3 }), false), a = TAU / 4 + (i + .5) / N * TAU; m.position.set(-Math.cos(a) * .47, Math.sin(a) * .47, .085); S.add(m); return m; }); this.root.add(S);
    // 天线：尾舱外的一只小锅
    const D = this.dishM = new THREE.Group(); D.add(mesh(new THREE.LatheGeometry(Array.from({ length: 9 }, (_, i) => new THREE.Vector2(i / 8 * .24, (i / 8) ** 2 * .10)), 28), M(0xe3e6e2, .2, .4, { side: THREE.DoubleSide }), false), mesh(at(cyl(.010, .20, 6), 0, .10, 0), st, false), mesh(at(new THREE.SphereGeometry(.03, 10, 8), 0, .20, 0), M(0x300000, .3, .4, { emissive: 0xff7a2a, emissiveIntensity: 2.2 }), false)); D.position.copy(DISH).add(V(0, .16, 0)); this.root.add(D, mesh(at(cyl(.026, .52, 10), DISH.x, DISH.y - .08, DISH.z), st, false), mesh(at(box(.42, .07, .16, .02), DISH.x - .15, DISH.y - .36, DISH.z), dk, false));
    // 断爪，和藏在里面的一截天线：杆子上绕着线圈。inner 的一份只在探针里看得见，外面的一份夹出来以后才有
    this.claw = claw(shell); this.root.add(this.claw); const rod = f => { const cu = f(M(0xd99a4a, .9, .28)), si = f(M(0xc8d2d6, .9, .25)), q = Array.from({ length: 61 }, (_, i) => V(Math.cos(i * .72) * .030, -.10 + i * .0030, Math.sin(i * .72) * .030)); return grp(mesh(at(cyl(.012, .34, 8), 0, 0, 0), si, false), mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q), 160, .0075, 6), cu, false), mesh(at(cyl(.034, .05, 12), 0, -.15, 0), si, false), mesh(new THREE.SphereGeometry(.024, 12, 8).translate(0, .17, 0), f(M(0x300000, .3, .4, { emissive: 0xff7a2a, emissiveIntensity: 2.6 })), false)); };
    this.rodIn = rod(m => inner(m)); this.rodIn.position.copy(CP).add(V(.03, -.05, -.02)); this.rodIn.rotation.z = -.5; this.pl = plate(.62, .52); this.pl.position.copy(CP).add(V(0, 0, -.16)); this.root.add(this.rodIn, this.pl); this.rod = rod(m => m); this.rod.visible = false; this.root.add(this.rod);
    // 三句全到：一圈一圈往全网转发
    this.wm = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(.965, 1, 72), new THREE.MeshBasicMaterial({ color: 0x8dffcf, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; m.renderOrder = 6; this.root.add(m); return m; });
    this.im = mesh(new THREE.IcosahedronGeometry(.17, 2), new THREE.MeshStandardMaterial({ color: 0xcfeeff, metalness: 0, roughness: .22, transparent: true, opacity: .8, flatShading: true, envMapIntensity: 1.6 }), false); this.im.position.copy(PORT); this.im.visible = false; this.root.add(this.im);
  }
  get horn() { return DISH.clone().add(this.turn ? V(.02, .36, 0) : V(.18, .20, 0)); }
  frame(dt) {
    const G = this.G, now = G.now, c = this.spot, win = G.state === 'win', S = this.st; for (const r of this.rings) r.t += dt; this.rings = this.rings.filter(r => r.t < 1.4); this.pulse = Math.max(0, (this.pulse || 0) - dt * 1.5);
    S.position.copy(c); S.rotation.set(.10 * Math.sin(now * .4), -.34 + .08 * Math.sin(now * .3), .02 * Math.sin(now * .5)); const dark = this.cut_ ? .12 : 1; this.lm.forEach((m, i) => { const k = this.heard[i], on = k >= 1; m.material.emissiveIntensity = (on ? 2.8 + 1.8 * this.pulse * (i === this.n - 1) + (this.sent ? 1.4 * Math.sin(now * 9 - i * 2) : 0) : this.sending && i === this.n ? .5 + .5 * Math.sin(now * 14) : 0) * dark; }); this.pv.uniforms.k.value = damp(this.pv.uniforms.k.value, .10 * this.P, 5, dt);
    const D = this.dishM, to = -TAU / 4 * .92 + this.turn * 1.15; D.rotation.z = damp(D.rotation.z, this.turn ? to + (G.cur === this.dish ? 0 : .05 * Math.sin(now * 11)) : Math.atan2(c.y - D.position.y, c.x - D.position.x) - TAU / 4, 12, dt);
    this.claw.userData.bulb.emissiveIntensity = blink(now); const R = this.root_, F = this.fly; this.rodIn.visible = !(R && (R.done || R.jaw_)); this.pl.visible = !!R && !R.dead;
    { const o = this.rod, d = DISH.clone().add(V(-.05, .30, .06)); o.visible = !!(F || R && R.jaw_); if (F) { const k = sm(0, 1, F.t); o.position.lerpVectors(F.a, d, k); o.position.z += .9 * Math.sin(k * Math.PI); o.rotation.z = lerp(-.5, 0, k); o.rotation.y = this.plug ? this.plug.p * 9 : 0; o.position.y -= .06 * (this.plug ? this.plug.done ? 1 : this.plug.p : 0); o.scale.setScalar(1.25); } else if (o.visible) { o.position.copy(R.jaw_); o.rotation.z = -.5; } }
    const f = this.frost; this.im.visible = f > .03; this.im.scale.setScalar(.45 + .66 * f); this.im.material.opacity = .30 + .55 * f;
    U.uCi.value.set(.075, .9); if (this.sent) this.wm.forEach((m, i) => { this.wave[i] += dt; if (this.wave[i] > 2.4) this.wave[i] -= 2.4; const w = this.wave[i]; m.visible = w > 0 && !win; m.position.copy(c); m.scale.setScalar(.6 + w * 2.6); m.material.opacity = .75 * clamp(1 - w / 2.2); });
  }
  flows(gd) { const X_ = this.G.fx; if (!this.on && this.still_ < 1.6 && this.offs && Math.random() < gd * 26) X_.smoke(V(L.lip + rnd(-.1, .4), rnd(-.5, .5), .2), 1, .5, { a: .10, vx: rnd(.3, 1.2), vy: rnd(-.1, .1), vz: 0, w: .2, s0: .2, s1: rnd(.5, .9) }); if (this.frost > .3 && Math.random() < gd * 14) X_.steam(PORT, 1, { vx: rnd(-.2, .2), vy: rnd(-.5, -.1), vz: .2, s0: .05, s1: .2, life: .6, a: .2 }); }
  get hiss() { return this.sending ? .10 : 0; } sound() { }
  after(dt, t) { const G = this.G; if (G.state !== 'win') { this.g += dt * .5; return; } if (!this.night) { this.night = new Night(LINES); this.root.add(this.night.root); G.view = 'night'; G.ct = 1; G.fx.a.length = 0; } this.night.step(dt, t, G); }
  log() { const c = this.c; return `句${this.n}+${this.heard[Math.min(2, this.n)].toFixed(2)} ${this.on ? '点' : '关'} 滑${c.left.toFixed(1)} 窗${(c.win[0] - c.x).toFixed(1)}~${(c.win[1] - c.x).toFixed(1)}${this.last_ ? '末' : ''} 霜${this.frost.toFixed(2)} 天线${this.turn.toFixed(1)}${this.cut_ ? ' 断' : ''}${this.chan ? ' 渡鸦频道' : ''}`; }
  gone() { if (this.night) this.night.dispose(); }
}
