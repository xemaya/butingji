// 一场的规则：镜头、点到哪一处、咬住、停这排、打分、输赢。故障在 faults.js，流程在 mission.js，数值在 sim.js
import { THREE, V, TAU, clamp, lerp, sm, damp, rnd } from '../kit.js';
import { S as A } from './audio.js';
import { L, drumAt } from './layout.js';
import { Sim, N, LAP, TUNE, blank, weigh } from './sim.js';
import { mission, make, GAP, any } from './mission.js';
import { grip, spec, size, close } from './bite.js';
import { KICK, Skew, Slip } from './faults.js';

const TN = Math.tan(18 * Math.PI / 180), FACE = V(.10, .15, 1).normalize(), LOOK = 6, FAST = 12, WARP = .5; // 镜头视角 36 度的一半；看全机时从哪边看；看穿停几秒，之后几秒里外面的一切只有几成快，手照常快
export const PX = 38; // 750×270 看全机时一个单位有几像素，算两处坏的隔多远用它

export const G = {
  state: 'menu', hard: false, paused: false, sim: new Sim(), e: blank(), faults: [], now: 0, turn: [0, 0, 0], lug: [0, 0, 0], lugv: [.5, .5, .5], vis: [1, 1, 1], gapx: [0, 0, 0], main: 0, lit: 0, big: 0, bigTo: 0, flick: 0, shake: 0, w: 1, h: 1,
  held: null, spray: false, weld: null, swing: 0, vp: { x: 0, y: 0 }, cur: null, fl: 1, bk: null, xT: 0, fastT: 0, gauge: 0, ct: 1, cd: 1, end: 0,
  get tool() { return this.hud.tool; },
  open_() { return this.faults.filter(f => !f.done); }, room(n = 1) { return this.open_().length + n <= (this.hard ? 4 : 3); }, // 标准最多同时坏三处，严苛四处

  // ---- 坐标：世界和屏幕互换。d 是离镜头多远，k 是这个距离上一个单位有几像素 ----
  scr(v) { const p = v.clone().project(this.cam), d = -v.clone().applyMatrix4(this.cam.matrixWorldInverse).z; return { x: (p.x + 1) / 2 * this.w, y: (1 - p.y) / 2 * this.h, d, k: this.h / 2 / TN / d }; },
  wld(x, y, d) { const q = V(x / this.w * 2 - 1, 1 - y / this.h * 2, .5).unproject(this.cam).sub(this.cam.position).normalize(), f = V(0, 0, -1).applyQuaternion(this.cam.quaternion); return q.multiplyScalar(d / q.dot(f)).add(this.cam.position); },

  // ---- 镜头：标题、看全机、推近。换机位时从现在的位置滑过去 ----
  fit(B, at, w, h, n = V(0, .08, 1)) { const k = Math.min((B.r - B.l) / 2 / w, (B.b - B.t) / 2 / h); return { at, n, d: this.h / 2 / TN / k, x: (B.l + B.r) / 2, y: (B.t + B.b) / 2 }; }, // at 周围宽 2w、高 2h 的一块，正好装进屏幕上的矩形 B
  sites: null,
  all() { // 看全机：整个柜子越大越好，但是没有一处会坏的压在界面下面
    const id = [this.w, this.h, this.hud.box.id].join(); if (this.sid === id) return this.sshot; this.sid = id;
    const P = this.sites ||= [...[0, 1, 2].flatMap(r => L.bad.map(c => V(...drumAt(r, c)))), ...L.row.map(y => V(L.nut, y, L.shaft.z)), V(...L.leak), V(...L.cup), V(...L.relay), V(...L.plug), V(L.clutch[0], L.clutch[1], L.shaft.z + .3), V(L.wire[1][0], L.wire[1][1], L.wz), V(L.wire[4][0], L.wire[4][1], L.wz)];
    const f = FACE, R = V(0, 1, 0).cross(f).normalize(), U = f.clone().cross(R), at = V(.36, -.1, -.2), Q = P.map(p => { const o = p.clone().sub(at); return [o.dot(R), o.dot(U), o.dot(f)]; }), S = this.hud.box.solid, W = this.w, H = this.h, F = H / 2 / TN, rail = this.hud.box.solid[3]; let best = null;
    const C = [[L.box.l, L.box.t], [L.box.r, L.box.t], [L.box.l, L.box.b], [L.box.r, L.box.b]].map(([x, y]) => { const o = V(x, y, 0).sub(at); return [o.dot(R), o.dot(U), o.dot(f)]; });
    for (const m of [17, 13, 9, 4]) { for (let d = 7; d < 26 && !best; d += .25) { let hit = null; for (let y = H * .28; y < H * .62; y += H * .016) for (let x = W * .34; x < W * .66; x += W * .012) { let ok = true, c = 0; for (const [a, b, z] of Q) { const k = F / (d - z), X = x + a * k, Y = y - b * k; if (X < m || X > W - m || Y < m || S.some(s => Math.hypot(Math.max(s.l - X, 0, X - s.r), Math.max(s.t - Y, 0, Y - s.b)) < m)) { ok = false; break; } } if (!ok) continue; for (const [a, b, z] of C) { const k = F / (d - z), X = x + a * k; c += Math.max(0, 6 - X, X - W + 6) * 4; } c += Math.abs(x - W * .5) * .2 + Math.abs(y - rail.t * .52) * .3; if (!hit || c < hit.c) hit = { c, x, y }; } if (hit && hit.c < 90) best = { at, n: f, d, x: hit.x, y: hit.y }; } if (best) break; }
    return this.sshot = best || this.fit(this.hud.box.open, at, 5.2, 2, f);
  },
  slit() { // 窗帘那条缝挪到哪：看全机时露在柜子左边，左边没地方就露在柜子上面
    if (this.state === 'menu') return 1.2; const s = this.all(), k = d => this.h / 2 / TN / d, n = s.n, z = L.wall + .3, D = s.d - (z - s.at.z) * n.z, edge = s.x + (L.box.l - .17 - s.at.x) * n.z * k(s.d), px = edge > 34 ? edge - 17 : this.w * .30; return (px - s.x) / k(D) / n.z + s.at.x + (z - s.at.z) * n.x / n.z; },
  shot() {
    if (this.state === 'menu') return this.fit({ l: this.w * .475, r: this.w * .985, t: this.h * .08, b: this.h * .94 }, V(.36, -.10, -.3), 6.05, 2.2, V(-.30 + .05 * Math.sin(this.now * .3), .20, 1)); // 标题画面：右边 46% 到 100%，左边是主界面的色板
    return this.cur ? close(this.cur) : this.all();
  },
  go(sec) { this.from = this.now_; this.ct = 0; this.cd = sec; },
  camera(dt) {
    const c = this.cam, T = this.shot(), a = this.ct < 1 && this.from || T; this.ct = Math.min(1, this.ct + dt / this.cd); const k = sm(0, 1, this.ct), s = this.now_ = { at: a.at.clone().lerp(T.at, k), n: a.n.clone().lerp(T.n, k) };
    for (const q of ['d', 'x', 'y']) s[q] = lerp(a[q], T[q], k); const j = this.shake * (this.cur ? .10 : .16); this.shake = Math.max(0, this.shake - dt * 30); c.aspect = this.w / this.h; c.position.copy(s.at).addScaledVector(s.n.clone().normalize(), s.d); c.lookAt(s.at); c.setViewOffset(this.w, this.h, this.w / 2 - s.x + rnd(-j, j), this.h / 2 - s.y + rnd(-j, j), this.w, this.h); c.updateMatrixWorld();
  },

  // ---- 场次 ----
  start(hard) {
    this.free(); this.hud.start(hard); this.body.reset(); this.fx.a.length = 0; Object.assign(this, { state: 'play', hard: !!hard, paused: false, sim: new Sim(hard), e: blank(), faults: [], cur: null, leave: 0, xT: 0, fastT: 0, gauge: hard ? .5 : .3, combo: 0, maxC: 0, score: 0, tally: [0, 0, 0, 0, 0], end: 0, time: 0, wait: null, lit: 0, big: 0, bigTo: 0, flick: 0, late: 0, warned: 0, taught: 0, used: 0, knocks: 0, slips: 0, run: mission() }); this.go(1.4);
  },
  menu() { this.free(); this.hud.stop(); this.body.reset(); this.fx.a.length = 0; this.sim = new Sim(); this.state = 'menu'; this.faults = []; this.cur = null; this.lit = 4; this.big = this.bigTo = this.flick = 0; this.go(1.1); A.quiet(); }, // 回标题画面
  add(f) { this.faults.push(f); f.born(); this.plan = 0; return f; },
  oily() { const f = new Slip(1, true); return this.room() && !this.open_().some(x => x.kind === 'Slip' && x.r === 1) && this.apart(f) >= 56 ? this.add(f) : null; }, // 漏的油滴到黄排离合上，又滑了
  win() {
    const n = this.tally, q = (n[4] + n[3] * .85 + n[2] * .55 + n[1] * .2) / Math.max(1, n.reduce((a, b) => a + b)), s = this.sim, v = q * .55 + clamp(s.t / ((this.hard ? TUNE.hard : TUNE.dawn) * (this.hard ? .14 : .30))) * .45; this.over('win'); A.win();
    this.score += Math.round(s.t) * 60; this.res = { rank: v > .90 ? 'S' : v > .76 ? 'A' : v > .58 ? 'B' : 'C', score: this.score }; this.ui.played = true;
  },
  over(how) { this.free(); this.cur = null; this.leave = 0; this.go(1.2); this.state = how; this.end = how === 'win' ? 2.4 : 3.2; this.ot = 0; A.quiet(); this.hud.over(); }, // 画面先停好，再出结算

  // ---- 停这排 ----
  act() { const f = this.cur; return f && grip.t === f && !f.done && f.run && !this.leave && this.xT <= 0 && this.fl >= 1 ? '停' : null; }, // 只对着正咬住的那一排，这排在转才有
  halt() {
    const f = this.cur; if (!this.act()) return; const n = this.sim.lamps, w = this.sim.halt(f.r); A.halt(); this.hud.buzz(30); this.shake = 6; if (this.sim.lamps < n) { this.lit = this.sim.lamps; A.dead2(); this.shake = 9; this.hud.note(() => this.scr(f.a()), '丢了一个字母'); } else if (w * LAP[f.r] > .6) this.hud.note(() => this.scr(f.a()), `−${Math.round(w * LAP[f.r])} 秒`, 0); this.plan = 0;
    if (f.kind === 'Skew' || f.st == null) return; f.numb = 0;
  },
  jam(r) { this.plan = 0; return this.sim.jam(r) * LAP[r]; }, // 手滑，这一圈白算，返回丢了几秒
  fixed(f) { if (f.r >= 0 && this.sim.off[f.r]) { this.sim.free(f.r); A.roll(.5); } this.plan = 0; },
  next(f) { grip.free(); this.held = this.weld = null; this.spray = false; const a = this.hud.host.need(f); this.ct = Math.min(this.ct, .999); this.from = this.now_; this.go(.35); if (a === this.tool) { grip.take(f, spec(f)); grip.cool = .3; this.fl = 0; } }, // 这一步做完，下一步要换别的工具就等着
  join(n) { this.sim.loose[[2, 1, 0][n]] = false; },
  knock(f) { // 手滑碰坏旁边的：隔一个鼓的指针错开一格。标准前半分钟只坏一处，不碰歪
    if (!this.room() || f.r < 0 || !this.hard && this.time < 31) return; const O = f.c < 0 ? [] : [-2, 2, -3, 3].map(d => f.c + d).filter(c => L.bad.includes(c)).map(c => new Skew(f.r, c)); for (const r of [f.r - 1, f.r + 1]) if (r >= 0 && r < 3 && f.c >= 0) for (const c of [f.c - 1, f.c + 1]) if (L.bad.includes(c)) O.push(new Skew(r, c)); const P = O.filter(x => this.apart(x) >= GAP && !this.open_().some(y => y.r === x.r && y.kind === 'Skew')); if (!P.length) return; this.add(P[0]); this.knocks++; A.clang(.7); this.hud.note(() => this.scr(P[0].a()), '碰歪了', 0);
  },
  // 新坏的一处要离已经坏的远一点。算的是 750×270 看全机时差多少像素，别的屏幕只会更宽
  gap(a, b) { return Math.hypot(a.x - b.x, a.y - b.y) * PX; },
  apart(f) { const m = f.mid ? f.mid() : f.a(); return Math.min(999, ...this.open_().filter(x => x !== f).map(x => this.gap(m, x.mid ? x.mid() : x.a()))); },

  // ---- 咬住以后：手指的动作由 ../grip.js 换算好，从这几个口子进来 ----
  press(f, x, y) { this.vp = { x, y }; if (f.down && f.down(x, y) === false) return false; this.held = f; this.spray = f.by === 'hold'; },
  drag(f, x, y) { this.vp = { x, y }; if (this.held !== f) return; f.move && f.move(x, y); },
  lift(f) { const h = this.held === f; this.held = null; this.spray = false; h && f.up && f.up(); },
  drop(sec) { this.held = this.weld = null; this.spray = false; grip.broke(sec); }, // 这一下断了，工具还咬着
  free() { const f = grip.t || this.cur; grip.free(); this.held = this.weld = null; this.spray = false; if (f && f.r >= 0 && this.sim.off[f.r]) { this.sim.free(f.r); A.roll(.5); } }, // 手拿开，停着的那排自己合上
  pick() { A.sel(); },

  rate(q, at) {
    this.tally[q]++; this.combo = q >= 3 ? this.combo + 1 : 0; this.maxC = Math.max(this.maxC, this.combo); this.gauge = Math.min(1, this.gauge + [0, .02, .06, .11, .15][q] * (this.hard ? 2.7 : 1)); this.score += [0, 40, 120, 240, 400][q] * (1 + Math.min(10, this.combo) * .08) | 0;
    A.rate(q, this.combo); const v = at.clone(); this.hud.pop(() => this.scr(v), q, q >= 3 ? this.combo : 0);
  },
  note(text, at) { const v = at.clone(); this.hud.note(() => this.scr(v), text); },

  // ---- 谁最该先修：不修它，再找到两个字母要晚几秒 ----
  gather(skip) { const e = blank(); for (const f of this.faults) if (!f.done && f !== skip) f.fx(e); return this.lean(e, skip); },
  lean(e, skip) { const c = this.cur; if (c && c !== skip && grip.t === c && !c.done && c.run) e.row[c.r] *= TUNE.press; return e; },
  ahead(e) { const s = this.sim.clone(), n = Math.min(N, s.lamps + 2); let t = 0; s.off = [false, false, false]; s.hold = false; while (t < 60 && s.lamps < n) { s.step(.25, e, false); t += .25; } return t; },
  think(dt) { // 一半看先修它能早几秒，一半看只剩它没修要晚几秒：几排一起坏着的时候，单修哪一排都快不了，不能只看前一半
    if ((this.plan -= dt) > 0) return; this.plan = .5; const O = this.open_(), b = this.ahead(this.gather()), z = this.ahead(blank()); for (const f of O) { const e = blank(); f.fx(e); f.save = f.boss || f.kind === 'Lamp' ? 60 : (b - this.ahead(this.gather(f)) + this.ahead(e) - z) / 2 + (f.kind === 'Hair' && !f.stuck ? 2 + 40 / (f.left + 3) : 0) + (f.kind === 'Leak' ? 25 : 0) + f.t * .1 + .5; }
  },
  gain: f => (f.save || .5) / f.secs,
  first() { if (this.cur && !this.cur.done) return this.cur; const O = this.open_(); return O.length ? O.reduce((a, f) => this.gain(f) > this.gain(a) ? f : a) : null; },
  advise(f) { // 停还是不停：拿现在的局面往后推，哪样先找到两个字母
    const O = this.open_().filter(x => x !== f && x.r >= 0).map((x, i) => [x.r, (i + 1) * 5]), q = 1 / this.skill, w = weigh(this.sim, this.gather(), f.r, 2.4 * q, f.lag * q, O); return w.wait < w.stop && w.wait < w.go ? 'wait' : w.stop < w.go ? 'stop' : 'go';
  }, skill: 1,

  // ---- 每帧 ----
  step(dt) {
    this.now += dt; const s = this.sim, slow = this.xT > 0 ? .02 : this.fastT > 0 ? WARP : 1, gd = dt * slow, on = this.state === 'play'; this.shaft(gd); this.camera(dt); this.fx.step(gd); this.swing = Math.max(0, this.swing - dt * 6);
    if (this.state === 'win' || this.state === 'lost') { this.ot += dt; if (this.state === 'lost') this.lit = Math.max(0, Math.min(this.lit, 9 - Math.floor(this.ot * 4.5))); if (this.end > 0 && (this.end -= dt) <= 0) this.ui.result(); return; } if (!on) return;
    this.hud.step(dt); this.bitten(dt); if (this.xT > 0) { if ((this.xT -= dt) <= 0) this.awake(); return; } // 看穿：时间停住
    this.time += dt; this.fastT = Math.max(0, this.fastT - dt); while (!this.wait || this.wait(gd)) { const r = this.run.next(); if (r.done || this.state !== 'play') return; if (typeof r.value === 'number') { let t = r.value; this.wait = d => (t -= d) <= 0; } else this.wait = r.value; }
    for (const f of this.faults) f.upd(gd); const f = this.held; if (f && f.hold) f.hold(dt, this.vp.x, this.vp.y); this.faults = this.faults.filter(f => !f.done);
    const ev = s.step(gd, this.e = this.gather()); if (ev > 0) { this.lit = s.lamps; A.lamp(s.lamps); this.hud.buzz(16); } else if (ev < 0) { this.lit = s.lamps; A.dead2(); this.shake = 8; } this.think(dt);
    const L8 = s.eta(this.e) > s.t; this.late = L8 ? this.late + dt : 0; if (!this.hard && this.late > 5 && !this.warned && this.time > 30) { this.warned = 1; this.hud.say('照这样，天亮前算不完。', 'panic'); } if (!this.late) this.warned = 0;
    if (!this.hard && this.gauge >= 1 && !this.told && this.open_().length > 1 && this.hud.sayT <= 0) { this.told = 1; this.hud.say('分不清先修哪处，就点看穿。', 'alert'); }
    if (s.t <= 0) { this.over('lost'); this.big = this.bigTo = 0; A.fail(); return; }
    A.loop('spray', this.spray ? 1 : 0); A.loop('weld', this.weld ? 1 : 0); A.loop('oil', this.held && this.held.by === 'fill' ? 1 : 0); A.loop('hum', .25 + .5 * s.rpm, 70 + 60 * s.rpm);
  },
  shaft(dt) { // 三排怎么转、凸块转到哪、离合片开多大，只管看得见的
    const s = this.sim, play = this.state === 'play', live = play || this.state === 'win', F = play ? this.open_() : [];
    for (let r = 0; r < 3; r++) {
      const held = play && (s.off[r] || s.hold || s.loose[r]) || this.state === 'lost' || this.state === 'win', e = blank(); for (const f of F) if (f.kind !== 'Wire') f.fx(e); play && this.lean(e); const to = held ? 0 : e.row[r] * (play ? s.rpm : 1); this.vis[r] += (to - this.vis[r]) * (1 - Math.exp(-dt * (to < this.vis[r] ? 7 : 2.4)));
      const was = this.turn[r], v = this.vis[r], lv = held ? v : .62 + .38 * v; this.lugv[r] = lv / KICK[r]; this.lug[r] += this.lugv[r] * dt; this.turn[r] = this.lug[r]; if (play && s.loose[r]) this.turn[r] = this.lug[r] -= dt * .16; if (live && Math.floor(was * 8) !== Math.floor(this.turn[r] * 8)) A.tick(r, v); this.gapx[r] = damp(this.gapx[r], play && (s.off[r] || s.loose[r]) ? 1 : 0, 14, dt);
    }
    this.main += dt * .9 * (play ? (s.loose[0] || s.loose[2] ? 0 : s.rpm) : this.state === 'menu' ? 1 : 0); const fl = this.flick ? (Math.sin(this.now * 31) + Math.sin(this.now * 17.3) > .4 ? 1 : .08) : this.bigTo; this.big = damp(this.big, fl, this.flick ? 40 : 12, dt);
    if (this.kicked) { this.kicked = false; }
  },
  bitten(dt) { // 工具飞过去咬住；修好了停一下，看清楚再退回去
    if (this.fl < 1 && grip.t && (this.fl = Math.min(1, this.fl + dt / .17)) >= 1) { A.bite(); this.hud.buzz(18); } if (this.bk && (this.bk.t += dt) > .42) this.bk = null;
    const f = this.cur; if (f && f.done && !this.leave) { this.free(); this.leave = .45; } if (this.leave && (this.leave -= dt) <= 0) { this.leave = 0; this.cur = null; this.go(.5); }
  },
  awake() { if (this.xT > 0 || this.fastT <= 0) { this.xT = 0; this.fastT = FAST; A.unfocus(); } },

  // ---- 点按规则要问的事，规则本身在 ../hud.js ----
  host: {
    live: () => G.state === 'play' && !G.paused, ready: () => G.ct >= .6 && !G.leave, need: f => f.need(),
    find(x, y) { let b = null, m = G.hud.REACH; for (const f of G.open_()) { const s = G.scr(f.mid && grip.t !== f ? f.mid() : f.a()), d = Math.hypot(s.x - x, s.y - y) - size(f) * s.k; if (d < m) { m = d; b = f; } } return b; }, // 点到哪一处：最近的算
    bite(f) { G.awake0(); G.cur = f; f.home = null; G.go(.32); grip.take(f, spec(f)); if (f.by === 'turn') grip.ang = .55; G.fl = 0; f.idle = 0; if (!G.hard && f.run && !G.ui.taught && !G.taught) { G.taught = G.ui.taught = 1; G.hud.say('圈没过半就停，过了半别停。', 'alert'); } },
    wrong(f, k) { if (k < 0) return; G.bk = { f, t: 0 }; A.wrong(); if (G.hard) G.sim.t = Math.max(1, G.sim.t - 2); },
    loose(stay) { if (stay) { grip.free(); G.held = G.weld = null; G.spray = false; return; } G.free(); G.host.home(); }, home() { if (G.cur) { G.free(); G.cur = null; G.go(.5); } }, see() { G.host.home(); }, dial() { G.host.home(); },
    sight() { if (G.gauge < 1 || G.xT > 0) return; G.host.home(); G.gauge = 0; G.xT = LOOK; G.fastT = 0; G.used++; G.plan = 0; G.think(1); for (const f of G.open_()) f.tip = f.r >= 0 && f.run ? { stop: '现在停', go: '别停', wait: '转满再停' }[G.advise(f)] : ''; A.focus(); }, act: () => G.halt(),
    key(c) { if (c === 'KeyF') G.halt(); }, picked: () => G.pick(), hold(on) { G.paused = on; if (on) A.quiet(); }, sound: m => A.setMute(m), voice: (s, m) => A.voice(s, m), again: () => G.start(G.hard), quit: () => G.ui.quit(),
  },
  awake0() { if (this.xT > 0) { this.xT = 0; this.fastT = FAST; A.unfocus(); } }, // 看穿时一动手，时间就接着走
};
