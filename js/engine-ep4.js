// 第四场 停机送药：曲轴里卡着一枚钢楔，发动机转着就取不出来。拉开机匣，桨一停就往下掉；掉到快贴山，点「爬升」把机构合回去，再点着
// 停几回、一回修几件，由玩家定。修好的、焊到一半的都留着。每点着一回，外头总有一处被震松，不修就没劲往上爬
// 四件都修完，最后一次点火要踩着圈敲。然后是跑道：灯被掐了，灯笼亮成两排，自己选最后一次「滑翔」，停稳，把药交出去
import { damp, clamp, sm, TAU, V, rnd } from './kit.js';
import { G } from './game.js';
import { A } from './engine-audio.js';
import { GR, IW } from './gear.js';
import { Crack } from './faults.js';
import { Wedge, Balance, Latch, Relight, ORDER, disposePart } from './engine-crank.js';
import { loadAirfield } from './engine-airfield.js';
import { Valley, FIELD } from './engine-valley.js';
import { Cut } from './engine-notice.js';
import { makeRattle, BEAT } from './engine-basket.js';
import { Ep, ALL, CRY, worse } from './engine-ep.js';

export const RULE = {
  power: [.62, .78, .88, .95, 1], rot: .0062, loose: .10,   // 修好零到四件，各有几成劲；钢楔还在，每秒再丢一点；外头松着一处少几成
  sag: 1.6, wake: 2.4, lag: .3, spark: 6.2,                 // 停着机每秒多掉几米；机构合回去到点着几秒；点着到有推力几秒；最后一次点火大约几秒
  wear: 56, save: 14, limp: .45,                            // 钢楔在里头转几秒，曲轴就断；头一回蹭到树梢弹起来多高；没修完的每件，进场每秒多掉几米
};
export const ROUTE = { name: '离跑道', goal: 'strip', len: 1880, pts: [[-200, 110], [0, 104], [260, 110], [480, 150], [690, 226], [780, 232], [930, 172], [1080, 164], [1240, 236], [1390, 310], [1470, 314], [1590, 240], [1720, 150], [1820, 120], [4000, 120]] }, GATE = 1740;
const JOBS = [() => new Wedge(), () => new Crack(0), () => new Crack(2), () => new Balance()];

export class Ep4 extends Ep {
  id = 4; goal = '修好 0/4'; fail = '撞上山坡了'; look = { rain: .42, warm: .30, wind: .20 };
  tune = { start: 350, speed: 20, sink: [3, .34], climb: [-9, 13], view: [60, 440], ahead: 560, behind: 80, heat: [.040, .048], route: ROUTE };
  live = false; done = 0; job = null; dead = false; want = false; re = 1; light = null; wear = 0; stops = 0; saved = 0; grace = 0; hang = 24; hangT = 0; grades = []; ajar = 0; knock = 0; inside = false; glow = Array(9).fill(1); lap = 0;
  // dead 停着机；want 已经点了爬升，机构正合回去；re 合回去几成，1 是合好点着了；inside 镜头已经进了机匣；hang 现在停机（或者接着停）还能停几秒

  get end() { return this.film instanceof Valley ? this.film : null; } // 正在落地、交药
  start() { super.start(); loadAirfield(); G.noCards = true; }
  get outside() { return G.faults.filter(f => !f.done && f.view === 'all' && !(f instanceof Latch)); }
  get power() { const R = RULE; return Math.max(.1, R.power[this.done] - (this.done ? 0 : R.rot * this.t) - R.loose * this.outside.length); }
  get wake() { return this.done > 2 ? R0() : RULE.wake + RULE.lag + .5; } // 从点爬升到真往上走，几秒
  get firing() { return Math.max(1, Math.round(9 * this.power)); }
  works(k) { return !this.film && ORDER.indexOf(k) < this.firing; }
  get ready() { return this.live && !this.dead && this.done < 4 && !this.outside.length && !this.film && G.sim.x < GATE; }
  get asks() { return this.ready || this.dead; }
  get found() { return this.told.seal ? [] : [{ who: 'partner', text: '钢楔上有渡鸦的印，缺一个角。', mood: 'alert', on: () => this.tell('seal') }]; }
  env(e) { if (!this.live) e.hold = true; if (this.dead) { e.power = 0; e.sag = RULE.sag * (this.light ? .5 : 1); if (this.light) e.power = this.light.hit / 9; return; } e.power = this.power; e.hot *= this.done ? 1 : 1.3; }

