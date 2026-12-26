// 规则：只算数，不碰画面。推演用的那份在共享笔记里，数是从那里搬来的，打过以后再改过，见 docs/vault.md
//   air  里面的气还够几秒，到 0 就输      q  门震得多厉害，到红线（limit）就出事      h  排风自己带出来的抖，q 总是往它靠
//   out  退了几根栓，带小数               spare 弹出来几根备用栓                    on 真是“省气”（排风开着），假是“别抖”
//   crack 玻璃裂着   bare 玻璃没装        panes 新玻璃还剩几片                      still 续命针还停几秒
import { clamp } from '../kit.js';
import { N } from './layout.js';
export const TUNE = { // 两个数的都是 [标准, 严苛]
  air: [112, 114], gain: [1.2, 1.1], // 开场的气；退一根栓门缝松一点，透进几秒气
  off: 1, stale: [.07, .08], most: 1, back: .25, // 别抖：每秒掉多少，越关越闷每秒多掉这么多，最多再加多少；换回省气每秒退多少
  on: [.38, .30], low: 28, slowOn: [.20, 1], slowOff: [.36, 1], // 省气：每秒掉多少；标准里气少了，小野慢慢喘，只掉几成
  hum0: .12, hum: [.026, .032], humOff: .20, loose: .5, // 省气时门自己的抖，从多少起、每秒爬多少；别抖时每秒退多少；省气时手上多震几成
  hard: [1, 1.15], light: .15, lightS: 1.65, hit: .85, hitS: .60, slip: .09, // 严苛多震几成；轻拧、冲击每秒涨多少震，退一根栓要几秒；没咔嗒每秒滑回几根
  still: 2.1, move: .15, crack: .16, bare: .64, after: .15, // 手停着、手动着，每秒静下来现在的几倍；裂了红线低多少；没装玻璃的红线；过线以后剩多少
  leak: .30, vent: .25, rattle: .30, stop: 1.4, dry: 1.3, damp: .5, yank: .28, pull: [15, 11], // 各种毛病：漏气、风口堵、断弹簧、钟停、轴烧红、缓冲没油、外面拉一下震多少、几秒拉一次
  panes: [4, 2], dust: 7, spare: 26, calm: 30, // 带几片玻璃；省气几秒起灰；省气满几秒多坏一处；标准开头几秒过线只弹回
};
export const blank = () => ({ leak: 0, vent: 0, rattle: 0, stop: 0, dry: 0, damp: 0, wire: 0, jam: 0 }); // 现在有哪些毛病
export class Sim {
  constructor(hard) { const h = this.k = hard ? 1 : 0; Object.assign(this, { air: TUNE.air[h], panes: TUNE.panes[h], q: 0, h: 0, out: 0, spare: 0, on: false, onT: 0, onAll: 0, pool: 0, st: 0, still: 0, crack: false, bare: false, rate: 0, wireT: 0, t: 0, ev: null }); }
  get all() { return N + this.spare; } get limit() { return this.bare ? TUNE.bare : 1 - (this.crack ? TUNE.crack : 0); }
  get amp() { return this.still > 0 ? 0 : TUNE.hard[this.k] * (this.on ? 1 + TUNE.loose : 1); } // 手上的活震几成
  bump(v) { this.q += v * this.amp; } // 敲一下
  // g 手上的活每秒震多少，moving 手在不在动
  step(dt, e, g = 0, moving = false) {
    const T = TUNE, k = this.k; this.t += dt; this.ev = null; const stop = this.still > 0; this.still = Math.max(0, this.still - dt);
    if (this.on) { this.onT += dt; this.onAll += dt; this.pool += dt; this.h = Math.max(this.h, T.hum0) + T.hum[k] * dt; this.st = Math.max(0, this.st - T.back * dt); } else { this.onT = 0; this.h = Math.max(0, this.h - T.humOff * dt); this.st = Math.min(T.most, this.st + T.stale[k] * dt); } if (e.rattle) this.h = Math.max(this.h, T.rattle);
    if (stop) this.q = Math.max(0, this.q - dt); else this.q = Math.max(0, this.q + g * this.amp * dt + (this.h > this.q ? 2 : moving ? T.move : T.still * (e.damp ? T.damp : 1)) * (this.h - this.q) * dt);
    if (e.wire && !stop && (this.wireT += dt) > T.pull[k]) { this.wireT = 0; this.ev = 'yank'; }
    if (this.q >= this.limit && !stop) { this.ev = 'over'; this.q = T.after; this.h *= .3; }
    this.rate = -this.drain(e); this.air = Math.max(0, this.air + this.rate * dt);
  }
  drain(e) { const T = TUNE, k = this.k, d = (this.on ? T.on[k] + (e.vent ? T.vent : 0) : T.off + this.st) + (this.still > 0 ? 0 : T.leak * e.leak); return this.air < T.low ? d * (this.on ? T.slowOn : T.slowOff)[k] : d; }
  slide(dt) { this.out = Math.max(Math.floor(this.out + .002), this.out - TUNE.slip * dt); } // 没到“咔嗒”就停手，这根慢慢滑回去
}
