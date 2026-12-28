// 第四场，沉了？看清楚。前半：阀芯被钢球顶住，船推不上去，扫出来、冻小、夹走，压载铁掉下去
// 后半往上浮：推进升得快，外面压力掉得快，封死的舱和载人球就鼓；悬停不再鼓，电照样耗。停几次、停在哪儿，看电量和几道黄弧
import { V, TAU, clamp, lerp, damp, rnd, sm } from '../kit.js';
import { S as A } from './audio.js';
import L from './layout.js';
import { ELEC, GAS, MOTOR, PUMP, CREW, TUNE } from './sim.js';
import { G, COMPS, CORE, NAME, P, wall } from './game.js';
import { Core, Keep, Loose, Cut, Grab } from './faults.js';
import { Fault } from '../chain.js';
import { IW, XR, GR, TO, LN, PU } from './tools.js';
import { backMark, sign, toFix } from './story.js';
import { Voyage, MW, MH, LINE_, STOP_, ROCK_, WARN_, label } from './road.js';
import { Crate, Surface, VentPipe, cable, hook } from './sea.js';

const DEEP = 400, SINK = [7, 1.6], PRE = .45;                 // 离压扁还有几米；悬停、推进时每秒往下沉几米；取钢球这段耗电打几折
const OUT = [100, 45, 225, 300], ALT = [false, true, false, true]; // 每个舱的水往哪边喷（度）；用哪个接头
const LAMP = [.62, .20, .80, .40, 0];                          // 电量剩几成时哪个舱的灯灭，从船尾往前
const ONE = 545, TWO = 370, HOOK = 235, LASTK = 130, LIGHT = 45;  // 离水面几米：泵舱先鼓、两舱一起鼓、追钩挂上来、推进舱再鼓、水开始变亮
const PULL = .75, WEAK = .55, HOT = .70;                       // 抽一次气，载人球退几成；推进着抽，打几折；鼓到几成叫人
const ARM = V(6.10, -1.52, .72), hot = v => `rgb(255,${Math.round(lerp(225, 60, clamp(v)))},${Math.round(lerp(77, 40, clamp(v)))})`;
const lerpc = h => { const k = clamp(1 - h / 520); return `rgb(${Math.round(lerp(14, 70, k * k))},${Math.round(lerp(44, 168, k))},${Math.round(lerp(58, 184, k))})`; };
const RIM = OUT.map((o, k) => { const a = o * Math.PI / 180, c = L.comps[k], r = c.r + .04; return { p: V(c.c[0] + Math.cos(a) * r, c.c[1] + Math.sin(a) * r, .64), n: V(Math.cos(a), Math.sin(a), .06) }; });

// 载人球没有能拧的接头：气压枪接上，往回拉活塞，把胀起来的气抽走
class Puff extends Fault {
  constructor(e) { super({ k: CREW, label: '载人球鼓了', cause: '外面压力掉得快', w: 1, pos: P(CREW, -.86, -.66, wall(CREW, -.86, -.66) + .16), steps: [{ k: PU, m: 'pump', dir: 1, oil: 'new', h: '往回拉，抽气' }] }); this.e = e; } fx() { }
  get pri() { return 20 + 60 * G.sim.up.gas[CREW]; } get keep() { return G.sim.up.gas[CREW] < .5; } // 还不急就不催，照样点得中
  on(d) { const g = G.sim.up.gas; if (d > 0) g[CREW] = Math.max(0, g[CREW] - PULL * d * (1 - WEAK * G.sim.push)); } gone() { if (G.state === 'play' && !G.over) { this.e.puff = null; this.e.puffed = 1; } }
}
// 末段推进舱：接头撞歪了拧不动，拿液氮把里头的气冻小。船不会变轻，可是一下就好，推着也能干
class Chill extends Fault {
  constructor(k) { super({ k, label: NAME[k] + '也鼓了', cause: '接头撞歪，拧不动', w: 1.2, pos: P(k, .34, -.10, wall(k, .34, -.10) + .16), steps: [{ k: LN, m: 'paint', v: .62, h: '涂满，把气冻小' }] }); this.g0 = 0; } fx() { }
  get pri() { return 30 + 60 * G.sim.up.gas[this.k]; } on() { const g = G.sim.up.gas; this.g0 ||= g[this.k]; g[this.k] = Math.min(g[this.k], this.g0 * (1 - .9 * this.p)); } gone() { if (G.state !== 'play' || G.over || G.sim.up.broken[this.k]) return; const u = G.sim.up; u.gas[this.k] = .04; u.slow[this.k] = .3; A.ice(); G.fx.smoke(this.hole(), 10, .3, { s0: .3, s1: 1.4, a: .35, vy: .3 }); }
}
// 第二回再鼓，换个一劳永逸的办法：抓钳把泄气管拖过来扣上，以后它自己往外放。推进时水流冲着管子，扣不上，得停稳
class Tap extends Fault {
  constructor(e) { super({ k: -1, label: '载人球又鼓了', cause: '没接泄气管', w: 1.2, pos: e.pipe.rest.clone(), steps: [{ k: GR, m: 'pull', d: 100, way: .36, get h() { return G.sim.push > .35 ? '悬停，才扣得上' : '往右拖，扣上泄气管'; } }] }); this.e = e; } fx() { }
  get pri() { return 20 + 60 * G.sim.up.gas[CREW]; } get keep() { return G.sim.up.gas[CREW] < .5; } get free() { return G.sim.push < .35; }
  put(p) { this.e.pipe.put(p); } gone() { if (G.state !== 'play' || G.over) return; this.e.puff = null; this.e.pipe.put(null, true); G.sim.up.vent = 1; A.release(); A.clink(); this.e.shout('它自己在放气了，放心推！', 'joy'); }
}

