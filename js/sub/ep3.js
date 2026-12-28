// 第三场，别出声。黑艇的灯一轮一轮扫过来，石头背后有影子。响的活（推进、拧、焊）留到影子里和灯走远了干；冻、夹、吸不出声，灯下照干
// 灯照着又响，它就放钩子抢样本箱。赖在一块石头后头不走，它一轮比一轮近，影子一轮比一轮窄。沟口前最后一段没有石头，灯停住不走：故意弄响，引它出钩，把钩子挪到旧锚上
import { THREE, V, clamp, lerp, damp, rnd, sm } from '../kit.js';
import { S as A } from './audio.js';
import { GAS, MOTOR, CREW } from './sim.js';
import { G } from './game.js';
import { Flange, Crack, Rope, Cut, Hang } from './faults.js';
import { IW, GR, TO } from './tools.js';
import { grip } from './bite.js';
import { toFix } from './story.js';
import { Voyage, M, MW, MH, WARN_, STOP_, LINE_, label } from './road.js';
import { Bed, stone, block } from './stone.js';
import { Rover, Crate, hook, cable, anchor } from './sea.js';

const OUT = 160, LEE = [[-20, 4], [31, 41], [76, 86], [116, 126]], AHEAD = 7, LAST = 132, ANCH = 138; // 沟口、几段石影、石头立在影子前头几米、灯停住不走的地方、旧锚
const START = 75, FIRST = 67, STOP = -45, SPEED = [10, 11], HALF = 14, BACK = 1.2;   // 灯从船前头几米扫起（头一轮近一点，少等一会儿）、扫到船后几米、每秒扫几米、光有多宽（一半）、转回去要几秒
const NARROW = [1, .70, .42, 0], NEARER = 30, TIRED = 4;                 // 在原地挨了几轮，影子还剩几成宽；往前走了几米算换了地方；挨到第几轮它就贴上来
const HEAR = [1.35, 1.1], CALM = 1.4, KNOCK = .40, STARE = 15, DRAG = [10, 8]; // 灯下响几秒就暴露；停手几秒退完；敲一下涨多少；最后那段干躲着几秒它贴上来；箱子被拖几秒就没了
const BOX = V(4.55, -1.60, 1.05), EYE = V(7.10, -2.85, .75), FAR = [V(10.2, 2.1, -7), V(9.4, 1.95, -4.8), V(8.5, 1.65, -2.6), V(7.6, 1.25, -.6), V(6.9, .85, 1.1)]; // 黑艇一轮比一轮近
const WHITE = [1, .97, .90], AMBER = [1.25, .74, .10], CRIM = [1.15, .13, .06], mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)), css = c => c.map(v => Math.round(clamp(v) * 255)).join(',');

export class Hide extends Voyage {
  constructor() {
    super({ id: 'e3', goal: '甩掉黑艇', len: OUT }); const s = G.sim; s.seepy = .87; this.stops = LEE.map(([a, b]) => ({ a, b, b0: b, a0: a })); this.drownHelp = '灯一走远就把漏口拧上、焊上，下一段才推得远。';
    this.bed = new Bed(this.root, { tone: [.95, 1.0, 1.05] }); const m = stone({ tone: [1.05, 1.1, 1.12] }); this.rocks = LEE.map((_, i) => { const o = new THREE.Group(); this.root.add(o); for (const [p, q, k] of [[[.3, -1.2, -2.9], [1.9, 4.3, 1.5], 2 + i], [[1.9, -2.6, -2.6], [1.7, 2.4, 1.4], 4 + i], [[-.9, -3.4, -1.9], [1.3, 1.1, .9], 1 + i], [[2.6, -3.5, -1.2], [1.1, .8, .8], 6 + i]]) block(o, m, V(...p), q, k, 16); return o; });
    this.sill = block(this.root, m, V(8, -4.15, .1), [2.1, 1.05, 1.1], 3, 12); this.anchor = anchor(this.root, EYE); this.anchor.traverse(q => { if (q.isMesh) this.rust = q.material; });
    this.rover = new Rover(this.root); const o = this.rover.o; o.visible = true; o.scale.set(-.80, .80, .80); const lp = this.rover.lamp; lp.scale.set(1.7, 1.7, 1.7); lp.quaternion.setFromUnitVectors(V(0, 1, 0), V(.72, -.12, .68).normalize()); this.box = new Crate(this.root, BOX); this.hk = hook(this.root); this.wire = cable(this.root); this.spot = G.fx.v.searchlight();
    this.lamp = { k: 0, r: 3, from: V(9, 3.2, 9.5), to: V(10, 0, .5), c: V(...WHITE) }; Object.assign(this, { T: 0, ct_: 0, rel: START, stay: 0, lvl: 0, x0: 0, heat: 0, loud: 0, kick: 0, p_: 0, b: 0, locks: 3, hooks: 0, shone: 0, seen_n: 0, peak: 0, stare: 0, wrong: 0, roverp: FAR[0].clone() }); this.place(0);
  }
  drop() { this.spot.drop(); super.drop(); }
  get gap() { return Math.max(0, OUT - this.x); } get meter() { return { record: this.locks, recordMeter: '箱扣剩', recordUnit: '个' }; }

