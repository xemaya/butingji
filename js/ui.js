// 发动机这边的界面接线：把这一帧的状态整理成 hud.js 要的数据，右上角的点火环怎么画，零件旁边画什么圈和箭头。
// 点按规则、工具栏、故障牌、暂停和结算都在 hud.js，两台机器共用
import { TAU, clamp, lerp } from './kit.js';
import { G, ALT } from './game.js';
import { Hud, store, link } from './hud.js';
import { N, th } from './engine.js';
import { A } from './audio.js';
import { TOOLS, CO } from './tools.js';
import { Buzz, feel } from './feel.js';
import { grip, size, way, spin } from './engine-bite.js';
const el = id => document.getElementById(id), M = 84, BONE = '#fff4d2', RED = '#ff5a3a', K = 'CBAS'; // M 点火环的边长
export const home = link('engine', { start: (h, best) => { UI.old = best; UI.want(h ? 'h' : 'n'); }, mute: v => UI.hud ? UI.hud.setMute(v) : store.set('mute', !!v), show: () => UI.want('show'), stop: () => { UI.next = null; if (G.show) G.show.stop(); } });

// 每处坏的在画面里怎么画。圈和箭头的画法都在 hud.pen，两台机器一样
const O = {
  at: f => G.scr(f.a()), R: (s, f) => Math.max(22, size(f) * s.k * 1.2 + 7), on: f => grip.t === f && G.fl >= 1, busy: f => O.on(f) && grip.touch && G.hud.idle < 1.2,
  mark(s, f) { const r = O.R(s, f); O.p.mark(s.x, s.y, r, O.on(f), G.now - (f.bt || 0)); return r; }, gauge(s, q, f) { const r = O.mark(s, f); if (q > .01) O.p.gauge(s.x, s.y, r, q); },
  turn(s, f) { O.gauge(s, f.p, f); if (!O.busy(f)) O.p.turn(s.x, s.y, O.R(s, f), spin(f)); },
  pull(s, f, q) { O.gauge(s, q, f); if (!O.busy(f)) O.p.arrow(s.x, s.y, O.R(s, f), way(f)); },
  home(s, f) { const j = f.jaw && G.scr(f.jaw); O.p.ring(s.x, s.y, 26, true); if (j && Math.hypot(j.x - s.x, j.y - s.y) > 92) O.p.arrow(j.x, j.y, 28, way(f)); }, // 新零件夹在钳口上，往孔里送
  seam(f) { if (G.tool === CO) { const s = O.at(f); O.gauge(s, clamp((1.05 - G.e.cyls[f.k].temp) / .53), f); return; } const P = [O.at(f)]; for (let j = Math.floor(f.i) + 3; j < f.L.length - 1; j += 3) P.push(G.scr(f.at(j))); P.push(G.scr(f.at(f.L.length - 1))); O.p.path(P, O.on(f), G.weld === f); },
  beat(s, q, n, m, hot, f) { O.mark(s, f); O.p.beat(s.x, s.y, O.R(s, f), q, n, m, hot); },
  orbit(c, r, a, s, n, m, hot, f) { const p = O.p, g = p.g, R = O.R(s, f); p.arc(c.x, c.y, r); p.ink(2, BONE, .4); if (hot) { p.arc(s.x, s.y, R); g.fillStyle = 'rgba(255,75,43,.45)'; g.fill(); } O.mark(s, f); p.hot = hot; p.arc(c.x + Math.cos(a) * r, c.y - Math.sin(a) * r, 11); g.fillStyle = '#ffd21f'; g.fill(); p.ink(3, '#101816'); for (let i = 0; i < m; i++) { p.arc(c.x + (i - (m - 1) / 2) * 22, c.y + r * .42, 7); g.fillStyle = i < n ? '#ffd77a' : 'rgba(12,20,19,.8)'; g.fill(); p.ink(2, BONE); } }, // 黄点绕着机匣走，走到顶上那一圈里就敲；中间的点是敲了几下
};

