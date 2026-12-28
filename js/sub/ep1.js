// 第一场，敲门声。推进往前走，破口吃水；悬停停下来抽水。赶到沉船，扣上对接管，把两只救生胶囊接回来，再割断管子
import { V, TAU, clamp, lerp, damp, rnd, sm } from '../kit.js';
import { S as A } from './audio.js';
import { GAS, MOTOR, PUMP, CREW, ELEC, LINE } from './sim.js';
import { G, P, COMPS } from './game.js';
import { Flange, Crack, Rack } from './faults.js';
import { Fault, seam } from '../chain.js';
import { IW, GR, TO, PU } from './tools.js';
import { within, toFix, sign } from './story.js';
import { Voyage, M, MW, MH, LINE_, STOP_, WARN_, label } from './road.js';
import { Bed, stone, block } from './stone.js';
import { eave, Slide, Wreck, Hose } from './wreck.js';
import { Pod, seats } from './people.js';
import { rack } from './sea.js';

const WAY = 90, EAVE = [32, 50], PIT = [65, 71], HIT = [56, 74];  // 沉船、岩檐、石槽，离出发点几米；船身中间在 HIT 里才会被砸着，也就是船头伸进了石槽。檐口停船往前滑四米，船头还够不着
const DOCK = 9, NEAR = 3.4, SLACK = 4.6, SNAP = 8.6;       // 离舱口几米能扣管；贴到几米就碰上；管子几米以内是松的，拉到几米就断
const FALL = [10.5, 10], LEN = 1.4;                        // 头一阵石头什么时候砸到底，以后隔几秒一阵，一阵多久
const COLLAR = V(4.36, .32, .34), CROSS = 6.2;             // 自己船上的接口；胶囊一路滑过来几秒

// 扣管：抓钳把管子拖过去扣上，扳手拧开对面的舱盖
class Dock extends Fault {
  constructor(e, again) { super({ k: -1, w: 1.6, pri: 40, label: '管子没扣上', cause: '对接管', pos: e.wreck.to(V(.3, 0, .1)), steps: [{ k: GR, m: 'pull', d: 110, way: 0, h: '往右拖，扣上去' }, { k: IW, m: 'turn', dir: -1, n: 1.6, h: '逆时针画圈' }].slice(0, again ? 1 : 2) }); this.e = e; }
  fx() { } hole() { return this.st ? this.e.wreck.lid.localToWorld(V(-.02, 0, .52)) : this.e.wreck.to(V(.34, 0, .1)); } part() { return this.e.wreck.wheel; } put(p) { this.e.hand = p ? p.clone() : null; }
  left(i) { if (!i) { this.e.join(); this.label = '舱盖没开'; } } gone() { this.e.wreck.open_ = 1; if (this.st === 0) this.e.join(); }
  upd(dt) { super.upd(dt); this.look?.lerp(this.hole(), 1 - Math.exp(-8 * dt)); }
}
// 压着二号胶囊的架子：在沉船里，跟着船走
class Beam extends Rack {
  constructor(e, p, node) { super(-1, e.wreck.to(p), node); this.e = e; this.p1 = p; this.pri = 12; } hole() { return this.e.wreck.to(this.p1); } upd(dt) { super.upd(dt); this.look?.lerp(this.hole(), 1 - Math.exp(-8 * dt)); }
}
// 割断对接管：竖着一刀
class Shear extends Fault {
  constructor(e) { super({ k: -1, label: '管子拽着船', cause: '对接管', w: 1.6, pri: 60, pos: e.hose.at(.3), steps: [{ k: TO, m: 'trace', v: 34, h: '顺着虚线慢慢割' }] }); this.e = e; const p = this.at0 = e.hose.at(.3); this.cutline([p.clone().add(V(0, .50, .42)), p.clone().add(V(.02, 0, .52)), p.clone().add(V(0, -.50, .42))], .02); }
  at(i) { return super.at(i).add(this.e.hose.at(.3)).sub(this.at0); } a() { return this.at(this.i); } hole() { return this.e.hose.at(.3).add(V(0, 0, .5)); } fx() { } on() { G.fx.spark(this.a(), 3, 2); } upd(dt) { super.upd(dt); this.look?.lerp(this.at(this.L.length / 2), 1 - Math.exp(-8 * dt)); }
}

