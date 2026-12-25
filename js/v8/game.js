// V8 的规则：镜头、手势、松油、看穿、每帧推进。故障在 faults.js，流程在 mission.js，数值在 sim.js
import { THREE, V, TAU, clamp, lerp, rnd, sm, damp } from '../kit.js';
import { S as A } from './audio.js';
import L from './layout.js';
import { Sim, D0, HOT, LAP, TUNE, blank, ahead } from './sim.js';
import { mission, make } from './mission.js';
import { grip, spec, close, size, buzz } from './bite.js';
import { BK, FACE, DOWN } from './space.js';
export { BK };

const hyp = Math.hypot, FOV = 36, TN = Math.tan(FOV / 2 * Math.PI / 180), LOW = 12.64;
export const EYE = 6, FAST = 10;
export const D2 = (a, x, y) => hyp(x - a.x, y - a.y);
export const quick = () => (G.fastT > 0 ? 1.7 : 1) * (1 + .3 * clamp((.80 - G.sim.rpm) / .25)); // 转速低的时候手上的活好干

export const G = {
  state: 'menu', now: 0, tt: 0, faults: [], view: 'menu', ct: 1, az: 0, el: 0, sim: new Sim(false), e: blank(), hard: false,
  flash: 0, flashT: 0, shake: 0, xT: 0, fastT: 0, gauge: .7, tweens: [], known: {}, sayT: 9, slow: 1, spray: 0, vp: { x: 0, y: 0 }, cur: null, held: null, weld: null, fl: 1, bk: null, w: 1, h: 1, mr: 1,
  get tool() { return this.hud.tool; }, get fz() { return this.hud.touch ? 1.3 : 1; },
  m: { ang: 0, cyc: 0, mark: 0, fan: 0, belt: 0, road: 0, lever: 0, open: 0, nut0: 0, nut1: 0, slack: 0, lean: 0 }, // 车上会动的东西

  // ---- 坐标 ----
  scr(v) { const p = v.clone().project(this.cam), d = -v.clone().applyMatrix4(this.cam.matrixWorldInverse).z; return { x: (p.x * .5 + .5) * this.w, y: (.5 - p.y * .5) * this.h, d, k: this.h / 2 / TN / Math.max(.1, d) }; },
  wld(x, y, D) { const q = V(x / this.w * 2 - 1, 1 - y / this.h * 2, .5).unproject(this.cam).sub(this.cam.position).normalize(), f = V(0, 0, -1).applyQuaternion(this.cam.quaternion); return q.multiplyScalar(D / Math.max(.2, q.dot(f))).add(this.cam.position); },

  // ---- 镜头：一堆点从某个方向看过去，刚好放进屏幕上的一块地方 ----
  frame(P, n, B) { // P 点，n 朝向镜头的方向，B {l r t b}。返回机位和画面要平移多少
    const f = n.clone().normalize(), r = V(0, 1, 0).cross(f).normalize(), u = f.clone().cross(r), F = this.h / 2 / TN, C = P.reduce((a, p) => a.add(p), V()).multiplyScalar(1 / P.length), Q = P.map(p => { const o = p.clone().sub(C); return [o.dot(r), o.dot(u), o.dot(f)]; });
    const box = d => { let l = 1e9, R = -1e9, t = -1e9, b = 1e9; for (const [x, y, z] of Q) { const k = F / Math.max(.3, d - z); l = Math.min(l, x * k); R = Math.max(R, x * k); t = Math.max(t, y * k); b = Math.min(b, y * k); } return { l, r: R, t, b }; }; let a = 1, c = 80; for (let i = 0; i < 30; i++) { const d = (a + c) / 2, q = box(d); q.r - q.l > B.r - B.l || q.t - q.b > B.b - B.t ? a = d : c = d; } const q = box(c);
    return { pos: C.clone().addScaledVector(f, c), look: C, d: c, ox: (B.l + B.r) / 2 - (q.l + q.r) / 2, oy: (B.t + B.b) / 2 + (q.t + q.b) / 2 };
  },
  fitAll(B) { // 全景：在界面让出来的地方里找最大的摆法，没有一处坏的贴着小图、按钮、工具栏
    const r = V(0, 1, 0).cross(FACE).normalize(), u = FACE.clone().cross(r), F = this.h / 2 / TN, Q = this.hud.box.solid, P = this.body.sites, W = this.w; let b = null; const ok = (s, m) => P.every(p => { const o = p.clone().sub(s.look), k = F / (s.d - o.dot(FACE)), x = s.ox + o.dot(r) * k, y = s.oy - o.dot(u) * k; return x > m && x < W - m && y > m && Q.every(q => Math.hypot(Math.max(q.l - x, 0, x - q.r), Math.max(q.t - y, 0, y - q.b)) > m); });
    for (const m of this.h < 330 ? [16, 10, 0] : [24, 18, 10, 0]) { for (let l = 60; l < W * .34; l += W * .02) for (let R = W - 40; R > W * .62; R -= W * .02) for (let t = B.t - 20; t < B.b - 90; t += 8) { const s = this.frame(P, FACE, { l, r: R, t, b: B.b - m + 6 }); if ((!b || s.d < b.d) && ok(s, m)) b = s; } if (b) return b; } return this.frame(P, FACE, B);
  },
  target(v) {
    const id = [v, this.w, this.h, this.hud.box.id, this.state === 'menu'].join(), B = this.hud.box.open; if (!this.shots || this.shots.w !== this.w || this.shots.h !== this.h || this.shots.b !== this.hud.box.id) this.shots = { w: this.w, h: this.h, b: this.hud.box.id }; let s = this.shots[v];
    if (!s) { const w = this.w, h = this.h, p = Math.max(6, h * .035); s = this.shots[v] = v === 'menu' ? this.frame(this.body.hull(), FACE, { l: w * .46 + p, r: w - p, t: p + h * .03, b: h - p }) : v === 'head' ? this.frame([...L.near.flatMap(x => [BK(0, x - .5, L.deck, -.52), BK(0, x + .5, L.deck, .52)])], DOWN, { l: B.l + 6, r: B.r - 6, t: B.t + 6, b: B.b - 6 }) : this.fitAll(B); s.n = v === 'head' ? DOWN : FACE; }
    const n = s.n.clone(); let az = this.az, el = this.el; if (v === 'menu') { az = Math.sin(this.tt * .24) * .10; el = Math.sin(this.tt * .17) * .03; } n.applyAxisAngle(V(0, 1, 0), az * (v === 'head' ? .4 : 1)); n.applyAxisAngle(V(1, 0, 0), el);
    const pos = s.look.clone().addScaledVector(n, s.d); return { pos, q: aim(pos, s.look), d: s.d, x: s.ox, y: s.oy };
  },
  go(v, dur = .6) { if (v === this.view && this.ct >= 1 && !this.cur) return; if (v === this.view && this.cur) dur = .35; this.mark(); this.view = v; this.cd = dur; this.az = this.el = 0; this.cancel(); if (this.state === 'play' && dur > .4) A.whoosh(); },
  mark() { this.from = { pos: this.cam.position.clone(), q: this.quat ? this.quat.clone() : this.cam.quaternion.clone(), x: this.vx, y: this.vy }; this.ct = 0; }, // 镜头从现在的位置出发
  camera(dt) {
    const f = this.cur, t = f ? close(f) : this.target(this.view), c = this.cam; let k = 1; if (this.ct < 1) { this.ct = Math.min(1, this.ct + dt / this.cd); k = f ? 1 - (1 - this.ct) ** 3 : sm(0, 1, this.ct); c.position.lerpVectors(this.from.pos, t.pos, k); c.quaternion.slerpQuaternions(this.from.q, t.q, k); } else { c.position.copy(t.pos); c.quaternion.copy(t.q); } this.quat = c.quaternion.clone();
    this.near = damp(this.near || 0, f ? 1 : 0, 9, dt); const s = this.shake * .0014 / (f ? 2.4 : 1); c.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(-s, s), rnd(-s, s), this.state === 'play' ? this.m.lean * .055 * (1 - this.near) : 0))); this.shake = Math.max(0, this.shake - dt * 14);
    this.vx = this.ct < 1 && this.from.x != null ? lerp(this.from.x, t.x, k) : t.x; this.vy = this.ct < 1 && this.from.y != null ? lerp(this.from.y, t.y, k) : t.y; c.aspect = this.w / this.h; c.fov = FOV; c.setViewOffset(this.w, this.h, this.w / 2 - this.vx, this.h / 2 - this.vy, this.w, this.h); c.updateMatrixWorld(); this.dist = t.d;
  },

  // ---- 过程 ----
  say(s, m = 'calm') { this.sayT = 0; this.hud.say(s, m); A.radio(); if (m === 'panic') A.low(); },
  tween(o, k, to, t, f) { this.tweens = this.tweens.filter(w => w.o !== o || w.k !== k); this.tweens.push({ o, k, a: o[k], b: to, t: 0, d: t, f }); },
  add(f) { this.faults.push(f); f.born && f.born(); this.plan = null; return f; },
  open_() { return this.faults.filter(f => !f.done); },
  fall(m) { this.sim.d = Math.max(0, this.sim.d - m); this.shake = Math.max(this.shake, 5); },
  rate(q, p, o = {}) {
    const w = o.w || 1; this.tally[q]++; this.qs.push([q, w]); this.age++;
    if (q >= 3) { this.combo++; this.maxC = Math.max(this.maxC, this.combo); this.gauge = Math.min(1, this.gauge + (q === 4 ? .085 : .06) * w * (this.hard ? TUNE.hardEye : 1)); } else if (q < 2) { this.combo = 0; this.fall(q ? 2 : 4); }
    this.sim.bank += TUNE.fix[q] * w * (this.hard ? TUNE.hardFix : 1) * lerp(TUNE.near[0], TUNE.near[1], clamp(this.sim.d / D0)) * (this.fastT > 0 ? TUNE.eye : 1); // 修好一处，车往前窜一截
    this.score += [0, 40, 120, 240, 400][q] * w * (1 + Math.min(10, this.combo) * .08) | 0; A.rate(q, this.combo); const v = p.clone(); this.hud.pop(() => this.scr(v), q, q >= 3 ? this.combo : 0);
  },
  note(s, p, q = 1) { const v = p.clone(); this.hud.note(() => this.scr(v), s, q); },

  start(hard) {
    this.hud.start(hard); this.cancel(); this.body.xray(false); this.faults.forEach(f => f.gone && f.gone()); this.fx.a.length = 0;
    Object.assign(this, { state: 'play', hard: !!hard, sim: new Sim(hard), e: blank(), faults: [], tweens: [], flash: 0, shake: 0, gauge: .7, xT: 0, fastT: 0, known: {}, full: 0, combo: 0, maxC: 0, score: 0, qs: [], tally: [0, 0, 0, 0, 0], time: 0, age: 0, over: false, paused: false, wait: null, sayT: 9, held: null, weld: null, cur: null, was: null, bk: null, fl: 1, endT: 0, gt: null, used: 0, low: D0, warned: 0, shown: 0, plan: null, planT: 0, headOpen: false, done: false, told: 0 });
    Object.assign(this.m, { lever: 0, open: 0, nut0: 0, nut1: 0, slack: 0 }); this.body.reset(); this.run = mission(); this.view = 'menu'; this.ct = 1; this.go('all', 1.5);
  },
  menu(ease) { this.start(false); this.hud.stop(); this.state = 'menu'; this.run = null; this.tt = 0; if (ease) this.go('menu', 1.1); else { this.view = 'menu'; this.ct = 1; } A.quiet(); },
  // ---- 咬住：点中一处，镜头推近，工具飞过去；松开之前，手在屏幕哪里动都算数 ----
  fits(f, k = this.tool) { return f.need() === k; },
  aim(f) { if (this.cur === f && !this.endT) return; const far = f.view !== this.view; this.free(); this.mark(); this.cd = far ? .6 : .32; this.far = far; this.cur = f; if (far) { this.view = f.view; this.az = this.el = 0; A.whoosh(); } },
  bite(f) { grip.take(f, spec(f, this.tool)); if (grip.mode === 'turn' && !this.relay) grip.ang = .55; this.fl = this.far ? -1.4 : 0; this.far = false; f.idle = 0; },
  snap() { const f = grip.t; f.bt = this.now; A.bite(); buzz(18); },
  bounce(f) { const n = f.no = (f.no || 0) + 1; this.bk = { f, t: 0 }; A.wrong(); if (n < 2 && !this.hard) return; f.bad++; this.combo = 0; this.fall(1.5); }, // 标准里头一回算“先点零件再挑工具”，不罚
  free() { grip.free(); this.held = this.weld = this.cur = null; this.relay = false; this.endT = 0; },
  // 同类连着的几处（缸盖两头的快拆、两截断气门）：修完一处自动咬下一处
  after(f) { if (this.over) return null; const L = this.faults.filter(x => !x.done && x.constructor === f.constructor && x.boss && f.boss && x.view === f.view); return L[0] || null; },
  grips(dt) {
    this.hud.step(dt); if (this.fl < 1 && grip.t) { this.fl = Math.min(1, this.fl + dt / .17); if (this.fl >= 1) this.snap(); } if (this.bk && (this.bk.t += dt) > .42) this.bk = null;
    const f = this.cur; if (!f) return; if (this.endT > 0) { if ((this.endT -= dt) <= 0) { this.endT = 0; this.go(this.view); } return; }
    if (f.done) { const n = this.after(f); if (n && this.fits(n)) { const a = grip.ang; grip.t = grip.v = null; this.cur = null; this.aim(n); this.cd = .30; this.relay = true; this.bite(n); grip.ang = a; buzz(24); } else { grip.free(); this.held = this.weld = null; buzz(24); this.endT = .42; } return; } // 停一下，看清楚修好了再退回去
    if (grip.t && !this.fits(f)) { grip.free(); this.held = this.weld = null; } // 这一步做完，下一步要换别的工具：镜头不动，等着
  },
  press(f, x, y) { this.vp = { x, y }; f.idle = 0; f.touched = 1; if (f.down(x, y) === false || f.done) return false; this.held = f; return true; },
  drag(f, x, y) { this.vp = { x, y }; if (this.held !== f) return; f.move && f.move(x, y); },
  lift(f) { const h = this.held === f; this.held = this.weld = null; if (h && f.up) f.up(); },
  find(x, y) { // 点到哪一处：最近的算，差五十六像素以内都算
    let b = null, bd = 1e9; const lim = grip.t ? 40 : this.hud.REACH; for (const f of this.faults) { if (f.done || f.view !== this.view) continue; const s = this.scr(f.a()); let d = hyp(s.x - x, s.y - y); if (f.L) for (let j = Math.floor(f.i); j < f.L.length; j += 4) { const q = this.scr(f.L[j]); d = Math.min(d, hyp(q.x - x, q.y - y)); } if (d > Math.max(lim, size(f) * s.k + 24)) continue; d -= this.fits(f) ? 14 : 0; if (d < bd) { bd = d; b = f; } } return b;
  },
  // 新坏的一处要离已经坏的远一点，手指才点得开。算的是在最矮的手机（750×270）全景里差多少像素，别的屏幕只会更宽
  gap(a, b) { const r = V(0, 1, 0).cross(FACE).normalize(), u = FACE.clone().cross(r), C = this.mid ||= this.body.sites.reduce((a, p) => a.add(p), V()).multiplyScalar(1 / this.body.sites.length), q = p => { const o = p.clone().sub(C), k = 135 / TN / (LOW - o.dot(FACE)); return [o.dot(r) * k, o.dot(u) * k]; }, A = q(a), B = q(b); return hyp(A[0] - B[0], A[1] - B[1]); },
  apart(f) { const P = [f.a(), ...(f.L ? [f.L[0], f.L[f.L.length - 1]] : [])]; return Math.min(999, ...this.open_().filter(x => x.view === 'all').flatMap(x => P.map(p => this.gap(p, x.a())))); },

  gather(skip) { const e = blank(); e.cut = this.m.lever > .5; for (const f of this.faults) if (!f.done && f !== skip && f.fx) f.fx(e); return e; },

  step(dt) {
    this.now += dt; const sl = this.slow = this.xT > 0 ? .012 : 1, gd = dt * sl, m = this.m, s = this.sim; this.sayT += dt; this.flashT = Math.max(0, this.flashT - dt * 5); this.flash *= Math.exp(-dt * 5.5);
    for (const w of this.tweens.slice()) { w.t = Math.min(1, w.t + gd / w.d); w.o[w.k] = lerp(w.a, w.b, sm(0, 1, w.t)); if (w.t >= 1) { this.tweens = this.tweens.filter(x => x !== w); w.f && w.f(); } }
    this.machines(gd); this.camera(dt); this.spray = 0;
    if (this.state !== 'play') { this.tt += dt; if (this.state === 'win') { this.wt += dt; s.step(gd, blank()); s.T = Math.min(s.T, .7); s.d = Math.min(D0 * 1.6, s.d + dt * 6); this.az = Math.sin(this.wt * .25) * .25; if (this.wt > 4.6 && !this.shown) { this.shown = 1; this.ui.result(this.res); } } else s.s = (s.s + dt) % LAP; this.loops(); return; }
    if (this.over) { this.ot += dt; if (this.ot > 2.7 && !this.shown) { this.shown = 1; this.ui.fail(); } this.loops(); return; }
    if (this.xT > 0) { this.hud.step(dt); this.xT -= dt; if ((this.hb = (this.hb || 0) - dt) < 0) { this.hb = .85; A.tn(54, .16, .5, 'sine', 32); } if (this.xT <= 0) { this.xT = 1; this.open(); } this.loops(); return; } // 看穿：时间停住，一动手就接着走
    this.time += gd; this.fastT = Math.max(0, this.fastT - dt); s.age = Math.min(1, this.age / 24);
    if (this.gauge >= 1 && !this.full && this.sayT > 2.4 && this.open_().filter(f => f.fx).length > 1) { this.full = 1; this.say('分不清先救哪个，就点看穿。', 'alert'); }
    while (!this.wait || this.wait(gd)) { const r = this.run.next(); if (r.done) { this.wait = () => false; break; } if (typeof r.value === 'number') { let t = r.value; this.wait = d => (t -= d) <= 0; } else this.wait = r.value; break; } // 产出数字就等几秒，产出函数就等到它为真
    if (this.state !== 'play') return;
    for (const f of this.faults.slice()) f.upd(gd); const n0 = this.faults.length; this.faults = this.faults.filter(f => !f.dead); if (n0 !== this.faults.length) this.plan = null;
    s.step(gd, this.e = this.gather()); if (s.ev) this.heat(s.ev); this.low = Math.min(this.low, s.d);
    this.grips(dt); if (this.held && this.held.hold && grip.touch) this.held.hold(gd, this.vp.x, this.vp.y, dt); this.think(gd); if (s.d <= 0) { this.lose(); return; }
    if (!this.hard && s.T > HOT + .04 && !this.known.lift && this.ease() && this.sayT > 1.5 && !this.cur) { this.known.lift = 1; this.say('水温高了。等进弯，点松油。', 'alert'); }
    if (s.d < 25 && !this.warned) { this.warned = 1; this.say('后车贴上来了！', 'panic'); A.alarm(); } if (s.d > 40) this.warned = 0; this.loops(dt);
  },
  // 过热的后果：攒够了再坏一处；到顶就开锅，自己断油
  heat(ev) { if (ev === 'boil') { this.shake = 16; this.flash = .2; A.boil(); this.say('开锅了，发动机断油！', 'panic'); this.spawn('Cap'); } else { A.burst(); this.shake = 8; this.spawn('Hot'); } },
  spawn(name) { if (this.faults.some(f => f.constructor.name === name && !f.done) || !this.hard && this.open_().length >= 3 || this.done) return false; return !!make(name); }, // 标准同时最多坏三处

  // 曲轴、皮带、路面，以及每个缸点火的那一响
  // o 是演示用的：自己定转速、哪几个缸不响、车速；返回这一帧点了哪几个缸
  machines(gd, o = {}) {
    const m = this.m, s = this.sim, play = this.state === 'play' || this.state === 'win', rp = play ? s.rpm : .72, rps = o.rps ?? (.34 + 1.10 * rp) * (1 - m.open * .42), hit = []; this.mr = .28 + .78 * rp; const c0 = m.cyc; m.ang = (m.ang + rps * TAU * gd) % (TAU * 2); m.cyc += rps / 2 * gd; m.mark += this.mr * gd; m.fan += rps * 9 * gd; m.belt += rps * gd * (1 - m.slack * .55); m.road += (o.v ?? 5 + 15 * (play ? lerp(1, .55, s.bend) : .7)) * gd * (this.over ? .4 : 1);
    m.lean = damp(m.lean, play ? s.bend * (Math.floor(s.lap * 3 + s.s / 13) % 2 ? 1 : -1) : 0, 3, gd); const e = this.e, dead = o.dead || new Set(play ? this.faults.filter(f => !f.done && f.cyl).map(f => f.cyl()) : []); if (play && m.lever > .5) for (let k = 0; k < 4; k++) dead.add(k); this.deadset = dead; A.mask = 0; dead.forEach(k => A.mask |= 1 << k);
    for (let j = 0; j < 8; j++) if (Math.floor(c0 - (j + .5) / 8) !== Math.floor(m.cyc - (j + .5) / 8)) { const k = L.order[j], off = dead.has(k) || play && s.thr < .12; hit.push(k); this.body.fire(k, off ? 0 : .35 + .65 * (o.thr ?? (play ? s.thr : .8))); if (!this.over && this.state !== 'done') off ? A.gap(k) : A.pot(k, play ? .35 + .65 * s.thr : .5, this.slow); if (play && !this.over) { if (e.pow < .9 && Math.random() < .6) A.ping(); if (!off && L.shard.includes(k) && this.faults.some(f => f.off === true && !f.done)) A.thud(k === L.shard[0] ? .9 : .6); } }
    if (Math.floor(c0 * 4) !== Math.floor(m.cyc * 4) && play && !this.over) A.step(this.sn = (this.sn || 0) + 1, clamp((this.open_().length ? .9 : .4) + (1 - s.d / D0) * 1.2, 0, 2.2), false);
    return hit;
  },
  ease() { return this.sim.ease(this.e); },
  // 松油：水温过六成才出现，点一下松一个弯，再点一下提前踩回去
  gas() { const s = this.sim; if (this.over || this.xT > 0 || this.done) return null; if (s.lift) return '踩油'; if (!this.ease()) { this.gt = 0; return null; } if (s.T > HOT) this.gt = this.now; return this.now - (this.gt || -9) < 1.5 ? '松油' : null; },
  pedal() { const s = this.sim; if (s.lift) { s.setLift(false); A.pedal(1); } else if (this.ease()) { s.setLift(true); A.pedal(0); } buzz(14); this.plan = null; },
  // 往后推演：每帧算一处，算完一轮再从头来
  think(gd) { if ((this.planT -= gd) <= 0 || !this.plan) { this.planT = .6; const L = this.open_().filter(f => f.fx); this.plan = { base: ahead(this.sim, this.gather()), q: L.slice() }; } const f = this.plan.q.pop(); if (f) f.save = this.saves(f, this.plan.base); },
  saves(f, b) { if (f.boss) return f.off ? 3 : 14; return Math.max(.1, b.loss - ahead(this.sim, this.gather(f)).loss + (f.dry ? 5 : 0) + (f.constructor.name === 'Spring' ? clamp((this.sim.T - .5) * 24, 1, 14) : 0)); }, // 链条的坏处在跳齿以后，弹簧的坏处看水温
  forecast() { const b = ahead(this.sim, this.gather()); this.plan = { base: b, q: [] }; for (const f of this.open_().filter(f => f.fx)) f.save = this.saves(f, b); },
  gain(f) { return (f.save || .1) / (f.fix || 3); }, // 每花一秒能少掉多少，越大越该先救

  lose() { this.over = true; this.ot = 0; this.shown = 0; this.cancel(); this.hud.mood('panic'); this.ui.lost(true); if (this.body.xr) this.body.xray(false); this.xT = 0; this.go('all', .5); A.quiet(); A.pass(); },
  win() {
    this.cancel(); this.body.xray(false); this.xT = this.fastT = 0; this.state = 'win'; this.wt = 0; this.shown = 0; A.win(); this.flash = .5; this.go('all', 2.2); let a = 0, b = 0; this.qs.forEach(([q, w]) => { a += [0, .35, .65, .88, 1][q] * w; b += w; }); a = b ? a / b : 0; const s = this.sim;
    const v = a * .62 + clamp(s.d / (D0 * (this.hard ? .5 : .85))) * .30 + (1 - Math.min(2, s.boils) / 2) * .08; this.score += Math.round(s.d) * 40 + (2 - Math.min(2, s.boils)) * 400; this.res = { rank: v >= .92 ? 'S' : v >= .80 ? 'A' : v >= .64 ? 'B' : 'C', v, low: this.low, boils: s.boils, lifts: s.lifts, time: this.time, tally: this.tally, maxC: this.maxC, score: this.score }; this.ui.win(); this.hud.over();
  },

  // ---- 声音跟着状态走 ----
  loops() {
    const s = this.sim, live = (this.state === 'play' || this.state === 'win') && !this.over && !this.paused, all = ['wind', 'jet', 'steam', 'fire', 'spray', 'glue', 'oil', 'belt', 'chain', 'tyre']; if (this.xT > 0 || !live) { for (const k of all) A.loop(k, 0); A.rival(this.over && this.ot < 1 ? 1 : 0, 0); A.roar(this.state === 'menu' || this.over ? 0 : .3, .5); return; }
    const F = this.open_(), has = n => F.some(f => f.constructor.name === n), near = f => this.cur === f ? 1 : .5; A.loop('wind', .3 + .4 * s.rpm); A.loop('jet', clamp(F.filter(f => f.jet && !f.steam).reduce((a, f) => a + near(f) * (f.p != null ? 1 - f.p * .8 : 1), 0))); A.loop('steam', clamp((s.T - .8) * 3 + (has('Cap') ? .6 : 0))); A.loop('fire', has('Header') ? .8 : 0); A.loop('spray', this.spray ? 1 : 0); A.loop('glue', this.weld ? 1 : 0); A.loop('oil', this.held && this.held.ok ? .8 : 0);
    A.loop('belt', this.m.slack * (.5 + .5 * s.rpm), 900 + 900 * s.rpm); A.loop('chain', F.some(f => f.dry) ? .8 : 0); A.loop('tyre', s.bend * .35); A.roar(this.sim.thr, s.rpm); A.rival(clamp(1 - s.d / 70) ** 1.5, s.rpm);
  },
  drop() { this.held = this.weld = null; if (grip.on) grip.broke(grip.mode === 'trace' ? .5 : .25); }, cancel() { this.free(); this.hud.cancel(); }, // drop 是故障自己说“这一下断了”，工具还咬着

  // ---- 点按规则要问的事，规则本身在 ../hud.js ----
  host: {
    live: () => G.state === 'play' && !G.over && !G.paused, ready: () => G.ct >= .6 && !(G.endT > 0), find: (x, y) => G.find(x, y), need: f => f.need(), wrong: (f, k) => k < 0 || G.bounce(f),
    bite(f) { G.open(); G.aim(f); G.bite(f); }, loose(stay) { if (!stay) { G.go(G.view); return; } grip.free(); G.held = G.weld = null; G.relay = false; },
    home() { if (G.view === 'head') { G.go(G.cur ? 'head' : 'all'); } else if (G.cur) G.go('all'); }, see(f) { G.open(); G.go(f.view); },
    at(x, y) { if (G.view !== 'all' || G.cur || !G.headOpen) return false; const c = G.scr(BK(0, 0, L.deck, 0)); if (Math.abs(x - c.x) < c.k * 2.2 && Math.abs(y - c.y) < c.k * .8) { G.go('head'); return true; } return false; }, // 缸盖开着时，点那一排就靠近
    orbit(dx, dy) { if (G.cur) return; G.az = clamp(G.az - dx / G.w * 2, -.5, .5); G.el = clamp(G.el - dy / G.h * 1.2, -.25, .35); }, dial() { G.host.home(); }, sight: () => G.focus(), act: () => G.pedal(),
    picked: () => A.sel(), hold(on) { G.paused = on; if (on) A.quiet(); }, sound: m => A.setMute(m), voice: (s, m) => A.voice && A.voice(s, m), key(c) { if (c === 'KeyF' && G.gas()) G.pedal(); }, again: () => G.start(G.hard), quit: () => G.ui.quit(),
  },
  // ---- 看穿 ----
  focus() { if (this.xT > 0 || this.gauge < 1) return; this.cancel(); this.go('all', .45); this.gauge = 0; this.fastT = 0; this.xT = EYE; this.used++; this.flash = .3; this.forecast(); this.body.xray(true, this.open_().map(f => f.part && f.part())); A.focus(); },
  open() { if (!(this.xT > 0)) return; this.xT = 0; this.fastT = FAST; this.body.xray(false); this.flash = .2; A.unfocus(); },
  // ---- 提示 ----
  lead() { if (this.over || this.endT > 0) return null; if (this.cur) return this.cur.done ? null : this.cur; const L = this.shown_(); return L.length ? L.reduce((a, f) => this.gain(f) > this.gain(a) ? f : a) : null; }, // 一次只管一处
  shown_() { return this.faults.filter(f => !f.done && f.t > .5 && f.view === this.view); }, // 画面里看得到的坏处
};
const aim = (p, l) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(p, l, V(0, 1, 0)));
