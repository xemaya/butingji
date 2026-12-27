// 第一场，放人过来。开着门，人自己往载人球走；水也跟着走。裂在人脚下：先放人，再关门
import { V, clamp, lerp, rnd, sm } from '../kit.js';
import { S as A } from './audio.js';
import L from './layout.js';
import { ELEC, GAS, MOTOR, PUMP, CREW, SILL, LINE, RED } from './sim.js';
import { G, P, COMPS } from './game.js';
import { Flange, Crack, Wheel, Rack, Can } from './faults.js';
import { IW, PU } from './tools.js';
import { Story, clear, within, toFix } from './story.js';
import { Walker, HELD } from './people.js';
import { Rover, Dinghy, jammed, wheel, rack, ladder } from './sea.js';

const HOLD = [4, 3], STALE = 1.3; // 水没过头顶能撑几秒，标准和严苛；救上来两个人以后闷得快几成
const MX = x => 7 + (x + 4.22) * 12, MY = y => 39 - y * 12.4; // 和界面右上角小图同一套换算
const GO = '#ffe14d', STOP = '#ff4b2b', WAITS = '#f4efdc';

export class Rescue extends Story {
  constructor() {
    super({ id: 'e1', goal: '把两个人送进载人球' }); this.jam = new Set(); this.men = []; this.hold = HOLD[+G.hard]; this.pend = false; this.say_ = 0; this.zoom = 0; for (const x of [-.18, .18]) ladder(this.root, V((x < 0 ? -3 : -.3) + x, 0, .56));
    this.rover = new Rover(this.root); this.boat = new Dinghy(this.root, V(COMPS[ELEC].c[0] - 1.98, COMPS[ELEC].c[1], .05)); this.gauge = { v: 0, name: '已救', unit: '/ 2 人', bar: 1, low: false };
  }
  man(i, k) { const m = new Walker(i, k, this.root); this.men.push(m); return m; }
  yet(m) { const k = m.k; return () => m.k === k && !m.going && !m.safe && G.asks !== 1; } // 叫放人的话：他一动身就收掉
  get out() { return this.men.filter(m => !m.safe); }
  // 门洞里有人：等他过完再合上
  door(on) { if (!on) { this.pend = false; return false; } if (!this.men.some(m => m.mid)) return false; this.pend = true; A.click(.8); return true; }
  step(gd, dt) {
    this.near(dt); const s = G.sim; if (this.pend && !this.men.some(m => m.mid)) { this.pend = false; if (G.hud.held && s.set(true)) { A.door(true); G.shake = Math.max(G.shake, 3); G.plan = null; } }
    for (const m of this.men) { const ev = m.step(gd, this.jam, this.hold); m.ev = ev || m.ev; if (ev === 'safe') { A.door(false); G.fx.pop(m.top(), 1.4, [1.6, 2.2, 1.2]); this.gauge.v++; } if (ev === 'lost') { this.lose('lost', '人没救出来'); return; } }
    for (const f of G.faults) if (!f.done && f.flow && G.hud.grip.t !== f && this.out.length && (f.old = (f.old || 0) + gd) > (this.out.some(m => m.k === f.k) ? 15 : 25)) f.q0 = Math.max(f.q0, Math.min(.34, f.q0 + gd * .012)); // 漏着没人管，口子越撕越大，水总会没过他；人站的那个舱先撕
    this.rover.step(dt); this.boat.step(dt); for (const m of this.men) m.draw(dt);
    const L_ = this.out, air = Math.min(1, ...L_.map(m => m.wet > 0 ? 1 - m.wet / this.hold : 1)); this.gauge.bar = air; this.gauge.low = L_.some(m => m.wet > 0); this.progress = clamp(this.men.reduce((a, m) => a + (m.safe ? 1 : Math.min(.8, m.crossed * .27)), 0) / 2);
    if (this.rackf) this.rackf.pri = G.sim.lv[this.rackf.k] > .45 || this.men[0].safe ? 30 : .001; // 还没泡水、前面的人还没走，架子不急
    if ((this.say_ -= gd) < 0 && G.sayT > 2) this.warn(s);
  }
  // 收尾：退到能看清载人球里两个人的地方
  camera(Q) {
    const k = sm(0, 1, this.zoom); if (!k) return Q; const c = COMPS[CREW], B = G.hud.box.solid, top = 14, s = (G.h - top * 2) / 2 / (c.ri + .16), T = { at: [c.c[0], c.c[1]], x: G.w * .5, y: G.h * .5, s }; return { at: [lerp(Q.at[0], T.at[0], k), lerp(Q.at[1], T.at[1], k)], x: lerp(Q.x, T.x, k), y: lerp(Q.y, T.y, k), s: 1 / lerp(1 / Q.s, 1 / T.s, k) };
  }
  // 站着的舱水快没过他了，门再不换就输：正修着也要催。前面能走就叫开门；走不了（前面也灌着水，或者门卡死了），就叫关门，把水挡住
  urgent(w) {
    const s = G.sim, L_ = this.out.filter(m => m.state !== 'pin' && !m.going), go = this.out.some(m => m.state !== 'pin' && m.next && m.next.ok && (m.wet > 0 || s.lv[m.k] > LINE - .06));
    return w === 2 ? s.air > .90 || go : !go && L_.some(m => !(m.next && m.next.ok) && (m.wet > 0 || s.lv[m.k] > LINE - .10));
  }
  over_(dt) { for (const m of this.men) m.draw(dt); }
  near(dt) { if (this.zin) { this.zoom = Math.min(1, this.zoom + dt / 1.1); for (const m of this.men) m.fig.big = this.zoom; } }
  closing(dt) { this.near(dt); this.rover.step(dt); for (const m of this.men) m.draw(dt); return false; }
  // 门放错了，喊一声
  warn(s) {
    for (const m of this.out) { if (!(m.wet > .1) && !(s.lv[m.k] > SILL && G.sim.net[m.k] > .02)) continue; this.say_ = 5; if (s.shut && m.state !== 'pin' && !(m.stun > 0) && m.next && m.next.ok) { this.shout('水没过他了，开门！', 'panic', 2); G.cue = 2; } else if (m.state === 'pin') { if (s.shut) this.shout('他被压着，先开门！', 'panic', 2); else this.shout('先把架子挪开！', 'panic', () => m.state === 'pin' && !(this.rackf && G.hud.grip.t === this.rackf)); if (s.shut) G.cue = 2; } else this.shout('他憋不住了，快！', 'panic', () => !m.safe && (m.wet > 0 || s.lv[m.k] > SILL)); return; }
  }
  // 该换门了没有：人站的舱自己在漏，就开着门放人；人一过门洞，别处还在灌水，就关
  want() {
    if (this.ended) return 0; const s = G.sim, e = G.e, L_ = this.out, big = k => k >= 0 && e.leak[k] > .05, any = [0, 1, 2, 3].some(k => big(k) && s.lv[k] > .12), can = m => m.state !== 'pin' && !m.waits && !!m.next && m.next.ok, trap = L_.some(m => !m.going && (big(m.k) && (m.state === 'pin' || can(m)) || m.k !== PUMP && s.lv[m.k] > LINE - .04 && Math.min(...s.lv.slice(0, 4)) < SILL)); // 他那舱的水已经深了，关着退不掉（泵舱自己抽得动，不算）
    if (s.shut) return s.air > .72 || trap || !any && (L_.some(m => can(m) && !(m.stun > 0)) || s.shutT > 2 && (s.air > .3 || Math.max(...s.lv) > .3)) ? 2 : 0;
    return !trap && any && s.air < .5 && !L_.some(m => m.going && m.t < HELD) ? 1 : 0;
  }
  words(w) { return w === 1 ? '挡住水' : G.sim.air >= RED ? '要换气' : this.out.some(m => m.state !== 'pin' && !m.waits) ? '放他过去' : '抽水'; }