  // ---- 灯。rel：光斑正中在船前头几米 ----
  get over_us() { return this.lure ? !this.dead : Math.abs(this.rel) < HALF && !this.turning; } // 光正从船这儿过
  get lit() { return this.going && this.over_us && !this.under() && !this.snag && !this.dead; }  // 照着船了
  get eta() { return this.lure ? 0 : this.turning ? (1 - this.turn_) * BACK + (START - HALF) / this.sp : this.rel > HALF ? (this.rel - HALF) / this.sp : this.rel > -HALF ? 0 : (this.rel - STOP) / this.sp + BACK + (START - HALF) / this.sp; } // 还有几秒照到
  get left_() { return this.lure ? 99 : Math.max(0, (this.rel + HALF) / this.sp); } get sp() { return SPEED[+G.hard]; }
  get on() { return this.lit && !this.lure; } get solo() { return !!(this.snag || this.dead); } get dim() { return false; }
  width() { return NARROW[Math.min(3, Math.floor(this.stay))]; }
  // 影子从外沿往石头那头缩
  shade() { const f = this.width(); for (const q of this.stops) { const mine = this.x > q.a0 - 6 && this.x < q.b0 + 3; q.w = damp(q.w ?? 1, mine ? f : 1, 3, 1 / 60); q.a = q.b0 - (q.b0 - Math.max(q.a0, q.b0 - 24)) * q.w; if (q.a0 < 0 && q.w > .98) q.a = q.a0; } }
  sweep(gd) {
    if (!this.going || this.dead || this.snag) return; this.shade();
    if (this.lure) { this.rel = damp(this.rel, 1.5 * Math.sin(G.now * .7), 2.2, gd); this.stare += gd; this.stay = Math.min(TIRED, 1 + 3 * this.stare / STARE); if (this.stare > STARE) this.caught(); return; }
    if (this.turning) { this.turn_ += gd / BACK; this.rel = lerp(STOP, START, sm(0, 1, this.turn_)); if (this.turn_ >= 1) { this.turning = 0; this.rel = START; this.pinged = 0; } return; }
    const was = this.rel; this.rel -= gd * this.sp; if (!this.pinged && this.rel < HALF + 14) { this.pinged = 1; A.ping(1.6); }
    if (was > -HALF && this.rel <= -HALF) { this.rounds = (this.rounds || 0) + 1; const moved = this.x - this.x0; this.x0 = this.x; if (moved > NEARER) this.stay = 0; else this.stay++; if (this.stay >= TIRED) { this.caught(); return; } if (this.stay === 1 && this.x > 5) this.shout('它又近了，影子变窄了。', 'alert', () => !G.sim.on); else if (this.stay === 2) this.shout('再不走，它就照进来了！', 'panic', () => !G.sim.on); else if (this.stay === 3) this.shout('影子没了，快走！', 'panic', () => !G.sim.on); }
    if (this.rel <= STOP) { this.turning = 1; this.turn_ = 0; }
  }
  caught() { if (this.lost) return; this.lost = 1; this.hk.visible = true; this.hk.position.copy(this.box.top); this.lose('box', '黑艇贴上来，把箱子拖走了', '它一轮比一轮近。灯一扫过去，就赶到下一块石头。'); }
  // ---- 谁在响：桨在转、扳手在转、焊割枪在烧，敲一下是一下 ----
  noisy(f) { const k = [].concat(f.need())[0]; return k === IW || k === TO; }
  mute(f) { if (this.solo) return f !== this.hf && f !== this.cf; return this.lit && !this.lure && !f.quiet && this.noisy(f); }
  noise(gd) {
    const f = grip.t, k = G.hud.tool, act = f && G.held === f && (k === IW || k === TO) && !f.quiet, d = act ? Math.abs(f.p - this.p_) : 0; this.p_ = f ? f.p : 0; this.loud = Math.max(0, this.loud - gd * 5); if (act && (d > 1e-5 && d < .4 && f.s.m !== 'tap' || G.weld === f)) this.loud = 1; this.prop = G.sim.push > .42; const hit = G.kick > this.kick + .3 && k === IW && f && !f.quiet; this.kick = G.kick;
    if (!this.lit) { this.heat = Math.max(0, this.heat - gd / CALM); return; } const loud = this.loud > .2 || this.prop; this.heat = clamp(this.heat + (loud ? gd / HEAR[+G.hard] : -gd / CALM) + (hit ? KNOCK : 0)); const n = this.heat > .66 ? 2 : this.heat > .33 ? 1 : 0; if (n > (this.hn || 0)) { A.tn(n > 1 ? 880 : 620, .16, .22, 'square', 0, 0, 0, 1); G.hud.buzz(n > 1 ? [20, 30, 20] : 14); } this.hn = n;
    if (this.heat >= 1) this.fire();
  }
  tip(bit) { const f = bit || G.cur; if (!f || f.done || !this.lit || this.lure || f.quiet) return null; const tool = bit ? G.hud.tool : [].concat(f.need())[0]; if (tool !== IW && tool !== TO) return null; return { key: 'hush' + this.rounds + '/' + tool, tool, quietTool: true, text: '灯照着，先停手' }; }

