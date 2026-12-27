// 海图、左右舵灯、计分都引用同一份实时偏航。
import { clamp } from '../kit.js';
import { store, link, scores } from '../hud.js';
import { ClockHud } from './helm.js';
import { chart, WIDTH, HEIGHT } from './chart.js';
import { S as A } from './audio.js';
import { START, WARN } from './sim.js';
import { TOOLS, GR, PU } from './tools.js';
import { draw, tip, shots } from '../chain.js';
import { G } from './game.js';
import { grip, size } from './bite.js';

const R = (f, s) => clamp(size(f) * s.k * 1.2 + 7, 22, Math.min(52, G.h * 0.127));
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
    G.hud = new ClockHud({
      app,
      cv: document.getElementById('gl'),
      grip,
      unit: '米',
      mini: [WIDTH, HEIGHT],
      host: G.host,
      tools: TOOLS.map((t, i) => ({ name: t.name, icon: icons[i] })),
      parts: GR,
      partner: {
        name: '阿岚',
        steer: true,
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
      G.hud.clearHelm();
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
        G.sim.err > 0.73 ? '偏出航道，船撞礁了' : G.sim.misses >= 3 ? '没踩准拍子，船撞礁了' : (f ? f.label + '，' : '') + '船撞礁了'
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
    G.hud.frame(dt, {
      main: s.v,
      rate: s.rate,
      bar: s.v / START,
      low: s.v < START * 0.24 || (G.finale && s.v < START * 0.39),
      progress: G.progress,
      drop: s.err > 0.73,
      mini: g => chart(g, s),
      act: G.steer && !G.rv ? {
        steer: true, v: s.err, line: WARN, on: !!s.dir, dir: s.dir,
        guide: s.guide, delta: s.delta, lesson: !!s.lesson, stuck: false,
      } : null,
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
};
