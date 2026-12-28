// 第三场 拆东补西：没有备件，只有左右平不平。水平管里的气泡跑向哪边，就从哪边拆一只，或者给另一边的空座补一只
// 缸烧红了会炸：爬升时炸得快，滑翔时慢一半。赶在炸之前拔下来，塞子搁在架子上凉一凉还能用；炸了就没了
// 歪着的时候越爬越歪，歪过头先掉一大截高度，不判输；真栽进雪里才输。后半场桨尖被铁链打断，两边一样多也会歪
import { drawLevel } from './flight-level.js';
import { THREE, V, damp, clamp, lerp, rnd, sm, TAU } from './kit.js';
import { G } from './game.js';
import { P } from './engine.js';
import { A } from './engine-audio.js';
import { side, plugRings } from './engine-sim.js';
import { GR } from './gear.js';
import { Fault } from './chain.js';
import { Union, Seam, Valve } from './faults.js';
import { makeFlyby } from './engine-runway.js';
import { Pass, OVER } from './engine-pass.js';
import { Rack, Stub } from './engine-rack.js';
import { Cut, makeCrate } from './engine-notice.js';
import { Ep, ALL, pick } from './engine-ep.js';

export const RULE = {
  sag: [0, 1.6, 4.4, 7],                     // 歪一格、两格、三格，每秒多掉几米
  skew: [11, 6.5, 5], push: 2.2, hand: .5,   // 滑翔时歪几秒就翻下去；爬升时快几倍；手上正拆着装着，只算一半
  dip: [80, 1.6], first: 14,                 // 翻下去掉几米、掉几秒；头一回至少留这么多米离地
  fuse: 4.6, slow: .5, cool: 6, burnt: 14,   // 爬升时红几秒就炸，滑翔时走得多慢；抢下来的凉几秒，那个座几秒里装不了
  bad: .07,                                  // 每处坏的少几成劲
};
export const ROUTE = { name: '离雪岭', goal: 'ridge', len: 2700, pts: [[-200, 90], [0, 90], [300, 96], [540, 120], [740, 196], [890, 258], [960, 262], [1080, 190], [1330, 160], [1600, 180], [1810, 262], [1960, 322], [2040, 326], [2150, 264], [2330, 270], [2510, 334], [2660, 394], [2700, 398], [2810, 330], [3000, 220], [4000, 120]] };
const OFF = V(.62, -.46, .3), gap = (a, b) => Math.min((a - b + 9) % 9, (b - a + 9) % 9), half = s => ALL.filter(k => side(k) === s);

// 每个缸上都挂着一处“能动的地方”：响着的能拆，空的能装。不算坏处，不催人
class Slot extends Fault {
  constructor(o) { super({ slot: 1, quiet: true, label: '', pos: P(o.k, 0, 3.5, .66), ...o }); } get c() { return G.e.cyls[this.k]; } part() { return this.c.plug; }
  at0(p) { this.c.plug.position.copy(this.c.g.worldToLocal(p.clone())); }
  next(q) { this.qs.push(q); this.done = true; if (G.held === this) G.drop(.25); G.ep.did(this, clamp(Math.round(q - Math.min(2, this.bad)), 1, 4)); }
}
class Pull extends Slot { // 响着的：把火花塞拔下来
  constructor(k) { const a = (90 - 40 * k) * TAU / 360, y = -Math.sin(a); super({ k, steps: [{ k: GR, m: 'pull', d: 84, k2: .6, way: Math.atan2(y > 0 ? y * .35 : y, Math.cos(a)), h: '往外拖，拔下来', t: [1.7, 3.4, 7] }] }); }
  put(p) { if (this.done) return; this.c.wire.visible = !p; if (p) this.at0(p); else this.c.plug.position.set(0, 3.5, .49); }
}
class Fit extends Slot { // 空的：把架子上那只装进去
  constructor(k) { super({ k, off: OFF, steps: [{ k: GR, m: 'fit', want: 'plug', h: '拖进孔里', t: [1.7, 3.4, 7] }] }); }
  get want() { return G.cur === this && G.got || G.ep.canFit?.(this.k) ? 'plug' : null; }
  put(p) { if (this.done) return; this.c.plug.visible = !!p; if (p) this.at0(p); }
}

