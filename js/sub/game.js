// 深潜器的规则：镜头、手势、关门开门、递零件、找到钢球、每帧推进。故障在 faults.js，流程在 mission.js，数值在 sim.js
import { THREE, V, TAU, clamp, lerp, rnd, sm, damp } from '../kit.js';
import { why } from '../hud.js';
import { S as A } from './audio.js';
import L from './layout.js';
import { Sim, D0, SILL, LINE, RED, TUNE, blank, ahead, ELEC, GAS, MOTOR, PUMP, CREW } from './sim.js';
import { story } from './mission.js';
import { grip, close, size, buzz, flat, PUMP as PULL } from './bite.js';
import { wire, fits, begin, offer, takePart, givePart, shots, far, lit, HALT } from '../chain.js';
import { GR, XR, PU } from './tools.js';

const SHOTS = 2; // 续命针几支
const hyp = Math.hypot, FOV = 36, TN = Math.tan(FOV / 2 * Math.PI / 180), UP = V(0, 1, 0), FRONT = V(0, .04, 1).normalize();
export const COMPS = L.comps, NAME = COMPS.map(c => c.name);
export const P = (k, x, y, z = 0) => V(COMPS[k].c[0] + x, COMPS[k].c[1] + y, z);                       // 舱内坐标 → 世界
export const wall = (k, x, y) => -Math.sqrt(Math.max(0, COMPS[k].ri ** 2 - x * x - y * y));            // 舱壁在这一点的深度
export const CORE = V(L.core.c[0], L.core.c[1], L.core.z), PORT = V(L.core.c[0] + L.port[0], L.core.c[1] + L.port[1], L.port[2] + .03);
export const D2 = (a, x, y) => hyp(x - a.x, y - a.y);
export const quick = () => 1;
const fresh = () => ({ box: 0, soot: 0, rope: null, mud: 0, bear: { dirt: 0, dry: 0 }, wall: null, foam: null, core: null }); // 坏处现在什么样，parts.js 照着画
const aim = (p, l) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(p, l, UP));

