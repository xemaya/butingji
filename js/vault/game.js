// 一场的规则：镜头、点到哪一处、咬住、手有多急、排风、打分、输赢。故障在 faults.js，流程在 mission.js，数值在 sim.js
import { THREE, V, TAU, clamp, lerp, sm, damp } from '../kit.js';
import { S as A } from './audio.js';
import { L, N, TURNS } from './layout.js';
import { Sim, TUNE, blank, ahead } from './sim.js';
import { mission } from './mission.js';
import { Crack } from './faults.js';
import { grip, spec, size, close, DIR } from './bite.js';

const TN = Math.tan(18 * Math.PI / 180); // 镜头视角 36 度的一半
const LOOK = 6, CALM = 10; // 看穿停住几秒；停完以后手稳几秒
export const BEAT = .92; // 钟几秒一响，木槌跟着它敲

export const G = {
  state: 'menu', hard: false, paused: false, sim: new Sim(), e: blank(), faults: [], now: 0, dtm: 0, tk: 0, w: 1, h: 1, outV: 0, glow: 1,
  held: null, spray: false, weld: null, swing: 0, vp: { x: 0, y: 0 }, cur: null, fl: 1, bk: null, xT: 0, calmT: 0, gauge: 0, ct: 1, cd: 1, u: 0, mv: 0,
  get tool() { return this.hud.tool; },

  // ---- 坐标：世界和屏幕互换。d 是离镜头多远，k 是这个距离上一个单位有几像素 ----
  scr(v) { const p = v.clone().project(this.cam), d = -v.clone().applyMatrix4(this.cam.matrixWorldInverse).z; return { x: (p.x + 1) / 2 * this.w, y: (1 - p.y) / 2 * this.h, d, k: this.h / 2 / TN / d }; },
  wld(x, y, d) { const q = V(x / this.w * 2 - 1, 1 - y / this.h * 2, .5).unproject(this.cam).sub(this.cam.position).normalize(), f = V(0, 0, -1).applyQuaternion(this.cam.quaternion); return q.multiplyScalar(d / q.dot(f)).add(this.cam.position); },

  // ---- 镜头：标题、看全机、推近，三种机位。换机位时从现在的位置滑过去 ----
  fit(B, at, w, h, n = DIR) { const k = Math.min((B.r - B.l) / 2 / w, (B.b - B.t) / 2 / h); return { at, n, d: this.h / 2 / TN / k, x: (B.l + B.r) / 2, y: (B.t + B.b) / 2 }; }, // at 周围宽 2w、高 2h 的一块，正好装进屏幕上的矩形 B
  // 看全机：圆门上下可以伸到界面下面，会坏的地方一处都不能被压住，每根栓至少露出一截。在这个前提下找最大的摆法
  wide() {
    const id = this.hud.box.id + '|' + this.w + 'x' + this.h; if (this.wd && this.wd.id === id) return this.wd; const W = this.w, H = this.h, Q = this.hud.box.solid.filter((_, i) => i < 6), F = H / 2 / TN, f = DIR.clone().normalize(), r = V(0, 1, 0).cross(f).normalize(), u = f.clone().cross(r), pr = v => [v.dot(r), v.dot(u), v.dot(f)];
    const rail = Q[3], S = SITES.map(p => pr(V(...p))), E = L.ang.map(a => pr(V(Math.cos(a) * 2.45, Math.sin(a) * 2.45, .1))), top = pr(V(0, L.jamb.sock, 0)), bot = pr(V(0, -L.jamb.sock, 0)), lf = pr(V(-L.jamb.out, 0, 0)); for (const m of H < 330 ? [20, 14, 8, 0] : [26, 20, 14, 6, 0]) for (let d = 12; d < 34; d += .15) {
      const at = q => { const k = F / (d - q[2]); return [q[0] * k, -q[1] * k]; }, P = S.map(at), Z = E.map(at), t = at(top)[1], b = at(bot)[1], l = at(lf)[0]; if (b - t > H * 1.02) continue; let best = null, bc = 1e9;
      for (let x = W * .25; x < W * .6; x += 6) { if (l + x < -10) continue; for (let y = -t - H * .02; y < H * 1.03 - b; y += 4) { if (Z.every(([a, c]) => c + y > 4 && c + y < rail.t - 3) && P.every(([a, c]) => { const X = a + x, Y = c + y; return X > m && X < W - m && Y > m && Q.every(q => Math.hypot(Math.max(q.l - X, 0, X - q.r), Math.max(q.t - Y, 0, Y - q.b)) > m); })) { const c = Math.abs(x - W * .43) + Math.abs(y - rail.t * .5) * 2; if (c < bc) { bc = c; best = [x, y]; } } } }
      if (best) return this.wd = { id, at: V(), n: DIR, d, x: best[0], y: best[1] };
    } return this.wd = { id, ...this.fit(this.hud.box.open, V(1.2, 0, 0), 5, 2.2) };
  },
  shot() {
    if (this.state === 'menu') { const t = Math.sin(this.now * .22); return this.fit({ l: this.w * .47, r: this.w, t: this.h * .02, b: this.h * .98 }, V(2.4, -.05, 0), 4.9, 3.3, V(DIR.x + .05 * t, DIR.y + .02 * Math.sin(this.now * .17), DIR.z)); } // 标题画面：右边 46% 到 100%，左边是主界面的色板
    if (this.state === 'win') return { ...this.wide(), at: V(.5, 0, 0), d: this.wide().d * .97 };
    if (this.see) return this.fit({ l: 14, r: this.w - 14, t: 38, b: this.h - 20 }, V(0, .8, .16), 1.5, .61, V(.05, .04, 1));
    return this.cur ? close(this.cur) : this.wide();
  },
  go(sec) { this.from = this.now_; this.ct = 0; this.cd = sec; },
  camera(dt) {
    const c = this.cam, T = this.shot(), a = this.ct < 1 && this.from || T; this.ct = Math.min(1, this.ct + dt / this.cd); const k = sm(0, 1, this.ct), s = this.now_ = { at: a.at.clone().lerp(T.at, k), n: a.n.clone().lerp(T.n, k) };
    for (const q of ['d', 'x', 'y']) s[q] = lerp(a[q], T[q], k); const j = this.jolt = Math.max(0, (this.jolt || 0) - dt * 3.2), n = s.n.clone().normalize(), look = s.at.clone(); c.aspect = this.w / this.h; c.position.copy(s.at).addScaledVector(n, s.d); c.lookAt(look);
    const q = clamp((this.sim.q - .45) / .55), sh = (j * j * 5 + q * q * (this.cur ? .9 : 1.6)) * (this.state === 'play' ? 1 : 0); // 门震得厉害，画面跟着一点点抖
    c.setViewOffset(this.w, this.h, this.w / 2 - s.x + sh * Math.sin(this.now * 83), this.h / 2 - s.y + sh * Math.sin(this.now * 97 + 2), this.w, this.h); c.updateMatrixWorld();
  },

  // ---- 给画面用的：哪根栓退了多少、齿环转到哪、哪只钟在走 ----
  inn(k) { return sm(.05, .97, this.outV - k); }, spareOut(k) { return this.sim.spare > k ? 1 - sm(.25, .85, this.outV - N - k) : 0; }, dog() { return -this.outV * TAU / N; },
  has(n) { return this.faults.some(f => !f.done && f.constructor.name === n); }, ticks(k) { const f = this.faults.find(f => f.off && !f.done); return this.xT <= 0 && this.state !== 'lost' && !(f && f.off(k)); },
  wired() { return this.sim.spare < 2; },

  // ---- 场次 ----
  start(hard) {
    this.inspection = false;
    Object.assign(this, { bk: null, search: false, see: false, spied: false, oddIndex: -1, onceMiss: 0, leave: 0, hasRing: false, coasts: 0, gained: 0, revs: 0, res: null, airLow: Infinity, heldWind: 0 });
    this.free(); this.hud.start(hard); this.body.reset(); this.faults.forEach(f => f.gone && f.gone()); Object.assign(this, { state: 'play', hard: !!hard, paused: false, sim: new Sim(hard), e: blank(), faults: [], cur: null, xT: 0, calmT: 0, gauge: .5, combo: 0, maxC: 0, score: 0, tally: [0, 0, 0, 0, 0], end: 0, time: 0, wait: null, run: mission(), stop: 1e9, push: 0, fanOn: false, bare: false, u: 0, mv: 0, overs: 0, lastOver: -99, quietT: 0, slips: 0, outV: 0, sayT: 9, told: {}, planT: 0, jolt: 0, door: 0, peak: 0, qa: 0, togs: 0 }); this.go(1.4);
  },
  menu() { this.free(); this.hud.stop(); this.faults.forEach(f => f.gone && f.gone()); this.body.reset(); this.state = 'menu'; this.search = this.see = this.spied = false; this.sim = new Sim(); this.e = blank(); this.faults = []; this.cur = null; this.outV = 0; this.go(1.1); A.quiet(); }, // 回标题画面
  add(f) { this.faults.push(f); f.born && f.born(); this.planT = 0; return f; },
  open_() { return this.faults.filter(f => !f.done && !(f.hid && f.hid())); }, // 看得见、修得了的
  say(s, m) { this.sayT = 0; this.hud.say(s, m, 'partner'); }, once(k, s, m) { if (this.told[k]) return; this.told[k] = 1; this.say(s, m); },
  win() {
    this.over('win'); const n = this.tally, q = (n[4] + n[3] * .85 + n[2] * .6 + n[1] * .3) / Math.max(1, n.reduce((a, b) => a + b)), v = q * .55 + clamp(this.sim.air / (this.hard ? 20 : 79)) * .28 + .10 * clamp(this.coasts / 3) + .07 * clamp(1 - this.overs / 3); A.win();
    this.score += Math.round(this.sim.air) * 40;
    this.res = { rank: v > .91 ? 'S' : v > .74 ? 'A' : v > .56 ? 'B' : 'C', score: this.score, tally: this.tally, maxC: this.maxC, time: this.time };
  },
  over(how) { this.free(); this.cur = null; this.go(how === 'win' ? 2 : 1); this.state = how; this.end = how === 'win' ? 3.4 : 2.6; A.quiet(); this.hud.over(); }, // 画面先停好，再出结算

  // ---- 手有多急 ----
  // 故障每动一下就报一次：a 是这一下相当于“平常手速”的几秒。一帧里报的加起来除以这一帧的时间，就是手速
  stir(a) { this.mv += Math.abs(a); },
  bump(v) { this.sim.q += v * (1 + TUNE.loose * this.sim.spin) * (this.calmT > 0 ? TUNE.calm[this.sim.h] : 1); }, // 敲一下
  tense() { return this.sim.q / this.sim.limit(this.e); }, // 离出事还差多少，1 就到线

  // ---- 出事：震过线 ----
  burst() {
    const s = this.sim; this.overs++; this.jolt = 1; A.burst(); (this.hard || this.time >= 30) && A.crack(); this.hud.buzz([50, 40, 70]); this.combo = 0; const f = this.cur; if (f) f.hi = 2; grip.on && this.drop(.55); this.back();
    if (!this.hard && this.time < 30) { this.once('early', '太急了，栓弹回去了。', 'alert'); return; } // 刚上手：只弹回，不裂玻璃，前半分钟只坏一处
    if (this.e.bare || s.cracks >= 2) { if (!this.e.bare) { s.cracks = 0; this.faults.filter(f => f instanceof Crack).forEach(f => { if (this.cur === f) this.host.home(); f.kill(); }); } this.fire(); return; }
    s.cracks++; s.scar = Math.min(TUNE.most, s.scar + TUNE.scar); this.glass(); if (this.overs < 2) this.once('over', '太急了，玻璃裂了。', 'alert'); else if (!this.hard && this.now - this.lastOver < 9 && !(this.now < this.quietT)) { this.quietT = this.now + 20; this.say('摇到咔嗒一声，歇一下。', 'alert'); } this.lastOver = this.now;
  },
  roomy() { return this.hard || this.open_().length < 3; }, // 标准里同时最多三处，连摇栓一起算；满了就等修掉一处再坏
  glass() { if (this.state === 'play' && this.sim.cracks && !this.bare && this.roomy() && !['Crack', 'Pane', 'Back', 'Fan'].some(n => this.has(n)) && !this.faults.some(f => f.kind === 'fan' && !f.done)) this.add(new Crack()); }, // 玻璃裂了要补。同一片玻璃上已经有别的活，就先不出，等那处修完
  fire() { const s = this.sim; if (s.spare >= 2) return; s.spare++; A.clang(1); this.jolt = 1.3; this.say('备用栓弹出来了，多锁一道。', 'panic'); }, // 备用栓弹出来：多一根要退
  back(n = 0) { // 栓弹回去：正摇着的这一根从头来，n 是另外再退回几根已经咔嗒过的
    const s = this.sim, b = Math.max(0, Math.floor(s.out + .06) - n); if (s.out < b + .05 && !n || s.out < .1 || this.door) return; s.out = Math.min(s.out, b); this.slips++; A.shoot(); this.hud.note(() => { const p = this.scr(V(Math.cos(this.L_(s.out)) * 2.4, Math.sin(this.L_(s.out)) * 2.4, 0)); return this.cur ? { x: this.hud.box.bite.x, y: this.hud.box.bite.y } : p; }, '弹回一根', 0);
  },
  L_(k) { return L.ang[clamp(Math.floor(k), 0, N - 1)]; },

  // ---- 咬住以后：手指的动作由 ../grip.js 换算好，从这几个口子进来 ----
  press(f, x, y) { this.vp = { x, y }; if (f.down && f.down(x, y) === false) return false; this.held = f; this.spray = f.by === 'hold'; },
  drag(f, x, y) { this.vp = { x, y }; if (this.held !== f) return; const st = f.st; f.move && f.move(x, y); if (f.st !== st && !f.done) { grip.take(f, spec(f)); grip.cool = .2; this.held = null; } }, // 进了下一步：手势重新接
  lift(f) { this.held = null; this.spray = false; f.up && f.up(); },
  drop(sec) { this.held = this.weld = null; this.spray = false; grip.broke(sec); }, // 这一下断了，工具还咬着
  free() { const f = grip.t; grip.free(); this.held = this.weld = null; this.spray = false; f && f.loose && f.loose(); },
  pick() { A.sel(); },

  rate(q, at) {
    this.tally[q]++; this.combo = q >= 3 ? this.combo + 1 : 0; this.maxC = Math.max(this.maxC, this.combo); this.gauge = Math.min(1, this.gauge + [0, .02, .06, .13, .18][q] * TUNE.load[this.sim.h]); this.score += [0, 40, 120, 240, 400][q] * (1 + this.combo * .1) | 0;
    A.rate(q, this.combo); const v = at.clone(); this.hud.pop(() => this.scr(v), q, this.combo);
  },
  note(text, at, q) { const v = at.clone(); this.hud.note(() => this.scr(v), text, q); },
  // 往后推二十五秒：把这处修好，比放着不管能多剩几秒气。摇栓总排最后：先把碍事的修好，再摇
  gather(skip) { const e = blank(); for (const f of this.faults) if (!f.done && f !== skip && f.fx) f.fx(e); e.bare = this.bare ? 1 : 0; return e; },
  plan() { const s = this.sim, b = ahead(s, this.gather()); for (const f of this.open_()) f.save = f.main ? .15 : Math.max(.2, ahead(f.heal ? f.heal(s.copy()) : s, this.gather(f)) - b); },
  gain: f => (f.save || .2) / f.secs, // 每花一秒能省下多少，越大越该先修
  first() { return this.cur && !this.cur.done ? this.cur : this.open_().reduce((a, f) => !a || this.gain(f) > this.gain(a) ? f : a, null); },

  // 风扇只在按住小野时开。红线表示缺新风，频繁换气会让玻璃抖。
  fan(on) {
    const s = this.sim;
    if (on === s.fan || on && (!this.act() || this.act().stuck)) return;
    s.fan = on; this.togs++; A.fan(on);
  },
  act() {
    if (!this.fanOn || this.state !== 'play' || this.xT > 0 || this.search || this.inspection || this.sim.out >= this.sim.all || this.hud.calling) return null;
    return { v: this.sim.breath, line: .66, on: this.sim.fan, stuck: this.e.vent ? '风口堵着呢！' : '' };
  },
  runTo(to) {
    const s = this.sim;
    if (s.out >= to) return;
    s.out = Math.min(to, s.all);
    A.bolt(Math.floor(s.out)); this.hud.buzz(22);
  },
  breathe(sec) { this.sim.recoup += sec; this.gained += sec; },

  // 三只钟面在看穿时变得清楚。只看方向，不靠圈和文字报答案。
  findClock() {
    this.free(); this.host.home(); this.hud.hold(false);
    this.oddIndex = Math.floor(Math.random() * L.clocks.length);
    this.search = true; this.xT = 0;
    this.hud.say('点看穿。时钟在倒走。', 'alert', 'partner'); this.planT = 0;
  },
  clockAt(k) { return this.scr(V(...L.clocks[k], .2)); },
  probe(x, y) {
    if (!this.see || this.ct < .8) return;
    let nearest = -1, best = Infinity;
    L.clocks.forEach((_, k) => {
      const q = this.clockAt(k), d = Math.hypot(x - q.x, y - q.y);
      if (d < Math.max(40, .39 * q.k) && d < best) { nearest = k; best = d; }
    });
    if (nearest < 0) return;
    if (nearest !== this.oddIndex) {
      this.combo = 0; this.onceMiss++; A.wrong();
      this.hud.note(() => this.clockAt(nearest), '顺着走', 2); return;
    }
    this.search = this.see = false; this.spied = true; this.go(.54);
    A.unfocus(); A.seat(); this.calmT = 5; this.hud.buzz(24);
  },

  // ---- 每帧 ----
  step(dt) {
    if (this.state === 'play' && (this.hud.calling || this.hud.les || this.search)) {
      // 学送风时只走风量，来电和辨认时不偷扣剩余秒数。
      this.now += dt; this.camera(dt); this.dtm = this.see ? dt : 0;
      if (this.hud.les && this.hud.held) { this.sim.vent(dt, this.e); A.room(this.sim, this.e, 0); }
      if (this.see) {
        const n = Math.floor(this.now * 2.4);
        if (n !== this.lastTick) { this.lastTick = n; A.tick(n % 3, .86); }
      }
      return;
    }
    this.now += dt; this.dtm = this.xT > 0 ? 0 : dt; const s = this.sim, b = this.tk; this.outV = damp(this.outV, s.out, s.out < this.outV ? 26 : 16, dt); this.swing = Math.max(0, this.swing - dt * 6); this.camera(dt); this.sayT += dt;
    if (this.state !== 'lost') { this.tk += this.dtm / BEAT; if (Math.floor(b) !== Math.floor(this.tk)) { for (let k = 0; k < 3; k++) if (this.ticks(k)) A.tick(k, this.state === 'play' ? 1 : .5); if (this.state === 'play') A.knock(Math.floor(this.tk), s.air / TUNE.air[0]); } }
    if (this.state === 'win') { this.door = Math.min(1, this.door + dt / 2.4); this.glow = 1 + this.door * 1.6; } else this.glow = this.state === 'lost' ? Math.max(.0, this.glow - dt * 1.2) : 1;
    if (this.state === 'win' || this.state === 'lost') { s.fan = false; s.spin = Math.max(0, s.spin - dt); if (this.end > 0 && (this.end -= dt) <= 0) this.ui.result(); return; } if (this.state !== 'play') return;
    this.hud.step(dt); this.bitten(dt); if (this.xT > 0) { this.xT -= dt; this.mv = 0; if (this.xT <= 0) this.wake(); return; } // 看穿：时间停住
    this.time += dt; this.calmT = Math.max(0, this.calmT - dt); while (!this.wait || this.wait(dt)) { const r = this.run.next(); if (r.done || this.state !== 'play') return; if (typeof r.value === 'number') { let t = r.value; this.wait = d => (t -= d) <= 0; } else this.wait = r.value; }
    if (this.hud.calling || this.hud.les || this.search) { A.quiet(); return; }
    for (const f of this.faults) if (!f.done) f.upd(dt); const f = this.held; if (f && f.hold && !f.done) f.hold(dt, this.vp.x, this.vp.y); this.faults = this.faults.filter(f => !f.done);
    const e = this.e = this.gather(), c = this.cur; this.u = damp(this.u, this.mv / dt, 16, dt); this.mv = 0; s.step(dt, e, this.u, c ? c.loud * (c.main && e.dry ? TUNE.dry : 1) : 1, this.calmT > 0); if (c) c.hi = Math.max(c.hi, this.tense()); this.peak = Math.max(this.peak, this.open_().length); this.qa += s.q * dt;
    if (s.ev === 'over') this.burst(); else if (s.ev === 'slip') { this.back(1); this.jolt = .6; } if ((this.planT -= dt) <= 0) { this.planT = .8; this.glass(); this.plan(); }
    this.airLow = Math.min(this.airLow, s.air);
    if (s.fan) this.heldWind += dt;
    if (!this.hard && s.breath > .9 && !s.fan && !e.vent && this.sayT > 3) this.once('breath', '快按住我，换口气！', 'panic');
    if (!this.hard && s.air < 38) this.once('low', '气不多了，手稳一点。', 'panic'); if (s.air <= 0) { this.over('lost'); A.fail(); }
    A.loop('weld', this.weld ? 1 : 0); A.loop('spray', this.spray ? 1 : 0); A.loop('oil', this.held && this.held.by === 'fill' ? 1 : 0); A.room(s, e, this.tense());
  },
  bitten(dt) { // 工具飞过去咬住；修好了停一下，看清楚再退回去
    if (this.fl < 1 && grip.t && (this.fl = Math.min(1, this.fl + dt / .17)) >= 1) { A.bite(); this.hud.buzz(18); } if (this.bk && (this.bk.t += dt) > .42) this.bk = null;
    const f = this.cur; if (f && f.put && grip.t === f) f.put(); if (f && f.done && !this.leave) { this.free(); this.leave = .42; } if (this.leave && (this.leave -= dt) <= 0) { this.leave = 0; this.cur = null; this.go(.45); }
  },
  wake() { this.xT = 0; this.calmT = CALM; this.sim.q *= .4; A.unfocus(); },

  // ---- 点按规则要问的事，规则本身在 ../hud.js ----
  host: {
    live: () => G.state === 'play' && !G.paused && !G.hud.calling, ready: () => G.ct >= .6 && !G.leave && !G.hud.les && !G.search, need: f => f.need(),
    find(x, y) { let b = null, m = G.hud.REACH; for (const f of G.open_()) { const s = G.scr(f.mid && grip.t !== f ? f.mid() : f.a()), d = Math.hypot(s.x - x, s.y - y) - size(f) * s.k; if (d < m) { m = d; b = f; } } return b; }, // 点到哪一处：最近的算
    bite(f) { if (G.xT > 0) G.wake(); G.cur = f; G.go(.32); f.grab && f.grab(); grip.take(f, spec(f)); if (f.by === 'turn') grip.ang = f.ang0 || 0; G.fl = 0; },
    wrong(f, k) { if (k < 0) return; G.bk = { f, t: 0 }; A.wrong(); if (G.hard) G.bump(.12); },
    loose(stay) { G.free(); if (!stay) G.host.home(); }, home() { if (G.cur) { G.cur = null; G.go(.45); } }, see() { G.host.home(); }, dial() { G.host.home(); },
    sight() {
      if (G.see || G.hud.les || G.hud.calling) return;
      if (G.search) { G.see = true; G.go(.55); G.hud.sayT = 0; A.focus(); return; }
      if (G.gauge < 1 || G.xT > 0 || !G.open_().length) return;
      G.hud.hold(false); G.free(); G.host.home(); G.plan(); G.gauge = 0; G.xT = LOOK; A.focus();
    },
    looking: () => G.see, probe: (x, y) => G.probe(x, y),
    odd: () => G.see && G.clockAt(G.oddIndex),
    act: on => G.fan(on),
    picked: () => G.pick(), hold(on) { G.paused = on; if (on) A.quiet(); }, sound: m => A.setMute(m), voice: (s, m, who) => A.voice(s, m, who), again: () => G.start(G.hard), quit: () => G.ui.quit(),
  },
};
export const SITES = [L.Ring, L.Pane, L.Oil, L.Pawl, L.Damper, L.Leak, L.Fan, L.Vent, ...L.clocks.map(c => [...c, .2]), [Math.cos(L.ang[10] - .1) * 1.98, Math.sin(L.ang[10] - .1) * 1.98, 0], [Math.cos(L.ang[3]) * 2.2, Math.sin(L.ang[3]) * 2.2, 0], L.aside]; // 所有会坏的地方