  // 左手点了键。停着机的时候：爬升是合回去点火，滑翔是接着停。最后一次点火要等它点着，键先歇着
  lever(on) {
    if (this.end) { this.end.act(on); return true; } if (!this.dead) return false; if (this.light) return true; this.want = on; if (on) { G.go('open', .5); A.creak(); if (this.job) this.job.shut = true; this.inside = false; } return true;
  }
  // 拉开机匣，桨停了
  stall() { G.gearsIn = false; this.dead = true; this.want = false; this.re = 1; this.stops++; this.inside = false; G.sim.set(false); G.hud.hold(false); A.pull(); A.creak(); A.dead(); G.shake = 14; G.mute = 2.4; G.fog.clear(); G.hud.sayT = 0; }
  // 点着了，机头抬起来。外头总有一处被这一下震松
  catch() { this.dead = this.want = false; this.climbUntil=this.t+2; this.re = 1; this.inside = false; if (this.job) this.job.shut = true; if (this.light) { this.light = null; } G.revive(); const s = G.sim; s.set(true); s.lag = RULE.lag; if (!G.hud.held) G.hud.hold(true); if (G.view !== 'all' || G.cur) G.go('all', .7); G.hud.sayT = 0; this.lap = this.done > 3 ? 3 : .9; }
  loosen() { const f = worse([1, 2, 3, 6, 7, 8]) || worse(); if (f) this.yell(this.stops > 1 ? CRY[f.constructor.name] : '这一下把外头震松了！', 'panic', () => !f.done); }

  step(gd) {
    const s = G.sim, R = RULE; this.shuts(); this.low = this.dead ? this.done > 3 ? '都修好了，点火！' : '点爬升，快点火！' : '要撞山了，点爬升！'; if (this.end?.complete) { G.win(); return; } if (this.film || this.stop || !this.live || s.still > 0 && !this.dead || G.rv) return; this.t += gd; this.grace = Math.max(0, this.grace - gd); G.goal = this.done < 4 ? `修好 ${this.done}/4` : '飞到跑道';
    if ((this.hangT -= gd) <= 0) { this.hangT = .15; this.hang = s.hang({ late: this.dead && this.want ? this.wake * (1 - this.re) : this.wake, power: Math.max(.2, this.power), sag: R.sag }); }
    if (this.dead) this.fix(gd); else if (this.done === 0) { this.rattle(gd); if ((this.wear += gd / R.wear) >= 1) { G.failText = '钢楔把曲轴顶断了'; A.burst(); G.lose(); return; } if (this.wear > .55 && !this.cried) { this.cried = 1; this.yell('再不停机，曲轴要断了！', 'panic', () => !this.done && !this.dead, true); } }
    if (this.lap > 0 && (this.lap -= gd) <= 0 && s.x < GATE - 120) this.loosen(); G.failText = this.dead ? '停机太久，没能拉起来' : this.fail;
  }
  // 曲轴每转一圈，药瓶跟着撞一下
  rattle(gd) { if ((this.knock += gd / BEAT) < 1) return; this.knock -= 1; A.clink(); A.knock?.(.5 + .5 * this.wear); G.shake = Math.max(G.shake, 4 + 5 * this.wear); G.hud.buzz(8); }
  // 停着机：机匣开合、一件接一件修
  fix(gd) {
    const j=this.job;
    if (this.light) {
      this.re=Math.max(this.re,.5);
      if (this.light.done) this.catch();
      return;
    }
    if (this.want) {
      this.re=Math.min(1,this.re+gd/RULE.wake);
      if (this.done>3) {
        if (this.re<.42) return;
        this.re=.5;
        this.light=G.add(new Relight());
        if (this.first('sparkDemo')) {
          G.hud.sayT=0;
          G.hud.call([{text:'最后六下得咱们敲。拿扳手，两圈一合就敲一下。',img:'assets/engine/relight.svg'}],()=>{
            this.tell('sparkDemo');
            if (this.light) G.hud.flash(IW,'ask');
          });
        } else if (!G.hard) G.hud.flash(IW,'ask');
        return;
      }
      if (this.re>.55 && G.view!=='all') G.go('all',.6);
      if (this.re>=1) this.catch();
      return;
    }
    this.re=Math.max(0,this.re-gd/.9);
    if (this.re<=.35 && !this.inside) {
      this.inside=true;
      G.go('crank',.55);
    }
    if (this.re > 0 || this.done > 3) return; if (!j) { this.job = G.add(JOBS[this.done]()); return; } if (j.done) { this.grades.push(j.qs.at(-1) || 2); this.job = null; this.done++; if (this.done === 1) this.restoreSeal(); A.click(1); }
  }
  shuts() { if (this.latch) { this.latch.shut = !this.ready; if (this.latch.done) this.latch = null; } else if (this.live && !this.dead && this.done < 4 && !this.film) this.latch = G.add(new Latch()); if (this.job && !this.job.done) this.job.shut = !(this.dead && !this.want && this.re <= 0); }

