// 故障。每种写清：看见的（label）、一步一步怎么修（steps）、不修会怎样（fx）
// 手势怎么算、一步接一步怎么走、焊完吹凉、烧红趁热敲，都是公用的 ../chain.js；这里只管零件长什么样、影响什么
// 步子里比公用多写两个数：q 手动着的时候每秒震多少，b 敲一下震多少。震动怎么涨怎么退在 sim.js
import { V, TAU, clamp, lerp, rnd } from '../kit.js';
import { IW, GR, TO, LN, XR, PU, SHIFT } from './tools.js';
import { Fault, Weld, Hot, WELD, CHILL, qt } from '../chain.js';
import { Xray, arc } from '../xray.js';
import { S as A } from './audio.js';
import { L, N, polar } from './layout.js';
import { TUNE } from './sim.js';
import { G } from './game.js';
const PULL = { k: PU, m: 'pump', dir: 1, h: '↘', q: .06 }, PUSH = { k: PU, m: 'pump', dir: -1, h: '↖', q: .06 }, pt = p => V(...p);
export const mid = k => V(...polar(L.ang[k], 2.30, .24)); // 第 k 根栓露在外面那一截的正中

// ================= 退锁栓 =================
// 画圈慢是轻拧，快了冲起来，哪一档由 G.hit 定。to 退到第几根算这一段做完
export class Bolts extends Fault {
  constructor(to) { super({ label: '锁栓没退完', main: 1, pr: .6, to, from: G.sim.out, pos: pt(L.Ring), w: 1, fix: 6, steps: [{ k: IW, m: 'turn', h: '画圈退栓' }] }); }
  get goal() { return Math.min(this.to, G.sim.all); }
  hint() {
    if (this.drive) return [IW, '发条连退'];
    if (G.hit) return [IW, '冲击，震得大'];
    if (this.goal - G.sim.out > 1 || this.armed > G.now) return [IW, '听见咔嗒，松手连退'];
    return [IW, G.ui.told.hit || G.sim.out < 1 ? SHIFT === 'tap' ? '画圈' : '慢慢画圈' : SHIFT === 'tap' ? '再点扳手会冲' : '画快会冲'];
  }
  move() { } // 速度由 G.turnings 量。
  progress() { this.p = clamp((G.sim.out - this.from) / Math.max(.1, this.goal - this.from)); }
  settle(n, carry) {
    const s = G.sim;
    G.retract(n, carry ? 140 : 0);
    this.progress();
    G.hud.buzz(carry ? [24, 30, 24] : 30);
    if (carry) G.coasts++;
    if (s.out >= this.goal) this.next(this.bad > 1 ? 2 : this.bad ? 3 : 4);
    else if (!carry) {
      this.armed = G.now + (G.hard ? .24 : .36);
      this.edge = s.out;
    }
    if (carry) G.note('连退', this.a(), 4);
  }
  hold(dt) {
    const s = G.sim, r = G.rev;
    this.idle = 0;
    if (r < .12 || this.drive || this.done) return;
    const fast = G.hit, slow = Math.min(1.25, r);
    const v = (fast ? 1 / TUNE.hitS : slow / TUNE.lightS) / (G.e.stop ? TUNE.stop : 1);
    const n = Math.floor(s.out + .002);
    G.stir((fast ? TUNE.hit : TUNE.light * slow ** 1.5) * (G.e.dry ? TUNE.dry : 1));
    s.out = Math.min(this.goal, s.out + v * dt); this.progress();
    if ((this.ck = (this.ck || 0) + v * dt * 11) > 1) { this.ck = 0; fast || A.ratchet(); }
    if (Math.floor(s.out + .002) > n) this.settle(n, false);
  }
  upd(dt) {
    super.upd(dt);
    if (this.done) return;
    const s = G.sim, g = G.hud.grip, contact = g.t === this && g.touch;
    // 刚退到位时松开，发条会再送一根。反复点按不能攒力，换工具、过线时也不会误触。
    if (this.contact && !contact && g.t === this && G.held === this && G.now <= this.armed &&
        s.out >= this.edge && s.out < this.edge + .75 && !G.e.dry && !G.e.jam) {
      this.drive = { t: 0, from: s.out, n: this.edge };
      this.armed = 0; s.q *= .66;
    }
    this.contact = contact;
    const d = this.drive;
    if (d) {
      if (s.out < d.n || G.e.jam) { this.drive = null; return; }
      const u = clamp((d.t += dt) / .42);
      s.out = lerp(d.from, d.n + 1, u * (2 - u));
      if (u >= 1) { this.drive = null; this.settle(d.n, true); }
    }
    this.progress();
  }
}

