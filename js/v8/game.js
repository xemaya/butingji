// V8 的规则：镜头、手势、加速减速、递零件、找到铜圈、每帧推进。故障在 faults.js，流程在 mission.js，数值在 sim.js
import { THREE, V, TAU, clamp, lerp, rnd, sm, damp } from '../kit.js';
import { podium, raceById } from './races.js';
import { S as A } from './audio.js';
import L from './layout.js';
import { Sim, D0, WARN, blank, ahead } from './sim.js';
import { FEATS } from './feats.js';
import { lineKey, hookKey } from './dash.js';
import { onAir } from './appeal.js';
import { evidence } from './evidence.js';
import { mission, grid, launch, dispatch, raceFeedback } from './mission.js';
import { grip, close, size, buzz, flat, PUMP } from './bite.js';
import { wire, fits, begin, offer, takePart, givePart, shots, far, lit, HALT } from '../chain.js';
import { LN, XR, PU, DO } from './tools.js';
import { BK, FACE, DOWN, BANK } from './space.js';
export { BK };

const SHOTS = 0; // 本章不发应急针：收油就能降温，针会把这个决定盖过去
const hyp = Math.hypot, FOV = 36, TN = Math.tan(FOV / 2 * Math.PI / 180), LOW = 12.64;
export const D2 = (a, x, y) => hyp(x - a.x, y - a.y);
export const quick = () => (1 + .3 * clamp((.80 - G.sim.rpm) / .25)); // 转速低的时候手上的活好干

