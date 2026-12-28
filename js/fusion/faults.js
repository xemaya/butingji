// 被撬偏的磁靴。抓钳夹住黄把手，顺着轨道拉回座里
// 光离得够远就拉得动；光贴着它，就顶死在那里。点「稳环」，光一退开它自己接着走
// 手指拖到哪，磁靴就到哪，只晚半拍。抬手也不停在半路：钳子还夹着，会走完手指划过的那一段
import { clamp } from '../kit.js';
import { Fault, qt } from '../chain.js';
import { GR } from '../gear.js';
import { OFF, SIDE, angle, frame, polar } from './layout.js';
import { NEAR } from './sim.js';
import { G } from './game.js';
import { S as A } from './audio.js';
export const NAME = ['右边', '右后', '正后', '左后', '左边', '左前', '正前', '右前'];
export class Shoe extends Fault {
  constructor(i, o = {}) {
    super({ i, side: SIDE[i], sk: 1, label: NAME[i] + '磁靴歪了', steps: [{ k: GR, m: 'fit', h: '拖进圆圈', t: [3.2, 6, 11] }], fix: 4, w: 1.2, ...o }); this.fr = frame(i); this.home = this.fr.o.clone().addScaledVector(this.fr.n, .035).setY(.555);
  }
  get free() { return this.gap >= NEAR && !G.sim.rough; } get gap() { return G.sim.gapOf(this.i); } get ang() { return this.fr.a; }
  hole() { return this.home.clone(); } a() { return this.home.clone().addScaledVector(this.fr.t, this.sk * OFF * this.side); } get off() { return this.fr.t.clone().multiplyScalar(this.sk * OFF * this.side); }
  born() { this.bump = G.sim.open(this.i, this.cm, this.g, this.keep); G.body.slide(this.i, 1); A.clang(.8); G.fx.spark(this.a(), 26, 3.2, [6, 3, 1.2]); G.kickCam = 1; }
  // 顺着轨道的那一份：手指往座的方向走了多少像素，占全程几成
  along(x, y) { const h = G.scr(this.hole()), e = G.scr(this.hole().addScaledVector(this.fr.t, OFF * this.side)), dx = e.x - h.x, dy = e.y - h.y; return ((x - h.x) * dx + (y - h.y) * dy) / (dx * dx + dy * dy); }
  down(x, y) { this.touched = 1; this.idle = 0; this.hd = true; this.x0 = this.along(x, y); this.o0 = this.to = Math.min(this.sk, this.to ?? 1); A.grab(); }
  move(x, y) { this.idle = 0; this.to = clamp(this.o0 + this.along(x, y) - this.x0, 0, 1); }
  up() { this.hd = false; if (this.to < .14) this.to = 0; }
  // 剩一点点就自己吸进座里，不用再补一下
  upd(dt) {
    super.upd(dt); if (this.done) return; if (G.hud.grip.t !== this && !this.snap) this.to = this.sk; if (this.sk < .12 && this.to < .12) this.snap = 1; const d = this.snap ? this.sk : this.sk - (this.to ?? 1); this.bump.busy = d > .004 ? 1 : 0; if (d <= .004) { this.strain = 0; return; }
    if (this.snap) { this.set(Math.max(0, this.sk - dt * .9)); if (this.sk <= .015) { this.snap = 0; this.seat(); } return; }
    // 顶死：手不脱开，只是拉不动，抖一下、写一遍为什么。光退开了就接着走
    if (!this.free) { if (!this.hd) return; const t = this.strain = (this.strain || 0) + dt; G.shake = Math.max(G.shake, .55); if (t > .2 && !(this.told > G.now)) { this.told = G.now + 2.6; this.bad += .15; A.slip(); G.hud.buzz([24, 30, 24]); G.fx.spark(this.a(), 10, 2.2); G.note(G.sim.rough ? '光在晃' : '顶住了', this.a(), 1); G.jam(this); } return; }
    this.strain = 0; const v = (.45 + 1.7 * d) * clamp((this.gap - NEAR) / 3 + .5, .5, 1); this.set(this.sk - Math.min(d, v * dt)); if (this.sk <= .015) this.seat();
  }
  hold() { }
  set(k) { const a = Math.floor(this.sk * 9); this.sk = k; this.p = 1 - k; this.bump.off = Math.max(.001, k); G.body.slide(this.i, k); if (Math.floor(k * 9) !== a) { A.toolTick(1, 1 - k); G.hud.buzz(8); if (Math.random() < .7) G.fx.spark(this.a().setY(.36), 3, 1.4, [5, 3, 1.4]); } }
  seat() { this.sk = 0; G.body.slide(this.i, 0); G.sim.shut(this.i, this.push ?? 4); this.hd = false; this.next(qt(this.tw, this.s.t)); }
  gone() { A.clang(1); G.hud.buzz([30, 20, 50]); G.fx.spark(this.a(), 24, 3, [2.2, 4, 7]); }
  wall() { return polar(angle(this.i), 3.86, .02); }
  put() { }
  hint() { return [GR, this.free ? '拖进圆圈' : G.sim.rough ? '光在晃，先别切' : G.sim.tight ? '等光退开' : '光顶着，先点「稳环」']; }
  draw(o) { const s = o.at(this), h = G.scr(this.hole()), p = o.p, r = o.R(s, this); if (!this.free) o.shut(s, this); p.ring(h.x, h.y, r * .82, this.free); if (this.touched && this.sk < .985) o.gauge(s, 1 - this.sk, this); else o.mark(s, this); if (Math.hypot(h.x - s.x, h.y - s.y) > r * 1.7) o.link(s, h); }
}
