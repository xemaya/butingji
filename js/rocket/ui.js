// 火箭这边的界面接线：把这一帧的状态整理成 ../hud.js 要的数据，右上角的小图怎么画，机器放多大、放哪
import { TAU, clamp } from '../kit.js';
import { TOOLS } from './tools.js';
import { Hud, store, link } from '../hud.js';
import { S as A } from './audio.js';
import L from './layout.js';
import { F0 } from './sim.js';
import { G } from './game.js';
import { grip, size, way, spin } from './bite.js';

const el = id => document.getElementById(id), MW = 118, MH = 78;
export const home = link('rocket', { start(hard, best) { const h = hard ? 'h' : 'n', o = UI.best[h]; if (best > (o ? o.score : 0)) UI.best[h] = { score: best }; UI.go(hard); }, show: () => G.show.start(), stop: () => G.show.stop(), mute: v => G.hud.setMute(v) }); // 主界面发来的消息

// 每处坏的在画面里怎么画。圈和箭头的画法都在 hud.pen
const O = {
  at: f => G.scr(f.a()), R: (s, f) => Math.max(24, size(f) * s.k * 1.3 + 7), on: f => grip.t === f && G.fl >= 1, was: f => G.now - (f.bt || 0), busy: f => O.on(f) && grip.touch && G.hud.idle < 1.2,
  mark(s, f) { const r = O.R(s, f); O.p.mark(s.x, s.y, r, O.on(f), O.was(f)); return r; }, gauge(s, q, f) { const r = O.mark(s, f); O.p.gauge(s.x, s.y, r, q); }, ring(s, a, b, f) { O.p.ring(s.x, s.y, O.R(s, f), true); },
  turn(s, f, d) { if (f.p > 0) O.gauge(s, f.p, f); else O.mark(s, f); if (!O.busy(f)) O.p.turn(s.x, s.y, O.R(s, f), d); }, arrow(s, f) { if (!O.busy(f)) O.p.arrow(s.x, s.y, O.R(s, f), way(f)); }, link: (a, b) => O.p.link(a, b), bit: f => O.on(f),
  beat(s, q, n, m, hot, f) { O.mark(s, f); O.p.beat(s.x, s.y, O.R(s, f), q, n, m, hot); }, level(s, q, m) { O.p.level(Math.max(G.hud.box.bite.l + 6, s.x - 124), s.y, q, m); },
  path(f) { const P = [G.scr(f.at(f.i))]; for (let j = Math.floor(f.i) + 3; j < f.L.length - 1; j += 3) P.push(G.scr(f.at(j))); P.push(G.scr(f.at(f.L.length - 1))); O.p.path(P, O.on(f), G.weld === f); },
};

