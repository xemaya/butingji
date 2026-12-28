// 发动机这边的界面接线：把这一帧的状态整理成 hud.js 要的数据，右上角的侧面图在 engine-flight.js。坏处的圈和箭头在 chain.js
import { G } from './game.js';
import { Hud, store, link, scores } from './hud.js';
import { sideView } from './engine-flight.js';
import { GEAR, GR, PU } from './gear.js';
import { shots, marks as O, draw, tip, spin, heat } from './chain.js';
import { A } from './engine-audio.js';
import { feel } from './feel.js';
import { grip } from './engine-bite.js';
const el = id => document.getElementById(id), MW = 122, MH = 86, NAME = { plug: '火花塞', rod: '推杆' }, FACE = 'assets/engine/lan-'; // MW MH 侧面图多大
export const home = link('engine', { start: (h, best) => { UI.old = best; UI.want(h ? 'h' : 'n'); }, mute: v => UI.hud ? UI.hud.setMute(v) : store.set('mute', !!v), show: () => UI.want('show'), stop: () => { UI.next = null; if (G.show) G.show.stop(); } });

export const UI = {
  next: null, ready: false, old: null, told: store.get('engine.told.tornado', {}), // old 主界面带来的历史最高分；told 教过的：爬升 up、滑翔 down、吹干 blow，还有每场的开场话 s1 到 s4
  tell(k) { this.told[k] = 1; if (!window.JH_BOT) store.set('engine.told.tornado', this.told); },
  init(ic, parts) {
    this.parts = parts; this.app = el('app'); const hud = this.hud = G.hud = new Hud({ app: this.app, cv: el('gl'), grip, tools: GEAR.map((t, i) => ({ name: t.name, icon: ic[i] })), unit: '米', mini: [MW, MH], host: G.host, parts: GR, partner: { name: '阿岚', flip: ['滑翔', '爬升'], face: { calm: FACE + 'calm.webp', alert: FACE + 'shout.webp', panic: FACE + 'panic.webp', joy: FACE + 'joy.webp' } } });
    feel(G, A, { table: GEAR, way: spin, hot: heat }); // 每件工具按下、干活、做完、失手的声音和震动，用公用的
    if (home.inside) G.host.next = () => this.quit('next'); A.mute = hud.mute; for (const t of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, () => { if (G.state === 'title' && !G.show.active && !A.on) return; if (!A.on) A.start(); else if (A.x.state !== 'running' && !window.JH_NAP) A.x.resume(); }, { capture: true, passive: true }); // 直接进来时还没碰过屏幕，声音等第一次触碰再响
  },
  want(k) { if (!this.ready) { this.next = k; return; } this.next = null; if (k === 'show') G.show.start(); else { if (G.show.active) G.show.stop(true); A.start(); G.start(k === 'h'); } }, // 还没载完就点了开始，载完马上开修
  st(s) { this.app.dataset.s = s; },
  play() {
    this.st('play');
    this.hud.start(G.hard);
    this.hud.palText();
  }, win() { this.st('win'); }, quit(m = 'exit') { const hard = G.hard; this.st('title'); this.hud.stop(); G.title(); home.send(m, { hard }); }, // 回到标题画面，不重新载入
  // 成绩和主界面存在同一个地方，格式也一样；放在主界面里时由它来存
  result(r) {
    this.st('done'); A.stamp();
    const {rank,score,note}=r;
    this.hud.win({rank,score,note,text:r.text});
    home.send('done',{hard:!!G.hard,rank,score});
  },
  fail() { const T = Object.entries(G.loss).sort((a, b) => b[1] - a[1])[0]; this.st('done'); this.hud.fail(G.failText || (T ? `${T[0]}没修好` : '撞山了'), 0); },

  // ---- 屏幕上哪块是空的 ----
  free() { const B = this.hud.box.open, c = this.hud.W / 2, k = Math.min(c - B.l, B.r - c); return { l: c - k, r: c + k, t: this.hud.box.solid[1].b + 6, b: B.b - (this.hud.H < 330 ? 11 : 0) }; }, // 看全机时，机器放这里：故障牌下面、工具栏上面，左右对着工具栏居中
  stage() { return { l: G.w * .475, r: G.w * .985, t: G.h * .17, b: G.h * .965 }; }, // 标题画面：右边 46% 到 100%

  frame(dt) {
    const hud = this.hud; if (G.state !== 'play') { hud.frame(dt, {}); return; } const s = G.sim, q = G.gauge || {}, dark = G.dark, f = G.cur, near = !!f, see = dark || G.over ? [] : G.shown_(), top = dark ? null : G.lead(), bit = grip.t, k = G.offer, sc = G.scan;
    const spots = see.filter(x => (x !== f || !bit) && G.fog.of(x) < .6).map(x => { const p = O.at(x); return { t: x, x: p.x, y: p.y, r: G.view === 'all' && !near ? 20 : O.R(p, x), top: x === top }; }), aid = shots.look(!dark && !G.over && G.view === 'all' && !!G.aid); // 油雾盖住的坏处不画圈，照样点得中
    if (bit && hud.H < 330 && !hud.pals) hud.sayT = 0; // 矮屏放不下两块：咬住以后有提示牌，小机器人那句先收起来
    const liveTip=G.ep?.film ? null : tip(bit);
    if (bit?.force && bit.s?.m==='tap' && liveTip) liveTip.text='敲九下，冻后只敲三下';
    hud.frame(dt, {
      main: q.v ?? G.sim.left, record:q.record, recordMeter:'高度', recordUnit:'米', failHint:G.over?G.failText:undefined, rateLabel:'', instruction:G.ep?.instruction, reminder:G.ep?.reminder, stageGoal:G.ep?.film?G.goal:undefined, measure: q.name, unit: q.unit, objective: G.goal || undefined, progress: G.progress ?? undefined, mile: G.mile, rate: 0, bar: q.bar ?? 0, low: !!q.low, drop: !!q.drop, mini: g => this.mini(g), spots,
      act: G.over || G.shy ? null : { v: s.heat, line: null, on: s.up, advice: '', ...G.act }, // 头像那一圈是发动机多烫
      part: k && !G.over && !dark ? { icon: this.parts[k.k], name: NAME[k.k], t: k.t, held: !!G.got } : null, // 小机器人手里拿着的新零件；夹走以后 held 为真
      cards: (G.noCards ? [] : G.open_()).map(x => ({ text: x.label, w: Math.max(1e-6, G.gain(x)), t: x })), tip:liveTip, shots: G.ep?.film ? [] : shots.pips(),
      fog: G.fog.look(see), hunt: sc && sc.x.on ? sc.x.look : null, aid, // fog、hunt、aid 界面不用，自动测试看它们
      draw: p => {
        if (G.ep?.film) { G.ep.film.draw?.(p.g); return; }
        O.p = p; p.hot = undefined; if (sc && sc.x.on) sc.x.draw(p); if (aid && hud.tool === PU && !bit && !shots.still && !near && !G.air) shots.draw(p); if (!G.close) G.fog.mark(p, see); if (!G.over && !dark && !(G.endT > 0)) draw(p, bit);
      },
    });
  },

  // ---- 侧面图：飞机、前面的地形，虚线是此刻收油会滑到哪 ----
  mini(g) { const e = G.ep, f = e?.film?.mini; if (f) { sideView(g, f, MW, MH, { now: G.now, landing: Math.abs(e.film.err) < 60, alarm: !!e.press }); return; } sideView(g, G.sim, MW, MH, { now: G.now, tilt: (e?.tilt || 0) * .7, alarm: e?.press === 'up', ...(e?.map?.() || {}) }); },
};
