// 会走的船：四场共用。左手只有两档，推进、悬停；船沿着一条路走，走多远看船况
// 右上角画的就是这条路：船头前面那截实线，是照现在的船况一直推、水涨到红线之前还能走多远。修好漏口，实线当场伸长
import { V, clamp, damp, rnd } from '../kit.js';
import { S as A } from './audio.js';
import { LINE, CREW, TUNE } from './sim.js';
import { G, COMPS, P, NAME } from './game.js';
import { Fault } from '../chain.js';
import { PU } from './tools.js';
import { Story } from './story.js';

export const V0 = 7.5, M = .5;          // 全速每秒几米；一米在画面里是几个单位
export const MW = 160, MH = 72;         // 右上角小图多大
export const LINE_ = '#7df0c4', STOP_ = '#ff5a3a', ROCK_ = '#93a7a3', WARN_ = '#ffcf5a';
const PROP = V(-5.15, -.05, .25), X0 = 26, LANE = 43, SHIP = '#f3b61f', NUM = '700 11px "B612","Noto Sans SC",sans-serif', noise = x => Math.sin(x * .31) * .5 + Math.sin(x * .83 + 1.7) * .3 + Math.sin(x * 2.1 + .6) * .2;

// 停着等的时候，积水多的那个舱可以拿气压枪再抽一管：早点抽干，早点能走。不抽也行，泵自己在抽
class Draw extends Fault {
  constructor(k) { const c = COMPS[k], v = G.sim.lv[k]; super({ k, label: NAME[k] + '积水', cause: '还没抽干', w: .5, pri: -1, pos: P(k, -.28, (2 * v - 1) * c.ri - .12, .30), steps: [{ k: PU, m: 'pump', dir: 1, oil: 'new', h: '往回拉，抽水' }] }); } fx() { }
  get calm() { return true; } on(d) { const v = G.sim.lv; if (d > 0) v[this.k] = Math.max(0, v[this.k] - .24 * d); }
}
export class Voyage extends Story {
  constructor(o) { super(o); Object.assign(this, { x: 0, v: 0, cur: 0, gear: 1, len: o.len || 120, stops: [], wet: 0, cap: 1e9, ahead: 78 }); G.sim.on = false; G.fx.v.sx = 0; } // cur 水流把船推多快，米/秒，往前为正；cap 前面顶着东西，最远走到哪
  drop() { G.fx.v.sx = 0; super.drop(); }
  // ---- 左手 ----
  act() { return this.cine ? null : { v: clamp(G.sim.danger), line: null, on: G.sim.on, want: false, advice: '' }; } // 头像那一圈就是离红线还有多远
  // 停了又推、推了又停，桨在自己搅的水里空转，推不动船。隔开两秒再换，一点事没有
  thrust(on) { const s = G.sim; if (!s.set(on)) return; const t = G.now - (this.swap ?? -9); this.swap = G.now; if (on && t < 1.7) { s.choke = Math.min(1, s.choke + (this.froth ?? TUNE.choke)); if (s.choke > .6 && !(G.now - (this.spun ?? -9) < 5)) { this.spun = G.now; A.slip(); G.fx.bubbles(PROP, 16, 3, 1); G.note('桨在空转', PROP, 0); } } A.screw(on); G.shake = Math.max(G.shake, on ? 3 : 1.5); this.tell(on ? 'go' : 'stop'); this.switched?.(on); }
  // ---- 走 ----
  get top() { return V0 * this.gear * G.sim.motorEff; }
  reach(e = G.e) { const s = G.sim, t = s.left(e); return t <= 0 ? 0 : clamp(this.top * t - (this.top - Math.max(0, this.v)) * .8, 0, 400); }
  move(gd) {
    const s = G.sim; this.v += (s.push * this.top - this.v) * (1 - Math.exp(-gd * 2.6)); if (s.still > 0) return; this.x += (this.v + this.cur) * gd; if (this.x > this.cap) { this.x = this.cap; this.v = Math.min(this.v, .4); } if (this.x < 0) this.x = 0;
    G.fx.v.sx = this.x * M; G.fx.v.sway = this.cur;
  }
  under(x = this.x) { return this.stops.find(q => x >= q.a && x <= q.b) || null; } // 在哪块石头底下
  next(x = this.x) { return this.stops.find(q => q.b > x + 1 && x < q.a) || null; }
  step(gd, dt) {
    this.move(gd); this.bilge(gd); this.wear(gd); const s = G.sim, on = s.flooding; this.tilt = damp(this.tilt, this.lean ? this.lean() : .022 * s.push, 3, gd);
    if (on && !this.wet) { this.wet = 1; A.flood(); G.jolt(8); this.shout('水过红线，灌进载人球了！', 'panic', () => G.sim.flooding && !G.hud.grip.touch); } if (!on && s.lv[CREW] < .05) this.wet = 0;
    if (s.push > .3) for (let i = Math.floor(gd * 34 * s.push + Math.random()); i--;) G.fx.wake(PROP, s.push * s.motorEff);
  }
  // 教左手那个键：头一回，手空着才说；照做了马上放行
  teach(dt) {
    const s = G.sim, H = G.hud, free = !G.hard && !G.cur && !H.grip.t && !H.grip.touch && !H.les && !this.cine && !H.calling; if (!free) { this.lull = 0; return; } const go = (text, target, k) => { this.tell(k); H.lesson({ text, target, done: () => { H.les = null; return false; }, after: '' }); };
    this.lull = s.on ? 0 : (this.lull || 0) + dt; if (!this.told('go') && !s.on && this.lull > 4 && this.reach() > 30) go('点一下，往前推。绿线是还能推多远', true, 'go'); else if (!this.told('stop') && s.on && this.reach() < 14 && !s.flooding) go('水快到红线了。点悬停，泵才抽水', false, 'stop');
  }
  bilge(gd) {
    const s = G.sim, f = this.draw_, idle = !this.cine && !this.phase && !s.on && s.push < .1 && this.going; if (f && !f.done) { if (G.cur !== f && (!idle || s.lv[f.k] < .06)) { f.done = f.dead = true; this.draw_ = null; } return; } if (f) { this.draw_ = null; this.drew = (this.drew || 0) + 1; }
    if (!idle) { this.dull = 0; if (s.push > .8) this.drew = 0; return; } let k = 0; for (let i = 1; i < 4; i++) if (s.lv[i] > s.lv[k]) k = i; const wait = !G.cur && !G.hud.grip.t && !G.shown_().length && s.lv[k] > .11 && (this.drew || 0) < 2; this.dull = wait ? (this.dull || 0) + gd : 0; if (this.dull > .9) { this.dull = 0; this.draw_ = G.add(new Draw(k)); this.draw_.t = 1; }
  }
  // 漏口晾着不管，一边推一边被水流撕大：头几秒没事，往后每秒大几成、最多几倍、停着时算几成的时间
  wear(gd) {
    if (this.cine) return; const [w, up, max, calm] = this.worn || [12, .07, 2, .25]; for (const f of G.faults) { if (f.done || !f.flow || !(f.k >= 0 && f.k < 4) || G.cur === f || f.dry) continue; f.old = (f.old || 0) + gd * (calm + (1 - calm) * G.sim.push); if (f.old < w) continue; f.big ??= f.q0; f.q0 = Math.min(Math.max(f.q0, f.big * max), f.q0 * (1 + up * gd)); if (f.old > w + 3 && !f.cry) { f.cry = 1; A.buckle(); G.note('漏口撕大了', f.hole(), 1); } }
  }
  judge() { if (G.sim.lv[CREW] >= LINE) return this.lose('crew', '水灌满了载人球', this.drownHelp || '船头前的绿线，是现在还能推多远。推到头之前停下来，把漏口堵上。'); return false; }
  gone() { return Math.max(0, this.len - this.x); }

