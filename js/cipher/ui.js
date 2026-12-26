// 界面接线：把这一帧的状态整理成 ../hud.js 要的数据，和主界面说话。按钮、布局、点按规则都在 hud.js，圈和箭头在 ../chain.js
import { TAU, V, clamp } from '../kit.js';
import { Hud, link, store } from '../hud.js';
import { shots, marks as O, draw, tip } from '../chain.js';
import { S as A } from './audio.js';
import { TUNE } from './sim.js';
import { drumAt } from './layout.js';
import { TOOLS, GR, PU } from './tools.js';
import { G } from './game.js';
import { grip } from './bite.js';
export const MINI = [150, 58]; const NAME = { gear: '齿轮', brush: '碳刷' }, FACE = 'assets/cipher/lin-';

// 主界面发来的消息。start 的 best 是以前的最高分
export const home = link('cipher', { start(hard, best) { UI.best = best || 0; UI.go(hard); }, show: () => G.show.start(), stop: () => G.show.stop(), mute: v => G.hud.setMute(v) });

export const UI = {
  best: 0, told: store.get('cipher.told', {}), // told：open 来电，gear 换档，fix 点工具，part 递零件，jolt 被顶，fog 烟，shot 续命针。教过的不再教
  tell(k) { this.told[k] = 1; if (!window.JH_BOT) store.set('cipher.told', this.told); },
  init(icons, parts) {
    this.icon = parts; if (home.inside) G.host.next = () => { G.menu(); home.send('next', { hard: G.hard0 }); };
    G.hud = new Hud({ app: document.getElementById('app'), cv: document.getElementById('gl'), grip, tools: TOOLS.map((t, i) => ({ name: t.name, icon: icons[i] })), unit: '秒后天亮', mini: MINI, parts: GR, host: G.host, partner: { name: '林姐', flip: ['快转', '慢转'], face: { calm: FACE + 'calm.webp', alert: FACE + 'alert.webp', panic: FACE + 'panic.webp', joy: FACE + 'joy.webp' } } });
    A.mute = G.hud.mute; for (const t of ['pointerup', 'keydown']) addEventListener(t, () => G.state !== 'menu' && A.start(), true); // 浏览器要等第一次触碰才许出声
  },
  go(hard) { if (G.show.active) G.show.stop(); A.start(); G.hard0 = !!hard; G.start(hard); },
  quit() { if (!home.inside && !window.JH_BOT) { location.href = 'index.html' + location.search; return; } G.menu(); home.send('exit'); },
  result() { // 找到了，或者天亮了，出结算
    if (G.state === 'lost') { G.hud.fail(G.sim.trips > 0 ? '天亮了，离合发红时切慢转' : G.sim.slow ? '天亮了，离合凉了就切快转' : '天亮了，抓紧黄排和绿排'); return; } const { rank, score, note } = G.res; A.stamp(); G.hud.win({ rank, score, note, best: this.best > 0 && score > this.best, find: 'assets/crew/ring-o.svg' }); this.best = Math.max(this.best, score); home.send('done', { hard: G.hard, rank, score });
  },
  frame(dt) {
    if (G.state !== 'play') { G.hud.frame(dt, { main: Math.ceil(G.sim.t), bar: G.sim.t / G.sim.day }); return; } const s = G.sim, dark = G.dark, bit = grip.t, near = !!G.cur, sc = G.scan, F = G.open_().filter(f => !(f.mute > 0)), top = dark ? null : G.first(), here = dark ? [] : F.filter(f => !f.blind && f.view === G.view), k = G.offer, aid = shots.look(!dark && !G.close && !G.rejoining), on = !dark && !G.shy;
    const xs = sc && sc.x.on ? sc.x : null, kw = G.faults.find(f => f.x && f.x.found && f.x.win);
    G.hud.e.pal.classList.toggle('slipping', on && s.slipping && !s.slow && s.trip <= 0);
    G.hud.e.pal.classList.toggle('cooled', on && s.slow && s.banked && s.h <= .50);
    G.hud.frame(dt, {
      main: Math.ceil(s.t), bar: s.t / s.day, low: G.lead < 0 || s.t < 20, drop: G.lead < 0, mini: g => this.mini(g),
      act: on || G.locked ? { v: s.h, line: TUNE.line, on: s.slow, stuck: G.locked ? '没咬上，拉不动！' : s.trip > 0 ? '离合脱开了，等等！' : '' } : null, // 头像那一圈就是主离合有多热
      part: k && !dark ? { icon: this.icon[k.k], name: NAME[k.k], t: k.t, held: !!G.got } : null, cards: dark ? [] : F.map(f => ({ text: f.label, w: Math.max(1e-6, G.gain(f)), t: f })), tip: tip(bit), shots: shots.pips(),
      spots: here.filter(f => (f !== G.cur || !bit) && G.fog.of(f) < .6).map(f => { const p = O.at(f); return { t: f, x: p.x, y: p.y, r: near ? O.R(p, f) : 22, top: f === top }; }), // 烟盖住的不画圈，照样点得中
      fog: G.fog.look(here), hunt: xs ? xs.look : null, aid, // 这三样界面不用，自动测试看它们
      draw: p => { if (xs) xs.draw(p); if (kw) kw.x.frame(p); if (aid && G.tool === PU && !bit && !shots.still && !near && !G.air) shots.draw(p); if (!G.close) G.fog.mark(p, here); if (!dark && !(G.end > 0)) { this.window(p, bit); draw(p, bit); } },
    });
  },
  window(pen, f) {
    if (!f?.drum || f.done || f.ph == null || G.fl < .98 || G.sim.x < .3 || G.sim.hold || G.sim.open || G.e.stop || G.sim.trip > 0) return;
    const C = G.scr(V(...drumAt(f.r, f.c))), r = Math.max(C.k * .48, O.R(C, f) + 13);
    const g = pen.g, a = f.ph * TAU - f.to;
    const hot = a - (1 - TUNE.grip) * TAU;
    // 白刻线是工具的落点。色弧与鼓同步转，青弧有双线，关掉声音也认得出。
    g.save(); g.lineCap = 'round'; g.beginPath(); g.arc(C.x, C.y, r, 0, TAU);
    g.lineWidth = 3; g.strokeStyle = 'rgba(15,18,18,.74)'; g.stroke();
    pen.arc(C.x, C.y, r, hot, a); pen.ink(G.hop ? 7 : 4, '#ff5e3e', .89);
    pen.arc(C.x, C.y, r, a - .57 * TAU, hot); pen.ink(f.green ? 7 : 4, '#86f1db', f.green ? 1 : .77);
    const c = Math.cos(f.to), s = -Math.sin(f.to);
    g.beginPath(); g.moveTo(C.x + (r - 9) * c, C.y + (r - 9) * s);
    g.lineTo(C.x + (r + 9) * c, C.y + (r + 9) * s); pen.ink(4, '#fff4d2');
    if (f.green) { g.beginPath(); g.arc(C.x, C.y, r + 10, -f.to - .15, -f.to + .15); g.lineWidth = 3; g.strokeStyle = '#86f1db'; g.stroke(); }
    g.restore();
  },
  // 右上角的小图：上面一条天，太阳从左走到右；下面八个格子，找到的字母一个个填进去。亮的格子要跑在太阳前面
  mini(g) {
    const [W, H] = MINI, X = 7, w = (W - X * 2) / 8, sky = 26, x = X + clamp(G.sunx / 8) * w * 8, late = G.lead < 0, blink = late && Math.sin(G.now * 9) > 0; g.fillStyle = '#0c1413'; g.beginPath(); g.roundRect(0, 0, W, H, 6); g.fill(); g.save(); g.beginPath(); g.roundRect(0, 0, W, H, 6); g.clip();
    const q = g.createLinearGradient(x - 46, 0, x + 26, 0); q.addColorStop(0, '#f0a24a'); q.addColorStop(.62, '#c9654a'); q.addColorStop(1, '#1d2b4a'); g.fillStyle = q; g.fillRect(0, 0, W, sky); // 太阳走过的地方天亮了，前面还是夜里
    g.fillStyle = '#fff1b8'; g.beginPath(); g.arc(x, sky - 9, 8.5, 0, TAU); g.fill(); g.lineCap = 'round'; g.strokeStyle = '#fff1b8'; g.lineWidth = 2.2; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + G.now * .4, c = Math.cos(a), s = Math.sin(a); g.beginPath(); g.moveTo(x + c * 11.5, sky - 9 + s * 11.5); g.lineTo(x + c * 14.5, sky - 9 + s * 14.5); g.stroke(); }
    g.fillStyle = '#0c1413'; g.fillRect(0, sky, W, H - sky); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 17px "B612",Arial,sans-serif'; const next = G.next_();
    for (let i = 0; i < 8; i++) { const on = G.on_(i), px = X + i * w; g.fillStyle = on ? (i < 4 || G.sim.half && i === 5) ? '#d9925a' : '#ffe3a0' : '#26302c'; g.fillRect(px + 1, sky + 4, w - 2, H - sky - 8); const t = on ? G.word[i] : i === next ? G.spin_() : ''; if (i === next) { g.fillStyle = blink ? '#ff3b22' : '#3b4a43'; g.fillRect(px + 1, sky + 4, w - 2, H - sky - 8); g.fillStyle = blink ? '#fff' : '#ffc94d'; g.fillRect(px + 1, H - 7, (w - 2) * clamp(Math.min(...G.sim.q)), 3); } if (t) { g.fillStyle = on ? '#1b1408' : '#e8c98a'; g.fillText(t, px + w / 2, (sky + H) / 2 + .5); } }
    g.restore(); if (blink) { g.strokeStyle = '#ff3b22'; g.lineWidth = 3; g.beginPath(); g.roundRect(1.5, 1.5, W - 3, H - 3, 5); g.stroke(); }
  },
};
