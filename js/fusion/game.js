// 一局的主逻辑：镜头、手上的活、每步先后。每场出什么事在 ep1–4.js，电和光的规则在 sim.js
import { V, clamp, lerp, sm, damp } from '../kit.js';
import { why } from '../hud.js';
import { XR } from '../gear.js';
import { episode } from '../episode.js';
import { wire, begin, fits, far, shots, offer, takePart, givePart, Seams } from '../chain.js';
import { S as A } from './audio.js';
import { aim } from '../xray.js';
import {scope} from './service.js';
import { Sim, HOT, NEAR } from './sim.js';
import { U } from './glsl.js';
import { Ep1 } from './ep1.js';
import { Ep2 } from './ep2.js';
import { Ep3 } from './ep3.js';
import { Ep4 } from './ep4.js';
import { N, angle, polar, FACE, R, THIN, CM } from './layout.js';
import { grip, size, close, flat, PUMP, TN } from './bite.js';
const EPS = [Ep1, Ep2, Ep3, Ep4];
export const G = {
  state: 'menu', view: 'all', hard: false, paused: false, sim: new Sim(), E: null, faults: [], now: 0, w: 1, h: 1, held: null, spray: 0, weld: null, swing: 0, got: null, vp: { x: 0, y: 0 }, cur: null, fl: 1, bk: null, ct: 1, cd: 1, shake: 0, kickCam: 0,
  get tool() { return this.hud.tool; }, get over() { return this.state !== 'play'; }, get fz() { return this.hud.touch ? 1.3 : 1; }, get airy() { return false; }, open_() { return this.faults.filter(f => !f.done); },
  scr(v) { const p = v.clone().project(this.cam), d = -v.clone().applyMatrix4(this.cam.matrixWorldInverse).z; return { x: (p.x + 1) / 2 * this.w, y: (1 - p.y) / 2 * this.h, d, k: this.h / 2 / TN / Math.max(.12, d) }; },
  wld(x, y, d) { const q = V(x / this.w * 2 - 1, 1 - y / this.h * 2, .5).unproject(this.cam).sub(this.cam.position).normalize(), f = V(0, 0, -1).applyQuaternion(this.cam.quaternion); return q.multiplyScalar(d / q.dot(f)).add(this.cam.position); },
  fit(B, at, w, h, n) { const k = Math.min((B.r - B.l) / 2 / w, (B.b - B.t) / 2 / h); return { at, n, d: this.h / 2 / TN / k, x: (B.l + B.r) / 2, y: (B.t + B.b) / 2 }; },
  // ---- 镜头 ----
  wide() { const s = this.hud.box.solid, low = this.h < 330; return this.fit({ l: this.w * .10, r: this.w * .90, t: s[1].b + (low ? 24 : 4), b: s[3].t + (low ? 30 : 4) }, V(0, .02, -.18), 4.9, low ? 1.90 : 2.12, V(.02 * Math.sin(this.now * .21), low ? .47 : .50, 1)); },
  shot() {
    const T = this.wide(); if (this.state === 'menu') return { ...T, n: V(.22 * Math.sin(this.now * .12), .44, 1) };
    // 同一机位看停电和复电。只在故事来电时切镜，倒计时和磁靴都等玩家回来。
    if(this.hud.calling&&this.E?.blackout){
      const at=V(10.6,-4,-84),n=V(-12,4,43);
      this.ct=1;
      return {at,n,d:n.length(),x:this.w*.50,y:this.h*.44};
    }
    if (this.hud.calling && this.E?.skyline) {
      const at = V(0,-8,-58), n = V(0,13,43);
      this.ct = 1;
      return { at, n, d: n.length(), x: this.w / 2, y: this.h * .44 };
    }
    if (this.state === 'win') { const E = this.E, t = E.look ? E.lookT = (E.lookT || 0) + this.dt_ : 0; let s; if (E.look) { const q = E.glance(t); s = { at: q.l, n: q.p.clone().sub(q.l), d: q.p.distanceTo(q.l) }; } else s = E.film(this.ot); return { ...s, x: this.w / 2, y: this.h / 2 }; } // 赢了：顺着电走
    if (this.state === 'lost') return { ...T, d: T.d * 1.16, y: T.y + this.h * .06 };
    const lens=scope(this);if(lens)return lens;
    return this.cur ? close(this.cur) : this.E && this.E.view ? this.E.view(T) : T;
  },
  go(sec) { this.from = this.now_; this.ct = 0; this.cd = sec; },
  camera(dt) {
    this.dt_ = dt; const c = this.cam, T = this.shot(), a = this.ct < 1 && this.from || T; this.ct = Math.min(1, this.ct + dt / this.cd); const k = sm(0, 1, this.ct), s = this.now_ = { at: a.at.clone().lerp(T.at, k), n: a.n.clone().normalize().lerp(T.n.clone().normalize(), k) }; for (const q of ['d', 'x', 'y']) s[q] = lerp(a[q], T[q], k);
    this.dist = s.d; this.near = damp(this.near || 0, this.cur ? 1 : 0, 9, dt); c.aspect = this.w / this.h; c.position.copy(s.at).addScaledVector(s.n.normalize(), s.d); c.up.set(0, 1, 0); c.lookAt(s.at);
    const j = this.kickCam * .012 + this.shake * .0016; if (j > 1e-4) { c.rotateX(j * Math.sin(this.now * 61)); c.rotateY(j * Math.sin(this.now * 47)); } c.setViewOffset(this.w, this.h, this.w / 2 - s.x, this.h / 2 - s.y, this.w, this.h); c.updateMatrixWorld();
  },
  // ---- 一局 ----
  reset(hard = false) {
    this.cleanups=[];this.free(); this.hud.cancel(); this.E && this.E.dispose(); this.body.reset(); this.city.rk = 1; aim(null); this.fx.a.length = 0; A.quiet(); shots.start(V(), 0); this.seams ||= new Seams(this.body.root); this.seams.clear(); U.uSw.value = 1; U.uS.value.set(0, 0, .3, 0); U.uP.value = 1; for (const u of U.uB.value) u.set(0, 0, .4, 0);
    Object.assign(this, { hard: !!hard, paused: false, sim: new Sim(hard), faults: [], cur: null, got: null, spin: 0, kick: 0, ang: null, leave: 0, fl: 1, bk: null, shake: 0, kickCam: 0, miss: 0, combo: 0, maxC: 0, tally: [0, 0, 0, 0, 0], end: 0, time: 0, res: null, wait: null, run: null, qs: [], score: 0, warn: 0, cooling: 0, gift: 0, why: '', zap: 0, ot: 0, pushy: 0, idleT: 0, log: [] });
    this.no = episode('fusion'); const s = this.sim; this.E = new EPS[this.no - 1](this); this.run = this.E.flow(); s.show.set(new Float32Array(8)); for (const o of s.lots) s.show[o.id] = o.on ? 1 : o.v * .9; s.onLit = o => this.lit(o); s.onGraze = (a, o) => this.graze(a, o); s.paint(1);
  },
  start(hard) { this.reset(hard); this.hud.start(hard); this.state = 'play'; this.go(1.1);
    // 先看夜景和来电。不要在开场推镜时露出上一场留下的数字。
    this.hud.root.classList.add('grid-opening'); },
  menu() { this.reset(); this.hud.stop(); this.state = 'menu'; this.go(.8); },
  later(t,fn){this.cleanups.push({t,fn});},
  add(f) { this.faults.push(f); f.born && f.born(); A.low(); return f; },
  say(t, m) { if (!this.hud.les && !this.hud.calling) this.hud.say(t, m); }, note(t, at, q = 1) { this.hud.note(() => this.scr(at), t, q); },
  // 一片亮了、灭了：声音，和窗那边冒一下字
  lit(o) { const n = this.sim.order.length; A.light(Math.min(4, n)); this.hud.buzz(20); this.ui.tag = { t: o.name + '亮了', k: 0 }; this.log.push([+this.time.toFixed(1), 'lit', o.name]); this.E.onLit && this.E.onLit(o); },
  graze(a, o) {
    if (!this.hard && this.no < 3 && !this.E.told('tight')) { this.gift++; this.sim.low = 20; } // 还没教过稳环就碰了墙，不算进评级
    this.hud.buzz([60, 40, 90]); this.kickCam = 2.2; const p = polar(a, 3.82, .05); this.fx.spark(p, 46, 4.4, [3, 5, 8]); this.fx.smoke(p, 6, .05, { life: 1.6 }); A.burst(); A.dark(1); this.log.push([+this.time.toFixed(1), 'graze', +(a * 57.3).toFixed(0)]);
    this.E.yell(o ? `擦到墙了！${o.name}灭了！` : '擦到墙了！', 'panic'); this.E.onGraze && this.E.onGraze(a, o);
  },
  win() {
    const s = this.sim; s.set(false); this.finish('win'); const hits = s.hits - this.gift, g = [0, .35, .65, .88, 1], W = this.qs.reduce((a, p) => a + p[1], 0) || 1, q = this.qs.reduce((a, [k, w]) => a + g[k] * w, 0) / W, E = this.E, v = q * .56 + (E.grade ? E.grade() : clamp((s.low - .5) / 6)) * .24 + clamp((1.02 - s.peak) / .30) * .20 - .10 * hits, cuts = [.90, .76, .58];
    const note = why(this.qs, v, .56, cuts, E.brag ? E.brag() : hits ? '擦了一次墙' : `离墙最近 ${Math.max(1, Math.round(s.low))} 厘米`, E.hintGrade?.() || (s.peak > .9 ? '线圈烫了就送电' : '早一点稳环')); A.win(); this.score += Math.round(6000 * clamp(v) + clamp(s.low/10)*600 + (hits ? 0 : 500)); this.res = { rank: v >= cuts[0] ? 'S' : v >= cuts[1] ? 'A' : v >= cuts[2] ? 'B' : 'C', score: this.score, note, v };
  },
  finish(how) { this.free(); this.cur = null; this.go(how === 'win' ? 1.2 : 1.1); this.state = how; this.end = how === 'win' ? this.E.filmT : 3.2; this.ot = 0; A.quiet(); this.hud.over(); },
  lose(why) { if (this.over) return; const s = this.sim; this.log.push([+this.time.toFixed(1), why]); s.dead ||= why; this.why = why; A.burst(); A.fail(); for (let i = 0; i < 5; i++) A.dark(i); this.hud.buzz([80, 40, 140]); this.kickCam = 3; if (why === 'wall') this.fx.spark(polar(s.at, 3.8, .05), 60, 5, [3, 5, 8]); if (why === 'coil') for (let i = 0; i < 16; i += 2) this.fx.fire(polar((i + .5) / 16 * Math.PI * 2, 4.2, .5), 5, 1.4); this.finish('lost'); },
  // ---- 手上 ----
  press(f, x, y) { if (f.done || !fits(f)) return false; this.vp = { x, y }; if (f.down(x, y) === false || f.done) return false; this.held = f; return true; }, drag(f, x, y) { this.vp = { x, y }; if (this.held === f && !f.done) f.move(x, y); },
  lift(f) { const on = this.held === f; this.held = this.weld = null; this.spray = 0; if (on && f.up && !f.done) f.up(); }, drop(sec) { this.held = this.weld = null; this.spray = 0; grip.broke(sec); }, free() { grip.free(); this.held = this.weld = null; this.spray = 0; },
  jam() { this.miss++; this.combo = 0; if (!this.sim.tight) this.pushy = 2; },
  rate(q, at, { w }) { this.qs.push([q, w]); this.tally[q]++; this.combo = q >= 3 ? this.combo + 1 : 0; this.maxC = Math.max(this.maxC, this.combo); A.rate(q, this.combo); this.score += Math.round([0,40,120,240,400][q] * w * (1 + .08*Math.min(10,this.combo))); this.score += this.hud.pop(() => this.scr(at), q, this.combo) || 0; },
  gain: f => f.haste || 1, first() { if (this.cur && !this.cur.done) return this.cur; const L = this.seen(); return L.length === 1 ? L[0] : null; }, // 两处同时坏的时候不替人选
  seen() { return this.open_().filter(f => !f.blind && this.E.shown(f)); },
  aim(f) { if (this.cur === f) return; this.free(); this.cur = f; this.go(.34); this.log.push([+this.time.toFixed(1), 'aim', f.constructor.name + (f.i ?? '')]); },
  find(x, y) { let b = null, m = Infinity; for (const f of this.seen()) { if (this.cur && f !== this.cur) continue; const s = this.scr(f.a()), w = f.wall ? this.scr(f.wall()) : s, d = Math.min(far(f, x, y), Math.hypot(w.x - x, w.y - y)); if (d < Math.max(grip.t ? 40 : this.hud.REACH, size(f) * s.k + 22) && d < m) { m = d; b = f; } } return b; },
  // 点了没坏的磁靴：说一声就行，不推近
  sound(x, y) { for (let i = 0; i < N; i++) { if (this.faults.some(f => f.i === i && !f.done)) continue; const s = this.scr(polar(angle(i), 3.86, .15)); if (Math.hypot(s.x - x, s.y - y) < 34) { this.note('这只是正的', polar(angle(i), 3.86, .4), 2); A.click(.5); return true; } } return false; },
  bitten(dt) {
    if (this.fl < 1 && grip.t && (this.fl = Math.min(1, this.fl + dt / .17)) >= 1) { A.bite ? A.bite() : A.seat(); this.hud.buzz(18); } if (this.bk && (this.bk.t += dt) > .42) this.bk = null;
    const f = this.cur; if (f && (f.done || f.dead) && !this.leave) { this.free(); this.leave = .42; } if (f && !f.done && grip.t && !fits(f)) this.free(); if (this.leave && (this.leave -= dt) <= 0) { this.leave = 0; this.cur = null; this.go(.46); }
  },
  // ---- 每步 ----
  step(dt) {
    this.cleanups=this.cleanups?.filter(c=>{c.t-=dt;if(c.t>0)return true;c.fn();return false;})||[];
    const s = this.sim, E = this.E; this.now += dt; this.shake = damp(this.shake, 0, 14, dt); this.kickCam = damp(this.kickCam, 0, 5, dt); this.pushy = Math.max(0, (this.pushy || 0) - dt); this.camera(dt); this.seams && this.seams.step(dt);
    if (this.over) { this.ot += dt; if (this.state === 'win') { s.heat = damp(s.heat, .05, 1, dt); s.b.forEach(q => q.off = 0); } if (this.state !== 'menu') { s.step(dt * .9); E.after(this.ot, dt); } s.paint(dt); if (this.end > 0 && (this.end -= dt) <= 0) this.ui.result(); return; }
    if (this.hud.calling || this.hud.frozen) { s.glow(dt); s.paint(dt); this.loops(); return; }
    if (this.cooling && !s.tight) { this.cooling = 0; this.hud.les = null; E.tell('cool'); }
    if (!this.hard && s.tight && s.heat > HOT + .06 && !E.ready && !this.hud.les && !grip.touch && this.ct >= 1 && !E.told('cool')) { this.cooling = 1; this.hud.sayT = 0; this.hud.lesson({ target: false, text: '点「送电」，线圈才会凉', done: () => false }); return; }
    this.hud.step(dt); this.bitten(dt); this.time += dt; E.t += dt;
    while (!this.wait || this.wait(dt)) { const r = this.run.next(); if (r.done || this.over) return; if (typeof r.value === 'number') { let t = r.value; this.wait = d => (t -= d) <= 0; } else this.wait = r.value; if (this.hud.calling || this.hud.frozen) return; }
    E.step(dt); for (const f of this.faults) f.upd(dt); const f = this.held; if (f && !f.done && grip.touch) f.hold(dt, this.vp.x, this.vp.y, dt); this.faults = this.faults.filter(f => !f.dead);
    if (this.over) return; s.step(dt); if (this.over) return; E.tidy(); s.paint(dt); this.loops(); this.sparks(dt); if (s.dead) { this.lose(s.dead); return; }
    // 只在刚过线的那一下提醒，不一直喊
    const near = s.gap < 4 && s.live > .5 ? 1 : 0, hot = s.heat > HOT ? 1 : 0; if (near && !this.nearOn) { A.low(); this.hud.buzz([20, 50, 20]); } if (hot && !this.hotOn) { A.alarm(); this.hud.buzz([20, 50, 20]); if (s.tight && !E.ready) E.yell('线圈都红了，快送电！', 'panic', () => !s.tight); } this.nearOn = near; this.hotOn = hot;
    this.idleT = s.tight && !this.open_().length && s.left ? this.idleT + dt : 0;
  },
  sparks(dt) {
    const s = this.sim; if (s.heat > HOT - .04 && Math.random() < dt * (6 + 40 * (s.heat - HOT + .04) / .28)) { const a = (Math.floor(Math.random() * 16) + .5) / 16 * Math.PI * 2; this.fx.smoke(polar(a, 4.25, .62), 1, .10, { vy: .9, vz: 0, life: 1.4, a: .42 }); if (s.heat > .9) this.fx.spark(polar(a, 4.2, .5), 4, 2.4, [6, 2.6, .8]); }
    if (s.live < .5) return; const T = s.tightest(); if (T.gap > 6) return; if ((this.zap -= dt) > 0) return; this.zap = .06 + Math.max(0, T.gap) * .035 * Math.random(); const a = T.a + (Math.random() - .5) * .16, p = polar(a, R + (20 - T.gap) * CM + THIN, .02); this.fx.spark(p, 3, 2.2, [2.4, 4.4, 8]); this.fx.pop(polar(a, R + FACE - .06, .02), .22, [1.2, 2.2, 4]); A.arc(clamp(1.2 - T.gap / 6, .25, 1));
  },
  loops() { const s = this.sim, L = s.live; A.loop('hum', L > .5 ? .34 + .3 * s.tk : s.wheel ? .30 + .25 * clamp((s.spin || 0) / 4) : 0, L > .5 ? 62 + 26 * s.tk + 14 * s.power : 34 + 22 * (s.spin || 0)); A.loop('wind', .16 + .22 * clamp((20 - s.gap) / 18) * L); A.loop('leak', s.heat > .6 ? clamp((s.heat - .6) / .5) * .8 : s.gap < 7 ? clamp((7 - s.gap) / 9) * L : 0, s.heat > .6 ? 1500 : 2600); },
  host: {
    live: () => !G.over && !G.paused && !G.hud.calling, ready: () => G.ct >= .7 && !G.leave && !G.hud.calling, need: f => f.need(), near: f => G.cur === f, close: f => G.aim(f), find: (x, y) => G.find(x, y),
    bite(f) { G.aim(f); f.bt = G.now; begin(f); G.fl = 0; }, wrong(f, k) { if (k < 0) return; G.bk = { f, t: 0 }; A.wrong(); G.combo = 0; G.miss++; }, take: () => takePart(), give: () => givePart(), loose(stay) { G.free(); if (!stay) G.host.home(); }, home() { if (G.cur && !G.leave) { G.free(); G.cur = null; G.go(.42); } }, see(f) { if (f.blind) { if (G.tool !== XR) { A.click(.6); G.hud.flash(XR, 'ask'); } return; } G.aim(f); }, dial() { G.host.home(); },
    at: (x, y) => !G.cur && (G.E.at(x, y) || G.sound(x, y)),
    act(on) { const s = G.sim; s.set(on); U.uKick.value = 1; if (s.live > .5 || G.E.kick) A.coil(on); G.E.flip && G.E.flip(on); G.log.push([+G.time.toFixed(1), on ? '稳' : '送', +s.gap.toFixed(1), +s.heat.toFixed(2)]); },
    picked: () => { A.sel(); G.E.picked && G.E.picked(); }, hold(on) { G.paused = on; if (on) A.quiet(); }, sound: m => A.setMute(m), voice: (s, m, w) => A.voice(s, m, w), again: () => G.start(G.hard), quit: () => G.ui.quit(),
  },
};
export { offer, NEAR };
wire(G, A, { grip, size, flat, pump: PUMP, stay: () => false, seams: () => G.seams });
