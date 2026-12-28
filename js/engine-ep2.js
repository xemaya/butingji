// 第二场 岩桥底下：谷底和岩桥一起夹过来，飞高了顶岩桥，飞低了触谷底。四阵风，图上只画在哪一段，往上往下要自己看
// 漏油的接头拖着长烟，风往哪压烟就往哪压，早七八秒看得见；封住它爬得快，就只剩雨、沙子和飘带，早两三秒。渡鸦气象台报的是反的
import { V, damp, clamp, rnd, TAU } from './kit.js';
import { G } from './game.js';
import { P, th } from './engine.js';
import { A } from './engine-audio.js';
import { IW, TO } from './gear.js';
import { Fault, Weld, WELD, CHILL } from './chain.js';
import { Fire, Union } from './faults.js';
import { Ep, make, ALL, RAVEN } from './engine-ep.js';
import { Gorge } from './engine-gorge.js';

export const RULE = { crack: .70, bolt: .88, leak: [.05, .15, 90], sight: [154, 52], scrape: 34, saves: 2 };
// crack bolt 机匣裂着、螺栓松着各剩几成劲；leak 漏着油少几成劲，从头一个数到两个数加起来，要过几秒；sight 留着烟、没有烟，提前几米看得见风；scrape 蹭进岩石几米以内算擦掉蒙皮；saves 一共救几回
export const ROUTE = {
  name: '离谷口', goal: 'mouth', len: 2760, pts: [[-200, 60], [0, 50], [300, 74], [600, 60], [760, 92], [860, 88], [1000, 70], [1300, 90], [1480, 112], [1620, 108], [1800, 80], [2050, 92], [2330, 150], [2460, 140], [2600, 120], [2760, 70], [3600, 40]],
  slabs: [{ a: 740, b: 880, lo: 236, hi: 760 }, { a: 1460, b: 1610, lo: 216, hi: 288 }, { a: 2440, b: 2590, lo: 262, hi: 760 }], winds: [{ a: 360, b: 640, w: -5 }, { a: 1010, b: 1230, w: -4.5 }, { a: 1660, b: 1860, w: -5.5 }, { a: 2080, b: 2390, w: 6 }],
};
class Leak extends Union { constructor(k) { super(k); this.ran = 1; this.steps[0].h = '顺时针画圈'; } fx(e) { e.d += 1; } } // 冒黑烟的接头。留着看风，点它也能拧
const rim = (k, r, z) => P(k, 0, r, z);
class Case extends Weld { // 机匣裂了一道，机油从缝里甩出来
  constructor() { super({ k: 3, label: '机匣裂了', steps: [{ ...WELD, h: '顺着裂缝拖' }, { ...CHILL }], w: 2 }, [[2.98, 1.36], [3.14, 1.50], [3.30, 1.40], [3.50, 1.53], [3.70, 1.41], [3.86, 1.49]].map(([k, r]) => rim(k, r, .80)), 0, .035); this.secs = G.hard ? 5 : 8; }
  fx(e) { e.d += 3; e.hot *= this.st ? 1.1 : 1.3; } born() { this.split(); A.burst(); } upd(dt) { super.upd(dt); if (!this.done && !this.st && Math.random() < dt * 22 * (1.1 - this.p)) G.fx.oil(this.at(rnd(this.i, this.L.length - 1)), 1, V(.4, -.7, 1), 1.6); }
}
class Flange extends Fault { // 机匣边上的螺栓松了
  constructor() { super({ k: 6, label: '机匣螺栓松了', pos: rim(6.5, 1.44, .84), steps: [{ k: IW, m: 'turn', n: 2.2, dir: 1, t: [3, 5.5, 10], h: '顺时针画圈' }] }); } fx(e) { e.d += 2; e.shake += .6; }
  upd(dt) { super.upd(dt); if (!this.done && Math.random() < dt * 12) G.fx.oil(this.hole(), 1, V(-.5, -.5, 1), 1.4); }
}

export class Ep2 extends Ep {
  id = 2; goal = '穿过岩桥'; fail = '撞上谷底了'; low = '要触到谷底了！'; tune = { start: 262, speed: 22, sink: [3.4, .30], climb: [-9, 11.5], route: ROUTE }; look = { rain: 1, fall: 0, warm: 0 };
  scrapes = 0; grace = 0; recording = []; radio = null; puff = 0; w = 0; sand = 0; over = false; kept = null; vent = null; wh = 0; tight = 1e9; hole = 0; crash = 0;

