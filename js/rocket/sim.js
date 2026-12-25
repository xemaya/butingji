// 燃料、推力、壁温、结冰的数值模型。不碰画面，浏览器和 node 里都能跑；看穿的“先救哪个”就是拿它往后推演
export const F0 = 240;           // 开局多少吨燃料
export const CARD = .45;         // 冰长到这里才算坏处，出故障牌
export const RED = .72;          // 壁红到这里就会自己裂开
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

export const TUNE = {
  time: 165,        // 推力一直是满的，多少秒入轨
  grav: .30,        // 地球往回拽：推力有这么一截只是用来不往下掉
  burn: .50,        // 满推力每秒烧几吨
  idle: .40,        // 推力再小也省不掉的那部分
  cool: .30,        // 加冷每秒多用几吨
  coolGain: .9,     // 加冷时冷却多几成
  coolThrust: .05,  // 加冷分走的推力
  base: .22, slope: .95, cap: 1.5, up: .095, down: .11,   // 壁温：平时停在哪、冷却少一成升多少、最多冲到哪、升和降的快慢
  zone: [1, 1.12, .95],
  shake: .45, lean: .55, seamHeat: .22,                    // 抖动、火焰偏、裂缝各多给多少热
  tube: .12, tubeCool: .24, // 冷却管断了，那一段壁只剩几成冷却；这时候加冷，能从旁边的管子多补回来几成
  ice: [.0085, .0078, .0072], iceUp: .7, iceCool: 1.8, iceLeak: .8, // 每秒长多少冰；越厚长得越快；加冷时、旁边漏燃料时再快这么多
  open: .55, jam: .22,                                     // 冰刚好长满时阀还开几成；冻死以后还剩几成
  melt: .36, warm: .32, warmFor: 6,                        // 热风每秒化多少；吹过的地方冷却也变热，壁跟着红，几秒后才缓过来
  wear: .45,        // 断叶的泵转不满
  press: .60,       // 燃料箱压力不够，两台泵都转不满
  seamThrust: .10, holeThrust: .15, holeLeak: 1.1, seamLeak: .7,
  fast: 10, fill: 1.8, // 看穿以后手快几秒；严苛时看穿攒得快几成
  split: 3,       // 壁红着撑几秒就裂
  hard: 1.4, hardHeat: 1.12, hardIce: 1.25,
};
// 每帧由没修好的故障填一遍
export const blank = () => ({ leak: 0, near: [0, 0, 0], tube: [1, 1, 1], seam: [0, 0, 0], shake: 0, lean: 0, press: 1, wear: [1, 1], off: [0, 0], blow: -1, melt: 1, hold: [0, 0, 0], cap: [1, 1, 1] });

