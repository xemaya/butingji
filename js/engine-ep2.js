// 第二场 横风峡谷：八阵横风，烟往哪边飘就点哪边。漏油的接头冒黑烟，全修好了就看不见风，得留一处
// 右上角是气象台报的风向：前两阵全是反的，后面真假混着来。烟、雨丝、沙子才是真的
import { V, damp, clamp, rnd, TAU } from './kit.js';
import { G } from './game.js';
import { P } from './engine.js';
import { A } from './engine-audio.js';
import { IW } from './gear.js';
import { Fire, Union } from './faults.js';
import { grip } from './engine-bite.js';
import { Ep, half, pick, room, make } from './engine-ep.js';

// at 第几秒到；lie 气象台报反的；back 烟先往反方向偏几秒；keep 和上一阵反着来；see 烟提前几秒，不写就是 SEE；busy 等手上修着东西才来，最多等 LAG 秒
export const GUST = [{ at: 7.4, lie: 1 }, { at: 14.3, lie: 1 }, { at: 23.5, lie: 0, see: 3 }, { at: 31.8, lie: 1, see: 2.55, back: 1.28 }, { at: 39.6, lie: 0, see: 2.6 }, { at: 44.3, lie: 1, keep: 1, see: 2.3 }, { at: 51.7, lie: null, see: 1.85, busy: 1 }, { at: 59.4, lie: 1, see: 1.8, back: 1.1, busy: 1 }];
export const SEE = 3.5, SAND = .45, LAG = .75, HIT = [300, 335], LET = 12, WORSE = .5, GOOD = 16, OUT = 62.2; // 烟、沙子提前几秒；撞一次掉多少；吹对了抬多少；几秒出谷；坏处放着 LET 秒不修，越掉越快，每秒再多 WORSE
const sg = d => d ? 1 : -1; // 方向 0 左 1 右
export class Leak extends Union { // 接头漏油，最后一处作为风标，留烟看风
  constructor(k) { super(k); this.ran = 1; this.steps[0].h = '画圈拧紧接头'; } fx(e) { e.d += 1.6 * (1 - .5 * this.p); }

}
export class Ep2 extends Ep {
  id = 2; goal = '穿过峡谷'; fail = '撞上崖壁了'; sinking = '快掉到谷底了！'; warn = 200; good = [760, 560]; look = { rain: 1, wind: 0, warm: 0 };
  tune = { start: 720, top: 900, flip: [10, 14], heat: [0, 0], low: 0 };
  recording=[];
  i = 0; w = 0; dir = null; board = null; kept = null; none = 0; hits = 0; old = 0; lag = 0; wait = 0; vent = null; puff = 0; dust = 0; live = false; wisp = 0; // i 第几阵，w 烟偏多少（-1 左 1 右），dir 这一阵吹哪边，board 气象台报的哪边
  get h() { return +G.hard; } get left() { const g = GUST[this.i]; return g ? g.at - this.t : 99; } get see() { return GUST[this.i]?.see || SEE; } // 离下一阵几秒，这一阵提前几秒看得见
  get leaks() { return G.faults.filter(f => !f.done && f instanceof Leak); }
  env(e) { const d = e.d; e.d = 0; e.fire = [0, 0]; e.m = [1, 1]; e.base = this.stop || !this.live ? 0 : .4 - d * (this.h ? 1.3 : 1) - Math.max(0, this.lag - LET) * WORSE; if (this.stop) G.sim.still = Math.max(G.sim.still, .05); }
  event() { }
  get reminder() {
    if(this.crash>0)return '刚才擦到崖壁。看黑烟的方向，换到同一侧。';
    if(!this.live)return '盯着发动机冒出的黑烟。';
    if(this.fire&&!this.fire.done)return '液氮来回喷，先灭火。';
    if(this.leaks.length>1)return '拧紧一个漏油接头，留另一处冒烟看风。';
    return this.i>=3?'回头风会突然反向。烟变向，就跟着换边。':'烟往哪边飘，就往哪边倾。';
  }
  observe(){
    this.mate('留着这股烟看风。烟往哪偏就往哪倾。','alert',()=>!!this.kept&&!this.fire);
  }
  gradeFlight(r) {
    // 擦到崖壁新生的坏处也能修好，但不能靠多修一遍拿更多分。
    r.text = this.hits ? '擦到崖壁 ' + this.hits + ' 次' : '避开八阵横风';
    if (this.hits) {
      if (r.rank === 'S') r.rank = 'A';
      r.note = '\n看烟往哪边飘，留神最后的回头风';
    }
    const v = this.hits ? Math.min(.87, r.v) : r.v;
    r.score = G.score = Math.round(15000 * v + 1000 * clamp(r.low / 720));
  }
  leak(k) { const f = new Leak(k); return G.add(f); }