  start() { super.start(); G.noCards = !G.hard; this.gorge = new Gorge(G.sky.bg.parent); } dispose() { super.dispose(); this.gorge?.dispose(); this.gorge = null; }
  // 机匣裂口和看风用的小接头是两件事。裂缝不补，带着推力飞会一直甩油。
  oilLoss = 0;
  get cracked() { return G.faults.some(f=>f instanceof Case && !f.done && f.st===0); }
  get leak() { return G.faults.find(f => !f.done && f instanceof Leak) || null; }
  // 看得见的那阵风：有烟看得远，没烟只看得见眼前
  ahead(n) { const s = G.sim, q = s.route.winds.find(q => s.x > q.a - n && s.x < q.b); return q ? Math.sign(q.w) : 0; }
  env(e) { super.env(e); const L = RULE.leak, s = G.sim; if (this.cracked) e.power *= RULE.crack * (1 - .94 * clamp((this.oilLoss - 12) / 17)); if (G.faults.some(f => !f.done && f instanceof Flange)) e.power *= RULE.bolt; if (this.leak) e.power *= 1 - L[0] - L[1] * Math.min(1, this.t / L[2]); e.hold ||= s.still > 0; }
  report(text, id) { this.radio = { text, t: 0 }; if (id != null && this.recording.length < 2) this.recording.push(id); A.radio(); }

  // 左手：先看会不会顶上岩桥，再看会不会触底。打算从上头翻过去的，不拦
  urge(s) {
    const f = s.fall(false); if (f.hit === 'rock' && f.in > -2) { const c = f.slab.hi < 500 && s.fall(true, f.slab.b - s.x + 20), clear = c && c.hit !== 'rock'; this.why = '要顶到了'; if (s.up) return clear || s.since < 1 ? null : 'down'; if (clear && f.top < 30 && f.t < 9 && s.since > 2) { this.why = '翻过去'; return 'up'; } return null; }
    this.why = ''; return super.urge(s);
  }
  tick(gd, dt) { super.tick(gd, dt); if (this.why && this.press) G.act.advice = this.why; }
  // 照现在这样飞，九秒里什么都碰不着，又不在风口上，才快进
  open(s) { const q = s.route.winds.find(q => s.x < q.a + 40 && s.x > q.a - 30); return !q && s.spare() > 7 && s.heat < .8 && s.fall(s.up).t > 9 && this.t > 8; }
  step(gd) {
    const s = G.sim, L = this.leak; if (L) L.quiet = true; this.kept = null; this.grace = Math.max(0, this.grace - gd); this.crash = Math.max(0, this.crash - gd * .9); if (this.radio && (this.radio.t += gd) > 5) this.radio = null; if (this.stop || s.still > 0) return; this.t += gd;
    if (this.cracked) {
      const before = this.oilLoss;
      this.oilLoss += gd * (s.up ? 1 : .28);
      if (before < 12 && this.oilLoss >= 12) this.yell('机油从裂缝里往外甩了，先焊机匣！','alert',()=>this.cracked);
      if (before < 23 && this.oilLoss >= 23) this.yell('快补上！我拉不起来了！','panic',()=>this.cracked);
    }
    const q = s.route.slabs.find(q => s.x > q.a && s.x < q.b); if (q) this.tight = Math.min(this.tight, s.alt < q.lo ? q.lo - s.alt : s.alt - q.hi); if (q && q.hi < 500) this.over = s.alt > q.hi;
    if (s.x >= s.len) { G.progress = 1; G.win(); }
  }
  // 蹭进去不深，擦掉一块蒙皮，把飞机推出来；一共救两回
  touch(h) {
    const s = G.sim, q = h.slab, rock = h.kind !== 'ground', d = rock ? Math.min(s.alt - q.lo, q.hi - s.alt) : 0, out = rock ? s.alt - q.lo < q.hi - s.alt ? q.lo - 4 : q.hi + 4 : s.ground(s.x) + 7; G.failText = rock ? '撞上岩桥了' : this.cracked && this.oilLoss > 18 ? '机匣一直在漏油，飞机爬不起来了' : '撞上谷底了'; if (this.grace > 0) { s.alt = out; s.vs = 0; return true; }
    if (this.scrapes >= RULE.saves || d > RULE.scrape) return false; this.scrapes++; this.grace = 2.2; this.crash = 1; this.cd = out < s.alt ? 1 : -1; s.alt = out; s.vs = rock ? 0 : 5; A.burst(); A.clang(1); G.shake = 24; G.flash = .5; G.hud.buzz([60, 40, 90]); this.yell('擦掉一块蒙皮！', 'panic', () => this.crash > 0, true);
    for (let i = 0; i < 7; i++) G.fx.spark(V(rnd(-3.6, 3.6), this.cd * rnd(3.4, 4.3), .9), 9, 5); if (G.open_().length < 3) make('Seam', this.cd > 0 ? [0, 1, 8] : [3, 4, 5, 6]) || make('Union'); return true;
  }
  margin() { return clamp(.72 - .32 * this.scrapes + .28 * clamp(this.tight / 45)); }
  gradeFlight(r) { r.text = this.scrapes ? `擦到岩石 ${this.scrapes} 次` : this.over ? '翻过中间那座岩桥' : '从岩桥底下穿过'; if (this.scrapes && r.rank === 'S') r.rank = 'A'; r.score = G.score = Math.round(15000 * r.v + 1000 * (1 - this.scrapes / 2)); }