  // ---- 放钩、拖箱子、割缆、挪到旧锚上 ----
  fire() { if (G.cur) G.go('all'); this.snag = { t: 0, st: 'fly' }; A.alarm(); A.whoosh(); this.hk.visible = true; }
  get lens() { return this.rover.o.position.clone().add(V(-.72, .24, .30)); } get belly() { return this.rover.o.position.clone().add(V(-.10, -.40, .20)); } along(k) { return this.hk.position.clone().add(V(0, .24, 0)).lerp(this.belly, k); }
  land() {
    const g = this.snag; if (G.cur) G.go('all'); G.jolt(10); A.bang(2); A.clink(); G.fx.spark(this.box.top, 20, 3); g.st = 'drag'; g.t = 0; if (!this.lure) { this.hooks++; this.unlock(); if (G.over) return; this.shout('钩住箱子了，割断缆绳！', 'panic', () => this.snag && G.hud.grip.t !== this.cf); G.hud.flash(TO, 'ask'); }
    else { g.hang = 1; const h = this.hf = G.add(new Hang(this)); h.label = '钩子咬住箱子'; h.t = 1; this.shout('别割，把钩子挪到旧锚上！', 'panic', () => this.snag && G.hud.grip.t !== h); G.hud.flash(GR, 'ask'); h.gone = () => { if (G.state !== 'play' || G.over) return; this.hf = null; if (this.cf) this.cf.done = this.cf.dead = true; this.cf = null; g.st = 'hung'; g.t = 0; this.hk.position.copy(this.anchor.eye()); A.seat(); }; }
    const c = this.cf = G.add(new Cut(this)); c.t = 1; if (g.hang) { c.pri = 10; c.keep = 1; } c.gone = () => { if (G.state !== 'play' || G.over) return; this.cf = null; g.st = 'cut'; g.t = 0; A.clink(); G.fx.spark(this.box.top, 24, 4); if (this.hf) this.hf.done = this.hf.dead = true; this.hf = null; if (!g.hang) { this.shout('割断了！灯照着，别弄响。', 'alert'); return; } this.wrong++; if (this.wrong > 1) this.unlock(); else { this.flare = 2.4; this.shout('它还会再抛。看见那只旧锚没有？', 'alert'); } };
  }
  unlock() { this.box.pop(3 - this.locks); this.locks--; this.box.sag = 3 - this.locks; G.note('崩掉一只锁扣', this.box.top, 0); if (this.locks <= 0) { this.lost = 1; this.lose('box', '锁扣全断，箱子被抢走了', '灯照着的时候别推进、别拧、别焊。冻、夹、吸不出声。'); } }
  tow(gd) {
    const g = this.snag, H = +G.hard; if (!g || this.dead) return; if (!(g.st === 'drag' && G.sim.still > 0)) g.t += gd; /* 打了应急针，它也拖不动 */ const T = this.box.top;
    if (g.st === 'fly') { const k = clamp(g.t / .55), a = this.belly; this.hk.position.lerpVectors(a, T, k * k); this.hk.rotation.z = (1 - k) * 5; if (k >= 1) this.land(); }
    else if (g.st === 'drag') { this.box.x = Math.min(1, g.t / DRAG[H]) * .8; this.box.pull = 1; if (g.hang) { this.x = damp(this.x, ANCH, 2.6, gd); } if (Math.random() < gd * 5) G.fx.spark(this.box.o.position.clone().add(V(rnd(-.3, .3), -.25, .2)), 3, 1.4, [5, 3, 1]); if (!g.hold) this.hk.position.copy(this.box.top); if (g.t > DRAG[H] - 2.6 && !g.cry) { g.cry = 1; this.shout(g.hang ? '快，挂到锚上！' : '箱子要没了，快割！', 'panic', () => this.snag === g && g.st === 'drag'); } if (g.t >= DRAG[H]) { this.lost = 1; this.lose('box', '箱子被抢走了', '钩子咬住以后还有几秒，马上拿焊割枪割断缆绳。'); } }
    else if (g.st === 'cut') { this.hk.position.y -= gd * (1 + g.t * 5); this.hk.rotation.z += gd * 4; if (g.t > .9) { this.hk.visible = false; this.snag = null; this.heat = 0; this.stay = this.lure ? 1 : 0; this.stare = 0; this.x0 = this.x; if (!this.lure) { this.turning = 1; this.turn_ = 0; this.rel = STOP; } } }
    if (g.st !== 'drag') this.box.x = damp(this.box.x, 0, 4, gd);
  }