export class Knock extends Voyage {
  constructor() {
    super({ id: 'e1', goal: '开到沉船边上', len: WAY }); this.worn = [7, .13, 8, .5]; this.froth = .48; /* 路短了，晾着的漏口撕得快些 */ G.sim.seepy = .87; this.drownHelp = '船头前的绿线，是现在还能推多远。推到头之前停下来，把漏口堵上。';
    this.bed = new Bed(this.root); this.stops = [{ a: EAVE[0], b: EAVE[1], pad: 5 }]; this.eave = eave(this.root, 5.6); this.slide = new Slide(this.root); this.wreck = new Wreck(this.root); this.hose = new Hose(this.root); this.hose.o.visible = false; this.jaws = seats(this.root);
    this.pods = [0, 1].map(i => { const p = new Pod(i); this.root.add(p.o); return { i, p, st: 'ship', t: 0, at: V(i ? 3.05 : 1.45, -.47, .12), size: 1.05 }; }); this.beam_ = V(3.0, -.12, .42); this.rackn = rack(this.wreck.o, this.beam_.clone()); this.rackn.rotation.z = -.16;
    Object.assign(this, { T: 0, wx: WAY, wv: 0, wy: 0, near_k: 0, tight: 0, joined: 0, tied: 0, snaps: 0, hits: 0, bumps: 0, strain: 0, peak: 0, fallT: FALL[0], hitOn: 0, drop_: 0, beam: 1, idle: 0, gate_: 0 }); this.sweep = 1; this.light = G.fx.v.searchlight(); { this.big = block(this.root, stone({ tone: [1.7, 1.75, 1.65], sc: .3 }), V(), [.95, .8, .9], 3, 10); this.big.visible = false; } this.place(0);
  }
  drop() { this.light.drop(); super.drop(); }
  get gap() { return this.wx - this.x; } get meter() { return { record: Math.round(100 * (1 - clamp(G.sim.danger))), recordMeter: '离红线', recordUnit: '%' }; }
  get saved() { return this.pods.filter(q => q.st === 'seat').length; } get pins() { return this.rackf && !this.rackf.done; }