  *run() {
    const s = G.sim, at = x => () => s.x >= x, first = !this.told.s2; s.x = 0;
    if (first) {
      G.hud.call([{face:RAVEN,name:'渡鸦气象台',text:'谷里没风，放心往下飞。'},
        {text:'没风？你看窗外，雨都快横着打了。',mood:'alert'}],()=>this.tell('s2'));
      yield .2;
    }
    yield .5; const a = G.add(new Case()); this.leak2 = G.add(new Leak(2)); const v = make('Valve', [7]); this.report('谷里没风，往下飞。', { report: '谷内无风', smoke: 0 });
    yield 1.6; this.yell('先补机匣，爬得快。', 'alert', () => !a.done); yield at(s.route.winds[0].a - 60); this.yell('这叫没风？', 'alert', () => s.x < 520);
    yield () => !G.cur || s.x > 560; if (s.x < 560) yield* this.key('up', '点「爬升」，离谷底远些。', true);
    // 封不封这股烟由玩家定，只说一次各有什么好处
    yield () => (a.done || s.x > 640) && !G.cur; if (this.leak && this.first('smoke')) { this.mate('留着烟，看得清风。拧上，爬得快。', 'calm', () => !!this.leak && !G.cur); this.tell('smoke'); }
    yield () => a.done && (s.x > 430 || s.x > 290 && !G.open_().length) || s.x > 900; if (s.x < 1420) { yield .5; const f = G.add(new Flange()); if (!G.cur) this.yell('机匣螺栓也松了！', 'alert', () => !f.done); }
    yield () => s.x > 540 && !G.open_().length || s.x > 640; const b = yield* this.place('Wet', [0, 1, 8], 700); if (b) this.yell('雨打进来了！', 'panic', () => !b.done);
    yield at(900); const c = yield* this.place('Plug', [8, 0, 6], 1100); if (c) this.yell('碎石打坏了火花塞！', 'panic', () => !c.done); const down = s.fall(false); if (s.up && down.hit === 'rock' && !G.cur) yield* this.key('down', '点「滑翔」，别顶到岩桥。', false);
    yield at(1240); const d = yield* this.place('Flood', [4, 5], 1400); if (d) this.yell('下面的缸灌油了！', 'panic', () => !d.done);
    yield at(1620); if (this.over) this.yell('翻过来了！', 'joy'); else { const f = yield* this.place('Union', [5, 6, 8], 1760); if (f) this.yell('落石砸松了接头！', 'panic', () => !f.done); }
    this.report('桥后气流平稳。', null);
    yield at(1880); if (this.leak && G.cur !== this.leak) { const l = this.leak; l.shut = true; const f = this.fire = G.add(new Fire(2)); f.upd = burn; this.yell('漏的油着火了！', 'panic', () => !f.done); yield () => f.done; l.shut = false; this.fire = null; } else if (!this.leak) { const f = yield* this.place('Valve', [1, 8], 2000); if (f) this.yell('气门粘住了！', 'panic', () => !f.done); }
    yield at(2070); this.report('前方下沉，立刻拉升！', { report: '前方下沉', smoke: 1 }); yield () => s.x > 2120; this.yell(this.leak ? '看烟，不听他们的。' : '看雨，不听他们的。', 'alert', () => s.x < 2300); yield at(2165); if (G.open_().length < 2) { const f = yield* this.place('Seam', [4, 5, 3], 2400); if (f) this.yell('窗缝裂了！', 'panic', () => !f.done); }
    yield at(2600); this.yell('出谷了！', 'joy'); yield () => false;
  }