  // ---- 每帧 ----
  place(dt) {
    const x = this.x; LEE.forEach(([, b], i) => { const o = this.rocks[i]; o.position.x = 4.6 + (b - x) * M; o.visible = Math.abs(o.position.x) < 22; }); this.bed.step(x); const a = (ANCH - x) * M; this.anchor.position.set(EYE.x + a, EYE.y, EYE.z); this.sill.position.x = 8 + a; this.anchor.visible = this.sill.visible = a < 14; this.flare = Math.max(0, (this.flare || 0) - dt); const h = sm(0, .4, this.flare); this.rust.emissive.setRGB(lerp(.013, .9, h), lerp(.004, .62, h), lerp(.001, .30, h));
    if (this.dead) { if (this.fx_ != null) { this.rover.o.position.x -= (x - this.fx_) * M; this.fx_ = x; this.hk.position.copy(this.anchor.eye()); } return; }
    const n = clamp(this.lost ? TIRED : this.stay + (this.snag ? 1.2 : 0), 0, TIRED), i = Math.min(3, Math.floor(this.lvl = damp(this.lvl, n, 1.6, dt))), p = FAR[i].clone().lerp(FAR[i + 1], this.lvl - i), t = G.now, q = this.snag?.st === 'drag' ? 1 : 0; this.roverp.lerp(p, 1 - Math.exp(-3 * dt)); const o = this.rover.o; o.position.copy(this.roverp).add(V(Math.sin(t * .5) * .10 + q * (.16 + .05 * Math.sin(t * 23)), Math.sin(t * .8) * .09 + q * .10, 0)); o.rotation.z = Math.sin(t * .6) * .05 - q * .16 + (this.nod || 0);
  }
  show(dt) {
    const L = this.lamp, us = !!(this.over_us && this.going), lit = this.lit, h = this.heat, c = this.snag ? CRIM : h < .5 ? mix(WHITE, AMBER, h * 2) : mix(AMBER, CRIM, h * 2 - 1); this.c = c; L.c.set(...c); this.b = damp(this.b, this.dead ? 0 : lit || this.snag ? 1 : 0, lit ? 7 : 4, dt);
    const seen = !this.dead && (this.going || this.glance) && !(this.turning && this.turn_ < .8), X = this.snag ? 4.2 : clamp(this.rel * M, -9, 13), hid = this.under() && !this.snag && !this.lure; this.tx = damp(this.tx ?? 13, this.turning ? 13 : X, 9, dt); this.ty = damp(this.ty ?? 0, hid ? 3.6 : 0, 4, dt); this.tz = damp(this.tz ?? 0, hid ? -4 : .2, 4, dt); L.to.set(this.tx, 0, .4); L.r = 5.2; L.k = this.b > .1 ? (this.b - .1) * 2.8 : 0;
    this.k_ = damp(this.k_ || 0, this.dead ? 0 : seen ? .30 + .65 * sm(26, 9, Math.abs(this.rel)) : .06, 6, dt); this.spot.aim(this.lens, this.aimp || V(this.tx * .92, this.ty - (hid ? 0 : .4 * sm(4, 12, Math.abs(this.tx))), this.tz), 1.9, this.k_); this.rover.lamp.material.color.setRGB(...c.map(v => v * v * (1 + 5 * Math.max(this.b, this.k_))));
    if (G.cur) { const w = G.w, q = G.scr(G.cur.a()).x; this.nx = damp(this.nx ?? w * 1.3, lit || this.b > .2 ? q + clamp(this.lure ? 0 : this.rel / HALF, -1, 1) * w * .16 : this.rel > 0 ? w * 1.4 : -w * .5, 7, dt); } else this.nx = this.lit ? G.w * .5 : G.w * 1.3; /* 推近时光斑在屏幕哪里 */
    this.rover.step(dt); this.box.step(dt); if (this.hk.visible && !(this.snag && this.snag.st === 'cut')) this.wire.span(this.hk.position.clone().add(V(0, .24, 0)), this.belly); else this.wire.visible = false; G.sim.hush = !this.dead && this.going && !!this.under() && !G.sim.on && us;
  }
  step(gd, dt) {
    const s = G.sim; if (this.going) this.T += gd; this.gear = this.snag ? .25 : 1; this.cap = this.dead ? 1e9 : ANCH; super.step(gd, dt); this.sweep(gd); this.noise(gd); this.tow(gd); if (G.over) return; this.peak = Math.max(this.peak, s.danger); if (this.lit && !this.lure) { if ((this.shone += gd) > .4 && !this.shot_) { this.shot_ = 1; this.seen_n++; } } else this.shone = this.shot_ = 0; /* 被灯照着船几回，擦个边不算 */ this.place(dt); this.show(dt);
    this.goal = this.dead ? '冲出海沟' : this.snag ? this.snag.hang ? '把钩子挪到旧锚上' : '割断抢箱的缆绳' : '甩掉黑艇'; this.gauge = { v: Math.ceil(this.gap), name: '离沟口', unit: '米', bar: clamp(1 - this.heat), low: this.heat > .5 || !!this.snag }; this.progress = clamp(this.x / OUT); this.instruction = G.hard ? '' : this.dead && !this.cine && !G.sim.on ? '推进，出沟' : ''; this.words(gd); for (const k of [IW, TO]) if (this.on) G.hud.tools[k].classList.remove('ask');
  }
  words(gd) {
    if (this.lit && !this.lure && this.heat > .35 && !this.cried) { this.cried = 1; this.shout(this.prop ? '灯照着，停桨！' : '它听见了，停手！', 'panic', () => this.lit && (this.prop || this.loud > .05)); } else if (this.heat < .1) this.cried = 0;
    if (!this.lure && !this.snag) this.teach(gd);
  }

