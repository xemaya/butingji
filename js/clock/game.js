// 航海钟。时间、判定和摆轮都取自 sim.turn。镜头只负责把工作点送到手指让开的地方。
import { V, TAU, clamp, lerp, sm } from '../kit.js';
import {RUN_IN} from './harbour.js';
import { S as A } from './audio.js';
import { L } from './layout.js';
import { Sim, WARN } from './sim.js';
import { trips, mission } from './mission.js';
import { episode } from '../episode.js';
import { grip, flat, size, close, PUMP } from './bite.js';
import { XR, PU } from './tools.js';
import { wire, fits, begin, offer, takePart, givePart, shots, far, lit } from '../chain.js';
import { why } from '../hud.js';

const TN = Math.tan(Math.PI / 10);
export const G = {
  state: 'menu',
  hard: false,
  paused: false,
  sim: new Sim(),
  faults: [],
  now: 0,
  turn: 0,
  w: 1,
  h: 1,
  held: null,
  spray: false,
  weld: null,
  swing: 0,
  vp: { x: 0, y: 0 },
  cur: null,
  fl: 1,
  bk: null,
  ct: 1,
  cd: 1,
  get tool() {
    return this.hud.tool;
  },
  get towing() {
    if(this.sim.nav.tug?.final)return this.sim.nav.tug;
    return this.faults.find(f=>f.key==='Catch'&&f.kind) || (this.rv?.seal?{kind:'seal'}:null);
  },
  get aligning() {
    const g=this.sim.nav.gate;
    return !!g && g.kind!=='fleet' && !g.open && !grip.t;
  },
  get scan() {
    return this.faults.find(f => f.blind && !f.done);
  },
  get scanning() {
    return !!this.scan && this.tool === XR && !this.cur;
  },
  get bit() {
    return grip.t;
  },
  get fz() {
    return this.hud.touch ? 1.3 : 1;
  },
  get offer() {
    return offer();
  },
  get doses() {
    return shots.n;
  },
  get aid() {
    return shots.aid;
  },
  get air() {
    return this.fog.air;
  },
  get airy() {
    return !this.scanning&&!this.towing&&!this.sim.nav.fleet&&this.fog.ready();
  },
  get dist() {
    return this.now_?.d || 5;
  },
  get near() {
    return this.cur ? this.ct : 0;
  },
  pace() {
    return this.sim.pace;
  },
  scr(v) {
    const p = v.clone().project(this.cam),
      d = -v.clone().applyMatrix4(this.cam.matrixWorldInverse).z;
    return { x: ((p.x + 1) / 2) * this.w, y: ((1 - p.y) / 2) * this.h, d, k: this.h / 2 / TN / d };
  },
  wld(x, y, d) {
    const q = V((x / this.w) * 2 - 1, 1 - (y / this.h) * 2, 0.5)
      .unproject(this.cam)
      .sub(this.cam.position)
      .normalize();
    return q.multiplyScalar(d / q.dot(V(0, 0, -1).applyQuaternion(this.cam.quaternion))).add(this.cam.position);
  },
  fit(B, at, w, h, n = V(0, 0.08, 1)) {
    const k = Math.min((B.r - B.l) / 2 / w, (B.b - B.t) / 2 / h);
    return { at, n, d: this.h / 2 / TN / k, x: (B.l + B.r) / 2, y: (B.t + B.b) / 2 };
  },
  shot() {
    const w = this.w,
      h = this.h;
    if (this.state === 'menu')
      return this.fit(
        { l: w * 0.49, r: w * 0.97, t: h * 0.095, b: h * 0.9 },
        V(0.02, 0, 0.29),
        3.39,
        1.49,
        V(0.24 + 0.05 * Math.sin(this.now * 0.3), 0.24, 1)
      );
    if (this.cur) return close(this.cur);
    if(this.state==='play'&&this.sim.nav.fleet)
      return this.fit({l:w*.15,r:w*.85,t:42,b:h-32},V(0,-.12,-.45),3.08,2.1,V(.09,.82,1));
    if(this.state==='play'&&this.sim.nav.tug?.final)
      return this.fit({l:w*.14,r:w*.86,t:46,b:h-20},V(0,.21,-1.9),2.94,1.5,V(.01,.36,1));
    if(this.state==='play'&&this.towing)
      return this.fit({l:w*.14,r:w*.86,t:42,b:this.hud.box.solid[3].t},V(0,.13,.55),2.41,1.15,V(.02,.19,1));
    if (this.scanning) {
      const H = this.hud.box.solid[3].t;
      const mid = H * 0.52;
      return this.fit({ l: w * 0.226, r: w * 0.774, t: mid - H * 0.28, b: mid + H * 0.28 }, V(0, 0, 0.43), 1.36, 0.56, V(0, 0, 1));
    }
    const top = this.hud.box.solid[1].b,
      foot = this.hud.box.solid[3].t;
    return this.fit({ l: w * 0.08, r: w * 0.92, t: top - 3, b: foot + 1 }, V(0, 0, 0.37), ...L.half, V(0.038, 0.13, 1));
  },
  go(seconds) {
    this.from = this.now_;
    this.ct = 0;
    this.cd = seconds;
  },
  camera(dt) {
    const c = this.cam,
      T = this.shot(),
      a = (this.ct < 1 && this.from) || T;
    this.ct = Math.min(1, this.ct + dt / this.cd);
    const k = sm(0, 1, this.ct),
      s = (this.now_ = { at: a.at.clone().lerp(T.at, k), n: a.n.clone().lerp(T.n, k) });
    for (const q of ['d', 'x', 'y']) s[q] = lerp(a[q], T[q], k);
    c.aspect = this.w / this.h;
    c.position.copy(s.at).addScaledVector(s.n.clone().normalize(), s.d);
    c.lookAt(s.at);
    c.setViewOffset(this.w, this.h, this.w / 2 - s.x, this.h / 2 - s.y, this.w, this.h);
    c.updateMatrixWorld();
  },

  clean() {
    this.arriving=false;
    this.hud.clearHelm();
    this.free();
    this.cur = null;
    this.hud.cancel();
    this.fog.clear();
    this.fx.a.length = 0;
    this.fx.flush();
    for (const f of this.faults) if (f.mesh) f.split(null);
    this.body.reset();
    A.quiet();
  },
  start(hard) {
    this.clean();
    const part = episode('clock');
    this.hud.start(hard);
    this.hud.deckOnly(false);
    Object.assign(this, {
      state: 'play',
      hard: !!hard,
      paused: false,
      episode: part,
      epilogue: this.hud.currentScene?.ending || '',
      objective: trips[part].aim,
      instruction: '',
      sim: new Sim(hard, Math.floor(Math.random() * 0x100000000), part),
      assigned: 0,
      progress: 0,
      faults: [],
      cur: null,
      combo: 0,
      maxC: 0,
      score: 0,
      res: null,
      tally: [0, 0, 0, 0, 0],
      qs: [],
      end: 0,
      time: 0,
      wait: null,
      run: mission(),
      leave: 0,
      fl: 1,
      bk: null,
      steer: false,
      wind: 0,
      silent: false,
      finale: false,
      over: false,
      made: 0,
      leg: 0,
      turn: 0,
      notice: 8,
      closeCall: false,
      spin: 0,
      kick: 0,
      a0: null,
      got: null,
      tip: null,
      rv: null,
      fire: false,
      spray: 0,
      held: null,
      weld: null,
      view: 'all',
    });
    shots.start(V(...L.oil), 2);
    this.go(1.05);
  },
  menu() {
    this.clean();
    this.hud.stop();
    Object.assign(this, {
      state: 'menu',
      paused: false,
      faults: [],
      cur: null,
      wind: 0,
      silent: false,
      sim: new Sim(),
      got: null,
      rv: null,
      over: false,
    });
    this.go(1.05);
  },
  add(f) {
    if (!f.fallout) this.assigned++;
    this.faults.push(f);
    f.born?.();
    if (f.blind) {
      if (this.tool === XR) this.go(0.4);
      else if (!this.hard) this.hud.flash(XR, 'ask');
    }
    return f;
  },
  win() {
    this.finishScene('win');
    const s = this.sim,
      weight = this.qs.reduce((n, a) => n + a[1], 0) || 1;
    const quality = this.qs.reduce((n, [q, w]) => n + [0, 0.35, 0.65, 0.88, 1][q] * w, 0) / weight;
    const safety = clamp(s.low / (s.capacity * (this.hard ? .21 : .33))),
      pace = trips[this.episode].pace,
      tempo = clamp((pace - this.time) / (pace * .26));
    const control = clamp(1 - .11 * s.scuffs - .054 * s.misses - .16 * s.nav.stats.spills);
    const v = 0.63 * quality + 0.14 * safety + 0.1 * tempo + 0.13 * control;
    const cuts = [0.94, 0.801, 0.638];
    this.score += Math.round(this.sim.v) * 5;
    this.res = {
      rank: v >= cuts[0] ? 'S' : v >= cuts[1] ? 'A' : v >= cuts[2] ? 'B' : 'C',
      score: this.score,
      low: this.sim.low,
      note: why(
        this.qs,
        v,
        0.63,
        cuts,
        '最近离礁 ' + Math.round(this.sim.low) + ' 米',
        s.nav.stats.spills ? '先抽干积水，保住右轴' : s.misses ? '等圈合拢再敲' : s.scuffs ? '跟着箭头转向' : '换工具再快一点'
      ),
      time: this.time,
      maxC: this.maxC,
      tally: this.tally,
    };
    A.win();
  },
  finishScene(how) {
    this.hud.clearHelm();
    this.free();
    this.cur = null;
    this.state = how;
    this.over = true;
    this.got = null;
    this.rv = null;
    this.go(0.9);
    // 领航的判分已锁定。进港、汽笛和跳过按钮都只改变片尾时长。
    this.arriving=how==='win' && this.episode===4 && !this.hud.log.reduced;
    this.end=this.arriving ? RUN_IN : how==='win' ? (this.episode===3?.56:1.25) : 1.5;
    this.horns=0;
    this.fog.clear();
    A.quiet();
    this.hud.over();
  },
  aim(f) {
    if (this.cur === f && !this.leave) return;
    this.free();
    this.bk = null;
    this.cur = f;
    this.leave = 0;
    this.go(0.32);
  },
  press(f, x, y) {
    if (f.done) return false;
    this.vp = { x, y };
    if (f.down(x, y) === false || f.done) return false;
    this.held = f;
    return true;
  },
  drag(f, x, y) {
    this.vp = { x, y };
    if (this.held === f && !f.done) f.move(x, y);
  },
  lift(f) {
    const active = this.held === f;
    this.held = this.weld = null;
    this.spray = 0;
    if (active) f.up();
  },
  drop(sec) {
    this.held = this.weld = null;
    this.spray = 0;
    if (grip.on) grip.broke(sec ?? (grip.mode === 'trace' ? 0.48 : 0.25));
  },
  free() {
    grip.free();
    this.held = this.weld = null;
    this.spray = 0;
    this.leave = 0;
  },
  pick() {
    A.sel();
    if (this.scan && !this.cur) this.go(0.36);
  },
  suck(v) {
    A.suck(v);
  },
  yell(text, mood = 'alert') {
    this.hud.say(text, mood, 'partner');
  },
  say(text, mood = 'alert') {
    this.hud.say(text, mood);
  },
  rate(q, at, o = {}) {
    const w = o.w || 1;
    this.qs.push([q, w]);
    this.made++;
    this.tally[q]++;
    this.combo = q >= 3 ? this.combo + 1 : 0;
    this.maxC = Math.max(this.maxC, this.combo);
    this.score += Math.floor([0, 40, 120, 240, 400][q] * w * (1 + Math.min(10, this.combo) * 0.08));
    this.sim.repair(q);
    A.rate(q, this.combo);
    this.score += this.hud.pop(() => this.scr(at), q, this.combo);
  },
  note(text, at, col = 1) {
    this.hud.note(() => this.scr(at), text, col);
  },
  gain(f) {
    return (f.load * (1 - 0.4 * f.p) + Math.max(0, f.drift * this.sim.delta) * 14) / f.fix;
  },
  first() {
    return this.cur && !this.cur.done
      ? this.cur
      : this.faults.reduce((a, f) => (f.done || f.blind ? a : !a || this.gain(f) > this.gain(a) ? f : a), null);
  },
  beat(from) {
    const n = Math.floor(this.turn * 2);
    if (this.silent || Math.floor(from * 2) === n) return;
    const high = !(n % 2),
      echo = this.scan?.key === 'Ring' && !high;
    // 灯塔的第三拍故意留空。灯光、声音和可命中的拍点同源。
    // 摆轮走快时只听隔拍的低响；不要在该留空的那拍又给出敲击信号。
    const sound=grip.t?.halfTime?n%4===1:!this.sim.nav.light||(high&&(n/2)%3!==2);
    if(sound)A.tick(high,this.sim.err,echo);
    if (
      this.steer &&
      this.sim.err >= WARN &&
      this.notice < 0 &&
      !this.sim.dir &&
      !this.scanning &&
      !this.hud.les &&
      this.hud.sayT <= 0
    ) {
      this.notice = 9;
      this.yell('要碰礁了，往虚线那边打舵！', 'panic');
    }
  },
  reveal(seal = false) {
    this.hud.clearHelm();
    const o = seal ? this.body.receipt : this.body.award;
    const from = seal ? this.body.seal.getWorldPosition(V()) : this.body.Ring.getWorldPosition(V());
    this.objective = seal ? '核对铅封' : '查验铜箍';
    this.silent = !seal;
    this.lastTurn = this.turn;
    this.hud.pops = [];
    A.quiet();
    A.clearWater();
    this.rv = { from, seal, o, t: 0 };
    o.visible = true;
  },
  revealFrame(dt) {
    const r = this.rv,
      o = r.o;
    r.t += dt*(r.seal?1.48:1);
    if(r.seal&&r.t>.36)this.hud.pops.length=0;
    const a = sm(0, 0.93, r.t),
      z = r.end ? sm(r.end, r.end + 0.45, r.t) : 0;
    const d = 1.44;
    o.position.lerpVectors(r.from, this.wld(this.w * 0.5, this.h * lerp(0.42, -0.43, z), d), a);
    o.quaternion.copy(this.cam.quaternion);
    o.rotateX(-0.14 + 0.085 * Math.sin(r.t * 2));
    o.rotateY((1 - a) * TAU - 0.12);
    o.scale.setScalar(lerp(1, (2 * d * TN * 0.29) / 0.153, a));
    if (r.t > 1.2 && !r.said) {
      r.said = true;
      // 证物已经举到眼前，不用停下来再点一遍对话。
      if(r.seal){
        this.yell('看这枚鸦印。十七号，渡鸦的泊位！','joy');
        r.end=r.t+.81;
        return;
      }
      const memory='pilotRing';
      if (this.ui.told[memory]) {
        r.end = r.t;
        return;
      }
      this.ui.tell(memory);
      const text = '又是十七号！渡鸦拿这道铜箍卡住了我的钟。';
      this.hud.call([{ who: 'partner', text, mood: 'alert' }], () => {
        r.end = r.t;
      });
    }
    if (z >= 1) {
      o.visible = false;
      this.rv = null;
      this.hud.cancel();
    }
  },
  step(dt) {
    this.now += dt;
    this.camera(dt);
    this.fire = lit();
    this.spray = 0;
    if (this.state !== 'play') {
      this.turn += dt * (this.state === 'lost' ? 0.04 : 1);
      if(this.arriving && this.end>.1 && this.horns<3 && RUN_IN-this.end>1.22+1.72*this.horns){
        A.salute(this.horns++);
      }
      if (this.state !== 'menu' && this.end > 0 && (this.end -= dt) <= 0) this.ui.result();
      return;
    }
    const s = this.sim,
      h = this.hud;
    if (this.rv) {
      this.revealFrame(dt);
      return;
    }
    if (h.calling || h.frozen) {
      this.turn += dt;
      s.turn = this.turn;
      return;
    }
    if (s.lesson) {
      const turn = s.turn;
      s.step(dt, []);
      this.turn = s.turn;
      this.beat(turn);
      return;
    }
    const gd = dt,
      stilled = shots.still > 0;
    // 应急针保住船距，工具切换、领航和下一项任务仍能衔接。
    {
      if(!stilled)this.time += gd;
      this.notice -= gd;
      while (!this.wait || this.wait(gd)) {
        const r = this.run.next();
        if (r.done || this.state !== 'play') return;
        if (typeof r.value === 'number') {
          let t = r.value;
          this.wait = d => (t -= d) <= 0;
        } else this.wait = r.value;
        if (h.calling || h.les || s.lesson) return;
      }
    }
    for (const f of this.faults) f.upd(shots.lag(f, gd));
    this.faults = this.faults.filter(f => !f.dead);
    // 额外盐蚀只增加维修量，不能反向减少已完成的主任务。
    const unfinished = this.faults.reduce((n, f) => n + (f.done || f.fallout ? 0 : 1 - (f.st + f.p) / f.steps.length), 0);
    const share = this.episode === 4 ? .84 : 1;
    const done = share * (this.assigned - unfinished) / trips[this.episode].jobs + (1 - share) * s.nav.escorted;
    this.progress = Math.max(this.progress, Math.min(.999, done));
    const t = this.turn,
      scuffs = s.scuffs;
    s.step(gd, this.faults, this.finale ? 1.13 : 1, stilled);
    const gate = s.nav.gate;
    if(gate&&s.nav.fleet){
      const leg=s.nav.fleet.ships;
      this.instruction=gate.open?['守住绿线，让船跟上','窄口要贴紧中线','沿绿线走完两道弯'][leg]:
        gate.bend!=null?'换边，带它过第二道弯':'让船驶入两盏灯之间';
    }
    if (gate && !s.nav.fleet) {
      const pull = gate.kind === 'line' ? '拉开挂钩' : '取下铅封';
      this.objective = gate.open ? pull : '对准两标';
    }
    shots.step(gd);
    this.turn = s.turn;
    this.beat(t);
    if (s.v <= 0) {
      this.finishScene('lost');
      A.fail();
      return;
    }
    this.bitten(dt);
    this.mist(dt, stilled);
    const f = this.held;
    if (f && !f.done && grip.touch) f.hold(gd, this.vp.x, this.vp.y, dt);
    if (s.scuffs > scuffs) {
      A.rocks();
      this.combo = 0;
      h.buzz([35, 38, 35]);
      this.yell('蹭到底了！往虚线靠！', 'panic');
    }
    if (!this.closeCall && s.v < s.capacity * 0.23) {
      this.closeCall = true;
      A.rocks();
      this.yell('船头就是礁，别偏了！', 'panic');
    }
    if (!this.hard && !grip.t && this.offer && !this.got && !this.ui.told.part) {
      this.ui.tell('part');
      this.say('用抓钳接右边的新轴。');
    }
    const hush = this.scanning ? 0.16 : this.silent ? 0.055 : 1;
    A.loop('wind', (0.16 + 0.1 * Math.sin(this.time * 1.2) + 0.25 * s.err) * hush);
    A.loop('hum', (0.39 + 0.13 * Math.sin(this.time * 0.9)) * hush);
    A.loop('spray', this.spray ? 1 : 0);
    A.loop('weld', this.weld ? 1 : 0);
    this.body.seams.step(stilled ? 0 : gd);
  },
  mist(dt, stilled) {
    const F = this.fog,
      s = this.sim;
    const hot = s.err > 0.73;
    F.step(
      stilled ? 0 : dt,
      hot && !this.scanning && !this.towing && !s.nav.fleet,
      this.faults.filter(f => !f.done && !f.blind && !f.x)
    );
    F.pull(dt, !this.scanning);
    if (this.held && this.tool === PU) {
      const p = this.scr(this.held.a());
      F.wipe(p.x, p.y, dt);
    }
    if (F.thick(this.first()) && !this.hard && this.hud.sayT <= 0 && !this.cur) this.say('水雾挡住了，用气压枪往右下拉。');
  },
  bitten(dt) {
    this.hud.step(dt);
    this.kick = Math.max(0, this.kick - dt * 7);
    const a = grip.t && grip.mode === 'turn' ? grip.ang : null;
    if (a != null && this.a0 != null) {
      const d = a - this.a0;
      this.spin += d - TAU * Math.round(d / TAU);
    }
    this.a0 = a;
    if (this.fl < 1 && grip.t && (this.fl = Math.min(1, this.fl + dt / 0.155)) >= 1) {
      grip.t.bt = this.now;
      A.bite();
      this.hud.buzz(16);
    }
    if (this.bk && (this.bk.t += dt) > 0.42) this.bk = null;
    const f = this.cur;
    if (f?.done && !this.leave) {
      this.free();
      this.leave = f.aid ? 0.17 : 0.31;
      if (f.aid) shots.again();
    }
    if (this.leave && (this.leave -= dt) <= 0) {
      this.leave = 0;
      this.cur = null;
      this.go(0.38);
    }
    if (grip.t && !fits(grip.t)) this.free();
  },
  find(x, y) {
    let hit = null,
      best = 1e8;
    if(this.sim.nav.fleet)return null;
    const list = shots.open(this.tool) && !this.cur && !this.towing ? [...this.faults, shots.aid] : this.faults;
    for (const f of list) {
      if (f.done || f.blind || (this.cur && this.cur !== f)) continue;
      const s = this.scr(f.a());
      let d = far(f, x, y);
      if (d > Math.max(grip.t ? 38 : this.hud.REACH, size(f) * s.k + 20)) continue;
      if (fits(f)) d -= 12;
      if (d < best) {
        best = d;
        hit = f;
      }
    }
    return hit;
  },
  host: {
    live: () => G.state === 'play' && !G.paused && !G.hud.calling && !G.rv,
    ready: () => G.ct >= 0.76 && !G.leave && !G.hud.les && !G.hud.calling && !G.rv && !G.sim.lesson && !G.aligning,
    need: f => f.need(),
    near: f => G.cur === f,
    close: f => G.aim(f),
    find: (x, y) => (G.airy ? null : G.find(x, y)),
    bite(f) {
      G.aim(f);
      if (f.want && G.got !== f.want) {
        G.got = null;
        return;
      }
      begin(f);
      G.fl = 0;
      G.bk = null;
    },
    wrong(f, k) {
      if (k < 0) return;
      G.bk = { f, t: 0 };
      A.wrong();
      if (G.hard) G.sim.v = Math.max(1, G.sim.v - 4);
    },
    loose(stay) {
      G.free();
      if (!stay) G.host.home();
    },
    home() {
      if (G.cur) {
        G.cur = null;
        G.go(0.38);
      }
    },
    see(f) {
      if (!f || G.hud.les || (f.blind ? grip.t : !G.hud.canInspect(f))) return;
      if (f.blind) {
        G.hud.flash(XR, 'ask');
        if (G.tool === XR) G.go(0.32);
        return;
      }
      G.aim(f);
    },
    at(x, y) {
      if (G.airy) {
        const f = G.find(x, y);
        if (f) {
          G.hud.hit(f);
          return true;
        }
      }
      return false;
    },
    dial() {
      G.free();
      G.host.home();
    },
    steer(dir, cancel = false) {
      if (dir && (!G.steer || !G.host.live())) return;
      if (G.sim.dir === dir) return;
      G.sim.steer(dir, cancel);
      if (cancel || !G.host.live()) return;
      if (dir) G.hud.buzz(9);
      A.helm(!!dir);
    },
    take: takePart,
    give: givePart,
    picked: () => G.pick(),
    repick: k => {
      if (k === XR && G.scan) G.pick();
    },
    hold(on) {
      G.paused = on;
      if (on) {
        G.hud.clearHelm();
        A.quiet();
      }
    },
    sound: m => A.setMute(m),
    voice: (s, m, who) => who !== 'partner' && A.voice(s, m),
    again: () => G.start(G.hard),
    quit: () => G.ui.quit(),
  },
};
wire(G, A, {
  grip,
  size,
  flat,
  pump: PUMP,
  seams: () => G.body.seams,
  knock() {
    G.spin += 1.2;
    G.kick = 1;
    G.hud.buzz([12, 18, 26]);
  },
  shot() {
    G.hud.buzz([22, 26, 26]);
    G.hud.say('这五秒不会撞礁，手别停。', 'alert');
  },
});
