// 第二场，那块漆。渡鸦在冲洗排污管，绿水一股一股顶过来。右上角看得见下一股多长：短的顶着冲过去，长的躲在管墩后头修船
// 到了管口，往前舱放水压低船头，爪子够着了吸两管绿水，再低一点撕一块漆皮。水放多了，拧回阀门，拿气压枪往外抽
import { THREE, V, clamp, lerp, damp, sm } from '../kit.js';
import { S as A } from './audio.js';
import { ELEC, GAS, MOTOR, CREW, LINE } from './sim.js';
import { G, P, wall } from './game.js';
import { Flange, Crack, Mud, Grab } from './faults.js';
import { Fault, OIL } from '../chain.js';
import { IW, GR, PU } from './tools.js';
import { grip } from './bite.js';
import { toFix, sign } from './story.js';
import { Voyage, M, MW, MH, LINE_ } from './road.js';
import { Bed } from './stone.js';
import { Piers, Surge, Tube } from './outfall.js';
import { Outfall, Crate, flake } from './sea.js';

const WAY = 140, LEE = [[-20, 4], [35, 45], [67, 77], [99, 109]], AHEAD = 7; // 管口、几段背水的地方（船身中间在这一段里就冲不着），墩子立在那一段前头几米
const FIRST = 7.6, REST = 8.2, SHORT = 2.5, LONG = 4.4, SHOVE = 5.4, SPEED = 10; // 头一股什么时候到、两股隔几秒、短的长的各几秒、每秒把船往回推几米；小图上水头每秒走几米
const WASH = [96, 84], TEAR = .24, NEED = [.22, .22, .42], FILL = .050;     // 绿水多少秒冲干净；顶着水头硬推，裂缝每秒撕大几成；够着绿水、漆皮，前舱要多少水；阀门开着每秒进几成
const PIN = V(.30, -2.46, 0), TIP = V(6.06, -1.88, .72), AMP = .26, HEAVY = 1.9, MOUTH = [5.80, .20], KEEP_AT = V(4.42, -1.62, 1.05); // 船头绕着哪里歪；爪尖；压满歪多少；样本箱
const turned = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return V(v.x * c - v.y * s, v.x * s + v.y * c, v.z); };
const GREEN = '#8fe05a', HIGH = .49; OIL.green ??= new THREE.Color(.10, .85, .07); // 气压枪管子里吸进来的绿水（公用的颜色表里还没有）。HIGH：前舱水过了这儿，灌得慢下来，还有几秒能救

