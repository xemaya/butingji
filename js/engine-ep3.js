// 第三场 拆东补西：没有备件，火花塞一个接一个炸。左右两边响得一样多才稳，歪了气泡就跑到高的那边
// 每次歪了只动一下就平：手里没有备件，从气泡那边拆一个好的；手里有，装到另一边的空缸。拆了又装，会歪到另一边去
// 下一个炸的总在没风那边。歪着的时候又有一个要炸，拆装都先停：换边，让气泡那边炸，炸完自己就平
// 后半场桨被铁链打掉一截：左右一样多也歪，不能再数缸，只能看气泡
import { THREE, V, damp, clamp, lerp, rnd, sm, TAU } from './kit.js';
import { G } from './game.js';
import { P } from './engine.js';
import { A } from './engine-audio.js';
import { side, plugRings } from './engine-sim.js';
import { GR } from './gear.js';
import { Fault } from './chain.js';
import { Union, Seam } from './faults.js';
import { makeFlyby } from './engine-runway.js';
import { Pass, OVER } from './engine-pass.js';
import { Ep, ALL, half, pick } from './engine-ep.js';

export const RULE = {
  rate: [-34, -26, -18, -11.5, -6.8, -5, -3.8, -2.6, -1.2, 1], hard: 1.12, // 响几个缸时每秒涨跌几米；严苛掉得更快
  tilt: [0, 5.2, 14, 21], wrong: 95, late: 7, grow: 1.1, shake: 12, slow: .5,          // 歪一格、两格每秒多掉几米；弄得更歪，当场栽下去 wrong 米；歪过 late 秒越掉越快；歪满 shake 秒震坏一处；手上正拆着装着，只算 slow 成
  let: 11, worse: .5,                                                     // 坏处放着 let 秒不修，每秒再多掉 worse
  rest: 6.4, calm: 8.6, most: 15, warn: 4, dodge: 8, all: 5, before: 4,                       // 扶平几秒以后才来下一个，铁链以后隔 calm 秒，最多拖几秒；炸以前亮几秒；换边最多躲几秒；一共炸几个，铁链以前最多几个
  twin: 3, soon: .05, long: 4.6,                                           // 第几个炸完紧跟着又来一个，隔几秒亮，亮几秒
  chain: 40, out: 74,                                                     // 几秒以后铁链砸下来；几秒到雪岭
};
const OFF = V(.62, -.46, .3), gap = (a, b) => Math.min((a - b + 9) % 9, (b - a + 9) % 9);
// 每个缸上都挂着一处“能动的地方”：响着的能拆，空的能装。不算坏处，不催人
class Slot extends Fault {
  constructor(o) { super({ slot: 1, quiet: true, label: '', pos: P(o.k, 0, 3.5, .66), ...o }); } get c() { return G.e.cyls[this.k]; } part() { return this.c.plug; }
  at0(p) { this.c.plug.position.copy(this.c.g.worldToLocal(p.clone())); }
  next(q) { this.qs.push(q); this.done = true; if (G.held === this) G.drop(.25); G.ep.did(this, clamp(Math.round(q - Math.min(2, this.bad)), 1, 4)); }
}
class Pull extends Slot { // 好缸：把火花塞拔下来
  constructor(k) { const a = (90 - 40 * k) * TAU / 360, y = -Math.sin(a); super({ k, steps: [{ k: GR, m: 'pull', d: 84, k2: .6, way: Math.atan2(y > 0 ? y * .35 : y, Math.cos(a)), h: '往外拖，拔下来', t: [1.7, 3.4, 7] }] }); }
  put(p) { if (this.done) return; this.c.wire.visible = !p; if (p) this.at0(p); else this.c.plug.position.set(0, 3.5, .49); }
}
class Fit extends Slot { // 空缸：把手里那个装进去
  constructor(k) { super({ k, off: OFF, steps: [{ k: GR, m: 'fit', want: 'plug', h: '拖进孔里', t: [1.7, 3.4, 7] }] }); } get want() { return G.ep.spare > 0 ? 'plug' : null; }
  put(p) { if (this.done) return; this.c.plug.visible = !!p; if (p) this.at0(p); }
}

