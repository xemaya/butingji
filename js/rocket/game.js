// 火箭四场共用的规则：镜头、咬住、递零件、每帧推进。每一场自己的规则在 ep1.js 到 ep4.js，写法见 ep.js；故障在 faults.js
import { THREE, V, TAU, clamp, lerp, rnd, sm, damp } from '../kit.js';
import { why } from '../hud.js';
import { S as A } from './audio.js';
import L from './layout.js';
import { Sim, START, MAX, blank } from './sim.js';
import * as F from './faults.js';
import { runner } from './flight.js';
import { episode } from '../episode.js';
import { Ep } from './ep.js';
import { Rendezvous } from './night.js';
import { Ep1 } from './ep1.js';
import { Ep2 } from './ep2.js';
import { Ep3 } from './ep3.js';
import { Ep4 } from './ep4.js';
import { grip, close, size, buzz, flat, PUMP } from './bite.js';
import { wire, fits, begin, offer, takePart, givePart, shots, far, lit, HALT } from '../chain.js';
import { XR, PU } from './tools.js';

// 头像缺图时换成一个剪影：不报错、不露出裂开的图标
const SHADE = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#2c3b3c"/><circle cx="48" cy="38" r="17" fill="#8fa6a4"/><path d="M14 96c2-24 16-34 34-34s32 10 34 34z" fill="#8fa6a4"/></svg>');
const faces = h => { for (const i of [h.e.pal.querySelector('img'), h.box2.querySelector('.who img')]) if (i && !i.safe) { i.safe = 1; i.addEventListener('error', () => { if (!i.src.startsWith('data:')) i.src = SHADE; }); if (i.src && i.complete && !i.naturalWidth && !i.src.startsWith('data:')) i.src = SHADE; } };
const EPS = [Ep, Ep1, Ep2, Ep3, Ep4], hyp = Math.hypot, FOV = 36, TN = Math.tan(FOV / 2 * Math.PI / 180), SHOTS = 2;
const PR = { Leak: 7, Ice: 5, Seam: 6, Hole: 8.5, Tube: 8.2, Press: 7.5, Pump: 6.5, Clog: 9, Port: 99 }; // 越大越该先修；开了头的先做完
const nm = f => f.kin || f.constructor.name, look = (p, l) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(p, l, V(0, 1, 0)));
export const D2 = (a, x, y) => hyp(x - a.x, y - a.y);