// 前舱的进水阀：反着拧开放水，正着拧回去。拧完一头，接着就是另一头
class Valve extends Fault {
  constructor(e, open) { const f = new Flange(CREW, true); super({ k: CREW, label: open ? '前舱水够多了' : '爪子够不着', cause: '前舱进水阀', w: .7, pri: open ? 50 : 32, pos: f.pos, dir: f.dir, key: f.key, steps: [{ k: IW, m: 'turn', dir: open ? 1 : -1, n: 1.2, h: open ? '顺时针，拧紧' : '逆时针，放水' }] }); this.e = e; this.open = open; }
  get q() { return this.open ? 1 - this.p : this.p * .8; } fx(e) { e.leak[CREW] += FILL * this.q * (G.sim.lv[CREW] > HIGH ? .25 : 1); } part() { return G.boat.n[this.key]; } jet() { return this.q > .05 ? { p: this.hole(), n: this.dir, q: this.q * .9 } : null; }
  // 开着、还不够低：让它接着灌，不催。关着、已经够低：也不催
  get keep() { const v = G.sim.lv[CREW], e = this.e; return this.open ? v < e.enough : v >= e.need - .004 || e.gap > 6; } gone() { if (G.state === 'play' && !G.over) this.e.valve(!this.open); }
}
// 前舱水太高：气压枪往外抽，爪子跟着抬起来
class Bail extends Fault {
  constructor(e) { super({ k: CREW, label: '水快淹过仪表', cause: '前舱水放多了', w: .7, pri: 45, pos: P(CREW, -.86, -.66, wall(CREW, -.86, -.66) + .16), steps: [{ k: PU, m: 'pump', dir: 1, oil: 'new', h: '往回拉，抽出去' }] }); this.e = e; } fx() { }
  on(d) { const v = G.sim.lv, e = this.e, lo = e.got < 3 ? e.need + .04 : 0; if (v[CREW] > lo) v[CREW] = Math.max(lo, v[CREW] - .15 * Math.max(0, d)); } /* 抽到还够得着为止，不用再放一回水 */ gone() { if (G.state === 'play' && !G.over) this.e.bail(); }
}
// 管嘴伸进绿水里，拉两次活塞，两管
class Sample extends Fault {
  constructor(e) { const s = { k: PU, m: 'pump', dir: 1, oil: 'green', h: '往回拉，吸满一管' }; super({ k: -1, label: '够着绿水了', cause: '管口的绿水', w: 1.6, pri: 36, pos: TIP.clone(), steps: [s, s] }); this.e = e; } fx() { }
  // 够不着的时候活塞退回原处，不然拉到头的活塞再也拉不动
  use() { this.kk = 0; } stroke(k, dk) { if (this.kst !== this.st) { this.kst = this.st; this.kk = 0; } /* 换了一管，从头算 */ if (!this.e.near) { grip.k = grip.kw = this.kk || 0; if (!(this.pin > 0)) { this.pin = .6; A.slip(); G.note('够不着了', this.hole(), 1); G.drop(.3); if (this.e.T - (this.sl_ ?? -9) > 2.5) this.e.slips++; this.sl_ = this.e.T; } return; } this.kk = k; super.stroke(k, dk); } on() { this.e.fill(this.st, this.p); } left(i) { this.e.bag(i); }
}
class Scrap extends Fault { // 铁皮卷进桨里：夹出来
  constructor(e) { super({ k: -1, label: '铁皮卡住桨', cause: '冲过来的废铁', w: 1, pri: 6, pos: V(-4.86, -.05, .62), steps: [{ k: GR, m: 'pull', d: 96, way: Math.PI * .75, h: '往左下拖，扯出来' }] }); this.e = e; } // 桨慢一半
  fx() { } put(p) { const o = this.e.tin; if (p) o.position.copy(p); else o.position.copy(this.pos); } gone() { this.e.tin.visible = false; }
}