export class Ep3 extends Ep {
  id = 3; goal = '翻过雪岭'; fail = '歪得太久，栽下去了'; warn = 150; good = [285, 275]; look = { rain: .25, warm: .12, alt: .75 };
  get sinking() { return this.tilt ? this.cry() : '快掉到雪上了！'; }
  tune = { start: 620, top: 760, flip: [6, 8], T: [.3, .3], heat: [0, 0], late: 0, low: 0, lag: .8 };
  live = false; on = Array(9).fill(true); glow = Array(9).fill(1); spare = 0; off = 0; tilt = 0; n = 9; skew = 0; flat = 0; since = 0; gz = 0; teachingSide = null; pick1 = 0; turn = false; held = false; nb = 0; hot = null; auto = false; lag = 0; up = 0; crest = -1.5; cut = 1; roll = 0; rv = 0; bub = null; ball = 0; bv = 0; fly = 0; pair = []; fin = 0; rest = 0; tap = false;
  sum = { tilt: 0, few: 0, bad: 0 }; // 掉下去的时候看哪样掉得最多，判输的字就说哪样
  // on 哪几个缸有火花塞；spare 手里几个；off 桨缺一截偏到哪边；tilt 右边比左边多几个，正数气泡在右；skew 歪了几秒；hot 正要炸的那个；nb 炸了几个；fly 铁链演到第几秒
  get h() { return +G.hard; } works(k) { return this.on[k]; }
  get real() { return G.faults.filter(f => !f.done && !f.slot); } // 真的坏处
  cry() { return this.tilt > 0 ? '气泡在右，快扶平！' : '气泡在左，快扶平！'; }

  slot(k, has) { for (const f of G.faults) if (f.slot && f.k === k && !f.done) f.done = f.dead = true; const c = G.e.cyls[k]; this.on[k] = has; c.out = has ? 0 : 1; c.plug.visible = c.wire.visible = has; c.plug.position.set(0, 3.5, .49); G.add(new (has ? Pull : Fit)(k)); this.count(); }
  count() { let r = 0, l = 0, n = 0; for (const k of ALL) if (this.on[k]) { n++; const s = side(k); if (s > 0) r++; else if (!s) l++; } this.n = n; this.tilt = r - l + this.off; }
  // 拆了、装了：扶平了才记分，歪得更狠就说一声
  did(f, q) {
    const a = Math.abs(this.tilt), out = f instanceof Pull, p = f.hole(); this.spare += out ? 1 : -1; if (out) { A.pull(); const s = this.real.find(s => s.k === f.k && s instanceof Seam); if (s) { s.done = true; s.gone(); } } else { A.zap(); G.fx.spark(p, 14, 3, [2, 4, 7]); }
    this.slot(f.k, !out); const b = Math.abs(this.tilt); if (b < a) G.rate(q, p, { w: 1 }); else G.word(b > a ? `更歪了 -${RULE.wrong} 米` : out ? '备着一个' : '又响一个', b > a ? 0 : 2); if (b > a) { A.slip(); A.clang(.8); G.sink(RULE.wrong); this.sum.tilt += RULE.wrong; G.hud.buzz([50, 30, 70]); } if (!b && a) { A.seat(); G.hud.buzz([14, 30, 14]); }
  }