  // 停着机只催一样：再不点火就来不及了。正在合回去、正在敲火花，就不催了
  urge(s) { if (this.film) return null; if (!this.dead) return super.urge(s); if (this.want || this.light || G.rv) return null; return this.done > 3 || this.hang <= 2 ? 'up' : null; }
  tick(gd, dt) {
    if (this.end) { this.press = this.end.press; this.easy = 0; G.act = this.end.dial; G.sim.haste = 1; return; }
    super.tick(gd, dt);
    if (this.dead) {
      G.act.line = null;
      G.act.modeText='停机中';
      G.act.advice = this.press ? this.done > 3 ? '修好了' : '快点火' : '';
      if(this.want || this.light) G.act.busy=this.light ? '等敲击' : '点火中';
    } else if (G.sim.up && this.t < this.climbUntil) {
      // 自动复飞的两秒让玩家看清飞机抬头。普通爬升和降落照常响应。
      G.act.busy='正爬升';
      G.act.advice='';
      G.act.want=false;
    }
  }
  open(s) { s.U.haste = this.done < 4 ? 1.8 : 3; return !this.dead && this.done > 0 && super.open(s); }
  event() { if (!this.dead && this.outside.length < 2) super.event(); }
  meter() { return this.end ? this.end.meter() : super.meter(); }
  // 头一回蹭到树梢，借这一颠弹起来，正停着机也顺势点着；再碰就是真撞了
  touch() {
    const s = G.sim; if (this.grace > 0) { s.alt = s.ground(s.x) + 6; s.vs = Math.max(s.vs, 4); return true; } if (this.saved) return false; this.saved = 1; this.grace = 2.6; if (this.light && !this.light.done) this.light.finish(); if (this.dead) this.catch();
    s.alt = s.ground(s.x) + RULE.save; s.vs = 9; A.burst(); A.clang(1); G.shake = 24; G.flash = .5; G.hud.buzz([60, 40, 90]); for (let i = 0; i < 22; i++) G.fx.smoke(V(rnd(-4, 4), rnd(-4.6, -3.4), rnd(.6, 1.6)), 1, .5, { a: .5, vx: rnd(-1, 1), vy: rnd(1.4, 3.6), s1: rnd(1, 2), life: rnd(.8, 1.5) }); if (!s.up) this.yell('蹭到树梢了，点爬升！', 'panic', () => this.grace > 0 && !s.up, true); return true;
  }