export class Ep3 extends Ep {
  id = 3; goal = '翻过雪岭'; fail = '撞上雪坡了'; low = '要贴到雪坡了！'; look = { rain: .25, warm: .12, alt: .75 };
  tune = { start: 320, speed: 21, sink: [3, .30], climb: [-9, 11], view: [30, 600], route: ROUTE };
  live = false; on = Array(9).fill(true); glow = Array(9).fill(1); burnt = Array(9).fill(0); n = 9; bal = 0; off = 0; spare = 0; rack = []; hot = null; skew = 0; dip = 0; dips = 0; saved = 0; lost = 0; scrape = 0; grace = 0; up = 0; fin = 0; fly = 0; soon = 0; cut = 1; crest = -1.5; roll = 0; rv = 0; ball = 0; bv = 0; pair = []; show3 = 0;
  // bal 右边比左边多几只，正数气泡在右；off 桨缺一截算偏多少；spare 凉透了的备件；rack 还烫着的，各剩几秒；hot 正烧红的那只；skew 歪到几成，满了就翻下去；dip 正在往下掉，还剩几秒；soon 铁链就要来了，别快进
  proof = { seconds: 3.5, at: 2.7, make: () => makeCrate(true), cues: [[.86, () => { A.clang(1); A.burst(); }], [1.4, () => A.slip()], [2.3, () => A.clink()]] };

  get pitch() { return G.h < 330 ? .25 : .5; } // 顶上横着水平管，抬头低头少晃一点，别把上面两只缸推到管子后面
  works(k) { return this.on[k]; }
  get real() { return G.faults.filter(f => !f.done && !f.slot); } // 真的坏处
  get asks() { return !!(this.bal || this.hot); } // 眼睛和右手正有事要管
  get flyIn() { return this.fly > 0 && this.fly < 1.7; }
  usable(k) { return k > 0 && !this.on[k] && !(this.burnt[k] > 0); }
  // 歪着：装轻的那边。平着：手里有两只、两边都有空座，才成对往回装
  canFit(k) { if (!this.live || this.up || this.hot || !this.spare || !this.usable(k)) return false; if (this.bal) return side(k) === (this.bal > 0 ? 0 : 1); return this.spare > 1 && !this.real.length && half(side(k) ^ 1).some(j => this.usable(j)); }
  get canLoad() { return ALL.some(k => this.canFit(k)); }

  slot(k, has) { for (const f of G.faults) if (f.slot && f.k === k && !f.done) f.done = f.dead = true; const c = G.e.cyls[k]; this.on[k] = has; c.out = has ? 0 : 1; c.plug.visible = c.wire.visible = has; c.plug.position.set(0, 3.5, .49); G.add(new (has ? Pull : Fit)(k)); this.count(); }
  count() { let r = 0, l = 0, n = 0; for (const k of ALL) if (this.on[k]) { n++; const s = side(k); if (s > 0) r++; else if (!s) l++; } this.n = n; this.bal = r - l + this.off; }
  // 拆了、装了：扶平了才记分，歪得更狠就说一声，原路能装回去
  did(f, q) {
    const a = Math.abs(this.bal), out = f instanceof Pull, k = f.k, p = f.hole(), save = out && this.hot?.k === k; if (out) { A.pull(); const s = this.real.find(s => s.k === k); if (s) { s.done = true; s.gone(); } } else { A.zap(); G.fx.spark(p, 14, 3, [2, 4, 7]); }
    if (save) { this.hot = null; this.saved++; this.rack.push(RULE.cool); this.burnt[k] = RULE.burnt; G.fx.steam(p, 8, { a: .5, s1: .9 }); A.seat(); G.hud.buzz([16, 30, 18]); } else this.spare += out ? 1 : -1;
    this.slot(k, !out); const b = Math.abs(this.bal); if (save) G.rate(q, p, { w: 1 }); else if (b < a) G.rate(q, p, { w: 1 }); else if (a || out) { G.word(a ? '更歪了' : '歪了', 0); A.slip(); this.skew = Math.min(.8, this.skew + .12); G.hud.buzz([50, 30, 70]); } else G.word('另一边再装一只', 2);
    if (!b && a) { A.seat(); G.hud.buzz([14, 30, 14]); }
  }
  // 烧红一只。t 是爬升时几秒以后炸
  redden(k, t = RULE.fuse) { if (k == null || this.hot) return false; G.got = null; this.hot = { k, t, all: t }; A.alarm(); if (!G.hard && !G.cur && G.tool !== GR) G.hud.flash(GR, 'ask'); return true; }
  choose(s) { const ok = k => this.on[k] && G.cur?.k !== k && !this.real.some(f => f.k === k), E = ALL.filter(k => !this.on[k]); for (const L of [half(s), half(s ^ 1)]) { const q = L.filter(ok), up = q.filter(k => k !== 4 && k !== 5), a = up.filter(k => !E.some(j => gap(j, k) < 2)), z = a.length ? a : up.length ? up : q; if (z.length) return pick(z); } return null; } // 最底下两只挨着工具栏，尽量不挑
  burst(k) {
    const c = G.e.cyls[k], p = P(k, 0, 3.5, .8); if (G.cur && G.cur.k === k) G.go('all', .4); this.hot = null; this.lost++; c.plug.children[1].material = G.e.M.black; G.parts.toss(c.plug); c.plug.children[1].material = G.e.M.ceramic; c.soot = 1; const r = this.real.find(f => f.k === k); if (r) { r.done = true; r.gone(); } this.slot(k, false);
    G.fx.spark(p, 26, 5); G.fx.pop(p, 1.5, [4, 1.7, .4]); G.fx.smoke(p, 6, .04, { s1: 1.3, life: 1.3 }); A.burst(); G.shake = 16; G.flash = .35; G.hud.buzz([50, 30, 80]); if (this.live) this.yell('炸了一只！', 'panic', () => this.bal !== 0);
  }
  // 真的坏处：放在响着的缸上，离别的坏处和空座隔开一个
  put(C, s) { const o = this.real; for (const L of [half(s), half(s ^ 1)]) { const q = L.filter(k => this.on[k] && this.hot?.k !== k && G.cur?.k !== k && !o.some(f => gap(f.k, k) < 2)); if (q.length) return G.add(new C(pick(q))); } return null; }