  // ---- 沉船：先慢慢滑，拖久了越滑越快；管子扣上以后一阵一阵地滑 ----
  drift(gd) {
    const T = this.T; let v; if (this.off) { this.wv += gd * 5; this.wx += this.wv * gd; this.wy -= this.wv * .55 * gd; return; }
    if (this.wedge > 0) { this.wedge -= gd; v = 0; } else if (this.tied) v = G.hard ? .60 : .52; else if (this.phase === 'dock') v = .16; else v = T < 34 ? .28 : .28 + (T - 34) * .16; this.wv = damp(this.wv, v * (this.tied ? .55 + .9 * Math.max(0, Math.sin(T * .9)) : 1) * (this.tied && this.tight > .55 ? .5 : 1), 3, gd); this.wx += this.wv * gd; this.wy = damp(this.wy, this.tied ? -.10 - (this.wx - this.wx0) * .010 : 0, 2, gd);
  }
  place(dt) {
    const g = this.gap * M, far = clamp((g - 5.5) / 54), w = this.wreck, k = 1 - (1 - far) ** 1.6; w.o.position.set(COLLAR.x + Math.min(g, 5.5) + k * 8.4 + Math.max(0, g - 60) * .5, COLLAR.y - .10 + this.wy + k * .5, -.05 - k * 27); w.o.rotation.z = -.07 - .05 * k + .012 * Math.sin(G.now * 1.1); w.dim(clamp(k * 1.02)); w.open = damp(w.open, w.open_ || 0, 5, dt); w.step(dt); { const k = sm(0, .25, this.sweep) * .8 * (this.cine ? 1 : this.sweep), a = V(4.35, 1.75, .5), b = w.to(V(2.2, 0, .4)); this.light.aim(a, a.clone().lerp(V(b.x, b.y + 5 * (1 - sm(0, 1, this.lit_ = Math.min(1, (this.lit_ || 0) + dt * .7))), b.z), 1), 3.4, k); }
    this.eave.position.x = ((EAVE[0] + EAVE[1]) / 2 - this.x) * M; this.bed.step(this.x);
  }
  // ---- 对接管 ----
  join() { this.joined = 1; this.hand = null; this.wx0 ||= this.wx; A.seat(); G.jolt(3); }
  rope(gd, dt) {
    const h = this.hose, a = COLLAR; this.gateo && (this.gateo.rotation.y = 0); if (!this.joined && !this.hand && !this.cutK) { h.o.visible = this.phase === 'dock' || !!this.stub; if (h.o.visible) h.lay(a, a.clone().add(V(.62, -.10 - (this.stub ? .25 : 0), 0)), .5, dt); return; }
    h.o.visible = true; const b = this.hand || this.wreck.to(V(.36, 0, .1)); if (this.cutK) { this.cutK = Math.min(1, this.cutK + gd * 2); h.lay(b.clone().lerp(a, 1 - this.cutK * .8), b, .3, dt); return; } this.tight = this.joined ? clamp((this.gap - SLACK) / (SNAP - SLACK), 0, 1.02) : 0; h.lay(a, b, this.hand ? .2 : this.tight, dt); if (!this.joined) return;
    if (this.tight > .70 && (this.ck = (this.ck || 0) - gd) < 0) { this.ck = .8; A.creak(); G.shake = Math.max(G.shake, 3); } if (this.tight >= 1) this.snap();
  }
  // 贴得太狠，撞上沉船：头一下只是震，再撞就撞松接头。管子只会被扯脱，不会被撞脱
  bump() { const n = ++this.bumps; this.v = -1.6; G.jolt(6 + n * 2); G.note('撞上沉船了', G.near > .5 ? G.wld(G.w * .5, G.h * .4, 2) : this.wreck.to(V(.3, .5, .3)), 0); if (n > 1) { G.add(new Flange(n % 2 ? PUMP : GAS, n % 4 < 2, { q0: .045, cause: '撞上沉船' })); A.burst(); } }
  snap() {
    this.snaps++; this.joined = this.tied = 0; this.tight = 0; this.stub = 1; A.pull(); A.bang(2); G.jolt(12); G.flash = .2; G.cancel(); G.go('all', .4); G.fx.bubbles(this.hose.at(.5).add(V(0, 0, .5)), 26, 8, 5); for (const q of this.pods) if (q.st === 'tube') { if (q.t > .42) q.pull = 1; else { q.st = 'ship'; q.t = 0; } }
    for (const f of G.faults) if (f instanceof Dock && !f.done) f.done = f.dead = true; if (this.cutf && !this.cutf.done) { this.cutf.done = this.cutf.dead = true; this.freeW(); return; }
    if (this.snaps > 1) { this.off = 1; this.lose('lost', '管子断了，沉船滑下去了', '管子发白就是快断了。推进跟上去，松了再停稳。'); return; } this.wedge = 16; this.again = 1; this.shout('停太久，沉船滑远了，管子扯脱了！', 'panic', () => !this.joined);
  }
  // ---- 胶囊 ----
  ride(gd, dt) {
    const s = G.sim, calm = s.push < .12 && this.tight < .74; this.moving = false; for (const q of this.pods) {
      const pin = q.i === 1 && this.pins, first = q.i === 0 || this.pods[0].st === 'seat'; if (q.st === 'ship' && this.tied && !pin && first && !this.off && (q.rest = (q.rest || 0) + gd) > .35) q.st = 'tube';
      if (q.st === 'tube') { const go = q.pull || q.t > .80 || this.tied && calm; q.v = damp(q.v || 0, go ? 1 : 0, go ? 4 : 9, gd); q.t += gd * q.v / CROSS * (q.t < .2 ? 1.5 : 1); this.moving ||= go; q.stop = !go; if (q.t > .84 && !q.in) { q.in = 1; this.gate_ = 1; } if (q.t >= 1) { q.st = 'seat'; q.p.kick(-1.4); A.door(true); A.seat(); this.gate_ = 0; this.sealT = .9; G.shake = 5; G.fx.pop(q.p.o.position.clone().add(V(0, .5, 0)), 1.2, [1.2, 2.2, 1.4]); this.came?.(q); } }
      this.draw(q, dt, pin);
    } this.sealT = Math.max(0, (this.sealT || 0) - dt);
  }
  draw(q, dt, pin) {
    const o = q.p.o.position, seat = P(CREW, q.i ? -.665 : .57, -.44, .24), W = v => this.wreck.to(v), H = k => this.hose.at(k), t = q.t; let turn = 0, out = 1; if (q.st === 'ship') { o.copy(W(q.at)); turn = this.wreck.o.rotation.z; q.p.size(q.size); if (!pin && this.tied) o.y += .012 * Math.sin(G.now * 5); }
    else if (q.st === 'tube') { const a = clamp(t / .18), b = clamp((t - .18) / .62), c = clamp((t - .80) / .20); if (t < .18) { o.copy(W(q.at)).lerp(W(V(.36, 0, .16)), sm(0, 1, a)); } else if (t < .80) { o.copy(H(1 - b)); o.z += .16; const d = H(Math.max(0, .98 - b)).sub(H(Math.min(1, 1.02 - b))); turn = clamp(Math.atan2(-d.y, -d.x), -.5, .5); } else { o.copy(COLLAR).add(V(0, 0, .16)).lerp(seat, sm(0, 1, c)); o.z += .34 * Math.sin(Math.PI * Math.min(1, c * 1.35)); out = 1 - sm(.4, .9, c); } q.p.size(lerp(q.size, 1.07, clamp((t - .7) / .3))); }
    else { o.copy(seat); out = 0; } q.p.u.uC.value = CREW; q.p.u.uOut.value = out; const lost = G.over && q.st !== 'seat' && this.off; q.p.step(dt, { safe: q.st === 'seat', bad: pin || q.stop && q.st === 'tube' ? 1 : 0, lost, turn, tilt: pin ? -.10 : 0, joy: this.joy ? 1 : 0, tap: this.joy ? this.tap : 0 }); const j = this.jaws[q.i ? 1 : 0]; j.value = damp(j.value, q.st === 'seat' ? 1 : 0, 7, dt);
  }
  // 胶囊过线，舱门自己合上：那一小会儿别的舱门也跟着合一下
  get sealed() { return this.sealT > 0; }

