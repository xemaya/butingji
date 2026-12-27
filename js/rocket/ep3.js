// 第三场　甩掉回收船
// 渡鸦的无人回收船抓住火箭，爪子扎穿燃料箱，防晃板也掉了。破口淹在燃料里就漏、够不着；点「荡开」，一箱燃料左右涌，两头轮流露出来，露出来才修得动
// 一直荡，箱底的出口吸进气，泵要熄火；一直稳着，什么都露不出来，燃料漏光。淹住时活停在那里等，露出来自己接着走
// 最后主爪收紧往回拖：补上裂口，把一直压着的浪荡到最大，一下一下把船撞下去。船甩飞就赢
import { V, TAU, clamp, lerp, rnd, damp, sm, mesh, grp, box, cyl, at } from '../kit.js';
import { GR, TO } from './tools.js';
import { Fault, Weld, WELD } from '../chain.js';
import { grip } from './bite.js';
import { Ep, THREE, A, line, word, fuse, keep, fit, GO, COLD } from './ep.js';
import { U, COMMON } from './glsl.js';
import { WAVE } from './hull.js';
import L from './layout.js';

const K = {
  beat: 5.6, amp: 1.2, rise: 1.4, fall: 1.0,        // 一个来回几秒；荡到最大时两头各高低多少；荡起来、平下来多快
  level: [-.26, .42],                               // 燃料空、满时液面在哪
  leak: [.94, 1.04],                                // 一处淹着的破口每秒漏百分之几
  gas: [16, 12.5], fill: 3.6, line: .72,            // 一直荡几秒吸空；稳住几秒吸满；多满该稳住
  tear: [20, 15], again: [7, 6], worse: .7,         // 多久没修动一点，爪子开始撕箱壁；以后几秒撕一回；一回多漏几成
  back: [2.8, 2.2],                                 // 稳住几秒，主爪咬回一扣。稳一下就荡，它来不及
};
const MID = -6.7, HALF = 2.6, ZB = -1.12, SPOT = [[-8.72, -.20], [-4.86, -.20]], MAIN = [-7.45, -.02], SIDE = ['左', '右'];
const zig = ([x, y], w = .20, h = .05) => [-1, -.55, -.1, .35, .7, 1].map((k, i) => V(x + k * w, y + (i % 2 ? h : -h), ZB + .05));

