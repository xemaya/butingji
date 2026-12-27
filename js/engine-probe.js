// 绕着一圈推杆找。公用的 js/xray.js 也能绕圈，可是那样要整圈都在画面里，推杆就只剩一两个像素。这里反过来：
// 镜头推近，手指绕着中间画圈，屏跟着手指往左往右偏一点，镜头带着机器在屏后面转过去，停在哪个缸，屏里就是哪个缸的两根推杆
import { V, TAU, clamp } from './kit.js';
import { P, th, N } from './engine.js';
import { Xray } from './xray.js';
import { host } from './chain.js';
const TN = Math.tan(18 * Math.PI / 180), R = 2.78, Z = .64, HALF = .76, STILL = .12, SPD = 5.2;
const cap = (x, m) => clamp(x, -m, m), wrap = a => a - TAU * Math.round(a / TAU);
export class Ring extends Xray {
  constructor(f, k, o) { super(f, { pos: P(k, 0, R, Z), kind: 'rods', view: 'rods', half: HALF, near: .75, ...o }); this.k = k; this.ph = this.go = th(k) + Math.PI; } // 一开始停在对面
  get at() { return ((Math.round((TAU / 4 - this.ph) / (TAU / N)) % N) + N) % N; } // 屏里是哪个缸
  // 屏幕上怎么摆：屏在上面，手指在下面绕，屏永远不被手挡住
  get lay() { const G = host.G, B = G.hud.box, top = B.solid[1].b + 8, low = B.solid[3].t - 12, H = low - top, w = clamp(H * .30, 44, 84), h = w * .81 / 1.09, r = clamp((H - h * 2) * .30, 20, 46), b = Math.min(10, H * .03); return { w, h, r, A: Math.min(96, G.w * .12), B: b, x: G.w / 2, y: top + h + b, X: G.w / 2, Y: low - r - 6, k: w / HALF }; }
  get w() { return this.lay.w; }
  spot(a = this.ph) { const L = this.lay; return { x: L.x + Math.cos(a) * L.A, y: L.y - Math.sin(a) * L.B }; }
  hand(q) { const L = this.lay, a = Math.atan2(-(q.y - L.Y), q.x - L.X); return { x: L.X + Math.cos(a) * L.r, y: L.Y - Math.sin(a) * L.r }; }
  rest() { return this.spot(); }
  // 镜头：正对着看，圈上这一点刚好落在屏的正中
  shot() { const G = host.G, L = this.lay, d = G.h / 2 / TN / L.k, s = this.spot(), c = V(Math.cos(this.ph) * R, Math.sin(this.ph) * R, Z); return { at: c, d, sx: s.x, sy: s.y }; }
  upd(dt) {
    this.aligned = false;
    if (!this.held) this.edge = 0;
    const { G, A } = host, H = G.hud; if (this.found) { this.o = clamp(this.o + (this.shut ? -dt / .3 : dt / .2)); return false; }
    this.o = clamp(this.o + (this.held && !(this.deaf > 0) ? dt / .14 : -dt / .10));
    if (!this.on) { this.v = this.o = 0; this.still = 0; this.from = null; if (!G.hard && H.tool !== 4 && (this.ask -= dt) < 0 && host.quiet(4)) { this.ask = 9; this.asks = (this.asks || 0) + 1; this.asks < 3 && host.say(this.hint, 'alert'); H.flash(4, 'ask'); } return false; }
    this.tw += dt; if (!G.hard && this.tw > 12 && !this.told) { this.told = 1; host.say(this.hint2, 'alert'); }
    if (this.held) { const L = this.lay, x = H.p.x - L.X, y = L.Y - H.p.y; if (Math.hypot(x, y) > 9) this.go = Math.atan2(y, x); this.ph += cap(wrap(this.go - this.ph) * (1 - Math.exp(-dt * 14)), SPD * dt); } this.q = this.spot();
    if (this.deaf > 0) { this.deaf -= dt; this.v = 0; return false; } if (!this.held) { this.v = 0; this.from = null; this.still = 0; return false; } this.touched = 1;
    const d = Math.abs(wrap(this.ph - th(this.k))) * R, m = d / HALF; this.v = this.loud(d); if ((this.nk -= dt) <= 0) { const v = this.v; this.nk = .5 - .375 * v; this.beat && this.beat(v); H.buzz(Math.round(5 + 23 * v)); }
    if (this.no != null && Math.abs(wrap(this.no - this.ph)) < .30) { this.from = null; this.edge = this.still = 0; return false; }
    this.no = null;
    const sure = this.track(m, .86, dt);
    if (this.tw > 24 && sure) return this.hit();
    if (this.edge) { this.from = null; this.still = 0; return false; }
    if (this.from == null || Math.abs(wrap(this.from - this.ph)) > STILL) { this.from = this.ph; this.still = 0; } else if ((this.still += dt) >= this.wait) { if (sure) return this.hit(); const a = this.ph; this.wrong(this.q); this.no = a; this.from = null; } return false;
  }
  draw(p) { if (!this.touched && !host.G.hard) { this.readout(p); const L = this.lay; p.ghost({ x: L.X, y: L.Y, r: L.r }, 'turn', 1); return; } super.draw(p); }
  get look() { const L = this.lay, n = 24, a0 = this.ph, S = Array.from({ length: n * 2 + 1 }, (_, i) => { const a = a0 + i / n * TAU; return { x: L.X + Math.cos(a) * L.r, y: L.Y - Math.sin(a) * L.r }; }); this.path ||= S; const d = Math.abs(wrap(this.ph - th(this.k))) * R, a = th(this.k); return { deaf: this.deaf > 0, open: this.o, a: S[0], b: S[n], w: this.w, h: this.h, ox: 0, oy: 0, kind: 'path', what: this.kind, path: this.path, hand: q => this.hand(q), see: this.q && this.o > .8 && d < HALF * .8 ? { x: L.X + Math.cos(a) * L.r, y: L.Y - Math.sin(a) * L.r } : null }; }
}
