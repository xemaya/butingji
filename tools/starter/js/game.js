// 一场的规则：镜头、点到哪一处、咬住、打分、输赢。故障在 faults.js，流程在 mission.js，数值在 sim.js
import { THREE, V, clamp, lerp, sm } from '../kit.js';
import { S as A } from './audio.js';
import { L } from './layout.js';
import { Sim, START } from './sim.js';
import { mission } from './mission.js';
import { grip, spec, size, close } from './bite.js';

const TN = Math.tan(18 * Math.PI / 180); // 镜头视角 36 度的一半
const LOOK = 6; // 看穿停住几秒

export const G = {
  state: 'menu', hard: false, paused: false, sim: new Sim(), faults: [], now: 0, turn: 0, w: 1, h: 1,
  held: null, spray: false, weld: null, swing: 0, vp: { x: 0, y: 0 }, cur: null, fl: 1, bk: null, xT: 0, gauge: 0, ct: 1, cd: 1,
  get tool() { return this.hud.tool; },
  pace() { return .35 + .45 * this.sim.v / START; }, // 主轴每秒几圈

  // ---- 坐标：世界和屏幕互换。d 是离镜头多远，k 是这个距离上一个单位有几像素 ----
  scr(v) { const p = v.clone().project(this.cam), d = -v.clone().applyMatrix4(this.cam.matrixWorldInverse).z; return { x: (p.x + 1) / 2 * this.w, y: (1 - p.y) / 2 * this.h, d, k: this.h / 2 / TN / d }; },
  wld(x, y, d) { const q = V(x / this.w * 2 - 1, 1 - y / this.h * 2, .5).unproject(this.cam).sub(this.cam.position).normalize(), f = V(0, 0, -1).applyQuaternion(this.cam.quaternion); return q.multiplyScalar(d / q.dot(f)).add(this.cam.position); },

  // ---- 镜头：标题、看全机、推近，三种机位。换机位时从现在的位置滑过去 ----
  fit(B, at, w, h, n = V(0, .08, 1)) { const k = Math.min((B.r - B.l) / 2 / w, (B.b - B.t) / 2 / h); return { at, n, d: this.h / 2 / TN / k, x: (B.l + B.r) / 2, y: (B.t + B.b) / 2 }; }, // at 周围宽 2w、高 2h 的一块，正好装进屏幕上的矩形 B
  shot() {
    if (this.state === 'menu') return this.fit({ l: this.w * .49, r: this.w * .97, t: this.h * .12, b: this.h * .90 }, V(), ...L.half, V(.42 + .06 * Math.sin(this.now * .3), .30, 1)); // 标题画面：右边 46% 到 100%，左边是主界面的色板
    return this.cur ? close(this.cur) : this.fit(this.hud.box.open, V(), ...L.half);
  },
  go(sec) { this.from = this.now_; this.ct = 0; this.cd = sec; },
  camera(dt) {
    const c = this.cam, T = this.shot(), a = this.ct < 1 && this.from || T; this.ct = Math.min(1, this.ct + dt / this.cd); const k = sm(0, 1, this.ct), s = this.now_ = { at: a.at.clone().lerp(T.at, k), n: a.n.clone().lerp(T.n, k) };
    for (const q of ['d', 'x', 'y']) s[q] = lerp(a[q], T[q], k); c.aspect = this.w / this.h; c.position.copy(s.at).addScaledVector(s.n.clone().normalize(), s.d); c.lookAt(s.at); c.setViewOffset(this.w, this.h, this.w / 2 - s.x, this.h / 2 - s.y, this.w, this.h); c.updateMatrixWorld();
  },

  // ---- 场次 ----
  start(hard) {
    this.free(); this.hud.start(hard); this.body.reset(); Object.assign(this, { state: 'play', hard: !!hard, paused: false, sim: new Sim(hard), faults: [], cur: null, xT: 0, gauge: .4, combo: 0, maxC: 0, score: 0, tally: [0, 0, 0, 0, 0], end: 0, time: 0, wait: null, run: mission() }); this.go(1.4);
  },
  menu() { this.free(); this.hud.stop(); this.body.reset(); this.state = 'menu'; this.faults = []; this.cur = null; this.go(1.1); A.quiet(); }, // 回标题画面
  add(f) { this.faults.push(f); return f; },
  win() {
    this.over('win'); const n = this.tally, q = (n[4] + n[3] * .85 + n[2] * .6 + n[1] * .3) / Math.max(1, n.reduce((a, b) => a + b)), v = q * .6 + this.sim.v / START * .5; A.win();
    this.score += Math.round(this.sim.v) * 5; this.res = { rank: v > .92 ? 'S' : v > .78 ? 'A' : v > .6 ? 'B' : 'C', score: this.score };
  },
  over(how) { this.free(); this.cur = null; this.go(1); this.state = how; this.end = how === 'win' ? 1.6 : 2; A.quiet(); this.hud.over(); }, // 画面先停好，再出结算

  // ---- 咬住以后：手指的动作由 ../grip.js 换算好，从这几个口子进来 ----
  press(f, x, y) { this.vp = { x, y }; if (f.down && f.down(x, y) === false) return false; this.held = f; this.spray = f.by === 'hold'; },
  drag(f, x, y) { this.vp = { x, y }; if (this.held !== f) return; const st = f.st; f.move && f.move(x, y); if (f.st !== st && !f.done) { grip.take(f, spec(f)); grip.cool = .3; } }, // 进了下一步：手势重新接
  lift(f) { this.held = null; this.spray = false; f.up && f.up(); },
  drop(sec) { this.held = this.weld = null; this.spray = false; grip.broke(sec); }, // 这一下断了，工具还咬着
  free() { const f = grip.t; grip.free(); this.held = this.weld = null; this.spray = false; f && f.gone && f.gone(); },
  pick() { A.sel(); },

  rate(q, at) {
    this.tally[q]++; this.combo = q >= 3 ? this.combo + 1 : 0; this.maxC = Math.max(this.maxC, this.combo); this.gauge = Math.min(1, this.gauge + [0, 0, .06, .14, .20][q]); this.score += [0, 40, 120, 240, 400][q] * (1 + this.combo * .1) | 0;
    A.rate(q, this.combo); this.hud.pop(() => this.scr(at), q, this.combo);
  },
  note(text, at) { this.hud.note(() => this.scr(at), text); },
  gain: f => f.load / f.secs, // 每花一秒能少掉多少，越大越该先修
  first() { return this.cur && !this.cur.done ? this.cur : this.faults.reduce((a, f) => !a || this.gain(f) > this.gain(a) ? f : a, null); },

  // ---- 每帧 ----
  step(dt) {
    this.now += dt; const m = this.turn; this.turn += this.pace() * (this.state === 'lost' ? .1 : this.xT > 0 ? .02 : 1) * dt; if (Math.floor(m) !== Math.floor(this.turn) && this.state === 'play') A.thump(this.sim.v / START);
    this.swing = Math.max(0, this.swing - dt * 6); this.camera(dt);
    if (this.state === 'win' || this.state === 'lost') { if (this.end > 0 && (this.end -= dt) <= 0) this.ui.result(); return; } if (this.state !== 'play') return;
    this.hud.step(dt); this.bitten(dt); if (this.xT > 0) { this.xT -= dt; return; } // 看穿：时间停住
    this.time += dt; while (!this.wait || this.wait(dt)) { const r = this.run.next(); if (r.done || this.state !== 'play') return; if (typeof r.value === 'number') { let t = r.value; this.wait = d => (t -= d) <= 0; } else this.wait = r.value; }
    for (const f of this.faults) f.upd(dt); const f = this.held; if (f && f.hold) f.hold(dt, this.vp.x, this.vp.y); this.faults = this.faults.filter(f => !f.done);
    this.sim.step(dt, this.faults.reduce((a, f) => a + f.load, 0)); if (this.sim.v <= 0) { this.over('lost'); A.fail(); }
    A.loop('spray', this.spray ? 1 : 0); A.loop('weld', this.weld ? 1 : 0); A.loop('oil', this.held && this.held.by === 'fill' ? 1 : 0);
  },
  bitten(dt) { // 工具飞过去咬住；修好了停一下，看清楚再退回去
    if (this.fl < 1 && grip.t && (this.fl = Math.min(1, this.fl + dt / .17)) >= 1) { A.bite(); this.hud.buzz(18); } if (this.bk && (this.bk.t += dt) > .42) this.bk = null;
    const f = this.cur; if (f && f.put && grip.t === f) f.put(); if (f && f.done && !this.leave) { this.free(); this.leave = .45; } if (this.leave && (this.leave -= dt) <= 0) { this.leave = 0; this.cur = null; this.go(.5); }
  },

  // ---- 点按规则要问的事，规则本身在 ../hud.js ----
  host: {
    live: () => G.state === 'play' && !G.paused, ready: () => G.ct >= .6 && !G.leave, need: f => f.need(),
    find(x, y) { let b = null, m = G.hud.REACH; for (const f of G.faults) { const s = G.scr(f.mid && grip.t !== f ? f.mid() : f.a()), d = Math.hypot(s.x - x, s.y - y) - size(f) * s.k; if (d < m) { m = d; b = f; } } return b; }, // 点到哪一处：最近的算
    bite(f) { G.xT = 0; G.cur = f; G.go(.32); grip.take(f, spec(f)); G.fl = 0; },
    wrong(f, k) { if (k < 0) return; G.bk = { f, t: 0 }; A.wrong(); if (G.hard) G.sim.v = Math.max(1, G.sim.v - 10); },
    loose(stay) { G.free(); if (!stay) G.host.home(); }, home() { if (G.cur) { G.cur = null; G.go(.5); } }, see() { G.host.home(); }, dial() { G.host.home(); },
    sight() { if (G.gauge < 1 || G.xT > 0) return; G.free(); G.host.home(); G.gauge = 0; G.xT = LOOK; A.focus(); },
    picked: () => G.pick(), hold(on) { G.paused = on; if (on) A.quiet(); }, sound: m => A.setMute(m), voice: (s, m) => A.voice(s, m), again: () => G.start(G.hard), quit: () => G.ui.quit(),
  },
};
