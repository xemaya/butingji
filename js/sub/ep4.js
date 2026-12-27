// 第四场，浮出水面。前半取出卡住主阀的钢球，抛掉压载铁；后半没有泵，全靠舱里的气
// 越往上气越胀：关着门，气把水从漏口顶出去；没有口子的舱会鼓，要反着拧松；载人球鼓了只能开门
import { V, TAU, clamp, lerp, damp, rnd, sm } from '../kit.js';
import { S as A } from './audio.js';
import L from './layout.js';
import { ELEC, GAS, MOTOR, PUMP, CREW, RED, TUNE } from './sim.js';
import { G, COMPS, NAME } from './game.js';
import { Core, Rent, Keep, Loose } from './faults.js';
import { IW, XR } from './tools.js';
import { Story, within, backMark, sign, toFix } from './story.js';
import { Crate, Surface } from './sea.js';

const FROM = TUNE.float.from, OUT = [100, 45, 225, 300], ALT = [false, true, false, true]; // 从水下多深开始浮；每个舱的水往哪边喷（度）；用哪个接头
const LAMP = [.62, .20, .80, .40, 0], SWELL = .28; // 电池剩几成时哪个舱的灯灭，从船尾往前；鼓到几成叫人拧
const TWO = [330, 230, .40], FULL = [.48, .31], VENT = .74; // 两个舱多深一起鼓：到了第一个深度，等载人球不急（低于这么多），最晚第二个深度；一起鼓的时候各从几成起；载人球鼓到几成就该开门
const ARM = V(6.10, -1.52, .72), MX = x => 7 + (x + 4.22) * 12, MY = y => 39 - y * 12.4;
const RIM = OUT.map((o, k) => { const a = o * Math.PI / 180, c = L.comps[k], r = c.r + .04; return { p: V(c.c[0] + Math.cos(a) * r, c.c[1] + Math.sin(a) * r, .64), n: V(Math.cos(a), Math.sin(a), .06) }; });
const hot = v => `rgb(255,${Math.round(lerp(225, 60, clamp(v)))},${Math.round(lerp(77, 40, clamp(v)))})`;

