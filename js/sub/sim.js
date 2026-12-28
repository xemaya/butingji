// 水、桨、泵的数值模型。不碰画面，浏览器和 node 里都能跑
// 一条规矩四场通用：推进时电给了桨，主泵停着，破口吃水，底下两个舱的旧伤也往里渗；悬停时泵抽水
import L from './layout.js';
export const D0 = 1200;
export const SILL = .5, LINE = .62, RED = .65;   // LINE：舱里那道红线。四个设备舱有一个过了线，水就往载人球里灌；载人球过线，人就淹了
export const ELEC = 0, GAS = 1, MOTOR = 2, PUMP = 3, CREW = 4;
const NC = 5;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, lerp = (a, b, k) => a + (b - a) * k;

export const TUNE = {
  hover: .5, rush: 1.7,       // 同一处破口，悬停时、推进时各漏几倍
  seep: .030,                 // 推进时，推进舱和泵舱的旧伤每秒各渗进几成
  pump: .058, dark: .5,       // 悬停时主泵每个舱每秒抽几成；停电剩几成劲
  over: .105, slack: .25, bail: .10, // 过了红线，推进时载人球每秒灌进几成；停下来以后打几折，还救得回来；退回线下，每秒排掉几成
  hard: 1.15,                 // 严苛多漏几成
  spin: 2.6, stop: 3.4,       // 桨转起来、停下来有多快
  choke: .38, calm: .08, slip: .94, // 刚停下马上又推，桨在自己搅的水里空转：每回加几成，每秒退几成，全空转时起桨慢几成
  // 往上浮：start 从多深开始；push、idle 推进时、悬停时每秒升几米；wet 四个舱里每多一舱水慢几成；ball、swell 推进时载人球、鼓起来的舱每秒涨几成；
  // bat 推进、悬停每秒耗几成电；jolt 每次起桨多耗几成；tow 被拖缆挂住剩几成劲；heavy 破了的舱算几舱水；hard 严苛多几成
  up: { start: 600, push: 17.5, idle: 1.2, wet: .20, ball: .046, vent: .30, swell: .105, bat: [.0108, .0078], jolt: .008, tow: .72, heavy: 1.5, hard: 1.12 },
};
// 每帧由没修好的故障填一遍
export const blank = () => ({ leak: [0, 0, 0, 0, 0], fuse: false, black: false, motor: 1, pump: 1, can: false, thin: false, fire: 0, heavy: 0, seep: 0, sea: false, rise: false });

