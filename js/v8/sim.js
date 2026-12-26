// 领先、水温、加速和减速、赛道的数值模型。不碰画面，浏览器和 node 里都能跑；故障牌先排哪个，就是拿它往后推演
import L from './layout.js';
export const D0 = 100;      // 领先条满格是多少米
export const WARN = .80;    // 红线：过了这里开始敲缸、掉劲，毛病来得更密，头像那一圈变红
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, soft = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const LAP = L.track.reduce((a, q) => a + q[1], 0);
const SEG = []; { let t = 0; for (const [k, d] of L.track) { SEG.push({ c: k === 'c', a: t, b: t + d }); t += d; } }
export const CORNERS = SEG.filter(q => q.c);

export const TUNE = {
  start: 80,         // 开局领先多少米
  gain: [1.5, .7],   // 加速、什么都没坏：直道、弯里每秒涨几米
  loss: [8.5, 3.4],  // 力气全没了每秒丢几米；少一成就丢一成
  slow: [4.0, .8],   // 减速：直道、弯里每秒丢几米
  heat: .053,        // 加速时每秒升多少。大约十五秒从五成到红线
  idle: .22,         // 减速时还发几成的热
  late: .10,         // 越往后越热：到最后多出一成
  cool: .044,        // 散热，跟着水温走
  rest: .078,        // 减速时每秒另外多降多少：两三秒就看得见水温退下来
  bend: .70,         // 弯里少发一点热
  over: .76,         // 过了红线升得慢一点：头像红了，还来得及换
  knock: .60,        // 水温到顶时掉几成力
  boil: 6,           // 开锅：发动机自己断油几秒
  after: .84,        // 开锅以后水温回到哪
  every: { red: [5, 7], fast: [10, 13], slow: [12, 15] }, // 隔几秒来一处毛病：过了红线、平常加速、减速
  cap: { fast: 3, slow: 1 }, // 最多同时坏几处。严苛加速时多一处
  row: 2.4,          // 停掉一排丢几个缸的力：真停了四个，另一排踩到底补回来一点
  back: 2.6,         // 修好一处往前窜的快慢，米/秒
  fix: [0, .8, 2, 3.4, 5], // 修好一处按评分涨几米：失手、勉强、合格、到位、精准
  near: [2.2, .3],   // 落后时修好一处涨得多，领先时涨得少：没有领先时乘多少、领先满时乘多少
  push: .11,         // 剧情把水温往上推的快慢，每秒
  close: .5,         // 标准里快被追上时，加速着丢得慢一点：险，但还救得回来。过热、断油和减速不算
  hunt: [4.4, .45],  // 拆缸盖那段：离得还远，后车每秒至少追近几米；贴上来以后每秒最多再近几米。磨蹭一分钟以上才会输
  chase: 5,          // 最后一圈后车追近的快慢，米/秒
  hard: 1.45, hardHeat: 1.10, hardFix: .8, hardEvery: .85, // 严苛：丢得快、热得快、修好涨得少、毛病更密
};
// 每帧由没修好的故障填一遍。dead 少几个缸的力，cut 近的一排停了，cool 散热剩几成，hot 多发多少热，pow 还剩几成力，drag 每秒多丢几米，stuck 加速减速键按不动
export const blank = () => ({ dead: 0, cut: false, cool: 1, hot: 1, pow: 1, drag: 0, stuck: false });