// ================= 省气惹出来的 =================
export class Clock extends Fault { // 灰吹进钟里：吸干净，再上发条。发条只能轻拧，冲起来打滑
  constructor(k = 0) { const [x, y] = L.clocks[k]; super({ i: k, label: '有只钟停了', pr: 5, pos: V(x, y, .24), steps: [{ ...PULL, oil: 'mud' }, { k: IW, m: 'turn', n: 2.6, h: '慢慢画圈', q: .13 }] }); }
  fx(e) { e.stop = 1; } born() { this.v = G.body.clocks[this.i]; this.v.dust = 1; A.stop(); } gone() { this.v.dust = 0; } part() { return this.v.key; }
  on() { if (!this.st) { this.v.dust = 1 - this.p; return; } if (!G.hit) this.anchor = this.p; else { this.p = this.anchor || 0; if (!(this.sl > G.now)) { this.sl = G.now + .8; this.bad += .4; G.note('轻拧', this.a(), 1); A.slip(); } } }
}
export class Vent extends Fault { // 钞票吸在风口上
  constructor() { super({ label: '排风不顶用了', pr: 2, pos: pt(L.Vent), steps: [{ k: GR, m: 'pull', d: 100, way: TAU * .30, h: '拽下来', q: .14 }] }); }
  fx(e) { e.vent = 1; } born() { G.body.cash.visible = true; this.put(null); } gone() { G.body.cash.visible = false; } put(p) { const c = G.body.cash; p ? c.position.copy(p) : c.position.set(...L.Vent); c.rotation.z = p ? -.4 * (this.q || 0) : 0; }
}