  // ---- 掉石头 ----
  // 檐下修完、水也抽干了，手空着，可这一阵快来了、来不及冲：这一阵往后让一让，别叫人干等。每停一次只让一回
  rocks(gd) {
    const wait = this.x >= EAVE[0] && this.x < HIT[0] && !G.sim.on && !G.cur && !G.hud.grip.t && !G.open_().some(f => !f.calm) && G.sim.danger < .19; if (!wait) this.ease = 0; else if (!this.ease && this.fk > -6 && this.fk < -2.8) { this.ease = 1; this.fallT = this.T + 6; }
    const T = this.T, k = this.fk = T - this.fallT; if (k > LEN + 1 && this.x < PIT[1] + 6) { this.fallT += FALL[1]; this.hitOn = 0; return; } const cx = ((PIT[0] + PIT[1]) / 2 - this.x) * M; this.slide.show(k, cx);
    if (this.x < PIT[1] + 8 && k > -2.6 && k < 0 && Math.random() < gd * 7) { const p = V(cx + rnd(-1.8, 1.8), 3.4, rnd(-.6, .8)); G.fx.shards(p, 1); } if (k > 0 && k < LEN) { if (!this.boom) { this.boom = 1; A.nz(1.9, 180, .5, .8, 60, 'lowpass'); A.bang(2); G.shake = Math.max(G.shake, 7); } } else this.boom = 0;
    if (k > -.1 && k < LEN && this.x > HIT[0] && this.x < HIT[1] && !this.hitOn) { this.hitOn = 1; this.hits++; this.v = -2; G.jolt(15); A.buckle(); G.flash = .25; const p = V(rnd(-2, 1), 2.4, .4); G.fx.shards(p, 20); G.fx.bubbles(p, 14, 6, 5); this.smash = 0; G.flash = .5; this.shout(`石头砸中${this.hits % 2 ? '电舱' : '气舱'}了！`, 'panic', () => this.smash < 3); G.add(new Flange(this.hits % 2 ? ELEC : GAS, true, { q0: .055, cause: '石头砸的' })); A.burst(); }
  }