  // ---- 流程 ----
  *run() {
    const s = G.sim, first = !this.told.s4; this.t0 = 0;
    if (first) { this.tell('s4'); yield* this.show(new Cut({ make: makeRattle, dur: 5.2, lines: [[0, '', ''], [2.5, '阿岚', '听见了？有东西卡在里面。']], cues: [[.5, () => A.zap()], ...[1, 2, 3, 4, 5, 6, 7].map(i => [i * BEAT, () => { A.clink(); A.clang(.18); }])] })); }
    yield .7; this.live = true; this.yell('停机修一会儿，就得点火爬高。没修完，下回接着来。', 'alert', () => !this.dead && !this.done); yield .8;
    if (this.first('latch')) { yield () => this.stops || this.latch && !this.latch.shut && !G.cur; if (!this.stops) yield* this.hand(this.latch, GR, '选抓钳，拉开机匣，桨就停了。'); this.tell('latch'); } // 自己先拉开过的，不再教
    yield () => this.stops; if (this.first('wake')) { yield () => !this.dead || !this.want && this.hang <= 4 && !G.cur || this.hang <= 2; if (this.dead && !this.want && this.done < 4) yield* this.relearn(); }
    yield () => this.done > 3 && !this.dead; this.look.rain = .14; this.look.warm = .75; this.yell('全修好了，找跑道！', 'joy'); if (s.x < 1300) { yield () => s.x > 1240 && !this.outside.length && !G.cur || s.x > 1400; if (s.x < 1560) this.loosen(); }
    yield () => false;
  }
  // 头一回停着机往下掉：停住时间教一下，点了就放行。手上正拧着的不打断
  *relearn() { this.tell('wake'); if (G.cur) return; G.hud.sayT = 0; G.hud.lesson({ text: '快贴山了，点「爬升」合回去点火。', target: true, done: () => false }); yield () => this.want || !this.dead || !G.hud.les; G.hud.les = null; }
  land() {
    if (!this.done) { G.failText = '钢楔把曲轴顶断了'; A.burst(); G.lose(); return; } // 卡着钢楔落不了地
    G.cancel(); G.words = []; G.hud.sayT = 0; if (this.latch) { this.latch.done = this.latch.dead = true; this.latch.shut = true; this.latch = null; } for (const f of this.outside) f.shut = true; this.rough = 4 - this.done; this.film = new Valley({ sag: RULE.limp * this.rough + .3 * this.outside.length });
  }

  margin() { const f = this.film; return clamp(.36 * clamp(1 - (this.stops - 2) / 4) + .36 * clamp(1 - ((f?.off ?? 60) - 4) / 50) + .28 * clamp(G.sim.low / 34) - .16 * this.saved - .12 * (f ? f.laps + f.bounced : 0) - .14 * (this.rough || 0)); }
  gradeFlight(r) { const f = this.film, cap = this.rough > 1 ? 'C' : this.rough ? 'B' : f.laps || f.bounced || this.saved ? 'A' : '', O = 'SABC'; if (cap && O.indexOf(r.rank) < O.indexOf(cap)) r.rank = cap; r.text = `停机 ${this.stops} 次，落点偏 ${f.off} 米${this.rough ? `，还有 ${this.rough} 件没修` : ''}`; r.score = G.score = Math.round(15000 * r.v + 1000 * clamp(1 - f.off / 40)); }

