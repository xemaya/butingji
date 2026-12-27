// 星形发动机的数值：离山脊多高、左右两半边各多烫、风吹哪一边。只有数，不碰画面。四场共用，分场测试见 tools/test/engine.js
// 0 是左半边（6 7 8 9 号缸），1 是右半边（2 3 4 5 号缸）。1 号缸在正上方，两边各沾一半
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), R = (a, b) => a + Math.random() * (b - a);
export const START = 1000, TOP = 1100, WARN = .80; // 开局多高、最多多高、温度的红线
export const TUNE = { // [标准, 严苛]。每场可以只改其中几个，写在自己的 tune 里；e.base 给了数，就用它代替 climb
  climb: [2, 1.8], flip: [25, 34], lag: 1.8, // 什么都没坏每秒涨几米；换一次边掉几米，换的时候几秒没有风
  heat: [.032, .034], over: [.4, .75], cool: .20, floor: .30, late: .15, coast: .12, // 没风那边每秒升多少，过了红线慢几成；吹着的那边退得多快、退到哪；越往后升得越快；停机时自己凉
  red: 75, soak: [20, .35], low: 500, near: [.3, .6], drain: [1.25, 1.55], // 过红线以后每高一成掉几米，一直不退的话 20 秒里慢慢再多三成半；离山脊太近时坏处只算几成；坏处的分量
  dead: [12, 18], brink: 150, // 九缸全停每秒掉几米；标准里低于这么多掉得慢一半
  fix: [0, 0, 4, 11, 18], back: [1, .8], dip: [30, 15], // 修好一处按质量抬几米；失手掉几米
  wet: [7, 11], dry: 13, hot: [6, 9], every: [1, .85], // 同一边吹满几秒以后开始进水，隔几秒一处；没风那边过红线隔几秒坏一处
};
// 每种坏处每秒掉几米。heat：在没风那边时，那边烫得快几倍；cold：熄了火的缸反而不烫
export const COST = { Union: 1.2, Wet: 2, Plug: 2.5, Fire: 3, Seam: 2.25, Flood: 1.75, Valve: 2.25, Rod: 2.25, Core: 1.2 };
export const side = k => k ? k < 5 ? 1 : 0 : -1;
export const blank = () => ({ d: 0, m: [1, 1], fire: [0, 0], dead: false, calm: false, base: null });

export class Sim {
  constructor(hard, tune = {}) { const U = this.U = { ...TUNE, start: START, top: TOP, ...tune }; Object.assign(this, { h: hard ? 1 : 0, alt: U.start, vs: 0, T: [...(U.T || [.40, .46])], side: 0, lag: 0, wind: 0, bank: 0, still: 0, age: 0, breed: false, wt: 0, ht: 0, nw: 9, nh: 7, ev: null, flips: 0, redT: 0, soak: 0 }); this.roll(); }
  roll() { const U = this.U, e = U.every[this.h]; this.nw = R(...U.wet) * e; this.nh = R(...U.hot) * e; }
  get lee() { return this.side ^ 1; } get heat() { return this.T[this.lee]; } get cost() { return this.U.flip[this.h]; }
  set(on) { if (+on === this.side) return; this.side = +on; this.lag = this.U.lag; this.wind = this.wt = 0; this.flips++; this.alt = Math.max(0, this.alt - this.cost); } // on 为真是吹右边
  blows(k) { return !(this.lag > 0) && side(k) === this.side; } // 风正吹着这个缸
  step(dt, e) {
    const T = this.T, h = this.h, w = this.side, l = this.lee, U = this.U, hold = this.still > 0; this.ev = null; this.age = Math.min(1, this.age + dt / 180); this.still = Math.max(0, this.still - dt);
    if (e.dead) for (const i of [0, 1]) T[i] += (U.floor - T[i]) * U.coast * dt;
    else { const up = U.heat[h] * dt; if (this.lag > 0) { this.lag -= dt; if (!hold) T[w] += up; } else { this.wind += dt; T[w] += (U.floor - T[w]) * U.cool * dt; } if (!hold) T[l] += up * e.m[l] * (T[l] > WARN ? U.over[h] : 1) * (1 + U.late * this.age); }
    if (!hold) for (const i of [0, 1]) T[i] += e.fire[i] * .012 * dt; for (const i of [0, 1]) T[i] = clamp(T[i], 0, 1); if (T[l] >= 1 && !e.dead) { T[l] = .84; this.ev = 'fire'; }
    const over = Math.max(0, Math.max(...T) - WARN), near = this.alt < U.low ? U.near[h] : 1; if (over > 0) this.redT += dt; this.soak = over > 0 && !e.dead ? Math.min(1, this.soak + dt / U.soak[0]) : Math.max(0, this.soak - dt / 2);
    let v = e.dead ? -U.dead[h] * (!h && this.alt < U.brink ? .5 : 1) * (e.calm ? .12 : 1) : hold ? 0 : (e.base ?? U.climb[h]) - e.d * U.drain[h] * near - over * U.red * (1 + this.soak * U.soak[1]); if (v > 0 && this.alt >= U.top) v = 0; if (e.wait && !e.dead && !hold && this.alt > 420) v = Math.min(v, -.5); // 等着抽齿轮：够高以后不再涨，拖着没好处
    const b = Math.min(this.bank, dt * 26); this.bank -= b; this.alt = clamp(this.alt + v * dt + b, 0, U.top); this.vs += (v - this.vs) * (1 - Math.exp(-dt * 3));
    if (this.breed && !e.dead && !hold) { if (this.wind > U.dry) this.wt += dt; if (T[l] > WARN) this.ht += dt; if (this.wt > this.nw && !this.ev) { this.wt = 0; this.ev = 'wet'; this.roll(); } else if (this.ht > this.nh && !this.ev) { this.ht = 0; this.ev = 'hot'; this.roll(); } }
  }
}

// 雪岭上同屏最多四个标记，彼此至少隔一个缸。只在可用缸变化时选一次。
// 结果按九位掩码存，短暂压掉教学圈、进入热警再恢复，不会把空画面当成旧结果。
const ringSets = [];
const ringCache = [Object.freeze([])];
export function plugRings(mask) {
  if (ringCache[mask]) return ringCache[mask];
  if (!ringSets.length) {
    for (let bits = 1; bits < 512; bits++) {
      if ((bits & (bits << 1)) || (bits & 257) === 257) continue;
      const slots = [];
      let l = 0, r = 0, lower = 0;
      for (let k = 0; k < 9; k++) if (bits & (1 << k)) {
        slots.push(k);
        if (side(k) === 0) l++;
        if (side(k) === 1) r++;
        if (k === 4 || k === 5) lower++;
      }
      const weight = Math.min(2,r) + Math.min(2,l) + Math.min(r,l) - .1 * lower;
      ringSets.push({bits, slots:Object.freeze(slots), weight});
    }
    ringSets.sort((a,b) => b.weight - a.weight);
  }
  const chosen = ringSets.find(q => (q.bits & mask) === q.bits);
  return ringCache[mask] = chosen?.slots || ringCache[0];
}