  step(gd, dt) {
    const L = this.leaks;
    const previous=this.kept;
    this.kept = L.length === 1 ? L[0] : null;
    if(previous!==this.kept)this.flag=0;
    else if(this.kept&&!G.cur&&!this.fire)this.flag=(this.flag||0)+dt;
    // 最后一个冒烟的接头只用于看风。不能同时显示“看风”和扳手的拧紧教学。
    for (const f of L) f.quiet = f.observe = f === this.kept;
    if (G.sim.still > 0 && !this.stop) return; this.smoke(gd, L); if (this.stop || !this.live) return; const g = GUST[this.i]; if (g && g.busy && !(G.cur && grip.t) && this.left <= this.see + (g.back || 0) + 1 && this.board == null && this.wait < LAG) { this.wait += gd; return this.after(gd, L); } // 等手上有活再来
    this.t += gd; const n = this.left, S = this.see;
    if (g && this.board == null && n < S + (g.back || 0) + (g.busy ? .9 : 1.2)) { const s = G.sim.side; this.dir = this.i < 2 || g.back ? s ^ 1 : g.keep ? this.was ^ 1 : Math.random() < .68 ? s ^ 1 : s; this.board = (g.lie ?? Math.random() < .5) ? this.dir ^ 1 : this.dir; A.radio(); }
    this.pull = g && this.dir != null && n < S + (g.back || 0) ? sg(g.back && n > S ? this.dir ^ 1 : this.dir) : 0; this.dust = g && this.dir != null && n < SAND ? clamp((SAND - n) * 3) : Math.max(0, this.dust - gd * 1.6); if (this.dust > 0 && n < SAND) this.dusty = sg(this.dir);
    if (n < SAND && !this.blown) { this.blown = 1; A.gust(this.dir); } if (n <= 0) this.gust(g);
    G.act = { v: g && this.dir != null ? clamp(1 - n / (S + (g.back || 0)), 0, 1) : 0, line: null, want: false, advice: '' }; G.progress = Math.min(1, this.t / OUT); this.after(gd, L);
  }
  after(gd, L) {
    // 放着不修的：先喊一声，再越拖越快。留着看风的那处不算，手上正修着的先不数
    let w = null; for (const f of G.faults) { if (f.done || f === this.kept) { f.slack = 0; continue; } if (f !== G.cur) f.slack = (f.slack || 0) + gd; if (!w || f.slack > w.slack) w = f; } this.lag = w ? w.slack : 0; const two = w instanceof Leak;
    if (this.lag > LET - 3 && this.told2 !== w) { this.told2 = w; this.yell(two ? '两处一起漏，油快没了！' : `${w.label}，快修！`, 'panic', () => !w.done && w !== this.kept, true); A.alarm(); }
    if (G.sim.alt > 0) G.failText = this.lag > LET ? two ? '两处都没修，油漏光了' : `${w.label}，一直没修` : this.hits > 1 ? this.fail : '掉得太低了';
    this.old = this.kept && !this.fire ? this.old + gd : 0; if (!L.length) { if ((this.none += gd) > 16) { const k = pick(room('Union', [2, 7])) ?? pick(room('Union')); if (k == null) this.none = 14; else { this.none = 0; this.leak(k); G.shake = 9; A.clang(.7); this.yell('碎石又砸松一处！', 'alert', () => this.leaks.length > 0); } } } else this.none = 0;
  }
  gust(g) {
    if(this.i<2)this.recording.push({report:this.board,smoke:this.dir});
    const ok = G.sim.side === this.dir, d = sg(this.dir); this.was = this.dir; this.i++; this.dir = this.board = null; this.blown = 0; this.wait = 0; if (this.i === 2) this.dry = 1; // 过了第二阵，进到崖檐底下，雨停了
    if (ok) { G.sim.alt = Math.min(G.sim.U.top, G.sim.alt + GOOD); G.note('躲开了', V(0, -2.4, 1), 3); G.shake = Math.max(G.shake, 6); return; }
    this.hits++; G.sink(HIT[this.h]); if (G.sim.alt <= 0) G.failText = this.fail; this.yell(d>0?'没向右倾，擦到崖壁了！':'没向左倾，擦到崖壁了！','panic',()=>this.crash>0,true); A.burst(); A.clang(1); G.shake = 24; G.flash = .6; G.hud.buzz([60, 40, 90]); this.crash = 1.46; this.cd = d; if (G.weld || G.held) G.drop(.6);
    for (let i = 0; i < 7; i++) G.fx.spark(V(d * rnd(3.4, 4.4), rnd(-2.6, 2.8), .9), 9, 5); const n = pick(['Valve', 'Seam']); make(n, half(this.dir ?? this.was)) || make(n);
  }
  // 黑烟：平时直着往上冒，风来以前先歪过去
  smoke(gd, L) {
    this.w = damp(this.w, this.pull || 0, this.pull ? 5 : 2.2, gd); const w = this.w, near = G.near > .5 && G.cur; this.puff += gd;
    const one = (p, k, a, c) => G.fx.smoke(p, 1, c, { a, vx: w * 11 + rnd(-.4, .4), vy: Math.max(0, 1.7 - Math.abs(w) * 1.3) + rnd(-.1, .35), vz: .05, w: 0, s0: .26 * k, s1: 1.9 * k, life: rnd(1.2, 1.7) });
    while (this.puff > 0) { this.puff -= .02; for (const f of L) { const h = 1 - .5 * f.p, j = 1 + Math.min(.9, Math.max(0, this.lag - LET) * .05); if (Math.random() < h) one(P(f.k, rnd(-.15, .15), 3.0, near ? -1.3 : .95), (.75 + .35 * h) * j, .74, .03); } if (this.fire && Math.random() < .5) one(P(this.fire.k, 0, 3.4, -.8), 1.3, .6, .03); }
    const on = G.near > .85 && G.cur && (L.length || this.fire); this.wisp = damp(this.wisp, on ? 1 : 0, 7, gd); this.whiff(gd, on);
    const X = this.look; X.rain = damp(X.rain, this.dry ? 0 : 1, .9, gd); X.wind = -w * 1.15; X.warm = damp(X.warm, this.dry ? .55 : 0, .7, gd); this.crash = Math.max(0, (this.crash || 0) - gd * 1.05);
  }