// ---- 泡在箱里的活：淹着就停在原处等，不倒退；露出来自己接着走，手指不用松 ----
class Soak extends Weld {
  split() { } // 裂口是这一场自己画的
  get dry() { return this.E.dry(this); }
  hold(gd, x, y, rd) {
    const m = this.s.m, W = this.E.G; if (!this.dry) { this.idle = 0; this.soaked = 1; if (m === 'trace') W.weld = null; this.pin(); return; } if (m === 'trace' && this.soaked) W.weld = this; // 水下打不着弧
    if (m === 'trace' && this.soaked) { this.pin(7); const v = grip.spot(); super.hold(gd, v.x, v.y, rd); return; } // 被浪打断过的焊缝，按着就自己往前走
    if (m === 'trace') super.hold(gd, x, y, rd); else if (this.soaked && !this.done) { this.soaked = 0; super.move(x, y); }
  }
  move(x, y) { if (this.dry) super.move(x, y); else this.idle = 0; }
  pin(ahead = 0) { if (this.s.m !== 'trace' || grip.t !== this) return; const p = this.E.G.scr(this.at(Math.min(this.L.length - 1, this.i + ahead))), b = grip.base(); grip.dx = p.x - b.x; grip.dy = p.y - b.y; }
}
class Claw extends Soak { // 扎穿箱壁的爪子：拔出来，焊上口子
  get kin() { return 'Claw'; }
  constructor(E, i) { super({ E, z: i, w: 1.4, label: SIDE[i] + '爪在漏', pos: V(...SPOT[i], ZB + .10), steps: [{ k: GR, m: 'pull', d: 96, way: -Math.PI / 2, h: '夹住，往上拔' }, { ...WELD, v: 18, h: '顺着口子焊' }] }, zig(SPOT[i]), 1, .020); }
  a() { return this.st ? this.at(this.i) : this.pos.clone().setZ(ZB + .5); } hole() { return this.st ? this.mid() : this.pos.clone().setZ(ZB + .5); } put(p) { this.jaw_ = p; }
  left(i) { if (!i) { this.jaw_ = null; this.E.yank(this.z); } super.left(i); } gone() { this.jaw_ = null; if (this.done) this.E.shut(this); }
}
class Rip extends Soak { // 浪把箱壁撞裂了一道
  get kin() { return 'Rip'; } constructor(E, p) { super({ E, z: 2, w: 1.1, label: '箱壁裂了', steps: [{ ...WELD, v: 18, h: '顺着裂口焊' }] }, zig(p, .22, .06), 0, .020); } gone() { if (this.done) this.E.shut(this); }
}
export class Ep3 extends Ep {
  constructor(G, id) {
    super(G, id); const h = +this.hard; Object.assign(this, { keys: ['稳住', '荡开'], h, on: false, a: 0, ph: 0, fuel: 100, gas: 0, claws: [], cuts: [], main: null, notch: 3, calm: 0, side: 0, more: '少漏一点', wait: 4.2, goal_: '摆脱抓钩', drag: 0, sunk: 0, stall: 0, best: 0, torn: 0, ship_: { y: 6, r: 0, x: 0 } });
    this.s.fuel = 200; this.s.T = [.42, .50, .44]; this.build();
  }
  // ================= 按顺序出什么事 =================
  *flow() {
    const G = this.G, H = G.hud; let go; G.go('ship', .01); yield .5; this.bot('唐工，回收船抓住我们了。', 'alert', () => this.claws.length > 0); this.come = 1; yield 1.7; // 船从上面压下来
    this.stab(); yield .5; G.go('all', .8); this.goal_ = '荡开再修'; this.yell('板掉了，点荡开', 'alert', () => this.on);
    if (this.first('key')) { yield 1.6; H.lesson({ text: '点「荡开」，破口露出来才能修', done: () => false }); yield () => this.on; } yield () => this.a > .55; H.les = null;
    yield () => this.claws.some(f => f.done); this.goal_ = '还有一只'; yield () => this.claws.every(f => f.done);
    // 主爪收紧，往回拖
    yield .5; this.main = { t: 0 }; this.notch = 3; this.cam = 1; G.jolt(1.3); A.choke(); A.alarm(); G.flash = .2; this.goal_ = '甩掉主爪'; go = this.flip(); this.yell('它在拖我们！荡到底！', 'panic', () => go() || this.notch < 2.5 || !this.main || this.on && this.gas > .70);
    yield () => this.notch <= 1.5; this.rip = this.add(new Rip(this, SPOT[1].map((v, i) => v + (i ? .04 : 0)))); this.crack(this.rip); this.G.jolt(.8);
    yield () => this.notch < 1.1 && !this.rip.done || this.notch <= 0; if (!this.rip.done) { this.goal_ = '先补裂口'; yield () => this.rip.done; this.goal_ = '甩掉主爪'; go = this.flip(); this.yell('补好了，再荡一下！', 'alert', () => go() || this.notch <= 0 || this.on && this.gas > .70); }
    yield () => this.notch <= 0; G.go('away', .55); this.fling(); this.goal_ = '甩掉了'; yield .5; this.yell('甩掉了，走！', 'joy', () => false); yield .3; this.end = 'win';
  }
  stab() { const G = this.G; this.claws = [0, 1].map(i => this.add(new Claw(this, i))); this.claws.forEach(f => this.crack(f)); G.jolt(1.6); G.shake = 26; G.flash = .25; A.burst(); A.clang(1.2); }
  yank(i) { const o = this.arms[i]; o.userData.go = .01; A.pull(); A.burst(); this.G.jolt(.4); }
  shut(f) { const o = f.o3; if (o) o.userData.shut = 1; } // 焊好了，裂口收掉
  fling() { if (this.main && this.main.f) this.shut(this.main.f); this.main = null; this.off = .01; this.ship.attach(this.boss); const G = this.G; // 主爪连着船一起掀走
    G.flash = .5; G.jolt(1.6); G.shake = 26; A.burst(); A.clang(1.3); A.win && A.ignite(); }