export class Rise extends Voyage {
  constructor() {
    super({ id: 'e4', goal: '查主阀' }); const s = G.sim; s.hang = true; s.d = DEEP; this.creak = 4; this.drownHelp = '';
    Object.assign(this, { bat: 1, arm: 0, lift_: 0, view_: 0, out: 0, pops: 0, present: 0, release: 0, raised: false, frame_: 0, holes: [null, null, null, null], duo: 0, stay_: 0 });
    this.box = new Crate(this.root, ARM, false); this.sky = new Surface(this.root); this.pipe = new VentPipe(this.root); this.gauge = { v: DEEP, name: '离压扁', unit: '米', bar: 1, low: false }; this.cable = cable(this.root); this.claw = hook(this.root);
  }
  get up() { return G.sim.up; } get afloat() { return this.out > 0; } get meter() { return { record: Math.round(100 * this.power_), recordMeter: '电量剩', recordUnit: '%' }; }
  get power_() { return this.up ? this.up.bat : this.bat; }
  get day() { const u = this.up; return !u ? undefined : this.out ? 1 : .08 + .34 * (1 - u.h / u.start) + .42 * sm(LIGHT + 30, 0, u.h); }
  unlit(k) { return !this.out && this.power_ <= LAMP[k]; } later(f) { return !!f.later && G.cur !== f && f.later(); }

  // ---- 左手。头像那一圈是最鼓的那块玻璃 ----
  act() { const u = this.up; return this.cine || this.out ? null : { v: u ? Math.max(...u.gas) : 1 - G.sim.d / DEEP, line: null, on: G.sim.on, want: false, advice: '' }; }
  switched(on) { // 起桨那一下吃电
    if (!on) return; const q = TUNE.up.jolt * (this.up ? 1 : PRE); if (this.up) this.up.bat = Math.max(0, this.up.bat - q); else this.bat -= q;
    if (!this.up && !this.stuck_) { this.stuck_ = 1; A.slip(); A.clink(); G.jolt(6); this.shout('阀里咔一声，推不上去！', 'alert', () => this.core && !this.core.st); }
  }
  reach() { return this.up ? G.sim.climb() : 0; }