export class Rise extends Story {
  constructor() {
    super({ id: 'e4', goal: '取出卡住主阀的东西', set: { deep: 560 } }); G.sim.hang = false; G.sim.dens = [.55, 1]; G.sim.load = 3.4; this.creak = 4; // 四个舱都在涨，一直往下坠：不管它，八十几秒就压扁
    this.holes = null; this.say_ = 0; this.arm = 0; this.lift_ = 0; this.view_ = 0; this.out = 0; this.duo = 0; this.pops = 0; this.box = new Crate(this.root, ARM, false); this.sky = new Surface(this.root);
  }
  get up() { return G.sim.up; } get day() { const u = this.up; return !u ? undefined : this.out ? 1 : .10 + .75 * (1 - clamp(u.h / FROM)) ** 1.5; } get afloat() { return this.out > 0; }
  unlit(k) { const u = this.up; return !!u && !this.out && u.bat <= LAMP[k]; }
  // ---- 漏口往哪边喷：关着门往外，开着门照旧往里 ----
  jet(f) {
    const u = this.up; if (!u || !f.keep) return null; const lv = G.sim.lv[f.k]; if (!this.out && !G.sim.shut) return null; if (this.out ? this.out > 4 : lv < .012) return []; const r = RIM[f.k], q = this.out ? 1.1 * (1 - this.out / 4) : Math.min(1.5, .95 * u.x * clamp(lv * 12)); return [{ p: r.p, n: r.n, q, len: .10, out: .30 + .06 * u.x }];
  }
  // ---- 每个舱的口子：漏着的留着，拧死的会鼓，拧松了又漏 ----
  hole(k, now) { this.holes[k] = { k, now }; }
  swell(gd) {
    const s = G.sim, u = this.up; for (const h of this.holes) {
      const f = h.now; if (h.end) continue; if (u.broken[h.k]) { h.end = 1; if (f && !f.done) { f.done = f.dead = true; } if (u.pop === h.k) this.burst(h.k); continue; }
      if (f && f.done) { if (f.keep) { h.now = null; this.shout('堵上了，气没处去！'); } else { h.now = G.add(new Keep(h.k, ALT[h.k], { q0: .07, cause: '拧松的接头' })); A.burst(); this.teach('out', () => this.shout('水往外喷了！', 'joy')); } }
      else if (!f && u.gas[h.k] > SWELL && this.duo !== 1) this.bulge([h]);
      if (u.gas[h.k] > .5 && Math.random() < gd * 5 * u.gas[h.k]) { A.crackle(); const c = COMPS[h.k], a = rnd(TAU); G.fx.shards(V(c.c[0] + Math.cos(a) * c.ri * .9, c.c[1] + Math.sin(a) * c.ri * .9, .5), 2); }
    }
    if (u.gas[CREW] > .55 && Math.random() < gd * 6) A.crackle();
  }
  bulge(H) { const F = H.map(h => h.now = G.add(new Loose(h.k, ALT[h.k], { label: `${NAME[h.k]}鼓了`, cause: '气没处去', pri: 40 }))), L = F.map(toFix); this.say_ = 3; this.shout(F.length > 1 ? '两个都鼓了，先救快崩的！' : `${NAME[H[0].k]}鼓了，反着拧松！`, 'panic', () => L.every(q => q())); G.hud.flash(IW, 'ask'); A.groan(1.2); }
  // 泵舱一开头先鼓，学会反着拧；半路配电舱和气舱一起鼓，一个快崩了、一个还早，哪个快每局不一样：看两道圈，自己挑先救哪个。先拧错了，另一个就崩，舱灌满，船变沉
  turns(u) {
    const s = G.sim, P_ = this.holes[PUMP]; if (!this.duo && s.shut && (u.h < TWO[1] || u.h < TWO[0] && u.gas[CREW] < TWO[2] && (P_.end || P_.now && P_.now.keep))) { this.duo = 1; const [a, b] = Math.random() < .5 ? [ELEC, GAS] : [GAS, ELEC]; G.tween(u.gas, a, FULL[0], .7); G.tween(u.gas, b, FULL[1], .7); A.groan(1); G.jolt(6); }
    if (this.duo === 1 && Math.min(u.gas[ELEC], u.gas[GAS]) > FULL[1] - .02) { this.duo = 2; u.slow[ELEC] = u.slow[GAS] = 1; this.bulge([this.holes[ELEC], this.holes[GAS]]); }
  }
  get tie() { return this.duo === 2 && [ELEC, GAS].every(k => { const f = this.holes[k].now; return f && f.back && !f.done; }); }
  // 载人球先撑不住：这会儿只催开门，要拧的那处先不闪
  mute(f) { return !!f.back && G.cur !== f && this.up.gas[CREW] > VENT && G.sim.shut; }
  burst(k) { const c = COMPS[k], p = V(c.c[0], c.c[1], .5); G.jolt(14); G.flash = .4; A.bang(1); A.flood(); G.fx.implode(p, c.ri * .7, 40); G.fx.shards(p, 40); this.pops++; this.say_ = 3; this.shout('玻璃崩了，舱灌满了！'); if (G.cur && G.cur.k === k) G.go('all'); }
  get leave() { return '别堵！留着排水！'; }