  step(gd) {
    const s = G.sim, R = RULE; this.count(); this.shuts(); if (this.stop || s.still > 0) return; if (!this.live) return; if (this.up) { this.up += gd; return; } this.t += gd; this.grace = Math.max(0, this.grace - gd); for (const k of ALL) this.burnt[k] = Math.max(0, this.burnt[k] - gd);
    this.rack = this.rack.map(q => q - gd).filter(q => q > 0 || (this.spare++, A.click(.7), false)); const push = s.up && s.thrust > .3, h = this.hot; if (h && (h.t -= gd * (push ? 1 : R.slow)) <= 0) this.burst(h.k);
    const b = Math.min(3, Math.abs(this.bal)); if (b && !(this.dip > 0)) { this.skew += gd / R.skew[b - 1] * (push ? R.push : 1) * (G.cur?.slot || G.got ? R.hand : 1); if (this.skew >= 1) this.tumble(); } else if (!b) this.skew = Math.max(0, this.skew - gd * .6); this.dip = Math.max(0, this.dip - gd);
    G.failText = this.dip > 0 || b && this.skew > .5 ? '歪着栽进雪里了' : this.fail; if (s.x >= s.len) { this.up = .01; G.progress = 1; if (G.cur) G.go('all', .4); this.yell('抬头，翻过去！', 'joy', null, true); }
  }
  tumble() { this.dips++; this.dip = RULE.dip[1]; this.skew = .3; A.clang(1); A.whoosh(); G.shake = 20; G.hud.buzz([80, 40, 80]); this.yell('栽下去了，快扶平！', 'panic', () => this.dip > 0 || this.bal !== 0, true); this.rv += (this.bal < 0 ? 1 : -1) * 2.6; }
  env(e) { super.env(e); const R = RULE; e.power = Math.max(0, e.power - R.bad * this.real.length); e.sag += R.sag[Math.min(3, Math.abs(this.bal))]; if (this.dip > 0) { e.sag += R.dip[0] / R.dip[1]; if (this.dips < 2 && G.sim.clear < R.first) e.sag = 0; } if (!this.live || this.up) e.hold = true; }
  // 歪着硬爬快翻下去了，先喊收油；别的照平常
  urge(s) { this.why = ''; if (!this.live || this.up || this.flyIn) return null; const u = super.urge(s); if (!u && s.up && this.bal && this.skew > .55 && s.since > 2 && s.spare() > 3) { this.why = '要翻了'; return 'down'; } return u; }
  tick(gd, dt) { super.tick(gd, dt); if (this.why && this.press) G.act.advice = this.why; }
  open(s) { return super.open(s) && this.live && !this.hot && !this.bal && !(this.soon && s.x > 1400) && this.t > 6; }
  // 烫过头：又烧红一只，红得更快
  event() { if (!this.hot && this.redden(this.choose(this.bal < 0 ? 1 : 0), 2.6)) this.yell('烧过头，又红一只！', 'panic', () => !!this.hot); }
  // 头一回擦到雪坡，压着雪面弹起来；再碰就是真撞了
  touch() { const s = G.sim; if (this.grace > 0) { s.alt = s.ground(s.x) + 6; s.vs = Math.max(s.vs, 4); return true; } if (this.scrape || G.hard && this.dip > 0) return false; this.scrape = 1; this.grace = 2.4; this.dip = 0; s.alt = s.ground(s.x) + 14; s.vs = 9; A.burst(); A.clang(1); G.shake = 24; G.flash = .5; G.hud.buzz([60, 40, 90]); for (let i = 0; i < 26; i++) G.fx.smoke(V(rnd(-4, 4), rnd(-4.6, -3.4), rnd(.6, 1.6)), 1, .9, { a: .6, vx: rnd(-1, 1), vy: rnd(1.4, 3.6), s1: rnd(1.2, 2.2), life: rnd(.8, 1.6) }); this.yell('擦到雪了，拉起来！', 'panic', () => this.grace > 0, true); return true; }
  margin() { return clamp(.30 + .40 * clamp((this.n - 3) / 5) + .30 * clamp((G.sim.alt - ROUTE.pts[17][1]) / 40) - .18 * this.dips - .18 * this.scrape); }
  gradeFlight(r) { r.text = `${this.n} 缸翻过雪岭，抢下 ${this.saved} 只`; if ((this.dips || this.scrape) && r.rank === 'S') r.rank = 'A'; r.score = G.score = Math.round(15000 * r.v + 1000 * clamp(this.saved / 3)); }