// ================= 震出来的 =================
const [LX, LY, LZ] = L.Leak, CUT = [[-.02, .34, .088], [.03, .18, .086], [-.03, .04, .086], [.03, -.12, .086], [-.02, -.32, .088]].map(p => V(p[0] + LX, p[1] + LY, p[2] + LZ));
export class Pipe extends Weld { // 气管裂了：焊上，八秒里吹凉，不吹又裂
  constructor() { super({ label: '在漏气', pr: 6, steps: [{ ...WELD, v: 15, q: .04 }, CHILL] }, CUT); } fx(e) { if (!this.st) e.leak = 1; } born() { this.split(); A.burst(); } jet() { return this.st ? null : { p: this.at(lerp(this.i, this.L.length - 1, rnd())), n: V(-.55, .1, .8), q: 1 - this.p * .7 }; }
}
const deg = k => L.ang[k] * 360 / TAU, ARC = arc(pt(polar(0, 0, .24)), V(2.30, 0, 0), V(0, 2.30, 0), deg(L.low[0]) + 4 * Math.sign(deg(L.low[0]) - deg(L.low[4])), deg(L.low[4]) - 4 * Math.sign(deg(L.low[0]) - deg(L.low[4])), 16); // 门下沿五根栓排成的那段弧，X光屏沿着它走
const last = {}, draw = (k, L) => { let v; do v = L[Math.floor(Math.random() * L.length)]; while (v === last[k] && L.length > 1); return last[k] = v; }; // 坏在哪，不和上一局一样
export class Spring extends Fault { // 栓里的弹簧断了：外面看不出，X光找是哪一根；拧开铜箍，断弹簧掉出来，装新的
  constructor(k = draw('low', L.low)) {
    super({ i: k, blind: 1, label: '门一直在抖', pr: 6.5, view: 'low', pos: mid(k), off: V(-.34, .52, .5), steps: [{ k: XR, m: 'scan', h: '' }, { k: IW, m: 'turn', n: 2, dir: -1, h: '逆时针画圈', q: .15 }, { k: GR, m: 'fit', want: 'spring', h: '拖进去', q: .12 }] });
    this.x = new Xray(this, { view: 'low', kind: 'low', pts: ARC, pos: this.pos, near: .7, ready: () => G.state === 'play', hint: '里面有东西断了，拿X光探针照。', hint2: '停在弹簧断开的那根上。', beat: v => A.rattle(v) });
  }
  fx(e) { e.rattle = 1; } born() { G.body.low = { k: this.i }; } gone() { G.body.sleeve(null); G.body.low = null; } part() { return G.body.cuff.children[0]; }
  put(p) { G.body.sleeve({ k: this.i, open: 1, old: false, fresh: p }); } on() { if (this.st === 1) G.body.sleeve({ k: this.i, open: this.p, old: true }); } left(i) { if (i === 1) { A.clink(); G.body.sleeve({ k: this.i, open: 1, old: false }); G.body.dropSpring(this.pos); } }
  upd(dt) { if (!this.st) { shaky(this.x); this.t += dt; if (this.x.upd(dt)) { G.found_(this, qt(this.x.tw, [7, 12, 19])); G.body.sleeve({ k: this.i, open: 0, old: true }); G.tell('spring', '这根的弹簧断了。'); } return; } super.upd(dt); }
}
// 门还在抖，屏里就跟着晃，停不住：要先点别抖
const shaky = x => { if (G.sim.q > .36) { x.still = Math.min(x.still, .25); if (x.held && x.tw > 1.5) G.tell('blur', '屏里在晃，先点别抖。'); } };
export class Damper extends Fault { // 缓冲缸震漏了：吸掉泥，打进新油。两步同一把枪，不用松手
  constructor() { super({ label: '门静得慢', pr: 3, pos: pt(L.Damper), steps: [{ ...PULL, oil: 'mud' }, { ...PUSH, oil: 'new' }] }); }
  fx(e) { e.damp = 1; } born() { this.on(); } gone() { G.body.damper(1, 0); } on() { if (this.st) G.body.damper(this.p, 0); else G.body.damper(.45 * (1 - this.p), 1); }
}
export class Shaft extends Fault { // 冲得太多，摇把轴烧红：吹凉，打进新油。没修好只能轻拧
  constructor() { super({ label: '轴烧红了', pr: 4, pos: pt(L.Ring), steps: [{ k: LN, m: 'hold', v: .58, h: '按住，吹凉', hot: 1 }, { ...PUSH, oil: 'new' }] }); }
  fx(e) { e.dry = 1; } born() { G.body.shaft(1, 1); } gone() { G.body.shaft(0, 0); } on() { if (this.st) G.body.shaft(0, 1 - this.p); else G.body.shaft(1 - this.p, 1); }
}
export class Glass extends Fault { // 玻璃裂了：把碎的整片吸下来，抓钳装新的
  constructor() { super({ label: '玻璃裂了', pr: 5.5, pos: pt(L.Pane), off: V(-.62, .50, .45), steps: [{ ...PULL, oil: 'air' }, { k: GR, m: 'fit', want: 'glass', h: '拖进框里', q: .12 }] }); }
  born() { G.body.glazed('crack'); } gone() { if (G.state === 'play') { G.sim.crack = false; G.sim.panes--; } G.body.glazed('ok'); } on() { if (!this.st) G.body.glazed('crack', this.p); } put(p) { if (this.st) G.body.glazed('empty', 0, p); } left(i) { if (!i) G.body.glazed('empty'); }
}

// ================= 有人在外面锁门 =================
export class Wire extends Fault { // 墙里接了根新线在拽备用栓：X光隔着墙板找是哪根，切开墙板，连线一起切断
  constructor(k = draw('wire', [0, 1, 2, 3])) {
    const [x, y, z] = [L.board.x[k], L.board.y, L.board.z]; super({ wk: k, blind: 1, label: '备用栓自己在弹', pr: 9, w: 2, view: 'board', pos: V(x, y, z), steps: [{ k: XR, m: 'scan', h: '' }, { k: TO, m: 'trace', v: 11, h: '顺着虚线切断', q: .04 }], ws: 1 });
    this.x = new Xray(this, { view: 'board', kind: 'board', a: V(L.board.x[0] - .3, y, z), b: V(L.board.x[3] + .3, y, z), pos: this.pos, half: .34, keep: .34, hint: '拿X光探针，隔着墙板找那根线。', hint2: '找绷直了、在动的那根。', beat: v => A.strum(v) }); this.cutline([V(x - .24, y + .02, z + .02), V(x + .24, y - .02, z + .02)], .017);
  }
  fx(e) { e.wire = 1; } born() { G.body.board = { k: this.wk, cut: 0 }; } gone() { this.x.shut = 1; if (G.body.board) G.body.board.cut = 1; A.snap(); } hole() { return this.pos.clone(); } a() { return this.st ? this.at(this.i) : this.pos.clone(); }
  upd(dt) { if (this.done) { this.t += dt; if (this.x.upd(dt), this.x.o <= 0) this.dead = true; return; } if (!this.st) { shaky(this.x); this.t += dt; if (this.x.upd(dt)) { G.found_(this, qt(this.x.tw, [6, 11, 18])); G.yell('墙里接了根新线！', 'alert'); } return; } this.x.upd(dt); super.upd(dt); }
}
export class Link extends Hot { // 弹出来的备用栓把连杆顶弯：烧红，趁热敲三下。冷着也能敲，要八下
  constructor() { const a = L.ang[L.link] - .1; super({ label: '齿环摇不动', returns: 10, pr: 7, w: 1.6, secs: 7, pos: V(Math.cos(a) * 2.0, Math.sin(a) * 2.0, .02), late: '凉了', steps: [{ k: TO, m: 'hold', v: .58, fire: 1, h: '按住，烧红', or: { k: IW, m: 'tap', n: 8, b: .30, t: [5, 8, 13], h: '敲直，震得很' } }, { k: IW, m: 'tap', n: 3, b: .15, h: '趁热，跟着钟声敲' }] }); }
  fx(e) { e.jam = 1; } born() { this.tint(); A.clang(.6); } gone() { G.body.link(-1); } tint() { G.body.link(1 - this.out, this.st ? clamp(this.hot / this.secs) : this.heat); }
}

