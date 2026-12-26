// 界面接线：把这一帧的状态整理成 ../hud.js 要的数据，和主界面说话。按钮、布局、点按规则都在 hud.js，坏处的圈和箭头在 ../chain.js
import { TAU, clamp } from '../kit.js';
import { shots, marks as O, draw, offer, tip } from '../chain.js';
import { Hud, store, link } from '../hud.js';
import { S as A } from './audio.js';
import { L, N } from './layout.js';
import { TUNE } from './sim.js';
import { TOOLS, GR, IW, PU } from './tools.js';
import { G } from './game.js';
import { grip } from './bite.js';
const W = 104, H = 62, NAME = { spring: '弹簧', glass: '新玻璃', pane: '玻璃片' }, FACE = 'assets/vault/ye-', LIN = 'assets/cipher/lin-calm.webp', faces = { calm: FACE + 'calm.webp', alert: FACE + 'shout.webp', panic: FACE + 'gasp.webp', joy: FACE + 'joy.webp' };

// 主界面发来的消息。start 的 best 是以前的最高分
export const home = link('vault', { start(hard, best) { UI.best = best || 0; UI.go(hard); }, show: () => G.show.start(), stop: () => G.show.stop(), mute: v => G.hud.setMute(v) });

export const UI = {
  best: 0, told: store.get('vault.told', {}), // 教过的就不再教
  tell(k) { this.told[k] = 1; if (!window.JH_BOT) store.set('vault.told', this.told); },
  init(icons, parts) {
    this.parts = parts;  if (home.inside) G.host.next = () => { G.menu(); home.send('next', { hard: G.hard }); };
    G.hud = new Hud({ app: document.getElementById('app'), cv: document.getElementById('gl'), grip, tools: TOOLS.map((t, i) => ({ name: t.name, icon: icons[i] })), unit: '秒', mini: [W, H], host: G.host, parts: GR, partner: { name: '小野', flip: ['别抖', '省气'], face: faces } });
    A.mute = G.hud.mute; for (const t of ['pointerup', 'keydown']) addEventListener(t, () => G.state !== 'menu' && A.start(), true); // 浏览器要等第一次触碰才许出声
  },
  go(hard) { if (G.show.active) G.show.stop(); A.start(); G.start(hard); },
  quit() { if (!home.inside && !window.JH_BOT) { location.href = 'index.html' + location.search; return; } G.menu(); home.send('exit'); },
  finish() { // 门开了：说两句，电话响了，再出结算。没开就直接出结算
    if (G.state === 'lost') { G.hud.fail(G.why === 'lock' ? '门锁死了，凿墙救人' : '气用完了，凿墙救人'); return; }
    G.hud.call([{ who: 'partner', text: '门开了！账本也在。', mood: 'joy' }, { who: 'mate', text: '电话响了，是账本上的号码。', mood: 'alert' }, { name: '林姐', face: LIN, text: '我是报务员林姐。' }], () => this.result());
  },
  result() { if (G.state !== 'win') return; const { rank, score, note } = G.res; A.stamp(); G.hud.win({ rank, score, note, best: this.best > 0 && score > this.best, find: 'assets/crew/ring-e.svg' }); this.best = Math.max(this.best, score); home.send('done', { hard: G.hard, rank, score }); },
  frame(dt) {
    if (G.state !== 'play') { G.hud.frame(dt, {}); return; } const s = G.sim, bit = grip.t, near = !!G.cur, dark = G.dark, see = dark || G.over ? [] : G.shown_(), top = dark ? null : G.lead(), k = offer(), sc = G.scan, aid = shots.look(!dark && !G.over && G.view === 'all'), quiet = G.quiet;
    const spots = see.filter(x => (x !== G.cur || !bit) && G.fog.of(x) < .6).map(x => { const p = O.at(x); return { t: x, x: p.x, y: p.y, r: G.view === 'all' && !near ? 22 : O.R(p, x), top: x === top }; });
    G.hud.frame(dt, {
      main: s.air, rate: quiet || dark ? 0 : s.rate, bar: clamp(s.air / TUNE.air[s.k]), low: s.air < 45, drop: s.on === false && s.st > .5, mini: g => this.mini(g), spots,
      act: G.over || G.shy ? null : { v: Math.min(1, s.q), line: s.limit, on: s.on, rise: true }, // 头像那一圈就是门震得多厉害，红线会跟着玻璃往下挪
      part: k && !G.over && !dark ? { icon: this.parts[k.k], name: NAME[k.k], t: k.t, held: !!G.got } : null,
      cards: G.open_().filter(x => !G.blocked(x)).map(x => ({ text: x.label, w: Math.max(1e-6, G.gain(x) * (x.spare ? .01 : 1)), t: x })), tip: tip(bit), shots: shots.pips(),
      fog: G.fog.look(see), hunt: sc && sc.x.on ? sc.x.look : null, aid, // fog、hunt、aid 界面不用，自动测试看它们
      draw: p => {
        if (sc && sc.x.on) sc.x.draw(p); const kw = G.faults.find(x => x.x && x.x.found && x.x.win); if (kw) kw.x.frame(p); if (aid && G.tool === PU && !bit && !s.still && !near && !G.fog.air) shots.draw(p); if (!G.close) G.fog.mark(p, see); if (!G.over && !dark && !(G.endT > 0)) draw(p, bit); this.gear(p, bit); this.pulse(p, bit);
      },
    });
  },
  pulse(p, f) {
    if (!f || f.done || G.fl < 1 || !p.g) return;
    const tap = G.accent(f);
    const clack = f.main && (f.armed > G.now || f.drive) && !G.e.dry && !G.e.jam;
    if (!tap && !clack) return;
    const q = G.scr(f.a()), r = O.R(q, f) + (tap ? 9 : 21);
    const g = p.g, phase = 1 - (G.tk % 1), hot = clack || G.inTime();
    g.save();
    g.beginPath(); g.arc(q.x, q.y, r + (tap ? phase * 23 : 0), 0, TAU);
    g.strokeStyle = hot ? '#84ffe0' : '#fff3ce'; g.lineWidth = hot ? 5 : 2; g.globalAlpha = hot ? .96 : .65;
    g.stroke(); g.restore();
  },
  // 扳手现在是哪一档：轻拧是跟着拇指走的一小段细青弧；冲起来整个圈变成粗黄圈，跟着哒哒哒一下一下往外顶。只在扳手咬着画圈的时候有
  gear(p, f) { if (!f || G.fl < 1 || grip.mode !== 'turn' || G.tool !== IW || !p.g) return; const g = p.g, q = G.scr(f.a()), r = O.R(q, f) + 13, h = G.hit, a = grip.ang; g.save(); g.lineCap = 'round'; if (h) { const b = 1 - clamp((G.now - (G.beat || 0)) / .07); g.strokeStyle = '#ffc21f'; g.lineWidth = 7 + 3 * b; g.beginPath(); g.arc(q.x, q.y, r + 5 * b, 0, TAU); g.stroke(); g.globalAlpha = .55 * b; g.lineWidth = 4; g.beginPath(); g.arc(q.x, q.y, r + 15, 0, TAU); g.stroke(); } else { g.strokeStyle = G.gear ? '#ffc21f' : '#7ff0ff'; g.lineWidth = 4; g.globalAlpha = .75; g.beginPath(); g.arc(q.x, q.y, r, a - .34, a + .34); g.stroke(); } g.restore(); },
  mini(g) { // 右上角的小图：一圈锁栓，伸着的亮、退了的暗，弹出来的备用栓是红的；中间写还剩几根；右边一列是新玻璃，还剩几片亮几片
    const s = G.sim, x = 34, y = H / 2, out = Math.floor(s.out + .15), O = G.order; g.fillStyle = 'rgba(12,20,19,.72)'; g.beginPath(); g.roundRect(0, 0, W, H, 6); g.fill(); g.lineCap = 'round';
    const pin = (a, on, c) => { const r = on ? 17 : 13, l = on ? 9 : 5; g.beginPath(); g.moveTo(x + Math.cos(a) * r, y - Math.sin(a) * r); g.lineTo(x + Math.cos(a) * (r + l), y - Math.sin(a) * (r + l)); g.strokeStyle = on ? c : '#4a5a52'; g.lineWidth = on ? 4 : 3; g.stroke(); }; O.forEach((k, i) => pin(k < N ? L.ang[k] : L.spare[k - N], i >= out, k < N ? '#e9eeee' : '#ff5a3a'));
    g.fillStyle = '#ece8d6'; g.font = '700 19px B612,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(O.length - out, x, y + 1); g.textBaseline = 'alphabetic';
    const m = TUNE.panes[s.k], w = 15, z = m > 2 ? 11 : 15, y0 = y - (m * (z + 3) - 3) / 2; for (let i = 0; i < m; i++) { const on = i < s.panes, last = on && s.panes === 1; g.beginPath(); g.roundRect(80 - w / 2 + 2, y0 + (m - 1 - i) * (z + 3), w, z, 2); g.fillStyle = on ? last && Math.sin(G.now * 6) > 0 ? '#ff5a3a' : '#a9e4d8' : 'rgba(236,232,214,.10)'; g.fill(); if (!on) { g.strokeStyle = 'rgba(236,232,214,.30)'; g.lineWidth = 1; g.stroke(); } } // 用掉一片暗一块，剩最后一片时闪红
  },
};