  // ---- 沉的时候 ----
  sinking(gd) {
    const s = G.sim, c = this.core; if (this.cine || !c || c.done) return; const v = lerp(...SINK, s.push) * (G.hard ? 1.12 : 1); s.d = Math.max(0, s.d - v * gd); s.vs = -v; const U = TUNE.up; this.bat = Math.max(.2, this.bat - lerp(U.bat[1], U.bat[0], s.push) * PRE * gd);
    this.gauge = { v: Math.ceil(s.d), name: '离压扁', unit: '米', bar: s.d / DEEP, low: s.d < 130 }; this.goal = !c.st ? c.x.on ? '哪只推到半途弹回来' : '查中间的主阀' : c.st === 1 ? '冻小钢球' : '夹出钢球'; this.progress = [.03, .14, .24][c.st] ?? .3;
    if (!c.st && G.view === 'all' && G.tool !== XR && !this.asked && c.t > 1.2) { this.asked = 1; G.hud.flash(XR, 'ask'); }
    if (s.d < 120 && !this.near_) { this.near_ = 1; this.shout(s.on ? '要压扁了，快取钢球！' : '要压扁了！推进能顶住一会儿！', 'panic', () => !c.done); }
    const k = clamp(1 - s.d / DEEP); G.shake = Math.max(G.shake, 4.5 * k * k); if ((this.creak -= gd) > 0) return; this.creak = lerp(4.5, .8, k) * rnd(.8, 1.2); if (k < .2) return;
    A.groan(.5 + k); G.jolt(3 + 7 * k); if (k < .45) return; A.crackle(); for (let i = 0; i < 1 + k * 3; i++) { const c = COMPS[Math.floor(rnd(0, 4))], a = rnd(TAU); G.fx.shards(V(c.c[0] + Math.cos(a) * c.ri * .92, c.c[1] + Math.sin(a) * c.ri * .92, .5), 3 + Math.round(5 * k)); }
  }
  reveal() { this.shout('有人往阀里塞了颗钢球！', 'alert'); }

  // ---- 哪个舱鼓、鼓得多快；拧松了，气把水从口子里顶出去 ----
  bulge(k, gas, slow, cold) { const u = this.up; if (u.broken[k]) return null; u.gas[k] = Math.max(u.gas[k], gas); u.slow[k] = slow; A.groan(1.1); G.jolt(5); if (cold) { const f = this.holes[k] = G.add(new Chill(k)); f.t = 1; return f; } const f = this.holes[k] = G.add(new Loose(k, ALT[k], { label: NAME[k] + '鼓了', cause: '气顶住了玻璃' })); Object.defineProperty(f, 'pri', { get: () => 30 + 60 * u.gas[k] }); f.t = 1; f.gone = () => { if (G.state !== 'play' || G.over || u.broken[k]) return; this.tell('loose'); const q = G.add(new Keep(k, ALT[k], { q0: .07, cause: '拧松的接头' })); q.later = () => true; A.burst(); if (!this.said) { this.said = 1; this.shout('气把水顶出去，船轻了！', 'joy'); } }; return f; }
  burst(k) { const c = COMPS[k], p = V(c.c[0], c.c[1], .5), f = this.holes[k]; if (f && !f.done) f.done = f.dead = true; if (G.cur && G.cur.k === k) G.go('all'); G.jolt(14); G.flash = .4; A.bang(1); A.flood(); G.fx.implode(p, c.ri * .7, 40); G.fx.shards(p, 40); this.pops++; this.shout(NAME[k] + '崩了，已经封死。船沉了些！', 'panic'); }
  get tie() { return this.duo === 1 && [ELEC, GAS].every(k => { const f = this.holes[k]; return f && !f.done; }) && !this.vent; } // 两舱一起鼓：先拧哪边，看黄弧
  get vent() { return !!this.up && !this.out && this.up.gas[CREW] >= HOT; }
  mute(f) { return this.later(f); }
  jet(f) { const u = this.up; if (!u || !(f instanceof Keep)) return null; const lv = G.sim.lv[f.k]; if (this.out ? this.out > 4 : lv < .012) return []; const r = RIM[f.k], q = this.out ? 1.1 * (1 - this.out / 4) : Math.min(1.5, .55 + 1.2 * lv); return [{ p: r.p, n: r.n, q, len: .10, out: .34 }]; }