  // ---- 舱窗上的红线：水快到了才画。载人球进了水，也画 ----
  paint(p) {
    if (this.zin > .3 || G.near > .5 && !(G.cur?.k >= 0)) return; const s = G.sim, g = p.g;
    for (let k = 0; k < 5; k++) { const lv = s.lv[k]; if (lv < (k === CREW ? .04 : .28)) continue; const c = COMPS[k], dy = c.ri * (2 * LINE - 1), w = Math.sqrt(c.ri ** 2 - dy * dy) * .97, y = c.c[1] + dy, a = G.scr(V(c.c[0] - w, y, .47)), b = G.scr(V(c.c[0] + w, y, .47)), hot = lv > LINE * .8; g.save(); g.setLineDash(hot ? [] : [7, 6]); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); p.ink(hot ? 3 : 2, STOP_, hot ? .75 + .25 * Math.sin(G.now * 9) : .7); g.restore(); }
  }

  // ---- 右上角的侧视图 ----
  px(x) { return X0 + (x - this.x) * (MW - X0 - 8) / this.ahead; }
  mini(g) {
    const W = MW, H = MH, px = x => this.px(x), t = G.now; g.save(); g.fillStyle = 'rgba(9,18,20,.80)'; g.beginPath(); g.roundRect(0, 0, W, H, 7); g.fill(); g.beginPath(); g.roundRect(0, 0, W, H, 7); g.clip(); this.under_?.(g, px);
    // 沟底
    g.beginPath(); g.moveTo(0, H); for (let i = 0; i <= W; i += 4) g.lineTo(i, H - 8 - 3 * noise(this.x + (i - X0) * this.ahead / (W - X0 - 8))); g.lineTo(W, H); g.closePath(); g.fillStyle = '#3c4f4e'; g.fill();
    for (const q of this.stops) if (px(q.b) > -4 && px(q.a) < W + 4) this.shelter(g, px(q.a - (q.pad || 0)), px(q.b + (q.pad || 0)), q); // pad：船身有多长，整条船画在檐下才算躲进去
    this.far_?.(g, px); this.bar(g, px); this.boat(g); this.near_?.(g, px);
    const n = this.stops.find(q => q.a > this.x + 1.5 && px(q.a) < W - 12); if (n) label(g, Math.round(n.a - this.x) + '米', clamp((px(n.a) + Math.min(W, px(n.b))) / 2, 18, W - 20), 9, '#f0eee0'); g.restore();
  }
  shelter(g, a, b, q) { const y = q.y ?? 27; g.fillStyle = 'rgba(160,190,186,.13)'; g.fillRect(a, y, b - a, MH - y - 7); g.beginPath(); g.moveTo(a - 5, 15); g.lineTo(b + 5, 15); g.lineTo(b + 2, y - 3); g.lineTo((a + b) / 2 + 2, y + 1); g.lineTo(a, y - 2); g.closePath(); g.fillStyle = q.gone ? '#5b6765' : ROCK_; g.fill(); }
  // 实线：还能推多远。画不下就用箭头收尾
  bar(g, px) {
    const r = this.r_ = damp(this.r_ ?? this.reach(), this.reach(), 14, 1 / 60), a = X0, b = px(this.x + r), over = b > MW - 7, e = Math.min(b, MW - 7), low = r < 9, c = low ? STOP_ : LINE_; g.lineCap = 'butt';
    if (r > .6) { g.beginPath(); g.moveTo(Math.min(a + 8, e), LANE); g.lineTo(e, LANE); g.strokeStyle = 'rgba(6,14,14,.9)'; g.lineWidth = 8; g.stroke(); g.strokeStyle = c; g.lineWidth = 4.5; g.stroke(); }
    if (over) { g.beginPath(); g.moveTo(e - 2, LANE - 6); g.lineTo(e + 5, LANE); g.lineTo(e - 2, LANE + 6); g.fillStyle = c; g.fill(); return; }
    g.fillStyle = STOP_; g.fillRect(e - 1, LANE - 7, 3, 14); if (r > .6) label(g, Math.round(r) + '米', clamp(e, 20, MW - 20), LANE + 15, c); else if (Math.sin(G.now * 9) > -.3) label(g, '水过线了', 54, LANE + 15, STOP_);
  }
  boat(g) { const y = LANE, r = G.sim.push; g.save(); g.translate(X0, y); g.rotate(-this.tilt * 1.6); g.fillStyle = '#0b1414'; g.beginPath(); g.ellipse(0, 0, 12.5, 7.5, 0, 0, 7); g.fill(); g.fillStyle = SHIP; g.beginPath(); g.ellipse(0, 0, 10.5, 5.5, 0, 0, 7); g.fill(); g.fillRect(-5, -9, 6, 5); g.fillStyle = '#cfeef0'; g.beginPath(); g.arc(5, 0, 3, 0, 7); g.fill(); if (r > .1) { g.strokeStyle = '#cfeef0'; g.lineWidth = 1.6; for (let i = 0; i < 3; i++) { const x = -13 - ((G.now * 22 + i * 4) % 11); g.globalAlpha = r * (1 - (-13 - x) / 12); g.beginPath(); g.moveTo(x, -3 + i * 3); g.lineTo(x - 4, -3 + i * 3); g.stroke(); } } g.restore(); }
}
export function label(g, s, x, y, c) { g.font = NUM; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = 'rgba(6,12,12,.9)'; g.lineJoin = 'round'; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); }
