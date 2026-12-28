// 一场短篇的底子。每次开局 new 一个，全部状态都在这个对象里，换场、重来时整个丢掉，不会串
// 一场要写的：flow() 按顺序出什么事；step(dt) 自己的规则；gauge goal progress act() mini 给界面；end 是 'win' 或输了写的那句话
import { THREE, clamp, damp } from '../kit.js';
import { S as A } from './audio.js';
import { Sim } from './sim.js';

export class Ep {
  constructor(G, id = 0) {
    this.G = G; this.id = id; this.hard = G.hard; this.t = 0; this.end = ''; this.score = 1; this.tail = ''; this.more = '再快些'; this.wait = 3.2; this.film = null; this.foggy = false; this.cut = false; // cut：火关着，轰鸣、音乐都停
    // film：正借外景的哪个镜头 { name, t }
    this.s = new Sim(G.hard); this.s.quiet = true; this.root = new THREE.Group(); G.body && G.body.root.add(this.root); // root 里放这一场自己的东西
    this.keys = ['关火', '点火']; // 左下角的键，四场都一样：[点着火时写的, 关着火时写的]，写的是点了会怎样
  }
  sync() { const h = this.G.hud; if (!!h.held !== this.on) h.hold(this.on); } // 开场就点着火的场：再来一局时键还没醒，补按到和火一致为止
  // ---- 给 game.js 问的 ----
  *flow() { }                     // 产出数字就等几秒，产出函数就等到它为真
  step() { }                      // 每步，在坏处走完以后。续命针停住的时候 dt 是 0
  acts() { return []; }           // 除了坏处，现在还能点的
  shown() { return true; }        // 这一处现在看得见吗。看不见就不画圈，也不说是哪
  get urge() { return false; }    // 正催着点左下角的键。这时候别处的牌子、圈、提示都收掉，左上角的目标要说同一件事
  carded() { return true; }       // 这一处现在出不出故障牌
  deny() { return ''; }           // 不让咬：返回写在零件旁边的字
  miss() { return false; }        // 点了空处。返回真就不退回全景
  top() { return undefined; }     // 眼下最该动手的那处。undefined 就照轻重排
  press() { return true; }        // 点了左下角的键。返回假就弹回第一档
  flame() { return 1; }           // 尾焰几成
  lost() { return false; }        // 这一处点不中
  hide() { return ''; }           // 点了故障牌也不带过去：返回写给玩家的话
  eye() { return null; }          // 这个机位从哪看：返回 { pos, look, s 每单位几像素, x, y }，空的就用原来的
  draw() { } flows() { } sound() { } frame() { } after() { } // 每帧：盖在界面上的画、粒子、声音、自己的模型；after 是打完以后的几秒
  get gauge() { return null; } get goal() { return null; } get progress() { return null; } act() { return null; } get mini() { return null; } get mark() { return null; }
  // ---- 这一场教过什么。记在这一场自己的名下，不管别的场教过没有 ----
  told(k) { return !!this.G.ui.told['e' + this.id + '.' + k]; } tell(k) { this.G.ui.tell('e' + this.id + '.' + k); }
  first(k) { if (this.hard || this.told(k)) return false; this.tell(k); return true; }
  // 说话。until 是这句什么时候过时，不写就是目标换了；过时立刻收掉，不等它自己走完
  say(t, m = 'alert', until) { if (!this.hard) this.bot(t, m, until); } bot(t, m = 'alert', until) { this.G.say(t, m); this.bub = { goal: this.goal_, until }; } yell(t, m = 'panic', until) { this.G.yell(t, m); this.bub = { goal: this.goal_, until }; }
  tidy() { this.dodge(); const b = this.bub, h = this.G.hud; if (!b) return; if (!(h.sayT > 0)) this.bub = null; else if (b.until ? b.until() : b.goal !== this.goal_) { h.sayT = 0; this.bub = null; } }
  get avoid() { return []; } // 不能点、但是要看清的，气泡也让开
  // 右上角的绿线亮几秒，旁边写上它是什么，见 orbit.js 的 glow、sign
  beacon(sec) { this.gl_ = this.G.now + sec; } get glow() { return clamp(((this.gl_ || 0) - this.G.now) * 2); }
  flip() { const on = this.G.hud.held; return () => this.G.hud.held !== on; } // 催人按键的话：键一按下就收
  // 气泡压住眼下要点的圈，就往旁边让：先往上，再往下，也不碰界面别的块。让开了就待在那里，不来回跳
  dodge() {
    const G = this.G, h = G.hud, el = h.sayT > 0 ? h.pals ? h.e.say : h.e.line : null, d = this.dg ||= { el: null, t: '', y: 0, n: 0 }; if (el !== d.el || el && el.textContent !== d.t) { if (d.el) d.el.style.translate = ''; Object.assign(d, { el, t: el ? el.textContent : '', y: 0, n: 0 }); }
    if (!el || G.ct < .5 || d.n++ % 2) return; const b = el.getBoundingClientRect(), B = h.box; if (!b.width || !B) return; const t = G.lead(), ring = f => { const p = G.scr(f.a()); return { x: p.x, y: p.y, r: G.cur ? 34 : 27 }; }, all = (G.cur ? [G.cur] : G.shown_()).map(ring).concat(this.avoid.map(f => ({ ...ring(f), r: 36 }))); // 画着的圈都让；让不全，至少让开眼下那一个
    const gap = (q, x, y) => Math.hypot(Math.max(q.l - x, 0, x - q.r), Math.max(q.t - y, 0, y - q.b)), at = y => ({ l: b.left, r: b.right, t: b.top - d.y + y, b: b.bottom - d.y + y }), free = (y, R) => { const q = at(y); return q.t > 4 && q.b < h.H - 4 && R.every(s => gap(q, s.x, s.y) >= s.r) && (!y || B.solid.every((k, i) => i === 6 && h.pals || i === 1 && !(h.ord && h.ord.length) || k.l > q.r + 3 || k.r < q.l - 3 || k.t > q.b + 3 || k.b < q.t - 3)); };
    for (const R of t ? [all, [ring(t)]] : [all]) { if (free(d.y, R)) return; for (let y = 6; y <= 160; y += 6) for (const k of [-y, y]) if (free(k, R)) { d.y = k; el.style.translate = `0 ${k}px`; return; } }
  }
  // 同一刻只催一件事：手上正修着、正有人说话，键旁边就不出字；除非再不换就要输（act 里写 now）
  hush(a) { if (a && a.advice && !a.now && (this.G.cur || this.G.close || this.G.hud.sayT > 0)) a.advice = ''; return a; }
  // 零件旁边的大字：往空的那边让开，不盖住圈。side 1 放下面，-1 放上面
  // 镜头推近的时候，那一点常常在画面外：在外面就写在画面当中靠上，不让界面把字挤到头像和工具栏上
  tag(t, p, q = 1, side = p.y > .3 ? 1 : -1) {
    const G = this.G, v = p.clone(); G.hud.note(() => {
      const s = G.scr(v), B = G.hud.box, y = s.y + (side > 0 ? 142 : -6); if (!B) return { x: s.x, y }; if (!G.cur) return { x: s.x, y: Math.min(y, B.solid[3].t + 40) }; // 矮屏上不落到工具栏后面
      const Z = B.bite, w = t.length * 14 + 12; return s.x > Z.l + w && s.x < Z.r - w && y > Z.t + 100 && y < Z.b + 40 ? { x: s.x, y } : { x: B.W / 2, y: Z.t + 88 };
    }, t, q);
  }
  // 眼下只有左下角的键管用，他却去点别处：键抖一下，从手指拉一条线到键上，再说一句该点哪个
  point(x, y, t) { const G = this.G, h = G.hud, b = h.e.pal; b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); h.buzz([14, 40, 14]); A.click(.6); this.pt = { x, y, t: 1 }; if (t) this.say(t, 'alert', this.flip()); }
  pointer(p) { const q = this.pt, h = this.G.hud, k = h.box && h.box.solid[5]; if (!q || !k || this.hard) return; const G = this.G; if ((q.t -= Math.min(.1, G.now - (q.n ?? G.now))) <= 0) { this.pt = null; return; } q.n = G.now; const X = (k.l + k.r) / 2, Y = (k.t + k.b) / 2, d = Math.hypot(X - q.x, Y - q.y) || 1, u = (X - q.x) / d, v = (Y - q.y) / d, e = Math.max(0, d - 52), W = [{ x: q.x, y: q.y }, { x: q.x + u * e, y: q.y + v * e }], a = Math.min(1, q.t * 2.5), z = W[1], w = [{ x: z.x - u * 15 - v * 11, y: z.y - v * 15 + u * 11 }, z, { x: z.x - u * 15 + v * 11, y: z.y - v * 15 - u * 11 }]; line(p, W, '#0c1413', .7 * a, 10); line(p, W, GO, a, 5, [15, 11], -G.now * 160); line(p, w, '#0c1413', .7 * a, 10); line(p, w, GO, a, 5); }
  // 该点键的时候，键外面跟着一圈往外扩的光。能点的地方才画圈
  ring(on) { const b = this.G.hud.e.pal; if (this.rg !== !!on) { this.rg = !!on; b.classList.toggle('ask', this.rg); } }
  // 赢了：剩下的坏处一起收干净
  clean() { const G = this.G; for (const f of G.faults) if (!f.done && !f.dead) { f.dead = true; f.gone && f.gone(); } G.faults = []; }
  add(f) { this.G.faults.push(f); f.born && f.born(); return f; }
  dispose() { this.ring(false); if (this.dg && this.dg.el) this.dg.el.style.translate = ''; this.root.removeFromParent(); this.root.traverse(o => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { if (m.map) m.map.dispose(); m.dispose(); } }); this.gone && this.gone(); }
}

