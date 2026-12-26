// 一场的规则：镜头、点到哪一处、咬住、轻拧和冲击、省气和别抖、打分、输赢。故障在 faults.js，流程在 mission.js，数值在 sim.js
import { THREE, V, TAU, clamp, lerp, sm, damp } from '../kit.js';
import { why } from '../hud.js';
import { wire, fits, begin, offer, takePart, givePart, shots, far, lit } from '../chain.js';
import { S as A } from './audio.js';
import { L, N } from './layout.js';
import { Sim, TUNE, blank } from './sim.js';
import { IW, XR, PU, SHIFT, FAST } from './tools.js';
import { mission, more } from './mission.js';
import { Glass } from './faults.js';
import { grip, size, close, flat, buzz, DIR, FLAT, PUMP } from './bite.js';

const TN = Math.tan(18 * Math.PI / 180), BEAT = .92, wrap = a => a - TAU * Math.round(a / TAU), hyp = Math.hypot; // 镜头视角 36 度的一半；钟几秒一响
export const ang = k => k < N ? L.ang[k] : L.spare[k - N]; // 第几根栓朝哪边，N 和 N+1 是两根备用栓
const aimAt = p => { let a = ang(p[0]) + TAU / N / 2; const W = [a]; for (let i = 0; i < p.length; i++) { const c = a + wrap(ang(p[i]) - a), d = i + 1 < p.length ? c + wrap(ang(p[i + 1]) - c) / 2 : c - TAU / N / 2; W.push(d); a = d; } return W; }; // 退完每一根以后，齿环上的红色拨块转到哪