// ================= 最后三根 =================
// 玻璃片是备用栓唯一的保险，挡着拨齿：取下来 → 冻脆 → 敲三下 → 夹出套在轴上的铜圈。不冻也能硬敲，要十四下
export class Last extends Hot {
  constructor() { super({ label: '最后三根摇不动', pr: 8, w: 3, boss: 1, hs: 1, secs: 7, pos: pt(L.Pane), late: '霜化了', steps: [{ k: GR, m: 'pull', d: 110, way: TAU * .11, h: '取下玻璃片', q: .13 }, { k: LN, m: 'hold', v: .58, h: '按住，冻脆', or: { k: IW, m: 'tap', n: 14, b: .42, t: [7, 10, 15], h: '硬敲，震得很' } }, { k: IW, m: 'tap', n: 3, b: .13, h: '跟着钟声敲，震得轻' }, { k: GR, m: 'pull', d: 120, k2: .6, way: Math.PI * 1.0, h: '慢慢往外拖', t: [6, 9, 14], q: .09 }] }); }
  fx(e) { e.jam = 1; } born() { this.tint(); } gone() { G.body.tooth_({ frost: 0, turn: 1 }); if (G.state === 'play') G.reveal(); } a() { return this.st ? super.a() : this.pos.clone(); }
  put(p) { if (!this.st) G.body.lift(p, this.q || 0); else if (this.st === 3) G.body.hoop.position.copy(p || G.body.hoop0); }
  use(k) { if (this.st && this.st < 3) super.use(k); } tint() { if (this.st < 3) G.body.tooth_({ frost: this.st === 2 ? clamp(this.hot / this.secs) : this.st === 1 ? this.heat : 0, turn: this.out * .45 }); }
  left(i) { super.left(i); if (!i) { G.body.lift(null, 1); G.sim.bare = true; A.pull(); G.tell('bare', '保险没了，手要轻。'); } if (i === 1) A.ice(); if (i === 2) { G.body.tooth_({ frost: .4, turn: 1 }); G.body.hoop.visible = true; G.hushed(); } }
  move(x, y) { if (this.st === 3 && this.hd) { const v = Math.hypot(x - (this.lx ?? x), y - (this.ly ?? y)) / Math.max(.008, G.now - (this.lt ?? G.now - .016)); this.lx = x; this.ly = y; this.lt = G.now; this.sp = lerp(this.sp || 0, v, .25); if (this.sp > 520 && !(this.no2 > G.now)) { this.no2 = G.now + .7; this.bad += .6; G.sim.bump(.16); G.jolt = .5; A.twang(); G.note('慢一点', this.hole(), 1); } } super.move(x, y); }
  up() { super.up(); this.lx = this.ly = this.lt = undefined; this.sp = 0; }
}
export class Back extends Fault { // 装回去：可以不装，直接摇，那就一点都震不得
  constructor() { super({ label: '玻璃还没装', pr: .5, fix: 4, spare: 1, pos: pt(L.Pane), off: V(-.62, .50, .45), steps: [{ k: GR, m: 'fit', want: 'pane', h: '拖回去装上', q: .13 }] }); } put(p) { G.body.pane.visible = !!p; if (p) G.body.pane.position.copy(p); } gone() { G.body.pane.visible = true; G.body.pane.position.set(...L.Pane); G.sim.bare = false; }
}