  // ---- 追钩 ----
  along() { return this.box.o.position.clone().add(V(.08, -.41, .19)); }
  line_(gd) { const m = this.claw, c = this.cut; if (!c) return; if (c.done) this.release += gd; if (this.release > .95) { m.visible = this.cable.visible = false; return; } m.visible = true; m.position.copy(this.along()); m.position.y += .13 - 7 * this.release ** 2; m.rotation.z = .07 + this.release * 4.8; this.cable.span(m.position, V(m.position.x + .37, -12, m.position.z + .02), 1.8); }
  snag() {
    const u = this.up, c = this.cut = G.add(new Cut(this)); c.label = '样本箱被挂住'; c.cause = '渡鸦的追钩'; c.steps[0].h = '横着割断拖缆'; Object.defineProperty(c, 'pri', { get: () => 70 }); G.tween(u, 'drag', 1, .8); A.buckle(); G.jolt(12); A.clink(); const m = c.at0; c.cutline([m.clone().add(V(-.115, 0, .04)), m.clone().add(V(.115, 0, .04))], .009);
    c.gone = () => { if (G.state !== 'play') return; G.tween(u, 'drag', 0, .35); G.fx.spark(this.along(), 20, 3); A.clink(); G.jolt(6); }; this.shout('箱子被钩住了，割断它！', 'panic', toFix(c));
  }