  // ================= 液面 =================
  get level() { return lerp(K.level[0], K.level[1], clamp(this.fuel / 100)) - this.sunk; } get tilt() { return -this.a * K.amp * Math.cos(this.ph) / HALF; } // 往右边高多少
  surf(x) { return this.level + this.tilt * (x - MID); } // 画面用的也是这一条
  dry(f) { const p = f.pos || f.mid(); return this.surf(p.x) < p.y - .10; }
  get holes() { return this.G.faults.filter(f => f instanceof Soak && !f.done && !f.dead); }
  press(on) { this.on = on; if (on && this.a < .1) this.ph = this.first_ = 0; A.valve(on); return true; }
  step(dt) {
    const G = this.G, s = this.s, h = this.h; if (!dt) return; const a0 = this.a, c0 = Math.sin(this.ph); this.a = this.on ? Math.min(1, this.a + dt / K.rise * (.25 + .75 * (1 - this.a) + .12)) : Math.max(0, this.a - dt / K.fall * (.15 + this.a * .85)); if (this.a > .01) this.ph += dt * TAU / K.beat;
    // 浪撞到箱头
    if (c0 * Math.sin(this.ph) < 0 && this.a > .5) this.hit(Math.cos(this.ph) > 0 ? 0 : 1);
    // 漏：淹着的才漏
    let n = 0; for (const f of this.holes) if (!this.dry(f)) n += (f.st && f.s.m === 'trace' ? 1 - .7 * f.p : 1) * (1 + K.worse * (f.torn || 0)); if (this.main && this.main.torn) n += .9 + K.worse * this.main.torn; this.wet = n; this.rips(dt); this.fuel = Math.max(0, this.fuel - n * K.leak[h] * dt); if (this.fuel <= 0) { this.end = this.torn > 1 ? '箱壁撕开，燃料漏光了' : '燃料漏光了'; return; }
    // 吸气：荡着的时候出口露出来
    const g0 = this.gas; this.gas = clamp(this.gas + (this.a > .5 ? dt / K.gas[h] * (!h && this.gasped === 1 && this.gas >= .72 ? .5 : 1) /* 标准：头一回喊“稳住”，多给一倍时间反应 */ : this.a < .35 ? -dt / K.fill : 0)); if (g0 < .72 && this.gas >= .72) { A.alarm(); if (!this.gasped) { this.gasped = 1; this.yell('泵吸进气了，稳住！', 'panic', () => !this.on); } else this.gasped = 2; } if (this.gas >= 1) { this.end = '泵吸空，熄火了'; return; }
    // 主爪：荡着一扣一扣松，稳久了又咬回去
    if (this.main) { this.main.t += dt; this.calm = this.a < .4 ? this.calm + dt : 0; if (this.calm > this.grip_ && this.notch < 3) { this.calm = 0; this.bites = (this.bites || 0) + 1; this.notch = Math.min(3, Math.floor(this.notch) + 1); this.tag('又咬紧了', V(...MAIN, ZB), 0, 1); A.clang(1); G.jolt(.6); } }
    this.drag = damp(this.drag, this.main ? 1 : 0, 2, dt); const cough = this.gas > .6 ? (this.gas - .6) * 2 * Math.max(0, Math.sin(this.t * 17) * Math.sin(this.t * 5.3)) : 0; s.thrust = 1 - cough * .8 - .25 * this.drag; s.spd = [0, 1].map(k => damp(s.spd[k], 1 - .5 * this.gas - .3 * cough, 6, dt)); if (cough > .3) G.shake = Math.max(G.shake, 4); s.fuel = 200 * this.fuel / 100;
    this.score = clamp((this.fuel - 12) / 28); this.tail = `燃料还剩 ${Math.round(this.fuel)}%`;
  }
  // 一直修不动：爪子越抓越深。先喊一声，再一下一下把口子撕大，漏得更快
  rips(dt) {
    const G = this.G, h = this.h, H = this.holes, m = this.main; if (!H.length && !m) { this.stall = 0; return; }
    const q = [...this.claws, this.rip].reduce((a, f) => a + (!f ? 0 : f.done ? 3 : f.st + (f.s.m === 'trace' ? f.p : 0)), 0) + (m ? 3 - this.notch : 0); if (q > this.best + .02) { this.best = q; this.stall = 0; return; }
    const o = this.stall, t = K.tear[h]; this.stall += dt; if (o < t - 4 && this.stall >= t - 4) { A.creak(1); G.jolt(.5); const go = this.flip(); this.yell('爪子在撕箱壁！', 'panic', () => go() || this.stall < 1 || !!G.cur); }
    if (this.stall < t) return; this.stall -= K.again[h]; this.torn++; const p = m ? V(...MAIN, ZB + .2) : H[0].a(); for (const f of H) { f.torn = (f.torn || 0) + 1; this.grow(f); } if (m) { if (!m.torn) this.crack(m.f = { pos: V(...MAIN, ZB + .1), big: 1 }); m.torn = (m.torn || 0) + 1; m.f.torn = m.torn; this.grow(m.f); } this.tag('口子撕大了', p, 0); G.jolt(1); G.shake = 16; A.burst(); A.creak(1);
  }
  grow(f) { if (f.o3) { const k = 1 + .28 * f.torn; f.o3.scale.set((f.big ? .62 : .46) * k, (f.big ? .46 : f instanceof Rip ? .20 : .34) * k, 1); } }
  hit(i) { // i 是撞上哪一头
    const G = this.G; this.side = i; G.shake = Math.max(G.shake, 9 * this.a); A.tn(58, .5, .7 * this.a, 'sine', 30); A.nz(.5, 420, .6, .45 * this.a, 140, 'lowpass'); this.splash = 1;
    if (this.main && this.a > .8) { const p = V(...MAIN, ZB + .2); if (this.notch < 1.1 && !this.rip.done) { this.tag('先补裂口', this.rip.mid(), 1); return; } /* 浪从裂口漏掉，最后一下没劲 */ this.notch -= .5; this.stall = 0; G.fx.spark(p, 16, 3); A.creak(1); if (this.notch % 1 === 0 && this.notch > 0) { this.tag(['', '还差一扣', '松了一扣'][this.notch], p, 3, 1); A.clang(1); G.jolt(.7); } }
  }
  get grip_() { return K.back[this.h] + .7 * (this.bites || 0); } // 主爪咬一回松一点劲，再咬就慢：手慢的人也甩得掉
  // 现在该不该换档：吸进气了就稳住，吸满了、还有活就荡开
  get job() { return this.main || this.holes.length > 0; } get want() { return this.on ? this.gas > .76 || !this.job : this.claws.length > 0 && this.job && (this.gas < .10 || !!this.main && this.calm > this.grip_ - 1.1); } // 主爪咬着的时候，稳一下就得接着荡
  top() { const c = this.holes.filter(f => this.dry(f)); return this.G.cur || (c.length ? c.reduce((a, f) => (f.st || 0) > (a.st || 0) ? f : a) : this.holes.length ? null : undefined); } // 露出来的那处才亮
  flame() { return this.G.state === 'win' ? 1 : this.s.thrust; } get tight() { return this.fuel < 20; }