  step(gd, dt) {
    const s = G.sim, u = this.up; if (!u) { this.press(gd); this.rest(dt); return; } if (this.out) { this.float(dt); return; }
    this.swell(gd); const b = u.gas[CREW]; this.gauge = { v: Math.max(0, Math.ceil(u.h)), name: '离水面', unit: '米', bar: u.bat, low: u.bat < .25, rate: s.vs }; this.progress = Math.max(this.progress, lerp(.42, 1, clamp(1 - u.h / FROM))); this.turns(u);
    // 主目标、门键、喊话引用同一条泄压规则，开门时不能仍催着关门。
    const turn = this.want(), valve = this.holes.some(h => h.now?.back && !h.now.done);
    if (turn === 2) this.goal = b > VENT - .05 ? '开门给球泄压' : '开门换气';
    else if (!s.shut) this.goal = turn === 1 ? '关门继续上浮' : '等气排出来';
    else if (valve) this.goal = '拧松鼓起的舱';
    else this.goal = b > .55 ? '留意载人球' : '关门上浮';
    this.sky.step(dt, u.h - .6, sm(110, 25, u.h), false); this.rest(dt); if (u.x > 1.3 && Math.random() < gd * .5) A.groan(.5);
    if ((this.say_ -= gd) < 0 && G.sayT > 2.2) {
      if (turn === 2 && b > VENT - .05) { this.say_ = 4; this.shout('我这儿要崩了，开门！', 'panic', 2); G.cue = 2; } else if (s.lv[CREW] > .45 && turn === 1) { this.say_ = 4; this.shout('水灌过来了，关门！', 'panic', 1); G.cue = 1; }
      else if (u.bat < .22 && !this.dim_) { this.dim_ = 1; this.say_ = 3; this.shout('电池快没了，快！'); }
    }
  }
  // 主阀还没拆开，船一直往下坠：越深，舱壁响得越密、抖得越凶，玻璃开始掉渣
  press(gd) {
    if (!this.core || this.core.done) return; const k = clamp(1 - G.sim.d / this.deep); const c0 = this.core; if (!this.look_ && !c0.st && G.hud.tool === XR && G.view === 'core') { this.look_ = c0.x.told = 1; this.shout('横扫四只阀芯，找卡住的那只！', 'alert', () => !c0.st); } /* 一拿起探针就说要找什么样的 */ if (G.sim.d < 170 && !this.near_ && G.hud.grip.t !== c0) { this.near_ = 1; this.shout('要压扁了，快拆主阀！', 'panic', toFix(c0)); } G.shake = Math.max(G.shake, 4.5 * k * k); if ((this.creak -= gd) > 0) return; this.creak = lerp(4.5, .8, k) * rnd(.8, 1.2); if (k < .2) return;
    A.groan(.5 + k); G.jolt(3 + 8 * k); if (k < .45) return; A.crackle(); if (k > .7) { A.buckle(); G.flash = Math.max(G.flash, .10); } for (let i = 0; i < 1 + k * 3; i++) { const c = COMPS[Math.floor(rnd(0, 4))], a = rnd(TAU); G.fx.shards(V(c.c[0] + Math.cos(a) * c.ri * .92, c.c[1] + Math.sin(a) * c.ri * .92, .5), 3 + Math.round(5 * k)); }
  }
  // 样本箱一直夹在机械臂的爪子里，臂往哪儿举，箱子跟到哪儿
  rest(dt) { const n = G.boat.n.arm1, o = this.box.o; G.boat.root.updateMatrixWorld(true); if (!this.grab_) { this.grab_ = n.worldToLocal(G.boat.root.localToWorld(ARM.clone())); } o.position.copy(G.boat.root.worldToLocal(n.localToWorld(this.grab_.clone()))); this.arm = damp(this.arm, this.lift_ * .92, 2.4, dt); o.rotation.z = this.arm * .15; }
  // 冲出水面：猛地一窜，再落回来一上一下地漂。水从每个口子往外泻
  float(dt) {
    const t = this.out += dt, s = G.sim; for (let k = 0; k < 5; k++) s.lv[k] = Math.max(0, s.lv[k] - dt * .11); this.up.gas.fill(0); this.view_ = Math.min(1, this.view_ + dt / 1.3);
    const y = -.55 - 2.3 * Math.exp(-t * .85) * Math.sin(Math.min(t * 2.1, 40)) * (t < 6 ? 1 : 0) + .10 * Math.sin(t * 1.1); this.sky.step(dt, lerp(6, y, sm(0, .45, t)), 1, this.lift_ > 0); this.tilt = .05 * Math.sin(t * 1.3) + .10 * Math.exp(-t); this.rest(dt); if (t < 2.4 && Math.random() < dt * 40) G.fx.bubbles(V(rnd(-4, 4), y + rnd(-.2, .1), 1.2), 3, 6, -1);
  }
  closing(dt) { this.float(dt); return G.wt < 3.4; }
  over_(dt) { this.rest(dt); }
  camera(Q) { const k = sm(0, 1, this.view_); if (!k) return Q; const B = G.hud.box.solid, bar = B[3], T = { at: [2.5, .35], x: G.w * .5, y: G.h * .47, s: Math.min(Q.s * .74, G.w / 17) }; return { at: [lerp(Q.at[0], T.at[0], k), lerp(Q.at[1], T.at[1], k)], x: lerp(Q.x, T.x, k), y: lerp(Q.y, T.y, k), s: 1 / lerp(1 / Q.s, 1 / T.s, k) }; }