  *run() {
    const s = G.sim, H = G.hard; s.lv[MOTOR] = .12; this.cine = true; const old = this.old; yield .35; A.clink(); this.glance = 1; this.rel = 34; G.tween(this, 'rel', -34, old ? .7 : 1.7); if (old) yield .9; else { yield .7; this.shout('来找箱子的。', 'alert'); yield 1.2; } this.glance = 0; this.seen(); this.going = 1; this.rel = FIRST; s.flips = 0;
    const a = G.add(new Flange(MOTOR, false, { q0: H ? .040 : .036, cause: '壳子上的旧伤', steps: [{ k: IW, m: 'turn', n: 2.6, h: '顺时针画圈' }] })); A.burst(); yield .5; if (!old) this.shout('灯一会儿扫回来。先冲到石头后面，还是先拧？', 'alert', () => !s.on && !a.done && G.hud.grip.t !== a);
    // 它贴得近，尾流把船推到岩壁上，气舱裂了：灯下能冻，灯走了再焊
    yield () => this.x > 48 || this.T > 34 && !this.snag; A.groan(1.2); yield .3; G.jolt(13); A.bang(2); A.buckle(); const c = G.add(new Crack(GAS, false)); c.q0 = H ? .080 : .066; yield () => c.done || this.lit; if (!c.done && !c.st) this.shout('冻住没声，焊就响了。', 'alert', () => this.lit && !c.done && !c.st);
    // 缆绳碎头卷进主泵：冻和夹没声，敲最响
    yield () => this.x > 90; const r = G.add(new Rope()); this.shout('泵里卷了绳子！', 'alert', toFix(r)); const f = G.add(new Flange(MOTOR, true, { q0: .030, cause: '壳子上的旧伤' })); f.later = () => this.x < 100;
    // 沟口前没有石头，灯停住不走。它试着抛了一钩，从旧锚边上掠过去
    yield () => this.x > LAST && !this.snag; this.lure = 1; this.stare = 0; this.heat = 0; this.heard = 0; yield* this.stray(); this.shout('没地方躲了。那就让它听！推进！', 'panic', () => !this.snag && !s.on);
    let t = 0; yield d => { if (!this.snag) t += d; else t = 0; if (t > 6) { t = 0; this.shout('推进，把钩子引下来！', 'panic', () => !this.snag && !s.on); } return this.snag?.st === 'hung'; };
    yield* this.flip(); this.shout('走，出沟！', 'joy', () => this.x < OUT); yield () => this.x >= OUT - 1; G.cancel(); this.cine = true; this.shout('箱子还在。', 'joy'); yield 1.3; G.win();
  }
  // 它试着抛一钩：擦过旧锚，灯头跟着一偏
  *stray() { const a = this.belly, e = this.anchor.eye(), k = this.hk; k.visible = true; this.stray_ = 1; A.whoosh(); let t = 0; yield d => { t += d; const u = clamp(t / .5), v = clamp((t - .6) / .7); k.position.lerpVectors(this.belly, this.anchor.eye().add(V(.25, .1, .1)), u * u); if (v > 0) k.position.lerpVectors(this.anchor.eye().add(V(.25, .1, .1)), this.belly, v); if (u >= 1 && !this.hitt) { this.hitt = 1; A.clink(); this.flare = 2.6; G.fx.spark(this.anchor.eye(), 14, 2.4); } this.nod = -.35 * Math.sin(Math.PI * clamp(t / 1.3)); this.aimp = t < 1.3 ? this.anchor.eye() : null; return t > 1.35 || !!this.snag; }; this.nod = 0; this.aimp = null; if (!this.snag) k.visible = false; this.stray_ = 0; }
  // 黑艇倒车，缆绳绷直，自己把自己拽翻
  *flip() {
    const o = this.rover.o, p0 = o.position.clone(); this.dead = false; G.cancel(); for (const f of G.faults) if (!f.done) f.done = f.dead = true; G.fog.clear(); G.go('all', .4); A.groan(1.4); this.dead = true; this.cine = true; this.b = 1; this.heat = 0; let t = 0, hit = 0, snap = 0; const S = this;
    yield d => {
      t += d; const eye = S.anchor.eye(); if (t < .9) { const k = t / .9; o.position.set(p0.x + .5 * Math.sin(k * Math.PI * .5) + rnd(-.03, .03), p0.y + .42 * k, p0.z); o.rotation.z = -.35 * k + rnd(-.02, .02); if (Math.random() < d * 30) G.fx.bubbles(o.position.clone().add(V(.9, 0, .3)), 3, 2, 1); return false; }
      if (!snap) { snap = 1; S.slow = .35; A.buckle(); A.bang(1); G.shake = 14; G.flash = .2; G.fx.spark(eye, 24, 3); } const k = clamp((t - .9) / .85), q = k * k; o.position.set(lerp(p0.x + .5, 7.15, q), lerp(p0.y + .42, -1.55, q), lerp(p0.z, 1.0, q)); o.rotation.z = -.35 + 2.75 * sm(0, 1, k);
      if (k >= 1 && !hit) { hit = 1; S.slow = 1; A.bang(0); G.jolt(12); G.flash = .45; G.fx.shards(S.lens, 30); G.fx.spark(o.position.clone().add(V(-.3, -.3, .5)), 40, 4); G.fx.bubbles(o.position, 24, 5, 1); S.rover.lamp.visible = false; S.snag = null; S.hk.position.copy(eye); } return hit && t > 2.2;
    }; this.fx_ = this.x; this.cine = false;
  }
  over_(dt) { if (this.lost) { const a = this.belly; this.box.p0.y = lerp(this.box.p0.y, a.y, Math.min(1, dt * 1.6)); this.box.p0.x = lerp(this.box.p0.x, a.x - 1, Math.min(1, dt * 1.6)); this.hk.visible = true; this.hk.position.copy(this.box.top); } this.place(dt); this.show(dt); }
  closing(dt, gd) { this.v = damp(this.v, 5, 1, gd); this.x += this.v * gd; G.fx.v.sx = this.x * M; this.place(dt); this.show(dt); return false; }
  // 评分看被灯照到几回：照到一回还能拿 S；掉锁扣扣得更多，快慢不算
  mark() { const n = this.locks, k = this.seen_n; return { v: clamp([0, .35, .68, 1][n] - .15 * k), note: `${k ? `被灯照到 ${k} 次` : '没被灯照到'}，${n > 2 ? '箱扣一只没掉' : `箱扣还剩 ${n} 只`}`, miss: n > 2 ? '灯来之前停进石影里' : '灯照着时别推进、别拧、别焊' }; }
  // 推近修东西时，船外那道真光柱在画面外头。这里补一道：灯在右边沿，光柱连着光斑从右往左扫过来，罩住手上这处，再从左边出去。
  // 主要靠把光外面压暗来显形，光里面只亮一点点，手上这处一直看得清
  // 先画在八分之一大小的小画布上再放大，边自然就虚了，像真的光，也省
  beam(p, k) {
    const g = p.g, w = G.w, h = G.h, c = css(this.c || WHITE), R = Math.min(h * .40, w * .22), sx = w + 6, sy = h * .37, x = this.nx, y = G.scr(G.cur.a()).y, d = Math.hypot(x - sx, y - sy), u = Math.atan2(y - sy, x - sx), m = this.mask ||= document.createElement('canvas'), z = 1 / 8, mw = Math.ceil(w * z), mh = Math.ceil(h * z); if (m.width !== mw || m.height !== mh) { m.width = mw; m.height = mh; }
    const o = m.getContext('2d'), rgb = a => `rgba(${c},${a.toFixed(3)})`, cone = r => { o.beginPath(); if (d <= r + 6) { o.arc(x, y, r, 0, 7); return; } const e = Math.asin(r / d), l = Math.sqrt(d * d - r * r); o.moveTo(sx, sy); o.lineTo(sx + Math.cos(u + e) * l, sy + Math.sin(u + e) * l); o.arc(x, y, r, u + Math.PI / 2 + e, u - Math.PI / 2 - e, true); o.closePath(); };
    o.setTransform(z, 0, 0, z, 0, 0); o.globalCompositeOperation = 'source-over'; o.clearRect(0, 0, w, h); o.fillStyle = `rgba(3,9,14,${this.lit ? .58 : .32})`; o.fillRect(0, 0, w, h);
    o.globalCompositeOperation = 'destination-out'; for (const [r, a] of [[1.16, .30], [1.06, .45], [.96, .65], [.86, 1]]) { cone(R * r); o.fillStyle = `rgba(0,0,0,${a})`; o.fill(); }
    o.globalCompositeOperation = 'source-over'; const far = d > R + 6, f = far ? o.createLinearGradient(sx, sy, x, y) : o.createRadialGradient(x, y, 0, x, y, R); for (const [t, a] of far ? [[0, .42], [.30, .22], [.70, .09], [1, .03]] : [[0, .03], [1, .08]]) f.addColorStop(t, rgb(a)); o.fillStyle = f; for (const r of [1.10, .98, .84]) { cone(R * r); o.fill(); }
    g.save(); g.globalAlpha = k; g.imageSmoothingEnabled = true; g.drawImage(m, 0, 0, mw / z, mh / z); const q = g.createRadialGradient(sx, sy, 0, sx, sy, h * .24); for (const [t, a] of [[0, 1], [.12, .95], [.24, .46], [.55, .13], [1, 0]]) q.addColorStop(t, rgb(a)); g.fillStyle = q; g.fillRect(sx - h * .24, sy - h * .24, h * .48, h * .48); g.restore(); // 灯头：一团光，不描边
  }
  // 灯照着：屏幕四边亮起来，颜色跟着光柱走。推近的时候光柱另画，四边只管“快被听见了”
  paint(p) {
    super.paint(p); const g = p.g, w = G.w, h = G.h, k = this.dead ? 0 : this.b, c = css(this.c || WHITE), near = G.cur && !this.snag ? G.near : 0; if (near > .3 && !this.dead && k > .12 && this.nx > -w * .3) this.beam(p, clamp((k - .10) * 2.2) * near);
    if (k > .15) { const a = ((near ? 0 : .22) + (near ? .60 : .34) * Math.max(this.heat, this.snag ? .8 + .2 * Math.sin(G.now * 12) : 0)) * k, d = Math.min(w, h) * (.16 + .10 * this.heat); for (const q of [[0, 0, d, 0], [w, 0, w - d, 0], [0, 0, 0, d], [0, h, 0, h - d]]) { const G_ = g.createLinearGradient(...q); G_.addColorStop(0, `rgba(${c},${a})`); G_.addColorStop(1, `rgba(${c},0)`); g.fillStyle = G_; g.fillRect(0, 0, w, h); } }
    const q = this.snag; if (q && q.st === 'drag' && !(G.cur && G.near > .5 && !q.hold)) { const b = G.scr(this.box.o.position), e = clamp(q.t / DRAG[+G.hard]); p.arc(b.x, b.y, 36, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - e)); p.ink(5, '#ff4b2b'); }
    if (q && q.hang && q.st === 'drag' && this.hf && !(G.cur === this.cf)) { const e = G.scr(this.anchor.eye()), r = (G.cur ? 34 : 20) + 4 * Math.sin(G.now * 7); p.arc(e.x, e.y, r); p.ink(5, '#ffe14d'); }
  }
  camera(Q) { const w = G.w; return { at: [.55, .02], x: w * .50 + Q.s * .12, y: Q.y, s: Q.s * .95 }; }

  // ---- 右上角：石头和影子、灯锥、黑艇、旧锚、沟口 ----
  shelter(g, a, b, q) {
    const y = 26, rx = this.px(q.b0) + 1; g.fillStyle = 'rgba(6,12,20,.62)'; g.beginPath(); g.moveTo(a, MH - 7); g.lineTo(a + 3, y + 4); g.lineTo(rx + 4, y); g.lineTo(rx + 4, MH - 7); g.closePath(); g.fill(); g.strokeStyle = LINE_; g.globalAlpha = .75; g.lineWidth = 3; g.beginPath(); if (b - a > 1.5) { g.moveTo(Math.max(a, 1), MH - 10); g.lineTo(b, MH - 10); g.stroke(); } g.globalAlpha = 1;
    g.beginPath(); g.moveTo(rx - 1, MH - 6); g.lineTo(rx + 1, y + 6); g.lineTo(rx + 5, y - 2); g.lineTo(rx + 11, y + 3); g.lineTo(rx + 14, y + 16); g.lineTo(rx + 17, MH - 6); g.closePath(); g.fillStyle = '#93a7a3'; g.fill();
  }
  far_(g, px) {
    if (this.dead) { this.gate(g, px); return; } const n = this.lvl, X = Math.min(MW - 14, px(this.x + lerp(78, 30, n / TIRED))), Y = lerp(9, 17, n / TIRED), L = this.lure || this.snag ? px(this.x + (this.snag ? 4 : this.rel)) : px(this.x + this.rel), wd = HALF * (MW - 34) / this.ahead, hot = this.lit ? this.heat : 0, col = this.snag ? '255,80,50' : hot > .3 ? '255,180,60' : '255,250,225', a = this.turning ? .10 : this.lit ? .55 : .34;
    if (this.going) { const under = this.under() && this.over_us && !this.lure; g.save(); g.beginPath(); g.rect(0, 0, MW, MH); g.clip(); const gr = g.createLinearGradient(0, Y, 0, MH); gr.addColorStop(0, `rgba(${col},${a + .2})`); gr.addColorStop(1, `rgba(${col},${a * .7})`); g.fillStyle = gr; g.beginPath(); g.moveTo(X - 4, Y); g.lineTo(L - wd, MH - 8); g.lineTo(L + wd, MH - 8); g.lineTo(X - 2, Y + 4); g.closePath(); if (!under) g.fill(); else { g.globalAlpha = .55; g.fill(); g.globalAlpha = 1; } g.strokeStyle = `rgba(${col},.95)`; g.lineWidth = 2; g.setLineDash(this.turning ? [2, 3] : []); g.beginPath(); g.moveTo(L - wd, MH - 8); g.lineTo(L + wd, MH - 8); g.stroke(); g.setLineDash([]);
      if (!this.turning && !this.lure && !this.snag && this.rel > HALF) { g.lineWidth = 2.4; for (let i = 0; i < 2; i++) { const x = L - wd - 5 - i * 6; g.beginPath(); g.moveTo(x + 4, MH - 16); g.lineTo(x, MH - 12); g.lineTo(x + 4, MH - 8); g.stroke(); } } g.restore(); }
    g.fillStyle = '#0b0d0e'; g.strokeStyle = STOP_; g.lineWidth = 1.6; g.beginPath(); g.roundRect(X - 9, Y - 5, 18, 9, 4); g.fill(); g.stroke(); g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(X - 8, Y + 1, 2.6, 0, 7); g.fill(); this.gate(g, px);
  }
  gate(g, px) { const a = px(ANCH) + 9; if (a < MW + 6) { g.strokeStyle = this.flare > 0 || this.snag?.hang ? '#ffe14d' : '#c98a52'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(a, 47); g.lineTo(a, 62); g.moveTo(a - 5, 50); g.lineTo(a + 5, 50); g.moveTo(a - 6, 57); g.quadraticCurveTo(a, 67, a + 6, 57); g.stroke(); } const x = px(OUT); if (x < MW + 4) { g.fillStyle = 'rgba(125,240,196,.35)'; g.fillRect(x, 12, MW - x + 4, MH - 20); label(g, '沟口', Math.min(MW - 16, x + 14), 20, LINE_); } }
  bar(g, px) { if (this.lure && !this.dead) return; super.bar(g, px); }
}
