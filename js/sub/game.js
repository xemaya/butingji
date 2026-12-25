// 深潜器的规则：镜头、手势、水密门、看穿、每帧推进。故障在 faults.js，流程在 mission.js，数值在 sim.js
import { THREE, V, TAU, clamp, lerp, rnd, sm, damp, mod } from '../kit.js';
import { WR, CO } from '../tools.js';
import { S as A } from './audio.js';
import L from './layout.js';
import { Sim, D0, SILL, LINE, blank, ahead, ELEC, GAS, MOTOR, PUMP, CREW } from './sim.js';
import { Wheel } from './faults.js';
import { mission, make } from './mission.js';
import { grip, spec, close, size, buzz } from './bite.js';

const hyp = Math.hypot, FOV = 36, TN = Math.tan(FOV / 2 * Math.PI / 180);
export const EYE = 6, FAST = 8, COMPS = L.comps, NAME = COMPS.map(c => c.name);
export const P = (k, x, y, z = 0) => V(COMPS[k].c[0] + x, COMPS[k].c[1] + y, z);                       // 舱内坐标 → 世界
export const wall = (k, x, y) => -Math.sqrt(Math.max(0, COMPS[k].ri ** 2 - x * x - y * y));            // 舱壁在这一点的深度
export const CORE = V(L.core.c[0], L.core.c[1], L.core.z);
export const D2 = (a, x, y) => hyp(x - a.x, y - a.y);
export const quick = () => (G.fastT > 0 ? 1.7 : 1) * (G.sim.o2 < .15 ? .85 : 1);
const NEXT = [1, 4, 0, 2, 3]; // → 键的顺序：配电 → 气 → 载人 → 泵 → 推进

