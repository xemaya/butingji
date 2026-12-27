// 两台车各自积分，所有路段含维修区都按米定位。每局重试复用相同的赛道和渡鸦驾驶策略。
import { raceById } from './races.js';
export const D0 = 100, WARN = .8, LAP = 2700;
export const CORNERS = [
  { a: 560, b: 820, speed: 39, left: true },
  { a: 1320, b: 1590, speed: 34, left: false },
  { a: 2160, b: 2510, speed: 44, left: true },
];
export const PIT = 2530;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const mix = (a, b, x) => a + (b - a) * x;
const ease = x => (x = clamp(x), x * x * (3 - 2 * x));
export const blank = () => ({
  dead: 0, cut: false, cool: 1, hot: 1, pow: 1, drag: 0, stuck: false,
  leak: 0, blockage: 0, oilLeak: false, belt: false, shorted: false,
});
function roadSpeed(m, straight, turn) {
  // 入弯前按刹车距离收速。出弯的恢复取决于能送到车轮的动力。
  for (const c of CORNERS) {
    const x = c.a - m;
    if (m >= c.b || x > 320) continue;
    const limit = c.speed * turn;
    return x <= 0 ? limit : Math.min(straight, Math.sqrt(limit * limit + 20 * x));
  }
  return straight;
}
function advance(v, target, accel, dt) {
  return v + clamp(target - v, -12 * dt, accel * dt);
}
const gearFor = v => v < 14 ? 1 : v < 25 ? 2 : v < 37 ? 3 : v < 49 ? 4 : v < 62 ? 5 : 6;
const revLimit = [0, 15, 26, 38, 50, 63, 77];