  // 现在画哪几个标记：歪了才画。有备件画轻的那边的空座，没有就画重的那边的好缸。标记之间隔开一个缸，手指点得开
  rings() {
    if (!this.live || this.up || this.hot || this.flyIn) return []; const fit = this.canLoad; if (!this.bal && !fit) return []; const hi = this.bal > 0 ? 1 : 0; let m = 0; for (const k of ALL) if (fit ? this.canFit(k) : this.on[k] && side(k) === hi) m |= 1 << k; const up = m & ~(1 << 4 | 1 << 5); return plugRings(up || m);
  }
  // 一次只管一样：红着的时候只点得中那一只；歪着只管拆装；平了才轮到真的坏处
  shuts() {
    const got = !!G.got, L = this.real, busy = !!(this.bal || this.hot); for (const f of L) f.quiet = busy && G.cur !== f; for (const f of G.faults) { if (!f.slot || f.done) continue; if (G.cur === f && !this.up) { f.shut = false; continue; } const fit = f instanceof Fit; f.shut = !this.live || !!this.up || !f.k || (this.hot ? this.hot.k !== f.k || got : fit ? !f.want : got || !this.bal && (L.length > 0 || G.tool !== GR)); } }

  // 头一回：时间停住，抓钳一直闪，直到动手。想先抢高度的点爬升，也马上放行
  *teach(text, ok) { this.stop = true; let n = 0; const go = () => ok() || !this.stop || G.sim.up; this.mate(text, 'alert', () => !go()); yield d => { if ((n -= d) <= 0 && G.tool !== GR) { n = 1.5; G.hud.flash(GR, 'ask'); } if (G.sayT > 5 && !go()) this.mate(text, 'alert', () => !go()); return go(); }; this.stop = false; }
  *run() {
    const s = G.sim, first = this.first('s3'), at = x => () => s.x >= x, clear = x => () => !this.bal && !this.hot && !G.cur && !G.got || s.x > x, touched = C => G.faults.some(f => f instanceof C && f.touched), way = () => this.bal > 0 ? ['右', '左'] : ['左', '右']; ALL.forEach(k => this.slot(k, true)); this.t0 = 0; yield .8; this.burst(2); yield 1.2;
    if (!this.told.s3) { this.tell('s3'); yield* this.show(new Cut({ make: () => makeCrate(false), dur: 4.7, lines: [[0, '', ''], [2.2, '阿岚', '那就从好的上头拆。']], cues: [[.62, () => A.creak()], [.95, () => A.clang(.6)], [1.88, () => { A.clang(.8); A.slip(); }]] })); }
    this.live = true; yield .4; if (first) { yield .5; if (this.bal) yield* this.teach('气泡偏左，从左边拆一只。', () => touched(Pull) || !this.bal); } else this.yell('没有备件，从好的上头拆！', 'alert', () => this.bal !== 0 && !this.hot);
    // 第一处真的坏处，接着头一只烧红的：正在第一道雪坡前头，手是空的，先抢塞子还是先抢高度由玩家定
    yield clear(330); yield .7; if (s.x < 400) { const f = this.put(Union, 0); if (f) this.yell('接头松了！', 'panic', () => !f.done); } yield () => !G.cur && !this.bal || s.x > 470; if (s.x < 540) yield* this.key('up', '点「爬升」，虚线会抬高。', true);
    yield () => s.x > 480 && !this.bal && !G.cur || s.x > 600; this.redden(this.choose(1)); if (this.first('red')) { this.tell('red'); this.mate('红的快炸了。滑翔能多撑几秒。', 'alert', () => !!this.hot && !G.cur); } yield () => !this.hot;
    if (this.saved && this.first('rack')) { this.tell('rack'); this.mate('刚拔的还烫，先搁着。', 'calm', () => this.rack.length > 0 && !G.cur); } if (this.bal && this.canLoad && this.first('fit')) { yield .8; if (this.bal && !G.cur && !G.got) { this.tell('fit'); const [a, b] = way(); yield* this.teach(`气泡偏${a}，往${b}边装一只。`, () => !!G.got || touched(Fit) || !this.bal); } }
    yield clear(900); yield () => s.x > 780; yield .4; { const f = this.put(Seam, 0); if (f) this.yell('窗缝裂了！', 'panic', () => !f.done); }
    yield () => s.x > 1060 && !this.bal && !G.cur || s.x > 1200; this.redden(this.choose(0)); yield () => !this.hot; yield clear(1330); yield 1; if (s.x < 1420) { const f = this.put(Valve, 1); if (f) this.yell('气门粘住了！', 'panic', () => !f.done); }
    // 铁链打掉一截桨。先让人看见断口和气泡，过一会儿才有新的坏处
    this.soon = 1; { let q = 0; yield d => { q = !this.bal && !G.cur && !G.got && !G.hud.grip.touch && !this.real.length ? q + d : 0; return s.x > 1460 && q > .5 || s.x > 1640 && !G.cur && !G.got; }; } this.drop = Math.random() < .5 ? 1 : -1; this.fly = .01; A.whoosh(); this.yell('渡鸦甩铁链了！', 'panic', () => this.fly < 1.7); yield () => this.fly > 1.7;
    this.off = this.drop; this.cut = .55; this.count(); this.skew = 0; A.clang(1); A.burst(); G.shake = 24; G.flash = .5; G.mo = 1.7; this.show3 = 1; G.hud.buzz([80, 40, 80]); G.fx.spark(V(this.off * 3.4, 2.6, .9), 26, 6); yield .5; this.yell('桨尖断了！', 'panic', () => this.bal !== 0); yield 2.4; if (this.first('chip')) { this.tell('chip'); this.mate('两边一样多也会歪，看气泡。', 'alert', () => this.bal !== 0 && !G.cur); } this.soon = 0;
    yield clear(1840); yield () => s.x > 1700; yield 1; { const f = this.put(Union, 1); if (f) this.yell('铁链刮松了接头！', 'panic', () => !f.done); }
    yield () => s.x > 2080 && !this.bal && !G.cur || s.x > 2220; this.redden(this.choose(this.off > 0 ? 0 : 1)); yield () => !this.hot; yield clear(2360); yield 1; if (s.x < 2440) { const f = this.put(Seam, 1); if (f) this.yell('窗缝裂了！', 'panic', () => !f.done); }
    yield at(2470); this.yell('雪岭就在前头！', 'alert', () => !this.bal && !this.hot); yield () => this.up > .5; G.win();
  }