  // ---- 每帧 ----
  step(gd, dt) {
    const s = G.sim, u = this.up; this.tilt = this.out ? this.tilt : damp(this.tilt, .035 * s.push, 3, gd); this.rest(dt); if (!u) { this.sinking(gd); return; } if (this.out) { this.float(dt); const q = this.raised ? 1 : this.present; this.gauge = { v: Math.round(100 * q), name: '样本箱举高', unit: '%', bar: q, low: false }; return; }
    if (u.pop >= 0) this.burst(u.pop); this.line_(gd); this.frame_ = damp(this.frame_, 0, 4, dt); this.sky.step(dt, u.h - .6, sm(110, 25, u.h), false); const b = u.gas[CREW], H = G.hud;
    if (!this.puff && b > .35 && !u.vent && u.h > 0) { this.puff = G.add(this.puffed ? new Tap(this) : new Puff(this)); this.puff.t = 1; } this.pipe.o.visible = !!this.puffed; if (u.vent && Math.random() < gd * (3 + 26 * s.push)) G.fx.bubbles(this.pipe.port.clone().add(V(.1, .12, .1)), 1, 3, 2);
    for (let k = 0; k < 5; k++) if (u.gas[k] > .55 && Math.random() < gd * 5 * u.gas[k]) { A.crackle(); const c = COMPS[k], a = rnd(TAU); G.fx.shards(V(c.c[0] + Math.cos(a) * c.ri * .9, c.c[1] + Math.sin(a) * c.ri * .9, .5), 2); }
    this.gauge = { v: Math.ceil(u.bat * 100), name: '电量', unit: '%', bar: u.bat, low: u.bat < .2 }; this.progress = .34 + .58 * clamp(1 - u.h / u.start); this.goal = this.cut && !this.cut.done ? '割断拖缆' : `离水面 ${Math.ceil(u.h)} 米`; const idle = !s.on && !this.cine && !G.cur && !H.grip.t && !G.shown_().some(f => !f.keep); this.idle_ = idle ? (this.idle_ || 0) + gd : 0; this.instruction = this.idle_ > 1.5 ? '推进，往上走' : '';
    if (b > HOT && !this.hot_) { this.hot_ = 1; const how = this.puffed ? '接泄气管' : '抽气'; this.shout(s.on ? `我这球要裂了！停下，${how}！` : `我这球要裂了，${how}！`, 'panic', () => this.vent && H.grip.t !== this.puff); H.flash(this.puffed ? GR : PU, 'ask'); } else if (b < .45) this.hot_ = 0;
    if (u.bat < .2 && !this.low_) { this.low_ = 1; H.buzz([28, 30, 28]); A.low(); if (!this.vent) this.shout('电不多了，直接冲！', 'alert', () => !this.vent && !s.on); }
    if (s.push > .3) for (let i = Math.floor(gd * 34 * s.push + Math.random()); i--;) G.fx.wake(V(-5.15, -.05, .25), s.push); if (!this.cine) this.hint(gd);
  }
  // 手空着、船也停着：头一回教一句
  hint(gd) { const s = G.sim, H = G.hud, u = this.up; if (G.hard || G.cur || H.grip.t || H.grip.touch || H.les || H.calling || s.on || u.h < 60 || this.vent) { this.lull = 0; return; } if ((this.lull = (this.lull || 0) + gd) < 3) return; if (!this.told('rise')) { this.tell('rise'); H.lesson({ text: '点一下，往上推。绿线是还能升多高', target: true, done: () => { H.les = null; return false; }, after: '' }); } }
  rest(dt) { const n = G.boat.n.arm1, o = this.box.o; G.boat.root.updateMatrixWorld(true); this.grab_ ??= n.worldToLocal(G.boat.root.localToWorld(ARM.clone())); o.position.copy(G.boat.root.worldToLocal(n.localToWorld(this.grab_.clone()))); this.arm = damp(this.arm, this.lift_ ? 1.02 : this.present * .75, this.lift_ ? 2.4 : 9, dt); o.rotation.z = this.arm * .15; }
  // 冲出水面：猛地一窜，再落回来一上一下地漂。水从每个口子往外泻
  float(dt) {
    const t = this.out += dt, s = G.sim; for (let k = 0; k < 5; k++) s.lv[k] = Math.max(0, s.lv[k] - dt * .11); this.up.gas.fill(0); this.view_ = Math.min(1, this.view_ + dt / 1.3);
    const y = -.55 - 2.3 * Math.exp(-t * .85) * Math.sin(Math.min(t * 2.1, 40)) * (t < 6 ? 1 : 0) + .10 * Math.sin(t * 1.1); this.sky.step(dt, lerp(6, y, sm(0, .45, t)), 1, this.lift_ > 0); this.tilt = .05 * Math.sin(t * 1.3) + .10 * Math.exp(-t); if (t < 2.4 && Math.random() < dt * 40) G.fx.bubbles(V(rnd(-4, 4), y + rnd(-.2, .1), 1.2), 3, 6, -1);
  }
  closing(dt) { this.rest(dt); this.float(dt); return G.wt < 3.4; }
  over_(dt) { this.rest(dt); }
  camera(Q) {
    const k = sm(0, 1, this.view_); if (!k) return Q; const c = sm(1.7, 3.95, this.out), T = { at: [2.5 + 1.35 * c, .35], x: G.w * .5, y: G.h * .47, s: Math.min(Q.s * (.74 + .47 * c), G.w / 17, G.h * .155) };
    return { at: [lerp(Q.at[0], T.at[0], k), lerp(Q.at[1], T.at[1], k)], x: lerp(Q.x, T.x, k), y: lerp(Q.y, T.y, k), s: 1 / lerp(1 / Q.s, 1 / T.s, k) };
  }
  judge() {
    const u = this.up; if (!u && G.sim.d <= 0) return this.lose('crush', '船被压扁了', '船一直在沉，推进能顶住一会儿。趁这会儿照主阀，冻小钢球，夹走。'); if (this.out || !u) return false;
    if (u.gas[CREW] >= 1) { const c = COMPS[CREW]; G.boat.implode(CREW); G.fx.implode(V(c.c[0], c.c[1], .3), c.ri, 60); A.crush(); G.shake = 24; return this.lose('ball', '载人球胀裂了', '推进时载人球一直鼓。黄弧走到一半多就停下来：头一回抽气，再鼓就接上泄气管。'); }
    if (u.bat <= 0) return this.lose('bat', this.cut && !this.cut.done ? '没割开拖缆，电耗光了' : '电耗光了，没能浮上去', '停着也耗电。抽完气马上推进，少停几次。'); return false;
  }
  // 评分看出水时剩多少电：四成二以上才够 S；崩一个舱最多拿 A
  mark() { const b = this.up.bat, n = Math.round(b * 100); return { v: clamp(b / .565 - .3 * this.pops), note: this.pops ? `${this.pops} 个舱崩了，还剩 ${n}% 电` : `五个舱都没崩，还剩 ${n}% 电`, miss: this.pops ? '两舱一起鼓时，黄弧长的那边先拧' : '抽完气马上推进，电剩到 42%' }; }