  step(gd) {
    this.gz = 0; if (this.stop || G.sim.still > 0) return; this.count(); if (!this.live) return; this.gz = gd; if (this.up) { this.up += gd; return; } this.t += gd; const r = RULE, b = Math.abs(this.tilt), hand = G.cur && G.cur.slot || G.got;
    this.skew = b ? this.skew + gd * (hand ? r.slow : 1) * (b > 1 ? 1.3 : 1) : Math.max(0, this.skew - gd * 5); if (!b) this.said = 0;
    if (this.skew > 5 && !this.said && !this.held) { this.said = 1; this.yell(this.cry(), 'panic', () => this.tilt !== 0 && !this.held && !(G.cur && G.cur.slot), true); A.alarm(); } if (this.skew > r.shake) { this.skew = 6; this.loosen(); }
    // 放着不修的：先喊一声，再越拖越快。手上正修着的先不数
    let w = null; for (const f of this.real) { if (f !== G.cur) f.slack = (f.slack || 0) + gd; if (!w || f.slack > w.slack) w = f; } this.lag = w ? w.slack : 0; if (this.lag > r.let - 2.5 && this.nagged !== w && !(this.skew > 4)) { this.nagged = w; this.yell(`${w.label}，快修！`, 'panic', () => !w.done, true); A.alarm(); }
    this.next(gd); G.progress = Math.min(1, this.t / r.out); const h = this.hot, held = this.held = !!h && b > 0 && !(G.cur && G.cur.slot), turn = this.turn = held && side(h.k) !== (this.tilt > 0 ? 1 : 0) && h.t > .3; G.act = { v: 0, line: null, want: false, even: !turn, advice: turn ? this.tilt > 0 ? '让右边炸' : '让左边炸' : '' };
    const S = this.sum; G.failText = S.bad > S.tilt && S.bad > S.few && w ? `${w.label}，一直没修` : S.few > S.tilt ? '响的缸太少，掉下去了' : this.fail;
  }
  // 下一个什么时候炸，跟着玩家走：扶平一会儿才来，拖太久也来。炸以前先亮几秒；这时候换边，就换到另一边去炸
  next(gd) {
    if (!this.auto || this.nb >= (this.off ? RULE.all : RULE.before) || this.t > RULE.out - 4) return; const h = this.hot, l = G.sim.lee; this.since += gd; if (!h) { this.flat = this.tilt ? 0 : this.flat + gd; const two = this.nb === RULE.twin && this.since > RULE.soon; if (!two && this.flat < (this.off ? RULE.calm : RULE.rest) && this.since < RULE.most) return; const k = this.choose(l); if (k == null) return; this.hot = { k, t: two ? RULE.long : RULE.warn, all: 0, two }; A.alarm(); return; }
    h.t -= gd; h.all += gd; if (side(h.k) !== l && h.all < RULE.dodge) { const k = this.choose(l); if (k != null) { h.k = k; h.t = h.two ? 2.2 : Math.max(h.t, 2.2); } } if (h.t <= 0) this.burst(h.k);
  }
  choose(s) { const busy = G.cur ? G.cur.k : -1, ok = k => this.on[k] && k !== busy && !this.real.some(f => f.k === k), e = ALL.filter(k => !this.on[k]); for (const L of [half(s), half(s ^ 1)]) { const q = L.filter(ok), a = q.filter(k => k !== 4 && k !== 5 && !e.some(j => gap(j, k) < 2)), b = q.filter(k => k !== 4 && k !== 5); const z = a.length ? a : b.length ? b : q; if (z.length) return pick(z); } return null; }
  burst(k) {
    const c = G.e.cyls[k], p = P(k, 0, 3.5, .8), a = Math.abs(this.tilt); if (G.cur && G.cur.k === k) G.go('all', .4); this.nb++; this.hot = null; this.flat = this.since = 0; c.plug.children[1].material = G.e.M.black; G.parts.toss(c.plug); c.plug.children[1].material = G.e.M.ceramic; c.soot = 1; this.slot(k, false);
    G.fx.spark(p, 26, 5); G.fx.pop(p, 1.5, [4, 1.7, .4]); G.fx.smoke(p, 6, .04, { s1: 1.3, life: 1.3 }); A.burst(); G.shake = 16; G.flash = .35; G.hud.buzz([50, 30, 80]); { const b = Math.abs(this.tilt); if (a && !b) { G.word('炸平了！', 3); return; } if (b > a && a) { G.word(`更歪了 -${RULE.wrong} 米`, 0); G.sink(RULE.wrong); this.sum.tilt += RULE.wrong; } } if (!this.mum) this.yell(`${k + 1} 号缸炸了！`, 'panic', () => this.tilt !== 0 && !G.cur && !this.turn);
  }
  // 歪太久震松一处：一直高着的那边先松
  loosen() { const s = this.tilt > 0 ? 1 : 0, f = this.put(Math.random() < .5 ? 'Union' : 'Seam', s) || this.put('Union', s ^ 1); G.sink(18); A.clang(1); G.shake = 14; if (f) this.yell('歪太久，震坏一处！', 'panic', () => !f.done); }
  // 真的坏处放哪：响着的缸，离别的坏处隔开一个
  put(n, s) { const o = this.real, L = half(s).filter(k => this.on[k] && !(this.hot && this.hot.k === k) && !(G.cur && G.cur.k === k) && !o.some(f => gap(f.k, k) < 2)); if (!L.length || o.length > 2) return null; return G.add(new (n === 'Seam' ? Seam : Union)(pick(L))); }
  env(e) {
    const r = RULE, d = e.d, b = Math.min(3, Math.abs(this.tilt)), S = this.sum, z = this.gz; e.d = 0; e.fire = [0, 0]; e.m = [1, 1]; if (this.stop || !this.live) { e.base = 0; if (this.stop) G.sim.still = Math.max(G.sim.still, .05); return; } if (this.up) { e.base = 24; return; }
    const k = this.h ? r.hard : 1, few = Math.min(0, r.rate[this.n]) * k, t = (r.tilt[b] + Math.max(0, this.skew - r.late) * r.grow) * k, bad = (d + Math.max(0, this.lag - r.let) * r.worse) * k; S.few -= few * z; S.tilt += t * z; S.bad += bad * z; e.base = (few || r.rate[this.n]) - t - bad;
  }
  event() { }
  // 现在画哪几个圈：歪了才画。手里有新的画空缸，没有就画好缸；另一边没有空缸可装，也画好缸。圈和圈隔开一个缸，手指点得开；点偏到同一边的隔壁，效果一样
  rings() {
    if (!this.tilt || this.up || this.held || (this.stop && !this.pick1)) return plugRings(0);
    const low = this.tilt > 0 ? 0 : 1;
    const fit = this.spare > 0 && half(low).some(k => !this.on[k]);
    let mask = 0;
    for (const k of ALL) {
      if (this.on[k] === fit || this.hot?.k === k) continue;
      if (this.teachingSide != null && side(k) !== this.teachingSide) continue;
      mask |= 1 << k;
    }
    return plugRings(mask);
  }
  get reminder() {
    if (this.up) return '机翼已经放平，正在飞越雪岭。';
    if (!this.live) return '看水平管里的气泡。先稳住两翼。';
    if (!this.tilt) return this.hot ? '保持平衡，等发红的火花塞熄灭。' : '气泡居中，先留下手里的备件。';
    if (this.held) return this.turn ? '先别拆，换边让气泡那一侧的火花塞熄灭。' : '先别拆，等红灯熄灭后再看气泡。';
    const high = this.tilt > 0 ? 1 : 0;
    if (this.spare && half(high ^ 1).some(k => !this.on[k]))
      return '用抓钳接过火花塞，装到' + (high ? '左边' : '右边') + '的蓝色空位。';
    return '选抓钳，从' + (high ? '右边' : '左边') + '绿框里拔一只火花塞。';
  }
  gradeFlight(r) {
    // 歪斜时间和反向调节直接决定损失。反复拆装不再产生额外的计分机会。
    const lost = Math.round(this.sum.tilt);
    const target = G.hard ? 63 : 50; // 严苛场不冻结换边教学，连续两次爆塞按实时计损。
    const balance = clamp(1 - Math.max(0, lost - target + 12) / 95);
    const v = .70 * r.v + .30 * balance;
    r.rank = lost <= target && v >= .92 ? 'S' : v >= .79 ? 'A' : v >= .62 ? 'B' : 'C';
    r.score = G.score = Math.round(v * 15000 + 1000 * clamp(r.low / 340));
    r.text = '倾斜损失 ' + lost + ' 米';
    r.note = r.rank === 'S' ? '' : lost > target ? '\n冲 S 要压到 ' + target + ' 米内' : '\n气泡回到中间就停手';
    r.v = v;
  }
  shuts() { const got = !!G.got, other = G.tool >= 0 && G.tool !== GR && this.real.length > 0; for (const f of G.faults) if (f.slot && !f.done) f.shut = !this.live || !!this.up || this.held && G.cur !== f || other && G.cur !== f || !!(this.hot && this.hot.k === f.k) || (f instanceof Pull ? got || this.teachingSide != null && side(f.k) !== this.teachingSide : !(this.spare > 0)); else if (this.up) f.shut = true; }

