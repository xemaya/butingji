// 承重、桥和步子。四场共用一套：哪只脚抬、迈多远、踩在什么上。桥的命是四根主缆，压过头或烧得久就断一根。
import { clamp, lerp, sm } from '../kit.js';
import { LEG, SIDE, FOOT, RAISE, RIM, CELL } from './layout.js';
export const CAP = 120, STRAND = 30;
const LIFT = 1.15, LOWER = .75, SWING = .92, TUCK = .42, ROCK = RIM + .3;
// 每场：抬脚的次序和跟着走的脚、出发时离石墩几格、三条腿多久发软、桥自己烧多快
export const PLAN = {
  1: { order: [['rf', 'lr', 'rr', 'lf']], cells: 12, hot: .063, burn: .33 },
  2: { order: [['rf', 'lf'], ['rr', 'lr']], cells: 7, hot: .064, burn: .33 },
  3: { order: [['lf', 'rr'], ['rf', 'lr']], cells: 8, hot: .061, burn: .32 },
  4: { order: [['rr', 'rf', 'lr', 'lf']], cells: 18, hot: .060, burn: .31 },
};
// 第二场桥板底下的横梁，离石墩几米。F 完整，谁都能踩；N 窄，只托得住前脚；H 断了一半，只撑得住一脚
const BEAMS = [[-9.0, 'F'], [-6.9, 'F'], [-4.3, 'H'], [-3.0, 'N'], [-2.0, 'H'], [-1.0, 'N']];
const NEAR = .42, OTHER = { rf: ['rr', 'lf', 'lr'], lf: ['lr', 'rf', 'rr'], rr: ['rf', 'lr', 'lf'], lr: ['lf', 'rr', 'rf'] };