  // 砸中船的那一块：砸在艇背上，弹起来滚下去
  thud(dt) { if (this.smash == null) return; const t = this.smash += dt, q = this.big; this.slow = t < .45 ? .35 : 1; q.visible = t < 1.5; if (t < .1) q.position.set(.2, lerp(4.4, 2.35, t / .1), 1.0); else { const u = t - .1; q.position.set(.2 - 2.6 * u, 2.35 + 2.4 * u - 5.2 * u * u, 1.0 + .9 * u); } q.rotation.z += dt * 5; }
  get slip() { const s = G.sim; let v = this.v, p = s.push, x = this.x; for (let i = 0; i < 40 && v > .05; i++) { p = Math.max(0, p - 3.4 * .05); v += (p * this.top - v) * .13; x += v * .05; } return x; } // 现在松手停船，会滑到哪

  // ---- 每帧 ----
  step(gd, dt) {
    this.T += this.going ? gd : 0; this.gear = this.phase !== 'dock' ? this.x > HIT[1] ? 1.2 : 1 : this.joined || this.snaps ? .26 : clamp(.26 + .74 * (this.gap - 6.5) / 6, .26, 1); const near = this.wx - NEAR, v0 = this.v; this.cap = this.off || !this.phase ? 1e9 : near; const x0 = this.x; super.step(gd, dt); if (this.x >= near - .01 && v0 > 1.1 && !this.off) this.bump();
    if (this.tied && this.tight > .74 && !this.end_) this.strain += gd; this.drift(gd); this.place(dt); this.rocks(gd); this.thud(dt); this.back_(gd); this.rope(gd, dt); this.ride(gd, dt); this.peak = Math.max(this.peak, G.sim.danger); this.near_k = damp(this.near_k, this.phase && !this.end_ ? 1 : 0, 2.2, dt); this.ahead = lerp(62, 20, this.near_k);
    if (!this.phase && this.gap < 15 && this.going) this.phase = 'dock'; const far = this.gap > DOCK; for (const f of G.faults) if (f instanceof Dock) { f.later = () => this.gap > DOCK; if (!f.done && G.cur === f && this.gap > DOCK + .5) { G.cancel(); G.go('all'); } }
    const n = this.saved; this.goal = this.end_ ? '两个人都上来了' : !this.phase ? '开到沉船边上' : !this.tied && !this.cutf ? far ? '再靠近一点' : '扣上对接管' : this.cutf ? '割断对接管' : n ? '再接第二只' : '接第一只';
    this.gauge = this.phase && (this.joined || n || this.again) ? { v: n, name: '接回', unit: '/ 2', bar: 1 - this.tight, low: this.tight > .72 } : { v: Math.max(0, Math.ceil(this.gap - 5)), name: '离沉船', unit: '米', bar: clamp(1 - this.gap / WAY, .02, 1), low: false }; this.progress = clamp((this.phase ? .5 : .5 * this.x / WAY) + n * .2);
    const hand = !G.cur && !G.hud.grip.t, busy = this.moving || G.sim.push > .3 || G.sim.lv.some((v, i) => i < 4 && v > .05); this.idle = hand && !busy ? this.idle + dt : 0; this.instruction = !this.phase || this.off || this.end_ || G.hard ? '' : far && !this.joined ? G.sim.on ? '' : '点推进，再靠近一点' : this.tied && this.tight > .5 ? G.sim.on || G.sayT < 3.4 ? '' : '管子绷紧了，推进跟上去' : this.tied && G.sim.push > .3 && !this.pins ? '悬停，胶囊才滑得动' : ''; this.coach(gd);
  }
  lean() { return this.cutf && !this.cutf.done ? -.03 - .15 * clamp(this.pullT / 14) : .022 * G.sim.push - (this.tight > .7 ? .03 : 0); }
  judge() {
    if (super.judge()) return true; if (this.off || this.over_1) return false; if (!this.joined && this.wx > WAY + 44) { this.off = 1; return this.lose('lost', '沉船滑出灯光了', '它一直在往下滑。漏得慢的时候，就推进赶一段。'); }
    if (this.cutf && !this.cutf.done && this.pullT > (G.hard ? 14 : 18)) return this.lose('drag', '被沉船拖下去了', '焊割枪顺着虚线，把对接管割断。'); return false;
  }

