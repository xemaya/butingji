// 从船尾往前看，右为正。船位只由左右键改变，松手以后继续沿纵轴前进。
// 前方海图、当前横向偏差、舵灯和擦礁判定都读取同一条航道。
import { Passage } from './passage.js';
export const START = 530;
export const WARN = 0.68;
const limit = (x, a = -1, b = 1) => Math.max(a, Math.min(b, x));
const smooth = x => x * x * (3 - 2 * x);
const MIX = 0.34;

// 每一段都有不同的长度和弯幅。用航程而非渲染帧数取样，屏外的弯会原样驶到船下。
function course(seed, hard) {
  let v = seed >>> 0;
  const random = () => (v = (Math.imul(v, 1664525) + 1013904223) >>> 0) / 4294967296;
  random();
  let x = MIX, end = 0, sign = random() < 0.5 ? -1 : 1;
  const segments = [];
  return z => {
    if (z <= 0) return MIX;
    while (end < z) {
      const rough = hard ? 1 : limit((end - 18) / 44, 0, 1);
      const length = (13.3 - 4.1 * rough + 3.6 * random()) * (hard ? 0.89 : 1);
      const next = sign * (0.48 + 0.36 * rough + random() * 0.2);
      segments.push({ start: end, length, x, dx: next - x });
      x = next;
      end += length;
      sign *= -1;
    }
    let i = segments.length - 1;
    while (segments[i].start > z) i--;
    const q = segments[i];
    return q.x + q.dx * smooth((z - q.start) / q.length);
  };
}
export class Sim {
  constructor(hard = false, seed = 1, part = 0) {
    this.hard = hard;
    this.seed = seed;
    this.route = course(seed, hard);
    this.nav = new Passage(part, hard);
    this.capacity = [START, 238, 255, 286, 410][part] ?? START;
    this.v = this.low = this.capacity;
    this.rate = this.clock = this.turn = 0;
    this.travel = this.startZ = 0;
    this.x = MIX;
    this.radius = 1.11;
    this.center = MIX;
    this.delta = this.guide = this.dir = this.lock = 0;
    this.current = this.gust = this.wave = 0;
    this.lesson = this.bend = 0;
    this.clear = false;
    this.heading = this.trim = this.reward = 0;
    this.rebound = this.panic = this.good = this.misses = 0;
    this.steers = this.correct = this.rescued = 0;
    this.shelf = this.gate = this.scuffs = this.rub = 0;
    this.goal = this.capacity;
    this.lastMiss = -9;
    this.rattle = false;
  }
  get err() {
    return Math.abs(this.delta);
  }
  get pace() {
    return (1 + this.delta * 0.185) * (this.hard ? 1.095 : 1);
  }
  get assisted() {
    return (this.dir && this.dir * this.delta < 0) || this.trim > 0.15;
  }
  get tapWindow() {
    return (this.hard ? .106 : .166) + (this.assisted ? .045 : 0);
  }
  channel(z) {
    if (this.clear) return this.x;
    if (this.lesson === 1) return -MIX;
    if (this.lesson === 2) return MIX * (2 * smooth(limit((z - this.bend) / 1.75, 0, 1)) - 1);
    // 短篇在外礁起航，头十几秒学会操舵后就进入连续弯道。
    const leg = z - this.startZ;
    const pursuit=this.nav.id===3;
    const ahead=this.nav.short ? leg+Math.max(0,leg-(pursuit?3:12))*(pursuit?.64:.43)
      :this.nav.id===4?leg*1.11:leg;
    return limit(this.nav.center(this.route(ahead) - this.current, z, this.travel), -1.43, 1.43);
  }
  locate() {
    this.center = this.channel(this.travel);
    this.delta = limit((this.x - this.center) / this.radius);
    // 灯在进入安全带后才熄灭，避开边界每帧反复闪烁。
    if (this.err <= 0.145 || this.guide * this.delta >= 0) this.guide = 0;
    this.nav.align(this.x,this.center);
    const line = this.nav.gate ? this.nav.gate.width * .80 / this.radius : this.lesson ? .18 : .5;
    if (this.err >= line) this.guide = -Math.sign(this.delta);
    // 追船时看船头下一秒的虚线。船还在安全带里、前面的弯会自己绕回来，就不催人往反方向拧。
    // 已经偏到岸边时先躲岸，标门内则沿用灯标自己的实时位置。
    if(this.nav.tug&&!this.lesson&&this.err<WARN){
      const ahead=this.channel(this.travel+1.32);
      const side=Math.sign(this.center-this.x);
      if((ahead-this.x)*side<=0)this.guide=0;
      else if(this.err>.19&&Math.abs(ahead-this.x)>.48*this.radius)this.guide=side;
    }
  }
  teach() {
    this.rate = 0;
    this.lesson = 1;
    this.tried = false;
    this.locate();
  }
  // 掌舵教学要求两边各真正转一次、回到虚线后松开。等多久都能继续。
  teachStep(dt) {
    this.advance(dt, 0);
    if (this.dir || !this.tried || this.err > 0.185) return;
    if (this.lesson === 1) {
      this.lesson = 2;
      this.bend = this.travel;
      this.tried = false;
    } else if (this.travel - this.bend >= 1.75) {
      this.lesson = 0;
      this.startZ = this.travel;
    }
    this.locate();
  }
  waveHit(k) {
    this.gust = limit(this.gust + k);
    this.wave = 1;
  }
  steer(dir, cancel = false) {
    dir = Math.sign(dir);
    if (dir === this.dir) return;
    if (dir) {
      if (!this.lesson) this.steers++;
      else if (dir === (this.lesson === 1 ? -1 : 1)) this.tried = true;
      this.heading = -this.delta * dir;
      // 轻点也有约 2.5 像素反馈。按住后每一帧都沿原方向走，不会过中线掉头。
      this.x = limit(this.x + dir * 0.089, -1.6, 1.6);
    } else if (!cancel && !this.lesson && this.heading > 0.38 && this.err < 0.24) {
      this.trim = 3.2;
      if (this.heading > 0.61 && this.reward <= 0) {
        this.correct++;
        this.recover(5);
        this.reward = 8;
      }
    }
    this.lock = 0;
    this.dir = dir;
    this.locate();
  }
  advance(dt, skew) {
    this.travel += dt;
    this.nav.advance(dt);
    if (this.dir) {
      this.lock += dt;
      this.x = limit(this.x + this.dir * dt * (this.hard ? 1.1 : 0.97), -1.6, 1.6);
    }
    // 横浪使整张海图随水流侧移，船始终向前。碰到急浪时可提前打反方向的舵。
    const drift = limit(this.gust, -dt * 0.48, dt * 0.48);
    this.gust -= drift;
    this.current = limit(this.current + drift + dt * (skew * (this.trim > 0 ? 0.24 : 0.63) - this.current * 0.18));
    this.radius = this.lesson ? 1.11 : this.nav.short
      ? (this.hard ? .9 : 1.11) - (this.hard ? .22 : .37)*limit((this.clock - 12)/26,0,1)
      : this.hard ? .87 : 1.11 - .19 * limit((this.clock-30)/55,0,1);
    this.locate();
    this.turn += dt * this.pace;
  }
  narrows(width = 196) {
    this.goal = width;
    this.shelf = 6;
  }
  recover(m) {
    // 已经擦到礁边时先救航向，修理只能暂时缓解钟的负载。
    this.rebound += this.nav.short && this.err > WARN ? m * .26 : m;
  }
  step(dt, faults, rush = 1, frozen = false) {
    if (this.v <= 0) {
      this.low = this.rate = 0;
      return;
    }
    if (this.lesson) {
      this.teachStep(dt);
      return;
    }
    let damage = 0, skew = 0;
    for (const f of faults)
      if (!f.done) {
        const fraction = (f.st + f.p) / f.steps.length;
        damage += f.load * (1 - 0.53 * fraction);
        skew += f.drift * (1 - 0.68 * fraction);
      }
    // 续命针只暂缓恶化，掌舵、前进、摆轮和手里的工具都继续。
    this.advance(dt, skew);
    this.nav.chase(dt,this);
    this.nav.escort(dt,this);
    if (frozen) {
      this.rate = 0;
      return;
    }
    this.clock += dt;
    this.wave = Math.max(0, this.wave - dt * 0.52);
    this.trim = Math.max(0, this.trim - dt);
    this.reward = Math.max(0, this.reward - dt);
    this.panic = Math.max(0, this.panic - dt);
    const lean = this.err;
    const scrape = Math.max(0, lean - 0.56) * 12;
    // 标准档按对方向时，船真正回到航道再算。按错、持续冲向岸边会擦礁。
    const correcting = !this.hard && this.dir * this.delta < 0;
    this.rub = lean > 0.72 && !correcting ? this.rub + dt : Math.max(0, this.rub - dt * 1.8);
    if (this.rub > (this.hard ? 2.1 : 3.7)) {
      this.scuffs++;
      this.rub = -1.2;
      this.panic = 0.45;
      this.v = Math.max(0, this.v - (this.hard ? 26 : 18));
      this.wave = 1;
    }
    const fleet=this.nav.fleet;
    const convoy=fleet&&fleet.ships<3 ? (this.nav.gate?.open?1.04:2.68) : 0;
    const chase=this.nav.tug?(this.nav.tug.opening?2.72:.36):0;
    const water = (this.nav.flood?.level || 0)*2.25;
    const c = (0.65 + chase + convoy + water + damage * 0.61 + lean * lean * 2.81 + scrape) * (this.hard ? 1.61 : 1) * rush;
    const gain = Math.min(24 * dt, this.rebound);
    this.rebound -= gain;
    const old = this.v;
    if (old <= 0) {
      this.low = this.rate = 0;
      return;
    }
    // 退到窄水道后不能靠一次修理直接跳回外海。入弯以后的下降速度渐缓。
    const reef = this.shelf > 0 ? Math.max(0, old - this.goal) * 0.245 : 0;
    this.shelf = Math.max(0, this.shelf - dt);
    this.gate += reef * dt;
    this.v = limit(old + gain - (c + reef) * dt, 0, this.capacity);
    this.rate = dt > 0 ? (this.v - old) / dt : 0;
    this.rescued += Math.max(0, this.v - old);
    this.low = Math.min(this.v, this.low);
  }
  repair(q) {
    // 修得越准，横浪越缓，船距越大。修钟本身不横移船。
    if (q >= 3) {
      if(this.nav.tug)this.nav.tug.gap=Math.max(6,this.nav.tug.gap-1.4);
      this.gust *= 0.7;
      this.recover((q === 4 ? 6.4 : 3.25) + (this.v < this.capacity * 0.5 ? 2.4 : 0));
    }
  }
  error() {
    this.misses++;
    this.panic = 0.34;
    this.rattle = this.clock - this.lastMiss < 1.86;
    this.lastMiss = this.clock;
    this.waveHit((this.delta >= 0 ? 1 : -1) * (this.rattle ? 0.39 : 0.081));
    this.v = Math.max(0, this.v - (this.rattle ? 18 : this.hard ? 6 : 3.5));
    this.low = Math.min(this.low, this.v);
  }
  tap(error, first = true, retryLast = false) {
    const e = Math.abs(error);
    if (e > this.tapWindow) {
      // 标准最后一次合圈再错只影响评级，船仍在前进，无额外连错扣距。
      if (retryLast && !this.hard) this.misses++;
      else this.error();
      return 0;
    }
    this.good++;
    this.rattle = false;
    this.lastMiss = -9;
    const perfect = e <= (this.hard ? 0.059 : 0.071) + (this.assisted ? 0.028 : 0);
    this.gust *= perfect ? 0.5 : 0.79;
    if (first) this.recover(perfect ? 8 : 2.2);
    return perfect ? 4 : 3;
  }
}
