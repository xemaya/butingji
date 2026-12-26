// 水、电、气、下沉的数值模型。不碰画面，浏览器和 node 里都能跑；看穿的“先救哪个”就是拿它往后推演
import L from './layout.js';
export const D0 = 1200;          // 开局离压溃深度多少米
export const SILL = .5;          // 门槛线：水过了就漫到隔壁
export const LINE = .62;         // 设备线：过了设备停转
export const ELEC = 0, GAS = 1, MOTOR = 2, PUMP = 3, CREW = 4;
const NC = 5, VOL = L.comps.map(c => c.vol), LINKS = L.links;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

export const TUNE = {
  pump: .054,      // 主泵总排量，舱/秒
  suck: .12,       // 单个舱抽得多快跟着水位走，浅了抽不动，所以一处漏水也会积起来
  pumpDark: .40,   // 停电时靠备用电池剩几成
  pumpWet: .35,    // 泵舱淹了剩几成
  spill: .55,      // 漫过门槛后的流速
  press: .85,      // 水压从开局到压溃，漏得多出这么多倍
  sink: 1.2,       // 什么都没坏也会往下沉，米/秒
  thrust: 1.8,     // 推进停了多沉多少
  weight: 2.6,     // 一整舱水多沉多少
  core: 8,         // 阀芯拆开、液压全失时
  rise: 4.4,       // 抛载之后往上走
  trap: .72,       // 封住的舱里空气被压住，水灌到这里就进不去了
  mul: .93, hardMul: 1.34, hardLeak: 1.30,
  o2: .0015, o2Dark: .00094, o2Scrub: .0034, o2Fire: .0065,
};

// 每帧由没修好的故障填一遍
export const blank = () => ({ leak: [0, 0, 0, 0, 0], fuse: false, main: false, motor: 1, pump: 1, scrub: true, fire: 0, core: false, rise: false, trip: Infinity });

export class Sim {
  constructor(hard) { this.hard = !!hard; this.lv = [0, 0, 0, 0, 0]; this.sealed = [false, false, false, false, false]; this.d = D0; this.o2 = 1; this.vs = 0; this.net = [0, 0, 0, 0, 0]; this.flow = LINKS.map(() => 0); this.out = [0, 0, 0, 0, 0]; this.power = true; this.pumpEff = 1; this.motorEff = 1; this.scrub = true; this.t = 0; }
  clone() { const s = Object.create(Sim.prototype); Object.assign(s, this); s.lv = this.lv.slice(); s.sealed = this.sealed.slice(); s.net = this.net.slice(); s.flow = this.flow.slice(); s.out = this.out.slice(); return s; }
  ok(k) { return !this.sealed[k] && this.lv[k] < LINE; }
  get press() { return 1 + TUNE.press * (1 - clamp(this.d / D0)); }
  step(dt, e) {
    const T = TUNE, lv = this.lv, was = lv.slice(), hm = this.hard ? T.hardMul : T.mul; this.t += dt;
    if ((e.trip -= dt) < 0) e.fuse = true;
    this.power = !e.fuse && !e.main && this.ok(ELEC);
    this.pumpEff = e.main || this.sealed[PUMP] ? 0 : e.pump * (this.power ? 1 : T.pumpDark) * (lv[PUMP] < LINE ? 1 : T.pumpWet);
    this.motorEff = this.power && this.ok(MOTOR) ? e.motor : 0; this.scrub = e.scrub && this.ok(GAS);
    // 进水
    const pm = this.press * (this.hard ? T.hardLeak : 1); for (let k = 0; k < NC; k++) lv[k] += e.leak[k] * pm * dt / VOL[k] * (this.sealed[k] ? 1 - ease(T.trap - .1, T.trap, lv[k]) : 1 - ease(.9, 1, lv[k]));
    // 主泵：按水位分给没封的舱
    let w = 0; const ws = lv.map((v, k) => { const q = v > .002 && !this.sealed[k] ? .18 + v : 0; w += q; return q; }); let cap = T.pump * this.pumpEff * dt;
    for (let k = 0; k < NC; k++) { const o = w ? Math.min(lv[k] * VOL[k], cap * ws[k] / w, T.suck * (lv[k] + .004) * VOL[k] * dt) : 0; lv[k] -= o / VOL[k]; this.out[k] = o / dt; }
    // 漫过门槛：横着找平，竖着往下灌（下面满了就灌不进去）
    LINKS.forEach(([a, b, ty], i) => { this.flow[i] = 0; if (this.sealed[a] || this.sealed[b]) return; const ha = Math.max(0, lv[a] - SILL), hb = Math.max(0, lv[b] - SILL); let q = ty === 'v' ? T.spill * ha * (1 - ease(.86, .98, lv[b])) : T.spill * .6 * (ha - hb); q *= dt; if (q > 0) { q = Math.min(q, ha * VOL[a] * .5); } else q = -Math.min(-q, hb * VOL[b] * .5); lv[a] -= q / VOL[a]; lv[b] += q / VOL[b]; this.flow[i] = q / dt; });
    let W = 0; for (let k = 0; k < NC; k++) { lv[k] = clamp(lv[k]); W += lv[k] * VOL[k]; this.net[k] += ((lv[k] - was[k]) / dt - this.net[k]) * Math.min(1, dt * 2.5); }
    // 下沉
    let want = e.rise ? T.rise - W * T.weight - (1 - this.motorEff) * T.thrust * .6 : -(T.sink + T.thrust * (1 - this.motorEff) + T.weight * W + (e.core ? T.core : 0)); if (want < 0) want *= hm; this.want = want;
    this.vs += (want - this.vs) * (1 - Math.exp(-dt * 1.4)); this.d = clamp(this.d + this.vs * dt, 0, D0 * 1.4);
    // 氧气
    this.o2 = clamp(this.o2 - dt * (this.hard ? 1.15 : 1) * (T.o2 + (this.power ? 0 : T.o2Dark) + (this.scrub ? 0 : T.o2Scrub) + e.fire * T.o2Fire));
  }
}

// 往后推演：返回少掉多少米（氧气也折成米），以及每个舱多少秒后过门槛线、设备线
export function ahead(sim, e, H = 25, dt = .5) {
  const s = sim.clone(), q = Object.assign({}, e, { leak: e.leak.slice() }), sill = [], line = [], d0 = s.d; let bad = 0;
  for (let t = 0; t < H; t += dt) { s.step(dt, q); for (let k = 0; k < NC; k++) { if (sill[k] == null && s.lv[k] >= SILL) sill[k] = t + dt; if (line[k] == null && s.lv[k] >= LINE) line[k] = t + dt; if (s.lv[k] >= LINE && !s.sealed[k]) bad += dt * (k === CREW ? 3 : 1.2); } if (!s.power) bad += dt * 1.5; }
  let W = 0; s.lv.forEach((v, k) => W += v * VOL[k]);
  return { loss: d0 - s.d + (sim.o2 - s.o2) * 500 + bad + W * 26 * (1 + s.press), sill, line };
}
