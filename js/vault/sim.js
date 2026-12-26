// 规则：只算数，不碰画面，这样随时能拿当前局面往后推演
//   air  里面的气还够几秒，到 0 就输        q  门震得多厉害，到线（limit）就出事
//   out  退了几根栓，带小数                  cracks 玻璃裂了几道，scar 补过的地方没原来结实      spare 弹出来几根备用栓
// 手有多急（u）：1 是平常的手速。震动涨得比快慢快得多（2.5 次方）：平常速度很宽，猛摇很狠，手动着的时候几乎不静，手一停很快就静下来
// 栓后面有弹簧：没摇到“咔嗒”一声就停手，这根会慢慢滑回去。所以一口气摇完一根、歇一下最划算；一直慢慢摇，劲都花在跟弹簧较劲上
import { clamp } from '../kit.js';
import { N, TURNS } from './layout.js';
export const TUNE = {
  air: [174, 116], base: [1, 1.14], // 左上是还剩几秒。留得住每次赢回的气。
  fan: .26, warm: .72, hum: .20, loose: .72, // 转起来要一点时间，满速时给工具带来额外震动。
  shake: .133, pow: 2.46, move: .28, still: 2.4, spring: .045, assist: 1.86, // 发条助力。棘爪仍在，停手不会从头来。
  leak: .50, vent: .25, blade: .34, dry: 1.55, damp: .45, stop: [1, 1.3, 1.7, 1e9], pawl: 8, // 各种故障：见 docs/vault.md
  calm: [.5, .2], load: [1.25, 3], // 看穿以后手稳几成；修好一处，看穿攒得多快
  crack: .16, scar: .012, most: .07, after: .15, bare: .64, hard: 1.45,
};
export const blank = () => ({ leak: 0, vent: 0, blade: 0, dry: 0, damp: 0, stop: 0, pawl: 0, jam: 0, bare: 0 }); // 现在有哪些毛病
export class Sim {
  constructor(hard) { this.h = hard ? 1 : 0; this.air = TUNE.air[this.h]; Object.assign(this, { q: 0, out: 0, cracks: 0, scar: 0, spare: 0, fan: false, spin: 0, rate: 0, ev: null, slipT: 0, t: 0, breath: 0, sealed: false, recoup: 0 }); }
  copy() { return Object.assign(Object.create(Sim.prototype), this); }
  get all() { return N + this.spare; }
  limit(e) { return e.bare ? TUNE.bare : 1 - TUNE.crack * this.cracks - this.scar; }
  drain(e) {
    const stale = Math.max(0, (this.breath - .66) / .34);
    return TUNE.base[this.h] + stale * .63 - TUNE.fan * this.spin * (e.vent ? TUNE.vent : 1) + e.leak * TUNE.leak;
  }
  turn(rev, e) { const d = rev * TUNE.assist / TURNS / TUNE.stop[Math.min(3, e.stop)]; this.out = clamp(this.out + (e.jam ? 0 : d), 0, this.all); return d; }
  vent(dt, e) {
    this.spin = clamp(this.spin + (this.fan ? dt : -dt * 1.35) / TUNE.warm);
    const k = this.spin * (e.vent ? TUNE.vent : 1);
    if (this.sealed) this.breath = clamp(this.breath + dt * (.048 + e.leak * .04 - k * .46));
  }
  // u 手有多急，loud 这种活有多震
  step(dt, e, u = 0, loud = 1, calm = false) {
    this.t += dt; this.ev = null; this.vent(dt, e);
    const T = TUNE, k = (u > .08 ? T.move : T.still) * (e.damp ? T.damp : 1), hum = this.spin * (T.hum + e.blade * T.blade * (.75 + .25 * Math.sin(this.t * 2.6))), v = Math.min(3, u);
    this.q = Math.max(0, this.q + (T.shake * v ** T.pow * loud * (this.h ? T.hard : 1) * (calm ? T.calm[this.h] : 1) * (1 + T.loose * this.spin) + k * (hum - this.q)) * dt);
    if (this.q >= this.limit(e)) { this.ev = 'over'; this.q = T.after; }
    if (!calm) this.out = Math.max(Math.floor(this.out + .06), this.out - T.spring * dt);
    if (e.pawl && (this.slipT += dt) > T.pawl) { this.slipT = 0; this.ev ||= 'slip'; } if (!e.pawl) this.slipT = 0;
    const bonus = Math.min(dt * 4, this.recoup); this.recoup -= bonus;
    this.rate = -this.drain(e) + bonus / Math.max(1e-6, dt);
    this.air = clamp(this.air + this.rate * dt, 0, T.air[this.h]);
  }
}
// 从现在往后推二十五秒：假设有个人一口气一根地摇，还剩多少气、退了几根。合成一个数，越大越好
const EACH = 4.2; // 一根栓大约值几秒的气
export function ahead(sim, e0, sec = 25) {
  const s = sim.copy(), e = { ...e0 }, dt = .1; for (let t = 0, st = 0, rest = false; t < sec; t += dt) {
    if (e.stop && (st += dt) > 14) { st = 0; e.stop++; } const q = s.q / s.limit(e), n = s.out; rest = rest ? q > .3 : q > .8; const u = rest || e.jam ? 0 : 1.3; if (u) s.turn(u * 1.5 * dt, e); if (Math.floor(s.out) > Math.floor(n) && q > .45) rest = true;
    s.step(dt, e, u, e.dry ? TUNE.dry : 1); if (s.ev) s.out = Math.max(0, s.out - 1); if (s.ev === 'over') s.air -= 3;
  } return s.air + s.out * EACH;
}
