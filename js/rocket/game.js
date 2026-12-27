// 火箭发动机的规则：镜头、咬住、降温省油、关火点火、递零件、找到铜圈、每帧推进。故障在 faults.js，哪一段出哪件事在 flight.js，喊话在 mission.js，数值在 sim.js
import { THREE, V, TAU, clamp, lerp, rnd, sm, damp } from '../kit.js';
import { why } from '../hud.js';
import { S as A } from './audio.js';
import L from './layout.js';
import { Sim, F0, RED, TUNE, START, MAX, blank } from './sim.js';
import * as F from './faults.js';
import { flight, runner } from './flight.js';
import { opening, on as event, cry } from './mission.js';
import { grip, close, size, buzz, flat, PUMP } from './bite.js';
import { wire, fits, begin, offer, takePart, givePart, shots, far, lit, HALT } from '../chain.js';
import { TO, LN, XR, PU } from './tools.js';

const hyp = Math.hypot, FOV = 36, TN = Math.tan(FOV / 2 * Math.PI / 180), SHOTS = 2;
const PR = { Leak: 7, Ice: 5, Seam: 6, Hole: 8.5, Tube: 8.2, Press: 7.5, Pump: 6.5, Clog: 9, Port: 99 }; // 越大越该先修；开了头的先做完
const nm = f => f.constructor.name, look = (p, l) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(p, l, V(0, 1, 0)));
export const D2 = (a, x, y) => hyp(x - a.x, y - a.y);

