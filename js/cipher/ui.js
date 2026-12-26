// 界面接线：把这一帧的状态整理成 ../hud.js 要的数据，和主界面说话。按钮、布局、点按规则都在 hud.js，这里不做
import { TAU, clamp } from '../kit.js';
import { Hud, link, store } from '../hud.js';
import { S as A } from './audio.js';
import { L } from './layout.js';
import { TUNE, LAP } from './sim.js';
import { TOOLS } from './tools.js';
import { G } from './game.js';
import { grip, size } from './bite.js';
import { ABC } from './body.js';
import { DANGER } from './faults.js';
const W = 118, H = 56, INK = ['#ff6a4c', '#ffc94d', '#5fd08c'], HOT = '#ff3b22', R = (f, s) => Math.max(24, size(f) * s.k * 1.3 + 7); // 小图的大小；三排在界面上的颜色；圈的半径

// 主界面发来的消息。start 的 best 是以前的最高分
export const home = link('cipher', { start(hard, best) { UI.best = best || 0; UI.go(hard); }, show: () => G.show.start(), stop: () => G.show.stop(), mute: v => G.hud.setMute(v) });

export const UI = {
  best: 0, get played() { return store.get('cipher.played', false); }, set played(v) { if (!window.JH_BOT) store.set('cipher.played', v); }, taught: 0,
  told: store.get('cipher.told', {}),
  tell(k) { this.told[k] = true; if (!window.JH_BOT) store.set('cipher.told', this.told); },
  init(icons) {
    if (home.inside) G.host.next = () => { G.menu(); home.send('next', { hard: G.hard }); };
    const partner = { name: '林姐', text: '拉住', face: 'assets/crew/lin.webp' };
    G.hud = new Hud({ app: document.getElementById('app'), cv: document.getElementById('gl'), grip, tools: TOOLS.map((t, i) => ({ name: t.name, icon: icons[i] })), unit: '秒后天亮', mini: [W, H], host: G.host, partner });
    A.mute = G.hud.mute; for (const t of ['pointerup', 'keydown']) addEventListener(t, () => G.state !== 'menu' && A.start(), true); // 浏览器要等第一次触碰才许出声
  },
  go(hard) { if (G.show.active) G.show.stop(); A.start(); G.start(hard); },
  quit() { if (!home.inside && !window.JH_BOT) { location.href = 'index.html' + location.search; return; } G.menu(); home.send('exit'); },
  result() { // 找到了，或者天亮了，出结算
    if (G.state === 'lost') {
      G.hud.fail(G.slips >= 3 ? '天亮了，红弧接近时按住林姐' : G.sim.waited > 20 ? '天亮了，试试转着修' : '天亮了，先救转得最慢的那排');
      return;
    }
    const finish = () => {
      const { rank, score } = G.res;
      A.stamp();
      G.hud.win({ rank, score, best: this.best > 0 && score > this.best, find: G.hasRing ? 'assets/crew/ring-o.svg' : null });
      this.best = Math.max(this.best, score);
      home.send('done', { hard: G.hard, rank, score });
    };
    if (this.told.end) return finish();
    G.hud.call([
      { text: '末班车，去港口！', mood: 'joy' },
      { text: '车票上是你师傅的名字。' },
      { text: '着火了！车还没过桥！', mood: 'panic' },
    ], () => { this.tell('end'); finish(); });
  },
  frame(dt) {
    if (G.state !== 'play') { G.hud.frame(dt, {}); return; } const s = G.sim, bit = grip.t, see = G.xT > 0, top = G.first(), F = G.open_().map(f => ({ t: f, ...G.scr(f.mid ? f.mid() : f.a()) })), act = G.act();
    G.hud.frame(dt, {
      main: Math.ceil(s.t), bar: s.t / (G.hard ? TUNE.hard : TUNE.dawn), low: s.t < 30 || G.late > .4, gas: s.rpm < .9 && !bit ? { name: '转速', v: s.rpm } : null,
      sight: see || G.search || !F.length ? 0 : G.gauge, look: G.search && !G.see, seeing: G.see, ask: '哪只鼓还在转？', mini: g => this.mini(g),
      cards: F.map(({ t: f }) => ({ text: f.label, w: G.gain(f), t: f })), act,
      spots: see || bit ? [] : F.map(q => ({ t: q.t, x: q.x, y: q.y, r: R(q.t, q), top: q.t === top })),
      tip: bit && !bit.done ? { key: bit.kind + bit.st + (bit.kind === 'Skew' && bit.run), text: bit.text, way: bit.by === 'trace' ? this.along(bit) : bit.way || 0 } : null,
      notes: see && G.ct >= 1 ? F.map(q => ({ x: q.x, y: q.y, tool: q.t.need(), text: q.t.cause, sub: q.t.oil && q.t.sub() || q.t.tip || q.t.sub(), top: q.t === top })) : null,
      draw: pen => { if (bit && !bit.done && G.fl >= 1) { const q = G.scr(bit.a()), r = R(bit, q); this.kick(pen, bit); bit.draw(pen, q, r); } },
    });
  },
  along(f) { const a = G.scr(f.a()), b = G.scr(f.at(f.i + 8)); return Math.atan2(b.y - a.y, b.x - a.x); },
  kick(pen, f) { // 不停就修：鼓边上一段红弧跟着凸块转，转到白刻度那里，手里还在动就滑
    if (!f.run || f.by === 'tap') return; const drum = f.c >= 0, h = G.scr(f.hub()), r = drum ? .47 * h.k : R(f, h) + 15, half = DANGER / 2 * G.lugv[f.r] * TAU, to = drum ? -TAU / 4 + (f.notch || 0) * TAU : -TAU / 4, a = to + f.phase() * TAU, hot = f.kick;
    pen.arc(h.x, h.y, r); pen.ink(hot ? 5 : 2, hot ? HOT : '#fff4d2', hot ? .9 : .35); pen.arc(h.x, h.y, r, a - half - .40 * G.lugv[f.r] * TAU, a - half);
    pen.ink(f.clearBeat ? 8 : 4, '#94f4cc', f.clearBeat ? 1 : .64);
    pen.arc(h.x, h.y, r, a - half, a + half); pen.ink(9, HOT); const c = Math.cos(to), s = Math.sin(to); pen.g.beginPath(); pen.g.moveTo(h.x + c * (r - 9), h.y + s * (r - 9)); pen.g.lineTo(h.x + c * (r + 11), h.y + s * (r + 11)); pen.ink(4, '#fff');
  },
  mini(g) { // 右上角的小图：上面八个格子，找到的字母一个个填进去；下面三条是三排这一圈各转到哪了
    const s = G.sim, n = s.lamps, word = G.body.word, w8 = (W - 16) / 8; g.fillStyle = 'rgba(12,20,19,.78)'; g.beginPath(); g.roundRect(0, 0, W, H, 6); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 12px "B612",Arial,sans-serif';
    for (let i = 0; i < 8; i++) { const x = 8 + i * w8, on = i < n; g.fillStyle = on ? '#ffe3a0' : '#26302c'; g.fillRect(x + .75, 4, w8 - 1.5, 15); g.fillStyle = on ? '#1b1408' : '#c9a55a'; const t = on ? word[i] : i === n ? ABC[Math.floor(G.now * 9) % ABC.length] : ''; if (t) g.fillText(t, x + w8 / 2, 12.2); }
    for (let r = 0; r < 3; r++) {
      const y = 24 + r * 10, w = W - 16, k = n >= 8 ? 1 : s.phi(r), v = clamp(s.v[r]), full = s.full(r), bad = s.off[r] || s.loose[r] || v < .15 && !full; g.fillStyle = bad ? '#5a1f18' : '#2a332f'; g.fillRect(8, y, w, 7); g.save(); g.beginPath(); g.rect(8, y, w * k, 7); g.clip(); g.fillStyle = full ? '#fff4d2' : s.chase[r] > 0 ? '#94f4cc' : INK[r]; g.fillRect(8, y, w, 7);
      if (!full) { g.fillStyle = 'rgba(0,0,0,.28)'; const o = (G.turn[r] * 26) % 12; for (let x = -12 + (o + 12) % 12; x < w; x += 12) g.fillRect(8 + x, y, 5, 7); } g.restore(); g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(8 + w * TUNE.half - .75, y, 1.5, 7); if (bad || !full && G.e.row[r] < .9 && Math.sin(G.now * 8) > -.3) { g.strokeStyle = HOT; g.lineWidth = 2; g.strokeRect(8, y, w, 7); } // 白线是一半；这排有毛病，闪红框
    }
  },
};
