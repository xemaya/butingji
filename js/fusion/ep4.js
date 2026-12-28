// 第四场　全城的灯
// 四个方向各有一个闸。哪边接上了灯，光就往哪边偏一点；渡鸦的黑缆一直把光往北拽
// 南闸拉手柄，东闸拧螺栓，西闸割开渡鸦焊死的门，北闸要先扶正北边的磁靴。开了以后点一下就能关、再点又开
// 电线只扛得住两路：开第三路，最早开的那路就跳开。两路一起开，电平分。列车起步会往东猛拽一把，车头灯先亮。黑缆什么时候剪由玩家定：一剪断，光往南甩；南边留一片，或者先稳环，都站得住
import { THREE, V, TAU, clamp, lerp, damp, sm, at, cyl, mg } from '../kit.js';
import { Fault } from '../chain.js';
import { GR, IW, TO } from '../gear.js';
import { Shoe } from './faults.js';
import { chip } from './body.js';
import { LOT, axes, deg, polar } from './layout.js';
import { Rail } from './rail.js';
import { BlackCable, raven, JOINT, CUTA } from './raven.js';
import { OldTown, WIN } from './oldtown.js';
import { Ep, track, A } from './ep.js';
import { U } from './glsl.js';
import { G } from './game.js';
const DIR = { S: [0, -1], E: [1, 0], W: [-1, 0], N: [0, 1] }, CN = { S: '南', E: '东', W: '西', N: '北' }, ANG = { S: deg(-22.5), E: deg(22.5), W: deg(157.5), N: deg(112.5) }, GRR = 4.50, GY = .62;
const K = { load: 7, raven: 7.7, swing: 20, still: .4, train: 17.5, warn: 2.6, feed: 2.1, steal: .82, cap: .55, shake: 11, air: 8, sway: 1.4 };
const near = (a, w, h, y, r = 4.18) => ({ at: polar(a, r, y), w, h, n: V(-Math.cos(a) * .72, .72, Math.sin(a) * .72) });

class Gate extends Fault {
  constructor(E, d, steps, o = {}) { const x = axes(ANG[d]); super({ E, d, label: CN[d] + '闸' + (o.what || '卡住了'), x3: x, size: .17, w: 1, steps, ...o }); this.m = E.gates[d]; } look() { return near(this.x3.a, .92, .62, .64); }
  gone() { this.E.unlock(this.d); }
}
class Lever extends Gate { // 南：手柄锈住了，往下拉到底
  constructor(E) { super(E, 'S', [{ k: GR, m: 'pull', d: 112, way: Math.PI / 2, h: '夹住手柄，往下拉', t: [2.4, 5, 9] }], { what: '锈住了' }); this.pos = this.x3.at(GRR - .30, GY + .34); this.tilt = 2.4; } get hr() { return this.m.arm; }
  put(p) { const q = this.done ? 1 : p ? clamp(this.q || 0) : 0; this.hr.rotation.x = lerp(-.25, 1.25, q); } gone() { this.hr.rotation.x = 1.25; A.clang(1); super.gone(); }
}
class Bolt extends Gate { // 东：门让一颗大螺栓顶死，拧松
  constructor(E) { super(E, 'E', [{ k: IW, m: 'turn', n: 3, dir: -1, h: '逆时针画圈，拧松' }], { what: '拧死了' }); this.pos = this.x3.at(GRR - .27, GY + .02); } part() { return this.m.bolt; } on() { this.m.bolt.position.z = .27 + .10 * this.p; } gone() { this.m.bolt.visible = false; A.clang(.8); super.gone(); }
}
class Welded extends Gate { // 西：渡鸦把门焊死了，沿焊缝割开
  constructor(E) { super(E, 'W', [{ k: TO, m: 'trace', v: 24, h: '沿着焊缝割开' }], { what: '被焊死了' }); this.pos = this.x3.at(GRR - .27, GY); this.cutline([[-.26, .17], [-.10, .175], [.06, .17], [.22, .16], [.235, .04], [.23, -.12]].map(([k, y]) => this.x3.at(GRR - .275, GY + y, -k)), .016); }
  hole() { return this.at(this.L.length * .5); } a() { return this.at(this.i); } on(j) { if (j % 2 === 0) G.fx.spark(this.at(j), 2, 1.8, [6, 3, 1]); this.m.weld.scale.setScalar(1); this.m.weldM.color.setRGB(lerp(.30, 1.8, this.p * .5), .22, .16); } gone() { this.m.weld.visible = false; A.clang(1); super.gone(); }
}
class Cable extends Fault { // 黑缆：沿两道红箍中间剪断
  constructor(E) { const x = JOINT; super({ E, label: '黑缆在偷电', x3: x, size: .18, w: 2, fix: 6, steps: [{ k: TO, m: 'trace', v: 15, h: '沿虚线剪断' }], ang: null }); this.pos = x.at(4.74, .92); this.cutline([-.22, -.15, -.07, 0, .07, .15, .22].map(k => x.at(4.74, 1.045 - k * k * 2.4, k)), .013); }
  hole() { return this.at(this.L.length * .5); } a() { return this.at(this.i); } look() { return near(CUTA, .82, .56, .86, 4.5); } on(j) { if (j % 2 === 0) G.fx.spark(this.at(j), 3, 2.4, [7, 1.6, .8]); }
  hint() { return [TO, this.E.risky() ? '会甩到南墙，先稳环' : '沿虚线剪断']; } gone() { this.E.snap(); }
}