  // ================= 给界面 =================
  get gauge() { return { v: Math.ceil(this.fuel), name: '燃料', unit: '%', bar: this.fuel / 100, low: this.fuel < 28 || this.gas > .72 }; } get goal() { return this.goal_; }
  get progress() { return clamp(.27 * this.claws.reduce((a, f) => a + (f.done ? 1 : .4 * f.st), 0) + (this.claws.length && this.claws.every(f => f.done) ? .14 * (3 - Math.max(0, this.notch)) : 0) * (this.main || this.off ? 1 : 0)); }
  act() { const near = this.gas > .76; return { v: this.gas, line: K.line, want: this.want, on: this.on, busy: '', stuck: '', now: this.on && near, advice: this.on ? near && this.gasped > 1 ? '该稳住了' : '' : this.want ? '荡开' : this.gas > .2 && this.job ? '等泵吸满' : '' }; }
  get mini() { // 小图：剖开的箱子，液面、破口、出口
    return g => {
      g.fillStyle = 'rgba(12,20,19,.72)'; g.beginPath(); g.roundRect(0, 0, 118, 78, 6); g.fill(); const X = x => 12 + (x + 9.4) / 5.4 * 92, Y = y => 36 - y * 20, now = this.G.now; g.save(); g.beginPath(); g.roundRect(X(-9.4), 10, 92, 50, 14); g.clip(); g.fillStyle = 'rgba(236,232,214,.12)'; g.fillRect(0, 0, 118, 78); g.beginPath(); g.moveTo(X(-9.4), Y(this.surf(-9.4))); g.lineTo(X(-4), Y(this.surf(-4))); g.lineTo(X(-4), 70); g.lineTo(X(-9.4), 70); g.closePath(); g.fillStyle = '#2f86ad'; g.fill(); g.restore(); g.beginPath(); g.roundRect(X(-9.4), 10, 92, 50, 14); g.strokeStyle = '#ece8d6'; g.lineWidth = 2.5; g.stroke();
      for (const f of this.holes) { const p = f.pos || f.mid(), d = this.dry(f); g.beginPath(); g.arc(X(p.x), Y(p.y), f.big ? 7 : 5, 0, TAU); g.fillStyle = d ? GO : '#ff5a3a'; g.fill(); g.strokeStyle = '#0c1413'; g.lineWidth = 2; g.stroke(); }
      if (this.main) for (let i = 0; i < 3; i++) { g.beginPath(); g.rect(X(MAIN[0]) - 17 + i * 12, Y(0) - 5, 9, 10); g.fillStyle = i < this.notch ? '#ff5a3a' : GO; g.fill(); g.strokeStyle = '#0c1413'; g.lineWidth = 2; g.stroke(); }
      g.font = '700 11px sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#ece8d6'; g.fillText('泵', 11, 69); g.fillStyle = 'rgba(236,232,214,.25)'; g.fillRect(26, 66, 78, 5); g.fillStyle = this.gas > K.line && Math.sin(now * 12) > 0 ? '#ff5a3a' : '#a8e8ff'; g.fillRect(26, 66, 78 * (1 - this.gas), 5);
    };
  }
  get last() { return 'away'; } // 赢了镜头停在外面
  eye(v) {
    const h = this.G.hud, id = h.box && h.box.id; if (!id) return null; if (this.eid !== id) { this.eid = id; const P = [[SPOT[0][0], SPOT[0][1], .20, ZB], [SPOT[1][0], SPOT[1][1], .20, ZB], [-9.0, -.62, 0, 0], [-4.4, -.62, 0, 0], [-6.6, .80, 0, 0]]; this.ea = { ...fit(h, P, [-6.7, 0]), look: [-6.7, 0, 0] }; }
    if (v === 'all') return this.ea; if (v === 'ship') { const s = Math.min(h.H / 6.4, h.W / 13); return { s, look: [-6.7, 1.05, 0], x: h.W * .5, y: 84 + 2.1 * s, n: [.10, .16, 1] }; }
    if (v === 'away') { const s = Math.min(h.H / 9, h.W / 17); return { s, look: [-2.6, 2.0, 0], x: h.W * .5, y: h.H * .56, n: [.12, .10, 1] }; } return null; // 赢了：拉到外面，看船翻着往后落
  }
  draw(p) { // 淹着的那处：等。主爪：三扣还剩几扣
    const G = this.G, now = G.now, c = G.cur; if (G.view !== 'all') return; keep(p);
    if (c instanceof Soak && !c.done && !this.dry(c)) { const s = G.scr(c.want ? c.hole() : c.a()); p.arc(s.x, s.y, 46); p.ink(4, COLD, .55 + .25 * Math.sin(now * 5)); const lo = s.y + 64 > G.hud.H - 118; word(p, s.x, lo ? s.y - 56 : s.y + 64, '等它露出来', COLD, 14); }
    if (this.main && !c) { const s = G.scr(V(...MAIN, ZB + .3)); for (let i = 0; i < 3; i++) { const x = s.x - 26 + i * 26, o = this.notch - i; p.arc(x, s.y - 44, 9); p.ink(4, o > .5 ? '#ff5a3a' : o > 0 ? '#ffb45a' : GO); } }
    p.g.restore();
  }

