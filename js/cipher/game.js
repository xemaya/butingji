// 一场的规则：镜头、手势、快转慢转、递零件、续命针、铜圈、每帧推进、打分。故障在 faults.js，流程在 mission.js，数值在 sim.js
import { THREE, V, TAU, clamp, lerp, sm, damp, rnd } from '../kit.js';
import { why } from '../hud.js';
import { S as A } from './audio.js';
import { L, colx, drumAt } from './layout.js';
import { Sim, N, TUNE, WORD, blank } from './sim.js';
import { mission, make, worse, cry, drip } from './mission.js';
import { grip, size, close, flat, PUMP } from './bite.js';
import { ABC } from './body.js';
import { wire, fits, begin, offer, takePart, givePart, shots, far, lit } from '../chain.js';
import { LN, XR, PU } from './tools.js';

const TN = Math.tan(18 * Math.PI / 180), FACE = V(.10, .15, 1).normalize(), SHOTS = 2; // 镜头视角 36 度的一半；看全机时从哪边看；续命针几支
// 和全景相机共用投影。当前位置可能在特写或探针里，不能直接用 scr()。
const reserve = f => {
  if (f.nut) return [f.pos, f.nut];
  if (f.L) return [f.L[0], f.mid(), f.L[f.L.length - 1]];
  if (f.stop && f.off) return [f.pos, f.pos.clone().add(f.off)];
  return [f.hole()];
};

