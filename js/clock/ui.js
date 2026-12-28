// 海图、左右舵灯、计分都引用同一份实时偏航。
import { clamp } from '../kit.js';
import { store, link } from '../hud.js';
import { ClockHud } from './helm.js';
import { chart, waterPath, WIDTH, HEIGHT } from './chart.js';
import { S as A } from './audio.js';
import { WARN } from './sim.js';
import { TOOLS, GR, PU, IW } from './tools.js';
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
        name: '阿澈',
        steer: true,
        face: {
          calm: 'assets/crew/che-calm.webp',
          alert: 'assets/crew/che-alert.webp',
          panic: 'assets/crew/che-panic.webp',
          joy: 'assets/crew/che-joy.webp',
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
        G.sim.err > 0.73 ? '偏出航道，船撞礁了' : G.sim.misses >= 3 ? '没踩准拍子，船撞礁了' : (f ? f.label + '，' : '') + '船撞礁了', G.sim.v
      );
      return;
    }
    const {rank,score,note}=G.res;
    A.stamp();
    G.hud.win({rank,score,note});
    home.send('done',{hard:!!G.hard,rank,score});
  },
  frame(dt) {
    G.hud.deckOnly(G.state==='play'&&!!(G.sim.nav.fleet||G.sim.nav.tug?.final));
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
    const aid=shots.look(!G.rv && !G.scanning && !c && !G.towing && !s.nav.fleet);
    const covered=f=>!f.blind&&!c&&G.fog.of(f)>=.6;
    const obscured=F.some(covered);
    let focus=tip(bit);
    if(!bit&&!G.hard&&!G.rv&&top&&!G.aligning&&!G.scanning&&!c){
      let text='',tool=G.tool;
      if(obscured&&covered(top)){
        text=tool===PU?'向右下拉，先吸水雾':'先用气压枪吸水雾';tool=PU;
      }else if(top.key==='Pin'&&top.beacon&&tool===IW)text='点钟心，圈合拢时敲';
      else if(top.key==='Cart'&&tool===GR)text='点断轴，再向右拉';
      else if(top.key==='Catch'&&tool===GR&&top.s.m==='pull')text=top.kind==='seal'?'点铅封，再向左拉':'点挂钩，再向右拉';
      if(text)focus={text,key:'clock-'+text,tool,target:obscured?undefined:top};
    }
    const reminder=s.nav.fleet?'左右转舵，守在两盏绿灯之间。偏了还能接着带。':
      s.nav.tug?.final?'回到虚线，贴近拖船的船尾。':
      G.towing?.s?.m==='paint'?'用液氮枪在铅封上来回喷，把蜡冻脆。':
      G.towing?'看左下角。船开到两标之间，亮绿灯再用抓钳拉。':
      G.scanning?'按住左右扫。找到红针后别松手，等黄框走满。':
      s.nav.tug?'守着虚线，别让拖船越跑越远。修好钟也能追回距离。':undefined;
    G.hud.frame(dt, {
      main: s.v,
      rate: s.rate,
      bar: s.v / s.capacity,
      low: s.v < s.capacity * .24 || (G.finale && s.v < s.capacity * .39),
      progress: G.progress,
      objective: G.objective,reminder,
      instruction: G.aligning ? '左右转舵，两标变绿再夹' : G.instruction,
      drop: s.err > 0.73,
      mini: g => chart(g, s),
      act: G.steer && !G.rv ? {
        steer: true, v: s.err, line: WARN, on: !!s.dir, dir: s.dir,
        guide: s.guide, delta: s.delta, lesson: s.lesson, stuck: false,
      } : null,
      cards: G.rv || G.aligning ? [] : G.faults.filter(f => !f.done).map(f => ({ text: covered(f)?'水雾挡住了':f.label, w: G.gain(f), t: f })),
      spots: bit || G.aligning
        ? []
        : F.filter(f => G.fog.of(f) < 0.6).map(f => {
            const q = G.scr(f.a());
            return { t: f, x: q.x, y: q.y, r: c ? R(f, q) : 22, top: f === top };
          }),
      tip: focus,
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
        if (s.nav.flood && !c && G.ct===1) waterPath(pen.g, G);
        if (!G.scanning) G.fog.mark(pen, F);
        if (!G.rv && (!bit || (!bit.done && G.fl >= 1))) draw(pen, bit);
      },
    });
  },
};
