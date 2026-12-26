// 手：看着屏幕上的圈、箭头、虚线和刻度决定怎么动，用一根拇指打完一局
import { Thumb } from './thumb.js';
import { Look } from './look.js';
const TAU = Math.PI * 2, DT = 1 / 60, er = a => (Math.random() - .5) * a, hyp = Math.hypot;
let ch; const breathe = () => new Promise(r => { ch ||= new MessageChannel(); ch.port1.onmessage = r; ch.port2.postMessage(0); }); // 网页在后台时 setTimeout 一秒才响一次，用它代替

export class Player {
  constructor(win, { side = 1, slow = 1, watch = false } = {}) {
    Object.assign(this, { w: win, slow, watch, time: 0, taps: 0, k: 0 }); win.JH_HOLD = win.JH_BOT = true; win.navigator.vibrate = () => true; this.look = new Look(win); this.hud = this.look.hud; this.thumb = new Thumb(win, side); this.render = win.JH.r.render;
    const b = win.document.getElementById('boot'); if (b) b.style.display = 'none'; // 载入画面
    const s = win.document.createElement('style'); s.textContent = '*,*::before,*::after{transition:none!important;animation:none!important}'; win.document.head.append(s); // 淡入淡出都跳过，量到的才是停稳的样子
    if (!watch) win.JH.r.render = () => { }; win.JH.A && (win.JH.A.on = false);
  }
  free(hold) { this.thumb.up(); this.look.undo.forEach(f => f()); this.w.JH.r.render = this.render; this.w.JH_HOLD = !!hold; } // 还原，hold 为真就停在原处
  async step(n = 1) { for (let i = 0; i < n; i++) { this.w.JH.frame(DT, true); this.time += DT; this.thumb.since += DT; if (++this.k % 3 === 0) this.look.check(this.thumb, DT * 3); if (this.watch) { this.thumb.draw(); await new Promise(r => this.w.requestAnimationFrame(r)); } else if (this.k % 120 === 0) await breathe(); } }
  sec(s) { return this.step(Math.max(1, Math.round(s * 60))); }
  async until(f, s) { for (let i = 0; i < s * 60; i++) { if (f()) return true; await this.step(); } return false; }

  // ---- 点一下 ----
  async tap(x, y) { this.taps++; this.thumb.down(x, y); await this.step(4); this.thumb.up(); await this.step(2); }
  async tool(k) { const b = this.look.rect(this.hud.tools[k]); await this.tap((b.l + b.r) / 2, (b.t + b.b) / 2); }
  async blank() { const p = this.empty(this.bn = (this.bn || 0) + 1); if (p) await this.tap(p.x, p.y); await this.sec(.8); } // 点空白处：松开，或者退回全景
  async card() { const b = this.hud.e.cards.querySelector('button'); if (!b) return; const q = this.look.rect(b), t = b.t; await this.tap((q.l + q.r) / 2, (q.t + q.b) / 2); await this.sec(1.2); const s = (this.look.d.spots || []).find(s => s.t === t); if (s && !this.look.t && !this.clear(s)) this.look.worst('点了故障牌，转过去看不到那处的圈', 1, this.look.kind(t)); } // 点最前面的故障牌，镜头移过去
  empty(k = 0) { // 屏幕上的空白处；k 换一处，点到别的零件时下次就换个地方点
    const h = this.hud, L = [[.3, .5], [.7, .5], [.18, .6], [.82, .45], [.25, .65], [.75, .65], [.35, .75], [.65, .35], [.12, .72], [.5, .5]].map(([x, y]) => ({ x: h.W * x, y: h.H * y })).filter(p => !h.host.find(p.x, p.y) && this.clear(p)); return L[k % L.length];
  }
  spot() { const S = (this.look.d.spots || []).filter(s => this.clear(s)); return S.find(s => s.top) || S[0]; } // 最亮的那个圈；在画面外、被界面盖住的点不到
  clear(p) { return this.w.document.elementFromPoint(p.x, p.y) === this.hud.cv; }
  need(t) { return [].concat(this.hud.host.need(t))[0]; } fits(t) { return this.need(t) === this.hud.tool; } // 能用的不止一件时，该用的排第一