export const G = {
  state: 'menu', hard: false, paused: false, over: false, sim: new Sim(), e: blank(), faults: [], now: 0, time: 0, w: 1, h: 1, turn: [0, 0, 0], vis: [1, 1, 1], main: 0, lamp: 0, lampTo: 0, flick: 0, shake: 0, count: {}, extra: {}, tweens: [],
  view: 'all', ct: 1, cd: 1, near: 0, dist: 14, cur: null, held: null, weld: null, spray: 0, got: null, tip: null, fl: 1, far: false, bk: null, end: 0, vp: { x: 0, y: 0 }, kick: 0, hop: 0, spin: 0, fire: false, rv: null, puff: 0, chase: 0, dim: 1, sayT: 9,
  get tool() { return this.hud.tool; }, get fz() { return this.hud.touch ? 1.3 : 1; }, get dark() { return !!this.rv; },
  open_() { return this.faults.filter(f => !f.done); }, get scan() { return this.faults.find(f => f.blind && !f.done) || null; }, get close() { return this.view !== 'all'; }, get offer() { return offer(); },
  get sunx() { return Math.min(N, this.sim.sun + this.chase); }, get lead() { return this.sim.lead - this.chase; }, // 太阳现在画在哪；领先它几格
  get word() { return WORD[this.sim.half]; }, dt: 0,
  // 后半场先知道第六格 O。找到 P 才补上第五格，铜圈线索和两块实物屏始终一致。
  slot(i) { return this.sim.half && (i === 4 || i === 5) ? 9 - i : i; },
  on_(i) { const s = this.sim, k = this.slot(i); return (k < 4 ? k < s.base : k - 4 < s.got) && !(this.state === 'lost' && k >= (this.dying ?? 8)); },
  next_() { const s = this.sim; return this.state === 'lost' || s.lit >= N ? -1 : s.base < 4 ? s.base : this.slot(4 + s.got); }, // 正在找哪一格
  spin_() { const s = this.sim; return s.s < .06 ? '' : ABC[Math.floor(this.now * (s.x > .5 ? 11 : 4)) % ABC.length]; }, // 那一格里跳着的字母
  lug() { const f = grip.t; return f && f.drum && !f.done && f.ph != null ? { ix: f.ix, ph: f.ph, to: f.to } : null; }, // 正咬着的鼓，凸块转到哪了

  // ---- 坐标：世界和屏幕互换。d 是离镜头多远，k 是这个距离上一个单位有几像素 ----
  scr(v) { const p = v.clone().project(this.cam), d = -v.clone().applyMatrix4(this.cam.matrixWorldInverse).z; return { x: (p.x + 1) / 2 * this.w, y: (1 - p.y) / 2 * this.h, d, k: this.h / 2 / TN / Math.max(.1, d) }; },
  wld(x, y, d) { const q = V(x / this.w * 2 - 1, 1 - y / this.h * 2, .5).unproject(this.cam).sub(this.cam.position).normalize(), f = V(0, 0, -1).applyQuaternion(this.cam.quaternion); return q.multiplyScalar(d / q.dot(f)).add(this.cam.position); },

  // ---- 镜头：标题、看全机、拿探针找的两处、推近。换机位时从现在的位置滑过去 ----
  fit(B, at, w, h, n = V(0, .08, 1)) { const k = Math.min((B.r - B.l) / 2 / w, (B.b - B.t) / 2 / h); return { at, n, d: this.h / 2 / TN / k, x: (B.l + B.r) / 2, y: (B.t + B.b) / 2 }; }, // at 周围宽 2w、高 2h 的一块，正好装进屏幕上的矩形 B
  all() { // 看全机：整个柜子越大越好，但是没有一处会坏的压在界面下面
    const id = [this.w, this.h, this.hud.box.id].join(); if (this.sid === id) return this.sshot; this.sid = id;
    const P = this.sites ||= [...[0, 1, 2].flatMap(r => L.bad.map(c => V(...drumAt(r, c)))), ...L.row.map(y => V(L.disc + .22, y, L.shaft.z)), V(...L.pipe[1], L.pz), V(...L.pipe[3], L.pz), V(...L.cup), V(...L.relay), V(...L.bar[1], L.bz), V(...L.brush), V(...L.plug), V(L.plug[0] - .40, L.plug[1] - .16, L.plug[2]), V(L.clutch[0], L.clutch[1], L.shaft.z + .3), V(...L.lampwire[0], L.lz), V(...L.lampwire[3], L.lz)];
    const f = FACE, R = V(0, 1, 0).cross(f).normalize(), U = f.clone().cross(R), at = V(.36, -.1, -.2), Q = P.map(p => { const o = p.clone().sub(at); return [o.dot(R), o.dot(U), o.dot(f)]; }), S = this.hud.box.solid, W = this.w, H = this.h, F = H / 2 / TN, rail = this.hud.box.solid[3]; let best = null;
    const C = [[L.box.l, L.box.t], [L.box.r, L.box.t], [L.box.l, L.box.b], [L.box.r, L.box.b]].map(([x, y]) => { const o = V(x, y, 0).sub(at); return [o.dot(R), o.dot(U), o.dot(f)]; });
    for (const m of [17, 13, 9, 4]) { for (let d = 7; d < 26 && !best; d += .25) { let hit = null; for (let y = H * .28; y < H * .62; y += H * .016) for (let x = W * .34; x < W * .66; x += W * .012) { let ok = true, c = 0; for (const [a, b, z] of Q) { const k = F / (d - z), X = x + a * k, Y = y - b * k; if (X < m || X > W - m || Y < m || S.some(s => Math.hypot(Math.max(s.l - X, 0, X - s.r), Math.max(s.t - Y, 0, Y - s.b)) < m)) { ok = false; break; } } if (!ok) continue; for (const [a, b, z] of C) { const k = F / (d - z), X = x + a * k; c += Math.max(0, 6 - X, X - W + 6) * 4; } c += Math.abs(x - W * .5) * .2 + Math.abs(y - rail.t * .52) * .3; if (!hit || c < hit.c) hit = { c, x, y }; } if (hit && hit.c < 90) best = { at, n: f, d, x: hit.x, y: hit.y }; } if (best) break; }
    return this.sshot = best || this.fit(this.hud.box.open, at, 5.2, 2, f);
  },
  row() { const W = this.w, y = this.h * .40, m = Math.max(122, W * .17); return this.fit({ l: m, r: W - m, t: y - 40, b: y + 40 }, V((colx(2) + colx(7)) / 2, 0, .4), 2.32, .2, V(.0, .06, 1)); }, // 找缺齿的鼓：黄排六个鼓横着铺开，手指在屏下面，留在工具栏上面
  cable() { const R = this.hud.box.solid[3], t = this.hud.box.solid[1].b + 10, b = R.t - 14; return this.fit({ l: this.w * .5 - 200, r: this.w * .5 + 200, t, b }, V(L.wire.x, (L.wire.t + L.wire.b) / 2, L.wire.z), .8, (L.wire.t - L.wire.b) / 2 - .02, V(-.14, .05, 1)); }, // 找断线：那把红线竖着铺满
  slit() { // 窗帘那条缝挪到哪：看全机时露在柜子左边，左边没地方就露在柜子上面
    if (this.state === 'menu') return 1.2; const s = this.all(), k = d => this.h / 2 / TN / d, n = s.n, z = L.wall + .3, D = s.d - (z - s.at.z) * n.z, edge = s.x + (L.box.l - .17 - s.at.x) * n.z * k(s.d), px = edge > 34 ? edge - 17 : this.w * .30; return (px - s.x) / k(D) / n.z + s.at.x + (z - s.at.z) * n.x / n.z; },
  shot() {
    if (this.state === 'menu') return this.fit({ l: this.w * .475, r: this.w * .985, t: this.h * .08, b: this.h * .94 }, V(.36, -.10, -.3), 6.05, 2.2, V(-.30 + .05 * Math.sin(this.now * .3), .20, 1)); // 标题画面：右边 46% 到 100%，左边是主界面的色板
    return this.cur ? close(this.cur) : this.view === 'row' ? this.row() : this.view === 'wire' ? this.cable() : this.all();
  },
  mark() { this.from = this.now_; this.ct = 0; }, // 镜头从现在的位置出发
  go(v, sec = .5) { if (v !== this.view) A.whoosh(); this.mark(); this.view = v; this.cd = sec; this.cancel(); },
  camera(dt) {
    const c = this.cam, T = this.shot(), a = this.ct < 1 && this.from || T; this.ct = Math.min(1, this.ct + dt / this.cd); const k = this.cur ? 1 - (1 - this.ct) ** 3 : sm(0, 1, this.ct), s = this.now_ = { at: a.at.clone().lerp(T.at, k), n: a.n.clone().lerp(T.n, k) };
    for (const q of ['d', 'x', 'y']) s[q] = lerp(a[q], T[q], k); this.near = damp(this.near, this.cur ? 1 : 0, 9, dt); this.dist = s.d; const j = this.shake * (this.cur ? .10 : .16); this.shake = Math.max(0, this.shake - dt * 30); c.aspect = this.w / this.h; c.position.copy(s.at).addScaledVector(s.n.clone().normalize(), s.d); c.lookAt(s.at); c.setViewOffset(this.w, this.h, this.w / 2 - s.x + rnd(-j, j), this.h / 2 - s.y + rnd(-j, j), this.w, this.h); c.updateMatrixWorld();
  },

  // ---- 场次 ----
  start(hard) {
    this.hud.start(hard); this.cancel(); this.state = 'menu'; this.faults.forEach(f => f.gone && f.gone()); this.body.reset(); this.fx.a.length = 0; this.fog.clear();
    Object.assign(this, { state: 'play', hard: !!hard, paused: false, over: false, sim: new Sim(hard), e: blank(), faults: [], tweens: [], count: {}, extra: {}, last: null, lastc: -1, got: null, combo: 0, maxC: 0, score: 0, qs: [], tally: [0, 0, 0, 0, 0], ot: 0, time: 0, end: 0, wait: null, lamp: 0, lampTo: 0, flick: 0, sayT: 9, low: 9, rv: null, puff: 0, chase: 0, dim: 1, blaze: 0, hush: false, clock: true, shy: false, locked: false, jam: false, canStop: false, canFinish: false, rejoining: false, warned: 0, hop: 0, hops: 0, synced: 0, kick: 0, bk: null, fl: 1, planT: 0, res: null, shown: 0 });
    shots.start(V(...L.cup).add(V(0, .03, .16)), SHOTS); this.run = mission(); this.go('all', 1.4);
  },
  menu() { this.start(false); this.hud.stop(); this.state = 'menu'; this.run = null; this.sim.got = 0; this.mark(); this.cd = 1.1; A.quiet(); }, // 回标题画面
  add(f) { this.faults.push(f); f.born && f.born(); this.planT = 0; return f; },
  say(s, m = 'calm', who) { this.sayT = 0; this.hud.say(s, m, who); A.radio(); if (m === 'panic') A.low(); }, yell(s, m = 'alert') { this.say(s, m, 'partner'); }, // say 是小机器人，yell 是开机器的林姐
  tween(o, k, to, t, f) { this.tweens = this.tweens.filter(w => w.o !== o || w.k !== k); this.tweens.push({ o, k, a: o[k], b: to, t: 0, d: t, f }); },
  oily() { const f = drip(); if (f && this.sayT > 2.5) this.yell('黄排又滑了，油还在滴！', 'panic'); }, // 漏的油又滴到黄排上
  brake(keep) { if (keep) this.sim.hold = true; A.brake(); this.shake = 12; this.hud.buzz([40, 30, 20]); }, // 三排一起刹住，只有这一声
  stow() { this.free(); if (this.view !== 'all') this.go('all'); for (const f of this.open_()) { f.done = f.dead = true; f.gone && f.gone(); if (f.x) f.x.shut = 1; } this.faults = []; this.body.tooth = this.body.cut = null; this.got = null; }, // 坏着没修的收起来，不算玩家漏掉
  unclutch() { const s = this.sim; s.open = true; s.slid = 0; this.locked = true; this.shake = 12; A.brake(); }, // 压环松开：三排全停，开始往回溜
  light() { A.lamp(this.sim.lit - 3); this.hud.buzz(16); this.pop = 1; },

  // ---- 咬住：点中一处，镜头推近，工具飞过去；松开之前，手在屏幕哪里动都算数 ----
  aim(f) { if (this.cur === f && !this.end) return; this.free(); this.mark(); this.cd = .32; this.cur = f; },
  arrive(f) { this.mark(); this.view = 'all'; this.aim(f); }, // 探针找到了：直接推近到那一处
  bite(f) { begin(f); if (grip.mode === 'turn') grip.ang = .55; this.fl = 0; if (f.drum) { const o = f.pos, y = L.row[f.r], x = colx(f.c); f.to = Math.hypot(o.x - x, o.y - y) > .1 ? Math.atan2(o.y - y, o.x - x) : -.42; f.ph = this.body.phase(f.ix, f.to); } }, // to：凸块转到哪个角度会撞上工具
  free() { grip.free(); this.held = this.weld = this.cur = null; this.hop = 0; this.end = 0; },
  cancel() { this.free(); this.hud.cancel(); }, drop(sec = .25) { this.held = this.weld = null; if (grip.on) grip.broke(sec); }, // drop：这一下断了，工具还咬着
  knock(f) { this.kick = 1; A.clang(.55); this.hud.buzz([12, 18, 26]); },
  pick() { A.sel(); const s = this.scan; if (this.tool === XR) { if (s && s.t > .3 && !this.cur) this.go(s.view); } else if (this.close) this.go('all'); }, // 拿起探针，镜头自己靠近藏着毛病的那一片；换别的工具就退回去
  press(f, x, y) { this.vp = { x, y }; f.idle = 0; if (f.mute > 0) f.early = 1; f.touched = 1; if (f.down(x, y) === false || f.done) return false; this.held = f; return true; },
  drag(f, x, y) { this.vp = { x, y }; if (this.held === f && f.move && !(this.hop && f.s.m === 'fit')) f.move(x, y); },
  lift(f) { const h = this.held === f; this.held = this.weld = null; if (h && f.up) f.up(); },
  hands(dt) {
    this.hud.step(dt); this.kick = Math.max(0, this.kick - dt * 7); { const a = grip.t && grip.mode === 'turn' ? grip.ang : null; if (a != null && this.a0 != null) { let d = a - this.a0; d -= TAU * Math.round(d / TAU); this.spin += d; } this.a0 = a; } if (this.fl < 1 && grip.t && (this.fl = Math.min(1, this.fl + dt / .17)) >= 1) { grip.t.bt = this.now; A.bite(); this.hud.buzz(18); } if (this.bk && (this.bk.t += dt) > .42) this.bk = null;
    this.bump(dt); const f = this.cur; if (!f) return; if (this.end > 0) { if ((this.end -= dt) <= 0) { this.end = 0; this.go(this.view); } return; }
    if (f.done) { if (f.blind) return; grip.free(); this.held = this.weld = null; this.hud.buzz(24); this.end = f.aid ? .16 : .42; if (f.aid) shots.again(); return; } // 停一下，看清楚修好了再退回去
    if (grip.t && !this.fits(f)) { grip.free(); this.held = this.weld = null; } // 这一步做完，下一步要换别的工具：镜头不动，等着
  },
  // 红弧扫过工具时套筒让一下，青弧到位可追拍。泵杆、钳口靠自己的棘爪留在原位。
  bump(dt) {
    const f = grip.t, s = this.sim, x = s.x;
    if (this.hop && (this.hop.t += dt) >= this.hop.d) { this.hop = 0; A.land(); }
    if (!f || !f.drum || f.done || this.fl < 1 || s.open || s.trip > 0 || this.e.stop || s.hold) return;
    f.ph = (f.ph ?? .3) + dt * lerp(.25, 1, x) / TUNE.jolt;
    if (f.ph < 1) return;
    f.ph -= 1;
    if (x < .3) return;
    this.hop = { t: 0, d: (1 - TUNE.grip) * TUNE.jolt * x, x };
    this.hops++; A.jolt(); this.hud.buzz(16); this.shake = Math.max(this.shake, 2.5);
    if (!this.hard && this.hops === 2 && !this.ui.told.jolt) {
      this.ui.tell('jolt'); this.yell('趁青弧动手，或点慢转。', 'alert');
      this.hud.e.pal.classList.add('ask');
      setTimeout(() => this.hud.e.pal.classList.remove('ask'), 3000);
    }
  },
  // 只有这一段真的修完才给加速。反复碰工具不能攒分或攒时间。
  sync(f, at) {
    this.synced++; this.score += 120;
    this.sim.boost[f.r] = TUNE.boost;
    this.hud.buzz([12, 20, 14]); A.liftBeat(f.r);
    this.note('追拍加速', at, 4);
  },
  fits(f, k) { return fits(f, k); },
  find(x, y) { // 点到哪一处：最近的算，差五十六像素以内都算
    let b = null, bd = 1e9; const lim = grip.t ? 40 : this.hud.REACH; for (const f of shots.open(this.tool) ? [...this.faults, shots.aid] : this.faults) { if (f.done || f.blind || f.view !== this.view) continue; const s = this.scr(f.a()); let d = far(f, x, y); if (d > Math.max(lim, size(f) * s.k + 24)) continue; d -= this.fits(f) ? 14 : 0; if (d < bd) { bd = d; b = f; } } return b;
  },
  onDeck(p) {
    const v = this.all();
    if (!v.R) {
      v.R = V(0, 1, 0).cross(v.n).normalize();
      v.U = v.n.clone().cross(v.R);
    }
    const d = p.clone().sub(v.at), k = this.h / (2 * TN * (v.d - d.dot(v.n)));
    return { x: v.x + d.dot(v.R) * k, y: v.y - d.dot(v.U) * k };
  },
  gap(a, b) {
    const m = this.onDeck(a), n = this.onDeck(b);
    return Math.hypot(m.x - n.x, m.y - n.y);
  },
  apart(f) {
    // 从放置起就保留探针发现后的位置、离合的两个工位和焊缝两端。
    const m = reserve(f);
    let gap = Infinity;
    for (const x of this.faults) if (!x.done && x !== f) {
      for (const a of reserve(x)) for (const b of m) gap = Math.min(gap, this.gap(a, b));
    }
    return gap;
  },

  // ---- 打分 ----
  rate(q, p, o = {}) {
    const f = this.cur, w = o.w || 1; if (f && f.early) q = Math.min(4, q + 1); /* 齐停了，牌子还没出就自己找到的，加一档 */ this.tally[q]++; this.qs.push([q, w]); this.combo = q >= 3 ? this.combo + 1 : 0; this.maxC = Math.max(this.maxC, this.combo);
    this.score += [0, 40, 120, 240, 400][q] * w * (1 + Math.min(10, this.combo) * .08) | 0; A.rate(q, this.combo); const v = p.clone(); if (!this.rv) this.score += this.hud.pop(() => this.scr(v), q, q >= 3 ? this.combo : 0);
  },
  note(s, p, q = 1) { const v = p.clone(); this.hud.note(() => this.scr(v), s, q); },

  // ---- 谁最该先修：修好它能快多少，和单剩它一处会慢多少，各看一半 ----
  gather(skip) { const e = blank(), ice = shots.still > 0; for (const f of this.faults) if (!f.done && f !== skip && !(ice && !f.stop)) f.fx(e); return e; }, // 续命针的五秒里坏着的照常转，全停的不管用
  think(dt) { if ((this.planT -= dt) > 0) return; this.planT = .5; const O = this.open_(), run = e => e.stop ? 0 : e.all * Math.min(...e.row), b = run(this.gather()); for (const f of O) { const e = blank(); f.fx(e); f.save = f.boss || f.stop ? 60 : (run(this.gather(f)) - b) * 22 + (1 - run(e)) * 14 + (f.constructor.name === 'Leak' ? 14 : 0) + (f.st && (f.hot > 0 || f.warm) ? 16 : 0) + f.t * .1 + .5; } }, // 还红着的焊道、冻着的，先做完
  gain: f => (f.save || .5) / (f.fix || 3),
  first() { if (this.cur && !this.cur.done) return this.cur; const O = this.open_().filter(f => !(f.mute > 0)); return O.length ? O.reduce((a, f) => this.gain(f) > this.gain(a) ? f : a) : null; },

  // ---- 每帧 ----
  step(dt) {
    this.now += dt; this.dt = dt; const s = this.sim, H = this.hud, on = this.state === 'play', talk = H.calling, ice = on && !talk && H.frozen, gd = dt * (this.rv ? .3 : ice ? .05 : 1); this.sayT += dt; this.fire = lit(); this.spray = 0;
    for (const w of this.tweens.slice()) { if (ice) break; w.t = Math.min(1, w.t + dt / w.d); w.o[w.k] = lerp(w.a, w.b, sm(0, 1, w.t)); if (w.t >= 1) { this.tweens = this.tweens.filter(x => x !== w); w.f && w.f(); } }
    this.shaft(gd); this.camera(dt); this.fx.step(gd); this.body.seams.step(gd); if (this.rv) this.show_(dt); if (!on) { this.smoke(dt); if (this.over) this.after(dt); return; } if (talk || ice) { H.step(dt); this.loops(); return; }
    if (!this.rv && !this.rejoining) this.time += gd;
    while (!this.wait || this.wait(gd)) { const r = this.run.next(); if (r.done || this.state !== 'play') { this.wait = () => false; break; } if (typeof r.value === 'number') { let t = r.value; this.wait = d => (t -= d) <= 0; } else this.wait = r.value; break; } if (this.state !== 'play') return; // 产出数字就等几秒，产出函数就等到它为真
    if (this.rv || this.rejoining || H.calling) { H.step(dt); this.loops(); return; }
    for (const f of this.faults.slice()) { f.upd(shots.lag(f, gd)); if (f.mute > 0) f.mute -= gd; } this.faults = this.faults.filter(f => !f.dead);
    // 谁决定下一格能不能亮，只由主线结点控制。随机故障、玩家快慢不会留下永久关闭的门。
    const waiting = s.half
      ? this.jam || s.got === 3 && !this.canFinish
      : s.got === 2 && !this.count.Plug || s.got === 3 && !this.canStop;
    s.gate = waiting ? .97 : 1;
    s.still = shots.still; s.step(gd, this.e = this.gather(), { n: this.open_().length, quiet: this.hush || this.dark || this.shy, clock: this.clock && !this.rv, jam: this.jam }); shots.step(gd); for (const k of s.ev) this.event(k); if (this.time > 1) this.low = Math.min(this.low, s.lead);
    this.hands(dt); this.smoke(dt, gd); const f = this.held; if (f && f.hold && grip.touch) f.hold(gd, this.vp.x, this.vp.y, dt); this.think(gd); this.hints(); if (s.t <= 0) { this.lose(); return; } this.loops();
  },
  event(k) {
    const s = this.sim; if (k === 'found') { this.light(); if (s.lit === N) return; } else if (k === 'lost') { A.lost(s.lit); this.shake = 9; this.hud.buzz([18, 30, 18]); this.drop1 = 1; }
    else if (k === 'lift') {
      A.liftBeat(1); this.hud.buzz([12, 23, 16]);
      if (!this.hard && !this.ui.told.boost) {
        this.ui.tell('boost'); this.yell('凉透了，三排一起追！', 'joy');
      }
    }
    else if (k === 'trip') { A.brake(); this.shake = 14; this.yell('离合过热，脱开了！', 'panic'); }
    else if (k === 'mesh') { A.roll(.8); this.shake = 6; this.yell('离合打滑，慢转到半圈！', 'panic'); }
    else if (k === 'grip') { A.mesh(1); this.yell('咬住了！换快转！', 'joy'); }
    else if (k === 'brew') { const f = worse(); if (!f) { s.brew = .7; return; } A.burst(); this.shake = 4; if (this.sayT > 2) this.yell(cry(f), 'panic'); }
  },
  hints() { // 第一次遇到的，说一声；严苛不说
    if (this.hard || this.sayT < 2.5 || this.hush || this.shy || this.dark) return; const T = this.ui.told, s = this.sim, n = this.open_().length;
    if (!T.shot && shots.n === SHOTS && !grip.t && !this.cur && !this.close && s.h > .84 && n > 0 && !s.slow) { this.ui.tell('shot'); this.say('撑不住就打一针。', 'alert'); this.hud.flash(PU, 'ask'); }
    else if (!T.part && !this.got && !grip.t && this.offer && this.cur && this.cur.want) { this.ui.tell('part'); this.say('新的，用抓钳夹。', 'alert'); }
    if (s.lead < 0 && !s.slipping && !this.warned && this.time > 20) { this.warned = 1; this.yell(s.slow ? '进度落后了，快转！' : '进度落后了，快修！', 'panic'); } if (s.lead > .6) this.warned = 0;
  },
  shaft(dt) { // 三排怎么转，只管看得见的
    const s = this.sim, play = this.state === 'play', still = this.over || s.open || s.hold || s.trip > 0 || play && this.e.stop, F = play ? this.open_() : [], slip = play && !this.rv && !this.rejoining && (s.open || s.trip > 0) && shots.still <= 0;
    for (let r = 0; r < 3; r++) {
      let k = 1; if (play) { k = this.e.row[r] * this.e.all; if (r === 2 && F.some(f => f.blind && f.view === 'wire')) k = .12; } const to = still ? 0 : (play ? lerp(.30, 1, s.x) * s.traction * (s.boost[r] > 0 ? 1.35 : 1) : .5) * lerp(.10, 1, k) * (k < .3 ? .5 : 1); this.vis[r] += (to - this.vis[r]) * (1 - Math.exp(-dt * (to < this.vis[r] ? 7 : 2.4)));
      const jerk = play && !still && (F.some(f => f.constructor.name === 'Relay') || r === 1 && F.some(f => f.constructor.name === 'Tooth')) ? Math.max(0, .35 + 1.3 * Math.sin(this.now * 9 + r * .4)) : 1, was = this.turn[r]; this.turn[r] += this.vis[r] * jerk * dt * .95 - (slip ? dt * .22 : 0); // 继电器粘住、齿缺了：一顿一顿。离合脱开：慢慢往回溜
      if ((play || this.show?.active) && Math.floor(was * 10) !== Math.floor(this.turn[r] * 10)) A.tick(r, this.vis[r]);
    }
    this.main += dt * .9 * (still && !s.open ? 0 : s.open ? .15 : play ? s.s * this.e.all : .6); const fl = this.flick ? (Math.sin(this.now * 31) + Math.sin(this.now * 17.3) > .4 ? 1 : .06) : this.lampTo; this.lamp = damp(this.lamp, fl, this.flick ? 40 : 12, dt); this.pop = Math.max(0, (this.pop || 0) - dt * 1.6);
  },

  // ---- 主离合冒的烟：热到七成开始，先盖住剖面，再往左漫到鼓上。拿着气压枪在哪都行，往回一拉整片吸走 ----
  get airy() { return !this.close && this.fog.ready(); }, get air() { return this.fog.air; },
  smoke(dt, gd = dt) {
    const F = this.fog, s = this.sim, play = this.state === 'play' && !this.over, cl = this.faults.find(f => f.boss && !f.done), hot = play && !this.rv && !this.flick && (s.h > TUNE.smoke || cl && cl.st < 2 && !(this.body.boss && this.body.boss.frost > .5)); this.hotT = hot ? (this.hotT || 0) + gd : 0; const seen = f => !f.done && !f.blind && f.view === this.view && !(f.mute > 0), src = this.src ||= { hole: () => V(L.clutch[0], L.clutch[1] + .15, .1), a: () => V(L.clutch[0], L.clutch[1] + .15, .1) };
    F.step(shots.still > 0 ? 0 : gd, hot || this.puff, play && !this.close ? [src, ...this.faults.filter(f => seen(f) && (f.a().x > 2 || this.hotT > 2.2 && s.h > TUNE.smoke))] : []); if (shots.still > 0 && F.any) F.suck(gd * .5, .5); if (!play) return;
    F.pull(dt, !this.close); if (this.held && this.tool === PU) { const q = this.scr(this.held.a()); F.wipe(q.x, q.y, dt); } // 正吸着的那处，烟也跟着散
    if (F.thick(this.first()) && !this.ui.told.fog && this.sayT > 1.5) { this.ui.tell('fog'); this.yell('看不清了，把烟吸走！', 'panic'); }
  },

  // ---- 铜圈夹出来以后，飞到镜头前转一圈，看清刻的是什么 ----
  reveal(p) { this.hud.pops = []; this.cur = null; grip.free(); this.held = this.weld = null; const n = this.body.ring; this.rv = { t: 0, p: p.clone(), q: this.cam.quaternion.clone() }; n.visible = true; n.position.copy(p); this.go('all', .8); A.ringOut(); },
  show_(dt) {
    const r = this.rv, n = this.body.ring, c = this.cam, D = 3; r.t += dt; if (r.t > 1.7 && !r.said) { r.said = 1; this.hud.call([{ who: 'mate', text: '第五只铜圈，刻着 O。', mood: 'alert' }, { who: 'partner', text: '第六格，刚好对上！', mood: 'joy' }, { who: 'partner', text: '就是它卡的，怪不得停错！', mood: 'alert' }], () => { r.end = r.t; }); }
    const a = sm(0, 1, clamp(r.t / 1.2)), z = r.end ? sm(0, 1, clamp((r.t - r.end) / .5)) : 0, p = this.wld(this.w / 2, this.h * lerp(.37, -.5, z), D), q = c.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(.30 + Math.sin(r.t * .9) * .08, (1 - a) * -TAU + .10 * Math.sin(r.t * 1.2), 0))); n.position.lerpVectors(r.p, p, a); n.quaternion.slerpQuaternions(r.q, q, a); n.scale.setScalar(lerp(1, 2 * D * TN * .30 / .15, a)); if (z >= 1) { n.visible = false; this.rv = null; }
  },

  // ---- 输赢 ----
  finish(how) { this.free(); this.over = true; this.state = how; this.rv = this.got = null; this.ot = 0; this.shown = 0; this.go('all', 1.2); A.quiet(); },
  lose() { this.sim.hold = true; this.hud.mood('panic'); this.finish('lost'); this.lampTo = 0; A.fail(); this.hud.over(); },
  win(img) {
    let a = 0, b = 0;
    for (const [q, w] of this.qs) { a += [0, .35, .65, .88, 1][q] * w; b += w; }
    const s = this.sim, heat = 1 - Math.min(2, s.trips) / 2;
    const tempo = clamp((this.synced + s.lifts) / 6);
    const v = (a / (b || 1)) * .56 + clamp(s.t / (this.hard ? 26 : 74)) * .22 + heat * .10 + tempo * .12;
    this.score += Math.round(s.t) * 60 + heat * 800 + Math.round(tempo * 450);
    const cue = s.trips ? '少烧一次离合' : tempo < .8 ? '多抓几次青弧' : '再快些';
    this.res = {
      rank: v >= .94 ? 'S' : v >= .80 ? 'A' : v >= .64 ? 'B' : 'C',
      note: why(this.qs, v, .56, [.94, .80, .64], `离天亮还有 ${Math.round(s.t)} 秒`, cue),
      v, score: this.score,
    };
    this.img = img; this.finish('win'); A.win();
  },
  after(dt) { // 收尾：账本变成字，林姐一句，电话打进来
    this.ot += dt; const H = this.hud; if (this.state === 'win') { if (this.ot > 1.3 && !this.shown) { this.shown = 1; H.call([{ who: 'partner', text: '去海港只剩一班车了！', mood: 'panic', img: this.img }, { who: 'mate', text: '是末班车的司机。', mood: 'alert', on: () => A.phone() }, { name: '石叔', face: 'assets/crew/shi.webp', text: '火追到车尾了！能听见吗？' }], () => { H.over(); this.ui.result(); }); } }
    else { this.dying = Math.max(0, this.sim.lit - Math.floor(this.ot * 3.4)); if (this.ot > .5 && !this.shown) { this.shown = 1; } if (this.ot > 3.2 && this.shown < 2) { this.shown = 2; this.ui.result(); } }
  },

  // ---- 声音跟着状态走 ----
  loops() { const s = this.sim, mute = this.dark || this.hud.calling || this.paused; A.loop('spray', !mute && this.spray ? 1 : 0); A.loop('weld', !mute && this.weld ? 1 : 0); A.loop('oil', 0); A.loop('hum', mute ? .1 : .2 + .5 * s.s, 70 + 60 * s.s); A.loop('leak', mute ? 0 : clamp((s.h - .74) * 3)); },

  // ---- 点按规则要问的事，规则本身在 ../hud.js ----
  host: {
    live: () => G.state === 'play' && !G.paused, ready: () => G.ct >= .6 && !G.end && !G.dark && !G.rejoining, find: (x, y) => G.airy ? null : G.find(x, y), need: f => f.need(), near: f => G.cur === f, close(f) { G.aim(f); }, // close 只推近，不咬
    bite(f) { G.aim(f); if (f.want && G.got !== f.want) { G.got = null; return; } G.bite(f); }, wrong(f, k) { if (k < 0) return; const n = f.no = (f.no || 0) + 1; G.bk = { f, t: 0 }; A.wrong(); if (n < 2 && !G.hard) return; f.bad++; G.combo = 0; }, // 标准里头一回算“先点零件再挑工具”，不罚
    loose(stay) { if (!stay) { G.go(G.view); return; } grip.free(); G.held = G.weld = null; }, take: takePart, give: givePart,
    home() { if (G.dark || G.close) return; if (G.cur) G.go('all'); }, see(f) { if (G.dark) return; if (f.blind) { if (G.tool === XR) G.go(f.view); else { A.click(.6); G.hud.flash(XR, 'ask'); } return; } if (grip.t || !G.host.ready()) return; if (f.view !== G.view) G.go(f.view); else G.aim(f); }, dial() { G.host.home(); },
    at(x, y) { if (G.close) return true; if (G.airy) { const t = G.find(x, y); if (t) { G.hud.hit(t); return true; } } return false; },
    act(on) { const s = G.sim; if (on === s.slow) return; A.gear(on); s.slow = on; if (on) G.hud.e.pal.classList.remove('ask'); }, // on 为真是慢转
    picked: () => G.pick(), repick: k => { if (k === XR && G.view === 'all') G.pick(); }, hold(on) { G.paused = on; if (on) A.quiet(); }, sound: m => A.setMute(m), voice: (s, m, who) => A.voice(s, m, who), again: () => G.start(G.hard), quit: () => G.ui.quit(),
  },
};
// 接上公用的连招、X光屏、烟
export const link = () => wire(G, A, { grip, size, flat, pump: PUMP, seams: () => G.body.seams, quick: () => !grip.t?.drum ? 1 : G.hop ? 0 : grip.t.green ? 1.36 : 1, stepped: () => { G.planT = 0; }, knock: f => G.knock(f), gain: G.gain, say: (s, m) => G.say(s, m), quiet: s => G.sayT > s, shot() { A.shot(); G.shake = 5; } });