export const UI = {
  best: store.get('rocket.best', {}), pt: null,
  init(ic) {
    this.app = el('app'); if (home.inside) G.host.next = () => { G.menu(true); this.st('menu'); this.hush(); home.send('next', { hard: G.hard0 }); }; const hud = this.hud = G.hud = new Hud({ app: this.app, cv: el('gl'), grip, tools: TOOLS.map((t, i) => ({ name: t.name, icon: ic[i] })), unit: '吨燃料', mini: [MW, MH], host: G.host });
    A.mute = hud.mute; for (const t of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, () => { if (G.state === 'menu' && !G.show.active) return; if (!A.on || A.x.state !== 'running') A.start(); }, { capture: true, passive: true }); // 直接进来时还没碰过屏幕，声音等第一次触碰再响
  },
  st(s) { this.app.dataset.s = s; }, lost(on) { this.app.classList.toggle('lost', on); },
  go(hard) { if (G.show && G.show.active) G.show.stop(); clearTimeout(this.ht); A.start(); this.lost(false); this.st('play'); G.hard0 = !!hard; G.start(hard); },
  hush() { clearTimeout(this.ht); this.ht = setTimeout(() => { if (A.on && G.state === 'menu' && !G.show.active) A.x.suspend(); }, 700); }, // 标题画面不出声，也省电
  win() { this.st('win'); },
  result(r) { const h = G.hard ? 'h' : 'n', o = this.best[h], K = 'CBAS', nb = !!o && r.score > o.score; this.best[h] = { score: Math.max(r.score, o ? o.score : 0), rank: o && K.indexOf(o.rank) > K.indexOf(r.rank) ? o.rank : r.rank }; if (!home.inside) store.set('rocket.best', this.best); this.st('done'); A.stamp && A.stamp(); this.hud.win({ rank: r.rank, score: r.score, best: nb }); home.send('done', { hard: !!G.hard, rank: r.rank, score: r.score }); },
  fail() { const f = G.open_().sort((a, b) => G.gain(b) - G.gain(a))[0]; this.st('done'); this.hud.fail((f ? f.label + '没修完，' : '') + '燃料烧光了'); },
  quit() { if (!home.inside && !window.JH_BOT) { location.href = 'index.html' + location.search; return; } this.lost(false); G.menu(true); this.st('menu'); this.hush(); home.send('exit'); },

  frame(dt) {
    if (G.state !== 'play') { this.hud.frame(dt, {}); return; } const s = G.sim, xt = G.xT > 0, f = G.cur, see = xt || G.over ? [] : G.shown_(), top = xt ? null : G.lead(), hot = s.hot;
    const spots = see.filter(x => x !== f || !grip.t).map(x => { const p = O.at(x), g = G.ping && G.ping.f === x ? Math.max(0, 1 - (G.now - G.ping.t) / .9) : 0; return { t: x, x: p.x, y: p.y, r: (f ? O.R(p, x) : 22) + g * 16, top: x === top }; });
    const bit = grip.t, h = bit && !bit.done ? bit.hint() : null, m = grip.mode;
    this.hud.frame(dt, {
      main: s.fuel, rate: -s.use, bar: s.fuel / F0, low: s.fuel < 45 || s.reach < 1 && s.fuel < 130, gas: hot > .54 || s.cool ? { name: '壁温', v: clamp(hot) } : null, sight: xt ? 0 : G.gauge, act: G.gate(), mini: g => this.mini(g), spots,
      cards: G.open_().map(x => ({ text: x.label, w: Math.max(1e-6, G.gain(x)), t: x })), tip: h && h[0] === G.tool ? { key: bit.constructor.name + h[1], text: h[1], way: m === 'turn' ? spin(bit) : m === 'drag' ? way(bit) : m === 'trace' ? this.along(bit) : 0 } : null,
      notes: xt && G.ct >= .9 ? this.notes() : null, draw: p => { O.p = p; if (bit && !bit.done && !G.over && !(G.endT > 0)) bit.draw(O); },
    });
  },
  along(f) { const a = G.scr(f.at(f.i)), b = G.scr(f.at(Math.min(f.L.length - 1, f.i + 22))); return Math.atan2(b.y - a.y, b.x - a.x); },
  notes() { const F = G.open_(), best = F.length > 1 ? F.reduce((a, f) => G.gain(f) > G.gain(a) ? f : a) : null; if (!G.plan) G.forecast(); return F.map(f => { const p = G.scr(f.a()); return { x: p.x, y: p.y, tool: f.hint()[0], text: f.cause, sub: f.after ? f.after() : '', top: f === best }; }); }, // 看穿：每处的病根、多少秒后出事

  // 小图：地面到轨道的一条弧。亮的是照现在这样烧下去够飞到的地方，到不了轨道就变红
  mini(g) {
    const s = G.sim, P = t => { const u = 1 - t; return [u * u * 12 + 2 * u * t * 22 + t * t * 104, u * u * 68 + 2 * u * t * 14 + t * t * 15]; }, seg = (a, b, w, c, d) => { g.beginPath(); for (let i = 0; i <= 24; i++) { const q = P(a + (b - a) * i / 24); i ? g.lineTo(...q) : g.moveTo(...q); } g.lineWidth = w; g.strokeStyle = c; g.setLineDash(d || []); g.stroke(); g.setLineDash([]); }, v = clamp(s.v), to = clamp(s.reach, v, 1), ok = s.reach >= 1; g.lineCap = 'round';
    g.fillStyle = 'rgba(12,20,19,.62)'; g.beginPath(); g.roundRect(0, 0, MW, MH, 6); g.fill(); g.save(); g.beginPath(); g.roundRect(0, 0, MW, MH, 6); g.clip(); g.beginPath(); g.arc(30, 172, 108, 0, TAU); g.fillStyle = '#24576a'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#7fc6dc'; g.stroke(); g.restore();
    seg(0, 1, 2, 'rgba(236,232,214,.34)', [2, 5]); seg(v, to, 4, ok ? '#8cd6e8' : '#ff5a3a'); seg(0, v, 4, '#ece8d6'); g.beginPath(); g.arc(104, 15, 6, 0, TAU); g.lineWidth = 3; g.strokeStyle = ok ? '#8cd6e8' : 'rgba(236,232,214,.5)'; g.stroke();
    if (!ok && Math.sin(G.now * 8) > -.3) { const [x, y] = P(to); g.lineWidth = 3; g.strokeStyle = '#ff5a3a'; g.beginPath(); g.moveTo(x - 4, y - 4); g.lineTo(x + 4, y + 4); g.moveTo(x + 4, y - 4); g.lineTo(x - 4, y + 4); g.stroke(); }
    const [x, y] = P(v), [x1, y1] = P(Math.min(1, v + .02)), a = Math.atan2(y1 - y, x1 - x); g.save(); g.translate(x, y); g.rotate(v > .985 ? 0 : a); g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, 5.5); g.lineTo(-3, 0); g.lineTo(-6, -5.5); g.closePath(); g.fillStyle = '#fff4d2'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#0c1413'; g.stroke(); g.restore();
  },
};
// 会坏的地方，全景取景和量间距都用它：[x, y, 半径, z]
UI.pts = () => [...L.valves, ...L.pumps, ...Object.values(L.flanges), ...Object.values(L.tubes).map(t => t.p), L.gas, L.jet, ...L.seams.map(([x, y]) => [x, y, .35])];
// 标题画面的机位：发动机放进屏幕右边 46%–100%，左边的燃料箱伸到色板底下
UI.title = function () {
  const w = G.w, h = G.h, id = w + ',' + h; if (this.ti && this.ti.id === id) return this.ti; const F = h / 2 / Math.tan(18 * Math.PI / 180), X = [-1.9, 3.5], Y = [-1.45, 1.45], look = [(X[0] + X[1]) / 2, 0, 0], W = w * .54, s = Math.min(W * .96 / (X[1] - X[0]), h * .92 / (Y[1] - Y[0])); return this.ti = { id, d: F / s, look, az: .10, el: .04, x: w * .73, y: h * .5 };
};
// 全景放多大、放哪：所有会坏的地方一起放大，直到碰上界面或屏幕边。at 是世界坐标，放到屏幕的 x, y，每单位 s 像素。壁温条出来时助手会往下挪一行，要多留 16 像素
UI.put = function () {
  const B = this.hud.box; if (this.pt && this.pt.id === B.id) return this.pt; const w = B.W, h = B.H, Q = B.solid.map((q, i) => i === 6 ? { ...q, b: q.b + 16 } : q), tx = .05, ty = .08, at = [-.2, 0], C = this.pts(), R = 18;
  const ok = (x, y, s) => C.every(c => { const z = c[2] || 0, u = c[0] - at[0], v = c[1] - at[1], e = s / (1 - (z + u * tx + v * ty) * s * .65 / h), X = x + (u - z * tx) * e, Y = y - (v - z * ty) * e; return X - R > 0 && X + R < w && Y - R > 0 && Y + R < h && Q.every(q => Math.hypot(Math.max(q.l - X, 0, X - q.r), Math.max(q.t - Y, 0, Y - q.b)) > R); });
  const n = Math.max(10, w / 70); let b = { x: w / 2, y: h / 2, s: 1 }; const scan = (x0, x1, y0, y1, d) => { for (let x = x0; x <= x1; x += d) for (let y = y0; y <= y1; y += d) if (ok(x, y, b.s * 1.004)) { let a = b.s * 1.004, c = 600; for (let i = 0; i < 12; i++) { const m = (a + c) / 2; ok(x, y, m) ? a = m : c = m; } b = { x, y, s: a }; } }; scan(w * .15, w * .85, h * .2, h * .85, n); scan(b.x - n, b.x + n, b.y - n, b.y + n, n / 4); return this.pt = { ...b, at, id: B.id };
};
