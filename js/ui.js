// 发动机这边的界面接线：把这一帧的状态整理成 hud.js 要的数据，右上角的点火环怎么画。坏处的圈和箭头在 chain.js
import { TAU, clamp, lerp } from './kit.js';
import { G, ALT } from './game.js';
import { Hud, store, link, scores } from './hud.js';
import { N, th } from './engine.js';
import { WARN, side } from './engine-sim.js';
import { GEAR, GR, PU } from './gear.js';
import { shots, marks as O, draw, tip, spin, heat } from './chain.js';
import { A } from './engine-audio.js';
import { feel } from './feel.js';
import { grip } from './engine-bite.js';
const el = id => document.getElementById(id), M = 84, BONE = '#fff4d2', RED = '#ff5a3a', K = 'CBAS', NAME = { plug: '火花塞', rod: '推杆' }, FACE = 'assets/engine/lan-'; // M 点火环的边长
export const home = link('engine', { start: (h, best) => { UI.old = best; UI.want(h ? 'h' : 'n'); }, mute: v => UI.hud ? UI.hud.setMute(v) : store.set('mute', !!v), show: () => UI.want('show'), stop: () => { UI.next = null; if (G.show) G.show.stop(); } });

export const UI = {
  next: null, ready: false, old: null, told: store.get('engine.told', {}), // old 主界面带来的历史最高分；told 教过的：开场 open、换边 wind、点工具 fix、往前推 blow、递零件 plug、灭火 fire、焊完吹凉 seam、冻了再敲 ice、油雾 fog、续命针 shot
  tell(k) { this.told[k] = 1; if (!window.JH_BOT) store.set('engine.told', this.told); },
  init(ic, parts) {
    this.parts = parts; this.app = el('app'); const hud = this.hud = G.hud = new Hud({ app: this.app, cv: el('gl'), grip, tools: GEAR.map((t, i) => ({ name: t.name, icon: ic[i] })), unit: '米', mini: [M, M], host: G.host, parts: GR, partner: { name: '阿岚', flip: ['护住右侧', '护住左侧'], face: { calm: FACE + 'calm.webp', alert: FACE + 'shout.webp', panic: FACE + 'panic.webp', joy: FACE + 'joy.webp' } } });
    feel(G, A, { table: GEAR, way: spin, hot: heat }); // 每件工具按下、干活、做完、失手的声音和震动，用公用的
    if (home.inside) G.host.next = () => this.quit('next'); A.mute = hud.mute; for (const t of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, () => { if (G.state === 'title' && !G.show.active && !A.on) return; if (!A.on) A.start(); else if (A.x.state !== 'running' && !window.JH_NAP) A.x.resume(); }, { capture: true, passive: true }); // 直接进来时还没碰过屏幕，声音等第一次触碰再响
  },
  want(k) { if (!this.ready) { this.next = k; return; } this.next = null; if (k === 'show') G.show.start(); else { if (G.show.active) G.show.stop(true); A.start(); G.start(k === 'h'); } }, // 还没载完就点了开始，载完马上开修
  st(s) { this.app.dataset.s = s; },
  play() {
    this.st('play');
    // 按钮写点下去的结果。风吹右侧时，左侧得到遮护；降温则是迎风那一侧。
    this.hud.P.flip = G.ep.id === 1 ? ['护住右侧','护住左侧'] :
      G.ep.id === 2 ? ['向左倾','向右倾'] : G.ep.id===3 ? ['给左边降温','给右边降温'] : ['冷却左侧','冷却右侧'];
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
  fail() { const T = Object.entries(G.loss).sort((a, b) => b[1] - a[1])[0]; this.st('done'); this.hud.fail(G.failText ? G.failText : T ? `${T[0] === 'hot' ? '一边烫过了红线' : `${T[0]}没修好`}，掉了 ${Math.round(T[1])} 米` : '高度用完了', G.alt); },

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
      main: q.v ?? G.alt, record:q.record, instruction:G.ep?.instruction, reminder:G.ep?.reminder, stageGoal:G.ep?.film?G.goal:undefined, measure: q.name, unit: q.unit, objective: G.goal || undefined, progress: G.progress ?? undefined, mile: G.mile, rate: G.ep?.stop&&!G.cur||G.ep?.film?0:s.vs, bar: q.bar ?? G.alt / ALT, low: q.low ?? G.alt < 300, drop: q.drop ?? (!G.gearsIn || s.lag > 0), mini: g => { if (G.mini) G.mini(g); else { this.mini(g); G.miniMark && G.miniMark(g); } }, spots,
      act: G.over || G.shy ? null : { even: true, v: s.heat, line: WARN, on: s.side === 1, stuck: G.gearsIn ? '' : '停机中，先点火。', ...G.act }, // 头像那一圈是没风那边有多烫
      part: k && !G.over && !dark ? { icon: this.parts[k.k], name: NAME[k.k], t: k.t, held: !!G.got } : null, // 小机器人手里拿着的新零件；夹走以后 held 为真
      cards: (G.noCards ? [] : G.open_()).map(x => ({ text: x.label, w: Math.max(1e-6, G.gain(x)), t: x })), tip:liveTip, shots: G.ep?.film ? [] : shots.pips(),
      fog: G.fog.look(see), hunt: sc && sc.x.on ? sc.x.look : null, aid, // fog、hunt、aid 界面不用，自动测试看它们
      draw: p => {
        O.p = p; p.hot = undefined; if (sc && sc.x.on) sc.x.draw(p); if (aid && hud.tool === PU && !bit && !shots.still && !near && !G.air) shots.draw(p); if (!G.close) G.fog.mark(p, see); if (!G.over && !dark && !(G.endT > 0)) draw(p, bit);
      },
    });
  },

  // ---- 点火环：九个点就是九个缸，点着就亮，空圈是没点着。底下那片颜色是哪半边烫，外面三道短线是风吹哪边 ----
  mini(g) {
    const C = M / 2, s = G.sim, t = G.now, blink = Math.sin(t * 9) > -.2, dot = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); }, scan = G.scan && G.scan.x.on ? G.scan.x : null; dot(C, C, C); g.fillStyle = 'rgba(12,20,19,.82)'; g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 11px B612,sans-serif';
    for (const i of [0, 1]) { const h = clamp((s.T[i] - .5) / .4); if (h <= 0) continue; const a = i ? -TAU / 4 : TAU / 4; g.beginPath(); g.moveTo(C, C); g.arc(C, C, 40, a, a + TAU / 2); g.closePath(); g.fillStyle = `rgba(255,${lerp(150, 60, h) | 0},40,${.10 + h * .42})`; g.fill(); }
    if (G.gearsIn) for (let i = 0; i < 3; i++) { const q = (t * 1.5 + i / 3) % 1, x = C + (s.side ? 1 : -1) * lerp(41, 12, q), y = C + (i - 1) * 19, l = s.side ? 11 : -11; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y); g.strokeStyle = `rgba(150,226,240,${(s.lag > 0 ? .25 : .85) * Math.sin(q * Math.PI)})`; g.lineWidth = 2.5; g.lineCap = 'round'; g.stroke(); }
    for (let k = 0; k < N; k++) {
      const c = G.e.cyls[k], a = th(k), x = C + Math.cos(a) * 31, y = C - Math.sin(a) * 31, w = G.works(k), fire = c.burn; dot(x, y, 8.5);
      if (w && !fire) { const b = c.beat || 0; g.fillStyle = `rgb(${lerp(58, 255, b) | 0},${lerp(68, 246, b) | 0},${lerp(60, 205, b) | 0})`; g.fill(); g.fillStyle = b > .4 ? '#101816' : '#ece8d6'; } else { g.fillStyle = fire && blink ? '#a5260e' : '#0c1413'; g.fill(); g.strokeStyle = blink ? RED : '#7a2a1c'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#ffb09a'; } g.fillText(k + 1, x, y + .7);
      if (scan && scan.at === k) { dot(x, y, 10); g.strokeStyle = BONE; g.lineWidth = 2.5; g.stroke(); }
    }
    dot(C, C, 7); g.fillStyle = '#3a443c'; g.fill(); g.strokeStyle = '#7f8f8c'; g.lineWidth = 1.6; g.stroke();
  },
};