  // ---- 画面 ----
  draw3(dt) {
    const F = G.flame, s = G.sim, t = G.now; this.pair = this.rings(); F.show(true); if (this.up) this.over(dt);
    // 歪：整个画面跟着倒，像真的在栽；气泡慢半拍，晃两下才停
    const to = this.up ? 0 : clamp(this.bal, -3, 3), a = -Math.sign(to) * ([0, .15, .23, .29][Math.abs(to)] + .10 * this.skew), h = Math.min(dt, .033); if (!G.paused) { this.rv += ((a - this.roll) * 26 - this.rv * 4.6) * h; this.roll += this.rv * h; this.bv += ((clamp(to * .5, -1, 1) - this.ball) * 34 - this.bv * 5) * h; this.ball += this.bv * h; } this.tilt = this.roll / .060; G.lean = this.tilt;
    for (const k of ALL) { const c = G.e.cyls[k], L = this.on[k], r = this.hot?.k === k, v = r ? 1 - this.hot.t / this.hot.all : 0, g = this.glow[k] = damp(this.glow[k], L ? 1 : 0, L ? 9 : 6, dt), z = r ? 1.25 + .75 * Math.sin(t * (14 + 26 * v)) : 1; c.keep = .66 * g; c.dim = .9 * (1 - g); if (r) c.temp = 1.15; else if (!L) c.temp = Math.min(c.temp, this.burnt[k] > 0 ? .9 : .4); F.a[k].set(g * z * .9, .92 * (1 - g), -1, c.beat || 0); F.b[k].set(0, 0, 0, 0); if (r && Math.random() < dt * 22) { G.fx.spark(P(k, 0, 3.5, .8), 4, 2.6); if (Math.random() < .3) A.nz(.03, 4200, 3, .14); } if ((r || this.burnt[k] > 0) && Math.random() < dt * 9) G.fx.smoke(P(k, 0, 3.5, .8), 1, .05, { s0: .15, s1: .7, life: .8, a: r ? .5 : .28 }); }
    F.step(dt, G.near, 0); if (this.fly && this.fly < 3.4 && !G.paused) this.fly += dt * G.slow; this.flyby.step(G, this.fly, this.drop); const R = RULE.cool; this.rk.step(dt, [...this.rack.map(q => clamp(q / R)), ...Array(this.spare).fill(0)].slice(0, 4), this.live && !this.up && !G.over && G.near < .4 && G.view === 'all');
    const q = clamp(s.x / s.len), z = this.up ? -1.9 : -1.5 + 1.42 * q ** 2 + .4 * q * clamp((440 - s.alt) / 160, -.6, 1); this.crest = damp(this.crest, z, 2.4, dt); G.crest.step(this.crest, G.w / G.h);
    const m = G.e.disc, u = G.e.propMat.uniforms; u.cut.value = this.cut; this.show3 = damp(this.show3, G.mo > 0 && this.off ? 1 : 0, 7, dt); this.stub.step(this.show3, G.e.ang); u.v.value = 1 - .8 * this.show3; if (!m.chip) { m.chip = 1; m.onBeforeRender = () => { if (!(G.ep instanceof Ep3)) u.cut.value = 1; if (Ep3.sun && !(G.ep instanceof Ep3 && G.ep.fin)) Ep3.rim(0); }; }
  }
  map() { return { tilt: clamp(this.roll * 2.2, -.9, .9) }; }
  // 结尾两秒半：镜头往后拉，机器让到上半边；雪岭过去，天亮开，露出山谷
  over(dt) {
    const t = this.fin += dt, c = G.cam, k = sm(0, 1.1, t), a = .055 * sm(0, .5, t) - .135 * sm(OVER - .1, OVER + 1, t), W = G.w, H = G.h, up = V(1, 0, 0), S = this.pass, y = G.sky.u.alt;
    c.position.addScaledVector(V(0, 0, 1).applyQuaternion(c.quaternion), (Math.max(G.dist * 1.04, 31.5) - G.dist) * k); c.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(up, a)); c.setViewOffset(W, H, G.ox * (1 - k), lerp(G.oy, H * .165, k) + H / 2 / Math.tan(c.fov * Math.PI / 360) * Math.tan(a), W, H); c.updateMatrixWorld();
    G.dawn = Math.max(G.dawn, .92 * sm(.2, 2, t)); this.a0 ??= y.value; y.value = lerp(this.a0, .30, sm(.3, 1.5, t)); Ep3.rim(sm(.4, 1.8, t)); S.step(t, G.dawn);
    if (!this.hit && t > OVER - .12) { this.hit = 1; G.shake = 9; A.whoosh(); }
  }
  // 右后方那盏轮廓灯临时当太阳用，挪到右边低处，照亮机器的金属；0 是原来的样子
  static rim(v) { Ep3.sun = v > 0; const l = Ep3.lamp ||= G.flame.m.parent.children.find(o => o.isDirectionalLight && !o.castShadow), c = Ep3.cold ||= { c: l.color.clone(), p: l.position.clone() }; l.color.setRGB(lerp(c.c.r, 8.5, v), lerp(c.c.g, 3.7, v), lerp(c.c.b, 1.1, v)); l.position.set(lerp(c.p.x, 11, v), lerp(c.p.y, 4.5, v), lerp(c.p.z, 5.5, v)); }
  draw(p) { if (!this.live || this.up) return; const g = p.g; if (this.dip > 0) { const q = g.createLinearGradient(0, G.h, 0, G.h * .5); q.addColorStop(0, `rgba(255,70,40,${.5 * clamp(this.dip)})`); q.addColorStop(1, 'rgba(255,70,40,0)'); g.fillStyle = q; g.fillRect(0, 0, G.w, G.h); } if (!G.cur && G.view === 'all') { this.marks(g); this.level(g); } }
  // 能动的缸：好缸是绿的方括号，空座是蓝的加号，烧红的是一圈倒数，都和坏处的黄圈不一样
  marks(g) {
    const t = G.now, big = G.h < 330 ? 17 : 21; for (const k of this.pair) { const f = G.faults.find(f => f.slot && !f.done && f.k === k); if (!f || f.shut) continue; const s = G.scr(f.hole()), fit = !this.on[k], c = fit ? '#7fe0ff' : '#9df06a', r = big + (this.bal && !this.press ? Math.sin(t * 5) * 1.2 : 0); for (const [w, q] of [[6, 'rgba(8,16,14,.85)'], [2.8, c]]) { g.lineWidth = w; g.strokeStyle = q; g.beginPath(); if (fit) { g.arc(s.x, s.y, r, 0, TAU); g.moveTo(s.x - 6, s.y); g.lineTo(s.x + 6, s.y); g.moveTo(s.x, s.y - 6); g.lineTo(s.x, s.y + 6); } else for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(s.x + a * r, s.y + b * r * .45); g.lineTo(s.x + a * r, s.y + b * r); g.lineTo(s.x + a * r * .45, s.y + b * r); } g.stroke(); } }
    const h = this.hot; if (!h) return; const s = G.scr(P(h.k, 0, 3.5, .66)), r = big + 5; for (const [w, q, e] of [[7, 'rgba(8,14,16,.85)', 1], [4, '#ff5c3a', clamp(h.t / h.all)]]) { g.lineWidth = w; g.strokeStyle = q; g.beginPath(); g.arc(s.x, s.y, r, -TAU / 4, -TAU / 4 + TAU * e); g.stroke(); }
  }
  // 水平管和看到的机身共用同一个带阻尼的滚转量。越快翻下去，红得越厉害
  level(g) {
    const T = G.hud.box.solid[1], compact = G.h < 330 || G.w < 707, width = Math.min(compact ? 226 : 294, T.r - T.l), height = Math.min(compact ? 42 : 54, T.b - T.t + 4);
    drawLevel(g, { x: (T.l + T.r) * .5, y: (T.t + T.b) * .5, width, height, compact, tilt: clamp(this.ball, -1, 1), danger: this.bal ? Math.max(.2, this.skew) : 0, t: G.now });
  }
  dispose() { super.dispose(); this.pass?.hide(); this.flyby?.hide(); this.rk?.hide(); this.stub?.step(0); G.e.still(0); Ep3.rim(0); G.e.propMat.uniforms.cut.value = 1; }
  start() { super.start(); Ep3.rim(0); const S = G.flame.m.parent; this.flyby = Ep3.flyby ||= makeFlyby(S); this.pass = Ep3.pass ||= new Pass(S, () => G.ep instanceof Ep3 && !!G.ep.up); this.rk = Ep3.rack ||= new Rack(S, G.e.cyls[0].plug); this.stub = Ep3.stub ||= new Stub(S); G.noCards = true; }
}