export const G = {
  state: 'menu', now: 0, tt: 0, faults: [], view: 'menu', ct: 1, az: 0, el: 0, sim: new Sim(false), e: blank(), hard: false,
  dark: 0, flash: 0, shake: 0, xT: 0, fastT: 0, gauge: .7, tweens: [], known: {}, nth: 0, sayT: 9, slow: 1, spray: 0, vp: { x: 0, y: 0 }, cur: null, held: null, weld: null, fl: 1, bk: null, w: 1, h: 1,
  get tool() { return this.hud.tool; }, get fz() { return this.hud.touch ? 1.3 : 1; }, // 手指比鼠标粗，判定放宽
  m: { pump: 0, motor: 0, disc: 0, open: 0, out: 0, cw: 0, pulse: 0, lever: 0, spool: 0, iron: 0, roll: 0, slosh: 0 }, // 机器上会动的东西

  // ---- 坐标 ----
  scr(v) { const p = v.clone().project(this.cam), d = -v.clone().applyMatrix4(this.cam.matrixWorldInverse).z; return { x: (p.x * .5 + .5) * this.w, y: (.5 - p.y * .5) * this.h, d, k: this.h / 2 / TN / Math.max(.1, d) }; },
  wld(x, y, D) { const q = V(x / this.w * 2 - 1, 1 - y / this.h * 2, .5).unproject(this.cam).sub(this.cam.position).normalize(), f = V(0, 0, -1).applyQuaternion(this.cam.quaternion); return q.multiplyScalar(D / Math.max(.2, q.dot(f))).add(this.cam.position); },

  // ---- 镜头 ----
  fit(rw, rh) { return Math.max(rh / TN / (1 - 60 / this.h), rw / TN / (this.w / this.h) / .94); },
  target(v) {
    let look, n, d, m = 1; const now = this.now, Q = this.spot(v);
    if (Q) { d = this.h / 2 / TN / Q.s; look = V(Q.at[0], Q.at[1], .1); n = v === 'all' ? V(.05, .06, 1) : v === 'spool' ? V(0, .02, 1) : v === 'core' ? V(.06, .10, 1) : V(0, .07, 1); m = v === 'all' ? 1 : v === 'spool' ? .25 : v === 'core' ? .5 : .45; }
    else if (v === 'menu') { const T = this.ui.title(), a = this.tt * .24; d = T.d; look = V(...T.look); n = this.face(Math.sin(a) * T.az, Math.sin(a * .7) * T.el); }
    else { d = this.fit(4.95, 3.05); look = V(.12, .1, .1); n = V(.05, .08, 1); }
    n.normalize(); n.applyAxisAngle(V(0, 1, 0), this.az * m); n.applyAxisAngle(V(1, 0, 0), this.el * m);
    const pos = look.clone().addScaledVector(n, d); return { pos, q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, look, V(0, 1, 0))), d };
  },
  face(a, e) { return V(.72 + a, .15 + e, 1).normalize(); }, // 标题画面从哪边看船，a e 是慢慢摆动的量
  spot(v) { return v === 'menu' ? null : this.state === 'play' ? this.ui.put(v) : null; }, // 船和舱放在界面让出来的最大空处
  go(v, dur = .7) { if (v === this.view && this.ct >= 1 && !this.cur) return; if (v === this.view && this.cur) dur = .35; this.from = { pos: this.cam.position.clone(), q: this.cam.quaternion.clone(), vo: this.vo, wo: this.wx }; this.view = v; this.ct = 0; this.cd = dur; this.az = this.el = 0; this.cancel(); if (this.state === 'play') A.whoosh(); },
  camera(dt) {
    const f = this.cur, t = f ? close(f) : this.target(this.view), c = this.cam; let k = 1; if (this.ct < 1) { this.ct = Math.min(1, this.ct + dt / this.cd); k = f ? 1 - (1 - this.ct) ** 3 : sm(0, 1, this.ct); c.position.lerpVectors(this.from.pos, t.pos, k); c.quaternion.slerpQuaternions(this.from.q, t.q, k); } else { c.position.copy(t.pos); c.quaternion.copy(t.q); }
    const s = this.shake * .0015 / (this.view === 'spool' || f ? 2 : 1); c.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(-s, s) + Math.sin(this.now * .6) * .003, rnd(-s, s), 0))); this.shake = Math.max(0, this.shake - dt * 14);
    c.aspect = this.w / this.h; c.fov = FOV; const Q = this.view === 'menu' ? this.ui.title() : this.state !== 'play' ? null : f ? this.hud.box.bite : this.spot(this.view), off = Q ? this.h / 2 - Q.y : 0, ox = Q ? this.w / 2 - Q.x : 0, far = this.ct < 1 && this.from.vo != null, now = this.view === 'menu' && this.ct >= 1; this.vo = now ? off : far ? lerp(this.from.vo, off, k) : damp(this.vo || 0, off, f ? 14 : 5, dt); this.wx = now ? ox : far ? lerp(this.from.wo, ox, k) : damp(this.wx || 0, ox, f ? 14 : 5, dt); c.setViewOffset(this.w, this.h, this.wx, this.vo, this.w, this.h); c.updateMatrixWorld(); this.dist = t.d;
  },

  // ---- 过程 ----
  say(s, m = 'calm') { this.sayT = 0; this.hud.say(s, m); A.radio(); if (m === 'panic') A.low(); },
  tween(o, k, to, t, f) { this.tweens = this.tweens.filter(w => w.o !== o || w.k !== k); this.tweens.push({ o, k, a: o[k], b: to, t: 0, d: t, f }); },
  add(f) { if (this.locked(f)) { f.done = f.dead = true; return f; } if (this.faults.every(x => x.done || this.locked(x))) this.nth++; this.faults.push(f); f.born && f.born(); this.plan = null; return f; }, // 封掉的舱不会再添新毛病
  locked(f) { return typeof f.view === 'number' && this.sim.sealed[f.view]; },
  open_() { return this.faults.filter(f => !f.done && !this.locked(f)); },
  sink(m) { this.sim.d = Math.max(0, this.sim.d - m); this.shake = Math.max(this.shake, 5); },
  rate(q, p, o = {}) {
    const w = o.w || 1; this.tally[q]++; this.qs.push([q, w]);
    if (q >= 3) { this.combo++; this.maxC = Math.max(this.maxC, this.combo); this.gauge = Math.min(1, this.gauge + (q === 4 ? .085 : .06) * w * (this.hard ? 1.4 : 1)); } else if (q < 2) { this.combo = 0; this.sink(q ? 12 : 24); }
    this.score += [0, 40, 120, 240, 400][q] * w * (1 + Math.min(10, this.combo) * .08) | 0; A.rate(q, this.combo); const v = p.clone(); this.hud.pop(() => this.scr(v), q, q >= 3 ? this.combo : 0);
  },
  note(s, p, q = 1) { const v = p.clone(); this.hud.note(() => this.scr(v), s, q); },
  bead(f, j) { if (j % 2 === 0) this.boat.bead(f.at(j), this.now); },
  jolt(v = 1) { this.shake = Math.max(this.shake, 14 * v); this.m.slosh = 1; this.rv = (this.rv || 0) + rnd(.5, .9) * (Math.random() < .5 ? -1 : 1) * v; A.buckle(); this.boat.dent && this.boat.dent(v); },

  start(hard) {
    this.hud.start(hard); this.cancel(); this.boat.xray(false); this.faults.forEach(f => f.gone && f.gone());
    Object.assign(this, { state: 'play', hard: !!hard, sim: new Sim(hard), e: blank(), faults: [], tweens: [], dark: 0, flash: 0, shake: 0, gauge: .7, xT: 0, fastT: 0, known: {}, nth: 0, full: 0, combo: 0, maxC: 0, score: 0, qs: [], tally: [0, 0, 0, 0, 0], time: 0, over: false, paused: false, wait: null, sayT: 9, held: null, weld: null, cur: null, was: null, bk: null, fl: 1, endT: 0, lastBolt: null, boltN: 0, gt: null, used: 0, low: D0, warned: 0, shown: 0, stage: 0, main: false, core: false, rise: false, coreOpen: false, plan: null, planT: 0, wet: [0, 0, 0, 0, 0], sealN: 0, lostT: 0, seep: 0, rv: 0, im: null, brT: 0, grT: 6, lit: [1, 1, 1, 1, 1] });
    Object.assign(this.m, { open: 0, out: 0, cw: 0, lever: 0, spool: 0, iron: 0, slosh: 0, roll: 0 }); this.wheels = [0, 1, 2, 3].map(k => new Wheel(k)); this.boat.reset(); this.run = mission(); this.view = 'menu'; this.ct = 1; this.go('all', 1.6);
  },
  menu(ease) { this.im = null; this.start(false); this.hud.stop(); this.state = 'menu'; this.run = null; this.tt = 0; if (ease) this.go('menu', 1.1); else { this.view = 'menu'; this.ct = 1; } A.quiet(); }, // 标题画面。ease 是从修理画面慢慢退过去
  // ---- 咬住：点中一处，镜头推近，工具飞过去咬在零件上；松开之前，手在屏幕哪里动都算数 ----
  fits(f, k = this.tool) { return f.need() === k || k === CO && !!f.wet; },
  aim(f) { // 镜头推到这一处；从别的舱点故障牌过来也是这一下
    if (this.cur === f && !this.endT) return; const far = f.view !== this.view; this.free(); this.from = { pos: this.cam.position.clone(), q: this.cam.quaternion.clone(), vo: this.vo, wo: this.wx }; this.ct = 0; this.cd = far ? .6 : .32; this.far = far; this.cur = f; this.look = 0; if (far) { this.view = f.view; this.az = this.el = 0; A.whoosh(); }
  },
  bite(f) { grip.take(f, spec(f, this.tool)); if (grip.mode === 'turn' && !this.relay) grip.ang = .55; this.fl = this.far ? -1.4 : 0; this.far = false; f.idle = 0; },
  snap() { const f = grip.t; f.bt = this.now; A.bite(); buzz(18); }, // 咔
  bounce(f) { const n = f.no = (f.no || 0) + 1; this.bk = { f, t: 0 }; A.wrong(); if (n < 2 && !this.hard) return; f.bad++; this.combo = 0; this.sink(10); }, // 标准里头一回算“先点零件再挑工具”，不罚
  free() { grip.free(); this.held = this.weld = this.cur = null; this.spr = this.relay = false; this.endT = 0; },
  // 同类连着的几处：修完一处自动咬下一处，不用再点。螺栓走对角。要换工具的，松开等着
  next() { const w = this.was; if (this.over || !w || this.view !== 'spool') return null; const L = this.open_(); return L.length === 1 && L[0].constructor === w.constructor && this.fits(L[0]) ? L[0] : null; }, // 阀芯上的第二条裂纹是补完第一条才露出来的，也算同一组
  after(f) { if (this.over || !(f.bolt || f.row)) return null; const L = this.faults.filter(x => !x.done && x.constructor === f.constructor && x.view === f.view && !this.locked(x)); return L.length ? f.bolt ? this.bolt(L) : L[0] : null; },
  bolt(L) { return L.find(f => f.p > 0) || this.boltN % 2 && L.find(f => f.i === mod(this.lastBolt + 2, 4)) || L[0]; },
  grips(dt) {
    this.hud.step(dt); if (this.fl < 1 && grip.t) { this.fl = Math.min(1, this.fl + dt / .17); if (this.fl >= 1) this.snap(); } if (this.bk && (this.bk.t += dt) > .42) this.bk = null;
    const f = this.cur; if (!f) return; if (this.endT > 0) { if ((this.endT -= dt) <= 0) { const n = this.next(); this.endT = 0; if (n) { this.cur = null; this.aim(n); this.cd = .4; this.bite(n); } else this.go(typeof this.view === 'number' && !this.faults.some(x => !x.done && x.view === this.view && !this.locked(x)) ? 'all' : this.view); } return; } // 这个舱没别的活了，直接退回全船
    if (f.wheel && f.flip) { f.flip = 0; grip.free(); this.held = null; buzz(30); this.endT = .5; return; } if (f.st === 1 && f.hole && grip.t && !f.done) { const h = this.scr(f.hole()); f.jaw = this.wld(h.x + grip.dx, h.y + grip.dy, h.d - .25); f.put(); } // 新件一直在钳口上
    if (f.done || this.locked(f) && !f.wheel) { const n = f.done && this.after(f); if (f.done) this.was = f; if (n) { const a = grip.ang; grip.t = grip.v = null; this.cur = null; this.aim(n); this.cd = .26; this.relay = true; this.bite(n); grip.ang = a; buzz(24); } else { grip.free(); this.held = this.weld = null; this.spr = false; buzz(24); this.endT = .42; } return; } // 停一下，看清楚修好了再退回去
    if (grip.t && !this.fits(f)) { grip.free(); this.held = this.weld = null; } // 这一步做完，下一步要换别的工具：镜头不动，等着
  },
  press(f, x, y) { this.vp = { x, y }; f.idle = 0; f.touched = 1; if (grip.spec.co) return this.spr = true; if (f.down(x, y) === false || f.done) return false; this.held = f; return true; },
  drag(f, x, y) { this.vp = { x, y }; if (this.spr || this.held !== f) return; const st = f.st; f.move && f.move(x, y); if (f.st !== st && !f.done && grip.t === f && this.fits(f)) { grip.take(f, spec(f, this.tool)); grip.cool = .3; } },
  lift(f) { this.spr = false; const h = this.held === f; this.held = this.weld = null; if (h && f.up) f.up(); },
  find(x, y) { // 点到哪一处：最近的算，差五十六像素以内都算。看全船时，舱里的、主阀上的都能直接点
    let b = null, bd = 1e9; const all = this.view === 'all', lim = grip.t ? 40 : this.hud.REACH; for (const f of this.faults) { if (f.done || this.locked(f) || (all ? f.view === 'spool' : f.view !== this.view)) continue; const s = this.scr(f.a()); let d = hyp(s.x - x, s.y - y); if (f.L) for (let j = Math.floor(f.i); j < f.L.length; j += 4) { const q = this.scr(f.L[j]); d = Math.min(d, hyp(q.x - x, q.y - y)); } if (d > Math.max(lim, size(f) * s.k + 24)) continue; d -= this.fits(f) ? 14 : 0; if (d < bd) { bd = d; b = f; } }
    if (this.tool === WR) for (const w of this.wheels) { if (all ? !this.lost(w.k) && !w.shut : this.view !== w.k) continue; const s = this.scr(w.a()), d = hyp(s.x - x, s.y - y); if (d < Math.max(48, s.k * .2) && d + 10 < bd) { bd = d + 10; b = w; } } return b;
  },

  // ---- 由故障拼出这一帧的状态 ----
  gather(skip) { const e = blank(); for (const f of this.faults) if (!f.done && f !== skip && f.fx) f.fx(e); if (this.seep) for (let k = 0; k < 4; k++) e.leak[k] += this.seep; e.main = this.main; e.core = this.core; e.rise = this.rise; return e; },

  step(dt) {
    this.now += dt; const sl = this.slow = this.xT > 0 ? .012 : 1, gd = dt * sl, m = this.m, s = this.sim; this.sayT += dt; this.swing = Math.max(0, (this.swing || 0) - dt * 6);
    this.flash *= Math.exp(-dt * 5.5);
    for (const w of this.tweens.slice()) { w.t = Math.min(1, w.t + gd / w.d); w.o[w.k] = lerp(w.a, w.b, sm(0, 1, w.t)); if (w.t >= 1) { this.tweens = this.tweens.filter(x => x !== w); w.f && w.f(); } }
    m.slosh = Math.max(0, m.slosh - gd * .22); this.rv += (-m.roll * 5 - this.rv * .9) * gd; m.roll += this.rv * gd * .12; // 船身摇晃，水面跟着斜
    this.machines(gd); this.camera(dt);
    if (this.state !== 'play') { this.dark = 0; this.tt += dt; if (this.state === 'win') { this.wt += dt; s.d = Math.min(D0 * 1.6, s.d + dt * 60); this.az += dt * .06; for (let k = 0; k < 5; k++) s.lv[k] = Math.max(0, s.lv[k] - dt * .12); if (this.wt > 5.6 && !this.shown) { this.shown = 1; this.ui.result(this.res); } } this.loops(); return; }
    if (this.over) { this.ot += dt; const c = this.why === 'crush'; if (c) this.crush(dt); if (this.ot > (c ? 4.1 : 2.4) && !this.shown) { this.shown = 1; this.ui.fail(); } this.loops(); return; }
    // 看穿：时间停住，一动手就接着走
    if (this.xT > 0) { this.hud.step(dt); this.xT -= dt; if ((this.hb = (this.hb || 0) - dt) < 0) { this.hb = .85; A.tn(54, .16, .5, 'sine', 32); } if (this.xT <= 0) { this.xT = 1; this.open(); } this.loops(); return; }
    this.time += gd; this.fastT = Math.max(0, this.fastT - dt);
    if (this.gauge >= 1 && !this.full && this.sayT > 2.4 && this.open_().filter(f => f.fx).length > 1) { this.full = 1; this.say('分不清先救哪个，就点看穿。', 'alert'); }
    // 流程脚本：产出数字就等几秒，产出函数就等到它为真
    while (!this.wait || this.wait(gd)) { const r = this.run.next(); if (r.done) { this.wait = () => false; break; } if (typeof r.value === 'number') { let t = r.value; this.wait = d => (t -= d) <= 0; } else this.wait = r.value; break; }
    if (this.state !== 'play') return;
    for (const f of this.faults.slice()) f.upd(gd); const n0 = this.faults.length; this.faults = this.faults.filter(f => !f.dead); if (n0 !== this.faults.length) this.plan = null;
    const e = this.e = this.gather(), pw = s.power; s.step(gd, e); this.chain(pw);
    this.dark = damp(this.dark, s.power ? 0 : 1, s.power ? 4 : 14, dt); this.low = Math.min(this.low, s.d);
    // 按住类手势
    this.spray = 0; this.grips(dt); if (this.spr && grip.t) this.cool(gd, dt); if (this.held && this.held.hold && grip.touch) this.held.hold(gd, this.vp.x, this.vp.y, dt);
    this.think(gd); if (s.d <= 0 || s.o2 <= 0) this.lose(s.d <= 0 ? 'crush' : 'air');
    if (s.d < 300 && !this.warned && !this.rise) { this.warned = 1; this.say('离压溃不到三百米！', 'panic'); A.alarm(); } if (s.d > 420) this.warned = 0;
    this.loops(dt);
  },
  // 泵、电机、分配盘的转动，以及柱塞到顶的那一响
  machines(gd) {
    const m = this.m, s = this.sim, play = this.state === 'play'; const cut = play && (this.main || s.sealed[PUMP]), stuck = play && this.e.pump < .05;
    this.pr = damp(this.pr ?? .9, cut ? 0 : stuck ? .8 : s.power ? .62 + .38 * s.pumpEff : .46, 2.2, gd); this.mr = damp(this.mr ?? 1, !play ? 1 : s.motorEff, 1.4, gd);
    const a0 = m.pump, st0 = Math.floor(a0 * 6); m.pump += this.pr * gd; m.motor += this.mr * gd * 2.4; m.disc += (this.main || this.core ? 0 : .16) * gd * (this.mr * .6 + .4); m.pulse += gd / 1.35;
    for (let i = 0; i < 3; i++) if (Math.floor(a0 - i / 3) !== Math.floor(m.pump - i / 3)) { this.beat = i; this.beatT = 1; if (this.state !== 'done') A.thump(i, play ? stuck ? 0 : s.pumpEff : .7); }
    this.beatT = Math.max(0, (this.beatT || 0) - gd * 3.2); const dead = play && (this.main || this.core); this.stepT = (this.stepT || 0) + (dead ? gd * 5 : 0); if (dead ? this.stepT > 1 : Math.floor(m.pump * 6) !== st0) { this.stepT = 0; A.step(this.stepN = (this.stepN || 0) + 1, play ? clamp((this.open_().length ? .9 : .4) + (1 - s.d / D0) * 1.3 + this.dark * .3, 0, 2.4) : .3, dead); }
  },
  // 连锁：短路、淹过的保险要换、涨水却没有漏点时说明水从哪来
  chain(pw) {
    const s = this.sim, e = this.e;
    if (pw && !s.power && !this.main) { A.blackout(); this.flash = .25; if (s.lv[ELEC] >= LINE && !s.sealed[ELEC]) this.say('配电舱短路，全船停电。', 'panic'); }
    if (!pw && s.power) { A.lamp(true); }
    for (let k = 0; k < 5; k++) { const u = s.lv[k] >= LINE; if (u && !this.wet[k]) { this.wet[k] = 1; if (k !== ELEC && !s.sealed[k]) this.say(['', '气舱淹了，氧气掉得更快。', '推进舱淹了，电机停了。', '泵舱淹了，抽水变慢。', '载人球淹了，先救这里。'][k], 'panic'); } if (!u && this.wet[k] && s.lv[k] < LINE - .06) { this.wet[k] = 0; if (k === ELEC && !s.sealed[k] && this.spawn('Fuse', 'wet') === false) this.wet[k] = 1; } }
    if (!this.hard && this.sayT > 6) for (const [a, b, ty] of L.links) for (const [x, y] of ty === 'v' ? [[a, b]] : [[a, b], [b, a]]) if (s.lv[y] > .16 && s.net[y] > .008 && e.leak[y] < .012 && s.lv[x] > SILL && !this.known['from' + y]) { this.known['from' + y] = 1; this.say(`${NAME[y]}没漏，水是${NAME[x]}漫来的。`, 'alert'); return; }
  },
  spawn(name, why) { if (this.faults.some(f => f.constructor.name === name && !f.done)) return; if (!this.hard && this.open_().length >= 3) return false; this.add(make(name, why)); }, // 标准工况同时最多坏三处，满了就等修好一处再来
  // 往后推演：每帧算一处，算完一轮再从头来
  think(gd) {
    if ((this.planT -= gd) <= 0 || !this.plan) { this.planT = .6; const L = this.open_().filter(f => f.fx); this.plan = { base: ahead(this.sim, this.gather()), q: L.slice() }; }
    const f = this.plan.q.pop(); if (f) f.save = Math.max(.1, this.plan.base.loss - ahead(this.sim, this.gather(f)).loss);
  },
  forecast() { const L = this.open_().filter(f => f.fx), b = ahead(this.sim, this.gather()); this.plan = { base: b, q: [] }; for (const f of L) f.save = Math.max(.1, b.loss - ahead(this.sim, this.gather(f)).loss); },
  gain(f) { return (f.save || .1) / (f.fix || 3); }, // 每花一秒能少掉多少，越大越该先救

  lose(why) { this.over = true; this.why = why; this.ot = 0; this.shown = 0; this.cancel(); this.hud.mood('panic'); this.ui.lost(true); if (this.xT > 0 || this.boat.xr) this.boat.xray(false); this.xT = 0; this.view !== 'all' && this.go('all', .5); if (why === 'crush') { this.im = [0, 0, 0, 0, 0, 0]; const v = this.sim.lv; this.ord = [0, 1, 2, 3].sort((a, b) => v[a] - v[b]).concat(4).map((k, i) => [k, [.55, 1.0, 1.35, 1.65, 2.5][i]]); A.quiet(); A.groan(1.6); this.shake = 10; } else { A.quiet(); A.blackout(); A.breath(1, 1); } },
  // 压溃：耐压球一个接一个内爆，空的先塌（里外压差最大），载人球撑到最后
  crush(dt) {
    const s = this.sim; while (this.ord.length && this.ot > this.ord[0][1]) { const k = this.ord.shift()[0], c = COMPS[k], last = k === 4, p = V(c.c[0], c.c[1], .3); this.im[k] = 1; if (last) this.im[5] = 1; this.flash = last ? .9 : .5; this.shake = last ? 34 : 22; this.rv += (k % 2 ? 1 : -1) * (last ? 1.6 : .8); this.boat.implode(k); this.fx.implode(p, c.ri, last ? 90 : 46); last ? A.crush() : A.bang(this.im.filter(Boolean).length); }
    for (let k = 0; k < 5; k++) s.lv[k] = Math.min(1, s.lv[k] + dt * (this.im[k] ? 5 : .04)); if (this.im[4]) { s.vs = damp(s.vs, 9, 1.2, dt); this.dark = damp(this.dark, 1, 4, dt); } this.shake = Math.max(this.shake, this.im[4] ? 0 : 5);
  },
  win() {
    this.cancel(); this.boat.xray(false); this.xT = this.fastT = 0; this.state = 'win'; this.wt = 0; this.shown = 0; A.win(); this.go('all', 2.8); let a = 0, b = 0; this.qs.forEach(([q, w]) => { a += [0, .35, .65, .88, 1][q] * w; b += w; }); a = b ? a / b : 0; const s = this.sim, lost = s.sealed.filter(Boolean).length;
    const v = a * .62 + clamp(s.d / (D0 * (this.hard ? .45 : .7))) * .30 + (1 - lost / 2) * .08; this.score += Math.round(s.d) * 4 + (3 - Math.min(3, lost)) * 300; this.res = { rank: v >= .92 ? 'S' : v >= .80 ? 'A' : v >= .64 ? 'B' : 'C', v, low: this.low, lost, o2: s.o2, time: this.time, tally: this.tally, maxC: this.maxC, score: this.score }; this.ui.win(); this.hud.over();
  },

  // ---- 声音跟着状态走 ----
  loops(dt = 1 / 60) {
    const s = this.sim, live = this.state === 'play' && !this.over && !this.paused, deep = 1 - clamp(s.d / D0); if (this.xT > 0) { for (const k of ['jet', 'jetlow', 'fall', 'slosh', 'spray', 'weld', 'oil', 'fire', 'fan', 'grind', 'air']) A.loop(k, 0); A.loop('sea', .25, 90); A.motor(0); return; }
    const near = this.view, any = this.faults.filter(f => !f.done && f.flow); let j = 0, jl = 0; for (const f of any) { const q = f.flow() / .045 * (f.view === near ? 1 : near === 'all' ? .45 : .16), uw = f.a && f.a().y < this.surf(f.view); if (uw) jl += q; else { j += q * .8; jl += q * .35; } }
    const px = v => clamp((this.scr(v).x / this.w - .5) * 1.6, -.85, .85), hot = any.slice().sort((a, b) => b.flow() * (b.view === near ? 3 : 1) - a.flow() * (a.view === near ? 3 : 1))[0]; if (hot && live) { const v = px(hot.a()); A.pan('jet', v); A.pan('jetlow', v * .7); } if (live) for (const [k, c] of [['fire', ELEC], ['fan', GAS], ['grind', MOTOR]]) A.pan(k, px(V(COMPS[c].c[0], COMPS[c].c[1], 0)));
    A.loop('sea', this.state === 'menu' ? .5 : .45 + deep * .5, 100 + deep * 90); A.loop('jet', live ? clamp(j, 0, 1.2) : 0); A.loop('jetlow', live ? clamp(jl + (this.seep ? .15 : 0) + (this.view === 'spool' ? .3 : 0), 0, 1.2) : 0); A.loop('fall', live ? clamp(s.flow.reduce((a, v) => a + Math.abs(v), 0) * 12) : 0); A.loop('slosh', live ? clamp(s.lv[typeof near === 'number' ? near : 3] * .5 + this.m.slosh * .6) : 0);
    A.loop('spray', live && this.spray ? 1 : 0); A.loop('weld', live && this.weld ? 1 : 0); A.loop('oil', live && this.held && this.held.ok ? .8 : 0); A.loop('fire', live ? this.e.fire * .9 : 0); A.loop('fan', live && s.scrub && s.power ? .8 : this.state === 'menu' ? .5 : 0); A.loop('grind', live ? this.faults.some(f => !f.done && f.dry) ? near === MOTOR ? 1 : .4 : 0 : 0);
    A.motor(this.over ? 0 : this.mr * (this.state === 'menu' ? .5 : 1), this.faults.some(f => !f.done && f.dry) ? .8 : 0); A.muffle(live && (this.view === 'spool' || (typeof near === 'number' && s.lv[near] > .93)));
    if (!live) return; if ((this.grT -= dt * (.6 + deep * 2.2)) < 0) { this.grT = rnd(5, 11); A.groan(.3 + deep * .8); if (deep > .35) { this.shake = Math.max(this.shake, 2 + deep * 4); this.boat.dent && this.boat.dent(.25); } }
    if (s.o2 < .4 && (this.brT -= dt) < 0) { this.brI = !this.brI; const q = 1 - s.o2 / .4; this.brT = lerp(1.9, 1.0, q); A.breath(this.brI, .35 + q * .65); } if (Math.random() < dt * .5 * s.lv.reduce((a, v) => a + (v > .02 ? 1 : 0), 0)) A.drip(); if (this.view === 'spool' && Math.random() < dt * 5) A.bubble();
  },
  surf(k) { if (typeof k !== 'number') return this.view === 'spool' ? 9 : -9; const c = COMPS[k]; return c.c[1] - c.ri + 2 * c.ri * this.sim.lv[k]; }, // 水面高度，世界坐标

  // ---- 冷却瓶：灭火、把水柱冻住。喷口自己对准 ----
  cool(gd, dt) { const f = grip.t; this.spray = 1; if (f.wet) f.wet(gd); if (Math.random() < dt * 46) this.fx.frost(f.mid ? f.mid() : f.a(), true); },
  drop() { this.held = this.weld = null; if (grip.on) grip.broke(grip.mode === 'trace' ? .5 : .25); }, cancel() { this.free(); this.hud.cancel(); }, // drop 是故障自己说“这一下断了”，工具还咬着

  // ---- 点按规则要问的事，规则本身在 ../hud.js ----
  host: {
    live: () => G.state === 'play' && !G.over && !G.paused, ready: () => G.ct >= .6 && !(G.endT > 0), find: (x, y) => G.find(x, y), need: f => f.wet && f.need() !== CO ? [f.need(), CO] : f.need(), wrong: (f, k) => k < 0 || G.bounce(f),
    bite(f) { G.open(); G.aim(f); G.bite(f); },
    loose(stay) { if (!stay) { G.go(G.view); return; } grip.free(); G.held = G.weld = null; G.spr = G.relay = false; },
    home() { if (G.view === 'spool') { if (G.cur) G.go('spool'); } else if (G.view !== 'all' || G.cur) G.go('all'); },
    see(f) { if (f.view !== 'spool' && G.view === 'spool') return; G.open(); G.go(f.view); },
    at(x, y) { // 看全船时点舱、点主阀就靠近
      if (G.view !== 'all' || G.cur) return false; const c = G.scr(CORE); if (G.coreOpen && hyp(x - c.x, y - c.y) < c.k * .62) { G.go('core'); return true; }
      let b = -1, bd = 14; COMPS.forEach((o, k) => { const q = G.scr(V(o.c[0], o.c[1], .2)), d = hyp(x - q.x, y - q.y) - q.k * o.r; if (d < bd) { bd = d; b = k; } }); if (b >= 0) G.go(b); return b >= 0;
    },
    orbit(dx, dy) { if (G.cur) return; G.az = clamp(G.az - dx / G.w * 2.4, -.95, .95); G.el = clamp(G.el - dy / G.h * 1.5, -.55, .55); },
    dial(x, y) { const v = G.ui.pickDial(x, y); if (v != null && G.view !== 'spool') { G.open(); G.go(v); } },
    sight: () => G.focus(), act() { const w = G.gt && G.gt.w; if (!w) return; G.hud.tool = WR; G.host.bite(w); }, // 封舱：换上扳手，直接咬住手轮
    picked: () => A.sel(), hold(on) { G.paused = on; if (on) A.quiet(); }, sound: m => A.setMute(m), voice: (s, m) => A.voice && A.voice(s, m),
    key(c) { if (c === 'ArrowRight' || c === 'KeyD') G.side(1); else if (c === 'ArrowLeft' || c === 'KeyA') G.side(-1); else if ((c === 'ArrowUp' || c === 'KeyW') && G.coreOpen && G.view !== 'spool') G.go('core'); },
    again: () => G.start(G.hard), quit: () => G.ui.quit(),
  },
  side(d) { if (this.view === 'spool') return; const ord = [0, 1, 4, 3, 2], i = ord.indexOf(this.view); this.go(i < 0 ? (d > 0 ? 0 : 2) : ord[mod(i + d, 5)], .55); },

  // ---- 看穿 ----
  focus() { if (this.xT > 0 || this.gauge < 1) return; if (this.view === 'spool') this.cur ? this.go('spool') : this.cancel(); else { this.cancel(); this.go('all', .45); } this.gauge = 0; this.fastT = 0; this.xT = EYE; this.used++; this.flash = .4; this.forecast(); this.boat.xray(true, this.open_().map(f => f.part && f.part())); A.focus(); }, // 时间停住，退到全船，一眼看全
  open() { if (!(this.xT > 0)) return; this.xT = 0; this.fastT = FAST; this.boat.xray(false); this.flash = .3; A.unfocus(); },

  // ---- 提示 ----
  lead() { // 一次只管一处：手上这处，不然就是眼前最该先修的
    if (this.over || this.endT > 0) return null; if (this.cur) return this.cur.done ? null : this.cur; const L = this.shown_(); if (!L.length) return null;
    return L.every(f => f.bolt) ? this.bolt(L) : this.view !== 'all' && L.find(f => f.touched) || L.reduce((a, f) => this.gain(f) > this.gain(a) ? f : a);
  },
  shown_() { return this.faults.filter(f => !f.done && !this.locked(f) && f.t > .5 && (this.view === 'all' ? f.view !== 'spool' : f.view === this.view)); }, // 画面里看得到的坏处
  // 该不该给封舱按钮、给哪个舱的：快保不住的那个；正看着别的舱、那里又有东西要修时不打岔。给了就至少留两秒，免得手指点下去时它跑了。已经封掉的，拿扳手点手轮打开
  gate() {
    if (this.hard || this.cur || this.over || this.xT > 0 || this.view === 'spool' || this.view === 'core') return this.gt = null; const free = this.view === 'all' || !this.faults.some(f => !f.done && f.view === this.view && !this.locked(f)), W = this.wheels.filter(w => free || this.view === w.k), o = this.gt, w = W.filter(w => !w.shut && this.lost(w.k) && this.holes(w.k) > 1).sort((a, b) => this.sim.lv[b.k] - this.sim.lv[a.k])[0];
    if (o && W.includes(o.w) && !o.w.shut && this.now - o.t < 2 && this.holes(o.w.k) > 1) { if (o.w === w) o.t = this.now; return o; } return this.gt = w ? { w, t: this.now } : null;
  },
  holes(k) { return this.faults.filter(f => f.flow && !f.done && f.view === k).length; }, // 这个舱还有几处在漏。只剩一处就先修，不提封舱
  // 某个舱是不是快保不住了：漏得比抽得快，而且十二秒内要漫出去
  lost(k) { const s = this.sim, b = this.plan && this.plan.base; return !s.sealed[k] && k !== CREW && this.e.leak[k] * s.press > .062 && b && (s.lv[k] >= SILL || (b.sill[k] || 99) < 12); },
};
