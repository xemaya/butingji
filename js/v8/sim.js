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
  leak: 0, blockage: 0, oilLeak: false, belt: false, jammedFan: false, exhaust: false, shorted: false, liveWire:false,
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
      worstFrom:0, worstAt:0, retreat:0, peak:0, lossLabel:'',
      d: 0, s: 0, lap: 0, t: 0, vs: 0, bend: 0, left: 0, slow: false,
      cut: 0, thr: 1, rpm: .16, T: .44, oil: 1, sump: 1, coolant: 1,
      pow: 1, boils: 0, ev: null, slows: 0, coastTime:0, eased: 0, red: 0, still: 0,
      finished: false, broken: false, stopped: false, serviced: false, pitTime: 0,
      callPit: false, pitArrival: 0, towIn: null, release: null,
      minimum: 0, leadSide: 0, passes: 0, lastPass: 0, lastLapTime: 0, fastest: 0,
      hotSeconds: 0, oilStress: 0, leakLoss: 0, beltStress: 0, fanStress: 0, exhaustStress: 0, limitedFor: 0, missed: 0, arc: 0, strain: 0, rollerSet:false, slackTime:0, pulse: 0,
      trappedAir:0, starved:false, venting:false, bled:0, bledAt:-10, slip:0, slideTime:0,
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
  // 人看到提示、松开维修手再按到踏板要半秒。提示随本车到弯口的时间出现。
  get exitSoon() { const t=this.next; return t<0 && t>=-.56 && !this.oilTurn; }
  // 第三场的缸盖漏油有长尾：修好裂缝，油底壳里的存量仍会变少。
  get oilRisk() { return this.race.id===3 && this.sump<.78; }
  // 第一场泥坑后、第三场末圈各有一个湿弯。松开油门时轮胎才会重新咬地。
  // 只读自己的路程和油门，跑在前面不会让同一片积水变得更滑。
  get wetAt(){
    if(this.race.id===1 && this.lap===1)return CORNERS[1];
    if((this.race.id===1 && this.lap===2) || (this.race.id===3 && this.lap===3))return CORNERS[2];
    return null;
  }
  get wetTurn(){
    const c=this.wetAt;
    return !!c && this.s>=c.a-62 && this.s<c.b-28;
  }
  // 换好内管和水泵皮带后，高转下的气泡会挡住循环。低转排空气再给油。
  // 延迟到水泵开始受力的路段，控温做得好就能很快排完。
  primePump(){
    if(this.race.id===2)this.trappedAir=Math.max(this.trappedAir,.60+.40*this.T);
  }
  gripAndFlow(dt,e){
    const onWater=this.wetTurn && this.bend>.45;
    this.slip=clamp(this.slip+dt*(onWater && this.thr > .72 ? .65 : -1.4));
    if(this.slip>.2)this.slideTime+=dt;
    if(!this.trappedAir||e.belt||e.leak>0||this.stopped)return;
    // 第二次在末圈第一个弯里积气，两次都能借弯道减速。
    const releaseAt=this.bled===0 ? LAP+670 : 2*LAP+650;
    if(!this.venting && this.distance >= releaseAt)this.venting=true;
    if(!this.venting)return;
    if(this.thr<.32)this.trappedAir=Math.max(0,this.trappedAir-dt*(this.hard?.26:.32));
    if(!this.trappedAir){this.venting=false;this.bled++;this.bledAt=this.t;}
  }
  get oilTurn() {
    return this.oilRisk && CORNERS.some(c=>c.left && this.s >= c.a-85 && this.s<c.b-18);
  }
  // 断带停泵、风扇卡住和排气管漏火都会造成局部积热。每项按持续负荷计量。
  // 三处的余量独立，修好哪一件就解除那一路。不同赛段没有额外罚时。
  get coolingLoad() { return Math.max(this.beltStress / 8, this.fanStress / 9, this.exhaustStress / 12); }
  get restriction() { return ease((this.coolingLoad - 1) / .7); }
  get hotPart() {
    if (this.coolingLoad === 0) return '';
    if (this.coolingLoad === this.exhaustStress / 12) return '排气管';
    return this.beltStress / 8 >= this.fanStress / 9 ? '皮带' : '风扇';
  }
  buffer(seconds) {
    this.still=seconds;
    if (this.race.id===3) { this.sump=1; this.oil=1; }
  }
  // 十七号的冲刺从它自己的末圈开始，无论它当时领先还是落后。
  get sprint() { return (this.race.id===5||this.race.id===2) && this.other>=this.total-LAP; }
  get loaded() { return this.race.id===5 || this.race.pit && this.serviced; }
  get gearCeiling(){return this.race.id===2 ? this.bled<2 ? 60 : 65 : 73;}
  get bendVisible(){return CORNERS.some(c=>this.s>=c.a-115 && this.s<c.b);}
  get waterJet() { return !this.stopped && (this.race.id===2 || this.race.id===5) && this.thr>.72 && this.still<=0 && this.pulse<1.05; }
  get progress() { return this.distance / this.total; }
  get pitAt() { return PIT + (this.callPit ? 0 : LAP); }
  get remaining() { return Math.max(0, this.total - this.distance); }
  get canCall() { return this.race.pit && !this.callPit && this.distance >= 1730 && this.distance < PIT - 375; }
  enter() { if (this.canCall) this.callPit = true; }
  restart() {
    if (!this.stopped) return;
    this.serviced = true; this.stopped = false;
    this.release = { at:this.distance, d:this.d, t:this.t };
    this.slow = false; this.thr = 1; this.gear = gearFor(this.speed); this.rpm = .18;
  }
  ease(e) { return !(this.stopped || e.stuck || this.cut > 0 || this.finished); }
  set(slow) { if (slow && !this.slow) this.slows++; this.slow = !!slow; }
  engine(dt, e) {
    if (this.stopped) {
      this.thr = this.rpm = 0; this.T = Math.max(.25, this.T - dt * .016);
      this.pitTime += dt; return;
    }
    if (e.stuck) this.slow = false;
    if (this.slow) {
      this.eased += dt;
      if(!this.bend && this.next>1.3 && this.T<.63) this.coastTime+=dt;
    }
    if (this.T > WARN) this.red += dt;
    this.cut = Math.max(0, this.cut - dt);
    // 第二场弹簧脱落，踏板卡在中段。既不能松油降温，也不能在直道全力冲。
    const pedal = this.cut > 0 || this.slow ? 0 : e.stuck && this.race.id===2 ? .65 : 1;
    this.thr += (pedal - this.thr) * (1 - Math.exp(-dt * 7));
    this.gripAndFlow(dt,e);
    const frozen = this.still > 0;
    this.still = Math.max(0, this.still - dt);
    const flow = clamp(this.speed / 65);
    const load = (.15 + .85 * this.thr) * (1 - .28 * this.bend);
    if (!e.belt) this.beltStress = 0;
    if (!e.jammedFan) this.fanStress = 0;
    if (!e.exhaust) this.exhaustStress = 0;
    if (!frozen) {
      if (e.belt) this.beltStress += dt * load;
      if (e.jammedFan) this.fanStress += dt * load;
      if (e.exhaust) this.exhaustStress += dt * load;
    }
    const restriction = this.restriction;
    if (restriction > .05) this.limitedFor += dt;
    const power = (1 - Math.min(7, (e.cut ? 4 : 0) + e.dead) / 8) * e.pow;
    this.pow = power * (1 - .43 * restriction) * (1 - .48 * ease((this.T - WARN) / .2)) * (1 - .35 * ease((.55 - this.oil) / .45));
    // 应急缓冲暂缓恶化，车轮、对手和赛道仍然运行，不改写距离。
    if (frozen) { this.T = Math.max(.25, this.T - (this.slow ? .08 : 0) * dt); return; }
    const lost = dt * e.leak * (.45 + .55 * this.thr);
    this.leakLoss += lost;
    this.coolant = clamp(this.coolant - lost, .15, 1);
    const generated = .053 * this.race.heat * (this.hard ? 1.04 : 1) * load * e.hot * (e.cut ? .6 : 1);
    const flowRate = this.venting ? 1-.87*this.trappedAir : 1;
    const radiator = (.034 + .018 * flow) * e.cool * (.32 + .68 * this.coolant) * flowRate;
    const lift = (this.race.id===1 ? .105 : .085) * (1 - this.thr) * (.38 + .62 * e.cool) * clamp((this.T - .25) * 3);
    this.T = Math.max(.25, this.T + dt * (generated - this.T * radiator - lift));
    if (e.oilLeak && this.race.id===3)
      this.sump=Math.max(.22, this.sump-dt*(.024+.05*this.thr));
    const slosh = this.left * ease((.93-this.sump)/.33) * (.22+.63*this.thr);
    const pressure = 1 - Math.max(e.blockage * (.47 + .49 * this.thr), slosh);
    this.oil += (pressure * (e.oilLeak ? .61 : 1) - this.oil) * (1 - Math.exp(-dt * 2.8));
    this.oilStress = Math.max(0, this.oilStress + dt * (this.oil < .43 ? .35 + .65 * this.thr : -.018));
    this.hotSeconds += this.T > .86 ? dt * this.thr : 0;
    this.missed = e.shorted ? this.missed + dt * load : 0;
    // 绝缘碳化沿线束蔓延。松油的降温速度比全油门传播快；先拔掉断线也能隔开。
    this.arc = !e.liveWire ? 0 : clamp(this.arc + dt*(this.thr>.65 ? 1/(this.hard?4.4:5.6) : -.55));
    this.pulse = (this.pulse + dt) % 3.25;
    // 张紧轮首次受载。低档起步的皮带线速低，进入直道才持续拉紧。
    // 在高张力下收油片刻，弹簧把轮子压回槽内。抢先处理就不必反复对付同一次故障。
    if (this.loaded && !e.belt && !this.rollerSet) {
      const pull=clamp((this.speed-20)/35,.25,1) * (1-.65*this.bend);
      if (this.thr>.75) {
        this.strain=clamp(this.strain+dt*pull/(this.hard?11:12.5));
        this.slackTime=0;
      } else {
        if(this.strain>=.50 || this.slackTime>0)this.slackTime+=dt;
        this.strain=clamp(this.strain-dt*.32);
        if(this.slackTime>=.72) {this.rollerSet=true;this.strain=0;}
      }
    } else {
      if(this.loaded && e.belt)this.rollerSet=true;
      this.strain=this.slackTime=0;
    }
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
    // 减速可以在弯里整备。直道上一直收油，车速必定低于渡鸦的巡航速度。
    // 水位过低时泵开始吸空。减速泄压不会补回已经漏掉的水，补液才会恢复动力。
    this.starved=this.race.id===2 && this.bled>0 && this.coolant<.72 && e.leak===0;
    const rawTop = 73 * (.42 + .58 * p) - lift * 19 - e.drag;
    // 水箱漏过，车队先锁住六挡。两次排气都做完，车手才能在末圈挂上六挡。
    const top = Math.min(rawTop, this.starved ? 36 : this.race.id===2 && e.stuck ? 46 : this.gearCeiling);
    const turn = 1 - .17 * (1 - p) - .17*this.slip;
    let target = roadSpeed(this.s, top, turn);
    if (this.cut > 0) target = 18;
    // 04 渡鸦不停。维修车接驳时只有发动机熄火，车轮与道路仍在动。
    // 两车分别看自己面前的路，牵引车有独立限速和加速度，不读取领先距离。
    const pit=this.race.pit&&!this.serviced&&!this.stopped;
    // 第二场对手把增压留给自己的最后一圈。只读对手的里程，绝不根据玩家的领先米数追平。
    const surge=this.race.id===2?.071:.03;
    const pace = (this.hard ? this.race.hardPace : this.race.pace) + (this.sprint ? surge : 0);
    // 十七号在沸点先保轮胎，直道依旧能超过一路减速的车。
    const cornerPace=this.race.id===2 ? (this.hard?.985:.971) : this.race.id===5?1.029:1.011;
    const rv=roadSpeed(this.other%LAP,73*pace,cornerPace);
    const u=advance(this.rivalSpeed,rv,(7.6-.041*this.rivalSpeed)*(this.other<260?1.075:pace),dt);
    const accel=(7.6-.041*this.speed)*p*(1-.45*lift);
    // 收油与断油时车轮得不到正扭矩。即使出弯、温度回落或装回零件，
    // 也不能为了贴到新的速度上限自己补油。牵引时动力来自前车。
    const coasting=this.slow || this.cut>0;
    const rolling=Math.max(0,this.speed-(.09+.61*(1-this.bend))*dt);
    const v=this.stopped ? advance(this.speed,roadSpeed(this.s,57,.975),5,dt)
      : coasting ? Math.min(rolling,advance(this.speed,target,0,dt))
      : advance(this.speed,target,accel,dt);
    const dx=(v+this.speed)*.5*dt, dy=(u+this.rivalSpeed)*.5*dt;
    // 同一帧内先过线的一辆裁定比赛；另一辆也只走到那个时刻。
    const fraction = Math.min(1, dx > 0 ? this.remaining / dx : 1, dy > 0 ? (this.total - this.other) / dy : 1);
    this.t += dt * fraction;
    this.distance += dx * fraction; this.other += dy * fraction;
    this.d = this.distance - this.other;
    // 记下同一趟最大的失距和发生时刻。计分、动力和对手逻辑都不读取这份记录。
    if(this.d>this.peak)this.peak=this.d;
    if(this.peak-this.d>this.retreat){
      this.retreat=this.peak-this.d;this.worstFrom=this.peak;this.worstAt=this.t;
      const problem=this.cut>0?'过热断油':this.slip>.25?'弯里打滑':this.starved?'冷却液不足':this.venting?'水泵进气':e.belt?'水泵皮带断裂':this.oil<.43?'油压过低':e.jammedFan?'风扇卡住':e.exhaust?'排气管漏火':e.dead?'气缸缺火':this.slow&&this.bend<.25?'直道减速':'';
      if(problem || this.retreat<1)this.lossLabel=problem;
    }
    this.speed = mix(this.speed, v, fraction); this.rivalSpeed = mix(this.rivalSpeed, u, fraction);
    this.maxSpeed = Math.max(this.maxSpeed, this.speed);
    this.minimum = Math.min(this.minimum, this.d);
    if (pit && this.distance>=this.pitAt) {
      this.stopped=true; this.rpm=this.thr=0;
      this.pitArrival=this.t; this.towIn={at:this.distance,d:this.d,t:this.t};
    }
    if (this.stopped && this.distance>=this.total) this.missedStart=true;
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
