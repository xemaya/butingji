// V8 这边的界面接线：把这一帧的状态整理成 ../hud.js 要的数据，右上角的赛道小图怎么画，坏处的圈和箭头怎么画
import { TAU, clamp, lerp } from '../kit.js';
import { TOOLS } from './tools.js';
import { Hud, store, link } from '../hud.js';
import { S as A } from './audio.js';
import L from './layout.js';
import { D0, WARN, LAP } from './sim.js';
import { G } from './game.js';
import { grip, size, way, spin } from './bite.js';

const FACE = 'assets/v8/ye-', el = id => document.getElementById(id), MW = 118, MH = 78;
export const home = link('v8', { start(hard, best) { const h = hard ? 'h' : 'n', o = UI.best[h]; if (best > (o ? o.score : 0)) UI.best[h] = { score: best }; UI.go(hard); }, show: () => G.show.start(), stop: () => G.show.stop(), mute: v => G.hud.setMute(v) }); // 主界面发来的消息

// 每处坏的在画面里怎么画。圈和箭头的画法都在 hud.pen
const O = {
  at: f => G.scr(f.a()), R: (s, f) => Math.max(24, size(f) * s.k * 1.25 + 7), on: f => grip.t === f && G.fl >= 1, was: f => G.now - (f.bt || 0), busy: f => O.on(f) && grip.touch && G.hud.idle < 1.2,
  mark(s, f) { const r = O.R(s, f); O.p.mark(s.x, s.y, r, O.on(f), O.was(f)); return r; }, gauge(s, q, f) { const r = O.mark(s, f); O.p.gauge(s.x, s.y, r, q); }, ring(s, f) { O.p.ring(s.x, s.y, O.R(s, f), true); },
  turn(s, f, d) { if (f.p > 0) O.gauge(s, f.p, f); else O.mark(s, f); if (!O.busy(f)) O.p.turn(s.x, s.y, O.R(s, f), d); }, arrow(s, f) { if (!O.busy(f)) O.p.arrow(s.x, s.y, O.R(s, f), way(f)); }, link: (a, b) => O.p.link(a, b), bit: f => O.on(f),
  beat(s, q, n, m, hot, f) { O.mark(s, f); O.p.beat(s.x, s.y, O.R(s, f), q, n, m, hot); }, level(s, q, m) { O.p.level(Math.max(G.hud.box.bite.l + 6, s.x - 124), s.y, q, m); },
  path(f) { const P = [O.at(f)]; for (let j = Math.floor(f.i) + 3; j < f.L.length - 1; j += 3) P.push(G.scr(f.at(j))); P.push(G.scr(f.at(f.L.length - 1))); O.p.path(P, O.on(f), G.weld === f); },
  shut(s, f) { const p = O.p, r = O.R(s, f) + 11; p.arc(s.x, s.y, r); p.ink(5, '#ff5a3a', .9); }, // 活塞顶上来了，这时候拔不动：外面套一圈红
};

// 赛道小图：折线抹圆，弯段加粗；亮点是自己，红点是后车
const MP = (() => { const P = L.map.map(([x, y]) => [8 + x * (MW - 16), 6 + y * (MH - 12)]), n = P.length, o = []; for (let i = 0; i < n; i++) for (let j = 0; j < 12; j++) { const t = j / 12, g = k => P[(i + k + n) % n], a = g(-1), b = g(0), c = g(1), d = g(2); o.push([0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t))); } return o; })();
const TS = [0]; for (const q of L.track) TS.push(TS[TS.length - 1] + q[1]); const C = L.corners, MF = [C[2][1] - 1, ...C.flat()]; // 时间 → 小图上走了几成
const mf = s => { s = (s % LAP + LAP) % LAP; let i = 0; while (i < TS.length - 2 && s >= TS[i + 1]) i++; return (lerp(MF[i], MF[i + 1], (s - TS[i]) / (TS[i + 1] - TS[i])) + 1) % 1; }, mp = f => { const x = (f % 1 + 1) % 1 * MP.length, i = x | 0, a = MP[i], b = MP[(i + 1) % MP.length]; return [lerp(a[0], b[0], x - i), lerp(a[1], b[1], x - i)]; };

