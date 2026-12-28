// 规则全是虚构的，只有几条：
//   环上只有一份电。送电：电进城，一片一片亮，线圈凉，光往坏处鼓。稳环：电进线圈，光退圆，线圈烫，灯停在原来的样子
//   环越圆送得越快。光离墙不到 NEAR 厘米，磁靴被顶死，拉不动
//   磁靴拉回来几成，光就回去几成。修好一只，光会顶向另一只偏着的。一直没人管的，越松越厉害
//   光碰墙，第一次擦过去：烧黑一块砖、灭一片灯。第二次才输。线圈烧断也输
//   空隙用厘米算，CLEAR 是满的，0 就是碰壁
import { clamp, damp, TAU } from '../kit.js';
import { CLEAR, CM, angle } from './layout.js';
import { U } from './glsl.js';
export const NEAR = 7, HOT = .68, WARN = 5;      // WARN：虚线画的是几秒以后
export const K = { grow: .92, back: 3.1, heat: .10, cool: .14, creep: .16, late: 7, slow: .07, fast: .27, off: 8.5, calm: 1.8, jolt: 1.4 };
const wrap = a => a - TAU * Math.round(a / TAU);
export class Sim {
  constructor(hard) {
    Object.assign(this, { hard: !!hard, tight: false, tk: 0, heat: .10, b: [], power: 1, city: .3, rate: 0, low: CLEAR, peak: 0, dead: '', at: 0,
      lots: [], now: -1, order: [], flow: 0, live: 1, hits: 0, marks: [], safe: 0, lean: { x: 0, y: 0 }, pull: { x: 0, y: 0 }, ease: .4, show: new Float32Array(8), dim: 1, feed: 1, warmK: 1, spot: null, t: 0, last: -9, slosh: 0, jig: 0, wheel: 0, amb: 0 }); // wheel：环灭了，靠飞轮供电；amb：没接上的几片还有几成应急灯
  }
  // 每次把电放出去，松着的地方都会往外一窜。来回乱切，窜得比退得快
  set(on) { on = !!on; if (on === this.tight) return; this.tight = on; const k = clamp(1 - (this.t - this.last) / 2.5); this.last = this.t; this.jig += k; const j = Math.max(0, this.jig - 1.2); this.slosh = Math.max(this.slosh, .25 + .75 * k); if (!on) for (const q of this.b) if (q.off > .25 && !(q.to > 0)) q.kick += K.jolt * (1 + 2.4 * k + 1.6 * j); } // jig：几秒里连着切了多少下，切得越密，光晃得越凶
  // ---- 光环的形状 ----
  bump(i) { return this.b.find(q => q.i === i); }
  // i 号磁靴被撬开：现在鼓出 cm 厘米；g 鼓得多快；hold 稳环以后最多压回到鼓着几厘米
  open(i, cm, g, hold) { const q = { i, a: angle(i), cm: 0, to: cm, g, hold, off: 1, v: 0, kick: 0, t: 0, busy: 0 }; this.b.push(q); return q; }
  // 角度 a 那边鼓出几厘米。S 可以是现在，也可以是 ahead() 算出来的几秒以后
  out(a, S = this) { let c = S.lean.x * Math.cos(a) + S.lean.y * Math.sin(a); for (const q of S.b) { const d = wrap(a - q.a); c += q.cm * Math.exp(-d * d / .16); } const p = S.spot; if (p && p.cm > 0) { const d = wrap(a - p.a); c += p.cm * Math.exp(-d * d / (p.w * p.w)); } return c; }
  gapAt(a) { return CLEAR - this.out(a); }
  gapOf(i) { return this.gapAt(angle(i)); }
  // 最窄的地方：偏掉的磁靴那几处、整个环偏过去的那边、热斑
  tightest(S = this) { let m = Infinity, at = 0; const t = a => { const c = CLEAR - this.out(a, S); if (c < m) { m = c; at = a; } }; for (const q of S.b) t(q.a); if (S.lean.x || S.lean.y) t(Math.atan2(S.lean.y, S.lean.x)); if (S.spot) t(S.spot.a); if (m === Infinity) t(0); return { gap: Math.min(CLEAR, m), a: at }; }
  get gap() { return this.tightest().gap; }
  worst() { return this.b.reduce((m, q) => q.off > 0 && (!m || q.cm > m.cm) ? q : m, null); }
  shut(i, push) { const q = this.bump(i); if (!q) return; q.off = 0; for (const o of this.b) if (o !== q && o.off) o.kick = push; }
  // 一处鼓包走 dt 秒。现在的和预告的用同一条规则
  swell(q, dt, tight, h) {
    if (!q.off) { q.cm = Math.max(0, q.cm - dt * (5 + q.cm * 3)); return; }
    if (q.to > 0) { const k = Math.min(q.to, dt * 9); q.to -= k; q.cm += k; if (q.to < .01) q.to = 0; return; }
    const lim = q.hold * q.off, over = q.cm - lim, v = tight ? over > 0 ? -K.back * clamp(over / 2, .25, 1) : .25 : q.off > .25 ? K.grow * h * q.g * (.35 + .65 * q.off) : over > 0 ? -1.4 : 0;
    q.v = damp(q.v, v, 7, dt); q.cm += q.v * dt; if (q.kick > 0) { const k = Math.min(q.kick, dt * 8); q.kick -= k; q.cm += k; } q.cm = Math.max(0, q.cm);
  }
  sway(L, dt, tight) { const k = (tight ? this.ease : 1); L.x = damp(L.x, this.pull.x * k, K.calm, dt); L.y = damp(L.y, this.pull.y * k, K.calm, dt); }
  // 照现在这样下去，几秒以后是什么形状
  ahead(T = WARN) { const S = { b: this.b.map(q => ({ ...q })), lean: { ...this.lean }, spot: null }, h = this.hard ? 1.22 : 1, n = Math.round(T / .2); for (let i = 0; i < n; i++) { for (const q of S.b) this.swell(q, .2, this.tight, h); this.sway(S.lean, .2, this.tight); } this.peek && this.peek(S); return S; }
  // ---- 灯 ----
  // L：[{ id 城里第几片, name, v 已经亮了几成 }]。now 是正在亮的那片
  plan(L) { this.lots = L.map(o => ({ v: 0, on: o.v >= 1, ...o })); this.now = this.lots.findIndex(o => !o.on); }
  // 现在有没有电在走：环着着就有；环灭了，飞轮还转、又有地方要电，也有
  get src() { return this.live > .5 ? 1 : this.wheel > 0 && (this.tight || this.cur && !this.cur.on) ? 1 : 0; }
  get rough() { return this.jig > 1.35; } // 一秒左右一下连着切四下，光一直在晃，磁靴拉不动
  get fuse() { return (1 - this.heat) / (K.heat * (this.hard ? 1.22 : 1) * this.warmK || 1e-3); } // 一直稳环，还有几秒烧断
  get left() { return this.lots.filter(o => !o.on).length; }
  get cur() { return this.lots[this.now] || null; }
  get pace() { const g = clamp(this.gap / CLEAR); return (K.slow + K.fast * g * g) * this.feed * this.src; } // 一秒亮几成
  charge(dt) {
    if (this.split) { this.split(dt); return; } const o = this.cur; if (this.tight || !o || o.on || this.dead) { this.flowing = 0; return; } this.flowing = this.pace; o.v += this.pace * dt; if (o.v < 1) return; this.light(o);
  }
  light(o) {
    o.v = 1; o.on = true; this.order.push(o); this.show[o.id] = 1.7; this.now = this.pick ? this.pick(o) : this.lots.findIndex(q => !q.on); this.onLit && this.onLit(o);
  }
  // 灭一片：刚送上去的那片；一片都没有就把正在亮的那片清掉
  drop(a) { const p = this.dropOf && this.dropOf(a); if (p) this.order.splice(this.order.indexOf(p), 1); const o = p || this.order.pop() || this.cur; if (!o) return null; const had = o.on; o.on = false; o.v = 0; this.now = this.pick && had ? this.pick(o, 1) : had ? this.lots.indexOf(o) : this.now; return had ? o : null; }
  // ---- 碰墙 ----
  touch(a) {
    this.at = a; this.hits++; this.marks.push({ a, k: 0 }); if (this.marks.length > 2) this.marks.shift(); if (this.hits > 1) { this.dead = 'wall'; return; }
    this.safe = 1.6; this.lean.x *= .45; this.lean.y *= .45; for (const q of this.b) { q.back = Math.min(q.cm, K.off) * Math.exp(-(wrap(a - q.a) ** 2) / .5); q.kick = 0; } if (this.spot) this.spot.cm = 0; this.onGraze && this.onGraze(a, this.drop(a));
  }
  step(dt) {
    this.t += dt; this.slosh *= Math.exp(-dt * 1.6); this.jig *= Math.exp(-dt * .3); const h = this.hard ? 1.22 : 1, was = this.gap; this.tk = damp(this.tk, this.tight ? 1 : 0, 7, dt); this.flow = damp(this.flow, this.dead || !this.src ? 0 : this.tight ? -1 : 1, 9, dt); this.safe = Math.max(0, this.safe - dt);
    this.heat = clamp(this.heat + (this.tight ? K.heat * h * this.warmK : -K.cool / h) * dt, 0, 1); this.peak = Math.max(this.peak, this.heat);
    for (const q of this.b) { if (q.back > 0) { const k = Math.min(q.back, dt * 26); q.back -= k; q.cm = Math.max(0, q.cm - k); continue; } q.t += dt; if (q.off && !q.busy && q.t > K.late) q.hold = Math.min(CLEAR + 3, q.hold + K.creep * h * dt); this.swell(q, dt, this.tight, h); }
    this.b = this.b.filter(q => q.off || q.cm > .01); this.sway(this.lean, dt, this.tight); for (const m of this.marks) m.k = Math.min(1, m.k + dt * 3);
    const T = this.tightest(); this.rate = damp(this.rate, (T.gap - was) / Math.max(dt, 1e-4), 8, dt); this.low = Math.min(this.low, Math.max(0, T.gap));
    if (!this.dead) { if (T.gap <= 0 && this.live > .5 && !(this.safe > 0)) this.touch(T.a); if (this.heat >= 1 && !this.dead) this.dead = 'coil'; } this.charge(dt);
    this.power = damp(this.power, this.dead ? 0 : 1, this.dead ? 1.6 : 2.4, dt); this.glow(dt);
  }
  // 城里每一片亮几成。亮起来的那一下冲过头，再落回来
  glow(dt) {
    let sum = 0; const v = new Float32Array(8); for (const o of this.lots) v[o.id] = Math.max(v[o.id], o.on ? 1 : o.v * .92); for (let i = 0; i < 8; i++) { const w = this.dead ? 0 : Math.max(v[i], this.amb); this.show[i] = damp(this.show[i], w, this.dead ? 1.5 + (i * 7 % 5) * .5 : w < this.show[i] - .3 && w < .5 ? 5 : 2.4, dt); sum += Math.min(1, this.show[i]); }
    this.city = damp(this.city, .26 + .74 * sum / 8 * this.dim, 2, dt);
  }
  // 把数交给画面
  paint(dt) {
    const t = U.uT.value += dt; U.uTi.value = this.tk; U.uHot.value = clamp((this.heat - .34) / .56, 0, 1.15); U.uCity.value = this.city; U.uLean.value.set(this.lean.x * CM, this.lean.y * CM); for (let i = 0; i < 8; i++) U.uD.value[i] = this.show[i] * this.dim;
    U.uPh.value += dt * this.flow * (this.dead ? .3 : 1); U.uFl.value = this.flow; U.uGo.value = damp(U.uGo.value, this.dead || !this.src ? 0 : this.tight ? 0 : 1, 6, dt); U.uCo.value = damp(U.uCo.value, this.dead || !this.src ? 0 : this.tight ? 1 : 0, 6, dt); U.uKick.value *= Math.exp(-dt * 2.6);
    for (let k = 0; k < 3; k++) { const q = this.b[k], u = U.uB.value[k]; if (!q) { u.y = damp(u.y, 0, 10, dt); u.w = damp(u.w, 0, 3, dt); continue; } const n = clamp((q.cm - 8) / 10); u.set(q.a, q.cm * CM + .010 * n * Math.sin(t * 23 + k * 2), .40 - .04 * n, damp(u.w, n, 4, dt)); }
    const p = this.spot, u = U.uS.value; if (p) u.set(p.a, p.cm * CM, p.w, damp(u.w, p.hot ?? 1, 5, dt)); else { u.y = damp(u.y, 0, 9, dt); u.w = damp(u.w, 0, 4, dt); }
    for (let k = 0; k < 2; k++) { const m = this.marks[k], w = U.uM.value[k]; m ? w.set(m.a, m.k) : w.set(0, 0); }
    U.uP.value = this.dead ? U.uP.value * Math.exp(-dt * 2.6) : damp(U.uP.value, (.94 + .06 * Math.sin(t * 11) * Math.sin(t * 7.3)) * this.live, 6, dt); U.uWb.value = .009 + .030 * this.slosh + .010 * clamp((CLEAR - this.gap) / 16);
  }
}