  *run() {
    const s = G.sim; [.20, .14, .24, .20].forEach((v, k) => s.lv[k] = v); this.cine = true; yield .5; if (!this.old) { G.say('渡鸦电台：“救援艇沉没。我们深表哀悼。”', 'calm'); yield 1.9; this.shout('我还喘着气呢。', 'alert'); yield 1.0; } this.seen();
    // 一、船在往下沉，推也推不上去。照出哪只阀芯推到半途弹回来，冻小里面的钢球，夹走
    const c = this.core = G.add(new Core()); A.alarm(); yield .9; if (!this.stuck_) this.shout('船推不上去，照照主阀！', 'panic', () => !c.st && G.tool !== XR); yield () => c.done && !G.rv;
    // 二、压载铁掉下去，船往上走。水还压在四个舱里
    this.cine = true; A.seat(); G.rise = true; A.release(); G.shake = 16; G.tween(G.m, 'iron', 1, 1.2); s.lift(Math.max(.3, this.bat)); G.black = false; G.flash = .12; G.tween(G.m, 'open', 0, .8); G.jolt(13); A.buckle(); const u = this.up; yield .7; this.cine = false; this.shout(s.on ? '铁块掉了，上去！' : '铁块掉了，推进！', 'joy', () => u.h > 540);
    yield () => u.h < ONE; const p = this.bulge(PUMP, .36, .75); if (p) { this.shout('泵舱鼓了，反着拧松！', 'panic', toFix(p)); G.hud.flash(IW, 'ask'); } yield () => u.h < TWO && (!p || p.done);
    // 三、两舱一起鼓，一快一慢。然后是追钩
    const [a, b] = Math.random() < .5 ? [ELEC, GAS] : [GAS, ELEC], F = [this.bulge(a, .42, 1), this.bulge(b, .30, .72)]; this.duo = 1; this.shout('两边都鼓了，先拧黄弧长的！', 'panic', () => F.every(f => !f.done) && !G.hud.grip.t); yield () => F.every(f => f.done); this.duo = 2;
    yield () => u.h < HOOK && !G.cur; this.snag(); yield () => this.cut.done;
    // 四、最后一段：电多就停一次把气抽足，电少就边升边救
    yield () => u.h < LASTK; const m = u.vent || u.gas[CREW] < .45 ? this.bulge(MOTOR, .40, 1.1, true) : null; /* 载人球还悬着，就不再添一处 */ if (m) this.shout('快冻住推进舱！', 'panic', toFix(m)); yield () => u.h < LIGHT; if (!this.vent && !G.cur) this.shout('看见亮了，冲！', 'joy', () => !this.vent && u.h > 1); yield () => u.h <= .5; yield* this.breach();
  }
  // 破水。不再扣电，也没有人催：把箱子举起来，让镜头拍到
  *breach() {
    const s = G.sim; this.out = 1e-3; G.cancel(); for (const f of G.faults) if (!f.done && !(f instanceof Keep)) f.done = f.dead = true; if (s.on) { G.hud.hold(false); s.set(false); } G.go('all', .7); this.progress = .94; this.goal = '举起样本箱'; this.instruction = ''; A.flood(); A.release(); G.shake = 18; G.flash = .3; G.m.slosh = 1;
    yield 1.7; G.say('渡鸦电台：“……本次事故，无人生还。”', 'calm'); yield 1.0; const f = this.grab = G.add(new Grab({ label: '举起样本箱', cause: '样本都在里头', pos: this.box.o.position.clone().add(V(0, .19, .16)), reach: () => true, steps: [{ k: GR, m: 'pull', d: 94, k2: .6, way: -Math.PI / 2, h: '往上提' }] })); f.t = 1; f.looks = () => f.pos.clone().add(V(0, -.14, 0));
    f.put = p => { this.present = p ? clamp(f.q) : 0; }; f.gone = () => { if (G.state === 'play') { this.raised = true; this.present = 1; } }; this.shout('镜头在对面，把箱子举起来！', 'alert', toFix(f)); G.hud.flash(GR, 'ask'); yield () => this.raised;
    this.cine = true; this.lift_ = 1; this.goal = '样本箱举起来了'; G.go('all', .8); A.clink(); G.hud.buzz([18, 32, 22]); yield .7; this.knock([() => V(COMPS[CREW].c[0] - .5, COMPS[CREW].c[1] - .2, .9)], 1.25); yield 2.0; this.shout('沉了？看清楚。', 'alert'); yield 1.6; G.win();
  }