  // ================= 画面和声音 =================
  build() {
    const bk = this.bk = new THREE.MeshStandardMaterial({ color: 0x2f373c, metalness: .7, roughness: .34, envMapIntensity: 1.8 }), gy = new THREE.MeshStandardMaterial({ color: 0x5a656b, metalness: .7, roughness: .4, envMapIntensity: 1.5 }), st = new THREE.MeshStandardMaterial({ color: 0xaeb6ba, metalness: .95, roughness: .26, envMapIntensity: 1.8 }), red = this.red = new THREE.MeshStandardMaterial({ color: 0x300000, emissive: 0xff2a10, emissiveIntensity: 3.2 });
    const horn = (a, r, l, w) => { const P = new THREE.QuadraticBezierCurve3(V(Math.cos(a) * r * .3, Math.sin(a) * r * .3, l), V(Math.cos(a) * r * 1.5, Math.sin(a) * r * 1.5, l * .7), V(Math.cos(a) * r * .55, Math.sin(a) * r * .55, 0)), g = new THREE.TubeGeometry(P, 10, w, 6), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const k = 1 - Math.floor(i / 7) / 10 * .82, c = P.getPoint(Math.floor(i / 7) / 10); q.setXYZ(i, c.x + (q.getX(i) - c.x) * k, c.y + (q.getY(i) - c.y) * k, c.z + (q.getZ(i) - c.z) * k); } g.computeVertexNormals(); return g; };
    // 爪子：从上面下来的一根臂，末端三根弯钩，一圈红灯
    const arm = (x, y, z, r, n, w) => { const top = V(x * .35 + MID * .65, 3.2, .1), P = new THREE.CatmullRomCurve3([top, V(x, 1.75, .30), V(x, y + .85, -.10), V(x, y + .10, z + .42)], false, 'catmullrom', .4), g = grp(mesh(new THREE.TubeGeometry(P, 26, w, 8), bk, false), mesh(at(cyl(r * .62, .16, 16), x, y, z + .42, TAU / 4), gy, false), mesh(at(new THREE.TorusGeometry(r * .62, .022, 6, 22), x, y, z + .50), red, false)); for (let i = 0; i < n; i++) { const m = mesh(horn(TAU / 4 + i / n * TAU, r, .40, w * .8), st, false); m.position.set(x, y, z); g.add(m); } g.userData = { go: 0, x, y }; return g; };
    this.arms = SPOT.map(([x, y]) => arm(x, y, ZB, .24, 3, .070)); this.boss = arm(...MAIN, ZB, .40, 4, .12); this.root.add(...this.arms, this.boss);
    // 船：扁的，没有窗，两只推进器，三道红灯
    const sh = this.ship = grp(mesh(box(3.7, .62, 1.7, .16), bk, false), mesh(at(box(2.5, .34, 1.2, .1), -.1, .42, 0), gy, false), ...[-1.55, 1.55].flatMap(x => [mesh(at(cyl(.30, 1.15, 18), x, .12, .70, 0, 0, TAU / 4), gy, false), mesh(at(new THREE.TorusGeometry(.30, .04, 6, 20), x + .58, .12, .70, 0, TAU / 4), bk, false)]), ...[-.9, 0, .9].map(x => mesh(at(box(.52, .06, .04, .01), x, -.06, .87), red, false)), mesh(at(cyl(.03, .7, 6), .9, .9, 0), gy, false), mesh(at(new THREE.SphereGeometry(.07, 10, 8), .9, 1.26, 0), red, false)); this.root.add(sh);
    // 破口
    const hm = this.hm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { k: { value: 1 } }, vertexShader: 'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 q;void main(){float a=atan(q.y,q.x),r=length(q),e=r+.13*sin(a*5.)+.08*sin(a*11.+1.)+.05*sin(a*23.);if(e>.96)discard;vec3 c=mix(vec3(.002,.004,.008),vec3(.42,.46,.48),smoothstep(.62,.70,e));c=mix(c,vec3(.05,.06,.065),smoothstep(.74,.90,e));gl_FragColor=vec4(c,1.-smoothstep(.84,.96,e));}' });
    // 掉下来的防晃板漂在液面上，看得出浪往哪边涌
    this.bits = [-8.1, -6.2, -5.4].map((x, i) => { const m = mesh(at(box(.62, .05, .34, .015), 0, 0, 0), gy, false); m.userData = { x, i }; m.visible = false; this.root.add(m); return m; });
    // 盖在工具上的一层燃料：淹着的时候，爪子和工具都在水下
    this.veil = new THREE.Mesh(new THREE.PlaneGeometry(L.tank.x - L.hull.x0, 2.7), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, depthTest: false, uniforms: { ...U, k: { value: .5 } }, vertexShader: `uniform float uLv,t;uniform vec3 uSl;${WAVE}out vec3 vP;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`, fragmentShader: `${COMMON}${WAVE}in vec3 vP;out vec4 oC;uniform float k;void main(){float d=sf(vP.x,0.)-vP.y;if(d<0.||abs(vP.y)>RR(vP.x))discard;vec3 c=mix(vec3(.05,.30,.44),vec3(.006,.05,.11),1.-exp(-d*1.6))+vec3(.5,.9,1.)*ss(.035,.0,d);oC=vec4(c*dimk(),mix(k,.95,ss(.030,.0,d)));}` })); this.veil.position.set((L.tank.x + L.hull.x0) / 2, 0, .02); this.veil.renderOrder = 40; this.veil.frustumCulled = false; this.root.add(this.veil);
  }
  crack(f) { const m = f.o3 = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.hm), p = f.pos || f.mid(); m.position.set(p.x, p.y, ZB - .02); m.scale.set(f.big ? .62 : .46, f.big ? .46 : f instanceof Rip ? .20 : .34, 1); m.renderOrder = 1.2; this.root.add(m); this.cuts.push(m); }
  frame(dt) {
    const G = this.G, now = G.now, sl = this.tilt; U.uLv.value = this.level; U.uSl.value.set(sl, 0, .006 + .020 * this.a + .02 * (this.splash = damp(this.splash || 0, 0, 2.5, dt))); G.body.hull.sl.z = .006 + .03 * this.a;
    // 船和爪子
    const S = this.ship_; S.y = damp(S.y, this.come ? 3.15 : 7, 2.6, dt); if (this.off) { this.off += dt; const k = this.off; this.ship.position.set(MID + .9 * k + .62 * k * k, 3.15 + 1.15 * k - .33 * k * k, -.5 * k); this.ship.rotation.set(.35 * k, .25 * k, -1.25 * k); this.ship.visible = k < 6; } else { this.ship.position.set(MID, S.y + .03 * Math.sin(now * 2) + .05 * this.drag * Math.sin(now * 31), 0); this.ship.rotation.set(0, 0, .02 * Math.sin(now * 1.3) + .05 * this.drag * Math.sin(this.ph)); this.ship.visible = true; }
    const on = this.claws.length > 0; this.arms.forEach((o, i) => { const f = this.claws[i], u = o.userData; if (u.go) u.go += dt; o.visible = on && !(u.go > .9); const j = f && f.jaw_, lift = u.go ? u.go * u.go * 6 : 0; o.position.set(j ? j.x - u.x : 0, (j ? j.y - u.y : 0) + lift, j ? .12 : 0); if (o.visible && !u.go) o.position.x += .004 * Math.sin(now * 40); });
    { const o = this.boss; o.visible = on; if (!this.off) o.position.set(this.main ? .010 * Math.sin(now * 37) : 0, this.main ? .10 * (3 - this.notch) + .05 * this.drag * Math.sin(now * 5) : 0, 0); }
    this.red.emissiveIntensity = 2.4 + 1.4 * Math.sin(now * (this.main ? 13 : 5));
    for (const m of this.cuts) if (m.userData.shut) m.visible = false;
    for (const m of this.bits) { const { x, i } = m.userData, q = x + this.a * .35 * Math.sin(this.ph + i); m.visible = on; m.position.set(q, this.surf(q) - .005, -.30 - .18 * i); m.rotation.set(.12 * Math.sin(now * 1.7 + i), .4 * i + .2 * Math.sin(now * .6 + i), Math.atan(sl) + .10 * Math.sin(now * 2.1 + i * 2)); }
    this.veil.material.uniforms.k.value = damp(this.veil.material.uniforms.k.value, G.cur ? .62 : .34, 6, dt);
  }
  flows(gd) {
    const X = this.G.fx; for (const f of this.holes) { if (this.dry(f)) continue; const p = f.pos || f.mid(); if (Math.random() < gd * (f.big ? 70 : 40)) { const a = rnd(TAU), r = rnd(.25, .5) * (f.big ? 1.4 : 1); X.steam(p, 1, { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, z: p.z + .1, vx: -Math.cos(a) * r * 3, vy: -Math.sin(a) * r * 3, vz: 0, s0: .05, s1: .02, life: .3, a: .7, c: [.75, 1.2, 1.4] }); } }
    if (this.a > .5 && Math.random() < gd * 60 * this.a) { const x = this.side ? rnd(-4.6, -4.2) : rnd(-9.2, -8.7); X.steam(V(x, this.surf(x) + .03, .05), 1, { vx: rnd(-.5, .5), vy: rnd(.4, 1.6) * this.splash, vz: .2, s0: .05, s1: rnd(.12, .26), life: rnd(.3, .6), a: .35, c: [.7, .95, 1.05] }); }
    if (this.gas > .25 && Math.random() < gd * 60 * this.gas) X.steam(V(-4.36 + rnd(-.05, .05), rnd(-1.1, .7), -.3), 1, { vx: 0, vy: rnd(1, 2.2), vz: 0, s0: .03, s1: .06, life: .35, a: .8, c: [1.3, 1.5, 1.6] });
    if (this.off && this.off < .5) X.fire(V(MID + rnd(-1.2, 1.2), 1.7 + rnd(0, 1), .2), 1, .7);
  }
  get hiss() { return this.wet ? .16 * Math.min(3, this.wet) : 0; }
  sound(live) { const v = live ? .25 + .75 * this.a * Math.abs(Math.sin(this.ph)) : 0; A.pan('slosh', -.8 * Math.cos(this.ph) * this.a); A.loop('slosh', this.a > .05 ? v : 0, 300 + 180 * Math.abs(Math.cos(this.ph))); A.loop('quake', live && this.main ? .6 : 0); }
  after(dt) { this.trail(dt); if (this.G.state !== 'win' && this.fuel <= 0) this.sunk = Math.min(.9, this.sunk + dt * .5); this.on = false; this.a = Math.max(0, this.a - dt * .5); this.ph += dt * TAU / K.beat; }
  trail(gd) { const k = this.off; if (!k || k > 4 || Math.random() > gd * 50) return; const p = this.ship.localToWorld(V(-1.9, .12, .7)); if (k < 1.6) this.G.fx.fire(p, 1, .5); this.G.fx.steam(p, 1, { vx: rnd(-.3, .3), vy: rnd(-.2, .4), vz: 0, s0: .12, s1: .5, life: 1.1, a: .22, c: [.55, .5, .5] }); } // 推进器冒着烟翻走
  log() { return `油${this.fuel.toFixed(0)} 气${this.gas.toFixed(2)} 荡${this.a.toFixed(2)}${this.on ? '开' : '稳'} 露${this.holes.map(f => this.dry(f) ? 1 : 0).join('')} 扣${this.main ? this.notch : '-'}`; } sum() { return `油${Math.round(this.fuel)}`; }
  gone() { U.uSl.value.set(0, 0, 0); }
}