export const G = {
  ep: null, state: 'menu', now: 0, tt: 0, faults: [], reds: [], view: 'menu', ct: 1, az: 0, el: 0, sim: new Sim(false), e: blank(), hard: false, count: {},
  flash: 0, shake: 0, tweens: [], sayT: 9, slow: 1, spray: 0, got: null, tip: null, vp: { x: 0, y: 0 }, cur: null, held: null, weld: null, fl: 1, bk: null, w: 1, h: 1, fire: false, spin: 0, kick: 0, near: 0,
  get tool() { return this.hud.tool; }, get bit() { return grip.t; }, get fz() { return this.hud.touch ? 1.3 : 1; }, get dark() { return false; }, // 手指比鼠标粗，判定放宽
  get gauge() { return this.ep.gauge; }, get goal() { return this.ep.goal; }, get progress() { return this.ep.progress; }, get act() { return this.ep.hush(this.ep.act()); }, get mini() { return this.ep.mini; }, get miniMark() { return this.ep.mark; }, get failText() { return this.why; }, // 界面每帧来问，见 ui.js
  m: { pulse: 0, flame: 1 }, // 机器上会动的东西

  // ---- 坐标 ----
  scr(v) { const p = v.clone().project(this.cam), d = -v.clone().applyMatrix4(this.cam.matrixWorldInverse).z; return { x: (p.x * .5 + .5) * this.w, y: (.5 - p.y * .5) * this.h, d, k: this.h / 2 / TN / Math.max(.1, d) }; },
  wld(x, y, D) { const q = V(x / this.w * 2 - 1, 1 - y / this.h * 2, .5).unproject(this.cam).sub(this.cam.position).normalize(), f = V(0, 0, -1).applyQuaternion(this.cam.quaternion); return q.multiplyScalar(D / Math.max(.2, q.dot(f))).add(this.cam.position); },

  // ---- 镜头：一个全景，咬住才推近；拿探针找的时候靠近要找的那一片 ----
  target(v) {
    let at, n, d, x, y; const e = this.ep?.approach?.eye(this.hud) || (v !== 'menu' && this.ep && this.ep.eye(v)); if (e) { at = V(...e.look); d = this.h / 2 / TN / e.s; x = e.x; y = e.y; n = e.n ? V(...e.n) : V(.05, .08, 1); } else if (v === 'pump0' || v === 'pump1' || v === 'pipe') { const Q = this.ui.scan(v); at = V(...Q.at); d = this.h / 2 / TN / Q.s; x = Q.x; y = Q.y; n = V(.0, .05, 1); }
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
  say(s, m = 'calm', who) { this.sayT = 0; this.hud.say(s, m, who); A.radio(); if (m === 'panic') A.low(); }, yell(s, m = 'alert') { this.say(s, m, 'partner'); }, // say 是小机器人，yell 是唐工
  tween(o, k, to, t, f) { this.tweens = this.tweens.filter(w => w.o !== o || w.k !== k); this.tweens.push({ o, k, a: o[k], b: to, t: 0, d: t, f }); }, later(t, f) { this.lt.push({ t, f }); },
  open_() { const L = this.faults.filter(f => !f.done && !f.dead), t = this.ep && this.state === 'play' && !this.over && !this.ep.film ? this.ep.top() : null; return t && t.label && !t.done && !L.includes(t) ? [t, ...L] : L; }, // 故障牌也照它出：坏处，加上这一场请你动手的那处
  get busy() { return this.open_().filter(f => nm(f) !== 'Port').length; }, has(k, z) { return this.faults.find(f => nm(f) === k && !f.done && !f.dead && (z == null || f.z === z)); },
  // 放一处坏。同一种同一处已经有了、一场出够了，就放不下，返回空
  add(k, z) {
    // 热损坏和结冰可能在同一帧发生。每次分配都按此刻的实际空位判断。
    // 烧穿可以接替同一处裂缝，不再额外占位。
    const c = k === 'Hole' && this.has('Seam', z);
    if (!c && this.open_().length >= this.sim.cap) return null;
    if (k === 'Hole') { if (c) { if (this.cur === c) this.go('all'); c.dead = c.burnt = true; c.gone(); } } else if (z == null && this.has(k) || z != null && this.has(k, z) || (this.count[k] || 0) >= (MAX[k] ?? 9)) return null;
    if (k === 'Tube' && z == null) z = Math.random() < .5 ? 1 : 2; if (this.has(k, z)) return null; if (k === 'Leak') z = undefined; const f = k === 'Leak' ? new F.Leak(this.lk = this.lk === 'K' ? 'H' : 'K') : k === 'Pump' ? new F.Pump(Math.random() < .5 ? 0 : 1) : new F[k](z); this.count[k] = (this.count[k] || 0) + 1; this.sim.last = START[k]; this.faults.push(f); f.born && f.born(); return f;
  },
  icy(k) { const f = this.has('Ice', k); return f ? f.ice : this.sim.ice[k] * .35; }, // 还没出牌子的只画薄霜：厚冰就是坏了
  waste() { this.shake = Math.max(this.shake, 4); },
  rate(q, p, o = {}) {
    const w = o.w || 1; this.tally[q]++; this.qs.push([q, w]); if (q >= 3) { this.combo++; this.maxC = Math.max(this.maxC, this.combo); } else if (q < 2) { this.combo = 0; this.waste(q ? 2 : 4); }
    this.score += [0, 40, 120, 240, 400][q] * w * (1 + Math.min(10, this.combo) * .08) | 0; A.rate(q, this.combo); const v = p.clone(); this.score += this.hud.pop(() => this.scr(v), q, q >= 3 ? this.combo : 0);
  },
  note(s, p, q = 1) { const v = p.clone(); this.hud.note(() => this.scr(v), s, q); },
  jolt(v = 1) { this.shake = Math.max(this.shake, 14 * v); A.buckle(v); },

  // 开局：这一场的东西全部重建。idle 是标题画面，不属于哪一场
  start(hard, idle) {
    this.hT = this.state === 'menu' ? [...this.sim.T] : null; this.hK = 1; this.hud.start(hard); this.cancel(); this.state = 'menu'; this.faults.forEach(f => f.gone && f.gone()); this.fx.a.length = 0; this.fog.clear(); if (this.ep) this.ep.dispose();
    Object.assign(this, { state: 'play', hard: !!hard, e: blank(), faults: [], reds: [], count: {}, lk: null, tweens: [], lt: [], flash: 0, shake: 0, slow: 1, got: null, combo: 0, maxC: 0, score: 0, qs: [], tally: [0, 0, 0, 0, 0], time: 0, over: false, paused: false, sayT: 9, held: null, weld: null, cur: null, bk: null, fl: 1, endT: 0, shown: 0, shy: false, hbT: 0, fire: false, kick: 0, why: '', lamp: null });
    this.body.reset(); shots.start(this.body.bits.capAt, SHOTS); this.view = 'menu'; this.ct = 1;
    faces(this.hud); const n = idle ? 0 : episode('rocket'), E = this.ep = new EPS[n](this, n), fly = runner(E.flow()); this.sim = E.s; this.m.flame = E.flame(); this.hud.P.flip = E.keys; this.hud.palText(); this.run = d => fly(d); this.go('all', 1.4);
    // 先听完这一场的来电，再走倒计时。沿用原有存档时也可以看到新开头。
    if (n >= 3) this.ct = 1;
    const key = 'orbit.rescue.' + n;
    const text = this.hud.currentScene?.opening;
    if (n && text && !this.ui.told[key]) {
      if (n !== 3) {
        E.approach = new Rendezvous(n);
        E.root.add(E.approach.root);
        this.ct = 1;
      }
      const lines = n === 1 ? [
        {text, mood:'alert', face:'assets/crew/radio.svg', name:'站长'},
        {text:'站长，你们六个等我。今天这趟先救人！'},
      ] : [{text, mood:'alert'}];
      this.hud.call(lines, () => {
        if (E.approach) { E.approach.root.visible = false; E.approach = null; this.ct = 1; }
        this.ui.tell(key);
      });
    }
  },
  menu(ease) { this.start(false, true); this.hud.stop(); this.state = 'menu'; this.run = null; this.tt = 0; if (ease) this.go('menu', 1.1); else { this.view = 'menu'; this.ct = 1; this.camera(0); } A.quiet(); }, // 标题画面。ease 是从修理画面慢慢退过去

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
  pick() { A.sel(); const s = this.scan; if (this.tool === XR) { if (s?.x && s.view != null && !s.done) this.go(s.view); } else if (this.close) this.go('all'); },
  stroke(f, k, dk) { if (this.held === f && f.stroke && !this.stall(f)) f.stroke(k, dk); }, suck(v) { A.suck(v); },
  get doses() { return shots.n; }, get aid() { return shots.aid; },
  grips(dt) {
    this.hud.step(dt); this.kick = Math.max(0, this.kick - dt * 7); { const a = grip.t && grip.mode === 'turn' ? grip.ang : null; if (a != null && this.a0 != null) { let d = a - this.a0; d -= TAU * Math.round(d / TAU); this.spin += d; } this.a0 = a; } if (this.fl < 1 && grip.t) { this.fl = Math.min(1, this.fl + dt / .17); if (this.fl >= 1) this.snap(); } if (this.bk && (this.bk.t += dt) > .42) this.bk = null;
    const f = this.cur; if (!f) return; if (this.endT > 0) { if ((this.endT -= dt) <= 0) { this.endT = 0; this.go('all'); } return; }
    if (f.dead && !f.done) { this.go('all'); return; } if (f.done) { grip.free(); this.held = this.weld = null; buzz(24); this.endT = f.aid ? .16 : .42; if (f.aid) shots.again(); return; } // 停一下，看清楚修好了再退回去
    if (grip.t && !this.fits(f)) { grip.free(); this.held = this.weld = null; } // 这一步做完，下一步要换别的工具：镜头不动，等着
  },
  // 有的活要等火关了、油退了才动得了：工具照样咬着，手照样按着，活停在原处，一到时候自己接着走（什么时候停，每场的 still 说了算）
  stall(f) {
    const E = this.ep, m = f.s && f.s.m, no = !f.done && m && m !== 'scan' && E.still && E.still(f); if (no) { f.idle = 0; if (!f.held_) { f.held_ = 1; this.note(E.why ? E.why(f) : '关火接着修', f.a(), 1); } if (m === 'trace') { this.weld = null; this.pin(f); } return true; }
    if (f.held_) { f.held_ = 0; if (m === 'turn') { const s = this.scr(f.a()); f.ta = Math.atan2(this.vp.y - s.y, this.vp.x - s.x); } if (m === 'trace' && this.held === f) this.weld = f; } return false;
  },
  pin(f, n = 0) { if (f.s.m !== 'trace' || grip.t !== f || !grip.v) return; const p = this.scr(f.at(Math.min(f.L.length - 1, f.i + n))), b = grip.base(); grip.dx = p.x - b.x; grip.dy = p.y - b.y; }, // 描线停住的时候，枪口留在焊到的地方，不跟着手跑
  press(f, x, y) { this.vp = { x, y }; f.idle = 0; f.touched = 1; if (this.stall(f) && f.s.m === 'tap') return false; if (f.down(x, y) === false || f.done) return false; this.held = f; return true; },
  drag(f, x, y) { this.vp = { x, y }; if (this.held !== f || this.stall(f)) return; f.move && f.move(x, y); },
  lift(f) { const h = this.held === f; this.held = this.weld = null; if (h && f.up) f.up(); },
  drop(sec) { this.held = this.weld = null; if (grip.on) grip.broke(sec || (grip.mode === 'trace' ? .5 : .25)); }, cancel() { this.free(); this.hud.cancel(); }, // drop 是故障自己说“这一下断了”，工具还咬着
  find(x, y) { // 点到哪一处：最近的算，差五十六像素以内都算。这一场另外能点的（空夹座、好接头）也算；拿着气压枪，总加注口也能点
    let b = null, bd = 1e9; const E = this.ep, lim = grip.t ? 40 : this.hud.REACH, S = [...this.faults, ...E.acts()]; if (shots.open(this.tool) && !E.night && !this.sim.off) S.push(shots.aid);
    for (const f of S) { if (f.done || f.dead || f.blind || f.view !== this.view || f !== this.cur && E.lost && E.lost(f)) continue; const s = this.scr(f.a()); let d = far(f, x, y); if (d > Math.max(lim, size(f) * s.k + 24)) continue; d += this.fits(f) ? -8 : 0; if (d < bd) { bd = d; b = f; } } return b;
  },

  // ---- 由坏处拼出这一帧的状态 ----
  gather() { const e = blank(), h = this.held; e.n = this.busy; e.torch = this.fire && h && h.s && h.s.fire && !this.sim.off ? 1 : 0; for (const f of this.open_()) f.fx && f.fx(e); return e; },
  gain(f) { return (f.pr ?? PR[nm(f)] ?? 5) + (f.jam ? 3 : 0) + (f.st ? 9 : 0) + (f.hot > 0 && f.st ? 4 : 0); },

  step(dt) {
    const H = this.hud, talk = H.calling, ice = this.state === 'play' && !talk && H.frozen, sl = this.slow = ice ? .05 : 1, gd = dt * sl, m = this.m, s = this.sim; this.now += dt; this.sayT += dt; this.flash *= Math.exp(-dt * 5.5); this.spray = 0; this.fire = lit();
    for (const w of this.tweens.slice()) { w.t = Math.min(1, w.t + (ice ? 0 : dt) / w.d); w.o[w.k] = lerp(w.a, w.b, sm(0, 1, w.t)); if (w.t >= 1) { this.tweens = this.tweens.filter(x => x !== w); w.f && w.f(); } } if (!talk && !ice) for (const w of (this.lt || []).slice()) if ((w.t -= dt) <= 0) { this.lt = this.lt.filter(x => x !== w); w.f(); }
    const p0 = m.pulse; m.pulse += gd / .105; if (Math.floor(p0) !== Math.floor(m.pulse) && this.state === 'play' && !this.over && !talk && s.lean && !s.off) A.chug(); this.music(dt); this.ep?.approach?.advance(dt); this.camera(dt);
    if (this.state !== 'play') {
      const E = this.ep; this.tt += dt; if (this.state === 'win') { this.wt += dt; E.after(dt, this.wt); if (this.wt > E.wait && !this.shown) { this.shown = 1; this.ui.result(this.res); } }
      else { m.flame = damp(m.flame, 1, 4, dt); s.T[0] = .34; s.T[1] = .82 + .05 * Math.sin(this.now * .6); s.T[2] = .60; s.ice[0] = .7; s.ice[1] = .5; s.ice[2] = .4; } this.fogs(dt); this.loops(); return;
    }
    const E = this.ep;
    if (this.over) { this.ot += dt; m.flame = damp(m.flame, 0, 9, dt); s.spd[0] = damp(s.spd[0], 0, .8, dt); s.spd[1] = damp(s.spd[1], 0, .8, dt); E.after(dt, this.ot); this.fogs(dt); if (this.ot > 2.2 && !this.shown) { this.shown = 1; this.ui.fail(); } this.loops(); return; }
    if (ice) { if ((this.iceT = (this.iceT || 0) + dt) > 9) { H.les = null; this.iceT = 0; } } else this.iceT = 0; /* 教学等九秒，还不动手就不等了 */ if (talk || ice) { H.step(dt); this.loops(); return; } // 说话的时候、教学还没点的时候，都停在原地
    this.time += gd; E.t += gd; this.run(gd); if (this.state !== 'play') return;
    for (const f of this.faults.slice()) f.upd(shots.lag(f, gd)); for (const f of E.acts()) f.upd(gd); // 针打下去的五秒，坏处都停在原地
    this.faults = this.faults.filter(f => !f.dead); this.e = this.gather(); E.step(shots.still > 0 ? 0 : gd, gd); E.tidy(); shots.step(gd);
    m.flame = damp(m.flame, E.flame(), 5, dt);
    this.grips(dt); if (this.held && this.held.hold && grip.touch && !this.stall(this.held)) this.held.hold(gd, this.vp.x, this.vp.y, dt); this.fogs(gd);
    if (E.end) { if (E.end === 'win') this.win(); else { this.why = E.end; this.lose(); } return; }
    this.hints(); this.loops();
  },
  hints() { // 每场自己教自己的，记在这一场名下
    const E = this.ep, free = this.sayT > 2.5 && !this.hud.les && !grip.t; if (this.hard) return;
    if (!this.got && !grip.t && this.sayT > 1.2 && this.offer && (this.cur ? this.cur.want : 1) && E.first('part')) E.say('用抓钳接住，直接拖进圈里。', 'alert', () => !!this.got || !this.offer);
  },

  lose() { this.over = true; this.got = null; this.ot = 0; this.shown = 0; this.cancel(); this.hud.once(); this.hud.mood('panic'); this.ui.lost(true); this.go('all', .5); A.quiet(); if (this.m.flame > .1) A.cut(); },
  win() {
    const E = this.ep; this.cancel(); E.clean(); this.got = null; this.state = 'win'; this.wt = 0; this.shown = 0; this.go(E.last || 'all', .8); let a = 0, b = 0; this.qs.forEach(([q, w]) => { a += [0, .35, .65, .88, 1][q] * w; b += w; }); a = b ? a / b : 0;
    const v = a * .62 + clamp(E.score) * .38; this.score += Math.round(clamp(E.score) * 6000); this.res = { rank: v >= .92 ? 'S' : v >= .80 ? 'A' : v >= .64 ? 'B' : 'C', note: why(this.qs, v, .62, [.92, .80, .64], E.tail, E.more), v, a, time: this.time, tally: this.tally, maxC: this.maxC, score: this.score }; this.ui.win(); this.hud.over(); A.win();
  },

  // ---- 漏出来的冷燃料结成白汽：只在降温时长，省油时自己散。拿着气压枪，在哪都行，往回一拉，整片吸走 ----
  get airy() { return !this.close && this.fog.ready(); }, get air() { return this.fog.air; },
  fogs(dt) { const on = this.state === 'play' && !this.over, S = on ? this.faults.filter(f => !f.done && !f.blind && f.view === this.view) : []; this.fog.step(this.sim.still > 0 ? 0 : dt, on && !!this.ep.foggy, S); }, // 哪一场要起雾，写 foggy

  // ---- 声音跟着状态走 ----
  music(dt) { if (this.state === 'win' || this.over || this.hud && this.hud.calling || this.ep && this.ep.cut) return; if ((this.stepT = (this.stepT || 0) - dt) > 0) return; const n = this.state === 'play' ? this.busy : 0; this.stepT = .27; A.step(this.stepN = (this.stepN || 0) + 1, this.state === 'play' ? clamp(.4 + n * .3 + (this.sim.hot > .8 ? .6 : 0), 0, 2.2) : .3, false); },
  loops() {
    const s = this.sim, live = this.state === 'play' && !this.over && !this.paused && !this.hud.calling, px = v => clamp((this.scr(v).x / this.w - .5) * 1.6, -.85, .85), fl = this.m.flame, off = !!(this.ep && this.ep.cut), hush = this.state === 'play' && !live && !this.over ? .3 : 1, ic = Math.max(this.icy(0), this.icy(1), this.icy(2));
    A.roar(this.paused || off ? 0 : hush * fl * (this.state === 'menu' ? .5 : live ? clamp((.35 + .65 * s.thrust) * (.6 + .4 * s.gust), 0, 1.1) : 1), s.lean && live ? 1 : 0, s.lean && live ? 1 : 0, live ? ic ** 1.4 * .9 : 0, this.state === 'menu' ? 0 : clamp((s.hot - .6) * 2.5)); A.pumps(this.paused || !live && this.state === 'play' && !this.over ? [0, 0] : this.state === 'menu' ? [0, 0] : s.spd, live && this.has('Pump') ? [this.has('Pump').z] : [], [this.icy(0), this.icy(1)], L.pumps.map(p => px(V(p[0], p[1], 0))));
    const j = live && !off ? this.open_().filter(f => f.jet && f.jet()) : []; A.leak(this.ep.hiss != null ? live ? clamp(this.ep.hiss) : 0 : clamp(j.reduce((a, f) => a + f.jet().q, 0) * .8 + (live && !off && this.open_().some(f => nm(f) === 'Hole' && !f.st) ? .6 : 0)), j[0] ? px(j[0].hole()) : 0); A.loop('slosh', live ? clamp((this.body.hull.sl.z - .006) * 30) * .6 : 0); A.loop('quake', live && !off && (s.lean || this.e.pump < 1) ? .9 : 0); A.loop('frost', live && !off ? clamp((ic - .35) * 1.5) : 0); A.loop('sizzle', live && !off ? clamp((s.hot - .62) * 2.2) : 0); A.loop('spray', live && this.spray ? 1 : 0); A.loop('weld', live && this.weld ? 1 : 0); A.loop('cool', live ? s.cold * .8 : 0);
    this.ep.sound(live); if (!live) return; if (off) { if (Math.random() < .012) A.tick_(); return; } if (Math.random() < .02 * ic) A.creak(ic); if (s.hot > .92 && (this.hbT -= 1 / 60) < 0) { this.hbT = .55; A.beep(); }
  },

  // ---- 点按规则要问的事，规则本身在 ../hud.js ----
  host: {
    live: () => G.state === 'play' && !G.over && !G.paused, ready: () => G.ct >= .6 && !(G.endT > 0) && !G.ep.film, find: (x, y) => G.airy ? null : G.find(x, y), need: f => f.need(), wrong: (f, k) => k < 0 || G.bounce(f), near: f => G.cur === f, close(f) { const no = G.ep.deny(f); if (no) G.refuse(f, no); else G.aim(f); },
    bite(f) { const no = G.ep.deny(f); if (no) { G.refuse(f, no); return; } G.aim(f); /* 手里夹的是别处要的零件，先还回去 */ if (f.want && G.got !== f.want) { G.got = null; return; } G.bite(f); }, loose(stay) { if (!stay) { G.go('all'); return; } grip.free(); G.held = G.weld = null; }, take: takePart, give: givePart, home() { if (!G.dark && G.cur) G.go('all'); },
    see(f) { if (G.ep.film) return; const no = G.ep.hide && G.ep.hide(f); if (no) { A.click(.6); if (G.sayT > .8) G.say(no, 'alert'); return; } if (f.blind && !f.x) { A.click(.6); return; } if (f.blind) { if (G.tool === XR) G.go(f.view); else { A.click(.6); G.hud.flash(XR, 'ask'); } return; } if (G.hud.canInspect(f)) G.aim(f); },
    at(x, y) { if (G.close) return true; if (!G.cur && G.ep.miss(x, y)) return true; if (G.airy) { const t = G.find(x, y); if (t) { G.hud.hit(t); return true; } } return false; }, orbit(dx, dy) { if (G.cur || G.air || G.airy || G.close) return; G.az = clamp(G.az - dx / G.w * 1.4, -.32, .32); G.el = clamp(G.el - dy / G.h * .8, -.18, .18); }, dial() { G.host.home(); },
    act(on) { if (G.state !== 'play' || G.over) return; if (G.ep.press(on) === false && on) G.hud.hold(false); }, // on 为真是第二档
    picked: () => G.pick(), repick: k => { if (k === XR && G.view === 'all') G.pick(); }, hold(on) { G.paused = on; if (on) A.quiet(); }, sound: m => A.setMute(m), voice: (s, m, who) => A.voice && A.voice(s, m, who), again: () => { G.ui.lost(false); G.ui.st('play'); G.start(G.hard); }, quit: () => G.ui.quit(),
  },
  // 咬不住：工具弹开一下，说为什么。不扣分
  refuse(f, why) { this.bk = { f, t: 0 }; A.wrong(); buzz([14, 40, 14]); this.note(why, f.a(), 1); },
  // ---- 提示 ----
  lead() { if (this.over || this.endT > 0) return null; if (this.cur) return this.cur.done ? null : this.cur; const t = this.ep.top(); if (t !== undefined) return t; const S = this.shown_(); return S.length ? S.reduce((a, f) => this.gain(f) > this.gain(a) ? f : a) : null; }, // 一次只管一处：手上这处，不然就是眼前最该先修的
  shown_() { const E = this.ep, t = E.film ? null : E.top(), S = E.film ? [] : this.faults.filter(f => !f.done && !f.dead && !f.blind && f.t > .5 && f.view === this.view && (f === this.cur || E.shown(f))); if (t && !S.includes(t) && !t.done && t.view === this.view) S.push(t); if (this.cur && !S.includes(this.cur) && !this.cur.done) S.push(this.cur); return S; }, // 这一场请你动手的那处也算
};
// 公用的连招、探针、雾、续命针（../chain.js、../xray.js、../fog.js）从这里问火箭的事
wire(G, A, { grip, size, flat, pump: PUMP, gain: f => G.gain(f), seams: () => G.body.seams, knock() { G.kick = 1; G.spin += 1.4; buzz([12, 18, 26]); }, shot() { G.sim.still = HALT; G.flash = .12; } });