  *run() {
    const s = G.sim, H = G.hard; s.lv[MOTOR] = .26; this.cine = true; const old = this.old; A.quiet?.(); const f1 = G.add(new Flange(MOTOR, false, { q0: H ? .020 : .017, cause: '老接头松了' })); f1.later = () => !this.going;
    yield old ? .3 : .5; this.knock([1.35, 2.75, 1.35].map(x => () => this.wreck.to(V(x, .25, .35)))); this.blink = 1; yield old ? 1.1 : 1.7; if (!old) { this.shout('里头有人。', 'alert'); yield 1.5; } this.seen(); this.going = 1; G.tween(this, 'sweep', 0, 1.2); yield .25; if (!old) this.shout('现在推进，只够到岩檐。先堵上，能冲过落石坡。', 'alert', () => !s.on && G.hud.grip.t !== f1 && !f1.done); s.flips = 0;
    // 走到一半，又一只老接头松了：线当场缩一截，停不停自己看
    yield () => this.x > 20 || this.T > 22; const f2 = G.add(new Flange(PUMP, true, { q0: .030, cause: '老接头松了' })); A.burst(); G.jolt(4);
    const warn = () => { this.shout('坡上在掉石头！', 'panic', () => this.fk < .4 && this.x < HIT[1]); }; yield () => this.phase || this.fk > -4.5 && this.fk < -1 && this.x > 12 && this.x < PIT[1]; if (!this.phase) warn(); yield () => this.phase;
    // 靠上了：扣管，开舱盖
    yield () => this.gap < DOCK; this.shout('靠上了，扣住对接管！', 'alert', () => !this.joined && !G.cur); yield* this.dock(); const p0 = this.pods[0], p1 = this.pods[1];
    this.rackf = G.add(new Beam(this, this.beam_.clone(), this.rackn)); this.rackf.later = () => !this.joined && !G.cur; this.shout('停稳，他们才滑得过来。', 'alert', () => s.push > .1 && this.tied && !p0.in);
    yield* this.hold(() => p0.st === 'seat'); this.shout('第一个上来了！', 'joy'); yield 1.1; const c = G.add(new Crack(PUMP, false)); c.q0 = H ? .125 : .11; if (this.pins) this.shout('架子压着他，先顶起来！', 'alert', toFix(this.rackf));
    yield* this.hold(() => p1.st === 'seat'); yield* this.cut();
  }
  // 扣上，直到舱盖也开了
  *dock(again) { this.stub = 0; const f = this.dockf = G.add(new Dock(this, again)); yield () => f.done || this.off; if (this.off) { yield () => false; } this.tied = this.joined ? 1 : 0; }
  // 等到 ok：中间扯脱了，就重新扣一次
  *hold(ok) { while (!ok()) { yield () => ok() || this.again; if (!this.again) return; this.again = 0; yield 2.4; this.shout(this.rackf?.done && this.pods[1].st !== 'seat' ? '它卡住了，追上去再扣。架子不用再顶。' : '它卡住了，追上去再扣！', 'panic', () => !this.joined); yield () => this.gap < DOCK; yield* this.dock(1); } }
  *cut() {
    this.shout('都上来了！', 'joy'); yield .9; if (!this.joined) { this.freeW(); } else { this.pullT = 0; const f = this.cutf = G.add(new Shear(this)); G.jolt(10); A.groan(1.4); this.shout('它在拽我们，割断管子！', 'panic', toFix(f)); G.hud.flash(TO, 'ask'); f.gone = () => { if (G.state === 'play' && !G.over) this.freeW(); }; yield () => { if (!this.off) this.pullT += 1 / 60; return this.off; }; }
    G.cancel(); this.cine = true; for (const f of G.faults) f.done = f.dead = true; G.go('all', .5); yield 1.1; this.knock(this.pods.map(q => () => q.p.o.localToWorld(V(0, .35, .2))), 1.25); G.shake = 3; this.joy = 1; yield 1.8; this.shout('行了，听见了。', 'joy'); yield 1.5; G.win();
  }
  freeW() { this.off = 1; this.joined = this.tied = 0; this.cutK = .01; this.wv = .4; this.end_ = this.bye = 1; A.release(); G.jolt(9); }
  coach(gd) {
    const T = this.tight; if (T < .3) this.cry = 0; if (this.tied && !G.sim.on && T > .45 && !this.cry) { this.cry = 1; this.shout('管子快扯脱了，推进跟上！', 'panic', () => this.tied && this.tight > .35 && !G.sim.on); A.creak(); } this.teach(gd);
  }
  // 停着的时候沉船在滑远：头一回，手空下来就说
  back_() {
    const H = G.hud; if (G.sim.on || !this.going || this.phase || this.told('back')) { this.g0 = this.gap; return; } this.g0 = Math.min(this.g0 ?? this.gap, this.gap); if (this.gap - this.g0 < 1.1 || this.x > EAVE[0] - 4 || this.reach() < 24 || G.hard || G.cur || H.grip.t || H.grip.touch || H.les || this.cine || H.calling) return;
    this.tell('back'); this.tell('go'); H.lesson({ text: '沉船在往下滑，停着就越离越远。点推进，追上去', target: true, done: () => { H.les = null; return false; }, after: '' });
  }
  // 评分看管子：绷断一次最多拿 A；落石砸中、碰船、一直绷着各扣一点，快慢不算
  mark() { const { snaps: n, hits: h, bumps: b, strain: q } = this; return { v: clamp(1 - .45 * n - .30 * h - .14 * b - .06 * q), note: `${n ? `管子扯脱 ${n} 次` : '管子没扯脱'}，${h ? `被落石砸中 ${h} 次` : b ? `碰船 ${b} 次` : `${Math.round(this.T)} 秒`}`, miss: n || !h && q > 1 ? '管子一发白就推进，跟上沉船' : h ? '等一阵石头落完再冲' : '快碰上沉船就悬停' }; }
  closing(dt, gd) { this.drift(gd); this.place(dt); this.rope(gd, dt); for (const q of this.pods) this.draw(q, dt, false); return false; }