  want() {
    const s = G.sim, u = this.up; if (this.out) return 0; if (!u) { if (!this.core || this.core.done) return 0; return G.e.sea ? s.shut ? 0 : 1 : s.shut && s.air > .12 ? 2 : 0; } // 拆盖前先换气，拆了盖就关着
    const b = u.gas[CREW], last = u.h < 70; if (s.shut) return s.air > (last ? .88 : .80) || b > (last ? .84 : VENT) ? 2 : 0; return s.air < .45 && b < .15 ? 1 : 0;
  }
  urgent(w) { const s = G.sim, u = this.up; return w === 1 ? !!G.e.sea : s.air > .82 || !!u && u.gas[CREW] > .84; }
  words(w) { return w === 1 ? this.up ? '排水' : '挡住水' : this.up && this.up.gas[CREW] > VENT - .05 ? '球要崩了' : G.sim.air >= RED ? '要换气' : '先换气'; }
  judge() { const u = this.up; if (this.out) return false; if (u) { if (u.gas[CREW] >= 1) { const c = COMPS[CREW]; G.boat.implode(CREW); G.fx.implode(V(c.c[0], c.c[1], .3), c.ri, 60); A.crush(); G.shake = 24; return this.lose('ball', '载人球胀裂了'); } if (u.bat <= 0) return this.lose('bat', '电池没电了'); if (u.h > TUNE.float.max) return this.lose('sink', '船又沉下去了'); } return super.judge(); }
  mark() { const b = this.up.bat; return { v: clamp(b / .15) - .3 * this.pops, note: this.pops ? `崩了 ${this.pops} 个舱` : `电池还剩 ${Math.round(b * 10)} 成`, miss: this.pops ? '两个一起鼓，先拧快崩的' : '泄完气马上关门' }; }