  // ---- 画面 ----
  draw3(dt) {
    const s = G.sim, X = this.look, near = G.near > .5; this.gorge.step(dt, s, 5 * this.ahead(RULE.sight[1]) + (s.vs > 0 ? -.4 : .3)); const now = this.ahead(RULE.sight[1]); X.fall = -now * .62; X.rain = damp(X.rain, now ? 2.1 : .9, 1.6, dt); X.shade = this.gorge.shade; this.sand = damp(this.sand, now, 2.6, dt);
    this.w = damp(this.w, this.ahead(RULE.sight[0]), 2.4, dt); const L = this.leak || this.fire, w = this.w; if (!L) return; this.puff += dt; while (this.puff > 0) { this.puff -= .017; if (near) { this.whiff(L); continue; } const a = P(2, rnd(-.12, .12), 2.75, .7); G.fx.smoke(a, 1, .03, { a: .78, vx: rnd(3.4, 4.6) * (1 - .35 * Math.abs(w)), vy: w * rnd(4.6, 6) + rnd(-.25, .35), vz: .1, w: -.4, s0: .22, s1: rnd(1.3, 1.9), life: rnd(1.3, 1.9) }); }
    if (!near) this.vent = null;
  }
  // 推近时画面右下另冒一小股真烟，和机器上那股是同一种
  whiff(L) {
    const W = G.w, H = G.h, c = G.cur ? G.scr(G.cur.a()) : { x: W / 2 }, o = this.vent ??= { x: W * (c.x > W * .55 ? .24 : .80), y: H * .50 }, D = G.dist * .5, p0 = G.wld(o.x, o.y, D), R = G.wld(o.x + 100, o.y, D).sub(p0).multiplyScalar(.01), U = G.wld(o.x, o.y - 100, D).sub(p0).multiplyScalar(.01), px = R.length(), w = this.w, s = R.clone().multiplyScalar((1 - .6 * Math.abs(w)) * 58 + rnd(-5, 5)).addScaledVector(U, w * 74 + rnd(-5, 7)), z = p0.addScaledVector(R, rnd(-3, 3)); G.fx.smoke(z, 1, rnd(.01, .05), { a: 1, vx: s.x, vy: s.y, vz: s.z, w: 0, s0: 12 * px, s1: rnd(34, 50) * px, life: rnd(.9, 1.3) });
  }
  draw(p) {
    const g = p.g, W = G.w, H = G.h, t = G.now, a = Math.abs(this.sand); if (a > .04) { const d = this.sand < 0 ? 1 : -1; g.save(); g.lineCap = 'round'; for (let i = 0; i < 40; i++) { const r = Math.sin(i * 91.7) * .5 + .5, u = (i * .377 + t * (1.1 + r)) % 1, y = (d > 0 ? u : 1 - u) * (H + 120) - 60, e = (i * .61803) % 1, x = e < .5 ? e * W * .62 : W - (1 - e) * W * .62, l = 16 + 40 * r; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y - d * l); g.lineWidth = 1 + 1.8 * r; g.strokeStyle = `rgba(226,196,138,${.42 * a * (.35 + .65 * r)})`; g.stroke(); } g.restore(); }
    if (this.crash > 0) { const y = this.cd > 0 ? 0 : H, q = g.createLinearGradient(0, y, 0, y + this.cd * H * .4); q.addColorStop(0, `rgba(255,70,40,${.7 * this.crash})`); q.addColorStop(1, 'rgba(255,70,40,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); }
    if (this.radio) this.board(g); const L = this.leak; if (L && !L.shut && !G.cur && G.view === 'all' && this.t > 6 && !this.radio) { const s = G.scr(L.a()); g.save(); g.lineWidth = 1.6; g.strokeStyle = 'rgba(226,240,238,.62)'; g.beginPath(); g.arc(s.x, s.y, 9, 0, TAU); g.stroke(); g.restore(); }
  }
  // 渡鸦气象台的字幕：红底、鸦标，顶上正中，严苛里让开故障牌，和自己人的气泡不一样
  board(g) {
    const m = this.logo ??= Object.assign(new Image(), { src: RAVEN }), r = this.radio, k = clamp(r.t / .18) * clamp((5 - r.t) / .3), z = 13, S = G.hud.box.solid, y = G.hard ? S[1].b + 6 : 9; g.save(); g.globalAlpha = k; g.font = `800 ${z}px "Noto Sans SC","PingFang SC",sans-serif`; g.textBaseline = 'middle'; const w = g.measureText(r.text).width + 118, x = (S[0].r + S[2].l - w) / 2; g.fillStyle = 'rgba(66,16,12,.94)'; g.beginPath(); g.roundRect(x, y, w, 27, 4); g.fill(); g.strokeStyle = '#b8503a'; g.lineWidth = 1; g.stroke(); if (m.complete && m.naturalWidth) g.drawImage(m, x + 3, y + 3, 21, 21); g.fillStyle = '#ffb79a'; g.fillText('渡鸦气象台', x + 29, y + 14); g.fillStyle = '#ffeada'; g.fillText(r.text, x + 106, y + 14); g.restore();
  }
}
function burn(dt) { Fire.prototype.upd.call(this, dt); }
