// 领先、水温、油门、赛道的数值模型。不碰画面，浏览器和 node 里都能跑；故障牌先排哪个，就是拿它往后推演
import L from './layout.js';
export const D0 = 100;      // 开局领先多少米
export const WARN = .80;    // 红线：过了这里开始敲缸、掉劲，头像那一圈变红
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, soft = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const LAP = L.track.reduce((a, q) => a + q[1], 0);
const SEG = []; { let t = 0; for (const [k, d] of L.track) { SEG.push({ c: k === 'c', a: t, b: t + d }); t += d; } }
export const CORNERS = SEG.filter(q => q.c);

export const TUNE = {
  straight: 9.3,   // 直道上，力气少一成每秒丢将近一米
  corner: .18,     // 弯里谁都快不了，丢得少
  rival: .06,      // 后车本来就快一点，什么都没坏也往下掉
  lift: .05,       // 松油以后油门还剩几成
  roll: .32,       // 不给油也还能靠惯性跑：速度不会一下子掉光
  heat: .043,      // 满油门每秒升多少
  late: .34,       // 越往后越热：到最后多出三成多
  cool: .044,      // 散热，跟着水温走
  rest: .078,      // 按着松油，每秒另外多降多少：两三秒就看得见水温退下来
  bend: .45,       // 弯里油门只用到几成
  knock: .60,      // 水温到顶时掉几成力
  boil: 7.5,       // 开锅：发动机自己断油几秒
  after: .88,      // 开锅以后水温回到哪
  stress: .42,     // 过热攒多快，攒满一次就再坏一处
  row: 2.7,          // 停掉一排丢几个缸的力：真停了四个，另一排踩到底补回来一点
  back: 2.6,       // 修好一处往前窜的快慢，米/秒
  fix: [0, .9, 2.2, 4, 6], // 修好一处按评分涨几米：失手、勉强、合格、到位、精准
  near: [2.3, .28],  // 落后时修好一处涨得多，领先时涨得少：没有领先时乘多少、领先满时乘多少
  push: .085,      // 剧情把水温往上推的快慢，每秒
  close: .45,      // 标准里快被追上时，再丢就慢一点：险，但还救得回来。过热和断油不算
  chase: 5.5,      // 最后一圈后车追近的快慢，米/秒
  hard: 1.72, hardHeat: 1.10, hardFix: .8, // 严苛：丢得快、热得快、修好涨得少
};
// 每帧由没修好的故障填一遍。dead 少几个缸的力，cut 近的一排停了，cool 散热剩几成，hot 多发多少热，stuck 油门卡在全开
export const blank = () => ({ dead: 0, cut: false, cool: 1, hot: 1, pow: 1, drag: 0, wear: 1, stuck: false });

export class Sim {
  constructor(hard) { this.hard = !!hard; this.d = D0; this.T = .42; this.s = 0; this.lap = 0; this.lift = false; this.cut = 0; this.thr = 1; this.rpm = 1; this.str = 0; this.bank = 0; this.vs = 0; this.t = 0; this.age = 0; this.bend = 0; this.pow = 1; this.boils = 0; this.ev = null; this.lifts = 0; this.held = 0; this.hot = 0; this.gap = 0; this.clog = .93; } // hot：剧情要把水温推到几成；gap：后车追到差多少米；clog：铜圈堵着水道，散热打个折
  clone() { const s = Object.create(Sim.prototype); return Object.assign(s, this); }
  // 离弯还有几秒：正数是还没到，负数是已经在弯里、还剩几秒出弯
  get next() { let b = 1e9; for (const c of CORNERS) { if (this.s >= c.a && this.s < c.b) return -(c.b - this.s); b = Math.min(b, (c.a - this.s + LAP) % LAP); } return b; }
  get turn() { let v = 0; for (const c of CORNERS) v = Math.max(v, soft(c.a - .5, c.a + .5, this.s) * (1 - soft(c.b - .5, c.b + .5, this.s))); return v; }
  ease(e) { return !e.stuck && this.cut <= 0; }              // 现在松得了油吗
  setLift(on) { if (on && !this.lift) this.lifts++; this.lift = !!on; } // 按住就松，松手就踩回去
  step(dt, e) {
    const U = TUNE; this.t += dt; this.s += dt; if (this.s >= LAP) { this.s -= LAP; this.lap++; } const c = this.bend = this.turn, W = lerp(1, U.bend, c);
    if (this.lift) { this.held += dt; if (e.stuck) this.lift = false; }
    if (this.cut > 0) this.cut -= dt; const go = this.cut > 0 ? 0 : this.lift ? U.lift : 1; this.thr += (go - this.thr) * (1 - Math.exp(-dt * 7));
    const cyl = 1 - Math.min(7, (e.cut ? U.row : 0) + e.dead) / 8, kn = 1 - U.knock * soft(WARN, 1.02, this.T); this.pow = cyl * e.pow * kn;
    let want = lerp(U.straight, U.corner, c) * (this.pow * lerp(U.roll, 1, this.thr) - 1) - U.rival - e.drag - (this.gap && this.d > this.gap ? U.chase : 0); if (this.hard) want *= U.hard; else if (want < 0 && this.cut <= 0 && this.T < WARN + .06) want *= lerp(U.close, 1, clamp(this.d / 24)); const b = Math.min(this.bank, U.back * dt); this.bank -= b;
    this.vs += (want + b / dt - this.vs) * (1 - Math.exp(-dt * 2.2)); this.d = clamp(this.d + this.vs * dt, 0, D0 * 1.6);
    const h = U.heat * (1 + U.late * this.age) * (this.hard ? U.hardHeat : 1) * W * this.thr * e.hot * (e.cut ? .62 : 1); this.T = Math.max(.2, this.T + (h - U.cool * e.cool * this.clog * this.T - (this.lift ? U.rest * (.4 + .6 * e.cool) : 0) + (this.hot && !this.lift ? U.push : 0)) * dt); if (this.hot && this.T >= this.hot) this.hot = 0;
    this.rpm += (W * (.42 + .58 * this.thr) * (e.cut ? .8 : 1) - this.rpm) * (1 - Math.exp(-dt * 3));
    this.str += Math.max(0, this.T - WARN + .04) * U.stress * e.wear * dt; this.ev = null; if (this.str >= 1) { this.str = 0; this.ev = 'crack'; }
    if (this.T >= 1) { this.T = U.after; this.cut = U.boil; this.lift = false; this.boils++; this.ev = 'boil'; }
  }
}
// 往后推演：二十秒里少掉多少米，开锅和过热也折成米；boil 是多少秒后开锅
export function ahead(sim, e, H = 20, dt = .25) {
  const s = sim.clone(), d0 = s.d, n0 = s.boils; s.hot = s.gap = 0; s.lift = false; let boil = null; for (let t = 0; t < H; t += dt) { s.step(dt, e); if (s.ev === 'boil' && boil == null) boil = t + dt; }
  return { loss: d0 - s.d + (s.boils - n0) * 8 + Math.max(0, s.T - .55) * 34 + s.str * 6, boil };
}
