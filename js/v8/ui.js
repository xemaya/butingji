// V8 这边的界面接线：把这一帧的状态整理成 ../hud.js 要的数据，右上角的赛道小图怎么画。坏处的圈和箭头在 ../chain.js
import { TAU, clamp, lerp } from '../kit.js';
import { TOOLS, GR, PU } from './tools.js'; import { shots, marks as O, draw, tip, spin, heat } from '../chain.js';
import { Hud, store, link, scores } from '../hud.js'; import { feel } from '../feel.js';
import { S as A } from './audio.js';
import L from './layout.js';
import { D0, WARN, LAP } from './sim.js';
import { G } from './game.js';
import { grip } from './bite.js';

const NAME = { belt: '皮带', lead: '点火线', spring: '弹簧' }, FACE = 'assets/v8/ye-', el = id => document.getElementById(id), MW = 118, MH = 78;
export const home = link('v8', { start(hard, best) { const h = hard ? 'h' : 'n', o = UI.best[h]; if (best > (o ? o.score : 0)) UI.best[h] = { score: best }; UI.go(hard); }, show: () => G.show.start(), stop: () => G.show.stop(), mute: v => G.hud.setMute(v) }); // 主界面发来的消息

// 赛道小图：折线抹圆，弯段加粗；亮点是自己，红点是后车
const MP = (() => { const P = L.map.map(([x, y]) => [8 + x * (MW - 16), 6 + y * (MH - 12)]), n = P.length, o = []; for (let i = 0; i < n; i++) for (let j = 0; j < 12; j++) { const t = j / 12, g = k => P[(i + k + n) % n], a = g(-1), b = g(0), c = g(1), d = g(2); o.push([0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t))); } return o; })();
const TS = [0]; for (const q of L.track) TS.push(TS[TS.length - 1] + q[1]); const C = L.corners, MF = [C[2][1] - 1, ...C.flat()]; // 时间 → 小图上走了几成
const mf = s => { s = (s % LAP + LAP) % LAP; let i = 0; while (i < TS.length - 2 && s >= TS[i + 1]) i++; return (lerp(MF[i], MF[i + 1], (s - TS[i]) / (TS[i + 1] - TS[i])) + 1) % 1; }, mp = f => { const x = (f % 1 + 1) % 1 * MP.length, i = x | 0, a = MP[i], b = MP[(i + 1) % MP.length]; return [lerp(a[0], b[0], x - i), lerp(a[1], b[1], x - i)]; };

