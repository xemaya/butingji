// 两台车各自积分，所有路段含维修区都按米定位。每局重试复用相同的赛道和渡鸦驾驶策略。
import { raceById } from './races.js';
export const D0 = 100, WARN = .8, LAP = 2700;
export const CORNERS = [
  { a: 560, b: 820, speed: 39, left: true },
  { a: 1320, b: 1590, speed: 34, left: false },
  { a: 2160, b: 2510, speed: 44, left: true },
];
// 决赛跑场内短道：一圈 1500 米，一个左弯一个右弯。前三场是同一条长道。
export const SHORT = 1500, SHORT_CORNERS = [{ a: 430, b: 640, speed: 41, left: true }, { a: 1060, b: 1290, speed: 38, left: false }];
export const course = id => id === 4 ? { lap: SHORT, corners: SHORT_CORNERS } : { lap: LAP, corners: CORNERS };
export const PIT = 2530, CHAIN = 92; // 送链条的车几秒赶到
export const LANES = [4]; // 哪几场能换线、借风。两车一起开关，右下的键和提示也跟着走。要恢复前三场，把场次号加进来就行
export const RESERVE = 18; // 拖车的储备动力能撑几秒。第二圈另带一块电池，重新算，用完 4 秒内从 52.5 掉到 43.5，tools/v8.test.mjs 核对
export const CARLEN = 5, TOW = 4, DRAFT = 60; // 车身长，借风能多跑多少（米每秒），尾流拖多远
// 十七号冒烟重刹让出内线：水温低于 COOL 时换线切进去，GAP 秒里弯速多 INSIDE、出弯多 PUSH 米每秒
export const COOL = .74, GAP = 6, INSIDE = .20, PUSH = 5, SMOKE = .94, WIDE = .86; // SMOKE 是它自己慢多少；WIDE 是油门卡死时进弯推头，弯速剩多少
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const mix = (a, b, x) => a + (b - a) * x;
const ease = x => (x = clamp(x), x * x * (3 - 2 * x));
export const blank = () => ({
  dead: 0, cut: false, cool: 1, hot: 1, pow: 1, drag: 0, stuck: false,
  leak: 0, blockage: 0, oilLeak: false, belt: false, jammedFan: false, exhaust: false, shorted: false, liveWire:false,
});
function roadSpeed(m, straight, turn, road) {
  // 入弯前按刹车距离收速。出弯的恢复取决于能送到车轮的动力。
  for (const c of road.corners) {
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
      hard: !!hard, road: course(id), total: course(id).lap * this.race.laps,
      distance: 0, other: 0, speed: 0, rivalSpeed: 0, maxSpeed: 0, gear: 1,
      d: 0, s: 0, lap: 0, t: 0, vs: 0, bend: 0, left: 0, slow: false,
      cut: 0, thr: 1, rpm: .16, T: .44, oil: 1, sump: 1, coolant: 1,
      pow: 1, boils: 0, ev: null, slows: 0, coastTime:0, eased: 0, red: 0, still: 0,
      finished: false, broken: false, stopped: false, serviced: false, pitTime: 0,
      valve: false, chain: false, hook: false, hookT: 0, visits: 0, quiet: 0, towIn: null, release: null,
      minimum: 0, leadSide: 0, passes: 0, lastPass: 0, lastLapTime: 0, fastest: 0,
      hotSeconds: 0, oilStress: 0, leakLoss: 0, beltStress: 0, fanStress: 0, exhaustStress: 0, limitedFor: 0, missed: 0, arc: 0, strain: 0, rollerSet:false, slackTime:0, pulse: 0,
      wear:0, film:0, grit:0, rgrit:0, rclean:0, line:1, rline:0, lineAt:-9, rlineAt:-9, tow:0, rtow:0, rheat:0, gap:0, gaps:0, dived:-1, blocked:false, lines:0, flips:0, flippedAt:-20, losses:{}, spell:null,
    });
  }
  clone() { return Object.assign(Object.create(Sim.prototype), this); }
  // 离下一个弯几秒；已经在弯里是负的
  get next() {
    for (const c of this.road.corners) {
      if (this.s < c.a) return (c.a - this.s) / Math.max(10, this.speed);
      if (this.s < c.b) return -(c.b - this.s) / Math.max(10, this.speed);
    }
    return (this.road.lap - this.s + this.road.corners[0].a) / Math.max(10, this.speed);
  }
  // 弯前、弯中、出弯只在这里判断一次。地图、按钮和台词都读同一个答案，不会各说各话。
  get phase() {
    const s=this.s;
    for (const c of this.road.corners) {
      if (s>=c.a && s<c.b-60) return 'corner';
      if (s>=c.b-60 && s<c.b+55) return 'exit';
      if (s<c.a && c.a-s < Math.max(70,this.speed*2.6)) return 'approach';
    }
    return 'straight';
  }
  get corner() { return this.road.corners.find(c=>this.s<c.b) || this.road.corners[0]; }
  // 按现在的水路和水量，一直踩着油门还能撑几秒才开锅。按钮外圈画的就是它。
  hold(e) {
    if (this.stopped || this.cut>0) return 0;
    const g=.053*this.race.heat*(this.hard?1.04:1)*e.hot*(e.cut?.6:1);
    const r=(.034+.018*.9)*e.cool*(.32+.68*this.coolant), top=g/r;
    return top<=1.002 ? 60 : Math.min(60,Math.log(Math.max(1,(top-this.T)/(top-1)))/r);
  }
  // 第二场的缸盖漏油有长尾：修好裂缝，油底壳里的存量仍会变少。
  get oilRisk() { return this.race.id===2 && this.sump<.78; }
  get oilTurn() {
    return this.oilRisk && this.road.corners.some(c=>c.left && this.s >= c.a-85 && this.s<c.b-18);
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
    if (this.race.id===2) { this.sump=1; this.oil=1; }
  }
  // 十七号的冲刺从它自己的末圈开始，无论它当时领先还是落后。
  get sprint() { return this.race.id===4 && this.other>=this.total-this.road.lap; }
  get loaded() { return this.race.id===4 || this.race.pit && this.valve && !this.chain; }
  // 水箱裂口只在给油时往外喷。收油或断油，水压落下去，才焊得上。
  get waterJet() { return !this.stopped && !this.finished && this.thr>.30 && this.still<=0; }
  get progress() { return this.distance / this.total; }
  get pitAt() { return this.towIn && (this.stopped || this.t-this.release?.t<3) ? this.towIn.at+300 : Math.min(1,this.lap)*this.road.lap+PIT; }
  get remaining() { return Math.max(0, this.total - this.distance); }
  // ---- 移动维修站 ----
  // 送链条的车按自己的钟点来，跟谁领先没有关系。
  get delivery() { return clamp(this.t/CHAIN); }
  get chainHere() { return this.t>=CHAIN; }
  // 前两圈的左弯前后能约拖车。只有约过、再减速，拖车才挂得上；光减速永远不会误进站。
  get zone() {
    return !!this.race.pit && !this.stopped && !this.finished && this.lap<2 && this.s>=1650 && this.s<2640 &&
      (!this.valve || !this.chain && this.chainHere);
  }
  // 拖车还能使劲几秒
  get battery(){return this.towIn?.at>=this.road.lap?26:RESERVE;}
  get reserve() { return this.stopped ? Math.max(0,this.battery-(this.t-(this.towIn?.t??this.t))) : 0; }
  book() { if (!this.zone) return false; this.hook=!this.hook; this.hookT=0; return true; }
  restart() {
    if (!this.stopped) return;
    this.serviced = this.valve && this.chain; this.stopped = false; this.hook = false;
    this.release = { at:this.distance, d:this.d, t:this.t };
    this.slow = false; this.thr = 1; this.gear = gearFor(this.speed); this.rpm = .18;
  }
  ease(e) { return !(this.stopped || e.stuck || this.cut > 0 || this.finished); }
  set(slow) {
    if (!!slow===this.slow) return;
    if (slow) this.slows++;
    this.slow = !!slow; this.flippedAt=this.t; this.flips++;
  }
  // 赛后只说一件最亏的事。同一个原因连着算，中间好了就另起一段。
  blame(e,p) {
    const why=this.cut>0?'过热断油':this.stopped?'挂着拖车检修':this.oil<.43?'油压过低':this.blocked?'堵在十七号车尾':e.dead?'少一缸跑':
      this.slow&&this.bend<.25?'直道上减速':e.jammedFan?'风扇卡住':this.restriction>.2?'散热受限':'';
    let q=this.spell;
    if (!q || q.why!==why) q=this.spell=why?{why,from:this.d,at:this.t,lost:0}:null;
    if (!q) return;
    q.lost=Math.max(q.lost,q.from-this.d);
    if (q.lost>(this.losses.lost||0)) this.losses=q;
  }
  // ---- 走线 ----
  // 两条线，两辆车同一套规则：同线跟在 4–32 米后面能借风，跑得快一点，也热一点；同线顶到车尾就过不去，得换到旁边那条。
  // 旁边并排有车时换不过去。十七号只看自己前面多远、自己有多热，不看比分。
  get near() { return this.wide && !this.stopped && !this.finished && this.t>3 && Math.abs(this.d)<DRAFT; }
  get wide() { return LANES.includes(this.race.id); }
  get roomy() { return Math.abs(this.d)>CARLEN; }
  swap() {
    if (!this.near || !this.roomy || this.t-this.lineAt<.9) return false;
    this.line=1-this.line; this.lineAt=this.t; this.lines++;
    if (this.dive && this.T<COOL) { this.gap=GAP; this.gaps++; this.dived=Math.floor(this.other/this.road.lap); }
    return true;
  }
  lanes(dt) {
    if (!this.wide) return; // 两车各走各的线，不借风也不堵车
    const open=(1-ease(this.bend*2)), same=this.line===this.rline, d=this.d;
    const pull=g=>same && !this.stopped && g>CARLEN-.2 && g<DRAFT ? open*Math.min(1,(DRAFT-g)/25) : 0;
    this.tow+=(pull(-d)-this.tow)*(1-Math.exp(-dt*3)); this.rtow+=(pull(d)-this.rtow)*(1-Math.exp(-dt*3));
    this.rheat=clamp(this.rheat+dt*(this.rtow>.3?this.rtow/7:-1/6),0,1);
    if (this.t<3 || this.t-this.rlineAt<2 || !this.roomy || this.stopped) return;
    const to=l=>{this.rline=l;this.rlineAt=this.t;};
    if (d>0 && same && (d<9 || this.rheat>=1)) to(1-this.line);
    else if (d>10 && d<45 && this.t-this.rlineAt>5 && !same && this.rheat<.15 && open>.8) to(this.line);
  }
  // 十七号第二圈和末圈进右弯前刹得特别狠，胎先冒烟。写在它自己的路书里，跟谁领先无关。
  get smoking() {
    if (this.race.id!==4) return false;
    const lap=Math.floor(this.other/this.road.lap), s=this.other%this.road.lap, c=this.road.corners[1];
    return (lap===1 || lap===this.race.laps-1) && s>c.a-280 && s<c.b;
  }
  // 一次重刹只让出一次内线
  get dive() { return this.smoking && this.dived!==Math.floor(this.other/this.road.lap); }
  // 贴着前车跑，热气和碎胶会往水箱里钻。两辆车一样，塞满了就得清。
  rubber(dt) {
    if (this.race.id!==4) return;
    this.grit=clamp(this.grit+dt*(this.tow>.35?this.tow/7.5:-.05));
    if (this.grit>=1) { this.grit=0; this.ev='grit'; }
    if (this.rgrit>=1) { if ((this.rclean+=dt)>6) this.rgrit=this.rclean=0; }
    else this.rgrit=clamp(this.rgrit+dt*(this.rtow>.35?this.rtow/7.5:-.05));
  }
  engine(dt, e) {
    if (this.stopped) {
      this.thr = this.rpm = 0; this.T = Math.max(.25, this.T - dt * .016);
      this.pitTime += dt; return;
    }
    this.quiet = Math.max(0, this.quiet - dt);
    if (e.stuck) this.slow = false;
    if (this.slow) {
      this.eased += dt;
      if(!this.bend && this.next>1.3 && this.T<.63) this.coastTime+=dt;
    }
    if (this.T > WARN) this.red += dt;
    this.cut = Math.max(0, this.cut - dt);
    const pedal = this.cut > 0 || this.slow ? 0 : 1;
    this.thr += (pedal - this.thr) * (1 - Math.exp(-dt * 7));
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
    const radiator = (.034 + .018 * flow) * e.cool * (1 - .36 * this.tow) * (.32 + .68 * this.coolant);
    const lift = (this.race.id===1 ? .105 : .085) * (1 - this.thr) * (.38 + .62 * e.cool) * clamp((this.T - .25) * 3);
    this.T = Math.max(.25, this.T + dt * (generated - this.T * radiator - lift));
    if (e.oilLeak && this.race.id===2)
      this.sump=Math.max(.22, this.sump-dt*(.024+.05*this.thr));
    const slosh = this.left * ease((.93-this.sump)/.33) * (.22+.63*this.thr);
    const pressure = 1 - Math.max(e.blockage * (.47 + .49 * this.thr), slosh, e.starve||0);
    this.oil += (pressure * (e.oilLeak ? .61 : 1) - this.oil) * (1 - Math.exp(-dt * 2.8));
    // 左弯断油，轴承就磨。给着油磨得快，收着油磨得慢。先上过一层油的，先磨掉那层油。
    if (this.race.id===2) {
      let k=dt*this.left*e.blockage*(.05+.24*this.thr);
      const save=Math.min(this.film,k); this.film-=save; k-=save;
      const n=Math.floor(this.wear); this.wear=Math.min(3,this.wear+k);
      if (Math.floor(this.wear)>n) { this.ev='wear'; this.worn=true; }
      if (this.wear>=3) this.finished=this.broken=this.seized=true;
    }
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
        if(this.slackTime>=.72) {this.rollerSet=this.race.id!==3;this.strain=this.slackTime=0;} // 链条没换，松开的张紧臂还会再抖
      }
    } else {
      if(this.loaded && e.belt)this.rollerSet=true;
      this.strain=this.slackTime=0;
    }
    if (this.T >= 1 && !this.finished) {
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
    const c = this.road.corners.find(k => this.s >= k.a - 25 && this.s <= k.b + 25);
    this.bend = c ? ease((this.s - c.a + 25) / 50) * ease((c.b + 25 - this.s) / 50) : 0;
    this.left = c?.left ? this.bend : 0;
    this.engine(dt, e); this.lanes(dt); this.rubber(dt);
    if (this.finished) return;
    const p = this.pow, lift = 1 - this.thr;
    // 减速可以在弯里整备。直道上一直收油，车速必定低于渡鸦的巡航速度。
    this.gap=this.slow&&!this.bend?0:Math.max(0,this.gap-dt); const cut=this.gap>0?1:0;
    const top = 73 * (.42 + .58 * p) - lift * 19 - e.drag + TOW * this.tow * (1 - lift) + PUSH*cut*(1-lift);
    // 弯里收油也慢，只是比直道上慢得少。
    const turn = (1 - .17 * (1 - p)) * (1 - .045 * lift) * (1+INSIDE*cut) * (e.stuck && this.race.id===4 ? WIDE : 1);
    let target = roadSpeed(this.s, top, turn, this.road);
    if (this.cut > 0) target = 18;
    // 03 渡鸦不停。维修车接驳时只有发动机熄火，车轮与道路仍在动。
    // 两车分别看自己面前的路，牵引车有独立限速和加速度，不读取领先距离。
    // 十七号只看自己的里程。末圈提速写在它自己的路书里，绝不根据玩家的领先米数追平。
    const pace = (this.hard ? this.race.hardPace : this.race.pace) + (this.sprint ? .03 : 0);
    // 十七号过左弯固定早收油，右弯照常。
    const cornerPace=this.race.id===4?1.029:this.race.id===1?.99:this.race.id===2?(this.road.corners.find(c=>this.other%this.road.lap<c.b)?.left?.94:1):1.011;
    const rv=roadSpeed(this.other%this.road.lap,73*pace+TOW*this.rtow-(this.rgrit>=1?3:0),this.smoking?cornerPace*SMOKE:cornerPace,this.road);
    let u=advance(this.rivalSpeed,rv,(7.6-.041*this.rivalSpeed)*(this.other<260?1.075:pace),dt);
    const accel=(7.6-.041*this.speed)*p*(1-.45*lift);
    // 收油与断油时车轮得不到正扭矩。即使出弯、温度回落或装回零件，
    // 也不能为了贴到新的速度上限自己补油。牵引时动力来自前车。
    const coasting=this.slow || this.cut>0;
    const rolling=Math.max(0,this.speed-(.09+.61*(1-this.bend))*dt);
    let v=this.stopped ? advance(this.speed,roadSpeed(this.s,52.5-(this.hitchDrag||0)-9*ease((this.t-(this.towIn?.t??this.t)-this.battery)/4),.975,this.road),4.8,dt)
      : coasting ? Math.min(rolling,advance(this.speed,target,0,dt))
      : advance(this.speed,target,accel,dt);
    // 同一条线上不能从前车身子里穿过去，两边都一样。
    this.blocked=false;
    if (this.line===this.rline && !this.stopped && this.t>3) {
      if (this.d<0 && -this.d<CARLEN+.4 && v>u) { v=Math.max(u-.1,this.speed-12*dt); this.blocked=true; }
      if (this.d>0 && this.d<CARLEN+.4 && u>v) u=Math.max(v-.1,this.rivalSpeed-12*dt);
    }
    const dx=(v+this.speed)*.5*dt, dy=(u+this.rivalSpeed)*.5*dt;
    // 同一帧内先过线的一辆裁定比赛；另一辆也只走到那个时刻。
    const fraction = Math.min(1, dx > 0 ? this.remaining / dx : 1, dy > 0 ? (this.total - this.other) / dy : 1);
    this.t += dt * fraction;
    this.distance += dx * fraction; this.other += dy * fraction;
    this.d = this.distance - this.other;
    this.blame(e,p);
    this.speed = mix(this.speed, v, fraction); this.rivalSpeed = mix(this.rivalSpeed, u, fraction);
    this.maxSpeed = Math.max(this.maxSpeed, this.speed);
    this.minimum = Math.min(this.minimum, this.d);
    if (this.hook && !this.stopped) {
      if (!this.zone) { this.hook=false; this.ev='unhook'; }
      else if (this.s>1800) {
        this.hookT=this.slow && this.speed<64 ? this.hookT+dt : Math.max(0,this.hookT-dt);
        if (this.hookT>=.7) {
          this.stopped=true; this.hook=false; this.visits++; this.rpm=this.thr=0;
          this.towIn={at:this.distance,d:this.d,t:this.t};
        }
      }
    }
    if (this.stopped && this.distance>=this.total) this.missedStart=true;
    this.vs = this.speed - this.rivalSpeed; this.gear = gearFor(this.speed);
    if (!this.stopped) this.rpm = mix(this.rpm, clamp(.15 + .83 * this.speed / revLimit[this.gear] - lift * .19, .15, 1), 1 - Math.exp(-dt * 8));
    this.s = this.distance % this.road.lap;
    const lap = Math.floor(this.distance / this.road.lap);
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
  s.still = 0; s.slow = false; s.losses = {}; s.spell = null;
  let boil = null;
  for (let t = 0; t < H && !s.finished; t += dt) {
    s.step(dt, e);
    if (s.ev === 'boil' && boil == null) boil = t + dt;
  }
  return { loss: d - s.d + 45 * (s.boils - boils) + 24 * Math.max(0, s.T - .6) + 16 * (1 - s.oil), boil };
}
