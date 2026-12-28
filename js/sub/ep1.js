// 第一场，放人过来。开着门，人自己往载人球走；水也跟着走。裂在人脚下：先放人，再关门
import { V, clamp, lerp, damp, rnd, sm } from '../kit.js';
import { S as A } from './audio.js';
import L from './layout.js';
import { ELEC, GAS, MOTOR, PUMP, CREW, SILL, LINE, RED } from './sim.js';
import { G, P, COMPS } from './game.js';
import { Flange, Crack, Wheel, Rack, Can } from './faults.js';
import { IW, PU } from './tools.js';
import { Story, clear, within, toFix } from './story.js';
import { Walker, HELD, rails, seats } from './people.js';
import { Rover, Dinghy, jammed, wheel, rack } from './sea.js';

const HOLD = [4, 3], STALE = 1.3; // 水没过头顶能撑几秒，标准和严苛；救上来两个人以后闷得快几成
const MX = x => 7 + (x + 4.22) * 12, MY = y => 39 - y * 12.4; // 和界面右上角小图同一套换算
const GO = '#ffe14d', STOP = '#ff4b2b', WAITS = '#f4efdc';

export class Rescue extends Story {
  constructor() {
    super({ id: 'e1', goal: '两人都进右边的球' }); this.jam = new Set(); this.men = []; this.hold = HOLD[+G.hard]; this.pend = false; this.say_ = 0; this.zoom = 0; rails(this.root, -.18); this.seats = seats(this.root);
    this.rover = new Rover(this.root); this.boat = new Dinghy(this.root, V(COMPS[ELEC].c[0] - 1.98, COMPS[ELEC].c[1], .05)); this.gauge = { v: 0, name: '已救', unit: '/ 2 人', bar: 1, low: false };
  }
  man(i, k) { const m = new Walker(i, k, this.root, this.seats[i]); this.men.push(m); return m; }
  // 先放人：门开着就叫别关，关着才叫开门，键跟着闪。等他跨进门洞再往下走。前面灌满了过不去，就先不喊
  *through(m) {
    const k = m.k, here = () => m.k === k && !m.safe && m.state !== 'lost' && !(m.going && m.t >= HELD), dry = () => !(m.next && !m.next.ok); let was = null;
    yield () => { const x = G.sim.shut; if (!dry()) was = null; else if (here() && x !== was) { was = x; if (x) { this.shout('开门，让他过去！', 'panic', 2); G.cue = 2; } else this.shout('别关门，等他过去！', 'panic', () => here() && dry() && !G.sim.shut); } return !here(); };
  }
  // 他过去了，身后还在灌：先叫关门，关上了才轮到裂缝
  *block() { if (this.want() !== 1) return; this.shout('他过去了，关门挡水！', 'panic', 1); G.cue = 1; yield within(2.5, () => G.sim.shut); }
  // 他还没过去，也确实过得去：这时候裂缝不画圈、不挂牌、不闪工具。前面灌满了过不去，才轮到修
  first(m) { const k = m.k; return () => (m.k === k && !(m.going && m.t >= HELD) || m.k === CREW) && !m.safe && m.state !== 'lost' && !(m.next && !m.next.ok); }
  // 先换门、再动手：门还没换过来，要修的那处先不亮，最多等这么多秒
  *door1(text, f) { const t = f.t; f.later = () => !G.sim.shut && f.t < t + 5; this.shout(text, 'panic', 1); G.cue = 1; yield () => !f.later(); }
  get out() { return this.men.filter(m => !m.safe); }
  // 拧手轮的时候只管手轮：别处不画圈、不闪工具，也不喊憋
  get solo() { return !!this.calm || !!this.wf && !this.wf.done; } mute(f) { return this.solo && f !== this.wf && G.cur !== f || super.mute(f); }
  // 门洞里有人：等他过完再合上
  door(on) { if (!on) { this.pend = false; return false; } if (!this.men.some(m => m.mid)) return false; this.pend = true; A.click(.8); return true; }
  step(gd, dt) {
    this.near(dt); const s = G.sim; if (this.solo && s.shut && s.air > .60) s.air = damp(s.air, .60, 2, gd); /* 门缝在漏气，关着拧手轮也闷不到红线 */ if (this.pend && !this.men.some(m => m.mid)) { this.pend = false; if (G.hud.held && s.set(true)) { A.door(true); G.shake = Math.max(G.shake, 3); G.plan = null; } }
    for (const m of this.men) { const ev = m.step(gd, this.jam, this.hold); m.ev = ev || m.ev; if (ev === 'safe') { A.door(false); G.fx.pop(m.top(), 1.4, [1.6, 2.2, 1.2]); this.gauge.v++; } if (ev === 'lost') { this.lose('lost', '人没救出来'); return; } }
    for (const f of G.faults) if (!f.done && f.flow && G.hud.grip.t !== f && this.out.length && (f.old = (f.old || 0) + gd) > (this.out.some(m => m.k === f.k) ? 15 : 25)) f.q0 = Math.max(f.q0, Math.min(.34, f.q0 + gd * .012)); // 漏着没人管，口子越撕越大，水总会没过他；人站的那个舱先撕
    this.rover.step(dt); this.boat.step(dt); for (const m of this.men) m.draw(dt);
    const L_ = this.out, air = Math.min(1, ...L_.map(m => m.wet > 0 ? 1 - m.wet / this.hold : 1)); this.gauge.bar = air; this.gauge.low = L_.some(m => m.wet > 0); this.progress = clamp(this.men.reduce((a, m) => a + (m.safe ? 1 : Math.min(.8, m.crossed * .27)), 0) / 2);
    if (this.rackf) this.rackf.pri = G.sim.lv[this.rackf.k] > .45 || this.men[0].safe ? 30 : .001; // 还没泡水、前面的人还没走，架子不急
    if ((this.say_ -= gd) < 0 && G.sayT > 2 && !this.solo) this.warn(s);
    const first=this.men[0], pass=this.out.find(m=>m.going&&!m.safe);
    this.goal=this.ended?'两人都到了':this.solo?'拧开舱门手轮':first?.safe?'再接第二个人':'接人到右边';
    this.instruction='';
    if(this.ended || G.cur || this.solo || !first)return;
    if(this.pend)this.instruction='人过门就能关上';
    else if(pass)this.instruction=pass.mid?'人正在过门':'让橙色救生舱过去';
    else if(this.want()===1)this.instruction='关门，挡住漏进来的水';
    else if(this.want()===2)this.instruction=s.air>=RED?'开门换口气':'开门，放人过来';
    else if(!s.shut && this.out.some(m=>m.next&&!m.next.ok&&!m.waits))this.instruction='水退到黄线下，人就能过门';
    if(!first.safe&&!first.going&&first.k===ELEC&&s.shut&&this.men.length===1)
      this.instruction='开门能放人，也会放水';
  }
  // 收尾：退到能看清载人球里两个人的地方
  camera(Q) {
    const k = sm(0, 1, this.zoom); if (!k) return Q; const c = COMPS[CREW], B = G.hud.box.solid, top = 14, s = (G.h - top * 2) / 2 / (c.ri + .16), T = { at: [c.c[0], c.c[1]], x: G.w * .5, y: Math.min(G.h * .5, Math.max(G.h * .5 - 22, B[3].t - 5 - s * .83)), s }; /* 矮屏上往上让一点，两只胶囊不压在工具条底下 */ return { at: [lerp(Q.at[0], T.at[0], k), lerp(Q.at[1], T.at[1], k)], x: lerp(Q.x, T.x, k), y: lerp(Q.y, T.y, k), s: 1 / lerp(1 / Q.s, 1 / T.s, k) };
  }
  // 站着的舱水快没过他了，门再不换就输：正修着也要催。前面能走就叫开门；走不了（前面也灌着水，或者门卡死了），就叫关门，把水挡住
  urgent(w) {
    const s = G.sim, L_ = this.out.filter(m => m.state !== 'pin' && !m.going), go = this.out.some(m => m.state !== 'pin' && m.next && m.next.ok && (m.wet > 0 || s.lv[m.k] > LINE - .06));
    return w === 2 ? s.air > .82 || go : !go && L_.some(m => !(m.next && m.next.ok) && (m.wet > 0 || s.lv[m.k] > LINE - .10));
  }
  // 输了以后规则不走了，两只胶囊还接着画三秒：没撑住的那盏灯要看着它灭下去
  lose(why, text) { this.t0 = G.now; G.tween(this, 'ebb', 1, 3); return super.lose(why, text); }
  get ebb() { return 0; } set ebb(v) { const dt = clamp(G.now - this.t0, 0, .05); this.t0 = G.now; for (const m of this.men) m.draw(dt); }
  near(dt) { if (this.zin) this.zoom = Math.min(1, this.zoom + dt / 1.1); }
  closing(dt) { this.near(dt); this.rover.step(dt); for (const m of this.men) m.draw(dt); return false; }
  // 门放错了，喊一声
  warn(s) {
    for (const m of this.out) { if (m.going && m.t >= HELD) continue; /* 已经在门洞里了，不用喊 */ if (!(m.wet > .1) && !(s.lv[m.k] > SILL && G.sim.net[m.k] > .02)) continue; this.say_ = 5; if (s.shut && m.state !== 'pin' && !(m.stun > 0) && m.next && m.next.ok) { this.shout('水没过他了，开门！', 'panic', 2); G.cue = 2; } else if (m.state === 'pin') { if (s.shut) this.shout('他被压着，先开门！', 'panic', 2); else this.shout('先把架子挪开！', 'panic', () => m.state === 'pin' && !(this.rackf && G.hud.grip.t === this.rackf)); if (s.shut) G.cue = 2; } else if (s.shut || !(m.next && m.next.ok)) this.shout('救生舱要淹了，先堵漏！', 'panic', () => !m.safe && (m.wet > 0 || s.lv[m.k] > SILL)); return; } // 门开着、前面也通，等他走就行，不喊
  }
  // 该换门了没有：人站的舱自己在漏，就开着门放人；人一过门洞，别处还在灌水，就关
  want() {
    const s = G.sim, e = G.e, L_ = this.out; if (this.pend || this.ended || L_.every(m => m.going && m.to === CREW)) return 0; const big = k => k >= 0 && e.leak[k] > .05, any = [0, 1, 2, 3].some(k => big(k) && s.lv[k] > .12), can = m => m.state !== 'pin' && !m.waits && !!m.next && m.next.ok, trap = L_.some(m => !m.going && (big(m.k) && (m.state === 'pin' || can(m)) || m.k !== PUMP && s.lv[m.k] > LINE - .04 && Math.min(...s.lv.slice(0, 4)) < SILL)); // 他那舱的水已经深了，关着退不掉（泵舱自己抽得动，不算）
    const ready = L_.some(m => can(m) && !m.going && !(m.stun > 0)); // 有人站着就等开门：放他过去要紧，别处的水等他过了再挡
    if(this.solo)return this.wf&&!this.wf.done&&!s.shut&&this.later(this.wf)?1:0; // 手轮要来了，或者正拧着：门就关着
    if (s.shut) return s.air > .72 || trap || ready || !any && (L_.some(m => can(m) && !(m.stun > 0)) || s.shutT > 2 && (s.air > .3 || Math.max(...s.lv) > .3)) ? 2 : 0;
    return !trap && !ready && any && s.air < .5 && !L_.some(m => m.going && m.t < HELD) ? 1 : 0;
  }
  words(w) { return w === 1 ? '挡住水' : G.sim.air >= RED ? '要换气' : this.out.some(m => m.state !== 'pin' && !m.waits) ? '放他过去' : '抽水'; }

