// 火箭发动机的规则：镜头、咬住、连锁、看穿、每帧推进。故障在 faults.js，流程在 mission.js，数值在 sim.js
import { THREE, V, clamp, lerp, rnd, sm, damp } from '../kit.js';
import { S as A } from './audio.js';
import L from './layout.js';
import { Sim, F0, CARD, TUNE, RISK, blank, ahead } from './sim.js';
import { Flange, Frost, Seam, Burn, BEAT } from './faults.js';
import { mission } from './mission.js';
import { grip, spec, close, size, buzz } from './bite.js';

const hyp = Math.hypot, FOV = 36, TN = Math.tan(FOV / 2 * Math.PI / 180);
export const EYE = 6, GAP = .96; // 看穿看几秒；同时坏的两处最少隔多远
export const D2 = (a, x, y) => hyp(x - a.x, y - a.y);
export const quick = () => G.fastT > 0 ? 1.7 : 1;
const spotOf = f => f.hole ? f.hole() : f.L ? V().addVectors(f.L[0], f.L[f.L.length - 1]).multiplyScalar(.5) : f.a();

export const G = {
  state: 'menu', now: 0, tt: 0, faults: [], view: 'menu', ct: 1, az: 0, el: 0, sim: new Sim(false), e: blank(), hard: false, as: [null, null, null],
  flash: 0, shake: 0, xT: 0, fastT: 0, gauge: .7, tweens: [], nth: 0, sayT: 9, slow: 1, vp: { x: 0, y: 0 }, jm: [0, 0, 0], cur: null, held: null, weld: null, fl: 1, bk: null, w: 1, h: 1,
  get tool() { return this.hud.tool; }, get fz() { return this.hud.touch ? 1.3 : 1; }, // 手指比鼠标粗，判定放宽
  m: { pulse: 0, flame: 1, shut: [0, 0] }, // 机器上会动的东西

  // ---- 坐标 ----
  scr(v) { const p = v.clone().project(this.cam), d = -v.clone().applyMatrix4(this.cam.matrixWorldInverse).z; return { x: (p.x * .5 + .5) * this.w, y: (.5 - p.y * .5) * this.h, d, k: this.h / 2 / TN / Math.max(.1, d) }; },
  wld(x, y, D) { const q = V(x / this.w * 2 - 1, 1 - y / this.h * 2, .5).unproject(this.cam).sub(this.cam.position).normalize(), f = V(0, 0, -1).applyQuaternion(this.cam.quaternion); return q.multiplyScalar(D / Math.max(.2, q.dot(f))).add(this.cam.position); },

  // ---- 镜头：一个全景，咬住才推近 ----
  target(v) {
    let look, n, d; const Q = v === 'all' && this.ui.put(); if (Q) { d = this.h / 2 / TN / Q.s; look = V(...Q.at, 0); n = V(.05, .08, 1); } else { const T = this.ui.title(), a = this.tt * .22; d = T.d; look = V(...T.look); n = this.face(Math.sin(a) * T.az, Math.sin(a * .7) * T.el); }
    n.normalize().applyAxisAngle(V(0, 1, 0), this.az).applyAxisAngle(V(1, 0, 0), this.el); const pos = look.clone().addScaledVector(n, d); return { pos, q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, look, V(0, 1, 0))), d };
  },
  face(a, e) { return V(2.05 + a, .82 + e, 1).normalize(); }, // 标题画面从哪边看，a e 是慢慢摆动的量
  go(v, dur = .7) { if (v === this.view && this.ct >= 1 && !this.cur) return; if (v === this.view && this.cur) dur = .35; this.from = { pos: this.cam.position.clone(), q: this.cam.quaternion.clone(), vo: this.vo, wo: this.wx }; this.view = v; this.ct = 0; this.cd = dur; this.az = this.el = 0; this.cancel(); },
  camera(dt) {
    const f = this.cur, t = f ? close(f) : this.target(this.view), c = this.cam; let k = 1; if (this.ct < 1) { this.ct = Math.min(1, this.ct + dt / this.cd); k = f ? 1 - (1 - this.ct) ** 3 : sm(0, 1, this.ct); c.position.lerpVectors(this.from.pos, t.pos, k); c.quaternion.slerpQuaternions(this.from.q, t.q, k); } else { c.position.copy(t.pos); c.quaternion.copy(t.q); }
    // 一直有一点细抖，推力越大越明显；咬住时压到六分之一，零件在画面里要稳
    const s = (this.shake * .0015 + (this.over ? 0 : .0007 * this.m.flame * (1 + 2 * this.e.shake))) / (f ? 6 : 1); c.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(-s, s), rnd(-s, s), 0))); this.shake = Math.max(0, this.shake - dt * 14);
    c.aspect = this.w / this.h; c.fov = FOV; const menu = this.view === 'menu', Q = menu ? this.ui.title() : f ? this.hud.box.bite : this.ui.put(), off = this.h / 2 - Q.y, ox = this.w / 2 - Q.x, far = this.ct < 1 && this.from.vo != null, now = menu && this.ct >= 1; this.vo = now ? off : far ? lerp(this.from.vo, off, k) : damp(this.vo || 0, off, f ? 14 : 5, dt); this.wx = now ? ox : far ? lerp(this.from.wo, ox, k) : damp(this.wx || 0, ox, f ? 14 : 5, dt); c.setViewOffset(this.w, this.h, this.wx, this.vo, this.w, this.h); c.updateMatrixWorld(); this.dist = t.d;
  },

  // ---- 过程 ----
  say(s, m = 'calm') { this.sayT = 0; this.hud.say(s, m); A.radio && A.radio(); if (m === 'panic') A.low && A.low(); },
  tween(o, k, to, t, f) { this.tweens = this.tweens.filter(w => w.o !== o || w.k !== k); this.tweens.push({ o, k, a: o[k], b: to, t: 0, d: t, f }); },
  open_() { return this.faults.filter(f => !f.done && !f.dead); }, has(C, k) { return this.faults.find(f => f instanceof C && !f.done && !f.dead && (k == null || f.k === k || f.z === k)); },
  room() { return this.hard || this.open_().length < 3; }, // 标准同时最多坏三处，满了就等修好一处再来
  can(f) { const p = spotOf(f); return this.room() && this.clearOf(p.x, p.y); }, clearOf(x, y) { return this.faults.every(f => { if (f.done || f.dead) return true; const q = f.at0 ||= spotOf(f); return hyp(q.x - x, q.y - y) >= GAP; }); }, // 还放得下，而且离正坏着的都够远
  add(f) { if (!this.open_().length) this.nth++; this.faults.push(f); f.born && f.born(); this.plan = null; return f; },
  loosen() { const f = ['K', 'H'].map(k => new Flange(k)).find(x => this.can(x)); if (f) { this.jolt(.7); this.add(f); } }, // 抖久了，震松一个接头
  waste(n) { this.sim.fuel = Math.max(0, this.sim.fuel - n); this.shake = Math.max(this.shake, 4); },
  rate(q, p, o = {}) {
    const w = o.w || 1; this.tally[q]++; this.qs.push([q, w]); if (q >= 3) { this.combo++; this.maxC = Math.max(this.maxC, this.combo); this.gauge = Math.min(1, this.gauge + (q === 4 ? .085 : .06) * w * (this.hard ? TUNE.fill : 1)); } else if (q < 2) { this.combo = 0; this.waste(q ? 2 : 4); }
    this.score += [0, 40, 120, 240, 400][q] * w * (1 + Math.min(10, this.combo) * .08) | 0; A.rate(q, this.combo); const v = p.clone(); this.hud.pop(() => this.scr(v), q, q >= 3 ? this.combo : 0);
  },
  note(s, p, q = 1) { const v = p.clone(); this.hud.note(() => this.scr(v), s, q); },
  jolt(v = 1) { this.shake = Math.max(this.shake, 14 * v); A.buckle(v); },

  start(hard) {
    this.hT = this.state === 'menu' ? [...this.sim.T] : null; this.hK = 1; this.hud.start(hard); this.cancel(); this.faults.forEach(f => f.gone && f.gone());
    Object.assign(this, { state: 'play', hard: !!hard, sim: new Sim(hard), e: blank(), as: [null, null, null], jm: [0, 0, 0], faults: [], tweens: [], flash: 0, shake: 0, gauge: .7, xT: 0, fastT: 0, nth: 0, full: 0, combo: 0, maxC: 0, score: 0, qs: [], tally: [0, 0, 0, 0, 0], time: 0, over: false, paused: false, wait: null, sayT: 9, held: null, weld: null, cur: null, bk: null, fl: 1, endT: 0, used: 0, warned: 0, shown: 0, plan: null, planT: 0, lastF: '', cool1: 0, coolN: 0, coolT: 0, hbT: 0, ping: null });
    this.m.flame = 1; this.m.shut = [0, 0]; this.body.reset(); this.run = mission(); this.view = 'menu'; this.ct = 1; this.go('all', 1.4);
  },
  menu(ease) { this.start(false); this.hud.stop(); this.state = 'menu'; this.run = null; this.tt = 0; if (ease) this.go('menu', 1.1); else { this.view = 'menu'; this.ct = 1; } A.quiet(); }, // 标题画面。ease 是从修理画面慢慢退过去

  // ---- 咬住：点中一处，镜头推近，工具飞过去咬在零件上；松开之前，手在屏幕哪里动都算数 ----
  fits(f, k = this.tool) { return f.need() === k; },
  aim(f) { if (this.cur === f && !this.endT) return; this.free(); this.from = { pos: this.cam.position.clone(), q: this.cam.quaternion.clone(), vo: this.vo, wo: this.wx }; this.ct = 0; this.cd = .32; this.cur = f; },
  bite(f) { grip.take(f, spec(f, this.tool)); if (grip.mode === 'turn') grip.ang = .55; this.fl = 0; f.idle = 0; },
  snap() { const f = grip.t; f.bt = this.now; A.bite(); buzz(18); }, // 咔
  bounce(f) { const n = f.no = (f.no || 0) + 1; this.bk = { f, t: 0 }; A.wrong(); if (n < 2 && !this.hard) return; f.bad++; this.combo = 0; this.waste(1.5); }, // 标准里头一回算“先点零件再挑工具”，不罚
  free() { grip.free(); this.held = this.weld = this.cur = null; this.endT = 0; },
  grips(dt) {
    this.hud.step(dt); if (this.fl < 1 && grip.t) { this.fl = Math.min(1, this.fl + dt / .17); if (this.fl >= 1) this.snap(); } if (this.bk && (this.bk.t += dt) > .42) this.bk = null;
    const f = this.cur; if (!f) return; if (this.endT > 0) { if ((this.endT -= dt) <= 0) { this.endT = 0; this.go('all'); } return; }
    if (f.putting && grip.t && !f.done) { const h = this.scr(f.hole()); f.jaw = this.wld(h.x + grip.dx, h.y + grip.dy, h.d - .25); f.put(); } // 新件一直在钳口上
    if (f.done || f.dead) { grip.free(); this.held = this.weld = null; buzz(24); this.endT = .36; return; } // 停一下，看清楚修好了再退回去
    if (grip.t && !this.fits(f)) { grip.free(); this.held = this.weld = null; } // 这一步做完，下一步要换别的工具：镜头不动，等着
  },
  press(f, x, y) { this.vp = { x, y }; f.idle = 0; f.touched = 1; if (f.down(x, y) === false || f.done) return false; this.held = f; return true; },
  drag(f, x, y) { this.vp = { x, y }; if (this.held !== f) return; const st = f.st; f.move && f.move(x, y); if (f.st !== st && !f.done && grip.t === f && this.fits(f)) { grip.take(f, spec(f, this.tool)); grip.cool = .3; } },
  lift(f) { const h = this.held === f; this.held = this.weld = null; if (h && f.up) f.up(); },
  drop() { this.held = this.weld = null; if (grip.on) grip.broke(grip.mode === 'trace' ? .5 : .25); }, cancel() { this.free(); this.hud.cancel(); }, // drop 是故障自己说“这一下断了”，工具还咬着
  find(x, y) { // 点到哪一处：最近的算，差五十六像素以内都算
    let b = null, bd = 1e9; const lim = grip.t ? 40 : this.hud.REACH; for (const f of this.open_()) { const s = this.scr(f.a()); let d = hyp(s.x - x, s.y - y); if (f.L && !f.hole) for (let j = Math.floor(f.i); j < f.L.length; j += 4) { const q = this.scr(f.L[j]); d = Math.min(d, hyp(q.x - x, q.y - y)); } if (d > Math.max(lim, this.cur === f ? size(f) * s.k + 24 : 0)) continue; d -= this.fits(f) ? 14 : 0; if (d < bd) { bd = d; b = f; } } return b;
  },

  // ---- 由故障拼出这一帧的状态 ----
  gather(skip) {
    const e = blank(), full = !this.room(); for (const f of this.open_()) if (f !== skip && f.fx) f.fx(e);
    for (let k = 0; k < 3; k++) { if (!this.has(Frost, k) && (full || !this.clearOf(...L.valves[k]))) e.cap[k] = CARD - .004; const s = this.has(Seam, k); if (s ? this.cur === s : full || !this.clearOf(...L.seams[k])) e.hold[k] = 1; } return e; // 满三处的时候，冰停在快出事的地方，壁也先不烧穿
  },
  // 连锁：冰长到出牌、壁红久了自己裂、裂了还红就烧穿
  chain() {
    const s = this.sim; for (let k = 0; k < 3; k++) {
      if (s.jam[k] !== this.jm[k] && (this.jm[k] = s.jam[k])) { A.choke(); this.shake = Math.max(this.shake, 6); }
      if (s.ice[k] >= CARD && !this.has(Frost, k)) { const f = new Frost(k, this.as[k]); if (this.can(f)) { this.add(f); this.as[k] = null; A.crackle(); } }
      const old = this.has(Seam, k), burn = this.has(Burn, k); if (s.hole[k] && !burn) { if (old) { old.gone(); old.dead = true; } this.jolt(1.2); this.add(new Burn(k)); if (!this.hard) this.say(`${L.zname[k]}烧穿了，先盖钢板。`, 'panic'); A.alarm(); } else if (s.red[k] >= TUNE.split && !old && !burn && this.room() && this.clearOf(...L.seams[k])) { this.jolt(.6); this.add(new Seam(k, 'hot')); }
    }
  },

  step(dt) {
    this.now += dt; const sl = this.slow = this.xT > 0 ? .012 : 1, gd = dt * sl, m = this.m, s = this.sim; this.sayT += dt; this.swing = Math.max(0, (this.swing || 0) - dt * 6); this.flash *= Math.exp(-dt * 5.5);
    for (const w of this.tweens.slice()) { w.t = Math.min(1, w.t + gd / w.d); w.o[w.k] = lerp(w.a, w.b, sm(0, 1, w.t)); if (w.t >= 1) { this.tweens = this.tweens.filter(x => x !== w); w.f && w.f(); } }
    const p0 = m.pulse; m.pulse += gd / BEAT; if (Math.floor(p0) !== Math.floor(m.pulse) && this.state === 'play' && !this.over && this.e.shake) A.chug(); this.music(dt); this.camera(dt);
    if (this.state !== 'play') { this.tt += dt; if (this.state === 'win') { this.wt += dt; if (this.wt > .9) m.flame = damp(m.flame, 0, 6, dt); if (this.wt > .9 && !this.cut) { this.cut = 1; A.cut(); this.shake = 9; } for (let k = 0; k < 3; k++) s.T[k] = damp(s.T[k], .1, .5, dt); if (this.wt > 4.4 && !this.shown) { this.shown = 1; this.ui.result(this.res); } } else { m.flame = damp(m.flame, 1, 4, dt); s.T[0] = .34; s.T[1] = .82 + .05 * Math.sin(this.now * .6); s.T[2] = .60; s.ice[0] = .7; s.ice[1] = .5; s.ice[2] = .4; } this.loops(); return; }
    if (this.over) { this.ot += dt; m.flame = damp(m.flame, 0, 9, dt); for (let k = 0; k < 3; k++) s.T[k] = damp(s.T[k], .1, .5, dt); s.spd[0] = damp(s.spd[0], 0, .8, dt); s.spd[1] = damp(s.spd[1], 0, .8, dt); if (this.ot > 2.6 && !this.shown) { this.shown = 1; this.ui.fail(); } this.loops(); return; }
    // 看穿：时间停住，一动手就接着走
    if (this.xT > 0) { this.hud.step(dt); this.xT -= dt; if ((this.hb = (this.hb || 0) - dt) < 0) { this.hb = .85; A.tn(54, .16, .5, 'sine', 32); } if (this.xT <= 0) { this.xT = 1; this.open(); } this.loops(); return; }
    this.time += gd; this.fastT = Math.max(0, this.fastT - dt); if (s.cool) this.coolT += gd;
    if (this.gauge >= 1 && !this.full && this.sayT > 2.4 && this.open_().length > 1) { this.full = 1; if (!this.hard) this.say('分不清先救哪个，就点看穿。', 'alert'); }
    // 流程脚本：产出数字就等几秒，产出函数就等到它为真
    while (!this.wait || this.wait(gd)) { const r = this.run.next(); if (r.done) { this.wait = () => false; break; } if (typeof r.value === 'number') { let t = r.value; this.wait = d => (t -= d) <= 0; } else this.wait = r.value; break; }
    for (const f of this.faults.slice()) f.upd(gd); const n0 = this.faults.length; this.faults = this.faults.filter(f => !f.dead); if (n0 !== this.faults.length) this.plan = null;
    const e = this.e = this.gather(); s.step(gd, e); this.chain(); m.flame = damp(m.flame, .25 + .75 * clamp(s.thrust), 5, dt);
    this.grips(dt); if (this.held && this.held.hold && grip.touch) this.held.hold(gd, this.vp.x, this.vp.y, dt); this.think(gd);
    if (s.v >= 1) { this.win(); return; } if (s.fuel <= 0) { this.lose(); return; }
    if (s.fuel < 45 && !this.warned) { this.warned = 1; this.say(s.reach >= 1 ? '燃料刚够，别再漏了。' : '燃料快没了！', 'panic'); A.alarm(); } this.loops();
  },
  // 往后推演：每帧算一处，算完一轮再从头来
  worth(f, b) { const c = this.sim.clone(); f.heal && f.heal(c); return Math.max(.1, b.loss - ahead(c, this.gather(f)).loss + (f.risk ? f.risk() : 0)); },
  think(gd) { if ((this.planT -= gd) <= 0 || !this.plan) { this.planT = .6; this.plan = { base: ahead(this.sim, this.gather()), q: this.open_() }; } const f = this.plan.q.pop(); if (f && !f.done) f.save = this.worth(f, this.plan.base); },
  forecast() { const b = ahead(this.sim, this.gather()); this.plan = { base: b, q: [] }; for (const f of this.open_()) f.save = this.worth(f, b); },
  gain(f) { return (f.save || .1) / ((f.fix || 3) + RISK.tap); }, // 每花一秒能少掉多少吨，越大越该先救

  lose() { this.over = true; this.ot = 0; this.shown = 0; this.cancel(); this.hud.mood('panic'); this.ui.lost(true); this.xT = 0; this.go('all', .5); A.quiet(); A.cut(); },
  win() {
    this.cancel(); this.xT = this.fastT = 0; this.state = 'win'; this.wt = 0; this.shown = 0; this.cut = 0; this.go('all', .8); let a = 0, b = 0; this.qs.forEach(([q, w]) => { a += [0, .35, .65, .88, 1][q] * w; b += w; }); a = b ? a / b : 0; const s = this.sim;
    const v = a * .62 + clamp(s.fuel / (F0 * (this.hard ? .22 : .56))) * .38; this.score += Math.round(s.fuel) * 25; this.res = { rank: v >= .92 ? 'S' : v >= .80 ? 'A' : v >= .64 ? 'B' : 'C', v, fuel: s.fuel, time: this.time, tally: this.tally, maxC: this.maxC, score: this.score }; this.ui.win(); this.hud.over(); A.win();
  },

  // ---- 声音跟着状态走 ----
  music(dt) { if (this.state === 'win' || this.over || this.xT > 0) return; if ((this.stepT = (this.stepT || 0) - dt) > 0) return; const n = this.state === 'play' ? this.open_().length : 0; this.stepT = .27; A.step(this.stepN = (this.stepN || 0) + 1, this.state === 'play' ? clamp(.4 + n * .3 + (this.sim.hot > .7 ? .5 : 0) + (this.sim.reach < 1 ? .4 : 0), 0, 2.2) : .3, false); },
  loops() {
    const s = this.sim, live = this.state === 'play' && !this.over && !this.paused, x = this.xT > 0, px = v => clamp((this.scr(v).x / this.w - .5) * 1.6, -.85, .85), e = this.e, fl = this.m.flame;
    const ic = Math.max(...s.ice); A.slow = x ? .5 : 1; A.roar(x ? .22 : this.paused ? 0 : fl * (this.state === 'menu' ? .5 : live ? clamp(.35 + .65 * s.thrust, 0, 1.1) : 1), e.shake && live ? 1 : 0, e.lean && live ? 1 : 0, live ? Math.max(s.ice[2] * .9, ic * .6) ** 1.4 : 0, this.state === 'menu' ? 0 : clamp((s.hot - .6) * 2.5)); A.pumps(x || this.paused ? [0, 0] : live || this.over ? s.spd : this.state === 'win' ? [fl, fl] : [0, 0], live && !x ? this.faults.map(f => f.constructor.name === 'Rotor' && !f.done && !f.st ? f.k : -1).filter(k => k >= 0) : [], s.ice, L.pumps.map(p => px(V(p[0], p[1], 0))));
    const lk = this.open_().filter(f => f.leaky && f.flow); A.leak(live && !x ? clamp(lk.reduce((a, f) => a + f.flow(), 0) * .8) : 0, lk[0] ? px(spotOf(lk[0])) : 0); A.loop('slosh', live && !x ? clamp((this.body.hull.sl.z - .006) * 30) * .6 : 0); A.loop('quake', live && !x && e.shake ? .9 : 0); A.loop('frost', live && !x ? clamp((ic - .35) * 1.5) : 0); A.loop('sizzle', live && !x ? clamp((s.hot - .62) * 2.2) : 0); A.loop('blow', live && e.blow >= 0 ? 1 : 0); A.loop('weld', live && this.weld ? 1 : 0); A.loop('gas', live && this.held && this.held.ok ? .9 : 0); A.loop('cool', live && !x ? s.cold * .8 : 0);
    if (live && !x) { const c = Math.max(...s.ice); if (Math.random() < .02 * c) A.creak(c); if (s.hot > .86 && (this.hbT -= 1 / 60) < 0) { this.hbT = .55; A.beep(); } }
  },

  // ---- 点按规则要问的事，规则本身在 ../hud.js ----
  host: {
    live: () => G.state === 'play' && !G.over && !G.paused, ready: () => G.ct >= .6 && !(G.endT > 0), find: (x, y) => G.find(x, y), need: f => f.need(), wrong: (f, k) => k < 0 || G.bounce(f),
    bite(f) { G.open(); G.aim(f); G.bite(f); }, loose(stay) { if (!stay) { G.go('all'); return; } grip.free(); G.held = G.weld = null; }, home() { if (G.cur) G.go('all'); },
    see(f) { G.open(); if (G.cur) G.go('all'); G.ping = { f, t: G.now }; }, at: () => false, dial() { },
    orbit(dx, dy) { if (G.cur) return; G.az = clamp(G.az - dx / G.w * 1.4, -.32, .32); G.el = clamp(G.el - dy / G.h * .8, -.18, .18); },
    sight: () => G.focus(), act: () => G.chill(), picked: () => A.sel(), hold(on) { G.paused = on; if (on) A.quiet(); }, sound: m => A.setMute(m), voice: (s, m) => A.voice && A.voice(s, m),
    key(c) { if (c === 'KeyC' && G.gate()) G.chill(); }, again: () => G.start(G.hard), quit: () => G.ui.quit(),
  },
  // 加冷：一开一关是同一个按钮。壁红了才给，开着就一直在
  chill(on = !this.sim.cool) { const s = this.sim; if (this.state !== 'play' || this.over || !!s.cool === !!on) return; this.open(); s.cool = +on; if (on) this.coolN++; A.valve(on); this.shake = Math.max(this.shake, 3); this.plan = null; },
  gate() { if (this.xT > 0 || this.over) return null; const s = this.sim, on = s.cool || s.hot > (this.gt ? .46 : .54) && this.time > 12; this.gt = on; return on ? { text: s.cool ? '停冷' : '加冷', keep: true } : null; },

  // ---- 看穿 ----
  focus() { if (this.xT > 0 || this.gauge < 1) return; this.cancel(); this.go('all', .35); this.gauge = 0; this.fastT = 0; this.xT = EYE; this.used++; this.flash = .4; this.forecast(); A.focus(); },
  open() { if (!(this.xT > 0)) return; this.xT = 0; this.fastT = TUNE.fast; this.flash = .3; A.unfocus(); },

  // ---- 提示 ----
  lead() { if (this.over || this.endT > 0) return null; if (this.cur) return this.cur.done ? null : this.cur; const F = this.shown_(); return F.length ? F.reduce((a, f) => this.gain(f) > this.gain(a) ? f : a) : null; }, // 一次只管一处：手上这处，不然就是眼前最该先修的
  shown_() { return this.open_().filter(f => f.t > .5); },
};
