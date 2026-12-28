// 第三场　甩掉回收船
// 渡鸦的无人回收船抓住火箭往回拖。箱子里的油成一整团：点着火，推力把它压到右头（箱底，靠泵那边）；关了火，船在往回拽，油就往左头（箱顶）漂
// 两只侧爪一左一右扎穿了箱壁，淹着的漏、修不了。想修哪头，就让油去另一头；油漫回来手上的活停住，退了接着做
// 主爪夹不动，靠油砸：关火让油漂远，再点火让它砸回箱底。漂满一趟砸开两格，漂一半砸开一格，没漂起来就不动
//   漂满省点火的油，可是关火久，航迹一直在缩；短冲四下费油，可是随时接得上推力。四格都咬着的时候光点火拉不长航迹，所以航迹短了只能先短冲
// 爪子全脱开，自己点着火让虚线重新够到绿线才赢。掉回大气层、油漏光就输
import { V, TAU, clamp, lerp, rnd, damp, sm, mesh, grp, box, cyl, at } from '../kit.js';
import { GR } from './tools.js';
import { Weld, WELD } from '../chain.js';
import { grip } from './bite.js';
import { Ep, rail, THREE, A, word, keep, fit, GO, COLD } from './ep.js';
import { Course, spot, RED } from './orbit.js';
import { U, COMMON } from './glsl.js';
import { raven, dark, grey, metal, lamp } from './ship.js';
import { claw, horn, blink, CLAW } from './raven.js';
import { WAVE } from './hull.js';
import L from './layout.js';

const TEETH = 4;
const K = {
  drift: .40, kick: 1.5, push: 2.7,          // 油往左头漂多快、从停到这么快要多急；点着火压回右头多急。漂满约两秒半，砸回来不到一秒
  half: .45, full: .95,                      // 漂到几成砸开一格、两格
  gain: 2.1, free: 3.4,                      // 点着火每秒多铺几秒的路；船甩掉以后
  pull: .60, side: .25, hold: [0, .10, .30, .60, 1.30], // 船每秒拖回去几秒：本来的、每只侧爪、主爪还咬着几格。四格全咬着，点着火也铺得很慢
  left: [14, 12], jerk: 3.5, far: 6.5, win: [19, 26],  // 开头还能滑几秒；主爪收紧那一下最多拽回去几秒；能滑到几秒，才好再关火等油漂走；绿线
  fuel: [62, 58], start: 3.5, burn: .55, leak: [1.15, 1.35], seep: [.60, .15], // 开头的油；点一次火、点着每秒、一处淹着的破口每秒、主爪根上每秒和每砸开一格多漏，各少百分之几。油压在箱底才从爪根漏
  grace: 1.0,                                // 虚线缩没了还撑几秒
};
const X0 = -9.3, X1 = -4.05, MID = -6.7, ZB = -1.12, SPOT = [[-8.72, -.20], [-4.86, -.20]], MAIN = CLAW.slice(0, 2), SIDE = ['左边', '右边'], NUM = ['', '一', '两', '三', '四'];
const zig = ([x, y], w = .17, h = .035) => [-1, -.55, -.1, .35, .7, 1].map((k, i) => V(x + k * w, y + (i % 2 ? h : -h), ZB + .05));

// ---- 扎穿箱壁的侧爪：往上拔掉，再焊上口子。淹着的时候动不了，见 still ----
class Claw extends Weld {
  get kin() { return 'Claw'; } split() { } // 裂口是这一场自己画的
  constructor(E, i) { super({ E, z: i, w: 1.4, label: SIDE[i] + '的爪', pos: V(...SPOT[i], ZB + .10), steps: [{ k: GR, m: 'pull', d: 96, way: -Math.PI / 2, h: '夹住，往上拔' }, { ...WELD, v: 34, h: '顺着口子焊' }] }, zig(SPOT[i]), 1, .020); }
  move(x, y) { if (this.s.m === 'pull') [x, y] = rail(this, x, y, '往上拔'); super.move(x, y); }
  hold(gd, x, y, rd) { super.hold(gd, x, y, rd); const n = this.L.length - 1; if (this.done || this.s.m !== 'trace' || this.p < .93) return; for (let j = Math.floor(this.i); j < n; j++) this.on(j); this.i = n; const e = this.E.G.scr(this.at(n)); super.hold(gd, e.x, e.y, 0); } // 看着焊到头了就算焊完：差一点点又被油淹，玩家看不出还缺什么
  a() { return this.st ? this.at(this.i) : this.pos.clone().setZ(ZB + .5); } hole() { return this.st ? this.mid() : this.pos.clone().setZ(ZB + .5); } put(p) { this.jaw_ = p; }
  left(i) { if (!i) { this.label = SIDE[this.z] + '漏油'; this.jaw_ = null; this.E.yank(this.z); } super.left(i); } gone() { super.gone(); this.jaw_ = null; if (this.done) this.o3.visible = false; }
}

