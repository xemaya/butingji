// 船越过边缘红线会擦礁。小图同时画航向和礁带余量，红圈与阿岚的稳舵提示同步。
import { TAU, clamp } from '../kit.js';
import { Hud, store, link, scores } from '../hud.js';
import { S as A } from './audio.js';
import { START, WARN } from './sim.js';
import { TOOLS, GR, PU } from './tools.js';
import { draw, tip, shots } from '../chain.js';
import { G } from './game.js';
import { grip, size } from './bite.js';

const W = 118,
  H = 58,
  R = (f, s) => clamp(size(f) * s.k * 1.2 + 7, 22, Math.min(52, G.h * 0.127));
export const home = link('clock', {
  start(hard, best) {
    UI.best = best || 0;
    UI.go(hard);
  },
  show: () => G.show.start(),
  stop: () => G.show.stop(),
  mute: v => G.hud.setMute(v),
});
export const UI = {
  best: 0,
  told: store.get('clock.told', {}) || {},
  tell(k) {
    this.told[k] = 1;
    if (!window.JH_BOT) store.set('clock.told', this.told);
  },
  init(icons, parts) {
    this.parts = parts;
    if (home.inside)
      G.host.next = () => {
        G.menu();
        home.send('next', { hard: G.hard });
      };
    const app = (this.app = document.getElementById('app'));
    G.hud = new Hud({
      app,
      cv: document.getElementById('gl'),
      grip,
      unit: '米',
      mini: [W, H],
      host: G.host,
      tools: TOOLS.map((t, i) => ({ name: t.name, icon: icons[i] })),
      parts: GR,
      partner: {
        name: '阿岚',
        flip: ['放舵', '稳舵'],
        face: {
          calm: 'assets/engine/lan-calm.webp',
          alert: 'assets/engine/lan-shout.webp',
          panic: 'assets/engine/lan-panic.webp',
          joy: 'assets/engine/lan-joy.webp',
        },
      },
    });
    A.mute = G.hud.mute;
    for (const t of ['pointerup', 'touchend', 'keydown'])
      addEventListener(
        t,
        () => {
          if ((G.state !== 'menu' || G.show.active) && (!A.on || A.x.state !== 'running') && !window.JH_BOT) A.start();
        },
        { capture: true, passive: true }
      );
  },
  go(hard) {
    if (G.show.active) G.show.stop();
    if (!window.JH_BOT) A.start();
    G.start(hard);
  },
  quit() {
    if (!home.inside && !window.JH_BOT) {
      location.href = 'index.html' + location.search;
      return;
    }
    G.menu();
    home.send('exit');
  },
  result() {
    if (G.state === 'lost') {
      const f = G.scan || G.first();
      G.hud.fail(
        G.lossOversteer ? '稳舵太久，船撞礁了' : G.sim.misses >= 3 ? '没踩准拍子，船撞礁了' : (f ? f.label + '，' : '') + '船撞礁了'
      );
      return;
    }
    const done = () => {
      const { rank, score } = G.res;
      A.stamp();
      G.hud.win({ rank, score, note: G.res.note, best: this.best > 0 && score > this.best, find: 'assets/crew/ring-e.svg' });
      this.best = Math.max(this.best, score);
      home.send('done', { hard: G.hard, rank, score });
      if (!home.inside && !window.JH_BOT) {
        const k = G.hard ? 'h' : 'n',
          a = scores('best.clock'),
          old = a[k],
          order = 'CBAS';
        a[k] = {
          rank: old && order.indexOf(old.rank) > order.indexOf(rank) ? old.rank : rank,
          score: Math.max(old?.score || 0, score),
        };
        store.set('best.clock', a);
      }
    };
    if (!this.told.end) {
      G.hud.call(
        [
          { who: 'partner', text: '校时送到了！', mood: 'joy' },
          { who: 'partner', text: '听！是师傅的呼号。', mood: 'alert' },
        ],
        done
      );
      this.tell('end');
    } else done();
  },
  frame(dt) {
    if (G.state !== 'play') {
      G.hud.frame(dt, {});
      return;
    }
    const s = G.sim,
      bit = grip.t,
      top = G.first(),
      c = G.cur;
    const F = G.rv ? [] : G.faults.filter(f => !f.blind && !f.done && f.t > 0.28 && (!c || c === f));
    const a = G.offer,
      scan = G.scan?.x,
      cut = G.faults.find(f => f.x?.found && f.x.win)?.x;
    const aid = shots.look(!G.rv && !G.scanning && !c);
    const want = s.pressed ? s.err < 0.22 || s.lock > 2.28 : s.err >= WARN;
    G.hud.frame(dt, {
      main: s.v,
      rate: s.rate,
      bar: s.v / START,
      low: s.v < START * 0.24 || (G.finale && s.v < START * 0.39),
      drop: s.over,
      mini: g => this.mini(g),
      act: G.steer && !G.rv ? { v: s.err, line: WARN, on: s.pressed, want, returnCue: true } : null,
      cards: G.rv ? [] : G.faults.filter(f => !f.done).map(f => ({ text: f.label, w: G.gain(f), t: f })),
      spots: bit
        ? []
        : F.filter(f => G.fog.of(f) < 0.6).map(f => {
            const q = G.scr(f.a());
            return { t: f, x: q.x, y: q.y, r: c ? R(f, q) : 22, top: f === top };
          }),
      tip: tip(bit),
      shots: shots.pips(),
      aid,
      hunt: scan?.on ? scan.look : null,
      fog: G.fog.look(F),
      part: a && !G.rv ? { name: '发条轴', icon: this.parts[a.k], t: a.t, held: !!G.got } : null,
      draw: pen => {
        if (G.rv) return;
        if (scan?.on) scan.draw(pen);
        if (cut) cut.frame(pen);
        if (aid && G.tool === PU && !bit && !shots.still && !G.air) shots.draw(pen);
        if (!G.scanning) G.fog.mark(pen, F);
        if (!G.rv && (!bit || (!bit.done && G.fl >= 1))) draw(pen, bit);
      },
    });
  },
  mini(g) {
    const s = G.sim,
      w = W / 2,
      c = clamp(s.v / START),
      hot = s.err >= WARN || c < 0.24 || (G.finale && c < 0.39);
    const reach = 19 + 27 * c;
    g.save();
    g.beginPath();
    g.roundRect(0, 0, W, H, 7);
    g.clip();
    g.fillStyle = '#09222aec';
    g.fillRect(0, 0, W, H);
    g.translate(w, 0);
    // 岸线向下移动，逼近时水道会变窄。与左上距离使用同一份数据。
    for (const sign of [-1, 1]) {
      g.save();
      g.scale(sign, 1);
      g.beginPath();
      g.moveTo(w, 0);
      for (let y = -4; y <= H + 6; y += 4) {
        const a = y - G.time * 8;
        g.lineTo(reach + 4 * Math.sin(a * 0.28) + 2.4 * Math.sin(a * 0.76), y);
      }
      g.lineTo(w, H);
      g.closePath();
      g.fillStyle = hot ? '#793c28' : '#405450';
      g.fill();
      g.strokeStyle = hot ? '#fa7055' : '#83bab7';
      g.lineWidth = 1.6;
      g.stroke();
      g.restore();
    }
    g.strokeStyle = '#b8d3d1';
    g.setLineDash([3, 4]);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, H);
    g.stroke();
    g.setLineDash([]);
    const x = s.delta * (reach - 7),
      y = 36;
    g.translate(x, y);
    g.rotate(s.delta * 0.39);
    g.fillStyle = s.pressed ? '#82fff2' : hot ? '#ff775b' : '#fcf0c8';
    g.beginPath();
    g.moveTo(0, -12);
    g.lineTo(7, 8);
    g.lineTo(0, 5);
    g.lineTo(-7, 8);
    g.closePath();
    g.fill();
    g.beginPath();
    g.arc(0, 0, 10 + 4 * Math.abs(Math.cos(G.turn * TAU)), 0, TAU);
    g.strokeStyle = 'rgba(200,239,226,.35)';
    g.stroke();
    g.restore();
  },
};
