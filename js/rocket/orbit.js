// 右上角那张小图，四场都用它：地球弧线、走过的路（实线）、现在关火能滑到哪（虚线）、一段绿线（通信窗，画面上只叫它“绿线”）
// 一条航程只有两个数：x 现在飞到哪，r 现在关火能滑到哪。点着火 r 往前跑，关着火只有 x 往前走，x 追上 r 就是掉下来了
// 所以虚线有多长，就是还能安静多久：(r − x) ÷ 每秒走多少
import { TAU, clamp, lerp, sm, damp } from '../kit.js';

export const W = 118, H = 78, INK = '#fff4d2', WIN = '#5fe08c', RED = '#ff5a3a';
const R0 = 118, CX = 59, CY = 182, UP = 42, SPAN = .84; // 地球半径、圆心；窗口离地多高；画面里露出多宽一段弧（弧度）
// x 0 到 1 从左到右，h 0 是地面，1 是窗口那么高
export const spot = (x, h) => { const a = (x - .5) * SPAN, r = R0 + h * UP; return [CX + Math.sin(a) * r, CY - Math.cos(a) * r]; };
const draw = (g, P, w, c, dash, off = 0) => { if (P.length < 2) return; g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.lineWidth = w; g.strokeStyle = c; g.setLineDash(dash || []); g.lineDashOffset = off; g.stroke(); g.setLineDash([]); };
const curve = (f, a, b, n = 30) => Array.from({ length: n + 1 }, (_, i) => { const x = lerp(a, b, i / n); return spot(x, f(x)); });

// 从 (x, h) 关火会飞出什么样的线：够得着窗口就留在窗口那么高，够不着就掉回地面，冲过头就飘出去
export function glide(x, h, r, w) {
  const near = clamp((r - w[0]) / .05 + 1), over = Math.max(0, r - w[1]), n = Math.max(.001, r - x);
  return v => { const u = clamp((v - x) / n), up = h + (1 - h) * sm(x, Math.max(x + .02, w[0]), v), fall = lerp(1 - u ** 3, 1, near); return up * fall + (v > w[1] ? (v - w[1]) * 1.6 : 0) * (over > 0 ? 1 : 0); };
}

// o：x h r win [a, b]  past 走过的点 [[x, h], …]  now 时间  low 快掉下来了  glow 0 到 1，绿线这会儿亮多少  sign 亮的时候写在它上头的两三个字  extra(g) 这一场自己加画的
export function chart(o) {
  return g => {
    const t = o.now || 0, w = o.win; g.lineCap = 'round'; g.lineJoin = 'round'; g.fillStyle = 'rgba(12,20,19,.72)'; g.beginPath(); g.roundRect(0, 0, W, H, 6); g.fill(); g.save(); g.beginPath(); g.roundRect(0, 0, W, H, 6); g.clip();
    g.beginPath(); g.arc(CX, CY, R0, 0, TAU); g.fillStyle = '#1d4a5c'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#7fc6dc'; g.stroke();
    // 绿窗：一段宽带，两头各一根竖线，不靠颜色也认得出
    if (w) { const F = curve(() => 1, clamp(w[0], -.1, 1.1), clamp(w[1], -.1, 1.1), 14), hit = o.r > w[0] && !(o.over && o.r > w[1]); draw(g, F, 11, hit ? 'rgba(95,224,140,.42)' : 'rgba(95,224,140,.24)'); draw(g, F, 2.5, WIN); for (const e of w) draw(g, [spot(e, .84), spot(e, 1.16)], 2.5, WIN);
      if (o.glow > 0) { const k = o.glow * (.55 + .45 * Math.sin(t * 7)); g.globalAlpha = k; draw(g, F, 13, 'rgba(95,224,140,.75)'); draw(g, F, 5, '#eafff2'); g.globalAlpha = 1; } }
    o.under && o.under(g);
    const f = glide(o.x, o.h, o.r, w || [2, 3]), c = o.low ? RED : INK, D = curve(f, o.x, Math.min(1.12, o.r));
    if (o.past && o.past.length) { const P = [...o.past, [o.x, o.h]].map(p => spot(...p)); draw(g, P, 6, '#0c1413'); draw(g, P, 3.5, INK); }
    if (o.r - o.x > .004) { draw(g, D, 6, 'rgba(12,20,19,.8)'); draw(g, D, 3, c, [5, 5], -t * 9); const e = D[D.length - 1]; g.beginPath(); g.arc(e[0], e[1], 3.4, 0, TAU); g.fillStyle = c; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#0c1413'; g.stroke(); }
    if (!o.bare) { const p = spot(o.x, o.h), q = spot(o.x + .012, o.past && o.past.length ? o.h : o.h + .1), a = Math.atan2(q[1] - p[1], q[0] - p[0]); g.save(); g.translate(...p); g.rotate(a); g.beginPath(); g.moveTo(8, 0); g.lineTo(-5, 5); g.lineTo(-2.5, 0); g.lineTo(-5, -5); g.closePath(); g.fillStyle = o.low && Math.sin(t * 9) > 0 ? RED : INK; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#0c1413'; g.stroke(); g.restore(); }
    o.extra && o.extra(g); if (w && o.glow > 0 && o.sign) { const m = clamp((clamp(w[0]) + clamp(w[1])) / 2), [x, y] = spot(m, 1), n = o.sign.length * 6.5; g.globalAlpha = o.glow; g.font = '900 13px "Noto Sans SC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = 'rgba(8,16,20,.95)'; const X = clamp(x, n + 3, W - n - 3), Y = y - 16; g.strokeText(o.sign, X, Y); g.fillStyle = WIN; g.fillText(o.sign, X, Y); g.globalAlpha = 1; }
    g.restore();
  };
}

// 起飞以后的航程，第 2 到 4 场用。单位是秒：滑一秒走一格。win 是绿窗从第几秒到第几秒，view 是小图上画出来的一段
export class Course {
  constructor(o) { Object.assign(this, { x: 0, r: 0, win: [0, 0], view: [0, 1], up: 1, past: [], n: 0 }, o); }
  get left() { return this.r - this.x; }                        // 现在关火，还能滑几秒
  get short() { return Math.max(0, this.win[0] - this.r); }      // 虚线离绿窗还差多少
  get inside() { return this.x >= this.win[0] && this.x <= this.win[1]; }
  k(v) { return (v - this.view[0]) / (this.view[1] - this.view[0]); }
  get h() { return this.hs ?? this.h_; } // 慢慢跟上，箭头才不会一下竖起来
  get h_() { const [a] = this.win, u = clamp((this.x - this.x0) / Math.max(.01, a - this.x0)); return lerp(this.h0, 1, sm(0, 1, u)) * lerp(sm(0, 6, this.left), 1, clamp((this.r - a) / 3)); } // 现在多高：越靠近窗口越高，快掉下来时往下坠
  // 每帧：on 点着火，gain 点火一秒多铺几秒的路，drag 每秒被拖回去几秒
  step(dt, on, gain, drag = 0) { this.x0 ??= this.x; this.h0 ??= .3; this.x += dt * this.up; this.r += dt * ((on ? gain : 0) - drag); this.r = Math.max(this.r, this.x); this.hs = damp(this.hs ?? this.h_, this.h_, .7, dt); if ((this.n += dt) > .8) { this.n = 0; this.past.push([this.x, this.h]); } }
  mini(now, o = {}) { const K = v => this.k(v); return chart({ now, x: K(this.x), h: this.h, r: K(this.r), win: this.win.map(K), past: this.past.map(([x, h]) => [K(x), h]), low: this.left < 5 && this.r < this.win[0], ...o }); }
}