  *run() {
    const s = G.sim, go = this.first('s2'), yell = (...a) => this.yell(...a), at = t => () => this.t >= t, end = f => () => !f || f.done; G.hush = true; s.breed = false; G.shy = go; const a = this.leak(2), b = this.leak(7);
    if (go) { G.hud.call([{ who: 'mate', text: '前面两边都是峭壁！听气象台报风。', mood: 'calm' }, { who: 'partner', text: '那塔台归渡鸦管。看咱们的烟！', mood: 'alert' }], () => { }); this.tell('s2'); yield .1; } else { yield .8; yell('两边都是崖壁，看烟！', 'alert'); }
    this.live = true;
    if (go) { // 第一阵：烟已经偏了，箭头指着另一边，停在这一刻
      yield () => this.i === 0 && this.dir != null && this.left < SEE - 1.6; const d = this.dir;
      const cue = d ? '烟往右飘，点「向右倾」' : '烟往左飘，点「向左倾」';
      // 若玩家还捏着工具，先把转向键放开，不能用暗幕吃掉半圈。
      G.shy = false;
      if (G.cur || G.hud.grip.touch) this.yell(cue, 'alert', () => this.i === 0 && s.side !== d, true);
      else yield* this.key(cue,d);
       yield () => s.side === d || this.i > 0; G.hud.les = null; G.shy = false; yield .3; yell('他们报反了！烟才是真的！', 'alert', () => this.i < 2);
      yield () => this.i > 0; yield .8; this.stop = true; const free = () => a.done || b.done || a.touched || b.touched; { let n = 0; this.mate('点扳手，拧紧一个接头，留一个看风。', 'alert', () => !free()); yield d => { if ((n -= d) <= 0 && G.tool !== IW) { n = 1.5; G.hud.flash(IW, 'ask'); } if (G.sayT > 5 && !free()) this.mate('点扳手，拧紧一个接头，留一个看风。', 'alert', () => !free()); return free(); }; } this.stop = false; this.tell('fix');
      yield () => a.done || b.done || this.t > 40; yield .3; if (this.kept) this.mate('留一处冒烟的，看风向。', 'alert', () => !!this.kept);
    } else { yield () => a.done || b.done || this.t > 14; yield .4; this.mate('留一处冒烟的，看风向。', 'alert', () => this.leaks.length > 0); }
    yield at(15.1); if (this.i < 3) yell('进峡谷了，盯住烟！', 'alert'); yield at(16.7); const c = yield* this.place('Seam', [4, 0, 5], 31); if (c) { yield .2; yell('窗缝裂了！', 'panic', () => !c.done); if (this.first('seam')) { yield 1.6; if (!c.done) this.mate('选焊割枪，沿裂缝拖。', 'alert', () => !c.touched); this.tell('seam'); } }
    yield () => this.i >= 3; yield .5; yell('小心回头风，烟会掉头！','alert',()=>this.i===3,true);
    // 留着的那处漏久了，着火。火灭了，烟还在
    yield at(33.5); const k = (this.kept || this.leaks[0] || { k: 7 }).k, held = this.leaks.find(f => f.k === k); if (held && G.cur !== held) { held.shut = true; const f = this.fire = G.add(new Fire(k)); f.upd = burn; yield .2; yell('漏的油着火了！', 'panic', () => !f.done); if (this.first('fire')) { yield 1; if (!f.done) this.mate('选液氮枪，来回喷。', 'alert', () => !f.touched); this.tell('fire'); } yield end(f); held.shut = false; this.fire = null; }
    yield at(45.2); const e = yield* this.place('Flood', [4, 5], 60); if (e) { yell('下面的缸进油了！', 'panic', () => !e.done); if (this.first('oil')) { yield 1.2; if (!e.done) this.mate('选气压枪，向右下拉。', 'alert', () => !e.touched); this.tell('oil'); } }
    yield () => this.i >= 7; yield 1; const z = yield* this.place('Valve', null, 58.6); if (z) yell('气门卡住了！', 'panic', () => !z.done); // 后两阵都赶在手上有活的时候来
    yield at(OUT); yell('出谷了！', 'joy'); yield .4; G.win();
  }

