// 航线：离目的地多远、飞多高、爬升还是滑翔、机器多烫，加上右上角那张侧面图。只有数和一张画布，不认识零件，node 里也能单独跑
//   x 飞了多少米   alt 海拔   up 真是爬升，假是滑翔   heat 0 到 1，满了就坏一处
//   route.pts   地面 [[x, 高], …]，两点之间是直坡      route.slabs 横在空中的岩石 { a, b, lo, hi }，碰到底面算顶上，碰到顶面算蹭到
//   route.winds 风 { a, b, w }，w 正数往上托，负数往下压    route.rain 雨帘 [a, b]    route.name 左上角写离什么多远    route.goal 图上终点画成什么：pass 山口 mouth 谷口 ridge 雪岭 strip 跑道
// 每帧 step(dt, e)，e 由那一场给：power 响着几成，sag 机身歪、零件缺，每秒多掉几米，hot 烫得快几倍，dead 停机，hold 停住不走
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k;
export const RED = .8;
export const TUNE = {
  start: 300, top: 900, speed: 20,
  climb: [-9, 10.5],      // 爬升每秒涨几米：一只都不响、九只全响。中间按开方走，头几只最值钱，两只刚够平飞
  sink: [2.6, .28],       // 滑翔每秒掉几米：九缸都好的底数，每缺一只多掉多少
  lag: [1.3, 1.6],        // 点了爬升，螺旋桨过几秒才带得起来。收油马上见效，来回乱点就一直等不到推力
  heat: [.042, .050], cool: .085, hard: 1.12, haste: 3,
  view: [-20, 470], ahead: 900, behind: 130, fine: 12, rough: 2.4, // 侧面图的上下和前后；虚线隔几米算一次，地面画得多毛糙
};
export class Flight {
  constructor(hard, tune = {}) {
    const U = this.U = { ...TUNE, ...tune }; this.h = +!!hard; this.route = { pts: [[0, 0], [1000, 0]], slabs: [], winds: [], name: '离目的地', goal: 'pass', ...U.route };
    const P = this.route.pts; this.len = this.route.len ?? P[P.length - 1][0]; this.i = 0;
    Object.assign(this, { x: 0, alt: U.start, vs: 0, up: false, lag: 0, thrust: 0, heat: .3, haste: 1, still: 0, wind: 0, cached: null, cv: 99, power: 1, sag: 0, hot: 1, dead: false, flips: 0, since: 9, ev: null, hit: null, low: 1e9, redT: 0 });
  }
  get left() { return Math.max(0, this.len - this.x); } get speed() { return this.U.speed; }
  get clear() { return this.alt - this.ground(this.x); } // 离地
  ground(x) { const P = this.route.pts; if (x <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (x <= P[i][0]) return mix(P[i - 1][1], P[i][1], (x - P[i - 1][0]) / (P[i][0] - P[i - 1][0])); return P[P.length - 1][1]; }
  slab(x) { return this.route.slabs.find(s => x >= s.a && x <= s.b) || null; }
  gust(x) { let w = 0; for (const q of this.route.winds) if (x > q.a && x < q.b) w += q.w * clamp(Math.min(x - q.a, q.b - x) / 60); return w; }
  set(on) { on = !!on; if (on === this.up) return; this.up = on; this.lag = on ? this.U.lag[this.h] : 0; this.flips++; this.since = 0; }

  // 收油每秒掉几米；给足油每秒涨几米。都不算风
  get sinking() { const U = this.U; return (U.sink[0] + U.sink[1] * 9 * (1 - this.power) + this.sag) * (this.h ? U.hard : 1); }
  get climbing() { const U = this.U; return mix(U.climb[0], U.climb[1], Math.sqrt(this.power * this.puff)) - this.sag * .8; }
  get puff() { return this.heat > RED ? 1 - .7 * (this.heat - RED) / (1 - RED) : 1; } // 过了红线越烫越没劲
  step(dt, e = {}) {
    const U = this.U; this.ev = this.hit = null; this.since += dt; this.power = e.power ?? 1; this.sag = e.sag || 0; this.hot = e.hot ?? 1; this.dead = !!e.dead; if (this.dead) this.up = false;
    if (this.still > 0) { this.still = Math.max(0, this.still - dt); if (!this.dead) { this.vs *= Math.exp(-dt * 4); return; } } if (e.hold) { this.vs *= Math.exp(-dt * 4); return; }
    if (this.up) { if (this.lag > 0) this.lag -= dt; else this.thrust = Math.min(1, this.thrust + dt * 1.6); } else this.thrust = Math.max(0, this.thrust - dt * 3.2);
    const burn = this.up && !this.dead; this.heat = clamp(this.heat + (burn ? U.heat[this.h] * this.hot * (this.heat > RED ? .55 : 1) : -U.cool) * dt, 0, 1); if (this.heat > RED) this.redT += dt; if (this.heat >= 1) { this.heat = .92; this.ev = 'hot'; }
    const d = dt * this.haste; this.wind = this.gust(this.x); let v = mix(-this.sinking, this.climbing, this.thrust) + this.wind; if (this.alt >= U.top && v > 0) v = 0;
    this.vs += (v - this.vs) * (1 - Math.exp(-dt * 3.4)); const x0 = this.x; this.x += U.speed * d; this.alt += this.vs * d; this.low = Math.min(this.low, this.clear);
    if (this.clear <= 0) { this.hit = { kind: 'ground' }; return; } const s = this.slab(this.x); if (s && this.alt > s.lo && this.alt < s.hi) this.hit = { kind: x0 < s.a ? 'face' : this.alt - s.lo < s.hi - this.alt ? 'roof' : 'back', slab: s };
  }
  // 现在收油会滑到哪。不算风和雨，图上另画
  glide(far = this.U.ahead) {
    const k = this.sinking / this.U.speed, n = this.U.fine, end = Math.min(this.x + far, this.len + 260); for (let x = this.x + n; x <= end; x += n) { const y = this.alt - k * (x - this.x); if (y <= this.ground(x)) return { x, y: this.ground(x), hit: 'ground' }; const s = this.slab(x); if (s && y > s.lo && y < s.hi) return { x, y, hit: 'roof' }; }
    return { x: end, y: this.alt - k * (end - this.x), hit: null };
  }
  // 滑翔的话几秒以后着地
  get eta() { const q = this.glide(); return q.hit === 'ground' ? (q.x - this.x) / this.U.speed : 99; }
  // 先滑 d 秒，再每秒涨 c 米地爬，过不过得去。雨里爬不得，那一段只当滑翔
  reach(d, c, k, room) { const v = this.U.speed, R = this.route.rain, end = Math.min(this.len, this.x + 1500); let y = this.alt; for (let x = this.x + 20; x <= end; x += 20) { const wet = R && x > R[0] - 30 && x < R[1]; y += ((x - this.x > d * v && !wet ? c : -k) + this.gust(x)) * 20 / v; if (y < this.ground(x) + room) return false; } return true; }
  // 还能再滑几秒，才开始爬也来得及。一直滑也过得去是 99，马上爬都不够是 -1
  spare(room = 12) {
    if (this.cached === this.x && this.cu === this.up) return this.cv; let out = -1; for (const d of [99, 24, 16, 12, 9, 7, 5, 4, 3, 2, 1, 0]) if (this.reach(d, this.climbing * .8, this.sinking, room)) { out = d; break; }
    this.cached = this.x; this.cu = this.up; return this.cv = out;
  }
  // 熄了火还能停几秒：停到第几秒再点火，还过得去前面的山。late 点着要几秒，power 点着以后几成劲，sag 熄火时每秒多掉几米。马上点都来不及是 -1
  hang({ late, power, sag = 0 }, room = 12) { const U = this.U, k = (U.sink[0] + U.sink[1] * 9 + sag) * (this.h ? U.hard : 1), c = mix(U.climb[0], U.climb[1], Math.sqrt(power)) * .8; let n = -1; while (n < 24 && this.reach(n + 1 + late, c, k, room)) n++; return n; }
  // 一直滑翔（up 为真就一直爬），连真的风一起算，先碰到什么。只给催人的提醒用，图上的虚线不算风，免得把没飞进去的风漏给玩家
  // hit  ground 着地，rock 撞进岩石，null 都过得去    t 几秒以后    in 比岩石底面高出多少    top 离岩石顶面还差多少
  fall(up = false, far = 1300) {
    const v = this.U.speed, k = up ? this.climbing * .94 : -this.sinking; let y = this.alt; for (let x = this.x + 10; x <= Math.min(this.x + far, this.len); x += 10) { y += (k + this.gust(x)) * 10 / v; const t = (x - this.x) / v; if (y <= this.ground(x)) return { hit: 'ground', x, t }; const s = this.slab(x); if (s && y > s.lo && y < s.hi) return { hit: 'rock', x, t, slab: s, in: y - s.lo, top: s.hi - y }; }
    return { hit: null, x: this.len, t: 99 };
  }
}

// ---- 右上角的侧面图 ----
const J = i => Math.sin(i * 12.9898) * .6 + Math.sin(i * 4.137) * .4;
export function sideView(g, s, W, H, o = {}) {
  const U = s.U, t = o.now || 0, [lo, ceiling] = U.view;
  // 爬得高时拉远，飞机上方留出机翼和桨叶的位置，地形与预测线仍用同一比例。
  const hi = o.landing ? ceiling : Math.max(ceiling,lo+(s.alt-lo)*H/Math.max(1,H-10));
  const kx = W / (U.ahead + U.behind), ky = H / (hi - lo), X = x => (x - s.x + U.behind) * kx, Y = y => H - (y - lo) * ky, a = s.x - U.behind, b = s.x + U.ahead, R = s.route;
  g.save(); g.beginPath(); g.roundRect(0, 0, W, H, 7); g.clip(); const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#16292c'); sky.addColorStop(1, '#2b4341'); g.fillStyle = sky; g.fillRect(0, 0, W, H); g.lineCap = g.lineJoin = 'round';
  // 还没飞进去的风，只画范围；飞进去了才画往哪边吹
  for (const q of R.winds) if (q.b > a && q.a < b) {
    const x0 = X(q.a), x1 = X(q.b), known = s.x > q.a - (o.sight || 0); g.fillStyle = 'rgba(190,214,214,.12)'; g.fillRect(x0, 0, x1 - x0, H); g.setLineDash([2, 3]); g.strokeStyle = 'rgba(214,232,230,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, 0); g.lineTo(x0, H); g.moveTo(x1, 0); g.lineTo(x1, H); g.stroke(); g.setLineDash([]);
    if (known) { const d = q.w > 0 ? -1 : 1; g.strokeStyle = '#d8f3f1'; g.lineWidth = 1.6; for (let i = 0; i < 2; i++) { const cx = mix(x0, x1, (i + .5) / 2), cy = H * .34 + d * ((t * 14 + i * 6) % 12); g.beginPath(); g.moveTo(cx, cy - 7 * d); g.lineTo(cx, cy + 7 * d); g.moveTo(cx - 3, cy + 3 * d); g.lineTo(cx, cy + 7 * d); g.lineTo(cx + 3, cy + 3 * d); g.stroke(); } }
  }
  if (R.rain) { const x0 = X(R.rain[0]), x1 = X(R.rain[1]); if (x1 > 0 && x0 < W) { g.fillStyle = 'rgba(120,176,206,.30)'; g.fillRect(x0, 0, x1 - x0, H); g.strokeStyle = 'rgba(190,228,246,.85)'; g.lineWidth = 1.1; g.beginPath(); for (let i = 0; i < 14; i++) { const u = (J(i * 3) * .5 + .5), x = mix(x0 + 2, x1 - 2, u), y = ((i * .31 + t * 1.1) % 1) * (H + 10) - 8; g.moveTo(x, y); g.lineTo(x - 1.4, y + 6); } g.stroke(); } }
  const line = (f, base) => { g.beginPath(); g.moveTo(0, base); for (let x = Math.floor(a / 14) * 14; x <= b + 14; x += 14) g.lineTo(X(x), Y(f(x) + J(Math.round(x / 14)) * U.rough - U.rough)); g.lineTo(W, base); g.closePath(); };
  line(x => s.ground(x), H + 4); g.fillStyle = '#0b1514'; g.fill(); g.strokeStyle = R.goal === 'ridge' ? '#e4eef0' : '#8fa79b'; g.lineWidth = 1.6; g.stroke();
  // 横在空中的岩石：厚到天上的从图顶上挂下来，薄的是一座桥
  for (const q of R.slabs) if (q.b > a && q.a < b) { const x0 = X(q.a), x1 = X(q.b), w = x1 - x0, y0 = Y(q.hi), y1 = Y(q.lo), top = y0 < 0; g.beginPath(); if (top) { g.moveTo(x0 - 5, -3); g.quadraticCurveTo(x0 + 1, y1 * .5, x0 + .5, y1 - 4); g.lineTo(x0 + w * .22, y1 - .5); g.lineTo(x0 + w * .5, y1 - 2.5); g.lineTo(x1 - w * .2, y1); g.lineTo(x1, y1 - 5); g.quadraticCurveTo(x1 - 1, y1 * .5, x1 + 6, -3); } else { g.moveTo(x0, y1 - 2); g.lineTo(x0 + 1, y0 + 3); g.lineTo(x0 + w * .3, y0); g.lineTo(x0 + w * .66, y0 + 1.6); g.lineTo(x1, y0 + 2); g.lineTo(x1 - .6, y1 - 1); g.lineTo(x0 + w * .6, y1); g.lineTo(x0 + w * .34, y1 - 1.6); } g.closePath(); g.fillStyle = '#5d6a58'; g.fill(); g.strokeStyle = '#d6cba6'; g.lineWidth = 1.4; g.stroke(); }
  if (s.len < b) { const x = X(s.len), y = Y(s.ground(s.len)); g.strokeStyle = '#8df0c8'; g.fillStyle = '#8df0c8'; g.lineWidth = 2; if (R.goal === 'strip') { for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(x + i * 5, y - 2, 1.4, 0, 7); g.fill(); } } else { g.beginPath(); g.moveTo(x, y - 2); g.lineTo(x, y - 17); g.stroke(); g.beginPath(); g.moveTo(x, y - 17); g.lineTo(x + 9, y - 13.5); g.lineTo(x, y - 10); g.fill(); } }
  // 虚线：此刻收油会滑到哪
  const q = s.glide(U.ahead), px = X(s.x), py = Y(s.alt), ex = X(q.x), ey = Y(q.y), bad = !!q.hit && !o.landing; if (!o.quietLine) {
    for (const [w, c] of [[4.4, 'rgba(6,12,12,.75)'], [2.1, bad ? '#ff9a5a' : '#bdf5e4']]) { g.setLineDash(w > 4 ? [] : [5, 4]); g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(px + 8, py + (ey - py) * 8 / Math.max(9, ex - px)); g.lineTo(ex, ey); g.stroke(); } g.setLineDash([]);
    if (q.hit) { g.lineWidth = 2.2; g.strokeStyle = o.landing ? '#8df0c8' : '#ff6a40'; g.beginPath(); if (o.landing) g.arc(ex, ey - 1, 4, 0, 7); else { g.moveTo(ex - 4, ey - 5); g.lineTo(ex + 4, ey + 3); g.moveTo(ex + 4, ey - 5); g.lineTo(ex - 4, ey + 3); } g.stroke(); }
    // 停着机：黄的一段是最晚点火的地方，和点着以前还要掉的高度；再往前是点着以后爬得过去的线
    if (o.restart) { const { at, t: w, climb } = o.restart, k = s.sinking, x1 = s.x + Math.max(0, at) * U.speed, y1 = s.alt - k * Math.max(0, at), x2 = x1 + w * U.speed, y2 = y1 - k * w, x3 = x2 + 150, y3 = y2 + climb * 150 / U.speed, seg = (c, z, ...L) => { g.lineWidth = z; g.strokeStyle = c; g.beginPath(); L.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); g.stroke(); }, c = at < 2 ? '#ff8a58' : '#ffd84a'; seg('rgba(6,12,12,.9)', 7, [x1, y1], [x2, y2]); seg(c, 4, [x1, y1], [x2, y2]); seg('rgba(189,245,228,.8)', 1.6, [x2, y2], [x3, y3]); g.fillStyle = c; g.beginPath(); g.arc(X(x1), Y(y1), 3.6, 0, 7); g.fill(); g.lineWidth = 1.2; g.strokeStyle = 'rgba(6,12,12,.9)'; g.stroke(); }
  }
  // 飞机：机头跟着爬升、滑翔抬起来、低下去，歪了就跟着歪
  g.translate(px, py); g.rotate(clamp(-s.vs * .035, -.42, .34)); g.fillStyle = '#ffc56a'; g.strokeStyle = 'rgba(6,12,12,.9)'; g.lineWidth = 2; g.beginPath(); g.moveTo(9, 0); g.quadraticCurveTo(7, -3.4, 1, -3); g.lineTo(-7, -1.6); g.lineTo(-10, -6); g.lineTo(-11.6, -5.6); g.lineTo(-10.4, .6); g.quadraticCurveTo(0, 4, 6.4, 2.6); g.closePath(); g.stroke(); g.fill(); g.save(); g.rotate(o.tilt || 0); g.fillStyle = '#fff0c4'; g.strokeStyle = 'rgba(6,12,12,.9)'; g.lineWidth = 1; g.beginPath(); g.roundRect(-3.6, -5.4, 7.6, 2.4, 1); g.stroke(); g.fill(); g.restore(); if (s.up && !s.dead) { g.strokeStyle = 'rgba(255,240,200,.75)'; g.lineWidth = 1.4; g.beginPath(); g.ellipse(10, -.2, 1.2, 6, 0, 0, 7); g.stroke(); }
  g.restore(); g.strokeStyle = o.alarm ? '#ff8a58' : 'rgba(214,232,226,.42)'; g.lineWidth = o.alarm ? 2.4 : 1.2; g.beginPath(); g.roundRect(.8, .8, W - 1.6, H - 1.6, 7); g.stroke();
}
