// 界面接线：把这一帧的状态整理成 ../hud.js 要的数据，和主界面说话。按钮、布局、点按规则都在 hud.js，这里不做
import { TAU } from '../kit.js';
import { Hud, link, store } from '../hud.js';
import { S as A } from './audio.js';
import { L, N } from './layout.js';
import { TUNE } from './sim.js';
import { TOOLS } from './tools.js';
import { G } from './game.js';
import { grip, size } from './bite.js';
const W = 104, H = 62, R = (f, s) => Math.max(24, size(f) * s.k * 1.3 + 7); // 小图的大小；圈的半径

// 主界面发来的消息。start 的 best 是以前的最高分
export const home = link('vault', { start(hard, best) { UI.best = best || 0; UI.go(hard); }, show: () => G.show.start(), stop: () => G.show.stop(), mute: v => G.hud.setMute(v) });

export const UI = {
  best: 0, told: store.get('vault.told', {}),
  tell(k) { this.told[k] = true; if (!window.JH_BOT) store.set('vault.told', this.told); },
  init(icons) {
    if (home.inside) G.host.next = () => { G.menu(); home.send('next', { hard: G.hard }); };
    const partner = { name: '小野', text: '排风', face: { calm: 'assets/v8/ye-calm.webp', alert: 'assets/v8/ye-shout.webp', panic: 'assets/v8/ye-shout.webp', joy: 'assets/v8/ye-joy.webp' } };
    G.hud = new Hud({ app: document.getElementById('app'), cv: document.getElementById('gl'), grip, tools: TOOLS.map((t, i) => ({ name: t.name, icon: icons[i] })), unit: '秒', mini: [W, H], host: G.host, partner });
    A.mute = G.hud.mute; for (const t of ['pointerup', 'keydown']) addEventListener(t, () => G.state !== 'menu' && A.start(), true); // 浏览器要等第一次触碰才许出声
  },
  go(hard) { if (G.show.active) G.show.stop(); A.start(); G.start(hard); },
  quit() { if (!home.inside && !window.JH_BOT) { location.href = 'index.html' + location.search; return; } G.menu(); home.send('exit'); },
  result() { // 门开了，或者气用完了，出结算
    if (G.state === 'lost') {
      G.hud.fail(G.sim.breath > .7 ? '气用完了，红圈亮时按住小野' : G.overs > 1 ? '门震得太厉害，听咔嗒松手' : '气用完了，先修漏气的地方');
      return;
    }
    const finish = () => {
      const { rank, score } = G.res;
      A.stamp();
      G.hud.win({ rank, score, best: this.best > 0 && score > this.best, find: G.hasRing ? 'assets/crew/ring-e.svg' : null });
      this.best = Math.max(this.best, score);
      home.send('done', { hard: G.hard, rank, score });
    };
    if (this.told.end) return finish();
    G.hud.call([
      { text: '哈……账本没丢。', mood: 'joy' },
      { text: '一页都看不懂。找林姐！' },
    ], () => { this.tell('end'); finish(); });
  },
  frame(dt) { // 屏幕很矮的时候，咬住以后不出“震动”条：那里要放手势提示，圈自己会抖会变红
    if (G.state !== 'play') { G.hud.frame(dt, {}); return; } const s = G.sim, bit = grip.t, see = G.xT > 0, top = G.first(), F = G.open_().map(f => ({ t: f, ...G.scr(f.mid ? f.mid() : f.a()) })), q = G.tense();
    G.hud.frame(dt, {
      main: Math.ceil(s.air), rate: s.rate, bar: s.air / TUNE.air[s.h], low: s.air < 38,
      sight: see || G.search || !F.length ? 0 : G.gauge, look: !!G.search && !G.see, seeing: G.see, ask: '哪只钟在倒走？',
      gas: q > .3 && !(bit && G.h < 300) && !G.search ? { name: '震动', v: Math.min(1, q) } : null, mini: g => this.mini(g), act: G.act(),
      cards: G.open_().map(f => ({ text: f.label, w: G.gain(f), t: f })),
      spots: see || bit ? [] : F.map(q => ({ t: q.t, x: q.x, y: q.y, r: R(q.t, q), top: q.t === top })),
      tip: bit && !bit.done ? { key: bit.constructor.name + (bit.kind ? bit.text : ''), text: bit.text, way: bit.by === 'trace' ? this.along(bit) : bit.way || 0 } : null,
      notes: see && G.ct >= 1 ? F.map(q => ({ x: q.x, y: q.y, tool: q.t.need(), text: q.t.cause, sub: q.t.main ? '' : `不修，少 ${Math.max(1, Math.round(q.t.save || 1))} 秒`, top: q.t === top })) : null,
      draw: pen => { if (bit && !bit.done && G.fl >= 1) { const q = G.scr(bit.a()); bit.draw(pen, q, R(bit, q)); } },
    });
  },
  along(f) { const a = G.scr(f.a()), b = G.scr(f.at(f.i + 10)); return Math.atan2(b.y - a.y, b.x - a.x); },
  mini(g) { // 右上角的小图：一圈锁栓，伸着的亮、退了的暗，弹出来的备用栓是红的；中间三只钟；右边还剩几根
    const s = G.sim, x = 31, y = H / 2, out = Math.floor(s.out + .15); g.fillStyle = 'rgba(12,20,19,.72)'; g.beginPath(); g.roundRect(0, 0, W, H, 6); g.fill(); g.lineCap = 'round';
    const pin = (a, on, c) => { const r = on ? 17 : 13, l = on ? 9 : 5; g.beginPath(); g.moveTo(x + Math.cos(a) * r, y - Math.sin(a) * r); g.lineTo(x + Math.cos(a) * (r + l), y - Math.sin(a) * (r + l)); g.strokeStyle = on ? c : '#4a5a52'; g.lineWidth = on ? 4 : 3; g.stroke(); }; L.ang.forEach((a, k) => pin(a, k >= out, '#e9eeee')); L.spare.forEach((a, k) => s.spare > k && pin(a, N + k >= out, '#ff5a3a'));
    for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(x - 7 + k * 7, y, 2.6, 0, TAU); g.fillStyle = G.ticks(k) || G.xT > 0 ? '#8fc48a' : '#ff5a3a'; g.fill(); }
    g.fillStyle = '#ece8d6'; g.font = '700 26px B612,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s.all - out, 77, y + 1); g.textBaseline = 'alphabetic';
  },
};