export class Ep3 extends Ep {
  constructor(G, id) {
    super(G, id); const h = this.h = +this.hard; Object.assign(this, { keys: ['关火', '点火'], on: false, P: 0, u: 1, v: 0, top_: 1, fuel: K.fuel[h], claws: [], cuts: [], teeth: TEETH, main: false, grab: 0, off: 0, tug: 0, fall: 0, splash: 0, rest: 0, goal_: '飞到右上的绿线', wait: 1.1, look_: 0, more: '两边的口子早点焊上，漏得少', ship_: { y: 6 } });
    this.c = new Course({ x: 0, r: 21, win: K.win, view: [-3.5, 27], up: .1, h0: .74, past: [[-3, .66], [-2, .69], [-1, .72]] }); this.s.fuel = 200; this.s.T = [.30, .36, .30]; this.s.thrust = 0; this.build();
  }
  // ================= 按顺序出什么事 =================
  *flow() {
    const G = this.G, H = G.hud; G.go('ship', .01); this.beacon(4); yield .5; this.bot('唐工，回收船压过来了！', 'alert', () => this.claws.length > 0); this.come = 1; yield 1.7;
    this.stab(); this.pullback(21 - K.left[this.h]); this.grab = 1; this.goal_ = '拔掉右边的爪'; yield .5; G.go('all', .8); this.yell('它在往回拖。', 'panic', () => !!G.cur); yield 1.5; this.yell('看看箱子里还剩多少油。', 'alert', () => !!G.cur || this.on);
    // 露出来的都修完了，手空着：第一次在这里停一下，教油往哪头走
    if (this.first('key')) { yield () => this.main || !G.cur && !this.claws.some(f => !f.done && this.dry(f)) && (this.u < .02 && this.c.left > K.far || this.u > .98); if (!this.main) { const on = this.on; H.lesson({ target: !on, text: on ? '点「关火」，油会漂到左边' : '点「点火」，油会压到右边', done: () => false }); yield () => this.on !== on; H.les = null; } }
    // 两只侧爪都拔了，补好了口子，或者不补了直接去砸：主爪收紧
    yield () => this.claws.every(f => f.done) || this.loose2 && this.beat_; yield .35; this.main = true; this.pullback(clamp(this.c.left - 4.3, 0, K.jerk)); this.cam = 1; G.jolt(1.3); A.choke(); A.alarm(); G.flash = .2; this.goal_ = '用油砸开中间的爪';
    this.yell('中间这只夹不动，让油砸它！', 'panic', () => this.teeth < TEETH || !!G.cur); yield 1.2;
    if (this.first('slam')) { yield () => this.teeth < TEETH || !this.on || this.rest > .7; if (this.on && this.teeth === TEETH) { H.lesson({ target: false, text: '先点「关火」，让油漂远', done: () => false }); yield () => !this.on; H.les = null; } yield () => this.on || this.peak >= K.full || this.c.left < 2.2; if (!this.on && this.teeth === TEETH) { H.lesson({ text: '点「点火」，让油砸回来', done: () => false }); yield () => this.on; H.les = null; } }
    yield () => this.teeth <= 0; this.fling(); this.goal_ = '飞到右上的绿线'; this.beacon(20); G.go('away', .5); yield .5; this.yell('甩开了！回轨道去！', 'joy', () => this.c.short < 1); yield 1.7; G.go('all', .6);
    yield () => this.c.r >= K.win[0] + .5; this.safe = 1; this.goal_ = '飞到绿线了'; this.gl_ = 0; G.go('stub', .5); yield .5; this.yell('留着它。', 'alert', () => false); yield 1.5; this.end = 'win'; // 看断爪一共三秒：镜头一直往里推，灯越闪越急
  }
  stab() { const G = this.G; this.claws = [0, 1].map(i => this.add(new Claw(this, i))); this.claws.forEach(f => this.crack(f)); G.jolt(1.6); G.shake = 26; G.flash = .25; A.burst(); A.clang(1.2); }
  yank(i) { const o = this.arms[i]; o.userData.go = .01; A.pull(); A.burst(); this.G.jolt(.4); this.beat_ = 0; }
  get loose2() { return this.claws.length > 1 && this.claws.every(f => f.st > 0 || f.done); }
  get paws() { return this.off ? 0 : (this.claws.length ? this.claws.filter(f => !f.st && !f.done).length : 2) + 1; }
  pullback(n) { this.tug += n; } // 船猛拽一把：虚线不是一下跳过去，看得见它缩
  fling() { this.main = false; this.off = .01; this.ship.attach(this.boss); const G = this.G; this.stub.visible = true; G.flash = .5; G.jolt(1.6); G.shake = 26; A.burst(); A.clang(1.3); A.ignite(); } // 主爪连着船一起掀走，断了一截留在壳上