  // 头一回：时间停住，抓钳一直闪，直到动手
  *teach(text, ok) { this.stop = true; let n = 0; const go = () => ok() || !this.stop; this.mate(text, 'alert', () => !go()); yield d => { if ((n -= d) <= 0 && G.tool !== GR) { n = 1.5; G.hud.flash(GR, 'ask'); } if (G.sayT > 5 && !go()) this.mate(text, 'alert', () => !go()); return go(); }; this.stop = false; }
  *run() {
    const s = G.sim, go = this.first('s3'), yell = (...a) => this.yell(...a), mate = (...a) => this.mate(...a), touched = c => G.faults.some(f => f instanceof c && f.touched), r = RULE; G.hush = true; s.breed = false; G.shy = go; ALL.forEach(k => this.slot(k, true));
    if (go) { G.hud.call([{ who: 'mate', text: '备件箱里全是石头！', mood: 'panic' }, { who: 'partner', text: '那就从好缸上拆！', mood: 'alert' }], () => { }); this.tell('s3'); yield .1; } else { yield .6; yell('没有备件，从好缸上拆！', 'alert'); }
    this.live = true; yield go ? .6 : 1; this.mum = go; if (go) this.teachingSide = 0; this.burst(2);
    if (go) { yield 1; this.pick1 = 1; if (this.tilt && !touched(Pull)) yield* this.teach('气泡在左，拆左边一个。', () => touched(Pull) || !this.tilt); this.teachingSide = null; this.pick1 = 0; yield () => !this.tilt || this.t > 16; if (!this.tilt) { yield .5; mate('平了，拆下来的备着。', 'joy', () => !this.tilt); } }
    this.auto = true; yield () => this.nb >= 2;
    if (go) { yield .8; this.pick1 = 1; if (this.tilt && this.spare) yield* this.teach('点新件，装到没气泡那边。', () => !!G.got || touched(Fit) || !this.tilt); this.pick1 = 0; yield () => !this.tilt || this.t > 32; }
    this.mum = false; if (this.t < 30) { yield 1.4; const f = this.put('Union', s.lee ^ 1); if (f && go && this.first('fix')) { yield .3; mate('点扳手，再点漏油的地方。', 'alert', () => !f.touched); this.tell('fix'); } }
    // 连着两个：不用动手，换边让气泡那边炸
    yield () => this.nb >= r.twin; if (go) { yield () => this.turn || this.nb > r.twin; if (this.turn) { const d = s.side; yield .25; if (this.turn) { G.hud.sayT = 0; yield* this.key(d ? '让气泡那边炸，点「吹左边」' : '让气泡那边炸，点「吹右边」'); yield () => s.side !== d || this.nb > r.twin; G.hud.les = null; } } G.shy = false; }
    yield () => this.nb > r.twin; yield 1.4; { const f = this.put('Seam', this.tilt > 0 ? 1 : 0) || this.put('Seam', 0) || this.put('Seam', 1); if (f && go && this.first('seam')) { yield () => !this.tilt || f.done || this.t > 44; if (!f.done && !f.touched) mate('沿缝焊好，换液氮枪涂满。', 'alert', () => !f.touched); this.tell('seam'); } }
    // 反转：铁链打掉一截桨。从这里起左右一样多也歪
    { let q = 0; yield d => { q = !this.tilt && !G.cur && !this.hot ? q + d : 0; return this.t > r.chain && q > .6 || this.t > r.chain + 12; }; } this.auto = false; this.dropSide = Math.random() < .5 ? 1 : -1; this.fly = .01; A.whoosh(); yell('渡鸦在头顶！', 'panic', () => this.fly < 1.7); yield () => this.fly > 1.7;
    this.off = this.dropSide; this.cut = .55; this.count(); this.skew = 0; G.sink(16); A.clang(1); A.burst(); G.shake = 24; G.flash = .5; G.hud.buzz([80, 40, 80]); G.fx.spark(V(this.off * 3.4, 2.6, .9), 26, 6); yield .5; yell('桨缺一截，别数缸，看气泡！', 'panic', () => this.tilt !== 0);
    this.auto = true; this.flat = this.since = 0; yield () => !this.tilt && !G.cur || this.t > r.chain + 16; yield .8; this.put('Union', s.lee ^ 1) || this.put('Union', s.lee);
    yield () => this.nb >= r.all || this.t > r.out - 8; yield () => !this.tilt && !G.cur || this.t > r.out - 8; yield .8; if (this.t < r.out - 6) this.put('Seam', s.lee) || this.put('Seam', s.lee ^ 1);
    yield () => this.t > r.out - 9; yell('雪岭就在前面！', 'alert', () => !this.tilt && !this.hot);
    { let q = 0, m = 0; yield d => { const ok = !this.tilt && !this.hot; q = ok ? q + d : 0; if (this.t > r.out && !ok && !m && !G.cur) { m = 1; yell('先扶平，才翻得过去！', 'panic', () => this.tilt !== 0); } return this.t > r.out && q > .7; }; }
    // 翻过去：雪顶擦着桨底下过去，那边是亮着灯的山谷。越岭时的高度取自实际爬升，进入演出就锁定评分
    if (G.cur) G.go('all', .4); this.up = .01; this.auto = false; A.gust(0); yell('抬头，翻过去！', 'joy'); yield .5; G.win();
  }

