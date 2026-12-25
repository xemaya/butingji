// 界面接线：把这一帧的状态整理成 ../hud.js 要的数据，和主界面说话。按钮、布局、点按规则都在 hud.js，这里不做
import { TAU } from '../kit.js';
import { Hud, link } from '../hud.js';
import { S as A } from './audio.js';
import { L } from './layout.js';
import { START } from './sim.js';
import { TOOLS } from './tools.js';
import { G } from './game.js';
import { grip, size } from './bite.js';
const W = 118, H = 56, R = (f, s) => Math.max(24, size(f) * s.k * 1.3 + 7); // 小图的大小；圈的半径

// 主界面发来的消息。start 的 best 是以前的最高分
export const home = link('__ID__', { start(hard, best) { UI.best = best || 0; UI.go(hard); }, show: () => G.show.start(), stop: () => G.show.stop(), mute: v => G.hud.setMute(v) });

export const UI = {
  best: 0,
  init(icons) {
    if (home.inside) G.host.next = () => { G.menu(); home.send('next', { hard: G.hard }); };
    G.hud = new Hud({ app: document.getElementById('app'), cv: document.getElementById('gl'), grip, tools: TOOLS.map((t, i) => ({ name: t.name, icon: icons[i] })), unit: '转', mini: [W, H], host: G.host });
    A.mute = G.hud.mute; for (const t of ['pointerup', 'keydown']) addEventListener(t, () => G.state !== 'menu' && A.start(), true); // 浏览器要等第一次触碰才许出声
  },
  go(hard) { if (G.show.active) G.show.stop(); A.start(); G.start(hard); },
  quit() { if (!home.inside && !window.JH_BOT) { location.href = 'index.html' + location.search; return; } G.menu(); home.send('exit'); },
  result() { // 修好或停机，出结算
    if (G.state === 'lost') { G.hud.fail('主轴停了'); return; } const { rank, score } = G.res; A.stamp(); G.hud.win({ rank, score, best: this.best > 0 && score > this.best }); this.best = Math.max(this.best, score); home.send('done', { hard: G.hard, rank, score });
  },
  frame(dt) {
    if (G.state !== 'play') { G.hud.frame(dt, {}); return; } const s = G.sim, bit = grip.t, see = G.xT > 0, top = G.first(), F = G.faults.map(f => ({ t: f, ...G.scr(f.mid ? f.mid() : f.a()) }));
    G.hud.frame(dt, {
      main: s.v, rate: s.rate, bar: s.v / START, low: s.v < 250, sight: see ? 0 : G.gauge, mini: g => this.mini(g),
      cards: G.faults.map(f => ({ text: f.label, w: G.gain(f), t: f })),
      spots: see || bit ? [] : F.map(q => ({ t: q.t, x: q.x, y: q.y, r: R(q.t, q), top: q.t === top })),
      tip: bit && !bit.done ? { key: bit.constructor.name + bit.st, text: bit.text, way: bit.by === 'trace' ? this.along(bit) : bit.way || 0 } : null,
      notes: see && G.ct >= 1 ? F.map(q => ({ x: q.x, y: q.y, tool: q.t.need(), text: q.t.cause, top: q.t === top })) : null,
      draw: pen => { if (bit && !bit.done && G.fl >= 1) { const q = G.scr(bit.a()); bit.draw(pen, q, R(bit, q)); } },
    });
  },
  along(f) { const a = G.scr(f.a()), b = G.scr(f.at(f.i + 8)); return Math.atan2(b.y - a.y, b.x - a.x); },
  mini(g) { // 右上角的小图：六个点就是六处，坏了变红
    g.fillStyle = 'rgba(12,20,19,.72)'; g.beginPath(); g.roundRect(0, 0, W, H, 6); g.fill(); g.fillStyle = '#7f8f8c'; g.fillRect(8, H / 2 - 2, W - 16, 4);
    for (const k of ['Nut', 'Cart', 'Seam', 'Block', 'Cup', 'Pin']) { const [x, y] = k === 'Seam' ? L.Seam[1] : L[k], bad = G.faults.some(f => f.constructor.name === k); g.beginPath(); g.arc(W / 2 + x * 17, H / 2 - y * 17, 6.5, 0, TAU); g.fillStyle = bad ? '#ff5a3a' : '#3a443c'; g.fill(); }
  },
};