export class Sim {
  constructor(hard, id = 1) {
    this.race = raceById(id,hard);
    this.accumulator = 0;
    Object.assign(this, {
      hard: !!hard, total: LAP * this.race.laps,
      distance: 0, other: 0, speed: 0, rivalSpeed: 0, maxSpeed: 0, gear: 1,
      d: 0, s: 0, lap: 0, t: 0, vs: 0, bend: 0, left: 0, slow: false,
      cut: 0, thr: 1, rpm: .16, T: .44, oil: 1, sump: 1, coolant: 1,
      pow: 1, boils: 0, ev: null, slows: 0, eased: 0, red: 0, still: 0,
      finished: false, broken: false, stopped: false, serviced: false, pitTime: 0,
      callPit: false, rivalServiced: false, rivalWait: 0, pitArrival: 0,
      minimum: 0, leadSide: 0, passes: 0, lastPass: 0, lastLapTime: 0, fastest: 0,
      hotSeconds: 0, oilStress: 0, leakLoss: 0, beltStress: 0, missed: 0,
    });
  }
  clone() { return Object.assign(Object.create(Sim.prototype), this); }
  get next() {
    for (const c of CORNERS) {
      if (this.s < c.a) return (c.a - this.s) / Math.max(10, this.speed);
      if (this.s < c.b) return -(c.b - this.s) / Math.max(10, this.speed);
    }
    return (LAP - this.s + CORNERS[0].a) / Math.max(10, this.speed);
  }
  // 第三场的缸盖漏油有长尾：修好裂缝，油底壳里的存量仍会变少。
  get oilRisk() { return this.race.id===3 && this.sump<.78; }
  get oilTurn() {
    return this.oilRisk && CORNERS.some(c=>c.left && this.s >= c.a-130 && this.s<c.b);
  }
  buffer(seconds) {
    this.still=seconds;
    if (this.race.id===3) { this.sump=1; this.oil=1; }
  }
  get progress() { return this.distance / this.total; }
  get pitAt() { return PIT + (this.callPit ? 0 : LAP); }
  get remaining() { return Math.max(0, this.total - this.distance); }
  get canCall() { return this.race.pit && !this.callPit && this.distance >= 1730 && this.distance < PIT - 375; }
  enter() { if (this.canCall) this.callPit = true; }
  restart() {
    if (!this.stopped) return;
    this.serviced = true; this.stopped = false;
    this.slow = false; this.thr = 1; this.gear = 1; this.rpm = .18;
  }
  ease(e) { return !(this.stopped || e.stuck || this.cut > 0 || this.finished); }
  set(slow) { if (slow && !this.slow) this.slows++; this.slow = !!slow; }
  engine(dt, e) {
    if (this.stopped) {
      this.thr = this.rpm = 0; this.T = Math.max(.25, this.T - dt * .016);
      this.pitTime += dt; return;
    }
    if (e.stuck) this.slow = false;
    if (this.slow) this.eased += dt;
    if (this.T > WARN) this.red += dt;
    this.cut = Math.max(0, this.cut - dt);
    this.thr += ((this.cut > 0 || this.slow ? 0 : 1) - this.thr) * (1 - Math.exp(-dt * 7));
    const frozen = this.still > 0;
    this.still = Math.max(0, this.still - dt);
    const flow = clamp(this.speed / 65);
    const power = (1 - Math.min(7, (e.cut ? 4 : 0) + e.dead) / 8) * e.pow;
    this.pow = power * (1 - .48 * ease((this.T - WARN) / .2)) * (1 - .35 * ease((.55 - this.oil) / .45));
    // 应急缓冲暂缓恶化，车轮、对手和赛道仍然运行，不改写距离。
    if (frozen) { this.T = Math.max(.25, this.T - (this.slow ? .08 : 0) * dt); return; }
    const lost = dt * e.leak * (.45 + .55 * this.thr);
    this.leakLoss += lost;
    this.coolant = clamp(this.coolant - lost, .15, 1);
    const load = (.15 + .85 * this.thr) * (1 - .28 * this.bend);
    const generated = .053 * this.race.heat * (this.hard ? 1.04 : 1) * load * e.hot * (e.cut ? .6 : 1);
    const radiator = (.034 + .018 * flow) * e.cool * (.32 + .68 * this.coolant);
    const lift = .085 * (1 - this.thr) * (.38 + .62 * e.cool) * clamp((this.T - .25) * 3);
    this.T = Math.max(.25, this.T + dt * (generated - this.T * radiator - lift));
    if (e.oilLeak && this.race.id===3)
      this.sump=Math.max(.22, this.sump-dt*(.024+.05*this.thr));
    const slosh = this.left * ease((.93-this.sump)/.33) * (.22+.63*this.thr);
    const pressure = 1 - Math.max(e.blockage * (.47 + .49 * this.thr), slosh);
    this.oil += (pressure * (e.oilLeak ? .61 : 1) - this.oil) * (1 - Math.exp(-dt * 2.8));
    this.oilStress = Math.max(0, this.oilStress + dt * (this.oil < .43 ? .35 + .65 * this.thr : -.018));
    this.hotSeconds += this.T > .86 ? dt * this.thr : 0;
    this.beltStress += e.belt ? dt * load : 0;
    this.missed = e.shorted ? this.missed + dt * load : 0;
    if (this.T >= 1) {
      this.T = .82; this.cut = this.hard ? 3.6 : 2.45; this.ev = 'boil';
      if (++this.boils >= 3) this.finished = this.broken = true;
    }
  }
  step(dt, e = blank()) {
    this.ev = null;
    if (this.finished || !(dt > 0) || !Number.isFinite(dt)) return;
    // 帧率只影响每帧补算几步，不改变动力或对手的刹车点。暂停、剧情由外层冻结。
    const tick = 1/60;
    this.accumulator += dt;
    while (this.accumulator + 1e-10 >= tick && !this.finished) {
      this.accumulator -= tick;
      this.integrate(tick, e);
    }
  }
  integrate(dt, e) {
    const c = CORNERS.find(k => this.s >= k.a - 25 && this.s <= k.b + 25);
    this.bend = c ? ease((this.s - c.a + 25) / 50) * ease((c.b + 25 - this.s) / 50) : 0;
    this.left = c?.left ? this.bend : 0;
    this.engine(dt, e);
    if (this.finished) return;
    const p = this.pow, lift = 1 - this.thr;
    const top = 73 * (.48 + .52 * p) - lift * 6.6 - e.drag;
    const turn = 1 - .17 * (1 - p) - lift * .018;
    let target = roadSpeed(this.s, top, turn);
    if (this.cut > 0) target = 18;
    const pit = this.race.pit && !this.serviced;
    if (pit) target = Math.min(target, Math.sqrt(20 * Math.max(0, this.pitAt - this.distance)));
    const pace = this.race.pace + (this.hard ? .013 : 0);
    const rivalPit = this.race.pit && !this.rivalServiced;
    let rv = roadSpeed(this.other % LAP, 73 * pace, 1.011 + (this.race.id === 5 ? .018 : 0));
    if (rivalPit) rv = Math.min(rv, Math.sqrt(20 * Math.max(0, PIT - this.other)));
    const v = this.stopped ? 0 : advance(this.speed, target, (7.6 - .041 * this.speed) * p * (1 - .45 * lift), dt);
    const u = this.rivalWait > 0 ? 0 : advance(this.rivalSpeed, rv, (7.6 - .041 * this.rivalSpeed) * (this.other < 260 ? 1.075 : pace), dt);
    let dx = (v + this.speed) * .5 * dt, dy = (u + this.rivalSpeed) * .5 * dt;
    if (pit) dx = Math.min(dx, this.pitAt - this.distance);
    if (rivalPit) dy = Math.min(dy, PIT - this.other);
    // 同一帧内先过线的一辆裁定比赛；另一辆也只走到那个时刻。
    const fraction = Math.min(1, dx > 0 ? this.remaining / dx : 1, dy > 0 ? (this.total - this.other) / dy : 1);
    this.t += dt * fraction;
    this.distance += dx * fraction; this.other += dy * fraction;
    this.d = this.distance - this.other;
    this.speed = mix(this.speed, v, fraction); this.rivalSpeed = mix(this.rivalSpeed, u, fraction);
    this.maxSpeed = Math.max(this.maxSpeed, this.speed);
    this.minimum = Math.min(this.minimum, this.d);
    if (pit && !this.stopped && this.distance >= this.pitAt) {
      this.stopped = true; this.speed = this.rpm = this.thr = 0; this.pitArrival = this.t;
    }
    if (rivalPit && this.other >= PIT) {
      this.rivalSpeed = 0;
      if (!this.rivalWait) this.rivalWait = this.hard ? 32 : 35.5;
      else if ((this.rivalWait -= dt) <= 0) { this.rivalWait = 0; this.rivalServiced = true; }
    }
    this.vs = this.speed - this.rivalSpeed; this.gear = gearFor(this.speed);
    if (!this.stopped) this.rpm = mix(this.rpm, clamp(.15 + .83 * this.speed / revLimit[this.gear] - lift * .19, .15, 1), 1 - Math.exp(-dt * 8));
    this.s = this.distance % LAP;
    const lap = Math.floor(this.distance / LAP);
    if (this.lap !== lap) {
      const time = this.t - this.lastLapTime;
      this.fastest = this.fastest ? Math.min(this.fastest, time) : time;
      this.lastLapTime = this.t; this.lap = lap;
    }
    if (Math.abs(this.d) > 1.5 && Math.sign(this.d) !== this.leadSide) {
      if (this.leadSide) {
        this.lastPass = this.t;
        if (this.d > 0) this.passes++;
      }
      this.leadSide = Math.sign(this.d);
    }
    this.finished = fraction < 1 || this.distance >= this.total || this.other >= this.total;
  }
}

// 给故障优先级预测用。每次从真实状态复制，禁止把推演写回比赛。
export function ahead(sim, e, H = 16, dt = .25) {
  const s = sim.clone(), d = s.d, boils = s.boils;
  s.still = 0; s.slow = false;
  let boil = null;
  for (let t = 0; t < H && !s.finished; t += dt) {
    s.step(dt, e);
    if (s.ev === 'boil' && boil == null) boil = t + dt;
  }
  return { loss: d - s.d + 45 * (s.boils - boils) + 24 * Math.max(0, s.T - .6) + 16 * (1 - s.oil), boil };
}