  // ================= 油在哪头 =================
  // u：0 贴着右头，1 贴着左头。油团两头的位置由它和剩多少油算出来，画面、小图、淹没都用这一份
  get len() { return lerp(.9, 3.0, clamp(this.fuel / 75)) * (1 - .35 * sm(0, 1, this.calm || 0)); } get b() { return X1 - (X1 - X0 - this.len) * this.u; } get a() { return this.b - this.len; } edge(u) { return X1 - (X1 - X0 - this.len) * u; }
  get peak() { return this.on ? this.top_ : Math.max(this.top_, Math.min(1, this.u + this.v * Math.abs(this.v) / (2 * K.push))); } // 现在点火，这一趟算漂了多远
  get force() { const p = this.peak; return p >= K.full ? 2 : p >= K.half ? 1 : 0; }
  dry(f) { return !!f.air; } still(f) { return f instanceof Claw && !f.air; }
  // 眼下修哪边：点着火油在右边，修左边；关了火油在左边，修右边。那边已经好了，就返回空
  get side() { return this.claws.find(f => !f.done && !f.z === this.on) || null; } get left_() { return this.claws.find(f => !f.done) || null; }
  todo(f) { return f.st ? `焊上${SIDE[f.z]}的口子` : `拔掉${SIDE[f.z]}的爪`; }
  why(f) { const t = this.side; return t && t !== f ? '先' + this.todo(t) : f.z ? this.on && this.c.left < K.far ? '先飞远一点' : '关火，让油漂走' : '点火，把油压走'; } // 刚点着火、还滑不远，不叫人马上关
  deny(f) { const t = this.side; return f instanceof Claw && t && t !== f ? this.why(f) : ''; } // 马上要泡进油里的那边不带过去，说该先修哪边
  shown(f) { return !(f instanceof Claw) || !!f.air && this.carded(f); } carded(f) { return !(f instanceof Claw) || f === (this.side || this.left_); }
  soak(f) { const x = SPOT[f.z][0], m = f.air ? .06 : .30, was = f.air; f.air = f.z ? this.b < x - m : this.a > x + m; if (!was && f.air) { f.held_ && A.tick_ && A.tick_(); } }
  press(on) {
    if (on === this.on) return true; if (!this.grab || this.safe) return false; const G = this.G, pk = this.peak; this.on = on;
    if (on) { this.top_ = pk; A.ignite(); this.fuel = Math.max(1, this.fuel - K.start); this.cost = 1.2; G.shake = Math.max(G.shake, 5); if (this.main) { if (pk < K.half) { G.note('油还没漂起来，砸不动', V(...MAIN, ZB + .3), 1); A.slip(); } } } else { A.cut(); this.top_ = this.u; } return true;
  }
  get low() { return !this.on && !this.off && this.grab && this.c.left < (this.main ? 1 : 3.4); } // 该喊“点火”了。甩主爪时每一趟都要滑到见底，喊得晚些
  get urge() { return !!this.low && !this.main; } // 甩主爪的时候，那两道线就是该不该点火，留着
  slam(p) { // 油砸到箱底
    const G = this.G, n = p >= K.full ? 2 : p >= K.half ? 1 : 0; G.shake = Math.max(G.shake, 4 + 18 * p); this.splash = p; A.tn(58, .5, .3 + .6 * p, 'sine', 30); A.nz(.5, 420, .3 + .6 * p, .45, 140, 'lowpass'); if (n && this.loose2) this.beat_ = 1; if (!this.main || !n) return;
    const m = Math.min(n, this.teeth), q = V(...MAIN, ZB + .2); this.teeth -= m; this.heave = 1; this.hot = 1; G.fx.spark(q, 12 + 16 * n, 3 + n); A.creak(1); A.clang(1); G.jolt(.5 + .4 * n); G.flash = .08 * n; if (this.teeth > 0) this.tag(`砸开${NUM[m]}格`, q, 3, 1); this.said_ = 0;
  }

