// 本关的四次引航。判定用相同的相位、船位和标门半宽，不依赖相机或帧率。
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
function ease(v) {
  const d = clamp(v);
  return d * d * (3 - 2 * d);
}

// 白灯连闪两次，第三拍熄灭。缩圈的时长随两次真灯之间的间隔变化。
// 命中判定仍按距实际灯闪的秒数计算，空拍不会因为拉长了缩圈而变宽。
export function flashAt(turn) {
  const cycle = ((turn % 3) + 3) % 3;
  const span = cycle < 1 ? 1 : 2;
  const phase = (cycle - (span === 1 ? 0 : 1)) / span;
  const late = (phase > .5 ? phase - 1 : phase) * span;
  return { phase, late, slot: Math.round(cycle) % 3 };
}

export class Passage {
  constructor(id = 0, hard = false) {
    this.id = id;
    this.short = id > 0 && id < 4;
    this.hard = hard;
    this.light = false;
    this.flood = null;
    this.gate = null;
    this.release = null;
    this.fleet = null;
    this.stats = { darkHits: 0, flashes: 0, spills: 0, drained: 0, gates: 0, refused: 0, escorted: 0, offCourse: 0 };
  }

  // 涨潮和退潮会把同一条路线推向不同侧。每次积水都有独立的水位。
  tide(z) {
    return Math.sin(z * .49);
  }
  beginFlood() {
    this.flood = { level: .14, water: .14, spilled: false };
  }
  fill(dt, z, drain) {
    const q = this.flood;
    if (!q || q.spilled) return false;
    const swell = .5 + .5 * this.tide(z);
    q.water += dt * (this.hard ? .177 : .115) * (.76 + .62 * swell);
    q.level = clamp(q.water - .92 * drain);
    if (q.level < 1) return false;
    q.spilled = true;
    this.stats.spills++;
    return true;
  }
  drain() {
    if (this.flood && !this.flood.spilled) this.stats.drained++;
    this.flood = null;
  }

  // 夹索与取证共用一对随流漂移的浮标。起点在船的另一侧，不能原地等它自己过来。
  mark(sim, kind = 'seal') {
    this.release = null;
    this.gate = {
      kind, open: false, age: 0, from: sim.center, dir: sim.x >= 0 ? -1 : 1,
      width: (this.hard ? .305 : .405) + (kind === 'line' ? .07 : 0),
    };
  }
  clearMark(sim) {
    this.release = { from: sim.center, age: 0 };
    this.gate = null;
  }
  // 用航图相同的世界航程取样。进入标门后浮标有横移，影像与抓取判定相同。
  center(base, z, travel) {
    if (this.gate) {
      const g = this.gate, t = g.age + (z - travel) * .68;
      const angle = g.kind === 'fleet' ? .89 : 1.07;
      const phaseShift = g.kind === 'seal' ? -1.3 : .37;
      const target = g.dir * (.86 + .235 * Math.sin(phaseShift + t * angle));
      return g.from + (target - g.from) * ease(t / 1.65);
    }
    const channel = base - (this.id === 2 ? .34 * this.tide(z) : 0);
    if (!this.release) return channel;
    const { from, age } = this.release;
    return from + (channel - from) * ease((age + z - travel) / 1.75);
  }
  advance(dt) {
    if (this.gate) this.gate.age += dt;
    if (this.release && (this.release.age += dt) >= 1.75) this.release = null;
  }
  align(x, center) {
    if (!this.gate) return;
    this.gate.open = this.gate.age >= 1.16 && Math.abs(x - center) <= this.gate.width;
  }

  startFleet(sim) {
    this.fleet = { ships: 0, safe: 0, seconds: this.hard ? 3.05 : 2.55 };
    this.mark(sim, 'fleet');
  }
  // 一艘船通过后下一道弯移到另一侧。出界时等船，不抹去已经领过的船。
  escort(dt, sim) {
    const f = this.fleet;
    if (!f || f.ships === 3) return;
    if (!this.gate.open) {
      if (this.gate.age > 1.16) this.stats.offCourse += dt;
      return;
    }
    f.safe += dt;
    if (f.safe < f.seconds) return;
    f.safe = 0;
    f.ships++;
    this.stats.escorted = f.ships;
    if (f.ships === 3) this.clearMark(sim);
    else this.mark(sim, 'fleet');
  }
  get escorted() {
    const f = this.fleet;
    return f ? (f.ships + f.safe / f.seconds) / 3 : 0;
  }
}