export class Ep4 extends Ep {
  constructor(G) {
    super(G, 4); const s = this.s; this.all = 5; s.plan([{ id: LOT.SOUTH, name: '街口', d: 'S' }, { id: LOT.SOUTH2, name: '医院', d: 'S' }, { id: LOT.EAST2, name: '车站', d: 'E' }, { id: LOT.EAST, name: '城东', d: 'E' }, { id: LOT.WEST2, name: '河西', d: 'W' }, { id: LOT.WEST, name: '城西', d: 'W' }, { id: LOT.NORTH2, name: '江北', d: 'N' }, { id: LOT.NORTH, name: '老城', d: 'N' }]);
    s.now = -1; s.pick = () => -1; s.feed = K.feed; s.amb = .07; s.ease = K.still; s.split = dt => this.split(dt); s.dropOf = a => this.dropOf(a); s.peek = S => this.peek(S); s.lean.y = K.raven; s.pull.y = K.raven;
    this.rv = 1; this.tug = K.train; this.swing = 0; this.wob = 0; this.kick = 0; this.tr = 0; this.trains = 0; this.op = { S: 0, E: 0, W: 0, N: 0 }; this.free = { S: 0, E: 0, W: 0, N: 0 }; this.lean = 1; this.wk = 0; this.build();
    this.film = track([[0, V(0, 6.2, 12.6), V(0, .1, -.2)], [1.3, V(.5, 3.4, 3.2), V(.6, -.8, -12)], [2.4, V(1.03, .1, -12.4), V(.6, -9.0, -32)], [3.5, V(.3, -7.4, -28), V(0, -12.4, -47)], [4.8, V(0, -9.0, -46), V(-.3, -12.2, -64)], [6.0, V(-.2, -11.0, -60.5), V(-2.4, -10.2, -73.6)], [7.4, V(-2.4, WIN.y - .7, -68.4), WIN.clone().add(V(0, -.05, 0))], [9.4, V(WIN.x - .28, WIN.y + .06, WIN.z + 2.15), WIN.clone().add(V(.02, -.02, 0))]]); this.filmT = 9.8;
    this.end = [{ text: '妈，你往窗外看看。', mood: 'joy' }];
  }
  get lit() { return this.s.lots.filter(o => o.on).length; }
  *flow() {
    const G = this.G, s = this.s, H = G.hud; this.goal = '开闸，点亮全城'; yield .5; if (this.first('open')) { H.call([raven('天快亮了。那份供电合同，签了吧？'), { text: '先别签。等我把老城的灯点亮。', mood: 'alert' }], () => { }); yield .2; }
    this.shoe = this.add(new Shoe(2, { cm: 7, g: .74, keep: 5, push: 0, label: '北边磁靴歪了' })); this.add(new Lever(this)); this.add(new Bolt(this)); this.add(new Welded(this)); if (this.first('one')) this.yell('光歪向北了，先开哪边？', 'alert', () => this.anyOpen || s.tight || !!G.cur);
    yield () => this.anyOpen; yield* this.teach('send', false, '点「送电」，灯才会亮', () => !G.cur); if (this.first('two')) this.yell('哪边亮，光就往哪边歪。', 'alert', () => this.lit > 1);
    yield () => { this.count(); return this.lit >= 3; }; yield () => !G.cur && !G.hud.grip.touch; if (this.first('raven')) { H.call([raven('断了这根线，整座城都得黑。')], () => { }); yield .2; }
    this.cb = this.add(new Cable(this)); if (this.first('three')) this.yell('一剪断，光会往南甩。', 'alert', () => this.cb.done || G.cur === this.cb);
    yield () => { this.count(); this.goal = this.cb.done ? '点亮全城' : this.lit > 6 ? '剪断黑缆' : '开闸，点亮全城'; return this.cb.done && !s.left; };
    yield () => Math.abs(this.swing) < 2; yield .5; G.win();
  }
  count() { this.done = this.free.S + this.free.E + this.free.W + this.free.N + (this.rv ? 0 : 1); } get anyOpen() { return this.op.S || this.op.E || this.op.W || this.op.N; }
  unlock(d) { this.free[d] = 1; if (this.openN < 2) this.open(d); G.hud.buzz(26); A.tn(196, .3, .2, 'triangle', 392); if (this.s.tight && !G.hard) this.say('闸开了，点「送电」。', () => !this.s.tight); }
  get openN() { let n = 0; for (const d of 'SEWN') if (this.op[d] && this.next_(d)) n++; return n; }
  open(d) { this.op[d] = this.no_ = (this.no_ || 0) + 1; }
  // 开第三路：最早开的那路跳开
  spill() { let o = null; for (const d of 'SEWN') if (this.op[d] && this.next_(d) && (!o || this.op[d] < this.op[o])) o = d; if (o) { this.op[o] = 0; A.clang(.7); G.note('只能开两路', polar(ANG[o], GRR, 1.2), 2); } }
  toggle(d) { if (this.op[d]) this.op[d] = 0; else { if (this.openN >= 2) this.spill(); this.open(d); } A.click(1); A.tn(this.op[d] ? 220 : 330, .14, .2, 'triangle', this.op[d] ? 330 : 180); G.hud.buzz(16); G.log.push([+G.time.toFixed(1), CN[d] + (this.op[d] ? '开' : '关')]); }
  at(x, y) { const q = (this.tg || []).filter(q => Math.abs(x - q.x) < q.w / 2 + 5 && Math.abs(y - q.y) < 26).sort((a, b) => Math.abs(y - a.y) - Math.abs(y - b.y))[0]; if (q) { if (!this.next_(q.d)) { G.note(CN[q.d] + '边都亮了', polar(ANG[q.d], GRR, 1.2), 2); return true; } this.toggle(q.d); return true; } return false; }
  next_(d) { return this.s.lots.find(o => o.d === d && !o.on) || null; }
  // 电平分给开着的闸。老城那片，黑缆不断就亮不满
  split(dt) {
    const s = this.s, L = []; for (const d of 'SEWN') if (this.op[d]) { const o = this.next_(d); if (o && !(o.id === LOT.NORTH && this.rv && o.v >= K.cap)) L.push(o); } s.now = L.length ? s.lots.indexOf(L[0]) : -1; this.live_ = L; if (s.tight || s.dead || !L.length) { s.flowing = 0; return; }
    const r = s.pace * (this.rv ? K.steal : 1) / L.length; s.flowing = r; for (const o of L) { o.v += r * dt; if (o.id === LOT.NORTH && this.rv) o.v = Math.min(o.v, K.cap); if (o.v >= 1) s.light(o); }
  }
  dropOf(a) { const O = this.s.order, d = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a)) ? Math.cos(a) > 0 ? 'E' : 'W' : Math.sin(a) > 0 ? 'N' : 'S'; return O.slice().reverse().find(o => o.d === d) || null; }
  onLit(o) { if (!this.next_(o.d)) this.op[o.d] = 0; if (o.name === '车站') this.due = this.t + 2.2; if (this.lit === 5 && !this.trains) this.due ??= this.t + 1; if (this.lit === 6 && this.trains < 2) this.due = this.t + 1.2; }
  onGraze(a, o) { this.swing *= .3; this.kick = 0; this.wob = 0; this.air = 4; if (this.tr) { this.tr = 0; } }
  flip(on) { const n = G.now - (this.fl_ ?? -9); this.fl_ = G.now; if (n < 1.6) this.wob = Math.min(30, this.wob + K.shake * (1.3 - n / 1.6)); }
  // 灯、黑缆、列车各拽多少
  loads(rv = this.rv) { let x = 0, y = rv * K.raven; for (const o of this.s.lots) { const w = (o.on ? 1 : o.v * .8) * K.load; x += DIR[o.d][0] * w; y += DIR[o.d][1] * w; } return { x, y }; }
  risky() { const q = this.loads(0), k = this.s.tight ? K.still : 1; return (Math.hypot(q.x, q.y - K.swing) * k) > 22; }
  peek(S) { const k = this.s.tight ? K.still : 1; if (this.cb && !this.cb.done && G.cur === this.cb) { const q = this.loads(0); S.lean = { x: q.x * k, y: (q.y - K.swing) * k }; } else if (this.tr === 1) S.lean.x += K.train * k;
    else if (!this.s.tight && this.s.flowing) for (const o of this.live_ || []) { const v = Math.min(1 - o.v, this.s.flowing * 5) * .8 * K.load * .7; S.lean.x += DIR[o.d][0] * v; S.lean.y += DIR[o.d][1] * v; }
  }
  snap() { const s = this.s; this.rv = 0; this.snapT = 0; this.swing = -K.swing; s.lean.y -= 2; A.burst(); A.nz(1.6, 500, .8, .5, 120); for (let i = 0; i < 6; i++) A.dark(i); G.kickCam = 3; G.hud.buzz([80, 40, 160]); G.fx.spark(JOINT.at(4.74, .95), 60, 5, [7, 1.8, .8]); }
  step(dt) {
    const s = this.s; if (this.shoe && this.shoe.done && !this.free.N) this.unlock('N'); if (!this.rv) { this.snapT += dt; this.swing = damp(this.swing, 0, this.snapT < 1.1 ? .25 : 1.5, dt); }
    // 一直送电不歇，光越晃越开；稳环一会儿就收住。和前三场同一个道理：送电往外鼓，稳环退圆
    this.air = s.tight ? Math.max(0, (this.air || 0) - dt * 6) : (this.air || 0) + (s.left && this.anyOpen ? dt : 0); const lim = Math.min(22, Math.max(0, this.air - K.air) * K.sway); if (this.wob < lim) this.wob = Math.min(lim, this.wob + dt * 3);
    this.wob *= Math.exp(-dt * .42); this.wp = (this.wp || 0) + dt * 1.7;
    // 列车：先亮头灯，再起步
    const busy = this.cb && (G.cur === this.cb && !this.cb.done || !this.rv && this.snapT < 3.2 || s.heat > .4); // 正在剪缆、刚剪完、线圈还烫，列车等一等
    if (this.due && this.t > this.due && !this.tr && !busy && s.left) { this.tr = 1; this.trT = 0; this.due = 0; this.trains++; A.tn(392, .5, .18, 'triangle', 0); A.tn(494, .5, .14, 'triangle', 0); if (this.first('train')) this.yell('列车要开，光会偏东！', 'alert', () => this.tr !== 1); }
    if (this.tr) { this.trT += dt; if (this.tr === 1 && this.trT > K.warn) { this.tr = 2; this.trT = 0; A.nz(2.4, 300, .8, .4, 900); } if (this.tr === 2) { const t = this.trT; this.kick = K.train * sm(0, .5, t) * (1 - sm(1.8, 2.8, t)); if (t > 6) { this.tr = 0; } } }
    const q = this.loads(); s.pull.x = q.x + this.kick + this.wob * Math.cos(this.wp); s.pull.y = q.y + this.swing + this.wob * Math.sin(this.wp); if (this.tr === 2 && this.trT < 1 || !this.rv && this.snapT < 1.2) { s.lean.x = damp(s.lean.x, s.pull.x * (s.tight ? K.still : 1), 2.4, dt); s.lean.y = damp(s.lean.y, s.pull.y * (s.tight ? K.still : 1), 2.4, dt); }
  }
  why() { return null; } reading(w) { return { wall: !this.rv && this.snapT < 4 ? '剪断黑缆，光会往南甩。先稳环再剪。' : this.tr === 2 ? '车头灯一亮就稳环，等列车开走。' : '一边亮多了光会撞墙，对面也开。', coil: '稳环太久，线圈会烧断；光退开就送电。' }[w]; }
  adv() { const s = this.s; if (s.heat > .68 && s.tight) return null; if (!s.tight && this.cb && G.cur === this.cb && this.risky()) return { t: '会甩出去', want: 1 }; if (!s.tight && this.tr === 1 && Math.hypot(this.loads().x + K.train, s.lean.y) > 19) return { t: '快碰墙', want: 1 }; if (s.tight && !this.anyOpen) return { t: '', want: 0 }; if (s.tight && s.gap > 11 && !G.cur && G.idleT <= 0 && this.live_ && this.live_.length) { this.stay = (this.stay || 0) + 1 / 60; return this.stay > 2 ? { t: '灯停着', want: this.stay > 4 } : { t: '', want: 0 }; } this.stay = 0; return null; }
  top() { const s = this.s; return { bar: s.lots.reduce((a, o) => a + (o.on ? 1 : o.v), 0) / 8, rateLabel: s.tight ? '停着' : s.flowing ? '正在亮' : '' }; }
  view(T) { const s = G.hud.box.solid, low = G.h < 330; return G.fit({ l: G.w * .10, r: G.w * .90, t: s[1].b + (low ? 36 : 34), b: s[3].t + (low ? 46 : 50) }, V(0, .02, -.18), 4.9, low ? 1.92 : 2.1, V(.02 * Math.sin(G.now * .21), low ? .38 : .41, 1)); }
  // ---- 画 ----
  draw(p) {
    // 一个闸一块牌：闸的名字，一只拨动开关，底下两格是这边的两片灯。开：钮在右、填满、写“开”；关：钮在左、空心、写“关”
    this.tg = []; if (G.cur || G.ct < .7) return; const g = p.g, s = this.s, w = 88, h = 38, fnt = k => { g.font = `900 ${k}px "Noto Sans SC",sans-serif`; }; for (const d of 'SEWN') {
      if (!this.free[d]) continue; const q = G.scr(axes(ANG[d]).at(GRR, GY + .52)), L = s.lots.filter(o => o.d === d), on = !!this.op[d], all = L.every(o => o.on), stuck = d === 'N' && this.rv && L[1].v >= K.cap && !L[1].on, x = q.x - w / 2, y = q.y - h / 2; this.tg.push({ d, x: q.x, y: q.y, w });
      g.fillStyle = 'rgba(8,16,22,.94)'; g.beginPath(); g.roundRect(x, y, w, h, 7); g.fill(); g.strokeStyle = stuck ? '#ff7a4a' : on && !all ? '#ffcf6b' : '#76858e'; g.lineWidth = on && !all ? 2.4 : 1.4; g.stroke(); g.textBaseline = 'middle';
      if (all) { g.textAlign = 'center'; fnt(14); g.fillStyle = '#ffe9b4'; g.fillText(CN[d] + '边亮了', q.x, q.y + 1); g.textBaseline = 'alphabetic'; continue; }
      g.textAlign = 'left'; fnt(15); g.fillStyle = on ? '#fff1c9' : '#c3ced4'; g.fillText(CN[d] + '闸', x + 7, y + 14.5);
      const sx = x + 41, sy = y + 5, sw = 40, sh = 19, r = sh / 2; g.beginPath(); g.roundRect(sx, sy, sw, sh, r); if (on) { g.fillStyle = '#ffc24a'; g.fill(); } g.strokeStyle = on ? '#ffe7ab' : '#93a2ab'; g.lineWidth = 1.6; g.stroke();
      g.beginPath(); g.arc(on ? sx + sw - r : sx + r, sy + r, r - 3, 0, TAU); g.fillStyle = on ? '#fffaf0' : '#93a2ab'; g.fill(); g.textAlign = 'center'; fnt(12); g.fillStyle = on ? '#2a1a02' : '#c3ced4'; g.fillText(on ? '开' : '关', on ? sx + 13.5 : sx + sw - 13.5, sy + r + .8); g.textBaseline = 'alphabetic';
      const bw = (w - 14 - 4) / 2; L.forEach((o, i) => { const bx = x + 7 + i * (bw + 4), by = y + h - 9.5, v = o.on ? 1 : o.v; g.fillStyle = '#222d35'; g.fillRect(bx, by, bw, 5); g.fillStyle = o.on ? '#ffcf6b' : '#d79b3f'; g.fillRect(bx, by, bw * v, 5); if (stuck && i) { g.strokeStyle = '#ff7a4a'; g.lineWidth = 1.2; g.strokeRect(bx, by, bw, 5); } });
    }
    if (this.tr === 1) { const q = G.scr(V(15.6, -2.6, -36)), t = '列车要开', W = 78, x = clamp(q.x, 60, G.w - 228), y = Math.max(q.y, G.h < 330 ? 74 : 84); g.fillStyle = 'rgba(8,16,22,.92)'; g.beginPath(); g.roundRect(x - W / 2, y - 13, W, 26, 5); g.fill(); g.fillStyle = '#ffe2a0'; g.font = '900 14px "Noto Sans SC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y + 1); g.textBaseline = 'alphabetic'; g.fillStyle = '#ffcf6b'; g.fillRect(x - W / 2, y + 11, W * (1 - this.trT / K.warn), 3); }
  }
  // 小图外圈四边：哪边亮了几片，箭头是谁在拽
  miniOver(g, ui) { const X = 33, Y = 33; for (const d of 'SEWN') { const n = this.s.lots.filter(o => o.d === d).reduce((a, o) => a + (o.on ? 1 : o.v), 0), [x, y] = DIR[d], a = Math.atan2(y, x); if (n < .06) continue; g.beginPath(); g.arc(X, Y, 28.5, -a - .20 * n - .06, -a + .20 * n + .06); g.strokeStyle = '#ffcf6b'; g.lineWidth = 4; g.stroke(); } if (this.rv) { const a = CUTA, x = X + Math.cos(a) * 28.5, y = Y - Math.sin(a) * 28.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y - 5); g.strokeStyle = '#ff4a34'; g.lineWidth = 4; g.stroke(); g.beginPath(); g.arc(x, y, 3.4, 0, TAU); g.fillStyle = '#ff4a34'; g.fill(); } void ui; }
  // ---- 模型 ----
  build() {
    const K_ = G.body.K, M = (g, m, o) => { const q = new THREE.Mesh(g, m); m.userData.keep = Object.values(K_).includes(m); o.add(q); return q; }; this.gates = {};
    for (const d of 'SEWN') {
      const x = axes(ANG[d]), o = new THREE.Group(); o.applyMatrix4(new THREE.Matrix4().makeBasis(x.t.clone().negate(), V(0, 1, 0), x.n).setPosition(x.at(GRR, GY))); this.root.add(o); const q = this.gates[d] = { o };
      M(mg([chip(.78, .62, .40, .02).translate(0, .02, -.02), chip(.86, .06, .50, .015).translate(0, -.30, 0), chip(.86, .05, .48, .012).translate(0, .35, -.02)]), K_.iron, o); M(mg([-.36, .36].flatMap(a => [-.22, .26].map(b => at(cyl(.022, .03, 6), a, b, .19, TAU / 4)))), K_.bright, o); q.lampM = new THREE.MeshBasicMaterial({ color: 0 }); M(mg([at(cyl(.045, .04, 16), .28, .26, .20, TAU / 4)]), q.lampM, o);
      const door = q.door = new THREE.Group(); door.position.set(-.27, 0, .19); o.add(door); M(chip(.56, .40, .045, .012).translate(.27, -.02, 0), K_.steel, door); M(mg([at(cyl(.024, .34, 10), .0, -.02, .02)]), K_.lead, door); q.barM = new THREE.MeshBasicMaterial({ color: 0 }); M(mg([-.10, 0, .10].map(k => chip(.34, .035, .02, .004).translate(0, k - .02, .17))), q.barM, o);
      if (d === 'S') { const arm = q.arm = new THREE.Group(); arm.position.set(0, .10, .24); o.add(arm); M(mg([at(cyl(.030, .40, 12), -.13, .20, 0), at(cyl(.030, .40, 12), .13, .20, 0), at(cyl(.055, .10, 14), -.13, 0, 0, 0, 0, TAU / 4), at(cyl(.055, .10, 14), .13, 0, 0, 0, 0, TAU / 4)]), K_.steel, arm); M(at(cyl(.042, .36, 16), 0, .40, 0, 0, 0, TAU / 4), K_.amber, arm); arm.rotation.x = -.25; }
      if (d === 'E') { M(chip(.70, .11, .05, .01).translate(0, -.02, .235), K_.iron, o); q.bolt = M(mg([at(new THREE.CylinderGeometry(.075, .082, .08, 6), 0, 0, 0, TAU / 4), at(cyl(.10, .02, 22), 0, 0, -.045, TAU / 4)]), K_.bright, o); q.bolt.position.set(0, -.02, .27); }
      if (d === 'W') { q.weldM = new THREE.MeshStandardMaterial({ color: 0x8a8580, metalness: .7, roughness: .45 }); const L = [[-.26, .17], [-.10, .175], [.06, .17], [.22, .16], [.235, .04], [.23, -.12]], b = []; for (let i = 0; i < L.length - 1; i++) for (let k = 0; k < 8; k++) b.push(at(new THREE.SphereGeometry(.021, 8, 6), lerp(L[i][0], L[i + 1][0], k / 8), lerp(L[i][1], L[i + 1][1], k / 8), .262)); q.weld = M(mg(b), q.weldM, o); M(chip(.20, .13, .02, .004).translate(-.12, -.06, .225), new THREE.MeshBasicMaterial({ color: new THREE.Color(.62, .05, .03) }), o); }
    }
    this.rail = new Rail(); this.rail.x = 17.4; this.root.add(this.rail.root); this.cable = new BlackCable(K_); this.root.add(this.cable.root); this.old = new OldTown(); this.root.add(this.old.root);
    const jm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, .16, .09) }), X = JOINT; for (const r of [4.60, 4.90]) { const q = new THREE.Mesh(at(cyl(.158, .05, 24), 0, 0, 0, TAU / 4), jm); q.applyMatrix4(new THREE.Matrix4().makeBasis(X.t.clone().negate(), V(0, 1, 0), X.n).setPosition(X.at(r, .885 + (r - 4.6) * .06))); this.root.add(q); (this.hoops ||= []).push(q); }
  }
  frame(dt) {
    const s = this.s, t = U.uT.value; for (const d of 'SEWN') { const q = this.gates[d], on = this.op[d] && !!this.next_(d), all = this.free[d] && !this.next_(d), run = on && !s.tight && !s.dead; q.door.rotation.y = damp(q.door.rotation.y, this.free[d] ? -1.9 : 0, 6, dt); const k = run ? 1 + .4 * Math.sin(t * 14) : on ? .35 : all ? .8 : 0; q.lampM.color.setRGB(.06 + 2.2 * k, .05 + 1.4 * k, .04 + .4 * k); q.barM.color.setRGB(.03 + 2.6 * k, .025 + 1.5 * k, .02 + .5 * k); if (!this.free[d]) q.lampM.color.setRGB(.9, .10, .05); }
    const R = this.rail, L = s.lots, st = L[2].on ? 1 : L[2].v; if (this.tr === 2) { this.tv = Math.min(17, (this.tv || 0) + dt * 6.5); R.x -= this.tv * dt; if (R.x < -60) { R.x = 62; this.tv = 0; } } else { this.tv = 0; if (R.x !== 17.4) R.x = this.trains < 2 ? Math.max(17.4, (R.x < 17 ? 62 : R.x) - 9 * dt) : R.x; } R.frame(dt, st, L[2].on ? 1 : .2, this.tr ? 1 : 0);
    if (!this.rv) { const k = this.snapT, z = this.cable.near; z.position.set(1.6 * k * k, -3.0 * k * k, -5 * k * k); z.visible = k < 2.2; this.cable.u.uRv.value = Math.max(0, 1 - k * 3); this.hoops[1].visible = k < .1; G.city.rk = clamp(1 - (k - .35) / 2.1); this.cable.red.color.setRGB(.10, .02, .015); }
    this.old.frame(Math.min(1, s.show[LOT.NORTH]), this.wk);
  }
  after(t, dt) { if (G.state !== 'win') return; const s = this.s; s.amb = 1; this.rv = 0; this.snapT = (this.snapT || 0) + dt; s.pull.x = s.pull.y = 0; this.wk = sm(7.0, 8.3, t); if (t > 7.0 && !this.chime) { this.chime = 1; A.light(4); } if (t > this.filmT) this.wk = 1; }
  gone() { this.cable.dispose(); }
}