  // ================= 规则 =================
  step(dt) {
    const G = this.G, s = this.s, h = this.h, c = this.c; if (!dt) return; this.P = this.on ? Math.min(1, this.P + dt * 5) : Math.max(0, this.P - dt * 5); this.cost = Math.max(0, (this.cost || 0) - dt);
    if (!this.grab) return this.engine(dt); if (this.safe) { this.calm = (this.calm || 0) + dt; this.engine(dt); return; } // 看断爪的时候，油再往里收一点，别盖住那盏灯
    // 油：点着火往右头压，关了火往左头漂
    if (this.on) this.v -= K.push * this.P * dt; else if (!this.off) this.v = Math.min(K.drift, this.v + K.kick * dt); this.u += this.v * dt; if (!this.on) this.top_ = Math.max(this.top_, this.u); if (this.u >= 1) { if (this.v > .3) { this.splash = .5; A.nz(.4, 300, .25, .4, 120, 'lowpass'); } this.u = 1; this.v = 0; }
    if (this.u <= 0) { const v = this.v; this.u = 0; this.v = 0; if (v < -.2) this.slam(this.top_); if (this.on) this.top_ = 0; } this.rest = this.on && this.u <= 0 ? this.rest + dt : 0; // 油在箱底停了多久
    for (const f of this.claws) if (!f.done) this.soak(f);
    { const f = G.cur, t = this.side; if (f instanceof Claw && !f.done && t && t !== f && !grip.touch) G.go('all', .5); } // 换了档，手指没按着：退回全景，看另一边露出来的那处。手指还按着就不动他
    // 油少在哪：淹着的破口、主爪松开的缝、点着火
    let n = 0; for (const f of this.claws) if (!f.done && !f.air) n += f.st ? 1 - .7 * f.p : 1; this.wet = n; this.seep = this.main && this.u < .3 ? K.seep[0] + (TEETH - this.teeth) * K.seep[1] : 0; this.fuel = Math.max(0, this.fuel - dt * (n * K.leak[h] + this.seep + K.burn * this.P)); if (this.fuel <= 0) { this.end = '燃料漏光了'; return; }
    if (this.fuel < 14 && !this.dry_ && !this.off) { this.dry_ = 1; A.alarm(); if (!G.cur) this.yell('油快没了！', 'panic', () => this.sayt > 2.4); }
    // 航迹：船一直往回拖
    const t = Math.min(this.tug, dt * 5); this.tug -= t; c.step(dt, this.on, this.off ? K.free : K.gain * this.P, (this.off ? 0 : K.pull + (this.main ? K.hold[this.teeth] : K.side * (this.paws - 1))) + t / dt); if (!this.off) c.r = Math.min(c.r, K.win[0] - 1.2);
    const low = this.low; if (low && !this.cry) { this.cry = 1; A.alarm(); this.yell('快掉下去了，点火！', 'panic', () => this.on); } if (c.left > 5) this.cry = 0;
    if (c.left <= .02) { if (!this.fall) { A.alarm(); G.jolt(.8); } this.fall += dt; G.shake = Math.max(G.shake, 8); if (this.fall > K.grace) { this.end = '被拖回大气层了'; return; } } else if (c.left > 2) this.fall = Math.max(0, this.fall - dt * .3);
    this.engine(dt); this.score = clamp((this.fuel - 5) / 32); this.tail = `燃料还剩 ${Math.round(this.fuel)}%`;
  }
  engine(dt) { const s = this.s; s.thrust = this.P; for (let i = 0; i < 3; i++) s.T[i] = damp(s.T[i], .14 + [.24, .42, .32][i] * this.P, .6, dt); s.spd[0] = s.spd[1] = damp(s.spd[0], this.P, 3, dt); s.fuel = 200; }
  flame() { return this.on || this.G.state === 'win' ? .3 + .7 * this.P : 0; }
  // 主爪点不动，说一声该怎么弄
  miss(x, y) { const G = this.G; if (this.off || !this.grab || G.tool < 0) return false; const s = G.scr(V(...MAIN, ZB + .4)); if (Math.hypot(x - s.x, y - s.y) > 52) return false; G.note(this.main ? '夹不动，让油砸它' : '夹不动，先拔侧爪', V(...MAIN, ZB + .4), 1); A.wrong(); return true; }
  top() { const f = this.G.cur, t = this.side; return f || (t ? t.air ? t : null : this.left_ ? null : undefined); } // 露出来的那处才亮

