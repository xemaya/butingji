// 深潜器这边的界面接线：把这一帧的状态整理成 ../hud.js 要的数据，右上角的小图怎么画，船和舱放多大、放哪
import { TAU, clamp } from '../kit.js';
import { TOOLS } from '../tools.js';
import { Hud, store, link } from '../hud.js';
import { S as A } from './audio.js';
import L from './layout.js';
import { D0, SILL, LINE, CREW } from './sim.js';
import { G, COMPS, CORE } from './game.js';
import { grip, size, way, spin } from './bite.js';

const el = id => document.getElementById(id), MW = 118, MH = 78, MX = x => 7 + (x + 4.22) * 12, MY = y => MH / 2 - y * 12.4; // 小图：世界坐标 → 画布
export const home = link('sub', { start(hard, best) { const h = hard ? 'h' : 'n', o = UI.best[h]; if (best > (o ? o.score : 0)) UI.best[h] = { score: best }; UI.go(hard); }, show: () => G.show.start(), stop: () => G.show.stop(), mute: v => G.hud.setMute(v) }); // 主界面发来的消息

// 每处坏的在画面里怎么画。圈和箭头的画法都在 hud.pen
const O = {
  at: f => G.scr(f.a()), R: (s, f) => Math.max(24, size(f) * s.k * 1.3 + 7), on: f => grip.t === f && G.fl >= 1, was: f => G.now - (f.bt || 0), busy: f => O.on(f) && grip.touch && G.hud.idle < 1.2,
  mark(s, f) { const r = O.R(s, f); O.p.mark(s.x, s.y, r, O.on(f), O.was(f)); return r; }, gauge(s, q, f) { const r = O.mark(s, f); O.p.gauge(s.x, s.y, r, q); }, ring(s, a, b, f) { O.p.ring(s.x, s.y, O.R(s, f), true); },
  turn(s, f, d) { if (f.p > 0) O.gauge(s, f.p, f); else O.mark(s, f); if (!O.busy(f)) O.p.turn(s.x, s.y, O.R(s, f), d); }, arrow(s, f) { if (!O.busy(f)) O.p.arrow(s.x, s.y, O.R(s, f), way(f)); }, link: (a, b) => O.p.link(a, b), bit: f => O.on(f),
  beat(s, q, n, m, hot, f) { O.mark(s, f); O.p.beat(s.x, s.y, O.R(s, f), q, n, m, hot); }, level(s, q, m) { O.p.level(Math.max(G.hud.box.bite.l + 6, s.x - 124), s.y, q, m); },
  path(f) { const P = [O.at(f)]; for (let j = Math.floor(f.i) + 3; j < f.L.length - 1; j += 3) P.push(G.scr(f.at(j))); P.push(G.scr(f.at(f.L.length - 1))); O.p.path(P, O.on(f), G.weld === f); },
  ice(s, f) { const q = f.ft > 0 ? f.ft / f.hold_ice() : f.ice; if (!(q > 0)) return; const r = f.L ? f.ft > 0 ? 32 : 40 : O.R(s, f) + 13, p = O.p; p.arc(s.x, s.y, r); p.ink(4, 'rgba(159,233,242,.28)', .8); p.arc(s.x, s.y, r, -TAU / 4, -TAU / 4 + TAU * clamp(q)); p.ink(5, f.ft > 0 && q < .3 ? '#ff8a66' : '#9fe9f2'); }, // 冰结到几成，冻住以后是还能撑多久
};