export class Sim {
  constructor(hard = false, ep = 1) {
    const P = this.P = PLAN[ep]; Object.assign(this, { hard, ep, v: CAP, low: CAP, start: CAP, rate: 0, t: 0, phase: 'stand', pt: 0, k: 0, over: 0, steps: 0, ready: false, swayOn: 0, swayT: 0, okT: -99, weak: 0, sag: .05, buckles: 0, stumbles: 0, braced: 0, events: [], dip: 0, leaving: false, off: 0, bad: null, turn: 0, cells: 2, cables: 4, lost: '', shake: 0 });
    const back = ROCK - P.cells * CELL; this.travel = back + FOOT[0]; this.plant = {}; for (const k of LEG) this.plant[k] = { b: this.travel + SIDE[k][0] * FOOT[0], z: SIDE[k][1] * FOOT[1] };
    this.burn = this.travel - 6.4; this.feet = {}; for (const k of LEG) this.feet[k] = { x: this.plant[k].b - this.travel, y: 0, z: this.plant[k].z, tilt: 0 }; this.loads = {};
    this.beams = ep === 2 ? BEAMS.map(([d, kind]) => ({ b: RIM + d, kind, seen: false, broken: false, w: kind === 'N' ? .34 : NEAR })) : []; this.sunk = 0; this.jam = null; this.scans = [];
    this.pod = ep === 3 ? 1 : 0; this.podV = 0; this.strap = [0, 0]; this.worst = this.pod;
    this.stowed=ep===1?0:1;this.kneel=0;this.limp = ep === 4; this.good = 0; this.gone = false; this.gap = ep === 4 ? 1.9 : 0; this.open = 0; this.share(); this.place(); this.P0 = this.left;
  }
  get lead() { return this.P.order[this.turn % this.P.order.length][0]; } get leg() { return this.lead; } get heavy() { return this.ep === 2 && this.lead === 'rr'; }
  get air() { return sm(.38, 1, this.k); } get raised() { return this.phase === 'raised'; } get free() { return this.k > .93 && (this.phase === 'raised' || this.phase === 'lift'); }
  get moving() { return this.phase === 'swing' || this.phase === 'walk'; } get ratio() { return clamp(this.v / CAP); }
  // 后面那只脚离石墩还有几格。它也踏上去才算走完
  get tail() { return Math.min(...LEG.filter(k => !(k === 'rr' && this.gone)).map(k => this.plant[k].b)); } get left() { return Math.max(0, Math.ceil((ROCK - this.tail) / CELL - .08)); } get home() { return this.tail > ROCK - .12; }
  get edge() { return RIM - this.gap; } get nose() { return Math.max(this.plant.rf.b, this.plant.lf.b); } get atEdge() { return this.ep === 4 && this.edge - .15 - this.nose < .35; } get cross() { return this.gone && this.atEdge; }
  // 这一步迈多远：锁着只拖一格，卸不卸得开看关节，桥头够不着就缩短
  get span() { let d = this.cells * CELL; if (this.ep === 4) { d = (this.gone || this.good > 0 ? 2 : 1) * CELL; if (this.cross) return 2.3; d = Math.min(d, this.edge - .15 - this.nose); } return d; }
  get offset() { return this.ep === 2 ? Math.sin(this.swayT * 1.22) : this.swayOn || this.cross ? Math.sin(this.swayT * 1.72) : 0; }
  get aim() { const b = this.plant[this.lead].b; return this.ep === 2 ? b + 1.9 + 1.05 * this.offset : b + this.span + this.offset * .85; }
  beam(b, r = 0) { let q = null; for (const m of this.beams) if (!m.broken && Math.abs(m.b - b) < m.w + r && (!q || Math.abs(m.b - b) < Math.abs(q.b - b))) q = m; return q; }
  holds(b) { if (b > RIM + .15) return true; const m = this.beam(b); return !!m && !(this.heavy && m.kind === 'N'); }
  get solid() { if (this.ep === 2) return this.holds(this.aim); if (this.cross) return this.aim >= RIM + .22; return Math.abs(this.offset) < (this.hard ? .52 : .66); }
  get known() { if (this.ep !== 2) return true; const a = this.aim; return a > RIM + .15 || this.seenTo(a); }
  seenTo(b) { return (this.scans || []).some(([a, c]) => b >= a && b <= c); }
  get mark() { return this.phase === 'raised' && this.ready ? { b: this.aim, ok: this.solid && this.known, dim: !this.known } : null; }
  // 抬前脚时，后脚下一步大概落在哪一带
  get ghost() { return this.ep === 2 && this.lead === 'rf' && this.k > .5 ? this.plant.rr.b + 1.9 : null; }
  hurt(n, why) { this.v -= n; this.bad = why; this.shake = Math.max(this.shake, clamp(n / 14)); }
  set(p) { this.phase = p; this.pt = 0; }
  brace() { if (this.phase !== 'stand' || this.jam) return ''; this.pressed = false; this.set('lift'); this.events.push('brace'); return 'brace'; }
  release() {
    if (this.phase === 'lift') { this.k0 = this.k; this.set('lower'); return 'lower'; } if (this.phase !== 'raised') return '';
    if (!this.ready) { this.k0 = this.k; this.set('lower'); this.events.push('lower'); return 'lower'; }
    this.hit = this.solid || this.swayT - this.okT < .18; /* 眼睛看到绿、手刚按下，算踩实 */ const b = this.plant[this.lead].b; this.from = b; this.to = this.aim;
    if (this.hit) { if (this.ep === 2) { const m = this.beam(this.to, .3); if (m && this.to < RIM + .15) this.to = m.b; } else if (this.cross) this.to = Math.max(this.to, RIM + .45); else this.to = b + this.span; }
    this.step_ = this.to - b; this.big = this.cross; this.set('swing'); this.w0 = this.travel; this.w1 = this.hit ? this.centre({ [this.lead]: this.to }) : this.travel; this.events.push('swing'); return 'swing';
  }
  // 机身跟着四只脚的中点走。o 是假设哪几只脚已经挪到哪
  centre(o = {}, all = true) { const P = {}, g = this.P.order[this.turn % this.P.order.length]; for (const k of LEG) P[k] = o[k] ?? this.plant[k].b; if (all) for (const k of g.slice(1)) P[k] = this.follow(k, o[g[0]] ?? P[g[0]]); if (this.gone) P.rr = P.lr; return (P.rf + P.lf + P.rr + P.lr) / 4; }
  // 跟着的脚：同一头的脚并到领头那只旁边，另一头的迈同样一步
  follow(k, to) { const g = this.lead; return SIDE[k][0] === SIDE[g][0] ? to : this.ep === 2 ? Math.max(this.plant[k].b, to + 2 * FOOT[0]) : this.ep === 3 ? to - 2 * FOOT[0] * SIDE[g][0] : this.plant[k].b + (this.step_ || 0); }
  step(dt, drain = 0) {
    this.t += dt; this.pt += dt; this.swayT += dt; if (this.solid) this.okT = this.swayT; const e = this.events;
    this.dip *= Math.exp(-dt * 5); this.shake *= Math.exp(-dt * 4.2);
    if (this.phase === 'lift') { this.k = sm(0, LIFT, this.pt); if (!this.pressed && this.k > .34) { this.pressed = true; this.dip = .13; this.shake = Math.max(this.shake, .28); this.snapOff(); e.push('press'); } if (this.pt >= LIFT) { this.k = 1; this.set('raised'); if (this.ep === 2) {this.swayT = -1.29;this.okT=this.solid?this.swayT:-99;} /* 落点总从近处往远处荡 */ e.push('raised'); } }
    else if (this.phase === 'lower') { this.k = this.k0 * (1 - sm(0, LOWER, this.pt)); if (this.pt >= LOWER) { this.k = 0; this.dip = .16; this.set('stand'); e.push('down'); } }
    else if (this.phase === 'swing') { const q = this.pt / SWING; this.k = this.hit ? 1 - sm(.80, 1, q) : 1; this.travel = lerp(this.w0, this.w1, .32 * sm(.1, 1, q)); if (q >= 1) this.land(); }
    else if (this.phase === 'stuck') { this.k = lerp(this.k, 1, 1 - Math.exp(-dt * 4)); if (this.pt >= 1.15) { this.set('raised'); e.push('again'); } }
    else if (this.phase === 'sunk') { this.k = Math.max(0, 1 - this.pt / .5); if (this.pt >= 1) { this.k = 0; this.set('stand'); e.push('jam'); } }
    else if (this.phase === 'walk') this.walk(dt); else if (this.phase === 'off') this.go(dt);
    const lift = this.k > .5 && !this.leaving;
    if (lift) { this.braced += dt; this.over = Math.min(1, this.over + dt * this.P.hot * (this.hard ? 1.25 : 1) * (1 + this.weak * .85) * (this.gone ? 1.64 : 1)); if (this.over > .66 && !this.warned) { this.warned = true; e.push('hot'); } if (this.over >= 1 && (this.phase === 'raised' || this.phase === 'lift')) this.buckle(); }
    else { this.over = Math.max(0, this.over - dt * (this.moving ? .16 : .24)); if (this.over < .5) this.warned = false; }
    if (this.ep === 3) this.slide(dt, lift); this.share();
    this.still = this.moving || this.working ? 0 : (this.still || 0) + dt; const creep = 1 + clamp((this.still - 28) / 30, 0, 2.2); /* 久站不走，火顺着主缆越烧越快 */
    this.finish(dt, this.leaving || this.ashore ? 0 : this.moving ? .28 : creep * this.P.burn * (this.hard ? 1.15 : 1) + drain*.18 + (lift ? .086 + this.over * .17 : 0) + (this.jam ? .26 : 0));
  }
  // 抬哪边的脚，机身就往另一边歪，舱也往另一边滑。近侧是右
  slide(dt, lift) { const c = (this.strap[0] + this.strap[1]) / 2, out = lift && this.lead === 'lf', back = lift && this.lead === 'rf', want = out ? (this.hard ? .80 : .62) * (1 - .94 * c) * (this.pod > 2 ? .55 : 1) : back ? -.62 : 0; this.podV = lerp(this.podV, want, 1 - Math.exp(-dt * 5)); const p0 = this.pod, floor = c > .98 ? 0 : .35 * (1 - c); this.pod = Math.max(this.podV < 0 ? Math.min(p0, floor) : 0, p0 + this.podV * dt); this.worst = Math.max(this.worst, this.pod); if (p0 < 2 && this.pod >= 2) this.events.push('rail'); if (c > .98 && !lift) this.pod = lerp(this.pod, 0, 1 - Math.exp(-dt * 3)); if (this.pod >= 3) { this.pod = 3; this.lost ||= 'pod'; } }
  finish(dt, r) {
    this.v = Math.max(0, this.v - r * dt); this.low = Math.min(this.low, this.v); this.rate = lerp(this.rate, -r, 1 - Math.exp(-dt * 5)); const c = Math.ceil(this.v / STRAND); if (c < this.cables) { this.cables = c; this.dip = .5; this.shake = 1; this.events.push('cable'); }
    this.sag = lerp(this.sag, .05 + .11 * (4 - this.cables) + this.over * .10, 1 - Math.exp(-dt * 2.4)); const want = this.travel - 5.0 - 2.6 * this.ratio; this.burn = this.leaving ? Math.max(this.burn, want) + dt * 2.3 : lerp(this.burn, want, 1 - Math.exp(-dt * .8)); this.burn = Math.min(this.burn, RIM - .9); this.place();
  }
  share() { const k = this.k, g = this.lead, [a, b, c] = OTHER[g], w = this.weak * .05, base = this.gone ? .32 : .25; for (const q of LEG) this.loads[q] = base; this.loads[g] = (base + .01) * (1 - k); this.loads[a] += k * .105; this.loads[b] += k * .115; this.loads[c] += k * .04; if (g !== 'rr') this.loads.rr += w; if (this.gone) this.loads.rr = 0; }
  // 一条腿有多吃力：静压加上积热，1 是到顶
  strain(k) { if (k === 'rr' && this.gone) return 0; const m = this.gone ? 1.35 : 1.85; if (k === this.lead) return clamp(this.loads[k] * m); const hot = k === OTHER[this.lead][2] ? .72 : 1 + (k === 'rr' ? this.weak * .4 : 0); return clamp(this.loads[k] * m + this.over * .42 * hot + (k === 'rr' ? this.weak * .12 : 0)); }
  buckle() { this.buckles++; this.over = .30; this.warned = false; this.hurt(this.hard ? 22 : 16, 'buckle'); this.dip = .55; this.k0 = this.k; this.set('lower'); this.events.push('buckle'); }
  // 断了一半的梁，脚一离开就塌
  snapOff() { if (this.ep !== 2) return; const b = this.plant[this.lead].b, m = this.beams.find(q => !q.broken && Math.abs(q.b - b) < .1); if (m && m.kind === 'H') { m.broken = true; this.hurt(this.hard ? 9 : 7, 'crumble'); this.dip = .3; this.events.push('crumble'); this.lastHole = m.b; } }
  land() {
    const g = this.lead; if (this.hit) { this.plant[g].b = this.to; this.k = 0; this.dip = .30; this.shake = .7; this.w0 = this.travel; this.set('walk'); this.nf = -1; this.ready = false; this.events.push('land'); return; }
    this.stumbles++; this.hole = this.to; this.events.push('slip');
    if (this.heavy) { this.sunk++; this.hurt(this.hard ? 18 : 12, 'slip'); this.dip = .8; if (this.sunk > 1) { this.lost ||= 'sunk'; } this.jam = { b: this.hole }; this.set('sunk'); return; }
    this.hurt(this.hard ? 17 : 11, 'slip'); this.over = Math.min(.92, this.over + .10); this.dip = .5; this.set('stuck');
  }
  // 后脚陷下去：焊好垫梁，脚就踩在它上面
  shore() { const b = this.jam.b; this.beams.push({ b, kind: 'F', seen: true, broken: false, w: NEAR }); this.jam = null; this.step_ = b - this.plant.rr.b; this.to = b; this.plant.rr.b = b; this.w0 = this.travel; this.w1 = this.centre({ rr: b }); this.k = 0; this.dip = .2; this.nf = -1; this.set('walk'); this.events.push('land'); }
  // 领头脚踩实以后，机身压过去，跟着的脚依次跟上
  walk() {
    const G = this.P.order[this.turn % this.P.order.length].slice(1).filter(k => !(k === 'rr' && this.gone)), D = G.length * (this.gone ? 1.25 : 1) * (.5 + .20 * Math.abs(this.step_) / CELL), q = this.pt / D, i = Math.min(G.length - 1, Math.floor(q * G.length)); this.walkQ = clamp(q); this.walkK = G; this.travel = lerp(lerp(this.w0, this.w1, 0), this.w1, sm(.02, .98, q));
    if (i !== this.nf) { if (this.nf >= 0) this.stomp(G[this.nf]); this.nf = i; this.fb = this.plant[G[i]].b; this.ft = this.follow(G[i], this.plant[this.lead].b); }
    if (q >= 1) { this.stomp(G[i]); this.travel = this.w1; this.steps++; if (this.big) { this.leave(); return; } if (this.ep === 4 && this.good > 0 && !this.gone) this.good--; this.turn++; if (this.ep === 2 && this.plant.rf.b > ROCK - .2) { this.turn = 1; this.P = { ...this.P, order: [['rf', 'lf'], ['rr', 'lr', 'rf', 'lf']] }; } this.set('stand'); this.events.push('span'); }
  }
  stomp(k) { this.plant[k].b = this.ft; this.dip = Math.max(this.dip, .15); this.shake = Math.max(this.shake, .42); this.events.push('stomp'); }
  // 坏腿卸掉：换成右前腿领头，桥一下子轻了
  shed() { this.gone = true; this.limp = false; this.turn = 0; this.P = { ...this.P, order: [['rf', 'lr', 'lf']] }; this.k = 0; this.over *= .5; this.sag *= .3; this.dip = -.45; this.shake = .9; this.set('stand'); }
  leave() { this.leaving = true; this.k = 0; this.over = 0; this.w0 = this.travel; this.set('off'); this.leg_ = -1; this.off = 0; this.events.push('across'); this.len = RIM + 3.6 - this.travel; }
  // 最后一脚踩实以后的收尾：三条腿跟上岸，桥在后面塌掉
  go() { const seq = ['lr', 'lf', 'rf', 'lr', 'lf', 'rf'], n = 6, D = 3.6, q = this.pt / D, i = Math.floor(q * n); this.off = clamp(q); this.travel = this.w0 + this.len * sm(0, 1, q); if (i !== this.leg_) { if (this.leg_ >= 0) this.stomp(seq[this.leg_]); this.leg_ = i; if (i < n) { const k = seq[i], end = this.w0 + this.len + SIDE[k][0] * FOOT[0]; this.fb = this.plant[k].b; this.ft = i < 3 ? Math.max((this.fb + end) / 2, RIM + .4) : end; } } this.seq = i < n ? seq[i] : null; this.sq = q * n - i; if (q >= 1 && !this.ashore) { this.ashore = true; this.events.push('home'); } }
  place() {
    const F = this.feet, arc = (k, q, from, to, h) => { const u = sm(0, 1, q); F[k].x = lerp(from, to, u) - this.travel; F[k].y = h * Math.sin(Math.PI * Math.min(1, q)) ** .8; F[k].tilt = -.22 * Math.sin(q * Math.PI * 2); };
    for (const k of LEG) { F[k].x = this.plant[k].b - this.travel; F[k].z = this.plant[k].z; F[k].y = 0; F[k].tilt = 0; }
    const air = this.air, g = F[this.lead], p = this.plant[this.lead].b; g.y = RAISE * air; g.x += TUCK * air; g.tilt = -.13 * air; if (this.limp && this.good <= 0 && this.lead === 'rr') { g.y *= .62; g.x -= TUCK * air * .7; }
    if (this.phase === 'swing') { const q = clamp(this.pt / SWING), u = sm(0, .86, q), h = g.y; g.x = lerp(this.from + TUCK * (1 - u), this.to, u) - this.travel; g.y = h ? RAISE * (this.hit ? 1 - sm(.62, 1, q) : 1 - 1.55 * sm(.66, 1, q)) + .22 * Math.sin(q * Math.PI) : 0; if (this.limp && this.good <= 0) g.y = Math.max(0, .3 * (1 - q)); g.tilt = -.13 * (1 - q); }
    if (this.phase === 'stuck') { const u = sm(.35, 1.15, this.pt), x = this.hole - this.travel; g.x = lerp(x, p - this.travel + TUCK, u); g.y = lerp(-.52, RAISE, u); g.tilt = .3 * (1 - u); }
    if (this.phase === 'sunk' || this.jam) { F.rr.x = this.hole - this.travel; F.rr.y = -.55; F.rr.tilt = .3; }
    if (this.phase === 'walk' && this.walkK) { const n = this.walkK.length, q = this.walkQ * n - this.nf, k = this.walkK[this.nf]; if (k) arc(k, clamp((q - .1) / .85), this.fb, this.ft, .55); }
    if (this.phase === 'off' && this.seq) arc(this.seq, clamp(this.sq), this.fb, this.ft, .55);
  }
}