  *run() {
    const s = G.sim, H = G.hard; s.lv[ELEC] = .24; s.lv[GAS] = .72; s.lv[MOTOR] = .84; s.lv[PUMP] = .10; s.shut = true; G.m.door = 1; const a = this.man(0, ELEC); yield () => !G.hud.stuck; G.hud.hold(true); /* 上一局刚完，键还锁着，等它松开再合上 */ yield 1.1;
    // 一、门关着，人过不去。开门，等前面的水退到黄线下，他自己走
    this.shout('我在右边！开门接他。', 'alert', 2); G.cue = 2; yield () => !s.shut; yield () => a.going || a.k !== ELEC; this.tell('door');
    const f0 = G.add(new Flange(ELEC, true, { q0: .05, cause: '接口撕开了' })); A.burst(); yield .8; this.hint(IW);
    yield () => a.k === GAS; a.waits = true; yield () => !a.going; yield within(9, () => f0.done); yield .5; // 他在气舱里回头等同伴
    // 二、黑艇撞上来：气舱通载人球的门歪了，气舱裂开；后面那个人刚掉进来，救生舱就被倒下的架子压住。开门放前面的走，水也会漫到后面那个人那里
    yield* this.ram(V(COMPS[ELEC].c[0] - 2.5, 1.35, .05)); this.boat.tear(); this.jam.add(4); s.cut.add(4); this.bent = jammed(this.root, P(GAS, 1.30, .42, .42)); a.waits = false; a.stun = 1.4; const c = G.add(new Crack(GAS, false)), b = this.b = this.man(1, ELEC); this.pin(b); this.free = this.turn2 = false; const go1 = this.first(a); c.later = () => !this.free && (a.k !== GAS || a.going && a.t >= HELD || go1()); /* 他没过去、门没关上，还轮不到裂缝 */
    yield .5; yield* this.through(a); yield* this.block(); this.free = true;
    // 三、泵舱通载人球的门也卡住了，门缝在灌水。先拧开手轮，再开门
    if (!a.safe) {
      this.jam.add(5); const w = P(PUMP, .66, .10, .43); this.wh = wheel(this.root, w); A.buckle(); yield () => !a.going; yield within(H ? 9 : 13, () => c.done); // 先把裂缝堵完，一次一件
      if (s.air > .45) { if (s.shut) { this.shout('先开门换口气！', 'alert', 2); G.cue = 2; } yield within(H ? 3 : 5, () => !s.shut && s.air < .35); } else { this.calm = 1; yield .45; this.calm = 0; } G.fog.clear(); s.stale = .6; // 手轮要关着门拧：先换好气，再轮到它
      const f = this.wf = G.add(new Wheel(PUMP, w, this.wh, { q0: .12, pri: 20 })); A.burst(); if (!s.shut) yield* this.door1('门缝漏水，先关门！', f); yield () => f.t > .5; /* 圈亮了再喊 */ this.shout('门卡住了！拿扳手拧手轮！', 'panic', toFix(f)); G.hud.flash(IW, 'ask'); yield () => f.done; s.stale = 1; this.jam.delete(5); A.door(false); if (s.shut) { yield .3; this.shout('拧开了！现在开门！', 'alert', 2); G.cue = 2; }
    }
    yield () => a.safe; this.shout('第一个上来了！', 'joy'); s.stale = STALE; yield 1.2; this.turn2 = true; // 轮到架子：门开着抽气舱里的水，正好抬架子
    if (this.rackf) { this.shout('架子压着人，先顶起来！', 'alert', toFix(this.rackf)); G.hud.flash(PU, 'ask'); } yield within(H ? 8 : 13, () => b.state !== 'pin'); yield within(2.1, () => s.lv[GAS] < .30 && clear());
    // 四、又撞一下，专挑后面那个人在的舱。还压着，就先抬架子；已经出来了，就是脚下裂开
    yield* this.ram(V(COMPS[ELEC].c[0] - 1.5, COMPS[ELEC].c[1], .05)); if (b.state === 'pin') { const e = G.add(new Flange(ELEC, false, { q0: .10 })); e.later = () => b.state === 'pin'; yield .4; this.shout('他被压着，先抬架子！', 'panic', toFix(this.rackf)); G.hud.flash(PU, 'ask'); yield () => b.state !== 'pin'; b.waits = false; yield .3; if (s.shut) { this.shout('能走了，开门！', 'alert', 2); G.cue = 2; } } else { b.waits = false; yield* this.under(b); }
    // 五、他进了下一个舱，前面的泵舱先漏了：关门、修好、抽下去，再放他走。多一个人喘气，吸收罐也提前用满，关不久
    yield () => b.k !== ELEC; b.waits = true; yield () => !b.going; yield within(H ? 5 : 7, () => clear()); const f = G.add(new Flange(PUMP, true, { q0: .12, cause: '船撞到沟沿' })); s.lv[PUMP] = Math.max(s.lv[PUMP], .56); A.burst(); G.jolt(8); yield .4; if (!s.shut) yield* this.door1('泵舱在漏，先关门！', f); this.shout('拧紧泵舱的接头，他才能走！', 'panic', toFix(f)); yield () => f.done; b.waits = false; if (s.shut) { yield .3; this.shout('开门抽水，他就能走了！', 'alert', 2); G.cue = 2; yield within(5, () => !s.shut); } const can = G.add(new Can());
    // 六、最后一道门，脚下又裂了
    yield () => b.k === PUMP; b.waits = true; yield () => !b.going; yield within(H ? 1 : 4, () => can.done); b.waits = false; yield* this.under(b); yield () => b.safe; yield* this.end();
  }
  pin(m) { m.state = 'pin'; const p = P(m.k, -.22, -.56, .445), n = rack(this.root, p); n.rotation.z = -.16; const f = this.rackf = G.add(new Rack(m.k, p, n)), gone = f.gone.bind(f); f.later = () => !this.turn2 && G.sim.lv[f.k] < LINE; f.gone = () => { gone(); m.state = 'wait'; m.rest = .5; m.pace = 1.18; this.rackf = null; m.waits = true; /* 什么时候走由流程说：前面的人先走，漏口也先堵上 */ }; A.buckle(); }
  *under(m) { A.bang(3); G.jolt(8); m.stun = 1.05; const c = G.add(new Crack(m.k, m.k !== PUMP)), k = m.k, go = this.first(m); let free = false; c.later = () => !free && (m.k !== k || m.going && m.t >= HELD || go()); yield .4; yield* this.through(m); yield* this.block(); free = m.to !== CREW && m.k !== CREW; }
  *ram(p) { let hit = false; A.ping(1); this.rover.ram(p, () => { hit = true; G.jolt(14); G.flash = .3; A.bang(1); A.buckle(); G.fx.shards(V(p.x, p.y, .4), 20); G.fx.bubbles(V(p.x, p.y, .5), 16, 6, -1); }); yield () => hit; }
  *end() { this.ended = 1; yield .4; G.cancel(); for (const f of G.faults) if (!f.done) f.done = f.dead = true; /* 人都到了，剩下的漏口不修了，镜头让给他们 */ G.go('all', .6); yield .3; for (const m of this.men) m.joy = 1; this.zin = 1; yield () => this.zoom >= 1; this.shout('都上来了！你们说，海沟里有根管子？', 'joy'); yield 1.4; G.win(); }
  mark() { const t = Math.max(0, Math.min(...this.men.map(m => m.tight))); return { v: t / this.hold, note: t >= this.hold - .05 ? '没人呛水' : `最险还能撑 ${t.toFixed(1)} 秒`, miss: '别让水没过人' }; }