export const G = {
  state: 'menu', now: 0, tt: 0, faults: [], reds: [], view: 'menu', ct: 1, az: 0, el: 0, sim: new Sim(false), e: blank(), hard: false, count: {},
  flash: 0, shake: 0, rv: null, tweens: [], sayT: 9, slow: 1, spray: 0, got: null, tip: null, vp: { x: 0, y: 0 }, cur: null, held: null, weld: null, fl: 1, bk: null, w: 1, h: 1, fire: false, spin: 0, kick: 0, near: 0,
  get tool() { return this.hud.tool; }, get bit() { return grip.t; }, get fz() { return this.hud.touch ? 1.3 : 1; }, get dark() { return !!this.rv; }, // 手指比鼠标粗，判定放宽；看铜圈时外面暗下来
  m: { pulse: 0, flame: 1 }, // 机器上会动的东西

  // ---- 坐标 ----
  scr(v) { const p = v.clone().project(this.cam), d = -v.clone().applyMatrix4(this.cam.matrixWorldInverse).z; return { x: (p.x * .5 + .5) * this.w, y: (.5 - p.y * .5) * this.h, d, k: this.h / 2 / TN / Math.max(.1, d) }; },
  wld(x, y, D) { const q = V(x / this.w * 2 - 1, 1 - y / this.h * 2, .5).unproject(this.cam).sub(this.cam.position).normalize(), f = V(0, 0, -1).applyQuaternion(this.cam.quaternion); return q.multiplyScalar(D / Math.max(.2, q.dot(f))).add(this.cam.position); },

  // ---- 镜头：一个全景，咬住才推近；拿探针找的时候靠近要找的那一片 ----
  target(v) {
    let at, n, d, x, y; if (v === 'pump0' || v === 'pump1' || v === 'pipe') { const Q = this.ui.scan(v); at = V(...Q.at); d = this.h / 2 / TN / Q.s; x = Q.x; y = Q.y; n = V(.0, .05, 1); }
    else if (v === 'all') { const Q = this.ui.put(); d = this.h / 2 / TN / Q.s; at = V(...Q.at, 0); x = Q.x; y = Q.y; n = V(.05, .08, 1); } else { const T = this.ui.title(), a = this.tt * .22; d = T.d; at = V(...T.look); x = T.x; y = T.y; n = this.face(Math.sin(a) * T.az, Math.sin(a * .7) * T.el); }
    n.normalize().applyAxisAngle(V(0, 1, 0), this.az).applyAxisAngle(V(1, 0, 0), this.el); const pos = at.clone().addScaledVector(n, d); return { pos, q: look(pos, at), d, x, y };
  },
  face(a, e) { return V(2.05 + a, .82 + e, 1).normalize(); }, // 标题画面从哪边看，a e 是慢慢摆动的量
  go(v, dur = .6) { if (v === this.view && this.ct >= 1 && !this.cur) return; if (v === this.view && this.cur) dur = .35; this.mark(); this.view = v; this.cd = dur; this.az = this.el = 0; this.cancel(); },
  mark() { this.from = { pos: this.cam.position.clone(), q: this.quat ? this.quat.clone() : this.cam.quaternion.clone(), x: this.vx, y: this.vy }; this.ct = 0; }, // 镜头从现在的位置出发
  camera(dt) {
    const f = this.cur, t = f ? close(f) : this.target(this.view), c = this.cam; let k = 1; if (this.ct < 1) { this.ct = Math.min(1, this.ct + dt / this.cd); k = f ? 1 - (1 - this.ct) ** 3 : sm(0, 1, this.ct); c.position.lerpVectors(this.from.pos, t.pos, k); c.quaternion.slerpQuaternions(this.from.q, t.q, k); } else { c.position.copy(t.pos); c.quaternion.copy(t.q); } this.quat = c.quaternion.clone(); this.near = damp(this.near || 0, f ? 1 : 0, 9, dt);
    // 一直有一点细抖，推力越大越明显；咬住时压到六分之一，零件在画面里要稳。火关了就一动不动
    const s = (this.shake * .0015 + (this.over ? 0 : .0007 * this.m.flame * (1 + (this.sim.lean && !this.sim.off ? 2 : 0) + (this.e.pump < 1 ? 1.2 : 0)))) / (f ? 6 : 1); c.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(-s, s), rnd(-s, s), 0))); this.shake = Math.max(0, this.shake - dt * 14);
    this.vx = this.ct < 1 && this.from.x != null ? lerp(this.from.x, t.x, k) : t.x; this.vy = this.ct < 1 && this.from.y != null ? lerp(this.from.y, t.y, k) : t.y; c.aspect = this.w / this.h; c.fov = FOV; c.setViewOffset(this.w, this.h, this.w / 2 - this.vx, this.h / 2 - this.vy, this.w, this.h); c.updateMatrixWorld(); this.dist = t.d;
  },

  // ---- 过程 ----
  say(s, m = 'calm', who) { this.sayT = 0; this.hud.say(s, m, who); A.radio(); if (m === 'panic') A.low(); }, yell(s, m = 'alert') { this.say(s, m, 'partner'); }, // say 是小机器人，yell 是火箭上的师傅
  tween(o, k, to, t, f) { this.tweens = this.tweens.filter(w => w.o !== o || w.k !== k); this.tweens.push({ o, k, a: o[k], b: to, t: 0, d: t, f }); }, later(t, f) { this.lt.push({ t, f }); },
  open_() { return this.faults.filter(f => !f.done && !f.dead); }, get busy() { return this.open_().filter(f => nm(f) !== 'Port').length; }, has(k, z) { return this.faults.find(f => nm(f) === k && !f.done && !f.dead && (z == null || f.z === z)); },
  // 放一处坏。同一种同一处已经有了、一场出够了，就放不下，返回空
  add(k, z) {
    // 热损坏和结冰可能在同一帧发生。每次分配都按此刻的实际空位判断。
    // 烧穿可以接替同一处裂缝，不再额外占位。
    const c = k === 'Hole' && this.has('Seam', z);
    if (!c && this.open_().length >= this.sim.cap) return null;
    if (k === 'Hole') { if (c) { if (this.cur === c) this.go('all'); c.dead = c.burnt = true; c.gone(); } } else if (z == null && this.has(k) || z != null && this.has(k, z) || (this.count[k] || 0) >= (MAX[k] ?? 9)) return null;
    if (k === 'Tube' && z == null) z = Math.random() < .5 ? 1 : 2; if (this.has(k, z)) return null; if (k === 'Leak') z = undefined; const f = k === 'Leak' ? new F.Leak(this.lk = this.lk === 'K' ? 'H' : 'K') : k === 'Pump' ? new F.Pump(Math.random() < .5 ? 0 : 1) : new F[k](z); this.count[k] = (this.count[k] || 0) + 1; this.sim.last = START[k]; this.faults.push(f); f.born && f.born(); return f;
  },
  stray(k, z, m) { if (m && (this.count[k] || 0) >= 2) return null; const f = this.add(k, z); if (f) cry(f, m); return f; }, // 跟着换档来的：结冰、裂、烧穿、冻得缩了
  jam(k) { this.sim.ice[k] = 1; const f = this.has('Ice', k) || this.add('Ice', k); if (f) f.freeze(); return f; }, icy(k) { const f = this.has('Ice', k); return f ? f.ice : this.sim.ice[k] * .35; }, // 还没出牌子的只画薄霜：厚冰就是坏了,
  waste(n) { this.sim.fuel = Math.max(0, this.sim.fuel - n); this.shake = Math.max(this.shake, 4); },
  rate(q, p, o = {}) {
    const w = o.w || 1; this.tally[q]++; this.qs.push([q, w]); if (q >= 3) { this.combo++; this.maxC = Math.max(this.maxC, this.combo); } else if (q < 2) { this.combo = 0; this.waste(q ? 2 : 4); }
    this.score += [0, 40, 120, 240, 400][q] * w * (1 + Math.min(10, this.combo) * .08) | 0; A.rate(q, this.combo); const v = p.clone(); this.score += this.hud.pop(() => this.scr(v), q, q >= 3 ? this.combo : 0);
  },
  note(s, p, q = 1) { const v = p.clone(); this.hud.note(() => this.scr(v), s, q); },
  jolt(v = 1) { this.shake = Math.max(this.shake, 14 * v); A.buckle(v); },

  start(hard) {
    this.hT = this.state === 'menu' ? [...this.sim.T] : null; this.hK = 1; this.hud.start(hard); this.cancel(); this.state = 'menu'; this.faults.forEach(f => f.gone && f.gone()); this.fx.a.length = 0; this.fog.clear();
    Object.assign(this, { state: 'play', hard: !!hard, sim: new Sim(hard, { add: (k, z, m) => this.stray(k, z, m) }), e: blank(), faults: [], reds: [0, 1, 2].map(z => new F.Red(z)), count: {}, tweens: [], lt: [], flash: 0, shake: 0, rv: null, got: null, nth: 0, combo: 0, maxC: 0, score: 0, qs: [], tally: [0, 0, 0, 0, 0], time: 0, over: false, paused: false, sayT: 9, held: null, weld: null, cur: null, bk: null, fl: 1, endT: 0, warned: 0, shown: 0, shy: false, coolN: 0, hbT: 0, fire: false, kick: 0, why: '' });
    this.m.flame = 1; this.body.reset(); shots.start(this.body.bits.capAt, SHOTS); this.view = 'menu'; this.ct = 1; const s = this.sim, fly = runner(flight(s, { busy: () => this.busy, has: (k, z) => this.has(k, z), n: k => this.count[k] || 0, add: (k, z) => this.add(k, z), jam: k => this.jam(k), on: k => event(k) })), pre = runner(opening()); let up = false; this.run = d => up ? fly(d) : (up = pre(d), false); this.go('all', 1.4);
  },
  menu(ease) { this.start(false); this.hud.stop(); this.state = 'menu'; this.run = null; this.tt = 0; if (ease) this.go('menu', 1.1); else { this.view = 'menu'; this.ct = 1; this.camera(0); } A.quiet(); }, // 标题画面。ease 是从修理画面慢慢退过去

  // ---- 咬住：点中一处，镜头推近，工具飞过去咬在零件上；松开之前，手在屏幕哪里动都算数 ----
  fits(f, k) { return fits(f, k); },
  aim(f) { if (this.cur === f && !this.endT) return; this.free(); this.mark(); this.cd = this.view !== 'all' ? .5 : .32; this.view = 'all'; this.cur = f; },
  bite(f) { begin(f); if (grip.mode === 'turn') grip.ang = .55; this.fl = 0; },
  snap() { const f = grip.t; f.bt = this.now; A.bite(); buzz(18); }, // 咔
  bounce(f) { const n = f.no = (f.no || 0) + 1; this.bk = { f, t: 0 }; A.wrong(); if (n < 2 && !this.hard) return; f.bad++; this.combo = 0; this.waste(1.5); }, // 标准里头一回算“先点零件再挑工具”，不罚
  free() { grip.free(); this.held = this.weld = this.cur = null; this.endT = 0; },
  get offer() { return offer(); },
  // ---- X光探针：拿起来，镜头自己靠近藏着毛病的那一片；换别的工具就退回去 ----
  get scan() { return this.faults.find(f => f.x && f.blind && !f.done && !f.dead) || null; }, get close() { return this.view !== 'all' && this.view !== 'menu'; },
  pick() { A.sel(); const s = this.scan; if (this.tool === XR) { if (s && s.t > .3 && !this.cur) this.go(s.view); } else if (this.close) this.go('all'); },
  stroke(f, k, dk) { if (this.held === f && f.stroke) f.stroke(k, dk); }, suck(v) { A.suck(v); },
  get doses() { return shots.n; }, get aid() { return shots.aid; },
  grips(dt) {
    this.hud.step(dt); this.kick = Math.max(0, this.kick - dt * 7); { const a = grip.t && grip.mode === 'turn' ? grip.ang : null; if (a != null && this.a0 != null) { let d = a - this.a0; d -= TAU * Math.round(d / TAU); this.spin += d; } this.a0 = a; } if (this.fl < 1 && grip.t) { this.fl = Math.min(1, this.fl + dt / .17); if (this.fl >= 1) this.snap(); } if (this.bk && (this.bk.t += dt) > .42) this.bk = null;
    const f = this.cur; if (!f) return; if (this.endT > 0) { if ((this.endT -= dt) <= 0) { this.endT = 0; this.go('all'); } return; }
    if (f.dead && !f.done) { this.go('all'); return; } if (f.done) { grip.free(); this.held = this.weld = null; buzz(24); this.endT = f.aid ? .16 : .42; if (nm(f) === 'Red') this.reds[f.z] = new F.Red(f.z); else if (f.aid) shots.again(); return; } // 停一下，看清楚修好了再退回去
    if (grip.t && !this.fits(f)) { grip.free(); this.held = this.weld = null; } // 这一步做完，下一步要换别的工具：镜头不动，等着
  },
  press(f, x, y) { this.vp = { x, y }; f.idle = 0; f.touched = 1; if (f.down(x, y) === false || f.done) return false; this.held = f; return true; },
  drag(f, x, y) { this.vp = { x, y }; if (this.held !== f) return; f.move && f.move(x, y); },
  lift(f) { const h = this.held === f; this.held = this.weld = null; if (h && f.up) f.up(); },
  drop(sec) { this.held = this.weld = null; if (grip.on) grip.broke(sec || (grip.mode === 'trace' ? .5 : .25)); }, cancel() { this.free(); this.hud.cancel(); }, // drop 是故障自己说“这一下断了”，工具还咬着
  find(x, y) { // 点到哪一处：最近的算，差五十六像素以内都算。拿着液氮枪，红的那几段也能点；拿着气压枪，总加注口也能点
    let b = null, bd = 1e9; const lim = grip.t ? 40 : this.hud.REACH, S = [...this.faults]; if (shots.open(this.tool) && !this.sim.off) S.push(shots.aid); if (this.tool === LN && !this.cur) S.push(...this.reds.filter(r => r.live)); for (const f of S) { if (f.done || f.dead || f.blind || f.view !== this.view) continue; const s = this.scr(f.a()); let d = far(f, x, y); if (d > Math.max(lim, size(f) * s.k + 24)) continue; d += nm(f) === 'Red' ? 26 : this.fits(f) ? -8 : 0; if (d < bd) { bd = d; b = f; } } return b;
  },

  // ---- 由坏处拼出这一帧的状态 ----
  gather() { const e = blank(), h = this.held; e.n = this.busy; e.torch = this.fire && h && h.s && h.s.fire && !this.sim.off ? 1 : 0; for (const f of this.open_()) f.fx && f.fx(e); return e; },
  // 冰长满就冻死
  chain() { for (let k = 0; k < 3; k++) { const f = this.has('Ice', k); if (f && !f.jam && this.sim.ice[k] >= 1) { f.freeze(); cry(f, 'jam'); } } },
  gain(f) { return (PR[nm(f)] || 5) + (f.jam ? 3 : 0) + (f.st ? 9 : 0) + (f.hot > 0 && f.st ? 4 : 0); },

  step(dt) {
    const H = this.hud, talk = H.calling, ice = this.state === 'play' && !talk && H.frozen, sl = this.slow = ice ? .05 : this.rv ? .02 : 1, gd = dt * sl, m = this.m, s = this.sim; this.now += dt; this.sayT += dt; this.flash *= Math.exp(-dt * 5.5); this.spray = 0; this.fire = lit();
    for (const w of this.tweens.slice()) { w.t = Math.min(1, w.t + (ice ? 0 : dt) / w.d); w.o[w.k] = lerp(w.a, w.b, sm(0, 1, w.t)); if (w.t >= 1) { this.tweens = this.tweens.filter(x => x !== w); w.f && w.f(); } } if (!talk && !ice) for (const w of (this.lt || []).slice()) if ((w.t -= dt) <= 0) { this.lt = this.lt.filter(x => x !== w); w.f(); }
    const p0 = m.pulse; m.pulse += gd / .105; if (Math.floor(p0) !== Math.floor(m.pulse) && this.state === 'play' && !this.over && !talk && s.lean && !s.off) A.chug(); this.music(dt); this.camera(dt); if (this.rv) this.show_(dt);
    if (this.state !== 'play') {
      this.tt += dt; if (this.state === 'win') { this.wt += dt; if (this.wt > 1.5) m.flame = damp(m.flame, 0, 6, dt); if (this.wt > 1.5 && !this.cut) { this.cut = 1; A.cut(); this.shake = 9; } if (this.cut) for (let k = 0; k < 2; k++) s.spd[k] = damp(s.spd[k], 0, .8, dt); for (let k = 0; k < 3; k++) s.T[k] = damp(s.T[k], .1, .5, dt); if (this.wt > 3.6 && !this.shown) { this.shown = 1; H.call([{ who: 'partner', text: '入轨了。城里没事。', mood: 'joy' }, { who: 'mate', text: '有电话，找机械急诊室。', mood: 'alert', on: () => A.phone() }, { who: 'partner', text: '你接吧。急诊室交给你了。', mood: 'joy' }], () => this.ui.result(this.res)); } }
      else { m.flame = damp(m.flame, 1, 4, dt); s.T[0] = .34; s.T[1] = .82 + .05 * Math.sin(this.now * .6); s.T[2] = .60; s.ice[0] = .7; s.ice[1] = .5; s.ice[2] = .4; } this.fogs(dt); this.loops(); return;
    }
    if (this.over) { this.ot += dt; m.flame = damp(m.flame, 0, 9, dt); for (let k = 0; k < 3; k++) s.T[k] = damp(s.T[k], .1, .5, dt); s.spd[0] = damp(s.spd[0], 0, .8, dt); s.spd[1] = damp(s.spd[1], 0, .8, dt); this.fogs(dt); if (this.ot > 2.6 && !this.shown) { this.shown = 1; this.ui.fail(); } this.loops(); return; }
    if (talk || ice || this.rv) { H.step(dt); this.loops(); return; } // 说话的时候、教学还没点的时候、看铜圈的时候，都停在原地：不掉油，也不往下掉
    this.time += gd; const end = this.run(gd); if (this.state !== 'play') return;
    for (const f of this.faults.slice()) f.upd(shots.lag(f, gd)); // 针打下去的五秒，坏处都停在原地
    this.faults = this.faults.filter(f => !f.dead); for (const r of this.reds) r.upd(gd);
    if (this.shy) { s.gt = 9; s.quiet = true; } s.step(gd, this.e = this.gather()); shots.step(gd); this.chain();
    if (s.drive>.84 && !s.firstPush) { s.firstPush=true; A.burst(); this.hud.buzz([12,32,22]); this.yell('推力回来了！守住温度！','joy'); }
    m.flame = damp(m.flame, s.off ? 0 : .25 + .15*(s.drive||0) + .75 * clamp(s.thrust) * (.55 + .45 * s.gust), s.off ? 9 : 5, dt);
    this.grips(dt); this.steam(dt, gd); if (this.held && this.held.hold && grip.touch) this.held.hold(gd, this.vp.x, this.vp.y, dt);
    if (end) { this.win(); return; } if (s.fuel <= 0) { this.why = '燃料烧光了'; this.lose(); return; } if (s.gone) { this.why = '喷管烧没了'; this.fx.fire(V(...L.jet), 20, 2.2); this.shake = 30; A.burst(); this.lose(); return; } if (s.off && s.v < TUNE.crash) { this.why = '没来得及点着'; this.lose(); return; }
    this.hints(); this.loops();
  },
  hints() {
    const s = this.sim, U = this.ui.told, free = this.sayT > 2.5 && !this.hud.les && !this.rv; if (s.fuel < 45 && !this.warned) { this.warned = 1; this.yell(s.v > .85 ? '燃料刚够，别再漏了。' : '燃料快没了！', 'panic'); A.alarm(); } if (this.hard) return;
    if (!U.shot && this.doses === SHOTS && free && !grip.t && !this.cur && this.view === 'all' && !s.off && !s.lean && (s.stuck && s.hot > .94 || s.hot > .95 && !s.cool || this.busy > 2)) { this.ui.tell('shot'); this.say('撑不住就打一针。', 'alert'); this.hud.flash(PU, 'ask'); } // 头一回快撑不住的时候，指一下总加注口
    if (!U.part && !this.got && !grip.t && this.sayT > 1.2 && this.offer && (this.cur ? this.cur.want : 1)) { this.ui.tell('part'); this.say('用抓钳点助手递来的新件。', 'alert'); }
    if (free && !s.off && !s.lean && !s.stuck && !s.cool && s.hot > .90 && s.t - (this.nag || -30) > 25) { this.nag = s.t; this.yell('喷管要烧穿了，快降温！', 'panic'); }
  },

  // ---- 关火、点火 ----
  shut() { const s = this.sim; if (!s.lean || s.off || this.over) return; this.cancel(); if (this.view !== 'all') this.go('all', .5); s.shut(1.2); this.fog.clear(); A.cut(); A.quiet(); this.shake = 10; const f = this.has('Port'); this.later(2.1, () => { if (f && !this.over) { f.open(); this.aim(f); } }); /* 先静两秒，看一眼尾巴后面那座城 */ event('off'); },
  relight() { this.sim.light(); this.flash = .6; this.shake = 24; A.ignite(); buzz([40, 30, 90]); const p = V(...L.jet); this.fx.fire(p, 14, 1.6); this.fx.spark(p, 30, 5); },

  lose() { this.over = true; this.rv = this.got = null; this.ot = 0; this.shown = 0; this.cancel(); this.hud.once(); this.hud.mood('panic'); this.ui.lost(true); this.go('all', .5); A.quiet(); if (!this.sim.off) A.cut(); },
  win() {
    this.cancel(); this.rv = this.got = null; this.state = 'win'; this.wt = 0; this.shown = 0; this.cut = 0; this.go('all', .8); let a = 0, b = 0; this.qs.forEach(([q, w]) => { a += [0, .35, .65, .88, 1][q] * w; b += w; }); a = b ? a / b : 0; const s = this.sim;
    const v = a * .62 + clamp(s.fuel / (F0 * (this.hard ? .20 : .38))) * .38; this.score += Math.round(s.fuel) * 25; this.res = { rank: v >= .92 ? 'S' : v >= .80 ? 'A' : v >= .64 ? 'B' : 'C', note: why(this.qs, v, .62, [.92, .80, .64], `还剩 ${Math.round(s.fuel)} 吨燃料`, '再省些燃料'), v, a, fuel: s.fuel, time: this.time, tally: this.tally, maxC: this.maxC, score: this.score }; this.ui.win(); this.hud.over(); A.win();
  },

  // ---- 漏出来的冷燃料结成白汽：只在降温时长，省油时自己散。拿着气压枪，在哪都行，往回一拉，整片吸走 ----
  get airy() { return !this.close && this.fog.ready(); }, get air() { return this.fog.air; },
  steam(dt, gd) {
    const W = this.fog; this.fogs(gd); W.pull(dt, !this.close && !this.dark); if (this.held && this.tool === PU && this.held.s && this.held.s.dir > 0) { const q = this.scr(this.held.a()); W.wipe(q.x, q.y, dt); }
    if (W.thick(this.lead()) && !this.ui.told.fog && this.sayT > 1.5) { this.ui.tell('fog'); this.yell('看不清了，把汽吸走！', 'panic'); }
  },
  fogs(dt) { const on = this.state === 'play' && !this.over, S = on ? this.faults.filter(f => !f.done && !f.blind && f.view === this.view) : []; this.fog.step(this.sim.still > 0 ? 0 : dt, on && !!this.sim.cool && !this.dark && S.some(f => /Leak|Ice|Tube|Pump/.test(nm(f))), S); },

  // ---- 声音跟着状态走 ----
  music(dt) { if (this.state === 'win' || this.over || this.rv || this.hud && this.hud.calling || this.sim.off) return; if ((this.stepT = (this.stepT || 0) - dt) > 0) return; const n = this.state === 'play' ? this.busy : 0; this.stepT = .27; A.step(this.stepN = (this.stepN || 0) + 1, this.state === 'play' ? clamp(.4 + n * .3 + (this.sim.hot > .8 ? .6 : 0), 0, 2.2) : .3, false); },
  loops() {
    const s = this.sim, live = this.state === 'play' && !this.over && !this.paused && !this.hud.calling && !this.rv, px = v => clamp((this.scr(v).x / this.w - .5) * 1.6, -.85, .85), fl = this.m.flame, off = s.off, hush = this.state === 'play' && !live && !this.over ? .3 : 1, ic = Math.max(this.icy(0), this.icy(1), this.icy(2));
    A.roar(this.paused || off ? 0 : hush * fl * (this.state === 'menu' ? .5 : live ? clamp((.35 + .65 * s.thrust) * (.6 + .4 * s.gust), 0, 1.1) : 1), s.lean && live ? 1 : 0, s.lean && live ? 1 : 0, live ? ic ** 1.4 * .9 : 0, this.state === 'menu' ? 0 : clamp((s.hot - .6) * 2.5)); A.pumps(this.paused || !live && this.state === 'play' && !this.over ? [0, 0] : this.state === 'menu' ? [0, 0] : s.spd, live && this.has('Pump') ? [this.has('Pump').z] : [], [this.icy(0), this.icy(1)], L.pumps.map(p => px(V(p[0], p[1], 0))));
    const j = live && !off ? this.open_().filter(f => f.jet && f.jet()) : []; A.leak(clamp(j.reduce((a, f) => a + f.jet().q, 0) * .8 + (live && !off && this.open_().some(f => nm(f) === 'Hole' && !f.st) ? .6 : 0)), j[0] ? px(j[0].hole()) : 0); A.loop('slosh', live ? clamp((this.body.hull.sl.z - .006) * 30) * .6 : 0); A.loop('quake', live && !off && (s.lean || this.e.pump < 1) ? .9 : 0); A.loop('frost', live && !off ? clamp((ic - .35) * 1.5) : 0); A.loop('sizzle', live && !off ? clamp((s.hot - .62) * 2.2) : 0); A.loop('spray', live && this.spray ? 1 : 0); A.loop('weld', live && this.weld ? 1 : 0); A.loop('cool', live ? s.cold * .8 : 0);
    if (!live) return; if (off) { if (Math.random() < .012) A.tick_(); return; } if (Math.random() < .02 * ic) A.creak(ic); if (s.hot > .92 && (this.hbT -= 1 / 60) < 0) { this.hbT = .55; A.beep(); }
  },

  // ---- 点按规则要问的事，规则本身在 ../hud.js ----
  host: {
    live: () => G.state === 'play' && !G.over && !G.paused, ready: () => G.ct >= .6 && !(G.endT > 0) && !G.dark, find: (x, y) => G.airy ? null : G.find(x, y), need: f => f.need(), wrong: (f, k) => k < 0 || G.bounce(f), near: f => G.cur === f, close(f) { G.aim(f); },
    bite(f) { G.aim(f); /* 手里夹的是别处要的零件，先还回去 */ if (f.want && G.got !== f.want) { G.got = null; return; } G.bite(f); }, loose(stay) { if (!stay) { G.go('all'); return; } grip.free(); G.held = G.weld = null; }, take: takePart, give: givePart, home() { if (!G.dark && G.cur) G.go('all'); },
    see(f) { if (G.dark) return; if (f.blind && !f.x) { A.click(.6); if (G.sim.lean && !G.hard && G.sayT > 1) G.yell('先关火，才拿得出来。'); return; } if (f.blind) { if (G.tool === XR) G.go(f.view); else { A.click(.6); G.hud.flash(XR, 'ask'); } return; } if (!grip.t && G.host.ready()) G.aim(f); },
    at(x, y) { if (G.close) return true; if (G.airy) { const t = G.find(x, y); if (t) { G.hud.hit(t); return true; } } return false; }, orbit(dx, dy) { if (G.cur || G.air || G.airy || G.close) return; G.az = clamp(G.az - dx / G.w * 1.4, -.32, .32); G.el = clamp(G.el - dy / G.h * .8, -.18, .18); }, dial() { G.host.home(); },
    act(on) { const s = G.sim; if (!!s.cool === !!on) return; if (s.set(on)) { A.valve(!on ? false : true); if (on) G.coolN++; G.shake = Math.max(G.shake, 3); } else if (on) { if (s.stuck) { A.valve(true); A.choke(); G.shake = 9; } G.hud.hold(false); } }, // on 为真是降温
    picked: () => G.pick(), repick: k => { if (k === XR && G.view === 'all') G.pick(); }, hold(on) { G.paused = on; if (on) A.quiet(); }, sound: m => A.setMute(m), voice: (s, m, who) => A.voice && A.voice(s, m, who), again: () => G.start(G.hard), quit: () => G.ui.quit(),
  },
  // ---- 夹出来的东西飞到镜头前转一圈：半片叶子根上的乌鸦，或者那只刻着 R 的铜圈 ----
  reveal(k) { const n = this.body.bits[k]; this.rv = { k, n, t: 0, p: n.position.clone(), q: n.quaternion.clone() }; this.held = this.weld = null; grip.free(); A.ringOut(k === 'half'); },
  show_(dt) {
    const r = this.rv, n = r.n, c = this.cam, D = 1.3, ring = r.k === 'ring'; n.visible = true; r.t += dt; this.hud.pops = []; if (r.t > (ring ? 2.2 : 1.3) && !r.said) { r.said = 1; this.hud.call(ring ? [{ who: 'mate', text: '乌鸦磨掉了。刻着一个 R。', mood: 'alert' }, { who: 'partner', text: '我车里那只。拿来堵了口。', mood: 'calm' }, { who: 'partner', text: '现在，点火。', mood: 'alert' }] : [{ who: 'mate', text: '只有半片，还打着乌鸦。', mood: 'alert' }, { who: 'partner', text: '鸦牌的货！另外半片呢？', mood: 'panic' }], () => { r.end = r.t; }); }
    const a = sm(0, 1, clamp(r.t / 1.1)), z = r.end ? sm(0, 1, clamp((r.t - r.end) / .45)) : 0, p = this.wld(this.w / 2, this.h * lerp(.39, -.6, z), D), q = c.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.16 + Math.sin(r.t * .9) * .10, (1 - a) * -TAU - .17 + (ring ? .22 : .30) * Math.sin(r.t * 1.05), ring ? 0 : -.18))); n.position.lerpVectors(r.p, p, a); n.quaternion.slerpQuaternions(r.q, q, a); n.scale.setScalar(lerp(1, 2 * D * TN * .315 / (ring ? .098 : .085), a));
    if (z >= 1) { n.visible = false; n.scale.setScalar(1); this.rv = null; }
  },
  // ---- 提示 ----
  lead() { if (this.over || this.endT > 0) return null; if (this.cur) return this.cur.done ? null : this.cur; const S = this.shown_(); return S.length ? S.reduce((a, f) => this.gain(f) > this.gain(a) ? f : a) : null; }, // 一次只管一处：手上这处，不然就是眼前最该先修的
  shown_() { return this.faults.filter(f => !f.done && !f.dead && !f.blind && f.t > .5 && f.view === this.view); },
};
// 公用的连招、探针、雾、续命针（../chain.js、../xray.js、../fog.js）从这里问火箭的事
wire(G, A, { grip, size, flat, pump: PUMP, gain: f => G.gain(f), seams: () => G.body.seams, knock() { G.kick = 1; G.spin += 1.4; buzz([12, 18, 26]); }, shot() { G.sim.still = HALT; G.flash = .12; } });