export const UI = {
  best: store.get('v8.best', {}), told: store.get('v8.told', {}), // told：来电、点工具、松油，教过的就不再教
  tell(k) { this.told[k] = 1; if (!window.JH_BOT) store.set('v8.told', this.told); },
  init(ic) {
    this.app = el('app'); if (home.inside) G.host.next = () => { G.menu(true); this.st('menu'); this.hush(); home.send('next', { hard: G.hard0 }); }; const hud = this.hud = G.hud = new Hud({ app: this.app, cv: el('gl'), grip, tools: TOOLS.map((t, i) => ({ name: t.name, icon: ic[i] })), unit: '米', mini: [MW, MH], host: G.host, partner: { name: '小野', text: '松油', face: { calm: FACE + 'calm.webp', alert: FACE + 'shout.webp', panic: FACE + 'shout.webp', joy: FACE + 'joy.webp' } } });
    A.mute = hud.mute; for (const t of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, () => { if (G.state === 'menu' && !G.show.active) return; if (!A.on || A.x.state !== 'running') A.start(); }, { capture: true, passive: true }); // 直接进来时还没碰过屏幕，声音等第一次触碰再响
  },
  st(s) { this.app.dataset.s = s; }, lost(on) { this.app.classList.toggle('lost', on); },
  go(hard) { if (G.show && G.show.active) G.show.stop(); clearTimeout(this.ht); A.start(); this.lost(false); this.st('play'); G.hard0 = !!hard; G.start(hard); },
  hush() { clearTimeout(this.ht); this.ht = setTimeout(() => { if (A.on && G.state === 'menu' && !G.show.active) A.x.suspend(); }, 700); }, // 标题画面不出声，也省电
  win() { this.st('win'); },
  result(r) {
    const h = G.hard ? 'h' : 'n', o = this.best[h], K = 'CBAS', nb = !!o && r.score > o.score; this.best[h] = { score: Math.max(r.score, o ? o.score : 0), rank: o && K.indexOf(o.rank) > K.indexOf(r.rank) ? o.rank : r.rank }; if (!home.inside) store.set('v8.best', this.best); this.st('done'); A.stamp(); this.hud.win({ rank: r.rank, score: r.score, best: nb, find: 'assets/v8/ring-k.webp' }); home.send('done', { hard: !!G.hard, rank: r.rank, score: r.score });
  },
  fail() { const f = G.hid || G.open_().sort((a, b) => G.gain(b) - G.gain(a))[0]; this.hud.fail(G.burnt ? '开了三次锅，发动机烧坏了' : (f ? f.hid ? '没找到坏在哪，' : f.label + '没修完，' : '') + '被超过了'); },
  quit() { if (!home.inside && !window.JH_BOT) { location.href = 'index.html' + location.search; return; } this.lost(false); G.menu(true); this.st('menu'); this.hush(); home.send('exit'); },

  frame(dt) {
    if (G.state !== 'play') { this.hud.frame(dt, {}); return; } const s = G.sim, dark = G.dark, f = G.cur, see = dark || G.over ? [] : G.shown_(), top = dark ? null : G.lead(), spots = see.filter(x => x !== f || !grip.t).map(x => { const p = O.at(x); return { t: x, x: p.x, y: p.y, r: G.view === 'all' && !G.cur ? 22 : O.R(p, x), top: x === top }; });
    const bit = grip.t, h = bit && !bit.done ? bit.hint() : null, m = grip.mode;
    this.hud.frame(dt, {
      main: G.led, rate: s.vs, bar: G.led / D0, low: G.led < 25, mini: g => this.mini(g), spots, look: !!G.hid && !dark && !G.over, seeing: dark, ask: G.see ? '哪个不对劲？' : '',
      act: G.over || G.shy ? null : { v: Math.min(1, s.T), line: WARN, on: s.lift, stuck: G.e.stuck ? '踏板踩死了，松不开！' : s.cut > 0 ? '发动机断了，等等！' : '' }, // 头像那一圈就是水温
      cards: G.open_().map(x => ({ text: x.label, w: Math.max(1e-6, G.gain(x) * (x.fx ? 1 : .01)) * (x.hid ? 50 : 1), t: x })), tip: h && h[0] === G.tool ? { key: bit.constructor.name + h[1], text: h[1], way: m === 'turn' ? spin(bit) : m === 'drag' ? way(bit) : m === 'trace' ? this.along(bit) : 0 } : null,
      draw: p => { O.p = p; if (bit && !bit.done && !G.over && !dark && !(G.endT > 0)) bit.draw(O); },
    });
    const H = this.hud, l = H.les; if (l) { this.lf = 1.2; H.face(l.st ? 'joy' : 'alert'); } else if (this.lf > 0 && (this.lf -= dt) <= 0 && !(H.pals && H.sayT > 0)) H.face('calm'); // 教松油：水温红着是急的，退下来才笑，松手以后再笑一会儿
  },
  along(f) { const a = G.scr(f.at(f.i)), b = G.scr(f.at(f.L.length - 1)); return Math.atan2(b.y - a.y, b.x - a.x); },
  mini(g) {
    const s = G.sim, t = G.now, n = MP.length, line = (a, b, w, c) => { g.beginPath(); for (let i = Math.floor(a * n); i <= b * n; i++) { const p = MP[(i + n) % n]; g.lineTo(p[0], p[1]); } g.strokeStyle = c; g.lineWidth = w; g.stroke(); }; g.fillStyle = 'rgba(12,20,19,.62)'; g.beginPath(); g.roundRect(0, 0, MW, MH, 6); g.fill(); g.lineCap = 'round'; g.lineJoin = 'round';
    line(0, 1, 3, 'rgba(236,232,214,.55)'); const q = mf(s.s), nx = s.next; L.corners.forEach(([a, b], i) => { const here = q >= a - .02 && q <= b, soon = nx >= 0 && nx < 3 && Math.abs(((a - q) % 1 + 1) % 1) < .12; line(a, b, 8, here || soon ? '#ffd77a' : 'rgba(255,215,122,.42)'); });
    const dot = (f, r, c) => { const [x, y] = mp(f); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = '#0c1413'; g.fill(); g.beginPath(); g.arc(x, y, r - 1.8, 0, TAU); g.fillStyle = c; g.fill(); }; dot(q - .035 - clamp(G.led / 160) * .20, 5.4, G.led < 25 && Math.sin(t * 10) > 0 ? '#ffb0a0' : '#ff5a3a'); dot(q, 6.6, '#fff');
  },
};