  // 头顶的三角、脚边的箭头：能走是黄的，门关着是白的，前面水深是红的
  paint(p) {
    const g = p.g, near = !!G.cur; for (const m of this.out) {
      const w = m.wet > 0, t = G.scr(m.top()), y = t.y - (w ? 24 : 17) - 3 * Math.sin(G.now * 5 + m.i), c = w ? STOP : GO; if (near && G.near > .5 || this.zin) continue;
      g.beginPath(); g.moveTo(t.x - 10, y - 13); g.lineTo(t.x + 10, y - 13); g.lineTo(t.x, y + 2); g.closePath(); g.fillStyle = 'rgba(10,16,15,.85)'; g.lineWidth = 6; g.strokeStyle = 'rgba(10,16,15,.85)'; g.lineJoin = 'round'; g.stroke(); g.fillStyle = c; g.fill();
      if (w) { p.arc(t.x, y - 7, 19, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(1 - m.wet / this.hold)); p.ink(5, STOP); }
      if (m.going || m.stun > 0 || m.state === 'pin' || m.waits || !m.next) continue; const [e, f] = m.gate(), a = G.scr(e), b = G.scr(f), ok = m.next.ok, shut = G.sim.shut, col = !ok ? STOP : shut ? WAITS : GO, dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, X = dx / l, Y = dy / l, k0 = ok && !shut ? G.now * 2 % 1 : .5;
      for (let i = 0; i < 3; i++) { const k = l * (i + k0) / 3, x = a.x + X * k, z = a.y + Y * k; g.beginPath(); g.moveTo(x - X * 5 - Y * 8, z - Y * 5 + X * 8); g.lineTo(x + X * 5, z + Y * 5); g.lineTo(x - X * 5 + Y * 8, z - Y * 5 - X * 8); p.ink(4.5, col); }
      if (!ok || shut) { const x = b.x, z = b.y; g.beginPath(); g.moveTo(x - Y * 15, z + X * 15); g.lineTo(x + Y * 15, z - X * 15); p.ink(5.5, col); }
    }
  }
  mini(g) { for (const m of this.men) { const c = COMPS[m.k].c, x = MX(c[0]) + (m.i ? 5 : -5), y = MY(c[1]) + 3; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fillStyle = m.wet > 0 && Math.sin(G.now * 14) > 0 ? '#fff' : m.wet > 0 ? STOP : GO; g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#10181a'; g.stroke(); } }
}