  // ---- 画在最上面一层 ----
  draw(p) {
    const g = p.g, W = G.w, H = G.h, t = G.now;
    if (this.dust > 0) { g.save(); g.lineCap = 'round'; for (let i = 0; i < 34; i++) { const r = Math.sin(i * 91.7) * .5 + .5, y = (i * .61803 % 1) * H, l = 26 + 60 * r, v = W * (1.5 + r), x = ((i * .377 + t * v / (W + 200)) % 1) * (W + 200) - 100, X = this.dusty > 0 ? x : W - x; g.beginPath(); g.moveTo(X, y); g.lineTo(X - this.dusty * l, y - 2); g.lineWidth = 1.2 + 2.2 * r; g.strokeStyle = `rgba(232,190,120,${.55 * this.dust * (.4 + .6 * r)})`; g.stroke(); } g.restore(); }
    if (this.crash > 0) { const x = this.cd > 0 ? W : 0, q = g.createLinearGradient(x, 0, x - this.cd * W * .34, 0); q.addColorStop(0, `rgba(255,70,40,${.75 * this.crash})`); q.addColorStop(1, 'rgba(255,70,40,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); }
    if (this.crash>0) {
      g.save();g.globalAlpha=clamp(this.crash*2);g.font='bold 16px "PingFang SC",sans-serif';
      const x=W*.5,y=H*.48;
      g.fillStyle='#361616eb';g.fillRect(x-81,y-16,162,32);
      g.textAlign='center';g.fillStyle='#ffe0c4';g.fillText('擦到崖壁  −'+HIT[this.h]+' 米',x,y+6);g.restore();
    }
    if (this.wisp > .05) this.plume(g, t);
    const f = this.kept; if (!f || f.shut || this.flag>3.5 || G.cur || G.view !== 'all') return; const s = G.scr(f.a()), r = 19; g.save();
    // 一面旗标代替点击用的故障圈。
    g.font='700 12px "PingFang SC",sans-serif';const x=s.x,y=clamp(s.y+r+12,69,G.hud.box.solid[3].t-15);
    g.beginPath();g.moveTo(x,y-16);g.lineTo(x-5,y-10);g.lineTo(x+5,y-10);g.closePath();g.fillStyle='#9ed4e0';g.fill();
    g.beginPath();g.roundRect(x-30,y-10,60,20,3);g.fillStyle='#0e252ded';g.fill();g.strokeStyle='#94c7d4';g.lineWidth=1;g.stroke();
    g.textAlign='center';g.textBaseline='middle';g.fillStyle='#d1f8ff';g.fillText('看烟辨风',x,y);g.restore();
  }
  // 推近时画面一侧另冒一小股真烟，和机器上的是同一种。挑离坏处远、手指不在的那一侧，往坏处那边飘的短一截，到不了圈就散
  spot() {
    const W = G.w, H = G.h, c = G.cur ? G.scr(G.cur.a()) : { x: W / 2, y: H / 2 }, p = G.hud.p, q = !p.done && p.x != null ? p.x : c.x + 1, y = H * (H < 330 ? .56 : .50);
    return [.23, .77].map(k => ({ x: W * k, y, v: Math.min(Math.abs(W * k - c.x), W * .3) + Math.min(Math.abs(W * k - q), W * .3) * .6 })).sort((a, b) => b.v - a.v)[0];
  }
  whiff(gd, on) {
    if (!on) { this.vent = null; this.wh = 0; return; } const o = this.vent ??= this.spot(), W = G.w, w = this.w, a = Math.abs(w), D = G.dist * .5, u = G.h < 330 ? 1 : 1.35, p0 = G.wld(o.x, o.y, D), R = G.wld(o.x + 100, o.y, D).sub(p0).multiplyScalar(.01), U = G.wld(o.x, o.y - 100, D).sub(p0).multiplyScalar(.01), px = R.length();
    this.wh = (this.wh || 0) + gd; while (this.wh > 0) { this.wh -= .013; const vx = w * W * (w * (o.x - W / 2) < 0 ? .21 : .31) + rnd(-7, 7), vy = (1 - a) * 46 + rnd(-6, 8), s = R.clone().multiplyScalar(vx).addScaledVector(U, vy), z = p0.clone().addScaledVector(R, rnd(-3, 3)).addScaledVector(U, rnd(-3, 3)); G.fx.smoke(z, 1, Math.random() < .62 ? rnd(.012, .03) : rnd(.10, .20), { a: rnd(.8, 1), vx: s.x, vy: s.y, vz: s.z, w: 0, s0: 9 * u * px, s1: rnd(24, 38) * u * px, life: rnd(.75, 1.1) }); }
  }
  // 近景只标注风标的烟源。虚线圈留给可以点的零件。
  plume(g, t) { const o = this.vent; if (!o) return; const k = G.h < 330 ? 1 : 1.25; g.save(); g.globalAlpha = this.wisp; g.translate(o.x,o.y);g.scale(k,k);g.fillStyle='#0f2228e8';g.beginPath();g.roundRect(-18,0,36,19,4);g.fill();g.fillStyle='#ddf6ff';g.font='700 12px "PingFang SC",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('黑烟',0,10); g.restore(); }
  // 右上角换成气象台的风向牌：一个大箭头。没风的时候是一条横杠
  sign(g, M) {
    const C = M / 2, b = this.board, t = G.now; g.beginPath(); g.arc(C, C, C, 0, TAU); g.fillStyle = 'rgba(12,20,19,.86)'; g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#c9b98a'; g.font = '700 11px "Noto Sans SC",sans-serif'; g.fillText('气象台', C, C - 25);
    if (b == null) { g.fillStyle = '#6f7a76'; g.fillRect(C - 11, C + 1, 22, 4); return; } const d = sg(b), o = Math.sin(t * 7) * 2; g.save(); g.translate(C + d * o, C + 5); g.scale(d, 1); g.beginPath(); g.moveTo(27, 0); g.lineTo(6, -18); g.lineTo(6, -7); g.lineTo(-25, -7); g.lineTo(-25, 7); g.lineTo(6, 7); g.lineTo(6, 18); g.closePath(); g.fillStyle = '#ffc62e'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#2a1c02'; g.stroke(); g.restore();
  }
  start() { super.start(); G.mini = g => this.sign(g, 84); }
}
// 这里的火不会自己灭，也不跟着换边灭：键在这一场只管躲风
function burn(dt) { this.blow = -9; Fire.prototype.upd.call(this, dt); }