  // ---- 画面 ----
  map() { const s = G.sim, U = s.U; return { restart: this.dead && !this.light ? { at: this.want ? 0 : this.hang, t: this.want ? this.wake * (1 - this.re) : this.wake, climb: (U.climb[0] + (U.climb[1] - U.climb[0]) * Math.sqrt(this.power)) * .8 } : null }; }
  draw3(dt) {
    if (!this.film && this.live && !this.dead && G.sim.x >= GATE && !G.over && !G.rv) this.land();
    // 机匣开合全跟着 re 走，随时能反着来
    const e = G.e, r = this.re, o = Math.max(this.dead ? 1 - sm(.45, .8, r) : 0, this.ajar), on = clamp((r - .8) / .2); e.open = damp(e.open, o, 16, dt); e.gearOut = damp(e.gearOut, this.dead ? 1 - sm(0, .5, r) : 0, 14, dt); for (const b of e.bolts) { const k = this.dead ? on : this.ajar ? 0 : 1; b.visible = k > .01; b.position.z = b.userData.z + .42 * (1 - k); }
    const F = G.flame, t = G.now; F.show(true); for (const k of ALL) { const c = e.cyls[k], L = this.dead ? !!this.light?.live.has(k) : this.works(k), g = this.glow[k] = damp(this.glow[k], L ? 1 : 0, L ? 9 : 5, dt); c.keep = .6 * g; c.dim = .8 * (1 - g); F.a[k].set(g * .85, .8 * (1 - g), -1, c.beat || 0); F.b[k].set(0, 0, 0, 0); } F.step(dt, G.near, 0);
  }
  draw(p) {
    if (this.film) return; const g = p.g; if (this.live && !G.over && !G.rv && !G.hud.calling) { if (this.dead && !this.light && !this.want && this.done < 4 && this.re < .5) this.clock(g); else if (this.latch && !this.latch.shut && !G.cur && G.view === 'all' && !this.press) this.handle(g); }
  }
  // 检修把手：四个角的框，旁边写现在拉开能停几秒
  handle(g) {
    const s = G.scr(this.latch.hole()), n = this.hang, ok = n >= 4, r = (G.h < 330 ? 17 : 21) + Math.sin(G.now * 4), c = ok ? '#9df06a' : '#ff9a72'; for (const [w, q] of [[6, 'rgba(8,16,14,.85)'], [2.8, c]]) { g.lineWidth = w; g.strokeStyle = q; g.beginPath(); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(s.x + a * r, s.y + b * r * .45); g.lineTo(s.x + a * r, s.y + b * r); g.lineTo(s.x + a * r * .45, s.y + b * r); } g.stroke(); }
    this.tag(g, s.x + r + 52, s.y, n < 1 ? G.sim.up ? '正在爬高' : '先点爬升' : `能停 ${n >= 24 ? '20 多' : n} 秒`, c);
  }
  // 停着机：还能停几秒，写在左手那个键上头
  clock(g) { const b = G.hud.box.solid[5], n = Math.max(0, this.hang), hot = n <= 3; if (!b || G.hud.pals && G.hud.sayT > 0 && !G.hud.left) return; this.tag(g, Math.max(b.l + 50, (b.l + b.r) / 2), b.t - 16, `还能停 ${n >= 24 ? '20 多' : n} 秒`, hot ? '#ff8f6a' : '#ffd98a'); }
  tag(g, x, y, text, c) { g.save(); g.font = '800 14px "Noto Sans SC","PingFang SC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(text).width + 18; g.fillStyle = 'rgba(8,18,20,.90)'; g.beginPath(); g.roundRect(x - w / 2, y - 12, w, 24, 5); g.fill(); g.fillStyle = c; g.fillText(text, x, y + .5); g.restore(); }

  restoreSeal() { if (this.oldRing) { G.parts.ring = this.oldRing; G.parts.ring.visible = false; this.oldRing = null; } disposePart(this.wedge); this.wedge = null; }
  dispose() { super.dispose(); this.restoreSeal(); }
}
const R0 = () => .42 * RULE.wake + RULE.spark; // 最后一次点火：合回一半，再敲六下