export class Sim {
  constructor(hard) { Object.assign(this, { hard: !!hard, d: TUNE.start, T: .45, s: 0, lap: 0, slow: false, cut: 0, thr: 1, rpm: 1, brew: 0, bank: 0, vs: 0, t: 0, age: 0, bend: 0, pow: 1, boils: 0, ev: null, slows: 0, eased: 0, red: 0, hot: 0, gap: 0, hunt: 0, clog: .93, still: 0 }); } // brew：下一处毛病攒到几成；hot：剧情要把水温推到几成；gap：后车追到差多少米；clog：铜圈堵着水道，散热打个折；still：续命针还管几秒
  clone() { return Object.assign(Object.create(Sim.prototype), this); }
  // 离弯还有几秒：正数是还没到，负数是已经在弯里、还剩几秒出弯
  get next() { let b = 1e9; for (const c of CORNERS) { if (this.s >= c.a && this.s < c.b) return -(c.b - this.s); b = Math.min(b, (c.a - this.s + LAP) % LAP); } return b; }
  get turn() { let v = 0; for (const c of CORNERS) v = Math.max(v, soft(c.a - .5, c.a + .5, this.s) * (1 - soft(c.b - .5, c.b + .5, this.s))); return v; }
  ease(e) { return !e.stuck && this.cut <= 0; }             // 加速减速键现在按得动吗
  set(slow) { if (slow && !this.slow) this.slows++; this.slow = !!slow; }
  get mode() { return this.slow ? 'slow' : this.T > WARN ? 'red' : 'fast'; }
  get cap() { return TUNE.cap[this.slow ? 'slow' : 'fast'] + (this.hard && !this.slow ? 1 : 0); }
  roll() { this.brew = 0; this.luck = Math.random(); } // 刚坏了一处，重新攒
  // 续命针管着的几秒：坏处不拖累，水温不涨，领先不掉也不涨，不添新毛病。减速照样丢领先、照样降温
  halt(dt, e) { const { d, T, brew, bank } = this, q = this.still; this.still = 0; this.step(dt, { ...blank(), cut: e.cut, stuck: e.stuck }); Object.assign(this, { still: Math.max(0, q - dt), brew, bank, ev: null, T: Math.min(T, this.T) }); if (this.slow || this.cut > 0) this.d = Math.min(d, this.d); else { this.d = d; this.vs = 0; } }
  step(dt, e) {
    if (this.still > 0) { this.halt(dt, e); return; }
    const U = TUNE; this.t += dt; this.s += dt; if (this.s >= LAP) { this.s -= LAP; this.lap++; } const c = this.bend = this.turn, at = ([a, b]) => lerp(a, b, c);
    if (e.stuck) this.slow = false; if (this.slow) this.eased += dt; if (this.T > WARN) this.red += dt;
    if (this.cut > 0) this.cut -= dt; const go = this.cut > 0 || this.slow ? 0 : 1; this.thr += (go - this.thr) * (1 - Math.exp(-dt * 6));
    const cyl = 1 - Math.min(7, (e.cut ? U.row : 0) + e.dead) / 8, kn = 1 - U.knock * soft(WARN, 1.02, this.T); this.pow = cyl * e.pow * kn;
    const fast = at(U.gain) - at(U.loss) * (1 - this.pow), ease = -at(U.slow) * (this.cut > 0 ? 1.25 : 1); let want = lerp(ease, fast, this.thr) - e.drag - (this.gap && this.d > this.gap ? U.chase : 0); if (this.hunt) want = this.d > this.hunt ? Math.min(want, -U.hunt[0]) : this.cut > 0 || this.slow ? want : Math.max(want, -U.hunt[1]);
    if (want < 0) want *= this.hard ? U.hard : this.thr > .5 && this.cut <= 0 && this.T < WARN + .06 ? lerp(U.close, 1, clamp(this.d / 24)) : 1; const b = Math.min(this.bank, U.back * dt); this.bank -= b;
    this.vs += (want + b / dt - this.vs) * (1 - Math.exp(-dt * 2.6)); this.d = clamp(this.d + this.vs * dt, 0, D0 * 1.6);
    const h = U.heat * (1 + U.late * this.age) * (this.hard ? U.hardHeat : 1) * lerp(1, U.bend, c) * (this.cut > 0 ? 0 : lerp(U.idle, 1, this.thr)) * e.hot * (e.cut ? .62 : 1) * lerp(1, this.hard ? 1 : U.over, soft(WARN - .02, WARN + .04, this.T)), ez = 1 - this.thr; this.T = Math.max(.25, this.T + (h - U.cool * e.cool * this.clog * this.T - ez * U.rest * (.45 + .55 * e.cool) * clamp((this.T - .25) * 3) + (this.hot && !this.slow ? U.push : 0)) * dt); if (this.hot && this.T >= this.hot) this.hot = 0;
    this.rpm += (lerp(1, .5, c) * (.42 + .58 * this.thr) * (e.cut ? .8 : 1) - this.rpm) * (1 - Math.exp(-dt * 3));
    const [ia, ib] = U.every[this.mode]; this.luck ??= Math.random(); this.brew += dt / (lerp(ia, ib, this.luck) * (this.hard ? U.hardEvery : 1)); this.ev = this.brew >= 1 ? 'crack' : null; // 快慢跟着此刻的水温和档位走，攒满就再坏一处
    if (this.T >= 1) { this.T = U.after; this.cut = U.boil; this.boils++; this.ev = 'boil'; }
  }
}
// 往后推演：二十秒里少掉多少米，开锅和过热也折成米；boil 是多少秒后开锅
export function ahead(sim, e, H = 20, dt = .25) {
  const s = sim.clone(), d0 = s.d, n0 = s.boils, r0 = s.red; s.hot = s.gap = s.hunt = s.still = 0; s.slow = false; let boil = null; for (let t = 0; t < H; t += dt) { s.step(dt, e); if (s.ev === 'boil' && boil == null) boil = t + dt; }
  return { loss: d0 - s.d + (s.boils - n0) * 8 + Math.max(0, s.T - .55) * 34 + (s.red - r0) * .5, boil };
}
