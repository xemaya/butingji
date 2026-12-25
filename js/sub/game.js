// 深潜器的规则：镜头、手势、水密门、看穿、每帧推进。故障在 faults.js，流程在 mission.js，数值在 sim.js
import { THREE, V, TAU, clamp, lerp, rnd, sm, damp, mod } from '../kit.js';
import { WR, CO, TOOLS } from '../tools.js';
import { S as A } from './audio.js';
import { WORD } from './shared.js';
import L from './layout.js';
import { Sim, TUNE, D0, SILL, LINE, blank, ahead, ELEC, GAS, MOTOR, PUMP, CREW } from './sim.js';
import { Wheel } from './faults.js';
import { mission, make } from './mission.js';
import { grip, spec, close, eyeline, size, buzz } from './bite.js';

const hyp = Math.hypot, FOV = 36, TN = Math.tan(FOV / 2 * Math.PI / 180);
export const EYE = 6, FAST = 8, COMPS = L.comps, NAME = COMPS.map(c => c.name);
export const P = (k, x, y, z = 0) => V(COMPS[k].c[0] + x, COMPS[k].c[1] + y, z);                       // 舱内坐标 → 世界
export const wall = (k, x, y) => -Math.sqrt(Math.max(0, COMPS[k].ri ** 2 - x * x - y * y));            // 舱壁在这一点的深度
export const CORE = V(L.core.c[0], L.core.c[1], L.core.z);
export const D2 = (a, x, y) => hyp(x - a.x, y - a.y);
export const quick = () => (G.fastT > 0 ? 1.7 : 1) * (G.sim.o2 < .15 ? .85 : 1);
const NEXT = [1, 4, 0, 2, 3]; // → 键的顺序：配电 → 气 → 载人 → 泵 → 推进