export class Press extends Voyage {
  constructor() {
    super({ id: 'e2', goal: '开到管口', len: WAY }); const s = G.sim; s.seepy = .87; this.stops = LEE.map(([a, b]) => ({ a, b })); this.x = 0; this.drownHelp = '顶着水头硬推，漏口会撕大。水头长，就躲到管墩后头修。';
    const sea = this.sea = new THREE.Group(), w = this.w_ = new THREE.Group(); this.root.add(sea); sea.position.copy(PIN); sea.add(w); w.position.copy(PIN).negate(); this.bed = new Bed(w); this.piers = new Piers(w, 4); this.pipe = new Outfall(w, PIN.x + MOUTH[0], PIN.y + MOUTH[1]); this.surge = new Surge(this.root);
    this.tubes = [new Tube(this.root), new Tube(this.root)]; this.chip = flake(this.root); const c = this.crate = new Crate(this.root, KEEP_AT, false); c.o.scale.setScalar(1.12); this.inside = c.o.children.slice(3, 5); this.inside.forEach(q => q.visible = false);
    this.tin = new THREE.Mesh(new THREE.PlaneGeometry(.95, .62, 7, 5), new THREE.MeshStandardMaterial({ color: 0xa8512a, metalness: .5, roughness: .6, side: THREE.DoubleSide, emissive: 0x241006, emissiveIntensity: 1, envMapIntensity: .9 })); { const a = this.tin.geometry.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i); a.setZ(i, .18 * Math.sin(x * 6 + 1) + .10 * Math.cos(y * 9 + x * 4)); a.setY(i, y * (1 + .25 * Math.sin(x * 9))); } this.tin.geometry.computeVertexNormals(); } this.tin.frustumCulled = false; this.tin.visible = false; this.root.add(this.tin);
    Object.assign(this, { T: 0, got: 0, left: 1, w: 0, need: NEED[0], near_k: 0, sg: [{ t: FIRST, d: SHORT }], n: 0, flow: 0, back: 0, washed: 0, slips: 0, overs: 0, adrift: 0, tore: 0, peak: 0 }); while (this.sg.length < 4) this.more(); this.place(0);
  }
  get gap() { return WAY - this.x; } get near() { return G.sim.lv[CREW] >= this.need - .006 && this.gap < 1.4; } get meter() { return { record: Math.round(100 * clamp(this.left)), recordMeter: '绿水还剩', recordUnit: '%' }; }
  get enough() { return this.got < 2 ? .38 : this.got < 3 ? .48 : 0; }

  // ---- 一股一股的绿水。sg 是接下来几股：t 几秒时冲到，d 冲几秒 ----
  more() { const q = this.sg[this.sg.length - 1]; this.n++; this.sg.push({ t: q.t + q.d + REST, d: this.phase || this.n % 2 === 0 ? SHORT : LONG }); }
  at(t) { return this.sg.some(q => t >= q.t && t < q.t + q.d); }
  get wave() { return this.sg.find(q => q.t + q.d > this.T); } // 正在冲的，或者下一股
  get out() { return !this.under(); } // 没东西挡着
  // 顶着水头推，走得慢。绿线把前面那几股也算进去
  reach_() { const s = G.sim, t = Math.min(26, s.left(G.e)), top = this.top; let x = this.x, v = Math.max(0, this.v); for (let u = 0; u < t; u += .2) { v += (top - v) * .4; x += .2 * (v - (this.at(this.T + u) && !this.under(x) ? SHOVE : 0)); } return t <= 0 ? 0 : clamp(x - this.x, 0, 400); }
  reach() { if (this.rt !== this.T || this.ro !== G.sim.on) { this.rt = this.T; this.ro = G.sim.on; this.rm = this.reach_(); } return this.rm; }

  place(dt) {
    const x = this.x, w = i => 3.0 + (LEE[i][1] + AHEAD - x) * M - AHEAD * M + 1.6; this.sea.rotation.z = G.state === 'play' ? -G.list : 0; const d = this.wx = LEE.map((_, i) => w(i)); d.forEach((v, i) => this.piers.put(i, v)); this.pipe.o.position.x = PIN.x + MOUTH[0] + this.gap * M; this.pipe.o.visible = this.gap < 44; this.bed.step(x);
    const deep = lerp(-3.7, -5.0, sm(.15, 1, this.near_k)); for (const t of this.bed.t) t.position.y = deep; const q = this.wave, T = this.T, a = 5 + (q.t - T) * 6, b = 5 + (q.t + q.d - T) * 6, near = d.filter(v => v > -9 && v < 16).slice(0, 3); this.surge.step(dt, a, b, near, this.left, a < 16 && b > -13, G.near || 0); this.pipe.step(dt, this.left, G.h * (G.ren ? G.ren.getPixelRatio() : 1));
  }
  flood(gd) {
    const T = this.T, q = this.sg[0]; if (T > q.t + q.d + 2.2) { this.sg.shift(); this.more(); } const on = this.on_ = this.at(T), out = this.out; if (on && !this.was) { A.nz(1.9, 150, .5, .8, 70, 'lowpass'); G.shake = Math.max(G.shake, out ? 9 : 4); } this.was = on; const w = this.wave; if (w && w.t - T < .9 && !w.f) { w.f = 1; this.pipe.flush = w.d + .9; }
    this.flow = damp(this.flow, on && out ? 1 : 0, 5, gd); this.cur = -SHOVE * (this.phase ? .82 : 1) * this.flow; if (this.flow > .4) G.shake = Math.max(G.shake, 3.2);
    // 顶着推：漏口一点点撕大；老是硬顶，又裂一处
    if (this.flow > .5 && G.sim.push > .5 && !this.phase) { this.tore += gd; let any = 0; for (const f of G.faults) if (!f.done && f.flow && f.k >= 0 && f.k < 4) { any = 1; f.big ??= f.q0; f.q0 = Math.min(f.big * 2, f.q0 * (1 + TEAR * gd)); f.rip = (f.rip || 0) + gd; if (f.rip > .8 && !f.cry) { f.cry = 1; A.buckle(); G.note('漏口撕大了', f.hole(), 1); } } if (this.tore > (any ? 4.2 : 6)) { this.tore = 0; this.rips = (this.rips || 0) + 1; G.add(new Crack(this.rips % 2 ? GAS : MOTOR, this.rips % 2 === 0, .5)); this.shout('顶得太狠，又裂了一处！', 'panic', () => this.flow > .3); } }
    // 被冲回来：头一回卷进一块铁皮，桨转不动
    const v = this.v + this.cur; if (v < -.6 && !this.phase) { this.back -= v * gd; if (this.back > 8 && !this.scrap && this.washed < 2) { this.washed++; const f = this.scrap = G.add(new Scrap(this)); this.tin.visible = true; this.tin.position.copy(f.pos); f.gone = () => { this.tin.visible = false; this.scrap = null; this.back = 0; }; A.clink(); G.jolt(6); if (this.washed < 2) this.shout('停在空地上会被冲走，贴到管墩后头！', 'panic', () => this.out && this.on_); } } else if (!on) this.back = Math.max(0, this.back - gd * 2); if (!on) this.tore = Math.max(0, this.tore - gd * .8);
  }

  // ---- 管口 ----
  valve(open) { const f = this.vf = G.add(new Valve(this, open)); f.t = 1; f.later = () => this.gap > 6; if (open) { this.poured = 1; G.sim.trim = true; } return f; }
  bail() { const f = G.add(new Bail(this)); f.t = 1; f.later = () => G.sim.lv[CREW] < .535; }
  fill(i, k) { const t = this.tubes[i]; t.o.visible = true; t.fill(k); t.o.position.copy(TIP).add(V(-.02, .34, .12)); }
  bag(i) { this.got = i + 1; const t = this.tubes[i], p0 = t.o.position.clone(), to = this.crate.o.position.clone().add(V(-.13 + i * .11, .02, .24)), q = { k: 0 }; t.fill(1); A.clink(); G.fx.pop(p0, 1, [.7, 2.2, .5]); G.tween(q, 'k', 1, .6, () => { A.clink(); }); this.fly = (this.fly || []).concat({ o: t.o, q, p0, to, s: .34 }); this.need = NEED[Math.min(2, this.got)]; }
  ship(dt) { for (const f of this.fly || []) { const k = f.q.k; f.o.position.lerpVectors(f.p0, f.to, k); f.o.position.y += .5 * Math.sin(Math.PI * k); f.o.scale.setScalar(lerp(1, f.s, k)); } this.crate.step(dt); }

  step(gd, dt) {
    const s = G.sim; if (this.going) this.T += gd; this.gear = (this.scrap ? .5 : 1) * (this.phase ? .62 : 1); this.cap = WAY; this.flood(gd); super.step(gd, dt); if (!this.phase && this.gap < 9) { this.phase = 'take'; for (const q of this.sg) if (q.t > this.T + 6) q.d = SHORT; }
    if (this.going && this.got < 3) this.left = Math.max(0, this.left - gd / WASH[+G.hard]); this.near_k = damp(this.near_k, this.phase ? 1 : 0, 2.2, dt); this.peak = Math.max(this.peak, s.danger); this.place(dt); this.ship(dt);
    if (this.phase && !this.end_) { const v = s.lv[CREW]; if (v > .53 && !this.hi_) { this.hi_ = 1; this.overs++; } else if (v < .46) this.hi_ = 0; if (this.gap < 1.4) this.at_ = 1; else if (this.gap > 3 && this.at_) { this.at_ = 0; this.adrift++; } } /* 取样稳不稳：水放过头几回，被冲开几回 */
    const g = this.got, far = this.gap > 1.4; this.goal = !this.phase ? '开到管口' : g >= 3 ? '拧紧前舱阀门' : far ? this.poured ? '推回管口' : '靠上管口' : g < 2 ? s.lv[CREW] < this.need ? '压低船头' : '吸两管绿水' : s.lv[CREW] < this.need ? '再压低一点' : '撕下那块漆';
    this.gauge = this.phase ? { v: g, name: '样本', unit: '/ 3', bar: this.left, low: this.left < .25 } : { v: Math.ceil(this.gap), name: '离管口', unit: '米', bar: this.left, low: this.left < .25 }; this.progress = clamp((this.phase ? .5 : .5 * this.x / WAY) + g * .15);
    this.instruction = G.hard || !this.phase ? '' : far ? '推进，顶到管口上' : this.vf?.open && s.lv[CREW] < this.need ? '船头在往下压' : ''; this.coach(gd);
  }
  lean() { if (this.end_) return 0; return this.phase ? -G.sim.lv[CREW] * HEAVY * AMP : .022 * G.sim.push + .05 * this.flow; }
  coach(gd) {
    const s = G.sim, v = s.lv[CREW]; if (G.sayT > 2.4) { if (this.vf?.open && v > (this.got < 3 ? .53 : .50) && !this.cry1) { this.cry1 = 1; this.shout('水到仪表了，拧回阀门！', 'panic', () => this.vf.open && G.hud.grip.t !== this.vf); } else if (this.phase && this.gap > 3 && this.on_ && !this.cry2 && !s.on) { this.cry2 = 1; this.shout('它把我们冲开了，推进顶住！', 'panic', () => !G.sim.on); } else if (this.left < .28 && !this.cry3 && this.got < 3) { this.cry3 = 1; this.shout('绿水快冲没了，快！', 'panic'); } } if (v < .4) this.cry1 = 0; this.teach(gd);
  }
  judge() {
    if (G.sim.lv[CREW] >= LINE && this.phase) return this.lose('crew', '水淹过了仪表', '阀门开着，前舱的水一直涨。够低了就拧紧，多了拿气压枪抽。'); if (super.judge()) return true;
    if (this.left <= 0) return this.lose('wash', '绿水冲干净了，没证据了', '短的水头可以顶着冲。漏口修好，两股水之间能多过一个管墩。'); return false;
  }

  *run() {
    const s = G.sim, H = G.hard; s.lv[MOTOR] = .10; this.cine = true; const old = this.old; yield .5; if (!old) { this.shout('他们说，只在夜里排。管子就在前面。', 'alert'); yield 1.7; } this.seen(); this.going = 1; const c = this.c1 = G.add(new Crack(MOTOR, false, .4)); c.q0 = H ? .042 : .037; s.flips = 0;
    yield .7; if (!old) this.shout('绿水要冲过来了。先冲到管墩后头，还是先焊？', 'alert', () => !s.on && !c.done && G.hud.grip.t !== c);
    yield () => this.x > 52 || this.T > 30; const f = G.add(new Flange(ELEC, true, { q0: .036, cause: '冲来的铁件砸的' })); A.bang(1); A.burst(); G.jolt(6);
    yield () => this.x > 88; if (!this.phase) G.add(new Mud()); yield () => this.phase;
    // 到了管口：压低船头，两管水，一块漆
    this.valve(false); this.bail(); const w = this.sf = G.add(new Sample(this)); w.later = () => !this.near && G.cur !== w; yield () => this.gap < 3; this.shout('爪子差一截，往前舱放点水。', 'alert', () => !this.poured && G.hud.grip.t !== this.vf);
    yield () => s.lv[CREW] > .13; if (!this.got) this.shout('对，再低点。', 'alert', () => !this.near); yield () => this.got >= 1; yield () => this.got >= 2; w.done || (w.done = true);
    this.pipe.skin.visible = false; G.fx.shards(this.pipe.tag.getWorldPosition(V()).add(V(0, 0, .3)), 14); const E = this, p = this.pf = G.add(new Grab({ label: '够着漆了', cause: '管壁上的漆', w: 1.8, pri: 36, pos: TIP.clone(), reach: () => E.near, steps: [{ k: GR, m: 'pull', d: 92, way: -Math.PI / 2, h: '往上撕' }] })); p.later = () => !this.near && G.cur !== p;
    p.put = q => { const o = this.chip; o.visible = !!q; if (q) o.position.copy(q).add(V(0, 0, .1)); }; if (!this.near) this.shout('漆底下还有一层！再低一点，撕一块。', 'alert', () => !this.near && !(this.vf.open)); else this.shout('漆底下还有一层，撕一块！', 'alert', toFix(p));
    yield () => p.done; this.got = 3; this.pipe.tag.visible = false; { const o = this.chip, q = { k: 0 }; o.visible = true; o.position.copy(TIP).add(V(-.1, .3, .3)); G.tween(q, 'k', 1, .6); this.fly.push({ o, q, p0: o.position.clone(), to: this.crate.o.position.clone().add(V(-.02, .34, .26)), s: .8 }); } A.pull();
    if (this.vf.open) { this.shout('到手了，拧紧阀门！', 'panic', toFix(this.vf)); G.hud.flash(IW, 'ask'); } yield () => !this.vf.open || G.over; if (G.over) yield () => false; yield* this.show_();
  }
  // 收尾：漆皮翻到眼前，底下是渡鸦的标；再放进箱子，扣上
  *show_() {
    G.cancel(); this.cine = true; for (const f of G.faults) f.done = f.dead = true; G.go('all', .5); this.end_ = 1; G.sim.trim = false; yield .5; const o = this.chip, L = this.fly.find(f => f.o === o), p0 = o.position.clone(), s0 = o.scale.x; L.q.k = 1; this.fly = this.fly.filter(f => f.o !== o); this.shout('救援队的编号底下，是渡鸦的标！', 'panic'); A.whoosh(); let t = 0;
    yield d => { t += d; const a = sm(0, .45, t), b = sm(2.1, 2.6, t), D = 3.2, hold = G.wld(G.w * .5, G.h * .42, D), size = lerp(s0, 1.7, a) * lerp(1, .29 / 1.7, b), box = this.crate.o.position.clone().add(V(.12, -.01, .24)); o.position.lerpVectors(p0, hold, a); if (b > 0) o.position.lerpVectors(hold, box, b); o.scale.setScalar(size); o.rotation.y = .5 * Math.sin(t * 1.3) * (1 - b); o.rotation.z = G.list * a * (1 - b); return t > 2.65; };
    A.seat(); G.shake = 4; G.fx.pop(this.crate.o.position.clone().add(V(0, 0, .4)), 1.4, [1.2, 2.2, 1.4]); this.shout('够他们解释的了。', 'joy'); yield 1.4; G.win();
  }
  // 评分看取样稳不稳：在管口被冲开、水放过头、够不着还拉，各扣一点；路上被冲回去、漏口撕大也扣
  mark() { const { adrift: n, overs: o, slips: k, washed: w, left } = this, r = this.rips || 0; return { v: clamp(1 - .16 * n - .16 * o - .10 * k - .15 * w - .12 * r - .8 * clamp(.35 - left)), note: `${n ? `取样时被冲开 ${n} 次` : o ? `水放多了 ${o} 次` : '取样没被冲开'}，绿水还剩 ${Math.round(left * 10)} 成`, miss: w ? '水头来时别停在空地上' : n ? '水头快到就推进，顶住管口' : o ? '够得着就拧上，别多放水' : r ? '长的水头别硬顶' : '够着了再拉' }; }
  closing(dt) { this.place(dt); this.crate.step(dt); return false; }

  // ---- 镜头：赶路时和第一场一样；到了管口往左上让，右下角留给爪子和管口 ----
  camera(Q) {
    const w = G.w, h = G.h, B = G.hud.box.solid, bar = B[3], top = B[0].t + 26, k = sm(0, 1, this.near_k), sa = Q.s * .95, ax = w * .50 + Q.s * .30 - .55 * sa, ay = Q.y + .02 * sa, sb = Math.min((bar.t - 6 - top) / 5.15, (lerp(bar.r, w, .42) - 178) / 10.7, Q.s * 1.06), tip = Math.min(lerp(bar.r, w, .42), bar.r + sb * .7 + 26), bx = tip - TIP.x * sb, by = bar.t - 6 + PIN.y * sb, s = 1 / lerp(1 / sa, 1 / sb, k), p = turned(PIN.clone().negate(), -G.list).add(PIN); this.sea.rotation.z = -G.list; return { at: [p.x, p.y], x: lerp(ax, bx, k), y: lerp(ay, by, k), s };
  }
  paint(p) {
    super.paint(p); if (!this.phase || this.end_) return; const g = p.g, v = G.sim.lv[CREW], f = this.vf; if (f?.open && !(G.near > .5) && G.sim.lv[CREW] < this.enough) { const c = G.scr(f.hole()); sign(p, '进水中', c.x, c.y - 26, LINE_); }
    if (G.near > .5 || this.got > 2 || this.gap > 5) return; const c = G.scr(TIP), d = Math.max(0, this.need - v) * HEAVY * AMP * 5.8, y1 = Math.min(G.scr(TIP.clone().add(V(0, -Math.max(.02, d), 0))).y, G.h - 12), ok = this.near, col = ok ? '#9dff6a' : '#ffe14d'; if (ok) return; const tx = c.x; // 还差多少：爪尖往下一段虚线，横杠就是要到的地方
    g.save(); g.setLineDash([6, 6]); g.beginPath(); g.moveTo(tx, c.y + 6); g.lineTo(tx, y1); p.ink(3.5, col); g.restore(); g.beginPath(); g.moveTo(tx - 24, y1); g.lineTo(tx + 24, y1); p.ink(4.5, col); if (f?.open) { const y = c.y + (y1 - c.y) * (.3 + .6 * ((G.now * 1.2) % 1)); g.beginPath(); g.moveTo(tx - 9, y - 7); g.lineTo(tx, y + 3); g.lineTo(tx + 9, y - 7); p.ink(4, col); }
  }
  // ---- 右上角：管墩、背水的地方、一股一股的绿水、管口 ----
  shelter(g, a, b, q) { if (q.a < 0) { g.fillStyle = 'rgba(160,190,186,.13)'; g.fillRect(a, 14, b - a, MH - 21); } else { g.fillStyle = 'rgba(160,190,186,.16)'; g.fillRect(a, 16, b - a, MH - 23); } const x = b + 2; g.fillStyle = '#c4cbbd'; g.fillRect(x, 19, 8, MH - 27); g.fillRect(x - 3, MH - 13, 14, 5); g.fillStyle = '#d7a31c'; g.fillRect(x, 25, 8, 3); g.fillStyle = '#9a5a34'; g.fillRect(x - 8, 13, 24, 7); }
  under_(g, px) {
    const T = this.T, t = G.now; for (const q of this.sg) { const a = Math.max(-4, px(this.x + (q.t - T) * SPEED)), b = Math.min(MW + 4, px(this.x + (q.t + q.d - T) * SPEED)); if (b < 0 || a > MW) continue; const hot = q.t <= T; g.beginPath(); g.moveTo(b, 13); g.lineTo(b, MH - 8); g.lineTo(a, MH - 8); for (let y = MH - 8; y >= 13; y -= 5) g.lineTo(a + 3.5 * Math.sin(y * .5 + t * 6), y); g.closePath(); g.fillStyle = hot ? 'rgba(126,214,72,.50)' : 'rgba(126,214,72,.34)'; g.fill(); g.strokeStyle = GREEN; g.lineWidth = 2; g.lineJoin = 'round'; for (let x = a + 9 - ((t * 14) % 13); x < b - 3; x += 13) if (x > a + 4) for (const y of [24, 57]) { g.beginPath(); g.moveTo(x + 4, y - 4); g.lineTo(x, y); g.lineTo(x + 4, y + 4); g.stroke(); } }
  }
  far_(g, px) { const x = px(WAY) + 4; if (x > MW + 12) return; g.fillStyle = '#9a5a34'; g.fillRect(x, 44, 16, MH); g.fillStyle = `rgba(143,224,90,${(.25 + .75 * this.left).toFixed(2)})`; g.fillRect(x + 3, 41, 10, MH); g.fillStyle = '#c9b48a'; g.fillRect(x - 2, 42, 4, 6); g.fillRect(x + 14, 42, 4, 6); }
  bar(g, px) { if (this.phase) return; super.bar(g, px); }
}