  *run() {
    const s = G.sim, H = G.hard; s.lv[ELEC] = .24; s.lv[GAS] = .72; s.lv[MOTOR] = .84; s.lv[PUMP] = .10; s.shut = true; G.m.door = 1; const a = this.man(0, ELEC); yield () => !G.hud.stuck; G.hud.hold(true); /* 上一局刚完，键还锁着，等它松开再合上 */ yield 1.1;
    // 一、门关着，人过不去。开门，等前面的水退到黄线下，他自己走
    this.shout('开门，放他过来！', 'alert', 2); G.cue = 2; yield () => !s.shut; yield () => a.going || a.k !== ELEC; this.tell('door');
    const f0 = G.add(new Flange(ELEC, true, { q0: .05, cause: '接口撕开了' })); A.burst(); yield .8; this.hint(IW);
    yield () => a.k === GAS; a.waits = true; yield () => !a.going; yield within(9, () => f0.done); yield .5; // 他在气舱里回头等同伴
    // 二、黑艇撞上来：气舱通载人球的门歪了，气舱裂开；后面那个人刚掉进来，就被倒下的架子压住腿。开门放前面的走，水也会漫到后面那个人那里
    yield* this.ram(V(COMPS[ELEC].c[0] - 2.5, 1.35, .05)); this.boat.tear(); this.jam.add(4); s.cut.add(4); this.bent = jammed(this.root, P(GAS, 1.30, .42, .42)); a.waits = false; a.stun = 1.9; const c = G.add(new Crack(GAS, false)), b = this.b = this.man(1, ELEC); this.pin(b);
    yield .5; this.shout('他脚下裂了，先放人！', 'panic', this.yet(a)); if (s.shut) G.cue = 2; yield () => a.k === PUMP && !a.going || a.safe;
    // 三、泵舱通载人球的门也卡住了，门缝在灌水。先拧开手轮，再开门
    if (!a.safe) { this.jam.add(5); const w = P(PUMP, .66, .10, .43); this.wh = wheel(this.root, w); const f = G.add(new Wheel(PUMP, w, this.wh, { q0: .12, pri: 20 })); A.buckle(); if (s.shut) this.shout('舱门卡住了，拧手轮！', 'panic', toFix(f)); else this.shout('关门挡水，拧手轮！', 'panic', 1); if (!s.shut) G.cue = 1; yield () => f.done; this.jam.delete(5); A.door(false); if (s.shut) { yield .3; this.shout('手轮开了，放他过来！', 'alert', 2); G.cue = 2; } }
    yield () => a.safe; this.shout('到了一个！', 'joy'); s.stale = 1.15; yield 1.4; yield within(H ? 5 : 10, () => c.done && clear());
    // 四、又撞一下，专挑后面那个人在的舱。还压着，就先抬架子；已经出来了，就是脚下裂开
    yield* this.ram(V(COMPS[ELEC].c[0] - 1.5, COMPS[ELEC].c[1], .05)); if (b.state === 'pin') { G.add(new Flange(ELEC, false, { q0: .10 })); yield .4; this.shout('腿压住了，先抬架子！', 'panic', toFix(this.rackf)); G.hud.flash(PU, 'ask'); yield () => b.state !== 'pin'; b.waits = false; } else { b.waits = false; yield* this.under(b); }
    // 五、他进了下一个舱，前面的泵舱先漏了：关门、修好、抽下去，再放他走。多一个人喘气，吸收罐也提前用满，关不久
    yield () => b.k !== ELEC; b.waits = true; yield () => !b.going; yield within(H ? 5 : 7, () => clear()); const f = G.add(new Flange(PUMP, true, { q0: .12, cause: '船撞到沟沿' })); s.lv[PUMP] = Math.max(s.lv[PUMP], .56); A.burst(); G.jolt(8); yield .4; if (s.shut) this.shout('前面漏了，先修好！', 'panic', toFix(f)); else { this.shout('前面漏了，关门先修！', 'panic', 1); G.cue = 1; } yield 1.2; const can = G.add(new Can()); yield () => f.done; b.waits = false; if (s.shut) { yield .3; this.shout('开门，抽下去他就走！', 'alert', 2); G.cue = 2; }
    // 六、最后一道门，脚下又裂了
    yield () => b.k === PUMP; b.waits = true; yield () => !b.going; yield within(H ? 1 : 4, () => can.done); b.waits = false; yield* this.under(b); yield () => b.safe; yield* this.end();
  }
  pin(m) { m.state = 'pin'; m.fig.lie = 1; const p = m.home(m.k).add(V(-.42, .20, .03)), n = rack(this.root, p); n.rotation.z = -.16; const f = this.rackf = G.add(new Rack(m.k, p, n)), gone = f.gone.bind(f); f.gone = () => { gone(); m.state = 'wait'; m.rest = .5; m.pace = 1.35; this.rackf = null; if (this.men[0].safe) { this.shout(G.sim.shut ? '能走了，开门！' : '能走了，快过来！', 'alert', G.sim.shut ? 2 : this.yet(m)); if (G.sim.shut) G.cue = 2; } else m.waits = true; /* 前面的人先走 */ }; A.buckle(); }
  *under(m) { A.bang(3); G.jolt(8); m.stun = 1.9; G.add(new Crack(m.k, m.k !== PUMP)); yield .4; this.shout('他脚下又裂了，先放人！', 'panic', this.yet(m)); if (G.sim.shut) G.cue = 2; }
  *ram(p) { let hit = false; A.ping(1); this.rover.ram(p, () => { hit = true; G.jolt(14); G.flash = .3; A.bang(1); A.buckle(); G.fx.shards(V(p.x, p.y, .4), 20); G.fx.bubbles(V(p.x, p.y, .5), 16, 6, -1); }); yield () => hit; }
  *end() { this.ended = 1; yield .4; G.cancel(); for (const f of G.faults) if (!f.done) f.done = f.dead = true; /* 人都到了，剩下的漏口不修了，镜头让给他们 */ G.go('all', .6); yield .3; for (const m of this.men) m.joy = 1; this.zin = 1; yield () => this.zoom >= 1; this.shout('都在，走！', 'joy'); yield .9; G.win(); }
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