export const G = {
  state: 'menu', now: 0, tool: WR, ptr: { x: 0, y: 0, down: false, touch: false, seen: false, mv: 0, t: 0 }, faults: [], view: 'menu', ct: 1, az: 0, el: 0, sim: new Sim(false), e: blank(), hard: false,
  dark: 0, flash: 0, shake: 0, xT: 0, fastT: 0, gauge: .7, floats: [], tweens: [], seen: {}, known: {}, nth: 0, sayT: 9, slow: 1, spray: 0, vp: { x: 0, y: 0 }, cur: null, held: null, weld: null, fl: 1, bk: null, w: 1, h: 1, fz: 1,
  m: { pump: 0, motor: 0, disc: 0, open: 0, out: 0, cw: 0, pulse: 0, lever: 0, spool: 0, iron: 0, roll: 0, slosh: 0 }, // 机器上会动的东西

  // ---- 坐标 ----
  scr(v) { const p = v.clone().project(this.cam), d = -v.clone().applyMatrix4(this.cam.matrixWorldInverse).z; return { x: (p.x * .5 + .5) * this.w, y: (.5 - p.y * .5) * this.h, d, k: this.h / 2 / TN / Math.max(.1, d) }; },
  wld(x, y, D) { const q = V(x / this.w * 2 - 1, 1 - y / this.h * 2, .5).unproject(this.cam).sub(this.cam.position).normalize(), f = V(0, 0, -1).applyQuaternion(this.cam.quaternion); return q.multiplyScalar(D / Math.max(.2, q.dot(f))).add(this.cam.position); },

  // ---- 镜头 ----
  fit(rw, rh) { const p = this.pad, uh = p ? 1 - (p.t + p.b) / this.h : 1 - 210 / this.h; return Math.max(rh / TN / uh, rw / TN / (this.w / this.h) / .94); },
  target(v) {
    let look, n, d, m = 1; const now = this.now, Q = this.spot(v);
    if (Q) { d = this.h / 2 / TN / Q.s; look = V(Q.at[0], Q.at[1], .1); n = v === 'all' ? V(.05, .06, 1) : v === 'spool' ? V(0, .02, 1) : v === 'core' ? V(.06, .10, 1) : V(0, .07, 1); m = v === 'all' ? 1 : v === 'spool' ? .25 : v === 'core' ? .5 : .45; }
    else if (v === 'menu') { d = this.fit(5.0, 3.5); const s = d * TN, a = this.w / this.h; look = this.port ? V(.2, -s * .30, 0) : V(-s * a * .30, .1, 0); n = V(Math.sin(now * .11) * .42 + .22, .10 + Math.sin(now * .17) * .09, 1); if (!this.port) d *= .94; }
    else if (v === 'all') { if (this.port) { d = Math.max(this.fit(4.36, 2.75), this.wb > 1 ? 2.9 / TN / (1 - this.wb / this.h) : 0); look = V(.09, 0, .1); n = V(0, .05, 1); } else { d = this.fit(4.95, 3.05); look = V(.12, .1, .1); n = V(.05, .08, 1); } } // 竖屏把船头船尾让到画外，五个舱占满屏宽
    else if (v === 'core') { d = this.fit(1.0, .92); look = V(CORE.x, CORE.y, .5); n = V(.06, .10, 1); m = .5; }
    else if (v === 'spool') { d = this.fit(.60, .54); look = V(CORE.x, CORE.y, .1); n = V(0, .02, 1); m = .25; }
    else { const c = COMPS[v]; d = this.fit(c.r * 1.12, c.r * 1.10); look = V(c.c[0], c.c[1], .1); n = V(0, .07, 1); m = .45; }
    const st = this.ptr.touch || !this.ptr.seen || this.state !== 'play', px = st ? 0 : (this.ptr.x / this.w - .5) * -.10, py = st ? 0 : (this.ptr.y / this.h - .5) * .07; n.normalize(); n.applyAxisAngle(V(0, 1, 0), this.az * m + px); n.applyAxisAngle(V(1, 0, 0), this.el * m + py);
    const pos = look.clone().addScaledVector(n, d); return { pos, q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, look, V(0, 1, 0))), d };
  },
  spot(v) { return this.wide && this.state === 'play' && v !== 'menu' ? this.ui.put(v) : null; }, // 手机横屏：船和舱放在仪表、工具和按钮让出来的最大空处
  go(v, dur = .7) { if (v === this.view && this.ct >= 1 && !this.cur) return; if (v === this.view && this.cur) dur = .35; this.from = { pos: this.cam.position.clone(), q: this.cam.quaternion.clone(), vo: this.vo, wo: this.wx }; this.view = v; this.ct = 0; this.cd = dur; this.az = this.el = 0; this.cancel(); if (this.state === 'play') A.whoosh(); this.ui.view(v); },
  camera(dt) {
    const f = this.cur, t = f ? close(f) : this.target(this.view), c = this.cam; let k = 1; if (this.ct < 1) { this.ct = Math.min(1, this.ct + dt / this.cd); k = f ? 1 - (1 - this.ct) ** 3 : sm(0, 1, this.ct); c.position.lerpVectors(this.from.pos, t.pos, k); c.quaternion.slerpQuaternions(this.from.q, t.q, k); } else { c.position.copy(t.pos); c.quaternion.copy(t.q); }
    const s = this.shake * .0015 / (this.view === 'spool' || f ? 2 : 1); c.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(-s, s) + Math.sin(this.now * .6) * .003, rnd(-s, s), 0))); this.shake = Math.max(0, this.shake - dt * 14);
    this.wb = damp(this.wb || 0, this.state === 'win' && this.port ? this.ui.billH : 0, 2.2, dt); c.aspect = this.w / this.h; c.fov = FOV; const Q = f ? this.wide && this.state === 'play' ? this.ui.hold() : null : this.spot(this.view), off = Q ? this.h / 2 - Q.y : f ? this.h / 2 - eyeline() : this.state === 'play' ? this.pad ? (this.pad.b - this.pad.t - (this.port && this.view === 'all' ? 40 : 0)) / 2 : 22 : this.wb / 2; /* 竖屏结算时船让到成绩单上面 */ this.vo = this.ct < 1 && this.state === 'play' && this.from.vo != null ? lerp(this.from.vo, off, k) : damp(this.vo || 0, off, this.state === 'win' ? 2.2 : f ? 14 : 5, dt); const ox = Q ? this.w / 2 - Q.x : this.state === 'win' && !this.port && this.ui.billH ? this.ui.billW / 2 : 0; this.wx = Q && this.ct < 1 && this.from.wo != null ? lerp(this.from.wo, ox, k) : damp(this.wx || 0, ox, Q ? f ? 14 : 5 : 2.2, dt); c.setViewOffset(this.w, this.h, this.wx, this.vo, this.w, this.h); c.updateMatrixWorld(); this.dist = t.d;
  },

  // ---- 过程 ----
  say(s, m = 'calm') { this.sayT = 0; this.ui.say(s, m); A.radio(); if (m === 'panic') A.low(); },
  tween(o, k, to, t, f) { this.tweens = this.tweens.filter(w => w.o !== o || w.k !== k); this.tweens.push({ o, k, a: o[k], b: to, t: 0, d: t, f }); },
  add(f) { if (this.locked(f)) { f.done = f.dead = true; return f; } if (this.faults.every(x => x.done || this.locked(x))) this.nth++; this.faults.push(f); f.born && f.born(); this.plan = null; this.ui.tickets(this.faults); return f; }, // 封掉的舱不会再添新毛病
  locked(f) { return typeof f.view === 'number' && this.sim.sealed[f.view]; },
  open_() { return this.faults.filter(f => !f.done && !this.locked(f)); },
  sink(m) { this.sim.d = Math.max(0, this.sim.d - m); this.ui.drop(m); this.shake = Math.max(this.shake, 5); },
  rate(q, p, o = {}) {
    const w = o.w || 1; this.tally[q]++; this.qs.push([q, w]);
    if (q >= 3) { this.combo++; this.maxC = Math.max(this.maxC, this.combo); this.gauge = Math.min(1, this.gauge + (q === 4 ? .085 : .06) * w * (this.hard ? 1.4 : 1)); } else if (q < 2) { this.combo = 0; this.sink(q ? 12 : 24); }
    this.score += [0, 40, 120, 240, 400][q] * w * (1 + Math.min(10, this.combo) * .08) | 0; A.rate(q, this.combo); this.floats.push({ s: o.txt || WORD[q], q, p: p.clone(), t: 0 }); this.ui.score();
  },
  note(s, p, q = 1) { this.floats.push({ s, q, p: p.clone(), t: 0 }); },
  bead(f, j) { if (j % 2 === 0) this.boat.bead(f.at(j), this.now); },
  jolt(v = 1) { this.shake = Math.max(this.shake, 14 * v); this.m.slosh = 1; this.rv = (this.rv || 0) + rnd(.5, .9) * (Math.random() < .5 ? -1 : 1) * v; A.buckle(); this.boat.dent && this.boat.dent(v); },

  start(hard) {
    this.cancel(); this.boat.xray(false); this.faults.forEach(f => f.gone && f.gone()); this.wb = this.ui.billH = 0;
    Object.assign(this, { state: 'play', hard: !!hard, sim: new Sim(hard), e: blank(), faults: [], floats: [], tweens: [], dark: 0, flash: 0, shake: 0, gauge: .7, xT: 0, fastT: 0, seen: {}, known: {}, nth: 0, loss: {}, full: 0, combo: 0, maxC: 0, score: 0, qs: [], tally: [0, 0, 0, 0, 0], time: 0, over: false, paused: false, wait: null, sayT: 9, held: null, weld: null, cur: null, bk: null, fl: 1, endT: 0, pads: {}, lastBolt: null, boltN: 0, gt: null, used: 0, low: D0, warned: 0, shown: 0, stage: 0, main: false, core: false, rise: false, coreOpen: false, plan: null, planT: 0, wet: [0, 0, 0, 0, 0], sealN: 0, lostT: 0, seep: 0, rv: 0, im: null, brT: 0, grT: 6, lit: [1, 1, 1, 1, 1] });
    Object.assign(this.m, { open: 0, out: 0, cw: 0, lever: 0, spool: 0, iron: 0, slosh: 0, roll: 0 }); this.wheels = [0, 1, 2, 3].map(k => new Wheel(k)); this.boat.reset(); this.run = mission(); this.view = 'menu'; this.ct = 1; this.go('all', 1.6); this.pick(WR); this.ui.play();
  },
  menu() { this.im = null; this.start(false); this.state = 'menu'; this.view = 'menu'; this.ct = 1; this.run = null; A.quiet(); },
  pick(k) {
    const f = this.cur, was = this.tool, on = grip.t; if (on && k === was) return; if (on) grip.free(); this.tool = k; this.ui.pick(k); if (this.state !== 'play') return; A.sel(); if (!f || f.done || this.over || this.paused) return;
    if (this.fits(f, k)) this.bite(f); else if (!on && this.hard) this.bounce(f); else this.go(this.view); // 换了一件用不上的，就是松开
  },

  // ---- 咬住：点中一处，镜头推近，工具飞过去咬在零件上；松开之前，手在屏幕哪里动都算数 ----
  fits(f, k = this.tool) { return f.need() === k || k === CO && !!f.wet; },
  aim(f) { // 镜头推到这一处；从别的舱点故障牌过来也是这一下
    if (this.cur === f && !this.endT) return; const far = f.view !== this.view; this.free(); this.from = { pos: this.cam.position.clone(), q: this.cam.quaternion.clone(), vo: this.vo, wo: this.wx }; this.ct = 0; this.cd = far ? .6 : .32; this.far = far; this.cur = f; this.look = 0; if (far) { this.view = f.view; this.az = this.el = 0; A.whoosh(); } this.ui.view(this.view);
  },
  bite(f) { grip.take(f, spec(f, this.tool)); if (grip.mode === 'turn' && !this.relay) grip.ang = .55; this.fl = this.far ? -1.4 : 0; this.far = false; f.idle = 0; },
  snap() { const f = grip.t; f.bt = this.now; A.bite(); buzz(18); }, // 咔
  bounce(f) { const n = f.no = (f.no || 0) + 1; this.bk = { f, t: 0 }; A.wrong(); buzz([14, 40, 14]); f.idle = 9; if (n < 2 && !this.hard) return; f.bad++; this.combo = 0; this.sink(10); if (this.hard) this.note('工具不对', f.a(), 0); }, // 标准工况里头一回算“先点零件再挑工具”，不罚
  touch(f) { if (this.xT > 0) this.open(); this.aim(f); if (this.fits(f)) this.bite(f); else this.bounce(f); },
  call(f) { if (this.state !== 'play' || this.over || this.paused || this.view === 'spool' && f.view !== 'spool') return; if (this.xT > 0) this.open(); if (this.cur === f) return; this.aim(f); if (this.fits(f)) this.bite(f); }, // 点故障牌
  door(k) { const w = this.wheels[k]; if (this.state !== 'play' || this.over || this.paused || !w || this.view === 'spool') return; if (this.xT > 0) this.open(); if (this.tool !== WR) { grip.free(); this.tool = WR; this.ui.pick(WR); } this.touch(w); }, // 点封舱按钮：换上扳手，直接咬住手轮
  free() { grip.free(); this.held = this.weld = this.cur = null; this.spr = this.relay = false; this.endT = 0; },
  // 同类连着的几处：修完一处自动去下一处。螺栓走对角，严苛工况自己选
  next() { if (this.over || !(this.view === 'spool' || this.view === 'core' && !this.hard)) return null; const L = this.open_(); return L.length === 1 && L[0].view === this.view ? L[0] : null; }, // 主阀里只剩一件事时，不用再点一下零件
  after(f) { if (this.over || f.bolt && this.hard || !(f.bolt || f.row)) return null; const L = this.faults.filter(x => !x.done && x.constructor === f.constructor && x.view === f.view && !this.locked(x)); return L.length ? f.bolt ? this.bolt(L) : L[0] : null; },
  bolt(L) { return L.find(f => f.p > 0) || this.boltN % 2 && L.find(f => f.i === mod(this.lastBolt + 2, 4)) || L[0]; },
  grips(dt) {
    grip.step(dt); if (this.fl < 1 && grip.t) { this.fl = Math.min(1, this.fl + dt / .17); if (this.fl >= 1) this.snap(); } if (this.bk && (this.bk.t += dt) > .42) this.bk = null;
    const f = this.cur; if (!f) { this.nx = this.ct < 1 || this.ptr.down ? 0 : (this.nx || 0) + dt; if (this.nx > .3) { this.nx = 0; const n = this.next(); if (n) this.call(n); } return; } if (this.endT > 0) { if ((this.endT -= dt) <= 0) { const n = this.next(); if (n) { this.endT = 0; this.cur = null; this.call(n); this.cd = .4; } else this.go(this.view); } return; }
    if (f.wheel && f.flip) { f.flip = 0; grip.free(); this.held = null; buzz(30); this.endT = .5; return; } if (f.st === 1 && f.hole && grip.t && !f.done) { const h = this.scr(f.hole()); f.jaw = this.wld(h.x + grip.dx, h.y + grip.dy, h.d - .25); f.put(); } // 新件一直在钳口上
    if (f.done || this.locked(f) && !f.wheel) { const m = grip.mode, n = f.done && this.after(f); if (f.done && m) this.pads[m] = (this.pads[m] || 0) + 1; if (n) { const a = grip.ang; grip.t = grip.v = null; this.cur = null; this.aim(n); this.cd = .26; this.relay = true; this.bite(n); grip.ang = a; buzz(24); } else { grip.free(); this.held = this.weld = null; this.spr = false; buzz(24); this.endT = .42; } return; } // 停一下，看清楚修好了再退回去
    if (grip.t && !this.fits(f)) { grip.free(); this.held = this.weld = null; } // 这一步做完，下一步要换别的工具：镜头不动，等着
  },
  press(f, x, y) { this.vp = { x, y }; f.idle = 0; f.touched = 1; if (grip.spec.co) return this.spr = true; if (f.down(x, y) === false || f.done) return false; this.held = f; return true; },
  drag(f, x, y) { this.vp = { x, y }; if (this.spr || this.held !== f) return; const st = f.st; f.move && f.move(x, y); if (f.st !== st && !f.done && grip.t === f && this.fits(f)) { grip.take(f, spec(f, this.tool)); grip.cool = .3; } },
  lift(f) { this.spr = false; const h = this.held === f; this.held = this.weld = null; if (h && f.up) f.up(); },
  near(x, y, skip) { // 点到哪一处：最近的算，差四十像素以内都算
    let b = null, bd = 1e9; const lim = skip ? 40 : 56; for (const f of this.faults) { if (f.done || f === skip || f.view !== this.view || this.locked(f)) continue; const s = this.scr(f.a()), e = size(f) * s.k; let d = hyp(s.x - x, s.y - y); if (f.L) for (let j = Math.floor(f.i); j < f.L.length; j += 4) { const q = this.scr(f.L[j]); d = Math.min(d, hyp(q.x - x, q.y - y)); } if (d > Math.max(lim, e + 24)) continue; d -= this.fits(f) ? 14 : 0; if (d < bd) { bd = d; b = f; } }
    if (this.tool === WR) for (const w of this.wheels) { if (w === skip || (this.view === 'all' ? !this.lost(w.k) && !w.shut : this.view !== w.k)) continue; const s = this.scr(w.a()), d = hyp(s.x - x, s.y - y); if (d < Math.max(48, s.k * .2) && d + 10 < bd) { bd = d + 10; b = w; } } return b;
  },

  // ---- 由故障拼出这一帧的状态 ----
  gather(skip) { const e = blank(); for (const f of this.faults) if (!f.done && f !== skip && f.fx) f.fx(e); if (this.seep) for (let k = 0; k < 4; k++) e.leak[k] += this.seep; e.main = this.main; e.core = this.core; e.rise = this.rise; return e; },

  step(dt) {
    this.now += dt; const sl = this.slow = this.xT > 0 ? .012 : 1, gd = dt * sl, p = this.ptr, m = this.m, s = this.sim; this.sayT += dt; this.swing = Math.max(0, (this.swing || 0) - dt * 6);
    this.flash *= Math.exp(-dt * 5.5); this.floats = this.floats.filter(f => (f.t += dt) < 1.15);
    for (const w of this.tweens.slice()) { w.t = Math.min(1, w.t + gd / w.d); w.o[w.k] = lerp(w.a, w.b, sm(0, 1, w.t)); if (w.t >= 1) { this.tweens = this.tweens.filter(x => x !== w); w.f && w.f(); } }
    m.slosh = Math.max(0, m.slosh - gd * .22); this.rv += (-m.roll * 5 - this.rv * .9) * gd; m.roll += this.rv * gd * .12; // 船身摇晃，水面跟着斜
    this.machines(gd); this.camera(dt);
    if (this.state !== 'play') { this.dark = 0; if (this.state === 'win') { this.wt += dt; s.d = Math.min(D0 * 1.6, s.d + dt * 60); this.az += dt * .06; for (let k = 0; k < 5; k++) s.lv[k] = Math.max(0, s.lv[k] - dt * .12); if (this.wt > 5.6 && !this.shown) { this.shown = 1; this.ui.result(this.res); } } this.loops(); return; }
    if (this.over) { this.ot += dt; const c = this.why === 'crush'; if (c) this.crush(dt); if (this.ot > (c ? 4.1 : 2.4) && !this.shown) { this.shown = 1; this.ui.fail(); } this.loops(); return; }
    // 看穿：时间停住，一动手就接着走
    if (this.xT > 0) { p.t += dt; this.xT -= dt; if ((this.hb = (this.hb || 0) - dt) < 0) { this.hb = .85; A.tn(54, .16, .5, 'sine', 32); } if (this.xT <= 0) { this.xT = 1; this.open(); } this.loops(); return; }
    this.time += gd; this.fastT = Math.max(0, this.fastT - dt);
    if (this.gauge >= 1 && !this.full && this.sayT > 2.4 && !this.gt && this.open_().filter(f => f.fx).length > 1) { this.full = 1; this.say(`分不清先后就用“看穿”，${p.touch ? this.wide && this.lefty ? '点左下角' : '点右下角' : '按空格'}。时间停住，病根、剩多少秒、先救哪个，都会标出来。`, 'alert'); }
    // 流程脚本：产出数字就等几秒，产出函数就等到它为真
    while (!this.wait || this.wait(gd)) { const r = this.run.next(); if (r.done) { this.wait = () => false; break; } if (typeof r.value === 'number') { let t = r.value; this.wait = d => (t -= d) <= 0; } else this.wait = r.value; break; }
    if (this.state !== 'play') return;
    for (const f of this.faults.slice()) f.upd(gd); const n0 = this.faults.length; this.faults = this.faults.filter(f => !f.dead); if (n0 !== this.faults.length) { this.plan = null; this.ui.tickets(this.faults); }
    const e = this.e = this.gather(), pw = s.power, d0 = s.d; s.step(gd, e); this.chain(gd, pw, d0);
    this.dark = damp(this.dark, s.power ? 0 : 1, s.power ? 4 : 14, dt); this.low = Math.min(this.low, s.d);
    // 按住类手势
    p.t += dt; this.spray = 0; this.grips(dt); if (this.spr && grip.t) this.cool(gd, dt); if (this.held && this.held.hold && grip.touch) this.held.hold(gd, this.vp.x, this.vp.y, dt);
    for (const f of this.faults) if (f.view === this.view && !f.done) f.idle += dt;
    this.think(gd); if (s.d <= 0 || s.o2 <= 0) this.lose(s.d <= 0 ? 'crush' : 'air');
    if (s.d < 300 && !this.warned && !this.rise) { this.warned = 1; this.say('离压溃深度不到三百米。', 'panic'); A.alarm(); } if (s.d > 420) this.warned = 0;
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
  chain(gd, pw, d0) {
    const s = this.sim, e = this.e; if (d0 > s.d) { const W = s.lv.reduce((a, v, k) => a + v * COMPS[k].vol, 0); this.loss.water = (this.loss.water || 0) + W * TUNE.weight * gd; if (!s.motorEff) this.loss.motor = (this.loss.motor || 0) + TUNE.thrust * gd; if (e.core) this.loss.core = (this.loss.core || 0) + TUNE.core * gd; }
    if (pw && !s.power && !this.main) { A.blackout(); this.flash = .25; if (s.lv[ELEC] >= LINE && !s.sealed[ELEC]) this.say('配电舱淹过设备线，短路，全船停电。', 'panic'); }
    if (!pw && s.power) { A.lamp(true); }
    for (let k = 0; k < 5; k++) { const u = s.lv[k] >= LINE; if (u && !this.wet[k]) { this.wet[k] = 1; if (k !== ELEC && !s.sealed[k]) this.say(['', '气舱淹过设备线，吸收罐停了，氧气掉得更快。', '推进舱淹过设备线，电机停转。', '泵舱淹过设备线，主泵只剩三成多。', '载人球淹过设备线，这里不能封。'][k], 'panic'); } if (!u && this.wet[k] && s.lv[k] < LINE - .06) { this.wet[k] = 0; if (k === ELEC && !s.sealed[k] && this.spawn('Fuse', 'wet') === false) this.wet[k] = 1; } }
    if (!this.hard && this.sayT > 6) for (const [a, b, ty] of L.links) for (const [x, y] of ty === 'v' ? [[a, b]] : [[a, b], [b, a]]) if (s.lv[y] > .16 && s.net[y] > .008 && e.leak[y] < .012 && s.lv[x] > SILL && !this.known['from' + y]) { this.known['from' + y] = 1; this.say(`${NAME[y]}没有漏点，水是从${NAME[x]}漫过来的。`, 'alert'); return; }
  },
  spawn(name, why) { if (this.faults.some(f => f.constructor.name === name && !f.done)) return; if (!this.hard && this.open_().length >= 3) return false; this.add(make(name, why)); }, // 标准工况同时最多坏三处，满了就等修好一处再来
  // 往后推演：每帧算一处，算完一轮再从头来
  think(gd) {
    if ((this.planT -= gd) <= 0 || !this.plan) { this.planT = .6; const L = this.open_().filter(f => f.fx); this.plan = { base: ahead(this.sim, this.gather()), q: L.slice() }; }
    const f = this.plan.q.pop(); if (f) f.save = Math.max(.1, this.plan.base.loss - ahead(this.sim, this.gather(f)).loss);
  },
  forecast() { const L = this.open_().filter(f => f.fx), b = ahead(this.sim, this.gather()); this.plan = { base: b, q: [] }; for (const f of L) f.save = Math.max(.1, b.loss - ahead(this.sim, this.gather(f)).loss); },
  gain(f) { return (f.save || .1) / (f.fix || 3); }, // 每花一秒能少掉多少，越大越该先救

  lose(why) { this.over = true; this.why = why; this.ot = 0; this.shown = 0; this.cancel(); this.ui.mood('panic'); this.ui.app.classList.add('lost'); if (this.xT > 0 || this.boat.xr) this.boat.xray(false); this.xT = 0; this.view !== 'all' && this.go('all', .5); if (why === 'crush') { this.im = [0, 0, 0, 0, 0, 0]; const v = this.sim.lv; this.ord = [0, 1, 2, 3].sort((a, b) => v[a] - v[b]).concat(4).map((k, i) => [k, [.55, 1.0, 1.35, 1.65, 2.5][i]]); A.quiet(); A.groan(1.6); this.shake = 10; } else { A.quiet(); A.blackout(); A.breath(1, 1); } },
  // 压溃：耐压球一个接一个内爆，空的先塌（里外压差最大），载人球撑到最后
  crush(dt) {
    const s = this.sim; while (this.ord.length && this.ot > this.ord[0][1]) { const k = this.ord.shift()[0], c = COMPS[k], last = k === 4, p = V(c.c[0], c.c[1], .3); this.im[k] = 1; if (last) this.im[5] = 1; this.flash = last ? .9 : .5; this.shake = last ? 34 : 22; this.rv += (k % 2 ? 1 : -1) * (last ? 1.6 : .8); this.boat.implode(k); this.fx.implode(p, c.ri, last ? 90 : 46); last ? A.crush() : A.bang(this.im.filter(Boolean).length); }
    for (let k = 0; k < 5; k++) s.lv[k] = Math.min(1, s.lv[k] + dt * (this.im[k] ? 5 : .04)); if (this.im[4]) { s.vs = damp(s.vs, 9, 1.2, dt); this.dark = damp(this.dark, 1, 4, dt); } this.shake = Math.max(this.shake, this.im[4] ? 0 : 5);
  },
  win() {
    this.cancel(); this.boat.xray(false); this.xT = this.fastT = 0; this.state = 'win'; this.wt = 0; this.shown = 0; A.win(); this.go('all', 2.8); let a = 0, b = 0; this.qs.forEach(([q, w]) => { a += [0, .35, .65, .88, 1][q] * w; b += w; }); a = b ? a / b : 0; const s = this.sim, lost = s.sealed.filter(Boolean).length;
    const v = a * .62 + clamp(s.d / (D0 * (this.hard ? .45 : .7))) * .30 + (1 - lost / 2) * .08; this.score += Math.round(s.d) * 4 + (3 - Math.min(3, lost)) * 300; this.res = { rank: v >= .92 ? 'S' : v >= .80 ? 'A' : v >= .64 ? 'B' : 'C', v, low: this.low, lost, o2: s.o2, time: this.time, tally: this.tally, maxC: this.maxC, score: this.score }; this.ui.win();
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
  drop() { this.held = this.weld = null; if (grip.on) grip.broke(grip.mode === 'trace' ? .5 : .25); }, cancel() { this.free(); this.ptr.down = false; }, // drop 是故障自己说“这一下断了”，工具还咬着

  // ---- 指针 ----
  down(x, y) {
    const p = this.ptr, on = grip.t; Object.assign(p, { x, y, down: true, t: 0, mv: 0, seen: true, nav: false, orb: false, bit: false }); if (this.state !== 'play' || this.over || this.paused) return; this.fz = p.touch ? 1.3 : 1; if (this.xT > 0 && this.ui.mark(x, y) != null) { p.nav = true; return; } // 看穿时牌盖在机器上面，点牌就是去那个舱
    grip.down(x, y, !on); if (on || this.ct < .6 || this.endT) return; // 已经咬住：这一下就是手上的动作
    const b = this.near(x, y); if (b) { p.bit = true; this.touch(b); if (grip.t) grip.wait = true; } else { p.nav = true; p.orb = !this.cur; }
  },
  move(x, y) {
    const p = this.ptr, dx = x - p.x, dy = y - p.y; p.x = x; p.y = y; p.seen = true; if (!p.down) return; p.mv += hyp(dx, dy); grip.move(x, y); if (this.state === 'play' && p.orb && p.mv > 8 && !this.over && !this.cur) { this.az = clamp(this.az - dx / this.w * 2.4, -.95, .95); this.el = clamp(this.el - dy / this.h * 1.5, -.55, .55); }
  },
  up() {
    const p = this.ptr, m = grip.mode, tap = grip.up(); if (!p.down) return; p.down = false; if (this.state !== 'play' || this.over || this.paused || p.bit) return;
    if (m) { const b = tap && m !== 'tap' && grip.t && this.near(p.x, p.y, grip.t); if (b) this.touch(b); return; } // 点一下别的坏处，就换过去；敲的时候点哪都是敲
    if (p.nav && p.mv <= 10 && p.t <= .35) this.tap(p.x, p.y);
  },
  tap(x, y) {
    const mk = this.ui.mark(x, y); if (mk != null) { this.go(mk); return; } if (this.cur) { this.go(this.view); return; } if (this.view === 'spool') return; const c = this.scr(CORE); if (this.coreOpen && hyp(x - c.x, y - c.y) < c.k * .62) { if (this.view !== 'core') this.go('core'); return; }
    let b = -1, bd = 1e9; COMPS.forEach((o, k) => { const q = this.scr(V(o.c[0], o.c[1], .2)), d = hyp(x - q.x, y - q.y) - q.k * o.r; if (d < 14 && d < bd) { bd = d; b = k; } }); if (b >= 0 && b !== this.view) this.go(b);
  },
  back() { if (this.state !== 'play' || this.over) return; if (this.view === 'spool') { if (this.cur) this.go('spool'); return; } if (this.view !== 'all') this.go('all'); },
  side(d) { if (this.state !== 'play' || this.view === 'spool') return; const ord = [0, 1, 4, 3, 2], i = ord.indexOf(this.view); this.go(i < 0 ? (d > 0 ? 0 : 2) : ord[mod(i + d, 5)], .55); },

  // ---- 看穿 ----
  focus() { if (this.state !== 'play' || this.over || this.paused) return; if (this.xT > 0) { this.open(); return; } if (this.gauge < 1) { A.wrong(); this.say('“看穿”还没攒满。每一下越到位，攒得越快。'); return; } this.cur ? this.go(this.view) : this.cancel(); this.gauge = 0; this.fastT = 0; this.xT = EYE; this.used++; this.flash = .4; this.forecast(); this.boat.xray(true, this.open_().map(f => f.part && f.part())); A.focus(); if (this.port) this.ui.say('时间停住，看清楚再动手。'); else if (this.h >= 480) this.ui.toast('时间停住，看清楚再动手'); },
  open() { if (!(this.xT > 0)) return; this.xT = 0; this.fastT = FAST; this.boat.xray(false); this.flash = .3; A.unfocus(); this.ui.toast('手上更快，持续 8 秒'); },

  // ---- 提示 ----
  lead() { // 一次只管一处：咬着的那处，不然就是这个舱里最该先修的
    if (this.hard || this.xT > 0 || this.over || this.endT) return null; if (this.cur) return this.cur.wheel || this.cur.done ? null : this.cur; if (this.ct < .8 || this.gt && !this.gt.shut) return null; /* 给着封舱按钮时，修法先不出 */ const L = this.faults.filter(f => !f.done && f.view === this.view && !this.locked(f)); if (!L.length) return null;
    return L.every(f => f.bolt) ? this.bolt(L) : L.find(f => f.touched) || L.reduce((a, f) => this.gain(f) > this.gain(a) ? f : a);
  },
  hint() { const f = this.lead(); if (!f || grip.t && this.tool === CO && f.need() !== CO && !(f.ft > 0)) return null; const h = f.hint(), k = f.constructor.name + h[1]; f.hs = f.hs || {}; if (!f.hs[k]) { this.seen[k] = (this.seen[k] || 0) + 1; f.hs[k] = this.seen[k]; } return h[0] !== this.tool || f.hs[k] < 3 || f.idle > 3 ? { f, tool: h[0], text: h[1] } : null; }, // 前两次直接给，之后停手三秒再给
  where(f) { if (f.view === 'core' || f.view === 'spool') return CORE.clone(); const c = COMPS[f.view]; return V(c.c[0], c.c[1], .3); },
  told(f) { return !this.hard && f.t > (this.nth < 2 ? 2 : 5); }, // 这处故障的位置能不能说破
  // 该不该给封舱按钮、给哪个舱的：快保不住的那个（正看着别的舱、那里又有东西要修时不打岔），或者眼前已经封掉的那个。给了就至少留两秒，免得手指点下去时它跑了
  gate() {
    if (this.hard || this.cur || this.over || this.xT > 0 || this.view === 'spool' || this.view === 'core') return this.gt = null; const free = this.view === 'all' || !this.faults.some(f => !f.done && f.view === this.view && !this.locked(f)), W = this.wheels.filter(w => free || this.view === w.k), o = this.gt, w = W.filter(w => !w.shut && this.lost(w.k) && this.holes(w.k) > 1).sort((a, b) => this.sim.lv[b.k] - this.sim.lv[a.k])[0];
    if (o && W.includes(o.w) && o.w.shut === o.shut && this.now - o.t < 2 && (o.shut || this.holes(o.w.k) > 1)) { if (o.w === w) o.t = this.now; return o; } const q = w || W.find(w => w.shut && w.k === this.view); return this.gt = q ? { w: q, shut: q.shut, t: this.now } : null;
  },
  holes(k) { return this.faults.filter(f => f.flow && !f.done && f.view === k).length; }, // 这个舱还有几处在漏。只剩一处就先修，不提封舱
  // 某个舱是不是快保不住了：漏得比抽得快，而且十二秒内要漫出去
  lost(k) { const s = this.sim, b = this.plan && this.plan.base; return !s.sealed[k] && k !== CREW && this.e.leak[k] * s.press > .062 && b && (s.lv[k] >= SILL || (b.sill[k] || 99) < 12); },
};