export const G = {
  state: 'menu', hard: false, paused: false, sim: new Sim(), e: blank(), faults: [], now: 0, dtm: 0, tk: 0, w: 1, h: 1, outV: 0, glow: 1, view: 'all', dist: 10, near: 0, tip: null,
  held: null, spray: 0, weld: null, got: null, vp: { x: 0, y: 0 }, cur: null, fl: 1, bk: null, ct: 1, cd: 1, kick: 0, spin: 0, rev: 0, hit: false, gear: 0, g: 0, fire: false, rv: null, quiet: false, door: 0, order: [], turnTo: [0],
  get tool() { return this.hud.tool; }, get over() { return this.state === 'lost' || this.state === 'win'; }, get fz() { return this.hud.touch ? 1.3 : 1; }, get dark() { return !!this.rv; },

  // ---- 坐标：世界和屏幕互换。d 是离镜头多远，k 是这个距离上一个单位有几像素 ----
  scr(v) { const p = v.clone().project(this.cam), d = -v.clone().applyMatrix4(this.cam.matrixWorldInverse).z; return { x: (p.x + 1) / 2 * this.w, y: (1 - p.y) / 2 * this.h, d, k: this.h / 2 / TN / Math.max(.1, d) }; },
  wld(x, y, d) { const q = V(x / this.w * 2 - 1, 1 - y / this.h * 2, .5).unproject(this.cam).sub(this.cam.position).normalize(), f = V(0, 0, -1).applyQuaternion(this.cam.quaternion); return q.multiplyScalar(d / q.dot(f)).add(this.cam.position); },

  // ---- 镜头：标题、看全机、拿探针找、推近。换机位时从现在的位置滑过去 ----
  fit(B, at, w, h, n = DIR) { const k = Math.min((B.r - B.l) / 2 / w, (B.b - B.t) / 2 / h); return { at, n, d: this.h / 2 / TN / k, x: (B.l + B.r) / 2, y: (B.t + B.b) / 2 }; }, // at 周围宽 2w、高 2h 的一块，正好装进屏幕上的矩形 B
  // 看全机：圆门上下可以伸到界面下面，会坏的地方一处都不能被压住，每根栓至少露出一截。在这个前提下找最大的摆法
  wide() {
    const id = this.hud.box.id + '|' + this.w + 'x' + this.h; if (this.wd && this.wd.id === id) return this.wd; const W = this.w, H = this.h, Q = this.hud.box.solid.filter((_, i) => i < 6), F = H / 2 / TN, f = DIR.clone().normalize(), r = V(0, 1, 0).cross(f).normalize(), u = f.clone().cross(r), pr = v => [v.dot(r), v.dot(u), v.dot(f)];
    const rail = Q[3], S = SITES.map(p => pr(V(...p))), E = L.ang.map(a => pr(V(Math.cos(a) * 2.45, Math.sin(a) * 2.45, .1))), top = pr(V(0, L.jamb.sock, 0)), bot = pr(V(0, -L.jamb.sock, 0)), lf = pr(V(-L.jamb.out, 0, 0)); for (const m of H < 330 ? [20, 14, 8, 0] : [26, 20, 14, 6, 0]) for (let d = 12; d < 34; d += .15) {
      const at = q => { const k = F / (d - q[2]); return [q[0] * k, -q[1] * k]; }, P = S.map(at), Z = E.map(at), t = at(top)[1], b = at(bot)[1], l = at(lf)[0]; if (b - t > H * 1.02) continue; let best = null, bc = 1e9;
      for (let x = W * .25; x < W * .6; x += 6) { if (l + x < -10) continue; for (let y = -t - H * .02; y < H * 1.03 - b; y += 4) { if (Z.every(([a, c]) => c + y > 4 && c + y < rail.t - 3) && P.every(([a, c]) => { const X = a + x, Y = c + y; return X > m && X < W - m && Y > m && Q.every(q => hyp(Math.max(q.l - X, 0, X - q.r), Math.max(q.t - Y, 0, Y - q.b)) > m); })) { const c = Math.abs(x - W * .43) + Math.abs(y - rail.t * .5) * 2; if (c < bc) { bc = c; best = [x, y]; } } } }
      if (best) return this.wd = { id, at: V(), n: DIR, d, x: best[0], y: best[1] };
    } return this.wd = { id, ...this.fit(this.hud.box.open, V(1.2, 0, 0), 5, 2.2) };
  },
  shot() {
    const B = this.hud && this.hud.box.open, W = this.w, H = this.h;
    if (this.state === 'menu') { const t = Math.sin(this.now * .22); return this.fit({ l: W * .47, r: W, t: H * .02, b: H * .98 }, V(2.4, -.05, 0), 4.9, 3.3, V(DIR.x + .05 * t, DIR.y + .02 * Math.sin(this.now * .17), DIR.z)); } // 标题画面：右边 46% 到 100%，左边是主界面的色板
    if (this.state === 'win') return { ...this.wide(), at: V(.5, 0, 0), d: this.wide().d * .97 }; if (this.cur) return close(this.cur);
    if (this.view === 'low') return this.fit({ l: B.l + 60, r: B.r, t: B.t, b: B.b - 4 }, V(-.35, -1.86, .1), 2.35, .74, FLAT); // 门的下沿，五根栓排成一段弧
    if (this.view === 'board') return this.fit({ l: B.l, r: B.r, t: B.t, b: H * .56 }, V((L.board.x[0] + L.board.x[3]) / 2, L.board.y, 0), 1.45, .50, FLAT); return this.wide();
  },
  go(sec, view) { if (view) { if (view !== this.view && this.state === 'play') A.whoosh(); this.view = view; } this.from = this.now_; this.ct = 0; this.cd = sec; },
  camera(dt) {
    const c = this.cam, T = this.shot(), a = this.ct < 1 && this.from || T; this.ct = Math.min(1, this.ct + dt / this.cd); const k = sm(0, 1, this.ct), s = this.now_ = { at: a.at.clone().lerp(T.at, k), n: a.n.clone().lerp(T.n, k) };
    for (const q of ['d', 'x', 'y']) s[q] = lerp(a[q], T[q], k); const j = this.jolt = Math.max(0, (this.jolt || 0) - dt * 3.2), n = s.n.clone().normalize(), look = s.at.clone(); c.aspect = this.w / this.h; c.position.copy(s.at).addScaledVector(n, s.d); c.lookAt(look); this.dist = s.d; this.near = damp(this.near, this.cur ? 1 : 0, 9, dt);
    const q = clamp((this.sim.q - .45) / .55), sh = (j * j * 5 + q * q * (this.cur ? .9 : 1.6)) * (this.state === 'play' ? 1 : 0); // 门震得厉害，画面跟着一点点抖
    c.setViewOffset(this.w, this.h, this.w / 2 - s.x + sh * Math.sin(this.now * 83), this.h / 2 - s.y + sh * Math.sin(this.now * 97 + 2), this.w, this.h); c.updateMatrixWorld();
  },

  // ---- 给画面用的：哪根栓退了多少、齿环转到哪、哪只钟在走 ----
  // order 是退的顺序，备用栓弹出来就插进去，排在最后三根前面
  inn(k) { const i = this.order.indexOf(k); return i < 0 ? k < N ? 0 : 1 : sm(.05, .97, this.outV - i); }, dog() { const W = this.turnTo, i = clamp(Math.floor(this.outV), 0, W.length - 2); return lerp(W[i], W[i + 1], clamp(this.outV - i)) - TAU / 4; }, get turning() { return this.order[Math.min(this.order.length - 1, Math.floor(this.sim.out + .06))]; },
  has(n) { return this.faults.some(f => !f.done && f.constructor.name === n); }, ticks(k) { return this.state !== 'lost' && !this.quiet && !(this.body.clocks[k].dust > 0 || this.faults.some(f => !f.done && f.constructor.name === 'Clock' && f.i === k)); },
  seat(n) { this.fx.spark(V(Math.cos(ang(this.order[n])) * 2.62, Math.sin(ang(this.order[n])) * 2.62, .25), 5, 1.4); }, // 咔嗒到位

  // ---- 场次 ----
  start(hard) {
    this.free(); this.hud.start(hard); this.faults.forEach(f => f.gone && f.gone()); this.fog.clear(); this.fx.a.length = 0; Object.assign(this, { state: 'play', hard: !!hard, paused: false, sim: new Sim(hard), e: blank(), faults: [], cur: null, got: null, combo: 0, maxC: 0, score: 0, qs: [], tally: [0, 0, 0, 0, 0], time: 0, wait: null, demo: false, shy: false, hush: true, quiet: false, rv: null, overs: 0, fired: 0, outV: 0, sayT: 9, jolt: 0, door: 0, hits: 0, coasts: 0, timing: 0, revs: 0, paid: new Set(), queuedGlass: false, peak: 0, togs: 0, low: 999, count: {}, endT: 0, shown: 0, hit: false, gear: 0, rev: 0, kick: 0, why: '', fogs: 0, order: Array.from({ length: N }, (_, i) => i), view: 'all', slowed: false });
    this.turnTo = aimAt(this.order); this.body.reset(); shots.start(V(...L.Oil).add(V(0, .14, .14)), 2); this.run = mission(); this.go(1.4);
  },
  menu() { this.free(); this.hud.stop(); this.faults.forEach(f => f.gone && f.gone()); this.fog.clear(); this.state = 'menu'; this.sim = new Sim(); this.e = blank(); this.faults = []; this.cur = this.got = this.rv = null; this.quiet = false; this.outV = 0; this.order = Array.from({ length: N }, (_, i) => i); this.turnTo = aimAt(this.order); this.body.reset(); this.view = 'all'; this.go(1.1); A.quiet(); }, // 回标题画面
  add(f) { const n = f.constructor.name; this.count[n] = (this.count[n] || 0) + 1; this.faults.push(f); f.born && f.born(); return f; },
  open_() { return this.faults.filter(f => !f.done); }, shown_() { return this.faults.filter(f => !f.done && !f.blind && f.t > .4 && !this.blocked(f) && f.view !== 'x' && this.view === 'all'); }, // 画面里看得到的坏处
  blocked(f) { return f.main && this.e.jam > 0; }, // 齿环摇不动，这时候不用去摇
  say(s, m = 'calm') { this.sayT = 0; this.hud.say(s, m); }, yell(s, m = 'panic') { this.sayT = 0; this.hud.say(s, m, 'partner'); }, // say 是小机器人，yell 是里面的小野
  tell(k, s, m = 'alert') { if (this.hard || this.ui.told[k]) return false; this.ui.tell(k); this.say(s, m); return true; }, // 教学的话，教过就不再说
  gain: f => f.pr / (f.fix ? 1 : 1), // 越大越该先修
  lead() { if (this.over || this.endT > 0) return null; if (this.cur) return this.cur.done ? null : this.cur; const L = this.shown_(); return L.length ? L.reduce((a, f) => this.gain(f) > this.gain(a) ? f : a) : null; },
  win() {
    let a = 0, b = 0; this.qs.forEach(([q, w]) => { a += [0, .35, .65, .88, 1][q] * w; b += w; }); a = b ? a / b : 0; const s = this.sim, k = this.hard ? 26 : 40, pulse = clamp(this.coasts / 4) * .6 + clamp(this.timing / 3) * .4;
    const v = a * .56 + clamp(s.air / k) * .14 + clamp(this.low / (k * .6)) * .05 + .13 * (1 - clamp(this.overs / 5)) + pulse * .12;
    this.score += Math.round(s.air) * 40 + s.panes * 200; this.res = { rank: v >= .94 ? 'S' : v >= .77 ? 'A' : v >= .60 ? 'B' : 'C', note: why(this.qs, v, .56, [.94, .77, .60], `还剩 ${Math.round(s.air)} 秒的气`, pulse < .55 ? '听到咔嗒就松手' : '再快些'), v, score: this.score }; this.end('win'); A.win();
  },
  lose(why) { this.why = why; this.end('lost'); A.fail(); if (why === 'lock') { this.fired = 2; A.clang(1); this.jolt = 1.5; } },
  end(how) { this.free(); this.cur = this.got = null; this.view = 'all'; this.go(how === 'win' ? 2 : 1); this.state = how; this.wt = 0; this.shown = 0; A.quiet(); this.sim.on = false; this.hud.over(); },

  // 过线弹回的栓还能再修，但同一根只能换来一次新风和奖励。
  retract(n, bonus = 0) {
    const k = this.order[n];
    if (k == null) return;
    this.sim.out = n + 1; this.seat(n); A.bolt(n);
    if (this.paid.has(k)) return;
    this.paid.add(k); this.sim.air += TUNE.gain[this.sim.k]; this.score += bonus;
  },
  // 扳手敲击和钟同相时，发条带走一部分反冲。每拍只能触发一次。
  accent(f) { return f && f.warm && !f.force && f.s.m === 'tap'; },
  inTime() { return Math.abs(this.tk - Math.round(this.tk)) * BEAT <= (this.hard ? .105 : .145); },
  knock(f) {
    const s = this.sim, tick = Math.round(this.tk);
    const inTime = this.accent(f) && this.inTime() && f.tick !== tick;
    this.kick = 1; this.spin += 1.4; this.moved = true;
    this.jolt = Math.max(this.jolt, inTime ? .18 : .40);
    s.bump((f.s.b || .1) * (inTime ? .28 : 1));
    A.hit(f.hit);
    if (!inTime) { buzz([12, 18, 26]); return; }
    f.tick = tick; this.timing++; this.score += 90;
    buzz([12, 30, 12]);
    if (f.returns && s.out < f.returns) {
      const n = Math.floor(s.out);
      this.retract(n);
      this.note('退一根', f.a(), 4);
    } else { this.note('合拍', f.a(), 4); }
  },

  // ---- 出事：震过红线 ----
  stir(v) { this.g = Math.max(this.g, v); this.moved = true; }, tense() { return this.sim.q / this.sim.limit; }, // tense：离出事还差多少，1 就到线
  burst() {
    const s = this.sim, f = this.cur; this.overs++; this.jolt = 1; this.combo = 0; A.burst(); buzz([50, 40, 70]); if (f) f.bad += 1; if (grip.on) this.drop(.55); this.hit = false; if (!this.hard && this.time < TUNE.calm) { this.back(); this.tell('early', '太急了，栓弹回去了。'); return; } // 刚上手：只弹回，不裂玻璃
    if (s.panes <= 0) { this.lose('lock'); return; } this.back(s.crack || s.bare ? 1 : 0); if (s.bare || s.crack) return; s.crack = true; A.crack(); this.glass(); if (!this.tell('glass', '玻璃裂了，我带了四片。') && !this.hard && this.sayT > 3) this.say(s.panes > 1 ? `新玻璃还剩${'零一两三四'[s.panes]}片。` : '最后一片玻璃了，手轻点！', s.panes > 1 ? 'alert' : 'panic');
  },
  glass() {
    const s = this.sim;
    this.queuedGlass = false;
    if (!s.crack || s.bare || this.has('Glass') || this.has('Last')) return;
    // 满场时先显示裂纹，震动门槛照常降低；空出一个位置就优先交给新玻璃。
    if (this.open_().length >= this.cap) {
      this.queuedGlass = true;
      this.body.glazed('crack');
      return;
    }
    this.add(new Glass());
  },
  back(n = 0) { // 栓弹回去：正摇着的这一根从头来，n 是另外再退回几根已经咔嗒过的
    const s = this.sim, b = Math.max(0, Math.floor(s.out + .002) - n); if (s.out < b + .03) return; s.out = b; A.shoot(); const a = ang(this.order[Math.min(b, this.order.length - 1)]), v = V(Math.cos(a) * 2.4, Math.sin(a) * 2.4, 0); this.hud.note(() => this.cur ? { x: this.hud.box.bite.x, y: this.hud.box.bite.y } : this.scr(v), '弹回一根', 0);
  },
  // 外面的人拉一下线：门猛地震一截，还没弹出来的备用栓也跟着弹出来
  yank() { const s = this.sim; A.clang(.8); this.jolt = 1.2; buzz([40, 30, 60]); s.q += TUNE.yank; this.pop(); },
  pop() { const s = this.sim; if (s.spare >= 2) return; const id = N + 1 - s.spare, from = Math.ceil(s.out - .002); s.spare++; this.fired = s.spare; const at = this.order.indexOf(s.spare < 2 ? 10 : N - 3); this.order.splice(Math.max(from, at), 0, id); this.turnTo = aimAt(this.order); A.clang(1); }, // 左边那根先弹，再是右边那根

  // ---- 咬住以后：手指的动作由 ../grip.js 换算好，从这几个口子进来 ----
  aim(f) { if (this.cur === f && !this.endT) return; const x = this.view !== 'all'; this.free(); this.cur = f; this.go(x ? .6 : .34, 'all'); this.fly = x ? -1.4 : 0; },
  bite(f) { begin(f); if (grip.mode === 'turn') grip.ang = .55; this.fl = this.fly || 0; this.fly = 0; this.rev = 0; this.hit = false; },
  press(f, x, y) { this.vp = { x, y }; f.idle = 0; f.touched = 1; if (f.down(x, y) === false || f.done) return false; this.held = f; return true; },
  drag(f, x, y) { this.vp = { x, y }; if (this.held !== f) return; f.move && f.move(x, y); }, stroke(f, k, dk) { if (this.held === f && f.stroke) f.stroke(k, dk); }, suck(v) { A.suck(v); },
  lift(f) { const h = this.held === f; this.held = this.weld = null; if (h && f.up) f.up(); }, drop(sec) { this.held = this.weld = null; if (grip.on) grip.broke(sec); }, // 这一下断了，工具还咬着
  free() { grip.free(); this.held = this.weld = this.cur = null; this.endT = 0; this.hit = false; },
  // 藏着的那处找到了：镜头从探针那边直接推到这一处，接着修
  found_(f, q) { f.blind = 0; f.view = 'all'; f.t = 1; f.next(q); this.aim(f); }, get scan() { return this.faults.find(f => f.blind && !f.done) || null; },
  pick() { A.sel(); const s = this.scan; if (this.tool === XR) { if (s && s.t > .3 && !this.cur) this.go(.6, s.view); } else if (this.view !== 'all') this.go(.5, 'all'); }, // 拿起探针，镜头自己靠近藏着毛病的那一片；换别的工具就退回去
  // 手里已经是扳手，又点了一下它：换一档。只在 tools.js 里选了 tap 的时候有
  again(k) { if (k !== IW) { if (k === XR && this.view === 'all') this.pick(); return; } if (SHIFT !== 'tap') return; this.gear = 1 - this.gear; A.shift(this.gear); buzz(20); },

  // 拇指一秒转几圈，冲不冲得起来。冲起来以后哒哒响，手机跟着麻
  turnings(dt) {
    const f = grip.t, on = f && grip.mode === 'turn' && this.held === f, a = f && grip.mode === 'turn' ? grip.ang : null; let r = 0; if (a != null && this.a0 != null) { const d = wrap(a - this.a0); this.spin += d; if (f.main && d > 0 && grip.touch) this.revs += d / TAU; r = Math.max(0, d * (f.s.dir || 1)) / TAU / Math.max(dt, .001); } this.a0 = a; this.rev = on ? damp(this.rev, r, 11, dt) : 0; const was = this.hit;
    if (!on || this.tool !== IW || this.e.dry) this.hit = false; else if (SHIFT === 'tap') this.hit = !!this.gear && this.rev > .35; else if (this.hit) this.hit = this.rev > FAST.down; else { this.ht = this.rev > FAST.up ? (this.ht || 0) + dt : 0; this.hit = this.ht > FAST.wait; }
    if (this.hit !== was) { this.ht = 0; if (on) { A.shift(this.hit); buzz(this.hit ? [18, 20, 30] : 8); } if (this.hit) this.hits = (this.hits || 0) + 1; } if (this.hit) { this.spin += dt * 26 * (f.s.dir || 1); if ((this.im = (this.im || 0) - dt) <= 0) { this.im = .07; this.beat = this.now; this.fx.pop(f.a(), .34, [9, 6, 1.4]); A.impact(this.in_ = (this.in_ || 0) + 1); buzz(16); this.jolt = Math.max(this.jolt, .26); } }
  },
  grips(dt) { // 工具飞过去咬住；修好了停一下，看清楚再退回去
    this.hud.step(dt); this.turnings(dt); this.kick = Math.max(0, this.kick - dt * 7); if (this.fl < 1 && grip.t) { this.fl = Math.min(1, this.fl + dt / .17); if (this.fl >= 1) { grip.t.bt = this.now; A.bite(); buzz(18); } } if (this.bk && (this.bk.t += dt) > .42) this.bk = null;
    const f = this.cur; if (!f) return; if (this.endT > 0) { if ((this.endT -= dt) <= 0) { this.endT = 0; this.cur = null; this.go(.45, 'all'); } return; }
    if (f.done) { grip.free(); this.held = this.weld = null; buzz(24); this.endT = f.aid ? .16 : .42; if (f.aid) shots.again(); return; } if (grip.t && !fits(f)) { grip.free(); this.held = this.weld = null; } // 这一步做完，下一步要换别的工具：镜头不动，等着
  },
  find(x, y) { // 点到哪一处：最近的算。同一个地方有两处的（轴烧红了，也还能摇），看手里拿的是哪件
    let b = null, bd = 1e9; const lim = grip.t ? 40 : this.hud.REACH; for (const f of shots.open(this.tool) ? [...this.faults, shots.aid] : this.faults) { if (f.done || f.blind || this.view !== 'all' || this.blocked(f)) continue; let d = far(f, x, y); if (d > Math.max(lim, size(f) * this.scr(f.a()).k + 24)) continue; d -= fits(f) ? 14 : 0; if (d < bd) { bd = d; b = f; } } return b;
  },
  rate(q, p, o = {}) { const w = o.w || 1; this.tally[q]++; this.qs.push([q, w]); this.combo = q >= 3 ? this.combo + 1 : 0; this.maxC = Math.max(this.maxC, this.combo); this.score += [0, 40, 120, 240, 400][q] * w * (1 + Math.min(10, this.combo) * .08) | 0; A.rate(q, this.combo); const v = p.clone(); this.score += this.hud.pop(() => this.scr(v), q, q >= 3 ? this.combo : 0); },
  note(s, p, q = 1) { const v = p.clone(); this.hud.note(() => this.scr(v), s, q); },
  gather() { const e = blank(); for (const f of this.faults) if (!f.done && f.fx) f.fx(e); return e; },

  // ---- 省气和别抖 ----
  fan(on) { const s = this.sim; if (s.on === on) return; s.on = on; this.togs++; A.fan(on); if (on) this.slowed = true; }, get cap() { return this.hard ? 4 : 3; }, // 同时最多坏几处，连摇栓一起算

  // ---- 每帧 ----
  step(dt) {
    this.now += dt; this.dtm = dt; const s = this.sim, H = this.hud, b = this.tk, talk = H.calling; this.outV = damp(this.outV, s.out, s.out < this.outV ? 26 : 16, dt); this.camera(dt); this.sayT += dt; this.spray = 0; this.fire = lit(); if (this.rv) this.show_(dt);
    if (this.state !== 'lost' && !this.quiet) { this.tk += dt / BEAT; if (Math.floor(b) !== Math.floor(this.tk)) { for (let k = 0; k < 3; k++) if (this.state === 'play' && this.ticks(k)) A.tick(k); if (this.state === 'play' && !talk) A.knock(Math.floor(this.tk), s.air / TUNE.air[0]); } }
    if (this.state === 'win') { this.fog.any && this.wt > .3 && this.fog.clear(); this.door = Math.min(1, this.door + dt / 2.4); this.glow = 1 + this.door * 1.6; } else this.glow = this.state === 'lost' ? this.why === 'lock' ? 1 : Math.max(0, this.glow - dt * 1.2) : 1;
    if (this.over) { this.wt += dt; this.fog.step(dt, false, []); s.q = Math.max(0, s.q - dt); if (this.wt > (this.state === 'win' ? 3 : 2.6) && !this.shown) { this.shown = 1; this.ui.finish(); } return; } if (this.state !== 'play') return;
    if (talk) { this.moved = false; H.step(dt); A.room(s, blank(), 0); return; } if (!this.demo && !this.dark && !this.quiet) this.time += dt;
    while (!this.wait || this.wait(dt)) { const r = this.run.next(); if (r.done || this.state !== 'play') { this.wait = () => false; break; } if (typeof r.value === 'number') { let t = r.value; this.wait = d => (t -= d) <= 0; } else this.wait = r.value; break; } if (this.state !== 'play') return;
    for (const f of this.faults.slice()) f.upd(shots.lag(f, dt)); this.faults = this.faults.filter(f => !f.dead); this.g = 0; this.moved = false; this.grips(dt); const h = this.held, p0 = h ? h.p : 0; if (h && h.hold && grip.touch) h.hold(dt, this.vp.x, this.vp.y, dt);
    if (h && !h.main && h.s && h.s.q) { const mv = h === this.lh && h.st === this.ls && Math.abs(h.p - this.lp) > 1e-5 || h.p !== p0 || h.hd && grip.touch && Math.hypot(this.vp.x - this.lx, this.vp.y - this.ly) > .5; if (mv) this.mt = .14; this.lh = h; this.ls = h.st; this.lp = h.p; this.lx = this.vp.x; this.ly = this.vp.y; if ((this.mt = (this.mt || 0) - dt) > 0) this.stir(h.s.q * (this.hit ? 3 : 1)); }
    const e = this.e = this.gather(), air = s.air; if (this.demo) { if (s.on) s.h = Math.min(.74, Math.max(s.h, .12) + dt * .12); s.step(dt, e); s.ev = null; } else { if (!(h && h.main)) s.slide(dt); s.step(dt, e, this.g, this.moved); if (this.quiet || this.dark) { s.air = air; s.st = s.rate = 0; } this.low = Math.min(this.low, s.air); }
    shots.step(dt); this.airs(dt); if (e.wire && !s.still && s.wireT > TUNE.pull[s.k] - .6 && !this.taut) { this.taut = true; A.taut(); } if (s.ev === 'yank') { this.taut = false; this.yank(); } else if (s.ev === 'over') this.burst(); if (this.state !== 'play') return; if (s.air <= 0) { this.lose('air'); return; }
    if (this.queuedGlass && this.open_().length < this.cap) this.glass();
    this.peak = Math.max(this.peak, this.open_().length); if (!this.demo && !this.hush && !this.quiet && !this.dark) more(); this.hints(); A.room(s, e, this.tense()); A.loop('weld', this.weld ? 1 : 0); A.loop('spray', this.spray ? 1 : 0);
  },
  hints() { // 第一次碰到才说的几句
    const s = this.sim, F = this.open_(), quiet = this.sayT > 2.6 && !this.demo && !this.quiet && !this.dark; if (this.hard || !quiet) return; if (s.air < 45 && s.air > 0 && !this.lowSaid && (this.lowSaid = 1)) { this.yell('喘不上气了，快一点！', 'panic'); return; } if (s.air > 60) this.lowSaid = 0;
    if (!this.got && !grip.t && !this.ui.told.part && offer()) { this.tell('part', '新的，用抓钳夹。'); return; } if (s.on && this.tense() > .62 && !this.told62) { this.told62 = 1; this.tell('still', '抖得厉害了，点别抖。'); return; } if (shots.n > 1 && !grip.t && !this.cur && this.view === 'all' && (s.bare || F.length > 2) && s.air < 70 && this.tell('shot', '往油杯里打一针，门不抖。')) this.hud.flash(PU, 'ask');
  },
  // ---- 灰：连着省气十秒以后，排风把墙切面上的灰吹过来。气压枪往回一拉整片吸走，或者点别抖，自己落干净 ----
  get airy() { return this.view === 'all' && this.fog.ready(); }, get air_() { return this.fog.air; },
  airs(dt) {
    const F = this.fog, s = this.sim, n = F.pulled; F.step(s.still > 0 ? 0 : dt, s.on && s.onT > TUNE.dust && !this.demo && !this.quiet, this.faults.filter(f => !f.done && !f.blind && !this.blocked(f) && this.view === 'all')); F.pull(dt, this.view === 'all'); if (F.pulled > n) { s.onT = 0; this.fogs++; }
    if (this.held && this.tool === PU) { const q = this.scr(this.held.a()); F.wipe(q.x, q.y, dt); } if (F.thick(this.lead()) && !this.ui.told.fog && this.sayT > 1.2) { this.ui.tell('fog'); this.yell('排风把灰吹过来了！', 'alert'); this.fogSay = 1; } if (this.fogSay && this.sayT > 2.4) { this.fogSay = 0; if (F.any) this.say('拿气压枪，往回一拉。', 'alert'); }
  },
  hushed() { this.quiet = true; this.hud.hold(false); this.sim.on = false; this.sim.h = 0; this.hud.flash(1, 'ask'); A.quiet(); }, // 铜圈露出来：气停住，风停了，别的声音都退下去

  // ---- 铜圈夹出来以后，飞到镜头前转一面，看清刻的是什么 ----
  reveal() { const n = this.body.hoop; this.rv = { t: 0, p: n.position.clone(), q: n.quaternion.clone() }; A.coin(); },
  show_(dt) {
    const r = this.rv, n = this.body.hoop, D = 2.2; n.visible = true; r.t += dt; this.hud.pops = []; if (r.t > 1.5 && !r.said) { r.said = 1; this.hud.call([{ who: 'mate', text: '又是乌鸦，这只刻着 E。', mood: 'alert' }, { who: 'partner', text: '第四只。账本也得带出去。', mood: 'alert' }], () => { r.end = r.t; }); }
    const a = sm(0, 1, clamp(r.t / 1.1)), z = r.end ? sm(0, 1, clamp((r.t - r.end) / .45)) : 0, p = this.wld(this.w / 2, this.h * lerp(.40, -.6, z), D), q = this.cam.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.12 + Math.sin(r.t * .9) * .08, (1 - a) * -TAU - .14 + .10 * Math.sin(r.t * 1.25), 0)));
    n.position.lerpVectors(r.p, p, a); n.quaternion.slerpQuaternions(r.q, q, a); n.scale.setScalar(lerp(1, D * TN * .62 / .17, a)); if (z >= 1) { n.visible = false; this.rv = null; this.quiet = false; }
  },

  // ---- 点按规则要问的事，规则本身在 ../hud.js ----
  host: {
    live: () => G.state === 'play' && !G.paused, ready: () => G.ct >= .6 && !(G.endT > 0) && !G.dark, need: f => f.need(), find: (x, y) => G.airy ? null : G.find(x, y), near: f => G.cur === f, close(f) { G.aim(f); }, // close 只推近，不咬
    bite(f) { G.aim(f); if (f.want && G.got !== f.want) { G.got = null; return; } G.bite(f); }, wrong(f, k) { if (k < 0) return; const n = f.no = (f.no || 0) + 1; G.bk = { f, t: 0 }; A.wrong(); if (n < 2 && !G.hard) return; f.bad += .5; G.sim.bump(.08); },
    loose(stay) { if (!stay) { G.host.home(); return; } grip.free(); G.held = G.weld = null; }, take: takePart, give: givePart, home() { if (G.dark || G.view !== 'all') return; if (G.cur) { G.free(); G.go(.45, 'all'); } }, dial() { G.host.home(); },
    see(f) { if (G.dark) return; if (f.blind) { if (G.tool === XR) G.go(.6, f.view); else { A.click(.6); G.hud.flash(XR, 'ask'); } return; } if (!grip.t && G.host.ready()) G.aim(f); }, at(x, y) { if (G.view !== 'all') return true; if (G.airy) { const t = G.find(x, y); if (t) { G.hud.hit(t); return true; } } return false; },
    act: on => G.fan(on), repick: k => G.again(k), picked: () => G.pick(), hold(on) { G.paused = on; if (on) A.quiet(); }, sound: m => A.setMute(m), voice: (s, m) => A.voice(s, m), again: () => G.start(G.hard), quit: () => G.ui.quit(),
  },
};
export const SITES = [L.Ring, L.Pane, L.Oil, L.Damper, L.Leak, L.Vent, ...L.clocks.filter((_, i) => i !== 1).map(c => [...c, .2]), [Math.cos(L.ang[L.link] - .1) * 2, Math.sin(L.ang[L.link] - .1) * 2, 0]]; // 所有会坏的地方
// 公用的连招、探针、灰、续命针（../chain.js、../xray.js、../fog.js）从这里问这台机器的事
wire(G, A, { grip, size, flat, pump: PUMP, quick: () => G.hit ? 1.7 : 1, seams: () => G.body.seams, knock: f => G.knock(f), shot() { G.sim.still = 5; G.jolt = .3; G.tell('shot2', '五秒里随便冲，门不抖。'); }, stay: f => [].concat(f.need())[0] === G.tool, say: (s, m) => G.hard || G.say(s, m) });