  // ---- 咬住以后：拇指停在屏幕一侧，不碰零件。每次起手的位置都换一换 ----
  home() { const h = this.hud, e = [.10, .16, .13, .20][this.hm = ((this.hm ?? -1) + 1) % 4], y = [.62, .56, .68][this.hm % 3]; return { x: h.W * (this.thumb.side > 0 ? 1 - e : e), y: h.H * y }; }
  async work(t) {
    const h = this.hud, L = this.look, T = this.thumb, tip = () => L.d.tip ? L.d.tip.key : '', k0 = tip(), same = () => h.on && L.t === t && !t.done && this.fits(t) && tip() === k0, c = this.home(), v = 1 / this.slow; L.pen = {}; await this.step(2); if (!same()) return; const m = L.mode, way = (L.d.tip && L.d.tip.way) || 0;
    if (m === 'turn') { const d = (L.pen.turn && L.pen.turn[3]) || way || 1; let a = -1, x = 0, y = 0; T.down(c.x + Math.cos(a) * 36, c.y + Math.sin(a) * 36); for (let i = 0; i < 900 && same(); i++) { a += d * DT * TAU * 1.6 * v; x += (er(20) - x) * .1; y += (er(20) - y) * .1; T.move(c.x + Math.cos(a) * 36 + x, c.y + Math.sin(a) * 36 + y); await this.step(); } }
    else if (m === 'drag') { const a = L.pen.arrow ? L.pen.arrow[3] : way, l = 150, n = Math.ceil(l / (420 * v) / DT), x = c.x - Math.cos(a) * l / 2, y = c.y - Math.sin(a) * l / 2; T.down(x, y); for (let i = 1; i <= n && same(); i++) { T.move(x + Math.cos(a) * l * i / n + er(4), y + Math.sin(a) * l * i / n + er(4)); await this.step(); } }
    else if (m === 'trace') await this.trace(same, c, v);
    else if (m === 'tap') await this.beat(same, c);
    else { T.down(c.x, c.y); const e = er(.04 * this.slow); for (let i = 0; i < 720 && same(); i++) { const q = L.pen.level; if (q && q[2] >= q[3] + e) break; await this.step(); } }
    T.up(); await this.step(m === 'drag' ? 18 : 3);
  }
  async trace(same, c, v) { // 看着亮点往虚线前面一点的地方推，像用触控板
    const { hud: h, look: L, thumb: T } = this, g = () => { const k = h.grip.spec.gain; return (typeof k === 'function' ? k() : k) || 1; }; let { x, y } = c, idle = 0; T.down(x, y);
    for (let i = 0; i < 1500 && same(); i++) {
      const P = L.pen.path && L.pen.path[0], q = h.grip.v; if (!P || !q) { await this.step(); if (++idle > 50) return; continue; } idle = 0; // 断了：先停住，等它自己接上，接不上就重新按
      let to = P[P.length - 1]; for (let j = 0, s = 0; j < P.length; j++) { s += j ? hyp(P[j].x - P[j - 1].x, P[j].y - P[j - 1].y) : 0; if (s > 16) { to = P[j]; break; } }
      const dx = (to.x - q.x) / g(), dy = (to.y - q.y) / g(), l = hyp(dx, dy) || 1, k = Math.min(1, 120 * v * DT / l); x += dx * k + er(1.5); y += dy * k + er(1.5); if (x < 8 || y < 8 || x > h.W - 8 || y > h.H - 8) return; T.move(x, y); await this.step(); // 快到屏幕边就抬手，换个地方接着推
    }
  }
  async beat(same, c) { // 圈缩到底时点一下，早一点晚一点都有。机器自己画的节拍（比如转圈的点）没有圈，看它变红
    const L = this.look, pen = this.hud.pen, late = er(.10 * this.slow); let q0 = null, r = 1, was = true; for (let i = 0; i < 400 && same(); i++) {
      L.pen.beat = null; await this.step(); const b = L.pen.beat; if (!b) { if (pen.hot && !was) { await this.sec(.10 + late / 2); break; } was = pen.hot; continue; }
      const q = b[3]; if (q0 != null && q < q0) r = (q0 - q) / DT; if (q / r < Math.max(0, late) + .017 || q0 != null && q > q0 + .5) { if (late < 0) await this.sec(-late); break; } q0 = q;
    }
    if (!same()) return; this.thumb.down(c.x, c.y); await this.step(4);
  }