export class Sim {
  constructor(hard) {
    Object.assign(this, { hard: !!hard, d: 760, vs: 0, t: 0, on: false, push: 0, still: 0, power: true, pumpEff: 1, motorEff: 1, strong: 1, ev: null, flips: 0, up: null, hang: true, cut: new Set(), hush: false, seepy: 1, shut: false, air: 0, stuck: 0, faint: 0, trim: false, choke: 0 });
    for (const k of ['lv', 'net', 'out']) this[k] = Array(NC).fill(0); this.flow = L.links.map(() => 0);
  }
  set(on) { if (on === this.on) return false; this.on = on; this.flips++; return true; }
  get press() { return 1.15; }
  // 最靠近红线的那个舱，走到了几成。1 就是到线
  get danger() { return Math.max(...this.lv.slice(0, 4)) / LINE; }
  get flooding() { return this.danger >= 1; }
  // 每个设备舱全力推进时，每秒涨几成
  rates(e, push = 1) { const T = TUNE, h = this.hard ? T.hard : 1; return [0, 1, 2, 3].map(k => (e.leak[k] * lerp(T.hover, T.rush, push) + (k === MOTOR || k === PUMP ? T.seep * this.seepy * push : 0)) * h - T.pump * this.strong * (1 - push) * (this.lv[k] > .002 ? 1 : 0)); }
  // 照现在的船况一直推，还有几秒到红线
  left(e) { if (this.flooding) return 0; let t = 99; this.rates(e).forEach((r, k) => { if (r > 1e-4) t = Math.min(t, (LINE - this.lv[k]) / r); }); return t; }
  step(dt, e) {
    if (this.up) return this.float(dt, e);
    const T = TUNE, lv = this.lv, was = lv.slice(), held = this.still > 0, H = this.hard ? T.hard : 1; this.t += dt; this.still = Math.max(0, this.still - dt); this.choke = Math.max(0, this.choke - T.calm * dt); this.ev = null;
    this.power = !e.fuse && !e.black; this.motorEff = this.power ? e.motor : 0; const to = this.on && this.motorEff > 0 ? 1 : 0; this.push += clamp(to - this.push, -T.stop * dt, T.spin * (1 - T.slip * this.choke) * dt); const p = this.push;
    this.pumpEff = e.black ? 0 : this.strong * e.pump * (this.power ? 1 : T.dark) * (1 - p); this.flow.fill(0); let over = 0;
    for (let k = 0; k < 4; k++) {
      const q = held ? 0 : (e.leak[k] * lerp(T.hover, T.rush, p) + (k === MOTOR || k === PUMP ? T.seep * this.seepy * p : 0)) * H * (1 - ease(.72, .90, lv[k])), o = Math.min(lv[k], T.pump * this.pumpEff * dt); lv[k] += q * dt - o; this.out[k] = o / dt;
      if (lv[k] > LINE && !held) { const v = ease(LINE, LINE + .03, lv[k]); over = Math.max(over, v); const via = k === ELEC ? [0, 4] : k === MOTOR ? [1, 5] : k === GAS ? [4] : [5]; for (const i of via) this.flow[i] = Math.max(this.flow[i], .05 * v); } // 过了线，水顺着舱间的口子一路流到载人球
    }
    if (e.leak[CREW] && !held) lv[CREW] += e.leak[CREW] * (this.trim ? 1 : lerp(T.hover, T.rush, p) * H) * dt; if (over) lv[CREW] += T.over * over * H * lerp(T.slack, 1, p) * dt; else if (!held && !this.trim) { // trim：前舱的水是自己放进来的，不往外排
      const o = Math.min(lv[CREW], T.bail * dt * (e.leak[CREW] ? .35 : 1)); lv[CREW] -= o; }
    for (let k = 0; k < NC; k++) { lv[k] = clamp(lv[k]); this.net[k] += ((lv[k] - was[k]) / dt - this.net[k]) * Math.min(1, dt * 2.5); }
  }
  // ---- 往上浮。推进升得快，外面压力掉得快，封死的舱和载人球就鼓；悬停不再鼓，电照样耗 ----
  lift(bat = 1) { this.up = { h: TUNE.up.start, start: TUNE.up.start, bat, gas: [0, 0, 0, 0, 0], broken: [0, 0, 0, 0], slow: [0, 0, 0, 0], drag: 0, pop: -1, vent: 0 }; this.vs = 0; }
  get weight() { const u = this.up; return this.lv.slice(0, 4).reduce((a, v, k) => a + (u.broken[k] ? TUNE.up.heavy : v), 0); }
  get rise() { const U = TUNE.up, u = this.up; return U.push * Math.max(.25, 1 - U.wet * this.weight) * (1 - U.tow * u.drag); } // 现在的船况，推进能升多快
  // 照现在的样子一直推，还能升多少米：哪块玻璃先走满，或者电先耗光
  get ball() { return TUNE.up.ball * (this.up.vent ? TUNE.up.vent : 1); } // 载人球鼓多快：接上泄气管，它自己往外放
  climb() { const U = TUNE.up, u = this.up, H = this.hard ? U.hard : 1; let t = u.bat / (U.bat[0] * H); u.gas.forEach((v, k) => { const q = k === CREW ? this.ball : u.broken[k] ? 0 : U.swell * u.slow[k]; if (q) t = Math.min(t, (1 - v) / (q * H)); }); return Math.max(0, t) * this.rise; }
  float(dt, e) {
    const T = TUNE, U = T.up, u = this.up, lv = this.lv, was = lv.slice(), held = this.still > 0, H = this.hard ? U.hard : 1; this.t += dt; this.still = Math.max(0, this.still - dt); this.choke = Math.max(0, this.choke - T.calm * dt); this.ev = null; u.pop = -1; this.power = u.bat > 0; this.motorEff = this.power ? 1 : 0;
    this.push += clamp((this.on ? 1 : 0) - this.push, -T.stop * dt, T.spin * (1 - T.slip * this.choke) * dt); const p = this.push; this.pumpEff = .6 * (1 - p); const to = lerp(U.idle * (1 - u.drag), this.rise, p); this.vs += (to - this.vs) * (1 - Math.exp(-dt * 2.2)); this.flow.fill(0); if (held) return; u.h = Math.max(0, u.h - this.vs * dt);
    for (let k = 0; k < 4; k++) {
      if (u.broken[k]) { lv[k] = Math.min(.96, lv[k] + dt * 1.4); continue; } // 封死在这一舱，水不往别处走
      if (e.leak[k] > .01) { u.gas[k] = Math.max(0, u.gas[k] - dt * 1.6); lv[k] = Math.max(.03, lv[k] - dt * .055); } // 拧松了：气把水从口子里顶出去，船轻了
      else if ((u.gas[k] += U.swell * u.slow[k] * p * H * dt) >= 1) { u.gas[k] = 0; u.broken[k] = 1; u.pop = k; this.ev = 'pop'; }
    }
    u.gas[CREW] = clamp(u.gas[CREW] + (this.ball * p * H - (u.vent && u.gas[CREW] > .12 ? .30 : 0)) * dt); lv[CREW] = Math.max(0, lv[CREW] - .05 * dt); u.bat = Math.max(0, u.bat - lerp(U.bat[1], U.bat[0], p) * H * dt); for (let k = 0; k < NC; k++) this.net[k] += ((lv[k] - was[k]) / dt - this.net[k]) * Math.min(1, dt * 2.5);
  }
}