const PLEA = { 1: () => !G.sim.shut && !G.hud.held, 2: () => G.sim.shut };
export const G = {
  state: 'menu', now: 0, tt: 0, faults: [], view: 'menu', ct: 1, az: 0, el: 0, sim: new Sim(false), e: blank(), hard: false, bits: fresh(),
  dark: 0, flash: 0, shake: 0, rv: null, ro: 0, list: 0, tweens: [], sayT: 9, slow: 1, spray: 0, got: null, tip: null, vp: { x: 0, y: 0 }, cur: null, held: null, weld: null, fl: 1, bk: null, w: 1, h: 1,
  fire: false, spin: 0, kick: 0, // fire 手里是橙火；spin 套筒转了多少；kick 敲那一下往后顿；ro 船身晃的速度；list 船歪了多少
  E: null, // 这一场自己的东西，见 story.js。界面要的仪表、目标、进度、判输的字都从它拿
  get gauge() { return this.E?.gauge ?? null; }, get goal() { return this.E?.goal; }, get progress() { return this.E?.progress; }, get failText() { return this.E?.fail || ''; }, get advice() { return this.E?.advice; }, miniMark(g) { this.E?.mini(g); }, paint(p) { this.E?.paint(p); },
  get tool() { return this.hud.tool; }, get fz() { return this.hud.touch ? 1.3 : 1; }, get cap() { return this.hard ? 3 : 2; }, // cap 同时最多坏几处：两根手指点得过来
  m: { pump: 0, motor: 0, open: 0, pulse: 0, lever: 0, iron: 0, roll: 0, slosh: 0, door: 0, cw: 0 }, // 机器上会动的东西

  // ---- 坐标 ----
  scr(v) { const p = v.clone().project(this.cam), d = -v.clone().applyMatrix4(this.cam.matrixWorldInverse).z; return { x: (p.x * .5 + .5) * this.w, y: (.5 - p.y * .5) * this.h, d, k: this.h / 2 / TN / Math.max(.1, d) }; },
  wld(x, y, D) { const q = V(x / this.w * 2 - 1, 1 - y / this.h * 2, .5).unproject(this.cam).sub(this.cam.position).normalize(), f = V(0, 0, -1).applyQuaternion(this.cam.quaternion); return q.multiplyScalar(D / Math.max(.2, q.dot(f))).add(this.cam.position); },

  // ---- 镜头：一堆点从某个方向看过去，刚好放进屏幕上的一块地方 ----
  frame(P, n, B) { // P 点，n 朝向镜头的方向，B {l r t b}。返回机位和 look 落在屏幕哪里
    const f = n.clone().normalize(), r = UP.clone().cross(f).normalize(), u = f.clone().cross(r), F = this.h / 2 / TN, C = P.reduce((a, p) => a.add(p), V()).multiplyScalar(1 / P.length), Q = P.map(p => { const o = p.clone().sub(C); return [o.dot(r), o.dot(u), o.dot(f)]; });
    const box = d => { let l = 1e9, R = -1e9, t = -1e9, b = 1e9; for (const [x, y, z] of Q) { const k = F / Math.max(.3, d - z); l = Math.min(l, x * k); R = Math.max(R, x * k); t = Math.max(t, y * k); b = Math.min(b, y * k); } return { l, r: R, t, b }; }; let a = 1, c = 80; for (let i = 0; i < 30; i++) { const d = (a + c) / 2, q = box(d); q.r - q.l > B.r - B.l || q.t - q.b > B.b - B.t ? a = d : c = d; } const q = box(c);
    return { look: C, d: c, ox: (B.l + B.r) / 2 - (q.l + q.r) / 2, oy: (B.t + B.b) / 2 + (q.t + q.b) / 2 };
  },
  // 拿探针找的三片地方：要找的那一片留在工具栏上面，手指在下面走得开
  fit(v) {
    const B = this.hud.box.open, w = this.w, h = this.h, S = L.spools, W = L.wall; if (v === 'wall') { const x = Math.min(w * .5 - 96, h * .62); return this.frame([W.x[0], W.x[1]].flatMap(x => [W.y[0], W.y[1]].map(y => P(GAS, x, y, W.z))), FRONT, { l: w / 2 - x, r: w / 2 + x, t: B.t + h * .05, b: B.b - h * .14 }); }
    if (v === 'foam') { const F = L.foam, y = h * .36; return this.frame([F[0], F[F.length - 1]].map(([x, y], i) => V(x + (i ? .30 : -.30), y, .03)), FRONT, { l: Math.max(64, w * .10), r: w - Math.max(64, w * .10), t: y - 40, b: y + 40 }); }
    const y = h * .40, x = clamp(w * .16, 100, 150); return this.frame([S.x[0] - .02, S.x[3] + .02].map(x => V(CORE.x + x, CORE.y + S.y + .02, S.z)), FRONT, { l: w / 2 - x, r: w / 2 + x, t: y - 60, b: y + 60 });
  },
  face(a, e) { return V(.72 + a, .15 + e, 1).normalize(); }, // 标题画面从哪边看船，a e 是慢慢摆动的量
  target(v) {
    let look, n, d, x = this.w / 2, y = this.h / 2, m = 1; const id = [this.w, this.h, this.hud && this.hud.box.id].join(); if (this.sid !== id) { this.sid = id; this.fits_ = {}; }
    if (v === 'menu') { const T = this.ui.title(), a = this.tt * .24; d = T.d; look = V(...T.look); n = this.face(Math.sin(a) * T.az, Math.sin(a * .7) * T.el); x = T.x; y = T.y; }
    else if (v === 'all') { const Q0 = this.ui.put('all'), Q = this.E && this.state !== 'menu' ? this.E.camera(Q0) : Q0; d = this.h / 2 / TN / Q.s; look = V(Q.at[0], Q.at[1], .1); n = V(.05, .06, 1); x = Q.x; y = Q.y; }
    else { const s = this.fits_[v] ||= this.fit(v); ({ look, d } = s); n = FRONT.clone(); x = s.ox; y = s.oy; m = .3; }
    n.normalize(); n.applyAxisAngle(UP, this.az * m); n.applyAxisAngle(V(1, 0, 0), this.el * m); const pos = look.clone().addScaledVector(n, d); return { pos, q: aim(pos, look), d, x, y };
  },
  go(v, dur = .7) { if (v === this.view && this.ct >= 1 && !this.cur) return; if (v === this.view && this.cur) dur = .35; this.mark(); this.view = v; this.cd = dur; this.az = this.el = 0; this.cancel(); if (this.state === 'play' && dur > .4) A.whoosh(); },
  mark() { this.from = { pos: this.cam.position.clone(), q: this.quat ? this.quat.clone() : this.cam.quaternion.clone(), x: this.vx, y: this.vy }; this.ct = 0; }, // 镜头从现在的位置出发
  camera(dt) {
    const f = this.cur, t = f ? close(f) : this.target(this.view), c = this.cam; let k = 1; if (this.ct < 1) { this.ct = Math.min(1, this.ct + dt / this.cd); k = f ? 1 - (1 - this.ct) ** 3 : sm(0, 1, this.ct); c.position.lerpVectors(this.from.pos, t.pos, k); c.quaternion.slerpQuaternions(this.from.q, t.q, k); } else { c.position.copy(t.pos); c.quaternion.copy(t.q); } this.quat = c.quaternion.clone();
    this.near = damp(this.near || 0, f ? 1 : 0, 9, dt); const s = this.shake * .0015 / (f ? 2.4 : 1); c.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(-s, s) + Math.sin(this.now * .6) * .003 * (1 - this.near), rnd(-s, s), this.state === 'play' ? -this.list : 0))); this.shake = Math.max(0, this.shake - dt * 14);
    this.vx = this.ct < 1 && this.from.x != null ? lerp(this.from.x, t.x, k) : t.x; this.vy = this.ct < 1 && this.from.y != null ? lerp(this.from.y, t.y, k) : t.y; c.aspect = this.w / this.h; c.fov = FOV; c.setViewOffset(this.w, this.h, this.w / 2 - this.vx, this.h / 2 - this.vy, this.w, this.h); c.updateMatrixWorld(); this.dist = t.d;
  },

  // ---- 过程 ----
  say(s, m = 'calm', who, ok) { this.sayT = 0; this.plea = ok ? { s, ok: PLEA[ok] || ok } : null; this.hud.say(s, m, who); A.radio(); if (m === 'panic') A.low(); }, yell(s, m = 'alert', ok) { this.say(s, m, 'partner', ok); }, // say 是小机器人，yell 是船里的老周
  // 叫人做一件事的话带着 ok：这话眼下还算不算数。1 关门，2 开门，或者一个函数。照做了、局面变了，气泡当场收掉
  heed(force) { const p = this.plea, H = this.hud; if (!p || !force && p.ok()) return; this.plea = null; if ((H.pals ? H.e.say : H.e.line).textContent === p.s) H.sayT = 0; },
  get asks() { return this.turn || this.nag ? this.sim.shut ? 2 : 1 : 0; }, // 键这会儿在催什么：1 关门，2 开门
  tween(o, k, to, t, f) { this.tweens = this.tweens.filter(w => w.o !== o || w.k !== k); this.tweens.push({ o, k, a: o[k], b: to, t: 0, d: t, f }); },
  add(f) { this.faults.push(f); f.born && f.born(); this.plan = null; return f; },
  open_() { return this.faults.filter(f => !f.done); },
  sink(m) { if (!this.sim.hang) this.sim.d = Math.max(0, this.sim.d - m); this.shake = Math.max(this.shake, 5); },
  rate(q, p, o = {}) {
    const w = o.w || 1; this.tally[q]++; this.qs.push([q, w]);
    if (q >= 3) { this.combo++; this.maxC = Math.max(this.maxC, this.combo); } else if (q < 2) { this.combo = 0; this.sink(q ? 12 : 24); }
    this.score += [0, 40, 120, 240, 400][q] * w * (1 + Math.min(10, this.combo) * .08) | 0; A.rate(q, this.combo); const v = p.clone(); this.score += this.hud.pop(() => this.scr(v), q, q >= 3 ? this.combo : 0);
  },
  note(s, p, q = 1) { const v = p.clone(); this.hud.note(() => this.scr(v), s, q); },
  bead(f, j) { if (j % 2 === 0) this.boat.bead(f.at(j), this.now); },
  jolt(v = 9) { this.shake = Math.max(this.shake, v * 1.6); this.m.slosh = Math.max(this.m.slosh, v / 9); this.ro += rnd(.05, .10) * v * (Math.random() < .5 ? -1 : 1); if (v >= 8) { A.buckle(); this.boat.dent && this.boat.dent(1); } },
  redo(f) { this.plan = null; if (this.cur === f) this.hud.flash([].concat(f.need())[0], 'ask'); }, // 要用的工具变了：重新推演，工具栏闪一下

  start(hard) {
    this.hud.start(hard); this.cancel(); this.state = 'menu'; this.E?.drop(); this.E = null; this.faults.forEach(f => f.gone && f.gone()); this.fog.clear();
    Object.assign(this, { state: 'play', hard: !!hard, sim: new Sim(hard), e: blank(), faults: [], tweens: [], bits: fresh(), dark: 0, flash: 0, shake: 0, rv: null, ro: 0, list: 0, got: null, combo: 0, maxC: 0, score: 0, qs: [], tally: [0, 0, 0, 0, 0], time: 0, over: false, why:null, plea:null, paused: false, wait: null, sayT: 9, cue: 0, held: null, weld: null, cur: null, bk: null, fl: 1, endT: 0, low: D0, warned: 0, shown: 0, plan: null, planT: 0, black: false, rise: false, im: null, brT: 0, grT: 6, fire: false, kick: 0, crew: 0, way_: 0, tips: { gasp: 0 } });
    Object.assign(this.m, { open: 0, lever: 0, iron: 0, slosh: 0, roll: 0, door: 0 }); this.boat.reset(); shots.start(PORT, SHOTS); this.E = story(); this.run = this.E.run(); this.view = 'menu'; this.ct = 1; this.go('all', 1.6);
  },
  menu(ease) { this.im = null; this.start(false); this.hud.stop(); this.state = 'menu'; this.E.drop(); this.E = this.run = null; this.tt = 0; if (ease) this.go('menu', 1.1); else { this.view = 'menu'; this.ct = 1; this.camera(0); } A.quiet(); }, // 标题画面。先把镜头摆好：直接开场时才不会从原点飞出来
  // ---- 咬住：点中一处，镜头推近，工具飞过去；松开之前，手在屏幕哪里动都算数 ----
  aim(f) { if (this.cur === f && !this.endT) return; const far = f.view !== this.view; this.free(); this.mark(); this.cd = far ? .6 : .32; this.far = far; this.cur = f; this.E?.aimed(f); if (far) { this.view = f.view; this.az = this.el = 0; A.whoosh(); } },
  bite(f) { this.E?.bitten(); begin(f); if (grip.mode === 'turn') grip.ang = .55; this.fl = this.far ? -1.4 : 0; this.far = false; },
  // ---- 递零件：要换新的那一步，小机器人手里拿着它；拿抓钳点一下，就夹在抓钳上 ----
  get offer() { return offer(); },
  // ---- X光探针：拿起来，镜头自己靠近藏着毛病的那一片；换别的工具就退回去 ----
  get scan() { return this.faults.find(f => f.blind && f.x && !f.done) || null; }, get close() { return this.view === 'wall' || this.view === 'foam' || this.view === 'core'; },
  pick() { A.sel(); const s = this.scan; if (this.tool === XR) { if (s?.x && s.view != null && !s.done) this.go(s.view); } else if (this.close) this.go('all'); },
  stroke(f, k, dk) { if (this.held === f && f.stroke) f.stroke(k, dk); }, suck(v) { A.suck(v); },
  snap() { const f = grip.t; f.bt = this.now; A.bite(); buzz(18); },
  bounce(f) { const n = f.no = (f.no || 0) + 1; this.bk = { f, t: 0 }; A.wrong(); if (n < 2 && !this.hard) return; f.bad++; this.combo = 0; this.sink(10); }, // 标准里头一回算“先点零件再挑工具”，不罚
  free() { grip.free(); this.held = this.weld = this.cur = null; this.endT = 0; },
  grips(dt) {
    this.hud.step(dt); this.kick = Math.max(0, this.kick - dt * 7); { const a = grip.t && grip.mode === 'turn' ? grip.ang : null; if (a != null && this.a0 != null) { let d = a - this.a0; d -= TAU * Math.round(d / TAU); this.spin += d; } this.a0 = a; } if (this.fl < 1 && grip.t) { this.fl = Math.min(1, this.fl + dt / .17); if (this.fl >= 1) this.snap(); } if (this.bk && (this.bk.t += dt) > .42) this.bk = null;
    const f = this.cur; if (!f) return; if (this.endT > 0) { if ((this.endT -= dt) <= 0) { this.endT = 0; this.go(this.view); } return; }
    if (f.done) { grip.free(); this.held = this.weld = null; buzz(24); this.endT = f.aid ? .16 : .42; if (f.aid) shots.again(); return; } // 停一下，看清楚修好了再退回去
    if (grip.t && !fits(f)) { grip.free(); this.held = this.weld = null; } // 这一步做完，下一步要换别的工具：镜头不动，等着
  },
  press(f, x, y) { this.vp = { x, y }; f.idle = 0; f.touched = 1; if (f.down(x, y) === false || f.done) return false; this.held = f; return true; },
  drag(f, x, y) { this.vp = { x, y }; if (this.held !== f) return; f.move && f.move(x, y); },
  lift(f) { const h = this.held === f; this.held = this.weld = null; if (h && f.up) f.up(); },
  // ---- 续命针：规矩在 ../chain.js 的 shots。五秒里水不进、船不沉，老周照样越来越闷。护板打开以后注油口跟着转走，打不了 ----
  get doses() { return shots.n; }, get aid() { return shots.aid; }, get port() { return !this.over && !this.rv && !this.E?.afloat && this.view === 'all' && this.m.open < .05; },
  find(x, y) { // 点到哪一处：最近的算，差五十六像素以内都算；都不够近，点在哪个舱的窗里就算那个舱的
    let b = null, bd = 1e9; const lim = grip.t ? 40 : this.hud.REACH; for (const f of shots.open(this.tool) && this.port ? [...this.faults, shots.aid] : this.faults) { if (f.done || f.blind || this.E?.later(f) || (this.E?.solo && this.E.mute(f)) || f.view !== this.view) continue; const s = this.scr(f.a()); let d = far(f, x, y); if (d > Math.max(lim, size(f) * s.k + 24)) continue; d -= fits(f) ? 14 : 0; if (d < bd) { bd = d; b = f; } }
    if (!b && !this.cur && this.view === 'all') b = this.faults.find(f => { if (f.done || f.blind || f.keep || this.E?.later(f) || (this.E?.solo && this.E.mute(f)) || !(f.k >= 0)) return false; const c = COMPS[f.k], q = this.scr(V(c.c[0], c.c[1], .3)); return D2(q, x, y) < c.r * q.k; }) || null; return b;
  },
  gather(skip) { const e = blank(); for (const f of this.faults) if (!f.done && f !== skip && f.fx) f.fx(e); e.rise = this.rise; if (this.black) e.black = true; return e; },

  step(dt) {
    const H = this.hud, play = this.state === 'play', talk = H.calling, ice = play && !talk && H.frozen; this.now += dt; const sl = this.slow = ice ? .05 : this.rv ? .3 : this.E?.slow || 1, gd = dt * sl, m = this.m, s = this.sim; this.sayT += dt; this.fire = lit(); this.flash *= Math.exp(-dt * 5.5);
    for (const w of this.tweens.slice()) { w.t = Math.min(1, w.t + (ice ? 0 : dt) / w.d); w.o[w.k] = lerp(w.a, w.b, sm(0, 1, w.t)); if (w.t >= 1) { this.tweens = this.tweens.filter(x => x !== w); w.f && w.f(); } }
    m.slosh = Math.max(0, m.slosh - gd * .22); this.ro += (-m.roll * 5 - this.ro * .9) * gd; m.roll += this.ro * gd * .12; m.door = damp(m.door, play && s.shut ? 1 : 0, 9, dt); this.list = damp(this.list, this.E ? this.E.tilt : 0, 1.6, gd); // 船身摇晃，水面跟着斜；list 是这一场要船歪多少
    this.machines(gd); this.camera(dt); this.spray = 0;
    // 钢球特写锁住操作时也锁住进水、余氧、冷冻时间和失败计时。关门状态原样交回。
    if (this.rv) {
      this.show_(dt);
      H.step(dt);this.loops(dt);return;
    }
    if (!play) { this.dark = 0; this.tt += dt; this.mist(dt); if (this.state === 'win') this.ashore(dt, gd); this.loops(dt); return; }
    if (this.over) { this.ot += dt; this.mist(dt); this.E.over_?.(dt); /* 输了以后各场自己的收场，比如箱子掉下去 */ if (this.why === 'crush') this.crush(dt); else this.dark = damp(this.dark, 1, 3, dt); if (this.ot > (this.why === 'crush' ? 4.1 : 2.6) && !this.shown) { this.shown = 1; this.ui.fail(); } this.loops(dt); return; }
    if (talk || ice) { H.step(dt); this.loops(dt); return; } // 说话的时候、教学还没点的时候，水停在原地
    this.time += gd;
    while (!this.wait || this.wait(gd)) { const r = this.run.next(); if (r.done) { this.wait = () => false; break; } if (typeof r.value === 'number') { let t = r.value; this.wait = d => (t -= d) <= 0; } else this.wait = r.value; break; } // 产出数字就等几秒，产出函数就等到它为真
    if (this.state !== 'play') return;
    for (const f of this.faults.slice()) f.upd(shots.lag(f, gd)); const n0 = this.faults.length; this.faults = this.faults.filter(f => !f.dead); if (n0 !== this.faults.length) this.plan = null; // 针打下去的五秒，坏处都停在原地
    const e = this.e = this.gather(), pw = s.power;
    // 破水后任务已完成。只保留浪花和机械臂的表演，不再消耗上浮电池。
    if(!this.E.afloat)s.step(gd,e);
    shots.step(gd);
    this.E.step(s.still > 0 ? 0 : gd, gd); if (this.state !== 'play' || this.over) return;
    if (pw && !s.power) { e.black || A.blackout(); this.flash = .25; } if (!pw && s.power) A.lamp(true); { const q = s.hush && s.shut; this.dark = damp(this.dark, !s.power ? 1 : q ? .55 : 0, s.power && !q ? 4 : 14, dt); }
    this.grips(dt); this.fogs(dt, gd); if (this.held && this.held.hold && grip.touch) this.held.hold(gd, this.vp.x, this.vp.y, dt); this.think(gd); this.coach(gd); this.heed(); this.E.fade(gd);
    if (s.d <= 0) this.lose('crush'); else this.E.judge();
    if (s.d < 300 && !this.warned && !this.rise && !this.rv) { this.warned = 1; A.low(); A.alarm(); !this.E?.gate && this.sayT > 1.5 && this.yell('壳子在响，快压溃了！', 'panic'); } if (s.d > 420) this.warned = 0; this.loops(dt);
  },
  // 该换门了：左下角的键跟着闪，旁边写几个字。什么时候该换由这一场说了算
  get turn() { return !this.over && !this.rv && this.way_ > 0; }, get nag() { return this.cue > 0 && !this.over && (!this.E?.busy || this.E.urgent(this.cue)); }, // nag：老周喊了换门，键跟着闪
  // ---- 门放错了，当场看得见、听得见 ----
  coach(gd) {
    const s = this.sim, T = this.tips, E = this.E; if (this.cue && (s.stuck > 0 || (this.cue === 1) === s.shut)) this.cue = 0; /* 老周喊了关门、开门，键跟着闪，换了就停 */ if (s.ev === 'burst') { this.hud.hold(false); A.door(false); A.gasp && A.gasp(); this.flash = .2; this.shake = 12; this.plan = null; this.yell(s.faint > 1 ? '再憋一次我就倒了！' : '憋不住了，我开门了！', 'panic'); }
    const w = this.way_ = s.stuck > 0 ? 0 : E.want(); if (w && E.busy && !E.urgent(w)) this.way_ = 0; E.advice = this.way_ ? E.words(this.way_) : '';
    if (E.talk && !E.solo) { const lv = s.lv[CREW], c = lv > LINE ? 3 : lv > SILL ? 2 : lv > .30 ? 1 : 0; if (this.rv) { this.crew = c; return; } /* 看钢球的时候什么都按不了，不催 */ if (c > this.crew) { this.crew = c; A.alarm(); this.yell(['水漫到我脚下了！', '水到我腰了，快！', '水到脖子了！'][c - 1], 'panic'); } else if (lv < .22) this.crew = 0; }
    if (s.air > .82 && s.shut && !T.gasp && !E.solo && !E.vent && !E.gate && !this.rv) { T.gasp = 1; this.yell('我快喘不上气了，开门！', 'panic', 2); this.cue = 2; } if (s.air < .5) T.gasp = 0;
    if (this.hard || this.sayT < 3 || E.solo || E.vent || E.gate || this.asks) return; // solo：眼下只许催这一件事，别的提示都等着
    if (!E.told('part') && !this.got && !grip.t && this.offer && (this.cur ? this.cur.want : 1)) { E.tell('part'); this.say('用抓钳接住，直接拖进圈里。', 'alert', '', () => !!this.offer && !this.got); }
  },
  // 泵、电机的转动，以及柱塞到顶的那一响
  machines(gd) {
    const m = this.m, s = this.sim, play = this.state === 'play', black = play && this.e.black, rope = play && this.bits.rope && !(this.bits.rope.frost >= 1); // 缠着绳子：一抽一抽；冻脆以后停住
    this.pr = damp(this.pr ?? .9, black || play && this.bits.rope && !rope ? 0 : rope ? .34 : s.power ? .62 + .38 * s.pumpEff : .46, 2.2, gd); this.mr = damp(this.mr ?? 1, !play ? 1 : s.motorEff, 1.4, gd);
    const a0 = m.pump, st0 = Math.floor(a0 * 6); m.pump += this.pr * gd * (rope ? Math.max(0, Math.sin(this.now * 6.4)) * 2.6 : 1); m.motor += this.mr * gd * 2.4; m.pulse += gd / 1.35;
    for (let i = 0; i < 3; i++) if (Math.floor(a0 - i / 3) !== Math.floor(m.pump - i / 3)) { this.beat = i; this.beatT = 1; if (this.state !== 'done') A.thump(i, play ? rope ? .2 : s.pumpEff : .7); }
    this.beatT = Math.max(0, (this.beatT || 0) - gd * 3.2); if (black || this.rv) return; /* 拉了总闸，配乐也停 */ if (Math.floor(m.pump * 6) !== st0) A.step(this.stepN = (this.stepN || 0) + 1, play ? clamp((this.open_().length ? .9 : .4) + (1 - s.d / D0) * 1.3 + this.dark * .3, 0, 2.4) : .3, false);
  },
  // 往后推演：每帧算一处，算完一轮再从头来
  think(gd) { if ((this.planT -= gd) <= 0 || !this.plan) { this.planT = .6; const L = this.open_().filter(f => f.fx); this.plan = { base: ahead(this.sim, this.gather()), q: L.slice() }; } const f = this.plan.q.pop(); if (f) f.save = this.saves(f, this.plan.base); },
  saves(f, b) { if (f.boss) return 60; return Math.max(.1, b.loss - ahead(this.sim, this.gather(f)).loss + (f.ft > 0 ? 30 : 0)); }, // 冰还没断的先焊完
  forecast() { const b = ahead(this.sim, this.gather()); this.plan = { base: b, q: [] }; for (const f of this.open_().filter(f => f.fx)) f.save = this.saves(f, b); },
  gain(f) { return f.pri ?? (f.save || .1) / (f.fix || 3); }, // 每花一秒能少掉多少，越大越该先救

  lose(why) {
    this.heed(true); this.over = true; this.why = why; this.rv = this.got = null; this.ot = 0; this.shown = 0; this.cancel(); this.hud.mood('panic'); this.ui.lost(true); this.go('all', .5); A.quiet();
    if (why === 'crush') { this.im = [0, 0, 0, 0, 0, 0]; const v = this.sim.lv; this.ord = [0, 1, 2, 3].sort((a, b) => v[a] - v[b]).concat(4).map((k, i) => [k, [.55, 1.0, 1.35, 1.65, 2.5][i]]); A.groan(1.6); this.shake = 10; } else { A.blackout(); A.breath(1, 1); }
  },
  // 压溃：耐压球一个接一个内爆，空的先塌（里外压差最大），载人球撑到最后
  crush(dt) {
    const s = this.sim; while (this.ord.length && this.ot > this.ord[0][1]) { const k = this.ord.shift()[0], c = COMPS[k], last = k === 4, p = V(c.c[0], c.c[1], .3); this.im[k] = 1; if (last) this.im[5] = 1; this.flash = last ? .9 : .5; this.shake = last ? 34 : 22; this.ro += (k % 2 ? 1 : -1) * (last ? 1.6 : .8); this.boat.implode(k); this.fx.implode(p, c.ri, last ? 90 : 46); last ? A.crush() : A.bang(this.im.filter(Boolean).length); }
    for (let k = 0; k < 5; k++) s.lv[k] = Math.min(1, s.lv[k] + dt * (this.im[k] ? 5 : .04)); if (this.im[4]) { s.vs = damp(s.vs, 9, 1.2, dt); this.dark = damp(this.dark, 1, 4, dt); } this.shake = Math.max(this.shake, this.im[4] ? 0 : 5);
  },
  win() {
    this.cancel(); this.rv = this.got = null; this.state = 'win'; this.wt = 0; this.shown = 0; A.win(); this.go('all', 1.6); let a = 0, b = 0; this.qs.forEach(([q, w]) => { a += [0, .35, .65, .88, 1][q] * w; b += w; }); a = b ? a / b : 0; const s = this.sim, m = this.E.mark(), sp = clamp(m.v);
    const v = a * .62 + sp * .30 + (1 - Math.min(2, s.faint) / 2) * .08; this.score += Math.round(sp * 4800) + (2 - Math.min(2, s.faint)) * 400; this.E.progress = 1; this.res = { rank: v >= .92 ? 'S' : v >= .80 ? 'A' : v >= .64 ? 'B' : 'C', note: why(this.qs, v, .62, [.92, .80, .64], m.note, m.miss), v, low: sp, faint: s.faint, flips: s.flips, time: this.time, tally: this.tally, maxC: this.maxC, score: this.score }; this.ui.win(); this.hud.over();
  },
  // 赢了：这一场自己的收尾演完，就出结算
  ashore(dt, gd) {
    const s = this.sim; this.wt += dt; this.az = Math.sin(this.wt * .22) * .12; for (let k = 0; k < 5; k++) s.lv[k] = Math.max(0, s.lv[k] - dt * .10); const busy = this.E.closing(dt, gd);
    if (this.wt > 2.4 && !busy && !this.shown) { this.shown = 1; this.ui.result(this.res); }
  },

  // ---- 声音跟着状态走 ----
  loops(dt = 1 / 60) {
    const s = this.sim, live = this.state === 'play' && !this.over && !this.paused, deep = 1 - clamp(s.d / D0), hold = this.hud.calling || this.rv, black = live && this.e.black; if (hold) { for (const k of ['jet', 'jetlow', 'fall', 'slosh', 'spray', 'weld', 'oil', 'fire', 'fan', 'grind', 'air']) A.loop(k, 0); A.loop('sea', this.rv ? .12 : .4, 90); A.motor(0); return; }
    const near = this.cur ? this.cur.k : null, any = this.faults.filter(f => !f.done && f.flow), st = s.still > 0; let j = 0, jl = 0; for (const f of any) { const q = f.flow() / .10 * (near == null ? .55 : near === f.k ? 1 : .2), uw = f.a().y < this.surf(f.k); if (uw) jl += q; else { j += q * .8; jl += q * .35; } }
    const px = v => clamp((this.scr(v).x / this.w - .5) * 1.6, -.85, .85), hot = any.slice().sort((a, b) => b.flow() - a.flow())[0], F = this.open_(), has = n => F.some(f => f.constructor.name === n); if (hot && live) { const v = px(hot.a()); A.pan('jet', v); A.pan('jetlow', v * .7); } if (live) for (const [k, c] of [['fire', ELEC], ['fan', GAS], ['grind', MOTOR]]) A.pan(k, px(V(COMPS[c].c[0], COMPS[c].c[1], 0)));
    const core = has('Core'); A.loop('sea', this.state === 'menu' ? .5 : (.45 + deep * .5) * (black ? .5 : 1), 100 + deep * 90); A.loop('jet', live && !st ? clamp(j, 0, 1.1) : 0); A.loop('jetlow', live && !st ? clamp(jl + (this.e.seep ? .35 : 0) + (this.e.sea ? .5 : 0), 0, 1.2) : 0); A.loop('fall', live && !st ? clamp(s.flow.reduce((a, v) => a + Math.abs(v), 0) * 12) : 0); A.loop('slosh', live ? clamp(Math.max(...s.lv) * .4 + this.m.slosh * .6) : 0);
    A.loop('spray', live && this.spray ? 1 : 0); A.loop('weld', live && this.weld ? 1 : 0); A.loop('fire', live && this.e.fire ? .9 : 0); A.loop('fan', live && !s.shut && s.power ? .8 : this.state === 'menu' ? .5 : 0); A.loop('grind', live && has('Bearing') ? near === MOTOR ? 1 : .4 : 0); // 门开着才有风声
    A.motor(this.over ? 0 : this.mr * (this.state === 'menu' ? .5 : 1), has('Bearing') ? .8 : 0); A.muffle(live && core && this.view === 'core'); if (!live) return;
    if ((this.grT -= dt * (.6 + deep * 2.2)) < 0) { this.grT = rnd(5, 11); if (!black) A.groan(.3 + deep * .8); if (deep > .35) { this.shake = Math.max(this.shake, 2 + deep * 4); this.boat.dent && this.boat.dent(.25); } }
    const v = Math.max(s.air, black ? .4 : 0); if (v > .3 && (this.brT -= dt) < 0) { this.brI = !this.brI; const q = clamp((v - .3) / .7); this.brT = lerp(2.0, .85, q); A.breath(this.brI, .25 + q * .75); } if (Math.random() < dt * .5 * s.lv.reduce((a, v) => a + (v > .02 ? 1 : 0), 0)) A.drip(); // 老周的呼吸跟着那一圈走
  },
  surf(k) { if (!(k >= 0)) return -9; const c = COMPS[k]; return c.c[1] - c.ri + 2 * c.ri * this.sim.lv[k]; }, // 水面高度，世界坐标

  // ---- 挡视线：关着门闷过红线，舱里结白雾；电池起火，满舱黑烟。拿着气压枪在哪都行，往回一拉就吸走 ----
  get airy() { return !this.close && this.fog.ready(); }, get air() { return this.fog.air; },
  mist(dt) { const s = this.sim, live = this.state === 'play' && !this.over && !this.rv, V_ = f => !f.done && !f.blind && f.view === this.view, d = s.still > 0 ? 0 : dt; this.fog.step(d, s.shut && s.air > RED, live ? this.faults.filter(f => V_(f) && !f.keep && f.k >= 0 && !(f.constructor.name === 'Cell')) : []); },
  fogs(dt, gd) {
    const F = this.fog; this.mist(gd); F.pull(dt, !this.close); if (this.held && this.tool === PU) { const q = this.scr(this.held.a()); F.wipe(q.x, q.y, dt); } // 正吸着的那处，雾也跟着散
    if (!grip.t && !this.cur && !this.E.solo && !this.E.vent && !this.asks && F.thick(this.lead()) && !this.E.told('fog') && this.sayT > 1.5) { this.E.tell('fog'); this.say('起雾了，气压枪往回拉。','alert','',()=>!this.asks&&!G.cur&&!this.E?.solo&&!this.E?.vent); this.cry = 1; } if (this.cry && this.hud.sayT <= 0) this.cry = 0; if (this.cry && grip.t) { this.cry = 0; this.hud.sayT = 0; } // 头一回说一声，以后只闪那件工具
  },
  drop() { this.held = this.weld = null; if (grip.on) grip.broke(grip.mode === 'trace' ? .5 : .25); }, cancel() { this.free(); this.hud.cancel(); }, // drop 是故障自己说“这一下断了”，工具还咬着

  // ---- 主阀：找到、拉总闸、钢球夹出来以后飞到镜头前转一圈 ----
  found() { this.say('钢球顶住了阀芯，难怪推不动！', 'alert', '', ()=>!this.e.sea); },
  blackout() { if (this.sim.shut) this.yell('我断了电，先把钢球冻小。','alert',()=>this.sim.shut&&this.E?.core?.st===2); this.tween(this.m, 'lever', 1, .3); A.blackout(); this.flash = .2; this.shake = 6; },
  freed() {
    const n=this.parts.ball;
    this.black=true;this.cue=0;this.heed(true);
    this.rv={t:0,p:n.getWorldPosition(V()),q:n.quaternion.clone(),quick:!!this.ballSeen};
    this.ballSeen=true;this.go('all',this.rv.quick ? .46 : .68);
    this.E.reveal();A.ringOut();
  },
  show_(dt) {
    const r = this.rv, n = this.parts.ball, c = this.cam, D = 1.3; n.visible = true; r.t += dt; this.hud.pops = []; if (r.t > (r.quick ? .65 : 1.26)) r.end ||= r.t;
    const a = sm(0, 1, clamp(r.t / (r.quick ? .37 : .68))), z = r.end ? sm(0, 1, clamp((r.t - r.end) / (r.quick ? .23 : .36))) : 0, p = this.wld(this.w / 2, this.h * lerp(.39, -.6, z), D), q = c.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.16 + Math.sin(r.t * .9) * .10, (1 - a) * -TAU - .17 + .09 * Math.sin(r.t * 1.25), 0))); n.position.lerpVectors(r.p, p, a); n.quaternion.slerpQuaternions(r.q, q, a); n.scale.setScalar(lerp(1, 2 * D * TN * .315 / (this.parts.R * 2), a));
    if (z >= 1) { n.visible = false; n.scale.setScalar(1); this.rv = null; }
  },

  // ---- 点按规则要问的事，规则本身在 ../hud.js ----
  host: {
    live: () => G.state === 'play' && !G.over && !G.paused, ready: () => G.ct >= .6 && !(G.endT > 0) && !G.rv, find: (x, y) => G.airy ? null : G.find(x, y), need: f => f.need(), wrong: (f, k) => k < 0 || G.bounce(f), near: f => G.cur === f,
    close(f) { G.aim(f); }, // 只推近，不咬
    bite(f) { G.aim(f); /* 手里夹的是别处要的零件，先还回去 */ if (f.want && G.got !== f.want) { G.got = null; return; } G.bite(f); }, loose(stay) { if (!stay) { G.go(G.view); return; } grip.free(); G.held = G.weld = null; }, take: takePart, give: givePart,
    home() { if (G.rv || G.close) return; if (G.cur) G.go('all'); }, see(f) { if (G.rv) return; if (f.blind) { if (G.tool === XR) G.go(f.view); else { A.click(.6); G.hud.flash(XR, 'ask'); } return; } if (G.hud.canInspect(f)) G.aim(f); },
    at(x, y) { if (G.close) return true; if (G.airy) { const t = G.find(x, y); if (t) { G.hud.hit(t); return true; } } return false; },
    orbit(dx, dy) { if (G.cur || G.air || G.airy || G.close) return; G.az = clamp(G.az - dx / G.w * 2.0, -.6, .6); G.el = clamp(G.el - dy / G.h * 1.2, -.35, .35); }, dial() { G.host.home(); },
    act(on) { if (G.E?.door?.(on) || !G.sim.set(on)) return; A.door(on); G.shake = Math.max(G.shake, 3); G.plan = null; }, // on 为真是关门
    picked: () => G.pick(), repick: k => { if (k === XR && G.view === 'all') G.pick(); }, hold(on) { G.paused = on; if (on) A.quiet(); }, sound: m => A.setMute(m), voice: (s, m, who) => A.voice && A.voice(s, m, who), again: () => G.ui.go(G.hard), quit: () => G.ui.quit(),
  },
  // ---- 提示 ----
  lead() { if (this.over || this.endT > 0) return null; if (this.cur) return this.cur.done || this.E?.mute(this.cur) ? null : this.cur; if (this.E?.tie) return null; /* 两处一样要紧，先救哪个自己挑 */ const L = this.shown_(); return L.length ? L.reduce((a, f) => this.gain(f) > this.gain(a) ? f : a) : null; }, // 一次只管一处
  shown_() { return this.faults.filter(f => !f.done && !f.blind && !f.keep && !this.E?.mute(f) && f.t > .5 && f.view === this.view); }, // 画面里看得到、该修、现在能修（mute 是这会儿先别碰）的坏处。留着别修的（keep）不催，照样点得中
};
// 公用的连招、探针、雾、续命针（../chain.js、../xray.js、../fog.js）从这里问深潜器的事
wire(G, A, { grip, size, quick, flat, pump: PULL, stepped() { G.plan = null; }, knock() { G.kick = 1; G.spin += 1.4; buzz([12, 18, 26]); }, shot() { G.sim.still = HALT; G.flash = .12; G.plan = null; } });