const REPAIRED = [1.02, 1.13]; // 第三场修好后比原来更有劲：只换气门、两样都换
export const G = {
  state: 'menu', now: 0, tt: 0, faults: [], view: 'menu', ct: 1, az: 0, el: 0, sim: new Sim(false), e: blank(), hard: false,
  flash: 0, shake: 0, rv: null, calm: false, tweens: [], sayT: 9, slow: 1, spray: 0, got: null, tip: null, vp: { x: 0, y: 0 }, cur: null, held: null, weld: null, fl: 1, bk: null, w: 1, h: 1, mr: 1,
  fire: false, spin: 0, kick: 0, mo: 0, // fire 手里是橙火；spin 套筒转了多少；kick 敲那一下往后顿；mo 慢动作还剩几秒
  get tool() { return this.hud.tool; }, get bit() { return grip.t; }, get fz() { return this.hud.touch ? 1.3 : 1; },
  m: { ang: 0, cyc: 0, mark: 0, fan: 0, belt: 0, road: 0, lever: 0, open: 0, nut0: 0, nut1: 0, slack: 0, snap: 0, lean: 0, ram: 1 }, // 车上会动的东西；ram 是后车冲上来时，领先剩下几成

  get led() { return this.sim.d; }, get dark() { return !!this.rv; }, // 看得见的领先；看铜圈时外面暗下来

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
    for (const m of this.h < 330 ? [27, 24, 20, 16, 10, 0] : [29, 26, 22, 18, 10, 0]) { for (let l = 60; l < W * .34; l += W * .02) for (let R = W - 40; R > W * .62; R -= W * .02) for (let t = B.t - 20; t < B.b - 90; t += 8) { const s = this.frame(P, FACE, { l, r: R, t, b: B.b - m + 6 }); if ((!b || s.d < b.d) && ok(s, m)) b = s; } if (b) return b; } return this.frame(P, FACE, B);
  },
  fitBank(B, duct) { // 拿探针找的时候：整排缸盖横着铺开。矮屏放不下整段高度，就只认要找的那一排，屏在故障牌下面、手指在工具栏上面
    const w = this.w, h = this.h, low = h < 300, x = h * (low ? .8 : .94), l = Math.max(80, w * .5 - x), r = Math.min(w - 80, w * .5 + x), y = h * (duct ? .40 : .27);
    return low ? this.frame([-1.98, 1.98].map(u => duct ? BK(0, u, L.deck + .62, L.duct[1]) : BK(0, u, L.cover, .3)), BANK, { l: l - 26, r: r - 26, t: y - 30, b: y + 30 }) : this.frame([-1.98, 1.98].flatMap(u => [BK(0, u, L.cover, .2), BK(0, u, 1.62, .4)]), BANK, { l, r, t: B.t + (duct ? h * .10 : 4), b: B.b - h * (duct ? 0 : .06) });
  },
  fitHead(B) { // 拆开缸盖以后：哪一缸坏都一样，掉出来的气门和空出来的气门位都不能让界面盖住
    const P = L.near.flatMap(x => [BK(0, x - .5, L.deck, -.52), BK(0, x + .5, L.deck, .52)]), T = L.near.flatMap(x => [BK(0, x - .1, L.deck, -.1), BK(0, x + .17, L.deck + .607, -.30)]), r = V(0, 1, 0).cross(DOWN).normalize(), u = DOWN.clone().cross(r), F = this.h / 2 / TN; let b = null;
    for (const m of [26, 18, 10, 0]) { for (let R = B.r - 6; R > B.r - this.w * .24; R -= 8) for (let t = B.t + 6; t < B.t + this.h * .22; t += 6) { const s = this.frame(P, DOWN, { l: B.l + 6, r: R, t, b: B.b - 6 }); if (b && s.d >= b.d) continue; if (T.every(p => { const o = p.clone().sub(s.look), k = F / (s.d - o.dot(DOWN)), x = s.ox + o.dot(r) * k, y = s.oy - o.dot(u) * k; return x > m && x < this.w - m && y > m && this.hud.box.solid.every(q => Math.hypot(Math.max(q.l - x, 0, x - q.r), Math.max(q.t - y, 0, y - q.b)) > m); })) b = s; } if (b) return b; } return this.frame(P, DOWN, { l: B.l + 6, r: B.r - 6, t: B.t + 6, b: B.b - 6 });
  },
  target(v) {
    const id = [v, this.w, this.h, this.hud.box.id, this.state === 'menu'].join(), B = this.hud.box.open; if (!this.shots || this.shots.w !== this.w || this.shots.h !== this.h || this.shots.b !== this.hud.box.id) this.shots = { w: this.w, h: this.h, b: this.hud.box.id }; let s = this.shots[v];
    if (!s) { const w = this.w, h = this.h, p = Math.max(6, h * .035); s = this.shots[v] = v === 'menu' ? this.frame(this.body.hull(), FACE, { l: w * .46 + p, r: w - p, t: p + h * .03, b: h - p }) : v === 'head' ? this.fitHead(B) : v === 'bank' || v === 'duct' ? this.fitBank(B, v === 'duct') : this.fitAll(B); s.n = v === 'head' ? DOWN : v === 'bank' || v === 'duct' ? BANK : FACE; }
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
  say(s, m = 'calm', who) { this.sayT = 0; this.hud.say(s, m, who); A.radio(); if (m === 'panic') A.low(); }, yell(s, m = 'alert') { this.say(s, m, 'partner'); }, // say 是小机器人，yell 是开车的小野
  tween(o, k, to, t, f) { this.tweens = this.tweens.filter(w => w.o !== o || w.k !== k); this.tweens.push({ o, k, a: o[k], b: to, t: 0, d: t, f }); },
  add(f) { this.faults.push(f); f.born && f.born(); this.plan = null; return f; },
  open_() { return this.faults.filter(f => !f.done); },
  // 操作失误损失的是修理时间。位置始终由引擎与轮速决定。
  fall() { this.shake = Math.max(this.shake, 5); },
  rate(q, p, o = {}) {
    const record = this.cur?.raceEntry;
    if (record && this.cur.done) {
      record.fixed = Math.round(this.sim.distance);
      if (record.fault==='Oil') this.oilCheck = this.sim.distance + 330;
      if (record.fault==='Lead' && !this.open_().some(f=>f.cyl&&!f.sound)) {
        this.cleanCheck=this.sim.t+1.14;
      }
    }
    const w = o.w || 1; this.tally[q]++; this.qs.push([q, w]); this.age++;
    if (q >= 3) { this.combo++; this.maxC = Math.max(this.maxC, this.combo); } else if (q < 2) { this.combo = 0; this.fall(); }
    A.rate(q, this.combo); const v = p.clone(); this.hud.pop(() => this.scr(v), q, q >= 3 ? this.combo : 0);
  },
  note(s, p, q = 1) { const v = p.clone(); this.hud.note(() => this.scr(v), s, q); },

  start(hard, id = this.raceId || 1, menu = false) {
    this.proof?.end(); this.proof = null;
    this.raceId = raceById(id).id; this.res = null;
    this.hud.start(hard); this.cancel(); this.state = 'menu'; this.faults.forEach(f => f.gone && f.gone()); this.fx.a.length = 0; this.fog.clear();
    Object.assign(this, { state: 'play', hard: !!hard, sim: new Sim(hard, this.raceId), e: blank(), faults: [], tweens: [], flash: 0, shake: 0, rv: null, calm: false, got: null, count: {}, last: null, combo: 0, maxC: 0, score: 0, qs: [], tally: [0, 0, 0, 0, 0], time: 0, age: 0, over: false, paused: false, wait: null, sayT: 9, held: null, weld: null, cur: null, was: null, bk: null, fl: 1, endT: 0, bends: 0, near2: 0, unlit: false, sealed: false, low: D0, warned: 0, shown: 0, plan: null, planT: 0, headOpen: false, done: false, burnt: false, shy: false, hush: false, found: null, fire: false, kick: 0, mo: 0 });
    Object.assign(this.m, { lever: 0, open: 0, nut0: 0, nut1: 0, slack: 0, snap: 0, ram: 1 }); this.body.reset(); shots.start(V(...L.oil).add(V(0, .10, .02)), SHOTS, {
      steps:[{k:PU,m:'pump',dir:-1,oil:'new',h:this.raceId===2?'左上推，补满机油':'左上推，防过热 5 秒'}],
    }); this.body.p.jk = this.hard ? 2 : 1;
    this.run = mission();
    if (!menu) grid();
    else { this.grid = 0; this.service = ''; this.ignition = 0; }
    this.view = 'menu'; this.ct = 1; this.go('all', 1.5);
  },
  menu(ease) { this.start(false, this.raceId, true); this.hud.stop(); this.state = 'menu'; this.run = null; this.tt = 0; if (ease) this.go('menu', 1.1); else { this.view = 'menu'; this.ct = 1; this.camera(0); } A.quiet(); }, // 先把镜头摆好：直接开场时才不会从原点飞出来
  // ---- 咬住：点中一处，镜头推近，工具飞过去；松开之前，手在屏幕哪里动都算数 ----
  fits(f, k) { return fits(f, k); },
  aim(f) { if (this.cur === f && !this.endT) return; const far = f.view !== this.view; this.free(); this.mark(); this.cd = far ? .6 : .32; this.far = far; this.cur = f; if (far) { this.view = f.view; this.az = this.el = 0; A.whoosh(); } },
  bite(f) { begin(f); if (grip.mode === 'turn' && !this.relay) grip.ang = .55; this.fl = this.far ? -1.4 : 0; this.far = false; },
  // ---- 递零件：要换新的那一步，小机器人手里拿着它；拿抓钳点一下，就夹在抓钳上 ----
  get offer() { return offer(); },
  // ---- X光探针：拿起来，镜头自己靠近藏着毛病的那一片；换别的工具就退回去 ----
  get scan() { return this.faults.find(f => f.blind && !f.done) || null; }, get close() { return this.view === 'bank' || this.view === 'duct'; },
  pick() { A.sel(); const s = this.scan; if (this.tool === XR) { if (s?.x && s.view != null && !s.done) this.go(s.view); } else if (this.close) this.go('all'); }, // 公用的 feel 也从这里知道换了工具
  // ---- 活塞和敲 ----
  stroke(f, k, dk) { if (this.held === f && f.stroke) f.stroke(k, dk); }, suck(v) { A.suck(v); },
  // 油点着了：手里这一下断掉，换液氮枪来灭。头一回慢下来，看得见火是顺着油跑的
  lit(f) { this.held = this.weld = null; grip.free(); this.plan = null; this.combo = 0; this.shake = 12; this.flash = .25; buzz([30, 40, 60]); if (!this.hard && !this.ui.told.fire) { this.ui.tell('fire'); this.mo = .9; this.say('有油，见火就着。', 'panic'); } if (!this.hard) this.hud.flash(LN, 'ask'); },
  // 拧开第一颗快拆，近的一排就停
  stopRow() { this.tween(this.m, 'lever', 1, .22, () => { A.clang(1); A.dead(); }); this.m.lever = Math.max(this.m.lever, .51); this.shake = 10; this.plan = null; },
  // ---- 续命针：规矩在 ../chain.js 的 shots。五秒里坏处都停住，不加领先，不修东西 ----
  get doses() { return shots.n; }, get aid() { return shots.aid; },
  snap() { const f = grip.t; f.bt = this.now; A.bite(); buzz(18); },
  bounce(f) { const n = f.no = (f.no || 0) + 1; this.bk = { f, t: 0 }; A.wrong(); if (n < 2 && !this.hard) return; f.bad++; this.combo = 0; this.fall(); }, // 标准里头一回算“先点零件再挑工具”，不罚
  free() { grip.free(); this.held = this.weld = this.cur = null; this.relay = false; this.endT = 0; },
  // 同类连着的几处（缸盖两头的快拆、两截断气门）：修完一处自动咬下一处
  after(f) { if (this.over) return null; const L = this.faults.filter(x => !x.done && x.constructor === f.constructor && x.boss && f.boss && x.view === f.view); return L[0] || null; },
  grips(dt) {
    this.hud.step(dt); this.kick = Math.max(0, this.kick - dt * 7); { const a = grip.t && grip.mode === 'turn' ? grip.ang : null; if (a != null && this.a0 != null) { let d = a - this.a0; d -= TAU * Math.round(d / TAU); this.spin += d; } this.a0 = a; } if (this.fl < 1 && grip.t) { this.fl = Math.min(1, this.fl + dt / .17); if (this.fl >= 1) this.snap(); } if (this.bk && (this.bk.t += dt) > .42) this.bk = null;
    const f = this.cur; if (!f) return; if (this.endT > 0) { if ((this.endT -= dt) <= 0) { this.endT = 0; this.go(this.view); } return; }
    if (f.done) { const n = this.after(f); if (n && this.fits(n)) { const a = grip.ang; grip.t = grip.v = null; this.cur = null; this.aim(n); this.cd = .30; this.relay = true; this.bite(n); grip.ang = a; buzz(24); } else { grip.free(); this.held = this.weld = null; buzz(24); this.endT = f.aid ? .16 : .42; if (f.aid) shots.again(); } return; } // 停一下，看清楚修好了再退回去
    if (grip.t && !this.fits(f)) { grip.free(); this.held = this.weld = null; } // 这一步做完，下一步要换别的工具：镜头不动，等着
  },
  press(f, x, y) { this.vp = { x, y }; f.idle = 0; f.touched = 1; if (f.down(x, y) === false || f.done) return false; this.held = f; return true; },
  drag(f, x, y) { this.vp = { x, y }; if (this.held !== f) return; f.move && f.move(x, y); },
  lift(f) { const h = this.held === f; this.held = this.weld = null; if (h && f.up) f.up(); },
  find(x, y) { // 点到哪一处：最近的算，差五十六像素以内都算
    let b = null, bd = 1e9; const lim = grip.t ? 40 : this.hud.REACH; for (const f of shots.open(this.tool) ? [...this.faults, shots.aid] : this.faults) { if (f.done || f.blind || f.view !== this.view) continue; const s = this.scr(f.a()); let d = far(f, x, y); if (d > Math.max(lim, size(f) * s.k + 24)) continue; d -= this.fits(f) ? 14 : 0; if (d < bd) { bd = d; b = f; } } return b;
  },
  // 新坏的一处要离已经坏的远一点，手指才点得开。算的是在最矮的手机（750×270）全景里差多少像素，别的屏幕只会更宽
  gap(a, b) { const r = V(0, 1, 0).cross(FACE).normalize(), u = FACE.clone().cross(r), C = this.mid ||= this.body.sites.reduce((a, p) => a.add(p), V()).multiplyScalar(1 / this.body.sites.length), q = p => { const o = p.clone().sub(C), k = 135 / TN / (Math.max(LOW, this.h<330 && this.shots?.all ? this.shots.all.d*270/this.h : 0) - o.dot(FACE)); return [o.dot(r) * k, o.dot(u) * k]; }, A = q(a), B = q(b); return hyp(A[0] - B[0], A[1] - B[1]); },
  apart(f) { const pts = q => [q.a(), ...(q.L ? [q.L[0], q.L[q.L.length - 1]] : []), ...(q.constructor.name === 'Belt' ? [q.pos] : [])], P = pts(f); return Math.min(999, ...this.open_().filter(x => x.view === 'all' && !x.blind).flatMap(x => pts(x).flatMap(b => P.map(p => this.gap(p, b))))); }, // 焊缝算上头尾，断皮带算上断头和张紧轮

  gather(skip) { const e = blank(); e.cut = this.m.lever > .5; for (const f of this.faults) {
      if (f.done || f === skip) continue;
      if (!f.sound) f.fx?.(e);
      if (f.constructor.name === 'Oil') e.blockage = f.clog;
    }
    // 第三场的旧伤：弯气门少出力，敲得厉害时更少；气门换了、链条还是旧的，也差一点
    const s = this.sim;
    if (s?.race.pit && !s.stopped) e.pow *= !s.valve ? s.quiet > 0 ? .97 : .88 : REPAIRED[s.chain ? 1 : 0];
    if(s?.race){
      e.pow*=s.race.base;
      if(s.race.id===2)e.pow*=1-.06*Math.floor(s.wear);
      if(this.state==='play')this.onRoad?.affect?.(this,e,skip);
    }
    return e; },

  step(dt) {
    const H = this.hud, talk = H.calling, ice = this.state === 'play' && !talk && H.frozen; this.now += dt; const sl = this.slow = ice ? .05 : this.rv || this.calm || this.mo > 0 ? .3 : 1, gd = dt * sl, m = this.m, s = this.sim; this.sayT += dt; this.mo = Math.max(0, this.mo - dt); this.fire = lit(); this.flash *= Math.exp(-dt * 5.5);
    for (const w of this.tweens.slice()) { w.t = Math.min(1, w.t + (ice ? 0 : dt) / w.d); w.o[w.k] = lerp(w.a, w.b, sm(0, 1, w.t)); if (w.t >= 1) { this.tweens = this.tweens.filter(x => x !== w); w.f && w.f(); } }
    this.fly?.step(gd); this.machines(gd); this.camera(dt); this.spray = 0; /* 按着喷、烧的那件是第几件，没有就是 0 */ if (this.rv) this.show_(dt);
    if (this.state !== 'play') {
      this.tt += dt; this.fogs(dt);
      if (this.state === 'win') {
        this.wt += dt; this.az = Math.sin(this.wt * .25) * .25;
        this.proof?.step(dt);
        if (this.wt > (this.hud.log.reduced?1.9:3.28) && !this.shown) {
          this.shown = 1;
          if (this.raceId<4) this.proof=evidence(this,()=>{this.proof=null;this.ui.result(this.res);});
          else if ( !this.ui.told.photoFinish) {
            onAir(H,()=>{this.ui.tell('photoFinish');this.ui.result(this.res);});
          } else this.ui.result(this.res);
        }
      }
      this.loops(); return;
    }
    if (this.over) {
      this.ot += dt; this.fogs(dt);
      if (this.ot > 1.8 && !this.shown) { this.shown = 1; this.ui.result(this.res); }
      this.loops(); return;
    }
    if (talk || ice) { H.step(dt); this.loops(); return; }
    if (launch(dt)) { H.step(dt); this.loops(); return; }
    this.time += gd;
    while (!this.wait || this.wait(gd)) { const r = this.run.next(); if (r.done) { this.wait = () => false; break; } if (typeof r.value === 'number') { let t = r.value; this.wait = d => (t -= d) <= 0; } else this.wait = r.value; break; } // 产出数字就等几秒，产出函数就等到它为真
    if (this.state !== 'play') return;
    for (const f of this.faults.slice()) f.upd(shots.lag(f, gd)); // 针打下去的五秒，坏处都停在原地
    const n0 = this.faults.length; this.faults = this.faults.filter(f => !f.dead); if (n0 !== this.faults.length) this.plan = null;
    // 同一排罩盖还有积油时，烧排气管螺栓会引燃它。冷态硬拧依旧可行。
    if (this.held?.constructor.name==='Header' && this.held.prep && !this.held.force && this.held.heat>.33) {
      const oil = this.faults.find(f=>f.constructor.name==='Grease' && !f.st && !f.fire && !f.done && f.suck<.98);
      if (oil) {
        oil.ignite(); this.go('all',.28); this.yell('火烧到罩子上了！先灭火！','panic');
      }
    }
    const previous = { rollerSet:s.rollerSet, sprint:s.sprint, gear: s.gear, lap: s.lap, side: s.leadSide, stopped: s.stopped };
    s.step(gd, this.e = this.gather()); shots.step(gd);
    this.low = s.minimum;
    if (s.finished) {
      this.burnt = s.broken;
      this.finish(!s.broken && !s.stopped && s.d > 0);
      return;
    }
    if (s.ev === 'wear' && !s.finished) { this.shake=9; A.slip(); this.hud.buzz([20,40,20]); if(!this.cur) this.yell(s.wear>=2?'只剩一格了，左弯别再踩到底！':'轴承磨掉一格了！','panic'); }
    if (s.ev === 'unhook' && !this.cur) this.yell('没减下来，拖车没挂上。','panic');
    if (s.ev === 'boil') {
      this.shake = 16; this.flash = .2; A.boil();
      this.yell(s.boils > 1 ? '再开一次锅就烧坏了！' : '水烧开了！发动机断油了！', 'panic');
    }
    raceFeedback(previous, gd); dispatch(gd);
    this.grips(dt); this.steam(dt, gd);
    if (this.held && this.held.hold && grip.touch) this.held.hold(gd, this.vp.x, this.vp.y, dt);
    this.think(gd);
    this.inb = s.next < 0;
    if (!this.hard && !this.ui.told.part && !this.got && !grip.t && this.sayT > 1.2 && this.offer && (this.cur ? this.cur.want : 1)) { this.ui.tell('part'); this.say('用抓钳接住，直接拖进圈里。', 'alert'); } // 第一次递件时提醒玩家看右上方。
    if (!this.cur && !this.scan && s.d > 0 && s.d < 15 && !this.warned && s.vs < -2 && s.t > 10 && this.sayT > 3 && !s.stopped) {
      this.warned = 1; this.yell('十七号追到车尾了！', 'panic');
    }
    // 对手换了位置，老一句“守住”不能悬到落后时。限时小字和喊话同时撤。
    if(H.sayT>0 && H.pals){
      if(this.cur?.pressureWeld)H.sayT=0;
      const line=H.e.say.textContent;
      if ((s.d<=0 && /咱们冲过去|最后一圈，守住|十七号追到车尾|趁直道甩开/.test(line)) ||
          (s.d>=0 && /出弯就追上他|还有一圈，追得上|追上十七号|找机会超他/.test(line)) ||
          (this.cur && /十七号追到车尾|趁这个弯/.test(line))) H.sayT=0;
    }
    if ((s.d<=0 && this.cue==='反超') || (s.d>=0 && this.cue==='渡鸦领先')) this.cueUntil=0;
    if (s.d > 35) this.warned = 0;
    this.loops(dt);
  },

  // 曲轴、皮带、路面，以及每个缸点火的那一响
  // o 是演示用的：自己定转速、哪几个缸不响、车速；返回这一帧点了哪几个缸
  machines(gd, o = {}) {
    const m = this.m, s = this.sim, play = this.state === 'play' || this.state === 'win', rp = play ? s.rpm : .72, rps = o.rps ?? (play && s.stopped ? 0 : (.34 + 1.10 * rp) * (1 - m.open * .42)), hit = []; this.mr = play && s.stopped ? 0 : .28 + .78 * rp; const c0 = m.cyc; m.ang = (m.ang + rps * TAU * gd) % (TAU * 2); m.cyc += rps / 2 * gd; m.mark += rps * gd; m.fan += this.body.p.wrap ? 0 : rps * 5 * gd; m.belt += rps * gd * (m.snap ? 0 : 1 - m.slack * .55); m.road += (o.v ?? (play ? s.speed * .30 : 15)) * gd * (this.over ? .4 : 1);
    m.lean = damp(m.lean, play ? s.bend * (s.left ? 1 : -1) : 0, 3, gd); const e = this.e, dead = o.dead || new Set(play ? this.faults.filter(f => !f.done && f.cyl && !f.sound).map(f => f.cyl()) : []); if (play && m.lever > .5) for (let k = 0; k < 4; k++) dead.add(k); this.deadset = dead; A.mask = 0; dead.forEach(k => A.mask |= 1 << k);
    for (let j = 0; j < 8; j++) if (Math.floor(c0 - (j + .5) / 8) !== Math.floor(m.cyc - (j + .5) / 8)) { const k = L.order[j], off = dead.has(k) || play && s.thr < .12; hit.push(k); this.body.fire(k, off ? 0 : .35 + .65 * (o.thr ?? (play ? s.thr : .8))); if (!this.over && this.state !== 'done') off ? A.gap(k) : A.pot(k, play ? .35 + .65 * s.thr : .5, this.slow); if (play && !this.over) { if (e.pow < .9 && Math.random() < .6) A.ping(); if (!off && k === this.body.p.jk && this.faults.some(f => f.k != null && f.x && !f.x.held && !f.done)) A.thud(.9); } }
    if (Math.floor(c0 * 4) !== Math.floor(m.cyc * 4) && play && !this.over && !this.dark && !this.calm) A.step(this.sn = (this.sn || 0) + 1, clamp((this.open_().length ? .9 : .4) + (1 - s.d / D0) * 1.2, 0, 2.2), false);
    return hit;
  },
  ease() { return !this.shy && !this.grid && this.sim.ease(this.e); },
  // 往后推演：每帧算一处，算完一轮再从头来
  think(gd) { if ((this.planT -= gd) <= 0 || !this.plan) { this.planT = .6; const L = this.open_().filter(f => f.fx); this.plan = { base: ahead(this.sim, this.gather()), q: L.slice() }; } const f = this.plan.q.pop(); if (f) f.save = this.saves(f, this.plan.base); },
  saves(f, b) { if (f.boss) return 14; return Math.max(.1, b.loss - ahead(this.sim, this.gather(f)).loss + (f.constructor.name === 'Spring' ? clamp((this.sim.T - .5) * 24, 1, 14) : f.fire > 0 ? 16 : f.st && f.hot > 0 ? 12 : 0)); }, // 弹簧的坏处看水温；还红着的（焊道、烧红的螺栓）先做完
  forecast() { const b = ahead(this.sim, this.gather()); this.plan = { base: b, q: [] }; for (const f of this.open_().filter(f => f.fx)) f.save = this.saves(f, b); },
  gain(f) {
    // 同一块缸盖有油时不能引导点火。保留玩家自己选择冒险的空间。
    if(f.constructor.name==='Grease' && !f.st && this.faults.some(q=>q.constructor.name==='Header'&&!q.done))return 120;
    if (f.arc && !f.st) return 90; return (f.save || .1) / (f.fix || 3); }, // 每花一秒能少掉多少，越大越该先救

  finish(won) {
    const s = this.sim;
    const delta = s.d === 0 ? 0 : Math.sign(s.d) * Math.max(.1, Math.round(Math.abs(s.d) * 10) / 10);
    const feat = won && FEATS[s.race.id].done(s, this), rank = won ? podium(s.race, delta, feat) : '';
    const far = won && delta >= s.race.medals[2];
    const last = this.open_().find(f => f.fx);
    const reason = this.raceId===4&&this.open_().some(f=>f.warning&&f.constructor.name==='Mud')?'碎胶堵住进风口，八号车丢了速度':s.piston ? '气门敲穿了活塞' : s.seized ? '左弯断油，轴承三格全磨穿了' : s.broken ? '水烧开三回，发动机撑不住了' : s.stopped ? s.d>0 ? '挂着拖车过线，不算赢' : '还没重新点火，十七号就到终点了' :
      s.d === 0 ? '两辆车一起压线了，再来一场' : s.boils ? '水温太高，断油时丢了车速' : last ? last.label + '，渡鸦先到终点' : '渡鸦先到终点';
    const worst=s.losses.lost>=8 ? '最亏的一段：'+s.losses.why+'，丢了 '+Math.round(s.losses.lost)+' 米' : '';
    const highlight = far ? (feat ? FEATS[s.race.id].yes : '拿 S 还差一手：'+FEATS[s.race.id].how) : !won && !s.broken && worst ? worst : s.seized ? '左弯先减速，再找挡片。磨掉的格子能修回来' : s.broken ? '水温快到红线时，入弯提前减速' : !won && s.boils ? '过热断油 '+s.boils+' 次，下次进弯就减速' :
      s.race.pit && s.release && s.valve ? '牵引 '+s.pitTime.toFixed(1)+' 秒　'+(s.towIn.d>=0?'+':'')+Math.round(s.towIn.d)+' → '+(s.release.d>=0?'+':'')+Math.round(s.release.d)+' 米' :
      !won && s.limitedFor > 1 ? '散热跟不上，少了 '+s.limitedFor.toFixed(1)+' 秒动力' :

      won && s.minimum < -3 ? '从落后 ' + Math.round(-s.minimum) + ' 米追回' :
      won && last ? '带伤冲线 · ' + last.label :
      !won && this.raceId===2 ? '左弯前先减速，直道再补油和加速' :
      s.fastest ? '最快单圈 ' + s.fastest.toFixed(2) + ' 秒' : '开锅 ' + s.boils + ' 次';
    this.res = { won, rank, feat, delta, reason: won ? '' : reason, highlight, time:s.t,
      maxSpeed:Math.round(s.maxSpeed*3.6), score:won ? Math.round(delta*10) : 0,
      low:s.minimum, boils:s.boils, slows:s.slows, eased:s.eased, tally:this.tally, maxC:this.maxC };
    this.cancel(); this.calm = false; this.rv = this.got = null; this.shown = 0; this.done = true;
    this.hud.over(); this.ui.record(this.res);
    if (won) {
      this.state = 'win'; this.wt = 0; A.win(); this.flash = .5; this.go('all', 1.5); this.ui.win();
    } else {
      this.over = true; this.ot = 0; this.hud.mood('panic'); this.ui.lost(true);
      this.go('all', .5); A.quiet(); if (!s.broken) A.pass();
    }
  },

  // ---- 声音跟着状态走 ----
  loops() {
    const s=this.sim, live=this.state==='play' && !this.over && !this.paused;
    const all=['wind','jet','steam','fire','spray','weld','oil','belt','tyre'];
    if (this.dark || this.calm || this.hud.calling || !live || s.stopped || this.ignition>0) {
      const rolling=live && !this.hud.calling && (s.stopped || this.ignition>0);
      const quiet=this.cur?.beat || this.scan || this.dark;
      // 熄火只关闭八号车的燃烧声。牵引中的风噪和掠过的十七号仍来自两车实际速度与间距。
      for(const k of all)A.loop(k,rolling && k==='wind'?clamp(s.speed/72)*(quiet?.12:.27):0);
      if(rolling)A.rival(clamp(1-Math.abs(s.d)/70)**1.5*(quiet?.24:.68),s.rivalSpeed/73);
      else A.rival(!this.paused && this.over && this.ot<1?1:0,0);
      A.roar(!live || this.rv || s.stopped || this.ignition>0 ? 0 : this.calm?.10:.3,.5);
      return;
    }
    const F = this.open_(), has = n => F.some(f => f.constructor.name === n), near = f => this.cur === f ? 1 : .5; A.loop('wind', clamp(s.speed / 72) * .68); A.loop('jet', s.still > 0 ? 0 : clamp(F.filter(f => f.jet && !f.sound && !f.steam && (f.constructor.name!=='Core'||f.jet())).reduce((a, f) => a + near(f) * (f.p != null ? 1 - f.p * .8 : 1), 0))); A.loop('steam', clamp((s.T - .8) * 3)); A.loop('fire', F.some(f => f.fire > 0) ? 1 : has('Header') ? .8 : 0); A.loop('spray', this.spray ? 1 : 0); A.loop('weld', this.weld ? 1 : 0); /* 这两路由公用的 feel 按手里那件换成各自的声音 */
    A.loop('belt', Math.max(this.m.slack, has('Bearing') ? this.body.p.bear.dry * .55 : 0) * (.5 + .5 * s.rpm), (has('Bearing') ? 1500 : 900) + 900 * s.rpm); A.loop('tyre', s.bend * .35); A.roar(this.grid ? .17 : this.sim.thr, s.rpm); A.rival(this.grid ? 0 : clamp(1 - Math.abs(this.led) / 70) ** 1.5, s.rivalSpeed / 73);
  },
  // ---- 过了红线漫上来的蒸汽：拿着气压枪，在哪都行，往回一拉，整片吸走 ----
  get airy() { return !this.close && this.fog.ready(); }, get air() { return this.fog.air; },
  steam(dt, gd) {
    const F = this.fog, h = this.hud; this.fogs(gd); F.pull(dt, !this.close); if (this.held && this.tool === DO.clear) { const q = this.scr(this.held.a()); F.wipe(q.x, q.y, dt); } // 正吸着的那处，雾也跟着散
    if (F.thick(this.lead()) && !this.ui.told.fog && this.sayT > 1.5) { this.ui.tell('fog'); this.yell('看不清了，把汽吸走！', 'panic'); this.cry = 1; } if (this.cry && h.sayT <= 0) this.cry = 0; if (this.cry && grip.t) { this.cry = 0; if (h.pals) h.sayT = 0; } // 头一回说一声，以后只闪那件工具；说到一半已经咬住一处了，就收掉，别压着提示
  },
  // 水温过了红线就长，盖住看得见的坏处；退回来自己散
  fogs(dt) { this.fog.step(this.sim.still > 0 ? 0 : dt, this.sim.T > WARN && !this.dark && !this.calm, this.state === 'play' && !this.over ? this.faults.filter(f => !f.done && !f.blind && f.view === this.view) : []); },
  drop() { this.held = this.weld = null; if (grip.on) grip.broke(grip.mode === 'trace' ? .5 : .25); }, cancel() { this.free(); this.hud.cancel(); }, // drop 是故障自己说“这一下断了”，工具还咬着

  // ---- 点按规则要问的事，规则本身在 ../hud.js ----
  host: {
    live: () => G.state === 'play' && !G.over && !G.paused, ready: () => G.ct >= .6 && !(G.endT > 0) && !G.dark, find: (x, y) => G.airy ? null : G.find(x, y), need: f => f.need(), wrong: (f, k) => k < 0 || G.bounce(f), near: f => G.cur === f,
    close(f) { G.aim(f); }, // 只推近，不咬
    bite(f) { G.aim(f); /* 手里夹的是别处要的零件，先还回去 */ if (f.want && G.got !== f.want) { G.got = null; return; } G.bite(f); }, loose(stay) { if (!stay) { G.go(G.view); return; } grip.free(); G.held = G.weld = null; G.relay = false; }, take: takePart, give: givePart,
    home() { if (G.dark) return; if (G.close) return; if (G.view === 'head') { G.go(G.cur ? 'head' : 'all'); } else if (G.cur) G.go('all'); }, see(f) { if (G.dark) return; if (f.blind) { if (G.tool === XR) G.go(f.view); else { A.click(.6); G.hud.flash(XR, 'ask'); } return; } if (G.hud.canInspect(f)) G.aim(f); },
    secondary(x,y) {
      if(!G.cur?.finishLead)return false;
      const b=lineKey(G);
      return !!b && Math.hypot(x-b.x,y-b.y-8)<b.r+16 && G.host.at(x,y);
    },
    at(x, y) {
      const hk=hookKey(G);
      if (hk && Math.hypot(x-hk.x,y-hk.y-6)<hk.r+12) { G.book(); return true; }
      const lk=lineKey(G);
      if (lk && Math.hypot(x-lk.x,y-lk.y-8)<lk.r+16) {
        const cut=G.sim.gaps;
        if(G.sim.swap()){A.whoosh();G.hud.buzz(14);if(G.sim.gaps>cut)G.yell(G.sim.d<0?'切进内线了，超过去！':'切进内线了，甩开他！','joy');} else if(!G.sim.roomy) G.hud.note(()=>({x:lk.x-40,y:lk.y-lk.r-12}),'旁边有车',1);
        return true;
      }
      if (G.close) return true; if (G.airy) { const t = G.find(x, y); if (t) { G.hud.hit(t); return true; } } if (G.view !== 'all' || G.cur || !G.headOpen) return false; const c = G.scr(BK(0, 0, L.deck, 0)); if (Math.abs(x - c.x) < c.k * 2.2 && Math.abs(y - c.y) < c.k * .8) { G.go('head'); return true; } return false; }, // 缸盖开着时，点那一排就靠近
    orbit(dx, dy) { if (G.cur || G.air || G.airy || G.close) return; G.az = clamp(G.az - dx / G.w * 2, -.5, .5); G.el = clamp(G.el - dy / G.h * 1.2, -.25, .35); }, dial() { if (G.sim.zone) G.book(); else G.host.home(); }, act(on) { if (on === G.sim.slow || on && !G.ease()) return; A.pedal(on ? 0 : 1); G.sim.set(on); G.plan = null;
      if (!on && !G.sim.stopped && (G.sim.phase==='exit' || G.sim.t-G.outOfBend < 1.25) && G.sim.T<.69 && !G.sim.cut) {
        G.cleanExit=G.sim.t;G.hud.buzz([8,28,8]);
      } }, // on 为真是减速
    picked: () => G.pick(), repick: k => { if (k === XR && G.view === 'all') G.pick(); }, hold(on) { G.paused = on; if (on) A.quiet(); }, sound: m => A.setMute(m), voice: (s, m, who) => A.voice && A.voice(s, m, who), again: () => G.ui.go(G.hard, G.raceId), quit: () => G.ui.quit(),
  },
  book() {
    if (!this.sim.book()) return; A.sel(); this.hud.buzz([14,30,14]);
    this.yell(this.sim.hook ? this.sim.visits ? '约好了，减速等拖车靠上来。' : '约好了，减速等它靠上来。挂着拖车过线不算赢！' : '先不进站，接着跑。');
  },
  // ---- 铜圈夹出来以后，飞到镜头前转一圈，看清刻的是什么 ----
  reveal() { this.sealed = true; const n = this.body.p.ring; this.rv = { t: 0, p: n.position.clone(), q: n.quaternion.clone(), k: 0 }; this.go(this.view, .8); A.ringOut(); },
  show_(dt) {
    const r = this.rv, n = this.body.p.ring, c = this.cam, D = 1.3; n.visible = true; r.t += dt; this.hud.pops = []; if (r.t > 1.5 && !r.said) { r.said = 1; this.hud.call([{ who: 'mate', text: '缸底下压着块铜牌！', mood: 'alert' }, { who: 'mate', text: '上面刻着 L62。咱家车的机号。', mood: 'alert' }, { who: 'partner', text: '爸，拿出当年的车检单！', mood: 'panic' }], () => { r.end = r.t; }); }
    const a = sm(0, 1, clamp(r.t / 1.1)), z = r.end ? sm(0, 1, clamp((r.t - r.end) / .45)) : 0, p = this.wld(this.w / 2, this.h * lerp(.39, -.6, z), D), q = c.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.16 + Math.sin(r.t * .9) * .10, (1 - a) * -TAU - .17 + .09 * Math.sin(r.t * 1.25), 0))); n.position.lerpVectors(r.p, p, a); n.quaternion.slerpQuaternions(r.q, q, a); n.scale.setScalar(lerp(1, 2 * D * TN * .315 / .15, a));
    if (z >= 1) { n.visible = false; n.scale.setScalar(1); this.rv = null; }
  },
  // ---- 提示 ----
  lead() { if (this.over || this.endT > 0) return null; if (this.cur) return this.cur.done ? null : this.cur; const L = this.shown_(); return L.length ? L.reduce((a, f) => this.gain(f) > this.gain(a) ? f : a) : null; }, // 一次只管一处
  shown_() { return this.faults.filter(f => !f.done && !f.blind && f.t > .5 && f.view === this.view); }, // 画面里看得到的坏处
};
const aim = (p, l) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(p, l, V(0, 1, 0)));
// 公用的连招、探针、雾、续命针（../chain.js、../xray.js、../fog.js）从这里问 V8 的事
wire(G, A, { grip, size, quick, flat, pump: PUMP, seams: () => G.body.seams, stepped() { G.plan = null; }, knock() { G.kick = 1; G.spin += 1.4; buzz([12, 18, 26]); }, shot() { G.sim.buffer(HALT); G.flash = .12; G.plan = null; } });