  // 鼓起来的舱：外面套一圈黄弧，从顶上起，走满一圈就裂，越鼓越红越粗
  paint(p) {
    const u = this.up; if (!u) { this.valves(p); return; } if (this.out) return; if (G.cur && G.cur.back && !G.cur.done) backMark(p, G.cur); if (G.cur && G.near > .5) return; const t = G.now;
    for (let k = 0; k < 5; k++) { const v = u.gas[k]; if (v < .12) continue; const c = COMPS[k], q = G.scr(V(c.c[0], c.c[1], .5)), r = c.r * q.k * (1 + .06 * v + .022 * v * Math.sin(t * (6 + v * 10))), col = hot(v * 1.25 - .15); p.arc(q.x, q.y, r); p.ink(2, col, .5); p.arc(q.x, q.y, r, -Math.PI / 2, -Math.PI / 2 + TAU * v); p.ink(4 + 4 * v, col); if (k === CREW && v > .3) sign(p, '载人球', q.x, q.y + r * .62, col); }
  }
  valves(p) { // 头一眼告诉人四只阀芯排在哪
    const f = this.core; if (!f || f.st || !f.x.on || f.x.held) { this.scan_ = 0; return; } this.scan_ = (this.scan_ || 0) + 1 / 60; if (this.scan_ > 1.12) return; const g = p.g, { a, b } = f.x.span, small = G.h < 330; g.save(); g.globalAlpha = .78 * (1 - sm(.62, 1.12, this.scan_)); g.lineWidth = 2; g.strokeStyle = '#a3eeff'; g.fillStyle = '#063645';
    for (let j = 0; j < 4; j++) { const x = lerp(a.x, b.x, j / 3), y = Math.max(57, lerp(a.y, b.y, j / 3) - f.x.h - 25); g.save(); g.translate(x, y); if (small) g.scale(.82, .54); g.beginPath(); g.roundRect(-9, -12, 18, 24, 4); g.fill(); g.stroke(); g.fillStyle = '#aceaff'; g.fillRect(-5, -9, 10, 11); g.restore(); } g.restore();
  }