  // ================= 给界面 =================
  get gauge() { return { v: this.paws, name: '还剩', unit: '只爪', bar: this.off ? 0 : (this.paws - 1 + this.teeth / TEETH) / 3, low: false }; }
  get goal() {
    if (this.safe) return this.goal_; if (this.off) return this.on ? this.goal_ : '点火，飞到绿线'; if (this.low) return '点火，别掉下去'; if (this.main || !this.left_) return this.goal_;
    return this.side ? this.todo(this.side) : this.why(this.left_);
  }
  get progress() { return this.pm = Math.max(this.pm || 0, this.safe ? 1 : clamp(this.claws.reduce((a, f) => a + (f.done ? .24 : f.st ? .12 : 0), 0) + .10 * (TEETH - this.teeth) * (this.main || this.off ? 1 : 0))); }
  act() { const low = this.low || this.off && !this.on; return { v: this.P, line: null, want: false, on: this.on, busy: '', now: low, even: !low, advice: !this.grab || this.safe ? '' : low ? '快点火' : '' }; }
  get mini() { const t = this.G.now; return this.c.mini(t, { glow: this.glow, sign: '终点', extra: g => { if (this.off || !this.come) return; const [x, y] = spot(this.c.k(this.c.x), this.c.h); g.save(); g.translate(x + 1, y - 9); g.rotate(-.12); g.fillStyle = '#0c1413'; g.fillRect(-9, -4, 18, 7); g.fillRect(-7, 2, 3, 6); g.fillRect(4, 2, 3, 6); g.fillStyle = Math.sin(t * 7) > -.3 ? RED : '#5a1a10'; g.fillRect(-6, -2, 12, 2.5); g.restore(); } }); } // 黑影压在火箭上，两盏红灯
  get last() { return 'stub'; }
  eye(v) {
    const h = this.G.hud, id = h.box && h.box.id; if (!id) return null; if (this.eid !== id) { this.eid = id; const P = [[SPOT[0][0], SPOT[0][1], .20, ZB], [SPOT[1][0], SPOT[1][1], .20, ZB], [-9.0, -.62, 0, 0], [-4.4, -.62, 0, 0], [-6.6, .80, 0, 0]]; this.ea = { ...fit(h, P, [-6.7, 0]), look: [-6.7, 0, 0] }; }
    if (v === 'all') { const B = h.box.solid, y = B[3].t - 6, s = Math.min(this.ea.s, y / 3.5); return s < this.ea.s ? { s, look: [-6.55, 0, 0], x: h.W * .5, y: y / 2 + 3 } : this.ea; } // 整只箱子都看得见，油往哪头走一眼就懂
    if (v === 'ship') { const s = Math.min(h.H / 6.4, h.W / 13); return { s, look: [-6.7, 1.05, 0], x: h.W * .5, y: 84 + 2.1 * s, n: [.10, .16, 1] }; }
    if (v === 'away') { const s = Math.min(h.H / 9, h.W / 17); return { s, look: [-2.6, 2.0, 0], x: h.W * .5, y: h.H * .56, n: [.12, .10, 1] }; } // 拉到外面，看船翻着往后落
    if (v === 'stub') { const k = sm(0, 3.4, this.look_); return { s: h.H * (.56 + .34 * k), look: [MAIN[0] + .10 * k, MAIN[1] + .08 * k, ZB + .3], x: h.W * .5, y: h.H * .52, n: [.34 - .26 * k, .20 - .10 * k, 1] }; } return null; // 一直往那盏灯上推
  }
  draw(p) {
    const G = this.G, now = G.now, c = G.cur; this.pointer(p); if (G.view !== 'all' || !this.grab || this.safe) return; keep(p); const g = p.g;
    if (c instanceof Claw && !c.done && !c.air) { const s = G.scr(c.a()), go = (c.z === 1) !== this.on, y = s.y + 64 > G.hud.H - 118 ? s.y - 60 : s.y + 66; p.arc(s.x, s.y, 46); p.ink(4, COLD, .55 + .25 * Math.sin(now * 5)); const w = go ? '按住别松，油在退' : this.why(c); if (!G.hud.pops.some(q => q.s === w)) word(p, s.x, y, w, COLD, 14); } // 刚飘过同一句大字，就不再写一遍
    if (!c) {
      const T = v => G.scr(V(v, 0, 0)).x, B = G.hud.box.solid, y0 = Math.max(G.scr(V(-6.7, 1.22, 0)).y, B[1].b + 4), y1 = Math.min(G.scr(V(-6.7, -1.22, 0)).y, B[3].t - 2); // 上下让开故障牌和工具栏
      if (this.main && !(this.hot > 0)) { // 两道线：油的右边退过第一道，点火砸开一格；退过第二道，砸开两格
        const pk = this.peak, rate = K.pull + .1 + K.hold[this.teeth]; [K.half, K.full].forEach((k, i) => { const x = T(this.edge(k)), hit = !this.on && pk >= k, wait = this.on ? k / K.drift + .2 : (k - pk) / K.drift, can = hit || this.c.left > wait * rate, col = hit ? GO : can ? '#fff4d2' : RED;
          g.setLineDash(hit ? [] : [7, 7]); g.beginPath(); g.moveTo(x, y0 + 6); g.lineTo(x, y1 - 48); p.ink(hit ? 5 : 3, col, hit ? 1 : .85); g.setLineDash([]); word(p, x, y1 - 13, can ? i ? '砸两格' : '砸一格' : '来不及', col, 14); const n = i + 1; g.fillStyle = 'rgba(8,14,16,.88)'; g.beginPath(); g.roundRect(x - n * 8 - 3, y1 - 43, n * 16 + 6, 20, 5); g.fill(); g.fillStyle = hit ? GO : can ? '#ff5a3a' : '#5c4640'; for (let j = 0; j < n; j++) { g.beginPath(); g.roundRect(x - n * 8 + 2 + j * 16, y1 - 40, 12, 14, 2); g.fill(); } });
      }
      if (this.main) this.lock(p, G.scr(V(...MAIN, ZB + .4)));
      const x = clamp((T(Math.max(this.a, X0)) + T(Math.min(this.b, X1))) / 2, T(X0 + .7), T(X1 - .7)), low = this.fuel < 18; word(p, x, (x > B[2].l - 40 ? Math.max(y0, B[2].b) : y0) + 16, `油 ${Math.ceil(this.fuel)}%`, this.cost > .3 ? '#ffb45a' : low ? RED : COLD, this.cost > .3 ? 17 : 15); // 油就写在油上
    }
    g.restore();
  }
  lock(p, s) { // 主爪的四格：咬着是红的、往下扣；砸开了变绿、抬起来。两道线底下画的是同一种格子
    const g = p.g, k = Math.max(0, this.hot || 0); g.save(); g.translate(s.x, s.y - 52); g.fillStyle = 'rgba(8,14,16,.88)'; g.beginPath(); g.roundRect(-46, -11, 92, 24, 6); g.fill(); for (let i = 0; i < TEETH; i++) { const open = i >= this.teeth; g.fillStyle = open ? GO : '#ff5a3a'; g.beginPath(); g.roundRect(-39 + i * 20.5, open ? -8 - 4 * k : -5, 16, open ? 8 : 15, 2); g.fill(); } g.restore();
  }