export const UI = {
  next: null, ready: false, old: null, // old 主界面带来的历史最高分
  init(ic) {
    this.app = el('app'); const hud = this.hud = G.hud = new Hud({ app: this.app, cv: el('gl'), grip, tools: TOOLS.map((t, i) => ({ name: t.name, icon: ic[i] })), unit: '米', mini: [M, M], host: G.host });
    feel(G, A, { way: spin, nth: () => { const f = grip.t; return f && f.n || 1; }, hot: () => { const f = grip.t; return f ? clamp(Math.max((G.e.cyls[f.k].temp - .3) / .55, f.hp > 0 ? .45 + f.hp * .55 : 0)) : 0; } });
    if (home.inside) G.host.next = () => this.quit('next'); A.mute = hud.mute; for (const t of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, () => { if (G.state === 'title' && !G.show.active && !A.on) return; if (!A.on) A.start(); else if (A.x.state !== 'running' && !window.JH_NAP) A.x.resume(); }, { capture: true, passive: true }); // 直接进来时还没碰过屏幕，声音等第一次触碰再响
  },
  want(k) { if (!this.ready) { this.next = k; return; } this.next = null; if (k === 'show') G.show.start(); else { if (G.show.active) G.show.stop(true); A.start(); G.start(k === 'h'); } }, // 还没载完就点了开始，载完马上开修
  st(s) { this.app.dataset.s = s; },
  play() { this.st('play'); this.hud.start(G.hard); }, win() { this.st('win'); }, quit(m = 'exit') { this.st('title'); this.hud.stop(); G.title(); home.send(m); }, // 回到标题画面，不重新载入
  // 成绩和主界面存在同一个地方，格式也一样；放在主界面里时由它来存
  result(r) { const k = G.hard ? 'h' : 'n', B = store.get('best', {}), o = B[k], m = this.old ?? (o ? o.score : 0), nb = m > 0 && r.score > m; if (this.old != null) this.old = Math.max(m, r.score); if (!home.inside) { B[k] = { score: Math.max(r.score, o ? o.score : 0), rank: o && K.indexOf(o.rank) > K.indexOf(r.rank) ? o.rank : r.rank }; store.set('best', B); } this.st('done'); A.stamp(); this.hud.win({ rank: r.rank, score: r.score, best: nb }); home.send('done', { hard: !!G.hard, rank: r.rank, score: r.score }); },
  fail() { const T = Object.entries(G.loss).sort((a, b) => b[1] - a[1])[0]; this.st('done'); this.hud.fail(T ? `${T[0]}没及时修，掉了 ${Math.round(T[1])} 米` : '高度用完了'); },
  say(s, m) { this.hud.say(s, m); },

  // ---- 屏幕上哪块是空的 ----
  free() { const B = this.hud.box.open, c = this.hud.W / 2, k = Math.min(c - B.l, B.r - c); return { l: c - k, r: c + k, t: this.hud.box.solid[1].b + 6, b: B.b - (this.hud.H < 330 ? 11 : 0) }; }, // 看全机、看一个缸时，机器放这里：故障牌下面、工具栏上面，左右对着工具栏居中
  hold() { return this.hud.box.bite; }, // 咬住以后，零件放这里
  stage() { return { l: G.w * .475, r: G.w * .985, t: G.h * .17, b: G.h * .965 }; }, // 标题画面：右边 46% 到 100%

  frame(dt) {
    const hud = this.hud; Buzz.on = hud.buz; if (G.state !== 'play') { hud.frame(dt, {}); return; } const xt = G.xT > 0, L = xt || G.over ? [] : G.faults.filter(f => !f.done), top = xt ? null : G.lead(), bit = grip.t, m = grip.mode, live = bit && !bit.done && !G.over && !(G.endT > 0), h = live ? G.tool === CO ? '按住' : bit.hint() : '';
    const see = L.filter(f => f !== bit && (G.view === 'crank') === (f.view === 'crank') && G.told(f) && (f === top || !f.row || !top || f.constructor !== top.constructor));
    hud.frame(dt, { // 矮屏上提示牌和油压条在同一个位置，提示牌在就先不画油压
      main: G.alt, rate: G.vs, bar: G.alt / ALT, low: G.alt < 400, gas: G.oil < .6 && !(hud.H < 330 && !hud.e.tip.classList.contains('off')) ? { name: '油压', v: G.oil } : null, sight: xt ? 0 : G.gauge, mini: g => this.mini(g),
      cards: G.faults.filter(f => !f.done).map(f => ({ text: G.told(f) ? f.name : f.label, w: Math.max(1e-6, G.gain(f)), t: f })),
      spots: see.map(f => { const s = O.at(f); return { t: f, x: s.x, y: s.y, r: G.view === 'all' ? 19 : O.R(s, f), top: f === top }; }),
      tip: h ? { key: bit.constructor.name + h, text: h, way: m === 'turn' ? spin(bit) : m === 'drag' ? way(bit) : m === 'trace' ? this.along(bit) : 0 } : null,
      notes: xt && G.ct >= .9 ? this.notes() : null, draw: p => { O.p = p; if (live && !G.hard && (G.ct > .5 || G.relay)) bit.draw(O); },
    });
  },
  along(f) { const a = G.scr(f.at(Math.floor(f.i))), b = G.scr(f.at(Math.min(f.L.length - 1, Math.floor(f.i) + 14))); return Math.atan2(b.y - a.y, b.x - a.x); },
  notes() { const seen = new Set(), F = G.live().filter(f => f.drain || !seen.has(f.label) && seen.add(f.label)), D = F.filter(f => f.drain), best = D.length > 1 ? D.reduce((a, f) => G.gain(f) > G.gain(a) ? f : a) : null; return F.map(f => { const p = O.at(f); return { x: p.x, y: p.y, tool: f.need(), text: f.cause || f.label, top: f === best }; }); }, // 看穿：每处的病根，最该先救的那张是红的

  // ---- 点火环：九个点就是九个缸，点着就亮；发红是过热，空圈是没点着。中间是前盖 ----
  pickDial(x, y) { x -= M / 2; y = M / 2 - y; if (Math.hypot(x, y) < 15) return 'front'; let k = 0, m = -9; for (let i = 0; i < N; i++) { const d = x * Math.cos(th(i)) + y * Math.sin(th(i)); if (d > m) { m = d; k = i; } } return k; },
  mini(g) {
    const C = M / 2, F = G.faults.some(f => !f.done && typeof f.view !== 'number'), blink = Math.sin(G.now * 9) > -.2, dot = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); }; dot(C, C, C); g.fillStyle = 'rgba(12,20,19,.82)'; g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 11px B612,sans-serif';
    for (let k = 0; k < N; k++) {
      const c = G.e.cyls[k], a = th(k), x = C + Math.cos(a) * 31, y = C - Math.sin(a) * 31, w = G.works(k), h = clamp((c.temp - .6) / .5), fire = G.faults.some(f => !f.done && f.k === k && f.hp > 0); if (h > 0) { dot(x, y, 9.8); g.strokeStyle = `rgba(255,${120 - h * 70 | 0},40,${.35 + h * .65})`; g.lineWidth = 2; g.stroke(); } dot(x, y, 8.5);
      if (w && !fire) { const b = c.beat || 0; g.fillStyle = `rgb(${lerp(58, 255, b) | 0},${lerp(68, 246, b) | 0},${lerp(60, 205, b) | 0})`; g.fill(); g.fillStyle = b > .4 ? '#101816' : '#ece8d6'; } else { g.fillStyle = fire && blink ? '#a5260e' : '#0c1413'; g.fill(); g.strokeStyle = blink ? RED : '#7a2a1c'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#ffb09a'; } g.fillText(k + 1, x, y + .7);
      if (G.view === k) { g.strokeStyle = BONE; g.lineWidth = 2; g.beginPath(); g.arc(C, C, C - 1.2, -a - .28, -a + .28); g.stroke(); }
    }
    dot(C, C, 13); g.fillStyle = F && blink ? '#a5260e' : '#3a443c'; g.fill(); g.strokeStyle = F ? RED : typeof G.view === 'string' && G.view !== 'all' ? BONE : '#7f8f8c'; g.lineWidth = 1.8; g.stroke();
  },
};