export const UI = {
  best: store.get('sub.best', {}), pt: {},
  init(ic) {
    this.app = el('app'); if (home.inside) G.host.next = () => { G.menu(true); this.st('menu'); this.hush(); home.send('next', { hard: G.hard0 }); }; const hud = this.hud = G.hud = new Hud({ app: this.app, cv: el('gl'), grip, tools: TOOLS.map((t, i) => ({ name: t.name, icon: ic[i] })), unit: '米', mini: [MW, MH], host: G.host });
    A.mute = hud.mute; for (const t of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, () => { if (G.state === 'menu' && !G.show.active) return; if (!A.on || A.x.state !== 'running') A.start(); }, { capture: true, passive: true }); // 直接进来时还没碰过屏幕，声音等第一次触碰再响
  },
  st(s) { this.app.dataset.s = s; }, lost(on) { this.app.classList.toggle('lost', on); },
  go(hard) { if (G.show && G.show.active) G.show.stop(); clearTimeout(this.ht); A.start(); this.lost(false); this.st('play'); G.hard0 = !!hard; G.start(hard); },
  hush() { clearTimeout(this.ht); this.ht = setTimeout(() => { if (A.on && G.state === 'menu' && !G.show.active) A.x.suspend(); }, 700); }, // 标题画面不出声，也省电
  win() { this.st('win'); },
  result(r) {
    const h = G.hard ? 'h' : 'n', o = this.best[h], K = 'CBAS', nb = !!o && r.score > o.score; this.best[h] = { score: Math.max(r.score, o ? o.score : 0), rank: o && K.indexOf(o.rank) > K.indexOf(r.rank) ? o.rank : r.rank }; if (!home.inside) store.set('sub.best', this.best); this.st('done'); A.stamp(); this.hud.win({ rank: r.rank, score: r.score, best: nb }); home.send('done', { hard: !!G.hard, rank: r.rank, score: r.score });
  },
  fail() { const f = G.open_().sort((a, b) => G.gain(b) - G.gain(a))[0]; this.hud.fail((f ? f.label + '没修完，' : '') + (G.why === 'air' ? '氧气用完了' : '沉到了压溃深度')); },
  quit() { if (!home.inside && !window.JH_BOT) { location.href = 'index.html' + location.search; return; } this.lost(false); G.menu(true); this.st('menu'); this.hush(); home.send('exit'); },

  frame(dt) {
    if (G.state !== 'play') { this.hud.frame(dt, {}); return; } const s = G.sim, xt = G.xT > 0, f = G.cur, see = xt || G.over ? [] : G.shown_(), top = xt ? null : G.lead();
    const spots = see.filter(x => x !== f || !grip.t).map(x => { const p = O.at(x); return { t: x, x: p.x, y: p.y, r: G.view === 'all' ? 22 : O.R(p, x), top: x === top }; }); if (!xt && !G.over && !f) for (const w of G.wheels) if (w.shut && w.k === G.view) { const p = O.at(w); spots.push({ t: w, x: p.x, y: p.y, r: O.R(p, w), top: !top }); }
    const bit = grip.t, h = bit && !bit.done ? bit.wheel ? [0, bit.shut ? '逆时针画圈' : '顺时针画圈'] : bit.hint() : null, m = grip.mode;
    this.hud.frame(dt, {
      main: s.d, rate: s.vs, bar: s.d / D0, low: s.d < 300 && !G.rise, gas: s.o2 < .4 ? { name: '氧气', v: s.o2 } : null, sight: xt ? 0 : G.gauge, act: G.gate() ? { text: '封舱' } : null, mini: g => this.mini(g), spots,
      cards: G.open_().map(x => ({ text: x.label, w: Math.max(1e-6, G.gain(x) * (x.fx ? 1 : .01)), t: x })), tip: h && h[0] === G.tool ? { key: bit.constructor.name + h[1], text: h[1], way: m === 'turn' ? spin(bit) : m === 'drag' ? way(bit) : m === 'trace' ? this.along(bit) : 0 } : null,
      notes: xt && G.ct >= .9 ? this.notes() : null, draw: p => { O.p = p; if (bit && !bit.done && !G.over && !(G.endT > 0)) { if (bit.wheel) O.turn(O.at(bit), bit, spin(bit)); else bit.draw(O); } else if (f && f.ft > 0) O.ice(O.at(f), f); },
    });
  },
  along(f) { const a = G.scr(f.at(f.i)), b = G.scr(f.at(f.L.length - 1)); return Math.atan2(b.y - a.y, b.x - a.x); },
  notes() { // 看穿：每处的病根、多少秒后出事；同一件事只标一张
    const seen = new Set(), F = G.open_().filter(f => f.fx || !seen.has(f.label) && seen.add(f.label)), D = F.filter(f => f.fx), best = D.length > 1 ? D.reduce((a, f) => G.gain(f) > G.gain(a) ? f : a) : null; if (!G.plan) G.forecast();
    return F.map(f => { const p = G.scr(f.view === 'spool' && G.view !== 'spool' ? CORE : f.a()); return { x: p.x, y: p.y, tool: f.hint()[0], text: f.cause, sub: f.after ? f.after() : '', top: f === best }; });
  },

  // 小图：五只圆就是五个舱，里面的水就是真实水位，虚线是漫到隔壁的门槛；红圈是出事的
  pickDial(x, y) { let r = null, d0 = 22; COMPS.forEach((c, k) => { const d = Math.hypot(x - MX(c.c[0]), y - MY(c.c[1])) - (k === CREW ? 5 : 0); if (d < d0) { d0 = d; r = k; } }); if (G.coreOpen && Math.hypot(x - MX(CORE.x), y - MY(CORE.y)) < 10) r = 'core'; return r; },
  mini(g) {
    const s = G.sim, t = G.now, run = [s.power, s.scrub && s.power, s.motorEff > .6, s.pumpEff > .5, true]; g.fillStyle = 'rgba(12,20,19,.62)'; g.beginPath(); g.roundRect(0, 0, MW, MH, 6); g.fill();
    L.links.forEach(([a, b], i) => { const shut = s.sealed[a] || s.sealed[b], q = !shut && Math.abs(s.flow[i]) > .002; g.strokeStyle = q ? '#58c8ea' : '#4a5a5a'; g.lineWidth = q ? 5 : 3; g.beginPath(); g.moveTo(MX(COMPS[a].c[0]), MY(COMPS[a].c[1])); g.lineTo(MX(COMPS[b].c[0]), MY(COMPS[b].c[1])); g.stroke(); });
    if (G.coreOpen) { g.beginPath(); g.arc(MX(CORE.x), MY(0), 6, 0, TAU); g.fillStyle = G.rise ? '#7f8f8c' : Math.sin(t * 8) > 0 ? '#ff5a3a' : '#7a2a1c'; g.fill(); }
    COMPS.forEach((c, k) => {
      const x = MX(c.c[0]), y = MY(c.c[1]), r = c.r * 12.2 - 1.5, lv = s.lv[k]; g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = s.sealed[k] ? '#2a3436' : s.power ? '#3a3e33' : '#2b1a17'; g.fill(); g.clip(); const wy = y + r - 2 * r * lv; if (lv > .01) { g.beginPath(); g.moveTo(x - r, y + r); for (let i = -r; i <= r; i += 2) g.lineTo(x + i, wy + Math.sin(t * 3 + i * .4) * .7); g.lineTo(x + r, y + r); g.closePath(); g.fillStyle = lv >= LINE ? '#2f8fd8' : '#2ba0c8'; g.fill(); }
      const sy = y + r - 2 * r * SILL; g.strokeStyle = '#f0b323'; g.lineWidth = 1; g.setLineDash([3, 2.5]); g.beginPath(); g.moveTo(x - r, sy); g.lineTo(x + r, sy); g.stroke(); g.setLineDash([]); g.restore();
      const bad = !s.sealed[k] && (!run[k] || lv >= LINE || s.net[k] > .008); g.beginPath(); g.arc(x, y, r, 0, TAU); g.lineWidth = bad || G.view === k ? 3 : 1.8; g.strokeStyle = bad ? '#ff5a3a' : G.view === k ? '#fff4d2' : 'rgba(236,232,214,.6)'; g.stroke(); if (s.sealed[k]) { g.beginPath(); g.moveTo(x - r * .5, y - r * .5); g.lineTo(x + r * .5, y + r * .5); g.moveTo(x + r * .5, y - r * .5); g.lineTo(x - r * .5, y + r * .5); g.strokeStyle = '#b9c4c5'; g.stroke(); }
    });
  },
};
// 标题画面的机位：整条船（连同慢慢摆动的幅度）刚好放进屏幕右边 46%–100%，主界面的色板在左边
UI.title = function () {
  const w = G.w, h = G.h, id = w + ',' + h; if (this.ti && this.ti.id === id) return this.ti; const P = this.hull ||= G.boat.hull(), F = h / 2 / Math.tan(18 * Math.PI / 180), az = .13, el = .05, look = [-.9, .1, 0], p = Math.max(6, h * .04), R = { l: w * .46 + p, r: w - p, t: p, b: h - p };
  const V3 = []; for (const a of [-az, 0, az]) for (const e of [-el, 0, el]) { const z = G.face(a, e), m = Math.hypot(z.x, z.z), X = [z.z / m, 0, -z.x / m], Y = [-z.y * z.x / m, m, -z.y * z.z / m]; for (const q of P) { const o = q.map((v, i) => v - look[i]), dot = b => o[0] * b[0] + o[1] * b[1] + o[2] * b[2]; V3.push([dot(X), dot(Y), o[0] * z.x + o[1] * z.y + o[2] * z.z]); } }
  const box = d => { let l = 1e9, r = -1e9, t = -1e9, b = 1e9; for (const [x, y, z] of V3) { const k = F / Math.max(.5, d - z); l = Math.min(l, x * k); r = Math.max(r, x * k); t = Math.max(t, y * k); b = Math.min(b, y * k); } return { l, r, t, b }; }; let a = 5, c = 90; for (let i = 0; i < 26; i++) { const d = (a + c) / 2, q = box(d); q.r - q.l > R.r - R.l || q.t - q.b > R.b - R.t ? a = d : c = d; }
  const q = box(c); return this.ti = { id, d: c, look, az, el, x: (R.l + R.r) / 2 - (q.l + q.r) / 2, y: (R.t + R.b) / 2 + (q.t + q.b) / 2 };
};
// 船和舱放多大、放哪：几个圆（会坏的那一片和手轮）一起放大，直到碰上界面或屏幕边。at 是世界坐标，放到屏幕的 x, y，每单位 s 像素。
// 圆写成 [x, y, 半径, z, 另留几像素]：离镜头近的东西看着更靠外，要按 z 折算；镜头稍微俯看，近的还会往下移
UI.put = function (v) {
  const B = this.hud.box; if (this.id !== B.id) { this.id = B.id; this.pt = {}; } if (this.pt[v]) return this.pt[v]; const w = B.W, h = B.H, all = v === 'all', W = k => { const p = G.wheels[k].a(); return [p.x, p.y, .22, p.z, all ? 2 : 4]; }, Q = B.solid;
  const C = all ? [...COMPS.map((c, k) => [c.c[0], c.c[1], k < 4 ? 1.09 : 1.2, .1, k < 4 ? 13 : 0]), ...L.pane.map(p => [COMPS[4].c[0] + p[0], p[1], 0, p[2], 18]), ...[0, 1, 2, 3].map(W)] : v === 'core' ? [[CORE.x, CORE.y, .82, .5, 4]] : v === 'spool' ? [[CORE.x, CORE.y, .50, .1, 4]] : [[COMPS[v].c[0], COMPS[v].c[1], COMPS[v].r * .97, .1, 6], ...(v < 4 ? [W(v)] : [])], tx = all ? .05 : 0, ty = all ? .06 : .07, at = all ? [.09, 0] : [C[0][0], C[0][1]];
  const ok = (x, y, s) => C.every(c => { const z = c[3] - .1, e = s / (1 - z * s * .65 / h), X = x + (c[0] - at[0] - z * tx) * e, Y = y - (c[1] - at[1] - z * ty) * e, r = c[2] * e + c[4]; return X - r > 0 && X + r < w && Y - r > 0 && Y + r < h && Q.every(q => Math.hypot(Math.max(q.l - X, 0, X - q.r), Math.max(q.t - Y, 0, Y - q.b)) > r); });
  const n = Math.max(12, w / 64); let b = { x: w / 2, y: h / 2, s: 1 }; const scan = (x0, x1, y0, y1, d) => { for (let x = x0; x <= x1; x += d) for (let y = y0; y <= y1; y += d) if (ok(x, y, b.s * 1.004)) { let a = b.s * 1.004, c = 900; for (let i = 0; i < 12; i++) { const m = (a + c) / 2; ok(x, y, m) ? a = m : c = m; } b = { x, y, s: a }; } }; scan(w * .15, w * .85, h * .2, h * .85, n); scan(b.x - n, b.x + n, b.y - n, b.y + n, n / 4); return this.pt[v] = { ...b, at };
};