  // ---- 右上角。左半边是从沟底到水面，绿线是还能升多高；右半边是五个舱，哪道黄弧长 ----
  mini(g) {
    const u = this.up, W = MW, H = MH, t = G.now, X = 36, Y = 57, SPAN = 280; g.save(); g.fillStyle = 'rgba(9,18,20,.80)'; g.beginPath(); g.roundRect(0, 0, W, H, 7); g.fill(); g.beginPath(); g.roundRect(0, 0, W, H, 7); g.clip();
    if (!u) { this.valve_(g); g.restore(); return; }
    const y = h => Y - 8 - (u.h - h) * 46 / SPAN, top = y(0), r = this.r_ = damp(this.r_ ?? this.reach(), this.reach(), 14, 1 / 60), over = r >= u.h, e = Math.max(over ? Math.max(top, 3) : y(u.h - r), 3), c = r < 55 && !over ? STOP_ : LINE_; g.save(); g.beginPath(); g.rect(0, 0, 72, H); g.clip();
    const w = g.createLinearGradient(0, Math.min(0, top), 0, H); w.addColorStop(0, lerpc(u.h)); w.addColorStop(1, '#0a1a22'); g.fillStyle = w; g.fillRect(0, 0, 72, H); g.fillStyle = ROCK_; for (let i = -1; i < 5; i++) { const q = (i * 18 + (u.start - u.h) * 46 / SPAN % 18); g.beginPath(); g.moveTo(0, q); g.lineTo(7, q + 6); g.lineTo(4, q + 13); g.lineTo(0, q + 18); g.moveTo(72, q + 4); g.lineTo(65, q + 11); g.lineTo(69, q + 17); g.lineTo(72, q + 22); g.fill(); }
    if (top > 0) { g.fillStyle = '#ffe9b8'; g.fillRect(0, 0, 72, top); g.fillStyle = '#e9fbff'; for (let i = 0; i < 72; i += 8) g.fillRect(i, top - 1 + Math.sin(t * 2 + i) * .7, 6, 2.4); }
    if (!this.cut?.done && u.h > HOOK - 60) { const q = y(HOOK) + 4, on = !!this.cut; if (q > -8 || on) { g.strokeStyle = on ? STOP_ : WARN_; g.lineWidth = 2; g.beginPath(); const Q = on ? Y - 4 : q; g.moveTo(58, H); g.lineTo(58, Q); g.arc(53.5, Q, 4.5, 0, Math.PI, true); g.stroke(); } }
    if (Y - 7 - e > 1.5) { g.beginPath(); g.moveTo(X, Y); g.lineTo(X, e + (over || e <= 3 ? 5 : 0)); g.strokeStyle = 'rgba(6,14,14,.9)'; g.lineWidth = 8; g.stroke(); g.strokeStyle = c; g.lineWidth = 4.5; g.stroke(); } if (over || e <= 3) { g.beginPath(); g.moveTo(X - 6, e + 7); g.lineTo(X, e - 1); g.lineTo(X + 6, e + 7); g.fillStyle = c; g.fill(); } else { g.fillStyle = STOP_; g.fillRect(X - 7, e - 1, 14, 3); label(g, Math.round(r) + '米', 20, clamp(e + 1, 9, 44), c); }
    g.translate(X, Y); g.rotate(-.35 * G.sim.push); g.fillStyle = '#0b1414'; g.beginPath(); g.ellipse(0, 0, 12, 7, 0, 0, 7); g.fill(); g.fillStyle = '#f3b61f'; g.beginPath(); g.ellipse(0, 0, 10.2, 5.2, 0, 0, 7); g.fill(); g.fillRect(-5, -8, 6, 5); g.fillStyle = '#cfeef0'; g.beginPath(); g.arc(5, 0, 2.8, 0, 7); g.fill(); g.restore();
    // 五个舱
    for (let k = 0; k < 5; k++) { const c = COMPS[k], x = 115 + (c.c[0] + .6) * 9.2, yy = 37 - c.c[1] * 10.2, r = c.r * 8.1, v = u.gas[k], bad = u.broken[k]; g.beginPath(); g.arc(x, yy, r, 0, 7); g.fillStyle = bad ? '#13262c' : '#24464c'; g.fill(); g.save(); g.clip(); g.fillStyle = 'rgba(90,205,215,.75)'; g.fillRect(x - r, yy + r - 2 * r * (bad ? 1 : G.sim.lv[k]), 2 * r, 2 * r); g.restore(); g.lineWidth = 1.4; g.strokeStyle = bad ? '#56696c' : '#b9cfcd'; g.stroke(); if (bad) { g.beginPath(); g.moveTo(x - 5, yy - 5); g.lineTo(x + 5, yy + 5); g.moveTo(x + 5, yy - 5); g.lineTo(x - 5, yy + 5); g.strokeStyle = STOP_; g.lineWidth = 2.4; g.stroke(); continue; } if (v > .03) { g.beginPath(); g.arc(x, yy, r, -Math.PI / 2, -Math.PI / 2 + TAU * v); g.lineWidth = 2.6 + 2 * v; g.strokeStyle = hot(v * 1.25 - .15); g.stroke(); } }
    g.restore();
  }
  // 还在沉：四只阀芯，都在往下推。哪只弹回来，得拿探针看
  valve_(g) { const s = G.sim, k = clamp(1 - s.d / DEEP), t = G.now; g.fillStyle = '#3c4f4e'; g.beginPath(); g.moveTo(0, MH); g.lineTo(0, 20); g.lineTo(16, 34); g.lineTo(22, MH); g.moveTo(MW, MH); g.lineTo(MW, 16); g.lineTo(MW - 20, 36); g.lineTo(MW - 24, MH); g.fill(); const y = lerp(16, 56, k); g.fillStyle = STOP_; g.fillRect(20, 62, MW - 42, 3); label(g, '压扁', 112, 54, STOP_); g.save(); g.translate(70, y); g.rotate(.06 * Math.sin(t)); g.fillStyle = '#f3b61f'; g.beginPath(); g.ellipse(0, 0, 13, 6.6, 0, 0, 7); g.fill(); g.fillRect(-6, -10, 7, 6); g.fillStyle = '#cfeef0'; g.beginPath(); g.arc(6, 0, 3.4, 0, 7); g.fill(); g.restore(); g.strokeStyle = STOP_; g.lineWidth = 2.2; for (let i = 0; i < 2; i++) { const a = y + 11 + i * 6 + (t * 8) % 6; if (a < 57) { g.beginPath(); g.moveTo(64, a - 3); g.lineTo(70, a + 1); g.lineTo(76, a - 3); g.stroke(); } } }
}