export const UI = {
  best: scores('v8.best'), told: store.get('v8.told', {}), // told：开场 open、加速减速 gas、点工具 fix、递零件 part，教过的就不再教
  tell(k) { this.told[k] = 1; if (!window.JH_BOT) store.set('v8.told', this.told); },
  init(ic, parts) {
    this.parts = parts;
    this.app = el('app'); if (home.inside) G.host.next = () => { G.menu(true); this.st('menu'); this.hush(); home.send('next', { hard: G.hard0 }); }; const hud = this.hud = G.hud = new Hud({ app: this.app, cv: el('gl'), grip, tools: TOOLS.map((t, i) => ({ name: t.name, icon: ic[i] })), unit: '米', mini: [MW, MH], host: G.host, parts: GR, partner: { name: '小野', flip: ['加速', '减速'], face: { calm: FACE + 'calm.webp', alert: FACE + 'shout.webp', panic: FACE + 'shout.webp', joy: FACE + 'joy.webp' } } }); feel(G, A, { table: TOOLS, way: spin, hot: heat }); // 每件工具按下、干活、做完、失手的声音和震动，用公用的
    A.mute = hud.mute; for (const t of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, () => { if (G.state === 'menu' && !G.show.active) return; if (!A.on || A.x.state !== 'running') A.start(); }, { capture: true, passive: true }); // 直接进来时还没碰过屏幕，声音等第一次触碰再响
  },
  st(s) { this.app.dataset.s = s; }, lost(on) { this.app.classList.toggle('lost', on); },
  go(hard) { if (G.show && G.show.active) G.show.stop(); clearTimeout(this.ht); A.start(); this.lost(false); this.st('play'); G.hard0 = !!hard; G.start(hard); },
  hush() { clearTimeout(this.ht); this.ht = setTimeout(() => { if (A.on && G.state === 'menu' && !G.show.active) A.x.suspend(); }, 700); }, // 标题画面不出声，也省电
  win() { this.st('win'); },
  result(r) {
    const h = G.hard ? 'h' : 'n', o = this.best[h], K = 'CBAS', nb = !!o && r.score > o.score; this.best[h] = { score: Math.max(r.score, o ? o.score : 0), rank: o && K.indexOf(o.rank) > K.indexOf(r.rank) ? o.rank : r.rank }; if (!home.inside) store.set('v8.best', this.best); this.st('done'); A.stamp(); this.hud.win({ note: r.note, rank: r.rank, score: r.score, best: nb, find: 'assets/v8/ring-k.webp' }); home.send('done', { hard: !!G.hard, rank: r.rank, score: r.score });
  },
  fail() { const f = G.open_().sort((a, b) => G.gain(b) - G.gain(a))[0]; this.hud.fail(G.burnt ? '开了三次锅，发动机烧坏了' : '被渡鸦超过了' + (f ? '\n没来得及修：' + f.label : '')); },
  quit() { if (!home.inside && !window.JH_BOT) { location.href = 'index.html' + location.search; return; } this.lost(false); G.menu(true); this.st('menu'); this.hush(); home.send('exit'); },

  frame(dt) {
    if (G.state !== 'play') { this.hud.frame(dt, {}); return; } const s = G.sim, dark = G.dark, f = G.cur, near = !!f, see = dark || G.over ? [] : G.shown_(), top = dark ? null : G.lead(), spots = see.filter(x => (x !== f || !grip.t) && G.fog.of(x) < .6).map(x => { const p = O.at(x); return { t: x, x: p.x, y: p.y, r: G.view === 'all' && !near ? 22 : O.R(p, x), top: x === top }; }), bit = grip.t;
    const k = G.offer, sc = G.scan, aid = shots.look(!dark && !G.over && G.view === 'all'); // 蒸汽盖住的坏处不画圈，照样点得中
    this.hud.frame(dt, {
      main: G.led, mile: G.mile, rate: s.vs, bar: G.led / D0, low: G.led < 25, drop: s.slow && s.vs < -.2, mini: g => this.mini(g), spots,
      act: G.over || G.shy ? null : { v: Math.min(1, s.T), line: WARN, on: s.slow, bend:s.bend>.35 || s.next<.8, stuck: G.e.stuck ? '油门卡死，减不了速！' : s.cut > 0 ? '发动机断了，等等！' : '' }, // 头像那一圈就是水温
      part: k && !G.over && !dark ? { icon: this.parts[k.k], name: NAME[k.k], t: k.t, held: !!G.got } : null, // 小机器人手里拿着的新零件；夹走以后 held 为真
      cards: G.open_().map(x => ({ text: x.label, w: Math.max(1e-6, G.gain(x) * (x.fx ? 1 : .01)), t: x })), tip: tip(bit), shots: shots.pips(),
      fog: G.fog.look(see), hunt: sc && sc.x.on ? sc.x.look : null, aid, // fog、hunt、aid 界面不用，自动测试看它们
      draw: p => {
        if (sc && sc.x.on) sc.x.draw(p); if (G.found) { const q = G.scr(G.found); p.ring(q.x, q.y, 24, true); } const kw = G.faults.find(x => x.x && x.x.found && x.x.win); if (kw) kw.x.frame(p);
        if (aid && G.tool === PU && !bit && !shots.still && !near && !G.air) shots.draw(p); if (!G.close) G.fog.mark(p, see);
        if (!G.over && !dark && !(G.endT > 0)) draw(p, bit);
      },
    });
  },
  mini(g) {
    const s = G.sim, t = G.now, n = MP.length, line = (a, b, w, c) => { g.beginPath(); for (let i = Math.floor(a * n); i <= b * n; i++) { const p = MP[(i + n) % n]; g.lineTo(p[0], p[1]); } g.strokeStyle = c; g.lineWidth = w; g.stroke(); }; g.fillStyle = 'rgba(12,20,19,.62)'; g.beginPath(); g.roundRect(0, 0, MW, MH, 6); g.fill(); g.lineCap = 'round'; g.lineJoin = 'round';
    line(0, 1, 3, 'rgba(236,232,214,.55)'); const q = mf(s.s), nx = s.next; L.corners.forEach(([a, b], i) => { const here = q >= a - .02 && q <= b, soon = nx >= 0 && nx < 3 && Math.abs(((a - q) % 1 + 1) % 1) < .12; line(a, b, 8, here || soon ? '#ffd77a' : 'rgba(255,215,122,.42)'); });
    const dot = (f, r, c) => { const [x, y] = mp(f); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = '#0c1413'; g.fill(); g.beginPath(); g.arc(x, y, r - 1.8, 0, TAU); g.fillStyle = c; g.fill(); }; dot(q - .035 - clamp(G.led / 160) * .20, 5.4, G.led < 25 && Math.sin(t * 10) > 0 ? '#ffb0a0' : '#ff5a3a'); dot(q, 6.6, '#fff');
  },
};