  // ---- 镜头：赶路时船靠左，前面多留一截；接人时把沉船也放进来 ----
  camera(Q) {
    const w = G.w, h = G.h, k = sm(0, 1, this.near_k), a = { at: [.55, .02], x: w * .50 + Q.s * .30, y: Q.y, s: Q.s * .95 }, L = -4.0, R = 11.2, l = Math.max(w * .12, 100), r = w - 8, sB = Math.min((r - l) / (R - L), Q.s), b = { at: [(L + R) / 2, Q.at[1]], x: (l + r) / 2, y: Q.y, s: sB }; return { at: [lerp(a.at[0], b.at[0], k), lerp(a.at[1], b.at[1], k)], x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), s: 1 / lerp(1 / a.s, 1 / b.s, k) };
  }
  // ---- 右上角：掉石头的那一段、沉船、管子 ----
  far_(g, px) {
    if (this.x < PIT[1] + 10) { const a = px(PIT[0] - 1), b = px(PIT[1] + 1), k = this.fk ?? -20, live = k > -.1 && k < LEN; if (a < MW) { g.fillStyle = live ? 'rgba(255,90,58,.42)' : 'rgba(255,207,90,.17)'; g.fillRect(a, 14, b - a, MH - 22); const y = k < 0 ? lerp(18, 52, clamp((k + 9.5) / 9.5)) : live ? 56 : 18; g.fillStyle = live ? STOP_ : WARN_; for (let i = 0; i < 4; i++) { const x = a + (b - a) * (i + .5) / 4, r = 3 + (i % 2) * 1.2, z = y + (i % 2 ? 3 : -2); g.beginPath(); for (let j = 0; j < 6; j++) { const q = j / 6 * TAU + i, n = r * (.8 + .35 * ((i * 7 + j * 3) % 5) / 4); g.lineTo(x + Math.cos(q) * n, z + Math.sin(q) * n); } g.closePath(); g.fill(); } } }
    const x = Math.min(px(this.wx) + 1, MW + 9), y = 41 + (this.off ? this.wv * 3 : 0); if (this.joined) { const T = this.tight; g.strokeStyle = T > .70 ? '#fff' : '#f3b61f'; g.lineWidth = T > .70 ? 3 : 5; g.setLineDash(T > .45 ? [] : [3, 1.5]); g.beginPath(); g.moveTo(X_, 40); g.quadraticCurveTo((X_ + x) / 2, 40 + 16 * (1 - T), x, y); g.stroke(); g.setLineDash([]); }
    g.save(); g.translate(x, y); g.rotate(.09); g.fillStyle = '#0b1414'; g.fillRect(-1.5, -9.5, 37, 19); g.fillStyle = '#f2611a'; g.beginPath(); g.roundRect(0, -8, 34, 16, 6); g.fill(); g.fillStyle = '#2a1408'; g.fillRect(3, -4, 24, 8); for (const q of this.pods) if (q.st === 'ship') { g.fillStyle = '#ffd257'; g.beginPath(); g.arc(9 + q.i * 11, 0, 3, 0, TAU); g.fill(); } g.restore();
  }
  near_(g, px) {
    if (!this.phase && (G.sim.on || this.v > .4)) { const q = this.slip, x = px(q), bad = q > HIT[0] && q < HIT[1], ok = q >= EAVE[0] && q <= HIT[0]; g.setLineDash([3, 2]); g.lineWidth = 2; g.strokeStyle = bad ? STOP_ : ok ? LINE_ : '#e9e4d2'; g.beginPath(); g.ellipse(x, 43, 11, 6.5, 0, 0, TAU); g.stroke(); g.setLineDash([]); }
    for (const q of this.pods) if (q.st === 'tube') { const x = lerp(px(this.wx), X_ - 6, clamp((q.t - .1) / .8)); g.fillStyle = '#ffd257'; g.strokeStyle = '#0b1414'; g.lineWidth = 2; g.beginPath(); g.arc(x, 41, 4.5, 0, TAU); g.fill(); g.stroke(); }
    if (this.joined) { const x = px(this.x + SNAP); g.strokeStyle = STOP_; g.lineWidth = 2.5; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(x, 16); g.lineTo(x, 62); g.stroke(); g.setLineDash([]); label(g, '断', x, 10, STOP_); }
  }
  bar(g, px) { if (this.joined) return; super.bar(g, px); }
  // 现在停住会停在哪、躲没躲进去：岩檐前后才画。石头落的那一条，主画面上也标出来
  paint(p) {
    super.paint(p); if (this.joined && this.tight > .7 && !(G.near > .5)) { const a = G.scr(this.hose.at(.5)); p.arc(a.x, a.y, 30 + 4 * Math.sin(G.now * 12)); p.ink(3, STOP_, .8); }
    const g = p.g, w = G.w, h = G.h; if (this.smash < .9) { const k = 1 - this.smash / .9, q = g.createRadialGradient(w / 2, h / 2, h * .35, w / 2, h / 2, w * .6); q.addColorStop(0, 'rgba(255,40,20,0)'); q.addColorStop(1, `rgba(255,40,20,${(.75 * k).toFixed(2)})`); g.fillStyle = q; g.fillRect(0, 0, w, h); }
    if (this.phase || this.cine || G.near > .5 || this.x < EAVE[0] - 14 || this.x > HIT[1]) return; const X = m => G.scr(V((m - this.x) * M, 0, .4)).x, a = X(PIT[0] - 1), b = X(PIT[1] + 1), live = this.fk > -.1 && this.fk < LEN, y0 = 86, y1 = h * .80;
    if (a < w) { g.fillStyle = live ? 'rgba(255,90,58,.26)' : 'rgba(255,207,90,.10)'; g.fillRect(a, y0, b - a, y1 - y0); g.save(); g.setLineDash([9, 7]); g.beginPath(); g.moveTo(a, y0); g.lineTo(a, y1); g.moveTo(b, y0); g.lineTo(b, y1); p.ink(2.5, live ? STOP_ : WARN_, .85); g.restore(); }
    const s = this.slip, bad = s > HIT[0], c = G.scr(V(5.3, 1.5, .4)); if (s < EAVE[0] || s > HIT[1]) return; const on = G.sim.on || this.v > .4; sign(p, bad ? on ? '现在停，会被砸' : '停在这儿会被砸' : on ? '现在停，砸不到' : '躲好了', Math.min(c.x + 40, w - 70), Math.max(c.y, 104), bad ? STOP_ : LINE_, bad ? '#5a1408' : '#0d3a4c');
  }
}
const X_ = 26;