  // ================= 画面和声音 =================
  build() {
    const bk = this.bk = dark(), gy = grey(), st = metal(0xaeb6ba, .95, .26, 1.8), red = this.red = lamp();
    // 爪子：从上面下来的一根臂，末端三根弯钩，一圈红灯
    const arm = (x, y, z, r, n, w) => { const top = V(x * .35 + MID * .65, 3.2, .1), P = new THREE.CatmullRomCurve3([top, V(x, 1.75, .30), V(x, y + .85, -.10), V(x, y + .10, z + .42)], false, 'catmullrom', .4), g = grp(mesh(new THREE.TubeGeometry(P, 26, w, 8), bk, false), mesh(at(cyl(r * .62, .16, 16), x, y, z + .42, TAU / 4), gy, false), mesh(at(new THREE.TorusGeometry(r * .62, .022, 6, 22), x, y, z + .50), red, false)); for (let i = 0; i < n; i++) { const m = mesh(horn(TAU / 4 + i / n * TAU, r, .40, w * .8), st, false); m.position.set(x, y, z); g.add(m); } g.userData = { go: 0, x, y }; return g; };
    this.arms = SPOT.map(([x, y]) => arm(x, y, ZB, .24, 3, .070)); this.boss = arm(...MAIN, ZB, .40, 4, .12); this.root.add(...this.arms, this.boss);
    this.root.add(this.ship = raven(bk, gy, red));
    this.stub = claw(); this.bulb = this.stub.userData.bulb; this.stub.visible = false; this.root.add(this.stub); // 主爪断在壳上的那一截
    // 破口
    const hm = this.hm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { k: { value: 1 } }, vertexShader: 'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 q;void main(){float a=atan(q.y,q.x),r=length(q),e=r+.13*sin(a*5.)+.08*sin(a*11.+1.)+.05*sin(a*23.);if(e>.96)discard;vec3 c=mix(vec3(.002,.004,.008),vec3(.42,.46,.48),smoothstep(.62,.70,e));c=mix(c,vec3(.05,.06,.065),smoothstep(.74,.90,e));gl_FragColor=vec4(c,1.-smoothstep(.84,.96,e));}' });
    // 盖在工具上的一层燃料：淹着的时候，爪子和工具都在水下
    this.veil = new THREE.Mesh(new THREE.PlaneGeometry(L.tank.x - L.hull.x0, 2.7), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, depthTest: false, uniforms: { ...U, k: { value: .5 } }, vertexShader: `out vec3 vP;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`, fragmentShader: `${COMMON}${WAVE}in vec3 vP;out vec4 oC;uniform float k;void main(){float d=dp(vP);if(d<0.||abs(vP.y)>RR(vP.x))discard;vec3 c=mix(vec3(.05,.30,.44),vec3(.006,.05,.11),1.-exp(-d*1.6))+vec3(.5,.9,1.)*ss(.035,.0,d);oC=vec4(c*dimk(),mix(k,.95,ss(.030,.0,d)));}` })); this.veil.position.set((L.tank.x + L.hull.x0) / 2, 0, .02); this.veil.renderOrder = 40; this.veil.frustumCulled = false; this.root.add(this.veil);
  }
  crack(f) { const m = f.o3 = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.hm), p = f.pos || f.mid(); m.position.set(p.x, p.y, ZB - .02); m.scale.set(.46, .34, 1); m.renderOrder = 1.2; this.root.add(m); this.cuts.push(m); }
  frame(dt) {
    const G = this.G, now = G.now, near = k => Math.max(0, 1 - k * 12); this.splash = damp(this.splash, 0, 2.2, dt); this.hot = Math.max(0, (this.hot || 0) - dt * .8);
    U.uLv.value = -9; U.uSl.value.set(0, 0, 0); U.uSb.value.set(this.a - .4 * near(1 - this.u), this.b + .4 * near(this.u), .012 * Math.abs(this.v) + .035 * this.splash, 1); // 贴着箱头的那一面不露油面
    // 船和爪子
    const S = this.ship_; S.y = damp(S.y, this.come ? 3.15 : 7, 2.6, dt); const drag = this.main ? 1 : .35; if (this.off) { this.off += dt; const k = this.off; this.ship.position.set(MID + .9 * k + .62 * k * k, 3.15 + 1.15 * k - .33 * k * k, -.5 * k); this.ship.rotation.set(.35 * k, .25 * k, -1.25 * k); this.ship.visible = k < 6; } else { this.ship.position.set(MID + .04 * drag * Math.sin(now * 2.3), S.y + .03 * Math.sin(now * 2) + .05 * drag * this.P * Math.sin(now * 31), 0); this.ship.rotation.set(0, 0, .02 * Math.sin(now * 1.3) + .05 * drag * Math.sin(now * 1.9)); this.ship.visible = true; }
    const on = this.claws.length > 0; this.arms.forEach((o, i) => { const f = this.claws[i], u = o.userData; if (u.go) u.go += dt; o.visible = on && !(u.go > .9); const j = f && f.jaw_, lift = u.go ? u.go * u.go * 6 : 0; o.position.set(j ? j.x - u.x : 0, (j ? j.y - u.y : 0) + lift, j ? .12 : 0); if (o.visible && !u.go) o.position.x += .004 * Math.sin(now * 40); });
    if (!this.off) { this.heave = damp(this.heave || 0, 0, 5, dt); this.boss.visible = on; this.boss.position.set(this.main ? .010 * Math.sin(now * 37) : 0, this.main ? .05 * (TEETH - this.teeth) + .02 * Math.sin(now * 5) + .24 * this.heave : 0, 0); this.boss.rotation.z = 0; }
    this.red.emissiveIntensity = 2.4 + 1.4 * Math.sin(now * (this.main ? 13 : 5)); if (this.safe) this.look_ += dt; if (this.stub.visible) { const k = this.look_; this.bulb.emissiveIntensity = !this.safe ? blink(now) : k > 2.5 ? 9 : Math.sin(5 * k + 4.2 * k * k) > -.2 ? 6.5 : .15; } // 看着它的时候，灯越闪越急，最后亮着不灭
    this.veil.material.uniforms.k.value = damp(this.veil.material.uniforms.k.value, G.cur ? .62 : .34, 6, dt);
  }
  flows(gd) {
    const X = this.G.fx; if (this.seep > 0 && Math.random() < gd * 26 * this.seep) X.steam(V(MAIN[0], MAIN[1] - .13, ZB + .22), 2, { vx: .55, vy: -1.7, vz: .5, s0: .016, s1: .049, life: .41, a: .84, c: [.56, 1.11, 1.36] });
    for (const f of this.claws) { if (f.done || f.air) continue; const p = f.pos; if (Math.random() < gd * 40) { const a = rnd(TAU), r = rnd(.25, .5); X.steam(p, 1, { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, z: p.z + .1, vx: -Math.cos(a) * r * 3, vy: -Math.sin(a) * r * 3, vz: 0, s0: .05, s1: .02, life: .3, a: .7, c: [.75, 1.2, 1.4] }); } } // 往外漏：碎沫往口子里收
    if (this.splash > .25 && Math.random() < gd * 90 * this.splash) X.steam(V(this.a + rnd(-.1, .2), rnd(-1, 1), .05), 1, { vx: -rnd(.6, 2.2) * this.splash, vy: rnd(-.6, .6), vz: .2, s0: .05, s1: rnd(.12, .26), life: rnd(.3, .6), a: .35, c: [.7, .95, 1.05] });
    if (this.off && this.off < .5) X.fire(V(MID + rnd(-1.2, 1.2), 1.7 + rnd(0, 1), .2), 1, .7); if (this.off) this.trail(gd);
  }
  get hiss() { return this.wet ? .16 * Math.min(3, this.wet) : 0; }
  sound(live) { const v = live ? Math.min(1, Math.abs(this.v) * .8) : 0; A.pan('slosh', clamp((.5 - this.u) * 1.4, -.8, .8)); A.loop('slosh', v, 300 + 160 * Math.abs(this.v)); A.loop('quake', live && !this.off && this.grab ? .25 + .35 * this.main : 0); }
  after(dt, t) { this.trail(dt); this.splash = 0; if (this.off) return; if (this.fall > 0) this.G.shake = Math.max(this.G.shake, 12 * Math.max(0, 1 - t / 2)); }
  trail(gd) { const k = this.off; if (!k || k > 4 || Math.random() > gd * 50) return; const p = this.ship.localToWorld(V(-1.9, .12, .7)); if (k < 1.6) this.G.fx.fire(p, 1, .5); this.G.fx.steam(p, 1, { vx: rnd(-.3, .3), vy: rnd(-.2, .4), vz: 0, s0: .12, s1: .5, life: 1.1, a: .22, c: [.55, .5, .5] }); } // 推进器冒着烟翻走
  log() { return `油${this.fuel.toFixed(0)} 滑${this.c.left.toFixed(1)}${this.on ? '开' : '关'} 漂${this.u.toFixed(2)}/${this.peak.toFixed(2)} 爪${this.paws} 齿${this.teeth} 露${this.claws.map(f => f.done ? '好' : f.air ? 1 : 0).join('')}`; } // 测试时看的
  gone() { U.uSl.value.set(0, 0, 0); U.uSb.value.set(0, 0, 0, 0); }
}