export class Sim {
  constructor(hard) { this.hard = !!hard; this.fuel = F0; this.v = 0; this.T = [.2, .28, .18]; this.ice = [0, 0, 0]; this.jam = [0, 0, 0]; this.hole = [0, 0, 0]; this.red = [0, 0, 0]; this.spd = [1, 1]; this.cool = 0; this.cold = 0; this.warm = 0; this.frost = 0; this.thrust = 1; this.use = .6; this.dv = 0; this.reach = 9; this.t = 0; }
  clone() { const s = Object.create(Sim.prototype); Object.assign(s, this); for (const k of ['T', 'ice', 'jam', 'hole', 'red', 'spd']) s[k] = this[k].slice(); return s; }
  open(k) { return this.jam[k] ? TUNE.jam : 1 - (1 - TUNE.open) * ease(CARD - .05, 1, this.ice[k]); } // 这个阀还开几成
  get hot() { return Math.max(...this.T); }
  step(dt, e) {
    const Q = TUNE, H = this.hard; this.t += dt; this.cold += ((this.cool ? 1 : 0) - this.cold) * Math.min(1, dt * 2.2);
    // 泵和阀
    for (let k = 0; k < 2; k++) { const to = e.off[k] ? 0 : e.press * e.wear[k]; this.spd[k] += (to - this.spd[k]) * Math.min(1, dt * (to < this.spd[k] ? 1.1 : 1.8)); }
    const a = this.spd[0] * this.open(0), b = this.spd[1] * this.open(1), flow = (a + b) / 2, holes = this.hole[0] + this.hole[1] + this.hole[2], seams = e.seam[0] + e.seam[1] + e.seam[2];
    this.flow = flow; this.thrust = Math.max(.02, flow * (1 - Q.seamThrust * seams) * (1 - Q.holeThrust * holes) * (1 - .08 * e.lean) * (1 - .06 * e.shake) * (1 - Q.coolThrust * this.cold));
    // 往轨道上冲。推力小了，光是不往下掉就要用去大半
    this.dv = (this.thrust * (1 + Q.grav) - Q.grav) / Q.time; this.v = Math.max(0, this.v + this.dv * dt);
    this.use = Q.burn * (Q.idle + (1 - Q.idle) * this.thrust) + (e.leak + holes * Q.holeLeak + seams * Q.seamLeak) * (H ? Q.hard : 1) + Q.cool * this.cold * (.4 + .6 * flow); this.fuel = Math.max(0, this.fuel - this.use * dt);
    this.reach = this.dv > 1e-5 ? this.v + this.fuel / this.use * this.dv : this.v; // 照现在这样烧下去，燃料够飞到哪
    // 热风：吹化一处冰，也把冷却吹热了
    this.warm = clamp(this.warm + (e.blow >= 0 ? dt * (e.blow === 2 ? .75 : .5) : -dt / Q.warmFor));
    if (e.blow >= 0) this.ice[e.blow] = Math.max(0, this.ice[e.blow] - dt * Q.melt * e.melt);
    // 壁温：给它的热和带走的热一比。加冷、冷却阀结冰、停一台泵都在这里碰头
    const cf = Math.max(.02, flow * this.open(2) * (1 + Q.coolGain * this.cold) * (1 - Q.warm * this.warm));
    for (let z = 0; z < 3; z++) {
      const heat = (.7 + .3 * this.thrust) * Q.zone[z] * (H ? Q.hardHeat : 1) * (1 + Q.shake * e.shake + (z ? .3 : 1) * Q.lean * e.lean) + Q.seamHeat * e.seam[z], tb = e.tube[z] < 1 ? e.tube[z] + Q.tubeCool * this.cold : 1, to = clamp(Q.base + Q.slope * (heat / (cf * tb) - 1), .04, Q.cap);
      this.T[z] += (to - this.T[z]) * dt * (to > this.T[z] ? Q.up : Q.down); if (this.T[z] >= 1) { if (e.hold[z] || this.hole[z]) this.T[z] = .995; else { this.hole[z] = 1; this.T[z] = .80; } } if (this.hole[z]) this.T[z] = Math.min(this.T[z], .80);
      this.red[z] = this.T[z] > RED && !this.hole[z] ? this.red[z] + dt : Math.max(0, this.red[z] - dt * 2); // 红了多久。到 TUNE.split 秒就裂一道，由机器去添故障
    }
    // 结冰：什么都不做也在长，加冷长得更快
    if (this.frost) for (let k = 0; k < 3; k++) if (k !== e.blow && !this.jam[k]) { this.ice[k] += dt * this.frost * Q.ice[k] * (H ? Q.hardIce : 1) * (1 + Q.iceUp * this.ice[k]) * (1 + Q.iceCool * this.cold) * (1 + Q.iceLeak * e.near[k]); if (this.ice[k] > e.cap[k]) this.ice[k] = e.cap[k]; if (this.ice[k] >= 1) { this.ice[k] = 1; this.jam[k] = 1; } }
  }
}

// far 是往后推演几秒：太远就把“一直没人管”当真了，反而排不准（25 秒时严苛 30 场过 2 场，10 秒时过 22 场）
// 推演到头时，还没变成损失的危险折成几吨：阀冻死、冰厚、烧穿、裂、壁还烫着；接头会被震松、停泵要付的代价由故障自己报
export const RISK = { jam: 9, ice: 4, hole: 16, crack: 4, hot: 7, shake: 10, stop: 6, far: 10, tap: 4 };
// 从现在到入轨，照平时那样还要多少吨
const need = v => (1 - clamp(v)) * TUNE.time * TUNE.burn;
// 往后推演：少掉多少吨燃料（没飞到的路、快冻死的阀、快烧穿的壁都折成吨），以及每处多少秒后冻死、烧穿
export function ahead(sim, e, H = RISK.far, dt = .25) {
  const s = sim.clone(), q = { ...e, blow: -1 }, b0 = s.fuel - need(s.v), jam = [null, null, null], burn = [null, null, null], h0 = s.hole.slice(); q.hold = [0, 0, 0]; q.cap = [1, 1, 1]; q.seam = e.seam.slice(); const crack = [0, 0, 0];
  for (let t = 0; t < H; t += dt) { s.step(dt, q); for (let k = 0; k < 3; k++) { if (jam[k] == null && s.jam[k]) jam[k] = t + dt; if (burn[k] == null && s.hole[k] && !h0[k]) burn[k] = t + dt; if (s.red[k] >= TUNE.split && !crack[k] && !q.seam[k]) { crack[k] = 1; q.seam[k] = 1; } } }
  const R = RISK; let risk = 0; for (let k = 0; k < 3; k++) risk += s.jam[k] * R.jam + s.ice[k] * R.ice + s.hole[k] * R.hole + (crack[k] || q.seam[k] > 0 ? R.crack : 0) + Math.max(0, s.T[k] - .4) * R.hot;
  return { loss: b0 - (s.fuel - need(s.v)) + risk, jam, burn, end: s };
}