  *run() {
    const s = G.sim; s.lv[ELEC] = .20; s.lv[GAS] = .14; s.lv[MOTOR] = .24; s.lv[PUMP] = .20; yield .7;
    // 一、四个舱一起涨。X 光找出哪只阀芯推不到底，拧盖、冻缩、夹出来
    const c = this.core = G.add(new Core()); A.alarm(); yield .7; this.shout('四个舱都在涨，查主阀！', 'panic', () => !c.done && !c.st && G.cur !== c); G.hud.flash(XR, 'ask'); this.progress = .05; yield () => c.st > 0; this.progress = .12; if ((s.shut || s.air > .4) && c.st < 2) { this.shout('先开门透气，再拆阀盖。', 'alert', s.shut ? 2 : () => c.st < 2 && G.asks !== 1); if (s.shut) G.cue = 2; }
    yield () => c.st > 1; this.progress = .22; yield () => c.st > 2; this.progress = .32; yield () => c.done; this.progress = .42; this.shout('有人塞了颗钢球！', 'alert'); yield () => !G.rv; // 看钢球的时候说，看完马上往上走
    // 二、压载铁掉下去，船猛地往上一窜。泵已经泡坏了，四个舱还各有四成水
    A.seat(); G.rise = true; A.release(); G.shake = 16; G.tween(G.m, 'iron', 1, 1.2); s.lift(); s.stale = .65; s.up.slow = [0, 0, 1, 1]; this.holes = [0, 1, 2, 3].map(k => ({ k, now: null })); this.held_ = 1; for (let k = 0; k < 4; k++) G.tween(s.lv, k, .42, 2.1); G.tween(s, 'air', Math.min(s.air, .25), .8); // 配电舱、气舱先不鼓，留到半路
    yield .5; G.black = false; G.flash = .12; G.tween(G.m, 'lever', 0, .3); G.tween(G.m, 'open', 0, .8); this.hole(MOTOR, G.add(new Rent(MOTOR, false))); G.jolt(13); A.buckle(); A.burst();
    if (s.shut) this.shout('压载铁脱落！舱里的气正把水挤出去。'); else { this.shout('泵坏了！关门，让气顶水！', 'panic', 1); G.cue = 1; } yield () => s.shut || this.up.h < 400; yield within(1.9, () => !s.shut || !!this.holes[PUMP].now); if (s.shut && !this.holes[PUMP].now) this.shout('水往外喷，船变轻了！', 'joy');
    // 三、一路往上：泵舱先鼓，半路两个一起鼓，载人球只能开门。快到水面，广播传进来
    yield () => this.up.h < 170 && !this.tie; this.say_ = 3.4; G.say('广播：救援队的潜器已经沉没。'); yield () => this.up.h < 55; this.say_ = 3; this.shout('看见亮了，冲上去！', 'joy');
    yield () => this.up.h <= .5; yield* this.breach();
  }
  *breach() {
    const s = G.sim; this.out = 1e-3; G.cancel(); for (const f of G.faults) if (!f.done && !f.keep) f.done = f.dead = true; if (s.shut) { G.hud.hold(false); s.set(false); } G.cue = 0; G.go('all', .7); this.gauge = { v: 0, name: '离水面', unit: '米', bar: this.up.bat, low: false }; this.progress = 1; this.goal = '浮上来了'; A.flood(); A.release(); G.shake = 18; G.flash = .3; G.m.slosh = 1;
    yield 2.0; this.lift_ = 1; A.clink(); yield 1.0; this.shout('沉了？看清楚。', 'alert'); yield 1.6; G.win();
  }

  // 鼓起来的舱：外面套一圈，从顶上起走满一圈就崩，越鼓越红越粗；两个一起鼓，看哪个先走满。四个舱的圈亮了就能点开拧，没到能拧的时候不画。载人球没东西可拧，该开门了圈上才写。漏口自己往外喷水，不画圈；伸手去点了，才亮出来说别堵
  paint(p) {
    if (this.out || !this.up) return; const u = this.up, t = G.now, l = this.lamp_; this.keeps_(p, this.holes.map(h => h.end || !h.now || h.now !== G.cur && !(l && l.f === h.now && l.t > 0) ? null : h.now)); if (G.cur && G.cur.back && !G.cur.done) backMark(p, G.cur); if (G.cur && G.near > .5) return;
    for (let k = 0; k < 5; k++) { const v = u.gas[k]; if (v < (k === CREW ? .16 : SWELL)) continue; const c = COMPS[k], q = G.scr(V(c.c[0], c.c[1], .5)), r = c.r * q.k * (1 + .06 * v + .022 * v * Math.sin(t * (6 + v * 10))); const col = hot(v * 1.25 - .15); p.arc(q.x, q.y, r); p.ink(2, col, .55); p.arc(q.x, q.y, r, -Math.PI / 2, -Math.PI / 2 + TAU * v); p.ink(4 + 4 * v, col); if (k === CREW && v > VENT - .04 && G.sim.shut && !G.cur) sign(p, '开门泄气', q.x, q.y + r * .62, hot(v * 1.25 - .15)); }
  }
  mini(g) { const u = this.up; if (!u || this.out) return; for (let k = 0; k < 5; k++) { const v = u.gas[k]; if (v < (k === CREW ? .16 : SWELL)) continue; const c = COMPS[k]; g.beginPath(); g.arc(MX(c.c[0]), MY(c.c[1]), c.r * 12.2 - 1.5 + 3 * v + v * Math.sin(G.now * 12), 0, TAU); g.lineWidth = 2 + 3 * v; g.strokeStyle = hot(v * 1.25 - .15); g.stroke(); } }
}