  // 拆装停住的时候点了缸：不能一声不吭，说一句该干什么。hud.rest 变小就是手指刚按下来，抬起以后再看点在哪
  poke() {
    const H = G.hud, p = H.p; if (H.rest < this.rest) this.tap = true; this.rest = H.rest; if (!this.tap || H.grip.touch) return; this.tap = false; if (!this.held || G.cur || H.les || !p?.free || p.mv > 10) return;
    if (!G.faults.some(f => { if (!f.slot || f.done) return false; const s = G.scr(f.hole()); return Math.hypot(s.x - p.x, s.y - p.y) < H.REACH; })) return; const w = this.turn; A.slip(); H.buzz([14, 40, 14]); this.yell(w ? '先换边！' : '等它炸完！', 'alert', () => this.held && this.turn === w);
  }

  // ---- 画面 ----
  draw3(dt) {
    const F = G.flame, s = G.sim, t = G.now; this.pair = this.rings(); this.shuts(); this.poke(); F.show(true); if (this.up) this.over(dt);
    // 歪：整个画面跟着倒，像真的在栽；气泡慢半拍，晃两下才停
    const to = this.live && !this.up ? clamp(this.tilt, -3, 3) : 0, a = -Math.sign(to) * [0, .16, .24, .30][Math.abs(to)]; if (!G.paused) { this.rv += ((a - this.roll) * 26 - this.rv * 4.6) * Math.min(dt, .033); this.roll += this.rv * Math.min(dt, .033); this.bv += ((clamp(to * .5, -1, 1) - this.ball) * 34 - this.bv * 5) * Math.min(dt, .033); this.ball += this.bv * Math.min(dt, .033); } G.lean = this.roll / .060;
    for (const k of ALL) { const c = G.e.cyls[k], L = this.on[k], h = this.hot && this.hot.k === k, g = this.glow[k] = damp(this.glow[k], L ? 1 : 0, L ? 9 : 6, dt), z = h ? 1.25 + .75 * Math.sin(t * (14 + 26 * (1 - this.hot.t / RULE.warn))) : 1; c.keep = .66 * g; c.dim = .9 * (1 - g); c.temp = h ? 1.15 : .4 + .3 * g; F.a[k].set(g * z * .9, .92 * (1 - g), -1, c.beat || 0); F.b[k].set(0, 0, 0, 0); if (h && Math.random() < dt * 22) { G.fx.spark(P(k, 0, 3.5, .8), 4, 2.6); if (Math.random() < .3) A.nz(.03, 4200, 3, .14); } if (h && Math.random() < dt * 9) G.fx.smoke(P(k, 0, 3.5, .8), 1, .05, { s0: .15, s1: .7, life: .8, a: .5 }); }
    F.step(dt, G.near, (s.side ? 1 : -1) * .7); if (this.fly && this.fly < 3.4 && !G.paused) this.fly += dt * G.slow;
    this.flyby.step(G, this.fly, this.dropSide);
    const q = G.progress || 0, z = this.up ? -1.9 : -1.5 + 1.5 * q ** 2.2; this.crest = damp(this.crest, z, this.up > .9 ? 2.4 : 2.6, dt); G.crest.step(this.crest, G.w / G.h);
    const m = G.e.disc, u = G.e.propMat.uniforms; u.cut.value = this.cut; if (!m.chip) { m.chip = 1; m.onBeforeRender = () => { if (!(G.ep instanceof Ep3)) u.cut.value = 1; if (Ep3.sun && !(G.ep instanceof Ep3 && G.ep.fin)) Ep3.rim(0); }; }
  }
  // 结尾两秒半：镜头往后拉，机器让到上半边；雪岭过去，天亮开，露出山谷
  over(dt) {
    const t = this.fin += dt, c = G.cam, k = sm(0, 1.1, t), a = .055 * sm(0, .5, t) - .135 * sm(OVER - .1, OVER + 1, t), W = G.w, H = G.h, up = V(1, 0, 0), S = this.pass, y = G.sky.u.alt;
    c.position.addScaledVector(V(0, 0, 1).applyQuaternion(c.quaternion), (Math.max(G.dist * 1.04, 31.5) - G.dist) * k); c.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(up, a)); c.setViewOffset(W, H, G.ox * (1 - k), lerp(G.oy, H * .165, k) + H / 2 / Math.tan(c.fov * Math.PI / 360) * Math.tan(a), W, H); c.updateMatrixWorld();
    G.dawn = Math.max(G.dawn, .92 * sm(.2, 2, t)); this.a0 ??= y.value; y.value = lerp(this.a0, .30, sm(.3, 1.5, t)); Ep3.rim(sm(.4, 1.8, t)); S.step(t, G.dawn);
    if (!this.hit && t > OVER - .12) { this.hit = 1; G.shake = 9; A.whoosh(); }
  }
  // 右后方那盏轮廓灯临时当太阳用，挪到右边低处，照亮机器的金属；0 是原来的样子
  static rim(v) { Ep3.sun = v > 0; const l = Ep3.lamp ||= G.flame.m.parent.children.find(o => o.isDirectionalLight && !o.castShadow), c = Ep3.cold ||= { c: l.color.clone(), p: l.position.clone() }; l.color.setRGB(lerp(c.c.r, 8.5, v), lerp(c.c.g, 3.7, v), lerp(c.c.b, 1.1, v)); l.position.set(lerp(c.p.x, 11, v), lerp(c.p.y, 4.5, v), lerp(c.p.z, 5.5, v)); }
  draw(p) {
    if (!this.live || this.up) return; const g = p.g, all = !G.cur && G.view === 'all'; if (all) this.marks(g, p); this.level(g, all);
  }
  // 能动的缸：好缸是绿的小方括号，空缸是蓝的加号，都和坏处的黄圈不一样
  marks(g, p) {
    const t = G.now, big = G.h < 330 ? 17 : 21; for (const k of this.pair) { const f = G.faults.find(f => f.slot && !f.done && f.k === k); if (!f || f.shut) continue; const s = G.scr(f.hole()), fit = !this.on[k], c = fit ? '#7fe0ff' : '#9df06a', r = big + Math.sin(t * 5) * 1.2; for (const [w, q] of [[6, 'rgba(8,16,14,.85)'], [2.8, c]]) { g.lineWidth = w; g.strokeStyle = q; g.beginPath(); if (fit) { g.arc(s.x, s.y, r, 0, TAU); g.moveTo(s.x - 6, s.y); g.lineTo(s.x + 6, s.y); g.moveTo(s.x, s.y - 6); g.lineTo(s.x, s.y + 6); } else for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(s.x + a * r, s.y + b * r * .45); g.lineTo(s.x + a * r, s.y + b * r); g.lineTo(s.x + a * r * .45, s.y + b * r); } g.stroke(); } }
    const h = this.hot; if (!h) return; const s = G.scr(P(h.k, 0, 3.1, .8)), r = big + 4; g.lineWidth = 6; g.strokeStyle = 'rgba(8,14,16,.85)'; g.beginPath(); g.arc(s.x, s.y, r, 0, TAU); g.stroke(); g.lineWidth = 3.6; g.strokeStyle = '#ff5038'; g.beginPath(); g.arc(s.x, s.y, r, -TAU / 4, -TAU / 4 + TAU * clamp(h.t / RULE.warn)); g.stroke();
    g.save(); g.font = '700 13px "Noto Sans SC",sans-serif'; const d = Math.sign(s.x - G.scr(V(0, 0, 0)).x) || 1, x = s.x + d * (r + 26); g.fillStyle = 'rgba(60,10,4,.92)'; g.beginPath(); g.roundRect(x - 21, s.y - 11, 42, 22, 5); g.fill(); g.strokeStyle = '#ff5038'; g.lineWidth = 1.4; g.stroke(); g.fillStyle = '#ffd8cc'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('要炸', x, s.y + .5); g.restore();
  }
  // 水平管：一根弯玻璃管横在机器上头，气泡往高的那边跑。歪得越久，管子越红
  level(g, all) {
    const H = G.h, short = H < 330, o = G.scr(V(0, 0, 0)), S = G.hud.box.solid, top = S[1].t, b = S[1].b, R = short ? 250 : 320, w = all ? short ? 17 : 22 : 11, a = (short ? 108 : 150) / R, cy = (all ? (top + b) / 2 - w * .1 : Math.max(b + 8, 40)) + R, x = i => o.x + Math.sin(i * a) * R, y = i => cy - Math.cos(i * a) * R, v = clamp((this.skew - 1) / (RULE.shake - 1)), hot = this.tilt !== 0;
    if (!all) return; g.save(); g.lineCap = 'round'; const arc = (i, j, W, c) => { g.beginPath(); g.arc(o.x, cy, R, -TAU / 4 + i * a, -TAU / 4 + j * a); g.lineWidth = W; g.strokeStyle = c; g.stroke(); }, sh = v > .45 ? Math.sin(G.now * 40) * 2 * v : 0; g.translate(sh, 0);
    arc(-1, 1, w + 8, 'rgba(8,14,12,.88)'); arc(-1, 1, w + 3, hot ? `rgb(255,${lerp(190, 70, v) | 0},${lerp(70, 40, v) | 0})` : '#cfd8a0'); arc(-1, 1, w, hot ? `rgb(${lerp(150, 190, v) | 0},${lerp(160, 60, v) | 0},24)` : '#93b32c'); g.lineCap = 'butt'; arc(-.98, .98, w * .3, 'rgba(255,255,220,.22)');
    for (const i of [-.25, .25]) { const c = Math.sin(i * a), d = Math.cos(i * a); g.beginPath(); g.moveTo(o.x + c * (R - w * .62), cy - d * (R - w * .62)); g.lineTo(o.x + c * (R + w * .62), cy - d * (R + w * .62)); g.lineWidth = 3; g.strokeStyle = '#141a0c'; g.stroke(); }
    const i = clamp(this.ball, -.9, .9), X = x(i), Y = y(i); g.translate(X, Y); g.rotate(i * a); g.beginPath(); g.ellipse(0, 0, w * .82, w * .43, 0, 0, TAU); g.fillStyle = '#f6ffd8'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#2b3310'; g.stroke(); g.beginPath(); g.ellipse(-w * .22, -w * .15, w * .28, w * .09, 0, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.restore();
  }
  // 右上角的环正中：手里几个备件
  hold(g, M) { const C = M / 2, n = this.spare, m = this.icon ||= Object.assign(new Image(), { src: G.ui.parts.plug }); g.beginPath(); g.arc(C, C, 19, 0, TAU); g.fillStyle = n ? '#0e3240' : '#141b1a'; g.fill(); g.lineWidth = 1.8; g.strokeStyle = n ? '#7fe0ff' : '#465250'; g.stroke(); g.globalAlpha = n ? 1 : .35; if (m.complete && m.naturalWidth) g.drawImage(m, C - 19, C - 13, 25, 25); g.fillStyle = '#e9fbff'; g.font = '700 14px B612,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, C + 9, C + 1); g.globalAlpha = 1; }
  dispose() {
    this.pass?.hide(); this.flyby?.hide();
    Ep3.rim(0);
    G.e.propMat.uniforms.cut.value = 1;
  }
  start() { super.start(); Ep3.rim(0); this.flyby = Ep3.flyby ||= makeFlyby(G.flame.m.parent); this.pass = Ep3.pass ||= new Pass(G.flame.m.parent, () => G.ep instanceof Ep3 && !!G.ep.up); G.miniMark = g => this.hold(g, 84); G.noCards = true; }
}
