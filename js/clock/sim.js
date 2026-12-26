// 礁带压迫来自航向误差。只用输入与累计时间，不依赖 Three 或浏览器。
export const START = 530;
export const WARN = 0.68;
const limit = (x, a = -1, b = 1) => Math.max(a, Math.min(b, x));

export class Sim {
  constructor(hard = false) {
    this.hard = hard;
    this.v = START;
    this.low = START;
    this.rate = 0;
    this.clock = 0;
    this.delta = 0.16;
    this.turn = 0;
    this.openTime = 0;
    this.heading = 0;
    this.trim = 0;
    this.wave = 0;
    this.anchor = 0;
    this.pressed = false;
    this.lock = 0;
    this.rebound = 0;
    this.panic = 0;
    this.good = 0;
    this.misses = 0;
    this.steers = 0;
    this.correct = 0;
    this.rescued = 0;
    this.shelf = 0;
    this.gate = 0;
    this.goal = START;
    this.scuffs = 0;
    this.rub = 0;
    this.lastMiss = -9;
    this.rattle = false;
  }
  get err() {
    return Math.abs(this.delta);
  }
  get pace() {
    return (1 + this.delta * 0.185) * (this.hard ? 1.095 : 1);
  }
  get over() {
    return this.pressed && this.lock > 4.2;
  }
  get assisted() {
    return (this.pressed && !this.over) || this.trim > 0.15;
  }
  waveHit(k) {
    this.delta = limit(this.delta + k);
    this.wave = 1;
  }
  // 稳舵是给船一个相反的偏角。越过正中再按就会向反面偏。
  helm(on) {
    if (this.pressed === !!on) return;
    if (on) {
      this.openTime = 0;
      this.anchor = Math.sign(this.delta) || 1;
      this.heading = this.err;
      this.steers++;
      this.lock = 0;
    } else if (this.heading > 0.38 && this.lock > 0.28 && this.lock < 4.2 && this.err < 0.22) {
      this.trim = 3.2;
      if (this.heading > 0.61) {
        this.correct++;
        this.recover(8);
      }
    }
    this.pressed = !!on;
  }
  // 进入内礁：同一条外航道，到了内侧只剩正中的一条缝。
  // 收窄外侧的水面，不把靠近礁石的船瞬间推上礁。
  narrows(width = 196) {
    this.goal = width;
    this.shelf = 6;
  }
  recover(m) {
    this.rebound += m;
  }
  step(dt, faults, rush = 1, frozen = false) {
    // 打针只暂缓恶化。摆轮仍走，手上可以继续补拍。
    if (this.v <= 0) {
      this.low = this.rate = 0;
      return;
    }
    if (frozen) {
      this.turn += dt * this.pace;
      this.rate = 0;
      if (this.pressed) this.delta = Math.sign(this.delta) * Math.max(0, this.err - dt * 0.32);
      return;
    }
    this.clock += dt;
    this.wave = Math.max(0, this.wave - dt * 0.52);
    this.trim = Math.max(0, this.trim - dt);
    this.panic = Math.max(0, this.panic - dt);
    let damage = 0,
      skew = 0;
    for (const f of faults)
      if (!f.done) {
        const fraction = (f.st + f.p) / f.steps.length;
        damage += f.load * (1 - 0.53 * fraction);
        skew += f.drift * (1 - 0.68 * fraction);
      }
    if (this.pressed) {
      this.lock += dt;
      const speed = this.lock < 1.7 && this.delta * this.anchor > 0.066 ? 0.53 : this.lock < (this.hard ? 3.24 : 4.2) ? 0.032 : 0.5;
      this.delta = limit(this.delta - dt * speed * this.anchor);
    } else {
      this.openTime += dt;
      const drag = this.trim > 0 ? 0.4 : damage ? 0.036 : 0.083;
      // 持续放舵时横浪会慢慢把船带向外海。只有稳舵能卸去这股推力。
      const cross = limit((this.openTime - 9) / 15, 0, 1) * 0.146 * (this.delta < 0 ? -1 : 1);
      this.delta = limit(this.delta + dt * (skew * (this.trim > 0 ? 0.26 : 1) - this.delta * drag + cross));
    }
    this.turn += dt * this.pace;
    const lean = this.err;
    const scrape = Math.max(0, lean - 0.56) * 12;
    // 偏航红线内允许短时漂移。持续顶舵或放任船走偏，舷侧会擦过一块礁。
    // 标准档已在正确方向压舵，给船实际回正的半拍。压过头、放舵或严苛时照常计。
    const correcting = !this.hard && this.pressed && this.lock < 1.7 && this.delta * this.anchor > 0;
    this.rub = lean > 0.72 && !correcting ? this.rub + dt : Math.max(0, this.rub - dt * 1.8);
    if (this.rub > (this.hard ? 2.1 : 3.7)) {
      this.scuffs++;
      this.rub = -1.2;
      this.panic = 0.45;
      this.v = Math.max(0, this.v - (this.hard ? 26 : 18));
      this.wave = 1;
    }
    const c =
      (0.65 + damage * 0.61 + lean * lean * 2.81 + scrape + (this.pressed ? 0.53 : 0) + (this.over && (this.hard || this.lock > 6.3) ? 5.8 : 0)) *
      (this.hard ? 1.61 : 1) *
      rush;
    // 回正后船从礁边切回来，约一秒内就能看见数字向上转。
    const gain = Math.min(24 * dt, this.rebound);
    this.rebound -= gain;
    const old = this.v;
    if (old <= 0) {
      this.low = this.rate = 0;
      return;
    }
    const reef = this.shelf > 0 ? Math.max(0, old - this.goal) * 0.245 : 0;
    this.shelf = Math.max(0, this.shelf - dt);
    this.gate += reef * dt;
    this.v = limit(old + gain - (c + reef) * dt, 0, START);
    this.rate = dt > 0 ? (this.v - old) / dt : 0;
    this.rescued += Math.max(0, this.v - old);
    this.low = Math.min(this.v, this.low);
  }
  repair(q) {
    this.delta *= q >= 3 ? 0.66 : 0.85;
    // 进入内礁时把握更准能更明显地拉开距离。低于半程只给到位以上的修复加成。
    if (q >= 3) this.recover((q === 4 ? 6.4 : 3.25) + (this.v < START * 0.5 ? 2.4 : 0));
  }
  error() {
    this.misses++;
    this.panic = 0.34;
    // 一次错拍只轻蹭；擒纵叉还在颤时继续抢，连带影响下一次回摆和航向。
    this.rattle = this.clock - this.lastMiss < 1.86;
    this.lastMiss = this.clock;
    this.delta = limit(this.delta + (this.delta >= 0 ? 1 : -1) * (this.rattle ? 0.39 : 0.081));
    this.v = Math.max(0, this.v - (this.rattle ? 18 : this.hard ? 6 : 3.5));
    this.low = Math.min(this.low, this.v);
  }
  tap(error, first = true) {
    // 正中回摆点会大幅回正。错过仍能重接，同一齿不能反复赚回船距。
    const e = Math.abs(error);
    const window = (this.hard ? 0.106 : 0.166) + (this.assisted ? 0.045 : 0);
    if (e > window) {
      this.error();
      return 0;
    }
    this.good++;
    this.rattle = false;
    this.lastMiss = -9;
    const perfect = e <= (this.hard ? 0.059 : 0.071) + (this.assisted ? 0.028 : 0);
    this.delta *= perfect ? 0.5 : 0.79;
    if (first) this.recover(perfect ? 8 : 2.2);
    return perfect ? 4 : 3;
  }
}
