// 规则：天亮、离合的热、三排鼓、八个字母。只算数，不碰画面，node 里也能跑
// 三排都转满才出一个字母，最慢的那排说了算。快转找得快，离合会烧；慢转离合会凉，太阳会追上来
export const N = 8, WORD = ['TAKENOON', 'TAKEPORT']; // 前四格是四只铜圈上的字母，开场就亮。先找到的 NOON 是假的，PORT 指向海港
export const TUNE = {
  dawn: 250, hard: 214,           // 离天亮几秒
  let: 10, low: .3,               // 快转几秒一个字母；慢转是快转的几成
  down: 1.1, up: 2.2,             // 换档以后慢下来、快起来要多久
  heat: [.026, .036], cool: .075, // 快转每秒热多少（开头、最后），慢转每秒凉多少
  smoke: .7, line: .8,            // 多热开始冒烟；红线
  mercy: .4,                      // 标准里过了红线，热得慢，头像红了还来得及换；烧脱过两次就不再让
  trip: 6, back: .62, wear: .07,  // 烧到顶脱开几秒；再合上时多热；片子烧一次薄一层，下次合上更热
  every: [11, 6, 17],             // 快转、过了红线、慢转，多久坏一处
  dense: 1.1, lead: 1.1, lag: .1, // 严苛坏得密多少；标准里跑在太阳前面很多时密一点，落后时稀很多
  slide: 5, hslide: 3.6, again: 4, // 离合拆开以后几秒溜掉一格；溜掉的是知道的字母，合上以后几秒转回来一格
  grip: .78, jolt: .9, boost: 1.8, // 快转时凸块让位，青弧起手可让这一排短暂加速
};
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k;
export const blank = () => ({ row: [1, 1, 1], all: 1, stop: false }); // 每帧由没修好的故障填一遍：每排剩几成转速、三排一起剩几成、是不是全停

export class Sim {
  constructor(hard) { Object.assign(this, { hard: !!hard, day: hard ? TUNE.hard : TUNE.dawn, q: [0, 0, 0], v: [1, 1, 1], boost: [0, 0, 0], base: 4, got: 0, half: 0, gate: 1, slow: false, s: .3, h: .3, still: 0, trip: 0, trips: 0, slipping: false, banked: false, lifts: 0, open: false, hold: false, slid: 0, brew: 0, age: 0, need: 1, red: 0, ev: [] }); this.t = this.day; }
  get x() { return clamp((this.s - TUNE.low) / (1 - TUNE.low)); } // 有多快：慢转是 0，快转是 1
  get traction() { return this.slipping && !this.slow ? .42 : 1; } // 烧热后的离合打滑。先慢转退到半圈，才能咬实。
  get lit() { return this.base + this.got; }                       // 亮着几格
  get sun() { return (1 - this.t / this.day) * N; }                // 太阳走到第几格
  get lead() { return this.lit + Math.min(...this.q) - this.sun; } // 领先太阳几格，负数是被追上了
  get done() { return ((this.half ? 4 + Math.max(0, this.got - 1) - (4 - this.base) : this.got) + Math.min(...this.q)) / 7; } // 要找的七个字母找到几成
  get pace() { return this.done - (1 - this.t / this.day) * 1.12; } // 照这样赶不赶得上，负数是落后
  get cap() { return this.slow ? 1 : this.hard ? 4 : this.pace < 0 ? 1 : 3; } // 最多同时坏几处
  row(r) { return clamp(this.q[r]); }

  // e 见 blank()。n 现在坏着几处；quiet 真：剧情里，不添新毛病；clock 假：天亮停住不走。发生的事放进 ev
  step(dt, e, { n = 0, quiet = false, clock = true, jam = false } = {}) {
    const T = TUNE, ev = this.ev = [], still = this.still > 0; if (still) this.still = Math.max(0, this.still - dt); this.age += dt; if (clock) this.t = Math.max(0, this.t - dt);
    const off = this.open || this.hold || this.trip > 0 || e.stop, to = off ? 0 : this.slow ? T.low : 1; this.s += (to - this.s) * (1 - Math.exp(-dt / (off ? .18 : to < this.s ? T.down / 2 : T.up / 2)));
    const x = this.x; if (still) this.h = Math.max(.3, this.h - T.cool * dt); else if (this.open) this.h = Math.max(.3, this.h - .02 * dt); else if (jam && off) this.h = Math.max(this.h, .9); // 被卡停的那次，离合一直红着
    else this.h = clamp(this.h + lerp(-T.cool, lerp(...T.heat, clamp(this.age / 200)) * (this.h > T.line && !this.hard ? Math.min(1, T.mercy + this.trips * .3) : 1), x) * dt, .06, jam ? .96 : 1); if (this.h > T.line) this.red += dt;
    // 离合真正热过、切慢转退到半圈，换回快转才会带起三排。不能靠来回点刷。
    if (!clock || off || jam) this.banked = false;
    else if (this.slow && this.h >= T.smoke) this.banked = true;
    else if (!this.slow && this.banked) {
      this.banked = false;
      if (this.h <= .50) {
        this.lifts++;
        for (let r = 0; r < 3; r++) this.boost[r] = Math.max(this.boost[r], 2.25);
        ev.push('lift');
      }
    }
    if (this.slipping && this.slow && this.h < .50 && !off) {
      this.slipping = false; this.banked = true; ev.push('grip');
    }
    if (this.h >= .999 && this.trip <= 0) {
      // 过热的代价是离合冷却和这一圈停工。确认过的灯不再凭空熄灭。
      this.trip = T.trip; this.slipping = true;
      this.trips++; this.q.fill(0); this.boost.fill(0); ev.push('trip');
    }
    if (this.trip > 0 && (this.trip -= dt) <= 0) { this.trip = 0; this.h = Math.min(.82, T.back + T.wear * (this.trips - 1)); ev.push('mesh'); }
    for (let r = 0; r < 3; r++) this.v[r] += ((off ? 0 : e.row[r] * e.all) - this.v[r]) * (1 - Math.exp(-dt * (off ? 7 : 3)));
    if (this.open) { if (!still) this.slid += dt / (this.hard ? T.hslide : T.slide); while (this.slid >= 1) { this.slid--; if (this.base > 0) { this.base--; ev.push('lost'); } } }
    else if (this.lit < N && !off) {
      const back = this.half && this.base < 4, end = back ? 1 : this.gate;
      for (let r = 0; r < 3; r++) {
        const burst = this.boost[r] > 0;
        if (burst && this.q[r] < end) this.boost[r] = Math.max(0, this.boost[r] - dt);
        this.q[r] = Math.min(end, this.q[r] + this.s * this.traction * e.row[r] * e.all * (burst ? 1.8 : 1) / (back ? T.again : T.let) * dt);
      }
      if (Math.min(...this.q) >= 1) { this.q.fill(0); if (back) this.base++; else this.got++; ev.push('found'); }
    }
    // 毛病攒满了就再坏一处：来得多快由档位和离合有多热定
    const b = this.slow ? T.every[2] : this.h > T.line ? T.every[1] : T.every[0], k = this.hard ? T.dense : this.pace < 0 && this.h < T.line ? T.lag : this.pace > .08 ? T.lead : 1; if (!quiet && !still && !off) this.brew = Math.min(1.1, this.brew + dt / b * k); if (this.brew >= 1 && n < this.cap && !quiet) { this.brew = 0; ev.push('brew'); }
  }
}
