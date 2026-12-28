// 《最后一步》：规则、镜头和手上的活接在一起。
import { THREE,V, TAU, clamp, lerp, sm, rnd } from '../kit.js';
import { why } from '../hud.js';
import { wire, begin, fits, far, shots, offer, takePart, givePart, lit } from '../chain.js';
import { episode } from '../episode.js';
import { TO, LN, XR, PU } from './tools.js';
import { S as A } from './audio.js';
import { PORT } from './layout.js';
import { Sim } from './sim.js';
import {scope} from '../inspection.js';
import {Transfer} from './transfer.js';
import { mission, chapters } from './mission.js';
import { opening } from './story.js';
import { grip, size, close, flat, PUMP } from './bite.js';
const TN = Math.tan(18 * Math.PI / 180);
const NOFOG = { any: false, air: null, clear() {}, draw() {}, ready: () => false, of: () => 0, look: () => null, mark() {} };

export const G = {
  state: 'menu', view: 'all', hard: false, paused: false, sim: new Sim(), faults: [], now: 0, w: 1, h: 1, stage: 0, fog: NOFOG, air: null,
  held: null, spray: 0, weld: null, swing: 0, vp: { x: 0, y: 0 }, cur: null, fl: 1, bk: null, ct: 1, cd: 1, qx: 0, qy: 0,
  get tool() { return this.hud.tool; }, get mech() { return this.body.mech; }, get over() { return this.state !== 'play'; }, get offer() { return offer(); }, get part() { return episode('mech'); },
  get port() { return !this.cur && !this.leave && this.sim.phase !== 'swing' && !this.sim.leaving && this.faults.some(f => !f.done); }, get fz() { return this.hud.touch ? 1.3 : 1; },
  get locks() { return this.faults.filter(f => f.lock && !f.done); }, get ep() { return this.sim.ep; },
  // 推近了在修要抬空才能做的活：左下写「落脚」。退回全景、脚能走了，才写「迈步」
  get busy() { return !!(this.cur && !this.cur.done && (this.cur.lift || this.cur.scan)); },
  gate() {
    const s=this.sim;
    if(s.steps>=this.stage||s.home||s.jam||s.leaving||this.lockKey||this.cutscene)return false;
    if(s.ep===4&&s.atEdge&&!s.gone)return false;
    if(this.faults.some(f=>!f.dead&&!f.done&&f.lock&&!f.opt))return false;
    return !this.checkStep||!!this.checkStep();
  },
  later(t,fn){this.cleanups.push({t,fn});},
  scr(v) { const p = v.clone().project(this.cam), d = -v.clone().applyMatrix4(this.cam.matrixWorldInverse).z; return { x: (p.x + 1) / 2 * this.w, y: (1 - p.y) / 2 * this.h, d, k: this.h / 2 / TN / Math.max(.12, d) }; },
  wld(x, y, d) { const q = V(x / this.w * 2 - 1, 1 - y / this.h * 2, .5).unproject(this.cam).sub(this.cam.position).normalize(), f = V(0, 0, -1).applyQuaternion(this.cam.quaternion); return q.multiplyScalar(d / q.dot(f)).add(this.cam.position); },
  fit(B, at, w, h, n = V(.10, .10, 1)) { const k = Math.min((B.r - B.l) / 2 / w, (B.b - B.t) / 2 / h); return { at, n, d: this.h / 2 / TN / k, x: (B.l + B.r) / 2, y: (B.t + B.b) / 2 }; },
  shot() {
    if (this.show?.active) return this.show.shot();
    if (this.state === 'menu') return this.fit({ l: this.w * .44, r: this.w * .98, t: this.h * .10, b: this.h * .92 }, V(.1, 2.1, 0), 4.2, 2.5, V(.62 + .10 * Math.sin(this.now * .22), .16, 1));
    if (this.cur) return close(this.cur);
    const custom=scope(this,this.episode) || this.script?.shot?.(this) || this.rig?.shot();
    if(custom)return custom;
    const S = this.hud.box.solid, s = this.sim, rect = { l: this.w * .10, r: this.w * .92, t: S[1].b - 2, b: Math.min(this.h * .79, S[3].t + 2) };
    if (s.leaving || this.state === 'win') return this.fit({ ...rect, b: this.h * (this.over ? .92 : .80) }, V(-.9, 1.55, 0), 7.4, 3.15, V(.30, .13, 1));
    if (this.state === 'lost') return this.fit({ ...rect, b: this.h * .92 }, V(0, 1.6, 0), 5.4, 2.7, V(.34, .10, 1));
    if (s.ep !== 1) return this.stand(rect);
    // 抬着腿、可以迈了：镜头往前让一让，看得见落脚的圈
    const go = s.k > .05 || s.moving ? 1 : 0, far = s.ready && s.k > .5 || s.moving ? 1 : 0; this.lead = lerp(this.lead ?? 0, go, .06); this.ahead = lerp(this.ahead ?? 0, far, .06);
    return this.fit(rect, V(.25 + .25 * this.lead + 1.1 * this.ahead, 1.93 - .10 * (1 - this.lead), .2), 5.0, 2.86 - .12 * this.lead, V(.36 - .50 * this.lead, .10 + .015 * this.lead, 1));
  },
  // 二、三、四场的全景：看脚下的梁、看舱往哪滑、看坏腿和断口
  stand(rect) {
    const s = this.sim, ease = (k, v, r = .05) => this[k] = lerp(this[k] ?? v, v, r), up = s.k > .05 || s.moving ? 1 : 0; ease('lead', up);
    if (s.ep === 2) { const fx = ease('ahead', s.lead === 'rf' ? 1 : 0, .04); return this.fit(rect, V(-.2 + 1.5 * fx, 1.62, .3), 5.0, 2.80, V(-.10 + .22 * fx, .40, 1)); }
    if (s.ep === 3) return this.fit(rect, V(.35 + .3 * this.lead, 2.02, .1), 4.5, 2.78, V(.92, .20, 1));
    const c = ease('ahead', s.cross ? 1 : 0, .04); return this.fit(rect, V(-.25 + .4 * this.lead + 1.5 * c, 1.9, .2), 5.0 + .5 * c, 2.82, V(-.30 + .1 * c, .12, 1));
  },
  go(sec) { this.from = this.now_; this.ct = 0; this.cd = sec; },
  camera(dt) {
    this.rig?.frame(dt);
    const c = this.cam, T = this.shot(), a = this.ct < 1 && this.from || T; this.ct = Math.min(1, this.ct + dt / this.cd); const k = sm(0, 1, this.ct), s = this.now_ = { at: a.at.clone().lerp(T.at, k), n: a.n.clone().lerp(T.n, k) }; for (const q of ['d', 'x', 'y']) s[q] = lerp(a[q], T[q], k);
    this.dist = s.d; this.near = lerp(this.near || 0, this.cur ? 1 : 0, 1 - Math.exp(-dt * 11)); c.aspect = this.w / this.h; c.position.copy(s.at).addScaledVector(s.n.clone().normalize(), s.d); c.lookAt(s.at);
    const q = this.hud?.log?.reduced ? 0 : this.sim.shake * (1 - .62 * this.near) * .16; if (q > .002) { c.position.x += rnd(-q, q) * .4; c.position.y += rnd(-q, q); }
    c.setViewOffset(this.w, this.h, this.w / 2 - s.x, this.h / 2 - s.y, this.w, this.h); c.updateMatrixWorld();
  },
  reset(hard = false) {
    this.hud.root.classList.remove("mech-opening");
    this.free(); this.hud.cancel(); this.faults.forEach(f => f.gone && f.gone()); const ep = this.part; this.fx.a.length = 0; A.quiet();
    Object.assign(this, { hard: !!hard, paused: false, sim: new Sim(hard, ep), faults: [], cur: null, got: null, spin: 0, kick: 0, ang: null, leave: 0, fl: 1, bk: null, swing: 0, miss: 0, combo: 0, maxC: 0, score: 0, tally: [0, 0, 0, 0, 0], stage: 0, lead: 0, ahead: 0, end: 0, time: 0, res: null, wait: null, run: mission(ep), pre: 0, scan: null, saidH: 0, saidEdge: 0, fired: 0, pressed: 0, late: 0, cutAt: 0, scene: 0, lastFix: -100, lastTool: -1, linkCount: 0, qs: [], fire: false, idleT: 0, stuckN: 0, seenLocks: 0, prog: 0, rests: 0, hots: 0, crumbs: 0 });
    if(this.root){
      this.root.removeFromParent();
      this.root.traverse(q=>{
        q.geometry?.dispose();
        for(const m of [].concat(q.material||[]))if(!m.userData.keep)m.dispose();
      });
    }
    this.root=new THREE.Group();
    this.body.scene.add(this.root);
    this.script=chapters[ep];
    this.episode={root:this.root,G:this,channel:null};
    this.cleanups=[];
    this.lockKey=this.objective=this.instruct='';this.checkStep=null;this.cutscene=false;
    this.body.reset(ep, this.sim); this.body.step(1 / 60, this.sim, this.now); shots.start(this.mech.body.localToWorld(V(...PORT)), 2, { steps: [{ k: PU, m: 'pump', dir: -1, oil: 'new', h: '向左上推，稳住 5 秒' }] });
    this.rig=new Transfer(this);
    this.script.init?.(this);this.rig.frame(0);
  },
  start(hard) { this.reset(hard); this.hud.start(hard); this.state = 'play'; this.go(1.2); this.stage_(); },
  // 先演现场：头一回两秒半，重来一秒。演完再说话，说完才开始扣桥
  stage_() { const k = 'evac.open.' + this.ep, first = !this.ui.told[k]; this.hud.root.classList.add("mech-opening"); this.pre = this.pre0 = first ? 2.5 : 1.1; this.scene = 0; this.after = first ? () => this.hud.call(opening(this.ep,this.hud.currentScene), () => this.ui.tell(k)) : null; if (this.ep === 3) this.sim.pod = 0; },
  acting(dt) {
    const s = this.sim, u = 1 - this.pre / this.pre0; this.pre -= dt; const hit = !this.scene && u > .35; if (hit) this.scene = 1;
    if(hit&&this.ep===1){this.rig.break();s.shake=.72;A.snap();A.groan();}
    if (hit && this.ep === 2) { const w = this.body.world; for (const d of [2.1, 3.4]) w.punch(s.plant.rf.b + d); s.shake = .3; A.snap(); }
    if (hit && this.ep === 3) { A.snap(); A.groan(); s.shake = .7; } if (this.ep === 3) { s.pod = sm(.35, .8, u); s.podV = 0; }
    if (this.ep === 4) { if (hit) { A.clang(1); s.shake = .5; } if (this.scene && u < .8) this.fx.spark(V(s.feet.rr.x + rnd(-.2, .2), .12, s.feet.rr.z + .4), 2, 2.6); }
    s.dip *= Math.exp(-dt * 5); s.shake *= Math.exp(-dt * 4); s.place(); if (this.pre <= 0) { this.pre = 0; this.hud.root.classList.remove("mech-opening"); if (this.ep === 3) s.pod = 1; this.after?.(); }
  },
  menu() { this.reset(); this.hud.stop(); this.state = 'menu'; this.go(.84); },
  progress() { const s = this.sim; if(this.script?.progress)return this.script.progress(this); if (s.leaving) return .9 + .09 * s.off; if (s.ep > 1) { const sub = s.ep === 3 ? .4 * (s.strap[0] + s.strap[1]) / 2 : 0, w = s.ep === 3 ? .6 : 1; this.prog = Math.max(this.prog || 0, Math.min(.98, w * (1 - s.left / s.P0) + sub)); return this.prog; } const n = this.faults.filter(f => !f.done), p = n.length ? n.reduce((a, f) => a + (f.st + f.p) / f.steps.length, 0) / (n.length + 1) : s.ready ? .8 : 0; this.prog = Math.max(this.prog || 0, Math.min(.9, (s.steps + p * .85) * .225)); return this.prog; },
  add(f) { f.load??=.10; if (f.lock) this.seenLocks = Math.max(this.seenLocks || 0, this.stage); if (!this.cur && !this.faults.length) this.hud.pops.length = 0; this.faults.push(f); if (f.born) f.born(); A.radio(); return f; },
  yell(text, mood = 'calm') { this.hud.say(text, mood, 'partner'); }, say(text, mood) { if (!this.hud.calling) this.hud.say(text, mood); },
  win() {
    this.body.world.fallAll(this.ep === 4); A.thunder();
    this.finish('win'); const s = this.sim, grade = [0, .35, .65, .88, 1], w = this.qs.reduce((a, p) => a + p[1], 0) || 1, q = this.qs.reduce((a, [k, c]) => a + grade[k] * c, 0) / w;
    const v = q * .50 + clamp(s.low / (s.start * .41)) * .26 + .14 * clamp(1 - s.stumbles / 3) + .10 * clamp(1 - s.buckles / 2), cuts = [.84, .70, .55], [did, hint] = this.deed();
    const note = why(this.qs, v, .50, cuts, `主缆还剩 ${s.cables} 根`, s.buckles ? '早点放下脚歇一歇' : s.stumbles ? '等脚印变绿再迈' : s.ep === 3 && s.worst > 2 ? '抬左脚时快点迈' : '站着时先把能修的修完'); A.win(); this.score += Math.round(s.v) * 12;
    this.res = { deed: did, rank: v >= cuts[0] && did ? 'S' : v >= cuts[1] ? 'A' : v >= cuts[2] ? 'B' : 'C', score: this.score, low: s.low, cables: s.cables, stumbles: s.stumbles, buckles: s.buckles, braced: s.braced, time: this.time, maxC: this.maxC, tally: this.tally, links: this.linkCount, miss: this.miss, note: did || v < cuts[1] ? note : note.split('\n')[0] + '\n' + hint };
  },
  // S 要做到这一场的巧处，还得留住三根主缆。没做到就在结算里说差哪一条
  deed() {
    if(this.script.deed)return this.script.deed(this);
    const s = this.sim, L = [[this.hard ? s.v >= 16 : s.v>=31, '看准脚印，趁主缆还能撑就迈步'], [!s.stumbles && !s.buckles, '一步都没踩空，就是 S'], [!this.stuckN, '腿不压着再动手，就是 S'],
      { 1: [!this.rests, '每条腿一口气修完，不落脚，就是 S'], 2: [!this.crumbs, '踩断的梁都先焊牢，就是 S'], 3: [s.worst <= (this.hard ? 2.3 : 1.95), '抬左脚别让舱再往外滑，就是 S'], 4: [!this.hots, '腿没累到发软就迈，就是 S'] }[s.ep]];
    const m = L.find(q => !q[0]); return [!m, m ? m[1] : ''];
  },
  finish(how) { this.free(); this.cur = null; this.go(1); this.state = how; this.end = how === 'win' ? (this.ep===4?3.7:2.4) : 2.3; A.quiet(); this.hud.over(); },
  press(f, x, y) { if (f.done || !fits(f)) return false; this.vp = { x, y }; if (f.down(x, y) === false || f.done) return false; this.held = f; return true; },
  drag(f, x, y) { this.vp = { x, y }; if (this.held === f && !f.done) f.move(x, y); },
  lift(f) { const on = this.held === f; this.held = this.weld = null; this.spray = 0; if (on && f.up && !f.done) f.up(); },
  drop(sec) { this.held = this.weld = null; this.spray = 0; grip.broke(sec); }, free() { grip.free(); this.held = this.weld = null; this.spray = 0; }, pick() { A.sel(); },
  rate(q, at, { w }) {
    this.qs.push([q, w]); this.tally[q]++; this.combo = q >= 3 ? this.combo + 1 : 0; this.maxC = Math.max(this.maxC, this.combo); const quick = this.time - this.lastFix < 6.8 && q >= 3 && this.lastTool !== this.tool; this.lastFix = this.time; this.lastTool = this.tool; if (quick) this.linkCount++;
    this.score += Math.round([0, 40, 120, 240, 400][q] * (1 + this.combo * .1) * w) + (quick ? 125 : 0); A.rate(q, this.combo); this.score += this.hud.pop(() => this.scr(at), q, this.combo);
  },
  note(text, at, q = 1) { if (text === '顶住了' && this.cur && (this.cur.lock || this.cur.lift)) { const strap = this.cur.sideways, cut = this.cur.shed; text = strap ? '带子绷着，动不了' : cut ? '腿压着，切不得' : '腿压着，拔不动'; this.stuckN++; this.sim.hurt(2, 'tug'); this.combo = 0; A.groan(.6); if (this.stuckN < 4 && this.sim.phase === 'stand') this.yell(strap ? this.sim.lead === 'rf' ? '绷得太紧。抬右脚，舱滑回来才松！' : '还绷着呢，先把左脚迈过去！' : '压得太死了，先把这条腿抬起来！', 'alert'); } this.hud.note(() => this.scr(at), text, q); },
  knock(f) { this.kick = this.swing = 1; this.spin += 1.4; this.hud.buzz([12, 18, 26]); this.fx.spark(f.hole(), 7, 1.8); },
  gain(f) { if(f.priority!=null)return f.priority;const s = this.sim; if (f.scan) return s.over > .5 ? .2 : 2.4; if (f.opt) return .06; if (f.again) return 2.6; if (f.sideways) return f.blocked ? .12 : 3; if (f.shed) return s.atEdge || f.st === 2 && s.free ? 4 : f === this.cur || s.nose > s.edge - 7.5 ? 1.2 : .3; if (f.lift) return s.atEdge ? .1 : f.warm ? 3 : 1; return f.lock ? this.sim.k > .5 ? 3 : .3 + (f.s.k === TO ? .4 : 0) + (f.warm ? 1.4 : 0) : f.load * 4 + (f.weak || 0) * .4; },
  first() { if (this.cur && !this.cur.done) return this.cur; return this.faults.reduce((a, f) => !f.done && (!a || this.gain(f) > this.gain(a)) ? f : a, null); },
  aim(f) { if (this.cur === f) return; this.free(); this.cur = f; this.go(.31); },
  find(x, y) { let b = null, m = Infinity; const L = shots.open(this.tool) && this.port ? [...this.faults, shots.aid] : this.faults; for (const f of L) { if (f.dead || f.blind || f.done || this.cur && f !== this.cur) continue; const s = this.scr(f.a()), d = far(f, x, y); if (d > Math.max(grip.t ? 40 : this.hud.REACH, size(f) * s.k + 22)) continue; const z = d - (fits(f) ? 11 : 0); if (z < m) { m = z; b = f; } } return b; },
  bitten(dt) {
    this.kick = Math.max(0, this.kick - dt * 6.2); const a = grip.t && grip.mode === 'turn' ? grip.ang : null; if (a != null && this.ang != null) { const d = a - this.ang; this.spin += d - TAU * Math.round(d / TAU); } this.ang = a;
    if (this.fl < 1 && grip.t && (this.fl = Math.min(1, this.fl + dt / .17)) >= 1) { A.bite(); this.hud.buzz(18); } if (this.bk && (this.bk.t += dt) > .42) this.bk = null;
    const f = this.cur; if (f && f.done && !this.leave) { this.free(); this.leave = f.aid ? .17 : .30; if (f.aid) shots.again(); } if (f && !f.done && grip.t && !fits(f)) this.free();
    // 腿一迈，正在修的近景先退出来，脚下才是要看的
    if (f && (f.lock || f.lift || f.flat) && !this.leave && (this.sim.moving || this.sim.phase === 'stuck' || this.sim.phase === 'sunk')) { this.free(); this.cur = null; this.go(.3); }
    if (this.leave && (this.leave -= dt) <= 0) { this.leave = 0; this.cur = null; this.go(.40); }
  },
  dispatch() {
    const s = this.sim, H = this.hud; for (const e of s.events.splice(0)) {
      if (e === 'brace') { A.pump(true); A.groan(.7); H.buzz([20, 30, 20]); }
      else if (e === 'press') { A.stomp(.5); H.buzz(22); this.puff(null, 5); this.grit(); }
      else if (e === 'raised') { A.clang(.5); H.buzz(18); if (s.ep === 1 && this.locks.length && !this.ui.told.free) { this.ui.tell('free'); this.yell('抬起来了！快拔锁销。', 'joy'); } if (s.ep === 3 && s.lead === 'rf' && this.faults.some(f=>!f.done&&f.sideways)) this.yell('带子松了，收！', 'joy'); if (s.ep === 3 && s.lead === 'lf' && s.strap[0]+s.strap[1]<2 && !this.ui.told.left) { this.ui.tell('left'); this.yell('左脚一抬舱就往外滑，快迈！', 'alert'); } if (s.cross) this.yell('等桥荡过去，脚够得着了再迈。', 'alert'); }
      else if (e === 'lower') { A.pump(false); this.rests++; }
      else if (e === 'down') { A.stomp(.7); H.buzz([24, 20, 14]); this.puff(s.lead, 7); }
      else if (e === 'swing') { A.pump(true); A.whoosh(); }
      else if (e === 'land') { H.hold(false); A.stomp(1.2); H.buzz([50, 26, 30]); this.puff(s.lead, 16); this.score += 200; }
      else if (e === 'stomp') { A.stomp(.8); H.buzz(26); this.puff(null, 6); }
      else if (e === 'hot') { this.hots++; A.low(); this.yell(s.ready && s.solid ? '撑不久了，快迈步！' : '腿快撑不住了，先落脚！', 'panic'); }
      else if (e === 'buckle') { H.hold(false); this.free(); if (this.cur && (this.cur.lock || this.cur.lift)) { this.cur = null; this.go(.3); } A.snap(); A.stomp(1.3); H.buzz([60, 30, 60]); this.combo = 0; this.miss++; this.puff(s.gone ? 'lr' : 'rr', 14); this.yell('腿软了一下！歇口气再抬。', 'panic'); }
      else if (e === 'slip') { this.body.world.punch(s.hole); H.buzz([70, 40, 70]); A.snap(); this.combo = 0; this.miss++; this.puff(s.lead, 18); if (s.phase !== 'sunk') this.yell(s.ep === 2 ? '踩穿了！那底下没有梁。' : s.cross ? '没够着！收回来再等。' : '踏空了！脚印没绿，桥还歪着。', 'panic'); }
      else if (e === 'jam') { H.hold(false); }
      else if (e === 'cable') { this.body.world.part(s.cables); A.snap(); A.thunder(); H.buzz([80, 40, 60]); if (s.v > 0) this.yell(s.cables === 1 ? '就剩一根缆了，快走！' : '断了一根缆！还剩' + '零一两三'[s.cables] + '根。', 'panic'); }
      else if (e === 'crumble') { this.crumbs++; this.body.world.punch(s.lastHole); A.snap(); }
      else if (e === 'rail') { A.clang(1); H.buzz([50, 30, 50]); this.yell('舱顶到护栏了！再滑就掉下去！', 'panic'); }
      else if (e === 'across') { this.free(); this.cur = null; this.go(.8); A.thunder(); }
      else if (e === 'again') { H.hold(true); A.pump(true); }
      else if (e === 'span') { A.groan(.8); }
    }
  },
  // 桥板一压，碎石跳起来
  grit() { for (const q of ['rf', 'lf', 'rr', 'lr']) { if (q === this.sim.lead || q === 'rr' && this.sim.gone) continue; const f = this.sim.feet[q]; for (let i = 0; i < 7; i++) this.fx.spark(V(f.x + rnd(-.9, .9), .1, f.z + rnd(-.3, .7)), 1, 2.1, [.9, .55, .32]); } },
  puff(k, n) { const L = k ? [k] : ['rf', 'lf', 'rr', 'lr'].filter(q => q !== this.sim.lead && !(q === 'rr' && this.sim.gone) && this.sim.feet[q].y < .1); for (const q of L) { const f = this.sim.feet[q]; this.fx.smoke(V(f.x, .15, f.z + .35), Math.ceil(n / 3), .16, { s1: 1.1, a: .34 }); this.fx.spark(V(f.x, .12, f.z + .4), n, 2.4, [4, 1.6, .4]); } },
  loops() { const s = this.sim, F = this.faults; A.loop('wind', .34); A.loop('hum', .30 + s.k * .28 + s.over * .2, 62 + s.k * 24 + s.over * 30); A.loop('leak', F.some(f => f.weak > .5) ? .34 : 0, 2600); A.loop('fire', F.some(f => f.fire) ? .6 : .26 + .2 * (1 - s.ratio)); A.loop('spray', this.spray === LN ? 1 : 0); A.loop('weld', this.weld || this.spray === TO ? 1 : 0); },
  step(dt) {
    const s = this.sim; this.now += dt; this.swing = Math.max(0, this.swing - dt * 6); this.fire = lit();
    this.cleanups=this.cleanups.filter(c=>{c.t-=dt;if(c.t>0)return true;c.fn();return false;});
    if (this.over) { if (this.state === 'lost') { s.sag += dt * dt * 60 * (1 + (2.3 - this.end)); s.burn += dt * 3; s.dip = Math.min(1.2, s.dip + dt * .5); for (const k in s.loads) s.loads[k] = Math.min(2, s.loads[k] + dt * .5); this.fall = (this.fall || 0) + dt; } this.body.step(dt, s, this.now); this.camera(dt); if (this.end > 0 && (this.end -= dt) <= 0) this.ui.result(); return; }
    if (this.pre > 0 && !this.hud.frozen) { this.acting(dt); this.body.step(dt, s, this.now); this.camera(dt); return; }
    this.fall = 0; if (this.hud.calling || this.hud.frozen) { this.body.step(dt, s, this.now); this.camera(dt); return; }
    this.hud.step(dt); this.bitten(dt); const calm = shots.still > 0, ds = calm ? 0 : dt; this.time += dt;
    while (!this.wait || this.wait(ds)) { const r = this.run.next(); if (r.done || this.over) return; if (typeof r.value === 'number') { let t = r.value; this.wait = d => (t -= d) <= 0; } else this.wait = r.value; }
    this.script.onStep?.(ds,this);
    for (const f of this.faults) f.upd(shots.lag(f, dt)); const f = this.held; if (f && !f.done && grip.touch) f.hold(dt, this.vp.x, this.vp.y, dt); if (!this.held) this.spray = 0; this.faults = this.faults.filter(f => !f.dead);
    const was = s.ready; const open = this.gate(); s.ready = open && !this.busy && !(s.over > .84 && s.phase === 'raised' && !s.solid && s.swayT - s.okT > .3); /* 快撑不住又没有落点：键变回「落脚」 */ if(s.ready&&!was)A.ready?.(); let drain = 0, weak = 0; for (const t of this.faults) if (!t.done) { drain += (t.load??.08)*(1-.6*(t.st+t.p)/t.steps.length); weak = Math.max(weak, t.weak || 0); } s.weak = weak;
    s.working=!!(grip.touch||this.held||this.episode.channel?.x?.held);
    const v = s.v, o = s.over; s.step(this.cutscene?0:dt, drain * (this.hard ? 1 : .72)); if (calm) { s.v = Math.max(s.v, v); s.over = Math.min(s.over, o); } this.dispatch(); this.body.step(dt, s, this.now); if (shots.aid) shots.aid.pos.copy(this.mech.body.localToWorld(V(...PORT))); this.camera(dt); shots.step(dt); this.loops();
    if (s.ep === 4 && s.limp && s.phase === 'swing' && s.good <= 0 && Math.random() < .5) this.fx.spark(V(s.feet.rr.x, .12, s.feet.rr.z + .4), 2, 2.4);
    if (s.v <= 0 || s.lost) { this.why = s.lost || (s.stumbles > 1 ? 'slip' : s.buckles ? 'buckle' : s.braced < 1 ? 'idle' : 'burn'); this.finish('lost'); A.fail(); A.thunder(); }
  },
  // 这一步该拔的都露过面了才能迈。防止锁还没咬上就先跨出去
  planned() { return (this.seenLocks || 0) >= this.stage; },
  host: {
    live: () => !G.cutscene && !G.over && !G.paused && !G.hud.calling && !(G.pre > 0), ready: () => !G.cutscene && G.ct >= .68 && !G.leave && !G.hud.calling && !(G.pre > 0), need: f => f.need(), near: f => G.cur === f, close: f => G.aim(f), find: (x, y) => G.find(x, y),
    bite(f) { G.aim(f); if (f.want && f.want !== G.got) { G.got = null; return; } f.bt = G.now; begin(f); G.fl = 0; },
    wrong(f, k) { if (k < 0) return; G.bk = { f, t: 0 }; A.wrong(); G.combo = 0; }, take: takePart, give: givePart,
    loose(stay) { G.free(); if (!stay) G.host.home(); }, home() { if (G.cur && !G.leave) { G.free(); G.cur = null; G.go(.39); } }, see(f) { if(f.blind){G.hud.flash(XR,'ask');return;} if (G.hud.canInspect(f)) G.aim(f); }, dial() { G.host.home(); }, at: (x,y) => !G.cur&&!!G.script.at?.(x,y,G),
    act(on) { if(G.lockKey&&on)return G.hud.hold(false);const r = on ? G.sim.brace() : G.sim.release(); if (r) G.idleT = 0; }, picked: () => G.pick(), repick() {}, hold(on) { G.paused = on; if (on) A.quiet(); }, sound: m => A.setMute(m), voice: (s, m, w) => A.voice(s, m, w), again: () => G.start(G.hard), quit: () => G.ui.quit(),
  },
};
wire(G, A, { grip, size, flat, pump: PUMP, seams: () => G.body.seams, knock: f => G.knock(f), shot() { G.hud.buzz(30); G.sim.over *= .5; }, stepped() { G.spray = 0; } });