  // ---- 现场的人、来电、看穿 ----
  // 该让就让：来电点一下下一句；第一次教学照着字按住、松手；头像红了、手上又没活，就按住等它退；“看穿”亮了就点，看一会儿，挑出不对劲的那个
  async story() {
    const h = this.hud; if (h.calling) { await this.sec(.9 * this.slow); if (h.calling) await this.tap(h.W * .5, h.H * .5); return true; } if (h.les && !h.held) { await this.sec(.6 * this.slow); await this.press(() => !h.les || h.les.st === 1); return true; }
    if (this.look.d.seeing) { await this.sec(2 * this.slow); const o = h.host.odd && h.host.odd(); if (o && this.look.d.seeing) await this.tap(o.x + er(20), o.y + er(20)); await this.sec(.5); return true; } if (this.look.t) return false;
    const a = this.look.d.act; if (a && a.line != null && a.v >= a.line && !a.stuck) { await this.sec(.3 * this.slow); await this.press(() => { const b = this.look.d.act; return !b || b.stuck || b.v < b.line - .20; }); return true; }
    if (this.look.d.look) { await this.sec(.6 * this.slow); const b = this.look.rect(h.e.eye); await this.tap((b.l + b.r) / 2, (b.t + b.b) / 2); if (!this.look.d.seeing) await this.sec(.3); if (!this.look.d.seeing) this.look.worst('点了看穿没反应'); return true; } return false;
  }
  async press(end) { const b = this.look.rect(this.hud.e.pal.querySelector('.ring')); this.taps++; this.thumb.down((b.l + b.r) / 2, (b.t + b.b) / 2); await this.step(2); if (!this.hud.held) this.look.worst('按住头像没反应'); await this.until(end, 9); await this.sec(.15 * this.slow); this.thumb.up(); await this.step(2); }

  // ---- 一处故障、一整局 ----
  async fix(s) { // 点工具，点坏处，修到松开为止。返回修好没有
    const h = this.hud, L = this.look, t = s.t, sw = this.slow; if (!L.t) { const k = this.need(t); if (h.tool !== k) { await this.sec(.5 * sw); await this.tool(k); } await this.sec(.5 * sw); await this.until(() => h.host.ready(), 2); const q = (L.d.spots || []).find(q => q.t === t); if (!q || !this.clear(q)) return false; await this.tap(q.x + er(22), q.y + er(22)); await this.sec(.35); }
    const b = L.t; if (!b) return false; if (!this.fits(b)) { await this.sec(.5 * sw); await this.tool(this.need(b)); return true; } // 这处换了一步，要换工具
    const r = L.rec(b), t0 = this.time; while (h.on && L.t === b && !b.done && this.fits(b)) { await this.work(b); if (this.time - t0 > 40) { r.stuck++; await this.blank(); return false; } } r.n += b.done ? 1 : 0; await this.step(6); return true;
  }
  async game(stop = 400) { // 从现在打到出结算。返回结果
    const h = this.hud, L = this.look, end = h.end, t0 = this.time, tap0 = this.taps; let none = 0, miss = 0; while ((h.on || h.calling) && this.time - t0 < stop) { if (await this.story()) continue;
      if (L.t && !L.t.done) { await this.fix({ t: L.t }); continue; } const s = h.host.ready() ? this.spot() : null; if (s) { none = 0; const ok = await this.fix(s); miss = ok ? 0 : miss + 1; if (miss > 5) { L.worst('点了坏处没反应', 1, L.kind(s.t)); await this.blank(); miss = 0; } continue; }
      await this.step(6); if (!(L.d.cards || []).length || !h.host.ready() || L.t) { none = 0; continue; } // 有故障牌，却没有点得到的圈：先点牌，再不行就点空白退回去
      none++; if (none === 6 || none === 40) await this.card(); else if (none === 16 || none === 24 || none === 32) await this.blank(); else if (none > 56) { L.worst('有故障牌，却找不到地方点', 1, L.d.cards[0].text); none = 0; }
    }
    const time = this.time - t0; await this.until(() => end.classList.contains('on') || h.calling, 12); while (h.calling) await this.story(); await this.until(() => end.classList.contains('on'), 12); const win = end.classList.contains('win'); return { win, rank: end.querySelector('.h-rank').textContent, note: end.querySelector('p').textContent, time: Math.round(time), taps: this.taps - tap0, end: end.classList.contains('on') };
  }
}