// 把这些点一起放大到碰上界面或屏幕边为止。P 是 [x, y, 半径, z]，at 是对着哪一点看
export function fit(h, P, at, R = 20) {
  const B = h.box, w = B.W, H = B.H, Q = B.solid, tx = .05, ty = .08, ok = (x, y, s) => P.every(c => { const z = c[3] || 0, u = c[0] - at[0], v = c[1] - at[1], e = s / (1 - (z + u * tx + v * ty) * s * .65 / H), X = x + (u - z * tx) * e, Y = y - (v - z * ty) * e, r = Math.max(R, (c[2] || 0) * e); return X - r > 0 && X + r < w && Y - r > 0 && Y + r < H && Q.every(q => Math.hypot(Math.max(q.l - X, 0, X - q.r), Math.max(q.t - Y, 0, Y - q.b)) > R); });
  let b = { x: w / 2, y: H / 2, s: 1 }; const scan = (x0, x1, y0, y1, d) => { for (let x = x0; x <= x1; x += d) for (let y = y0; y <= y1; y += d) if (ok(x, y, b.s * 1.004)) { let a = b.s, c = 600; for (let i = 0; i < 12; i++) { const m = (a + c) / 2; ok(x, y, m) ? a = m : c = m; } b = { x, y, s: a }; } }, n = Math.max(10, w / 70); scan(w * .15, w * .85, H * .2, H * .85, n); scan(b.x - n, b.x + n, b.y - n, b.y + n, n / 4); return b;
}
// ---- 往外拔的两种：箭头说的和手上要做的是一回事 ----
// 往哪边都拔得掉的：箭头轮着指四周，话里不说方向
export const any = (s, G) => Object.defineProperty(s, 'way', { enumerable: true, configurable: true, get: () => [0, -1, 2, 1][Math.floor(G.hud.now * 1.4) % 4] * Math.PI / 2 });
// 只能往一边走的（s.way）：只认顺着箭头的那一份，横着拖、反着拖都不动，手里顶一下，再写一遍往哪边。返回换算过的手指位置
export function rail(f, x, y, t) { const G = f.E.G, h = G.scr(f.hole()), c = Math.cos(f.s.way), s = Math.sin(f.s.way), X = x - h.x, Y = y - h.y, u = Math.max(0, X * c + Y * s), n = G.now; if (u < 14 && Math.hypot(X, Y) > 44 && !(n - (f.no_ ?? -9) < 1)) { f.no_ = n; G.note(t, f.a(), 1); G.hud.buzz([14, 40, 14]); A.slip(); } G.vp = { x: h.x + c * u, y: h.y + s * u }; return [G.vp.x, G.vp.y]; }
// ---- 几样共用的画法，画在界面那层 ----
// 盖在画面上的线让开左上角的数字、故障牌和右上角的小图：先 keep，画完 p.g.restore()
export function keep(p) { const g = p.g, h = p.h, B = h.box; g.save(); if (B) for (const q of B.solid.slice(0, 3)) { if (q === B.solid[1] && !(h.ord && h.ord.length)) continue; /* 没有故障牌，那块就是空的 */ g.beginPath(); g.rect(-9, -9, h.W + 18, h.H + 18); g.rect(q.l - 6, q.t - 6, q.r - q.l + 12, q.b - q.t + 12); g.clip('evenodd'); } }
export const GO = '#8dffcf', COLD = '#a8e8ff';
// 四个角的方框：请你动手的地方。和坏处的圆圈是两种形状
export function brackets(p, x, y, r, c = GO, a = 1, w = 3.5) { const g = p.g, k = r * .42; g.beginPath(); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(x + i * r, y + j * (r - k)); g.lineTo(x + i * r, y + j * r); g.lineTo(x + i * (r - k), y + j * r); } p.ink(w, c, a); }
export function line(p, P, c, a, w, dash, off = 0) { const g = p.g; if (P.length < 2) return; g.beginPath(); P.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q.x, q.y)); if (dash) { g.setLineDash(dash); g.lineDashOffset = off; } g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w; g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
// 还剩多少：一圈往回缩的弧，快没了变红
export function fuse(p, x, y, r, k, hot = k < .4) { p.arc(x, y, r); p.ink(3, '#ece8d6', .35); if (k > 0) { p.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(k)); p.ink(6, hot ? '#ff5a3a' : '#ffb45a'); } }
export function word(p, x, y, t, c = '#fff4d2', n = 13) { const g = p.g; g.font = `900 ${n}px "Noto Sans SC",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = 'rgba(10,16,15,.9)'; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); g.textBaseline = 'alphabetic'; }
export { THREE, clamp, damp, A };
