// 火箭这边的界面接线：把这一帧的状态整理成 ../hud.js 要的数据，右上角的小图怎么画，机器放多大、放哪。坏处的圈和箭头在 ../chain.js
import { TAU, clamp, lerp } from '../kit.js';
import { TOOLS, GR, LN, PU } from './tools.js';
import { shots, marks as O, draw, tip, spin, heat } from '../chain.js';
import { Hud, store, link, scores } from '../hud.js'; import { feel } from '../feel.js';
import { S as A } from './audio.js';
import L from './layout.js';
import { F0, RED, TUNE } from './sim.js';
import { G } from './game.js';
import { grip } from './bite.js';

const NAME = { tube: '冷却管', patch: '钢板' }, FACE = 'assets/crew/tang-', el = id => document.getElementById(id), MW = 118, MH = 78;
export const home = link('rocket', { start(hard, best) { const h = hard ? 'h' : 'n', o = UI.best[h]; if (best > (o ? o.score : 0)) UI.best[h] = { score: best }; UI.go(hard); }, show: () => G.show.start(), stop: () => G.show.stop(), mute: v => G.hud.setMute(v) }); // 主界面发来的消息

export const UI = {
  best: scores('rocket.best'), told: store.get('rocket.told.tornado', {}), pt: null, // told：来电 open、点火关火 key、递零件 part……教过的就不再教
  tell(k) { this.told[k] = 1; if (!window.JH_BOT) store.set('rocket.told.tornado', this.told); },
  init(ic, parts) {
    this.parts = parts; this.app = el('app'); if (home.inside) G.host.next = () => { G.menu(true); this.st('menu'); this.hush(); home.send('next', { hard: G.hard0 }); };
    const hud = this.hud = G.hud = new Hud({ app: this.app, cv: el('gl'), grip, tools: TOOLS.map((t, i) => ({ name: t.name, icon: ic[i] })), unit: '', mini: [MW, MH], host: G.host, parts: GR, partner: { name: '唐工', flip: ['关火', '点火'], face: { calm: FACE + 'calm.webp', alert: FACE + 'alert.webp', panic: FACE + 'panic.webp', joy: FACE + 'joy.webp' } } }); feel(G, A, { table: TOOLS, way: spin, hot: heat }); // 每件工具按下、干活、做完、失手的声音和震动，用公用的
    A.mute = hud.mute; for (const t of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, () => { if (G.state === 'menu' && !G.show.active) return; if (!A.on || A.x.state !== 'running') A.start(); }, { capture: true, passive: true }); // 直接进来时还没碰过屏幕，声音等第一次触碰再响
  },
  st(s) { this.app.dataset.s = s; }, lost(on) { this.app.classList.toggle('lost', on); },
  go(hard) { if (G.show && G.show.active) G.show.stop(); clearTimeout(this.ht); A.start(); this.lost(false); this.st('play'); G.hard0 = !!hard; G.start(hard); this.frame(0); },
  hush() { clearTimeout(this.ht); this.ht = setTimeout(() => { if (A.on && G.state === 'menu' && !G.show.active) A.x.suspend(); }, 700); }, // 标题画面不出声，也省电
  win() { this.st('win'); },
  result(r) {
    this.st('done'); A.stamp();
    const {rank,score,note}=r;
    this.hud.win({rank,score,note});
    home.send('done',{hard:!!G.hard,rank,score});
  },
  fail() { this.st('done'); this.hud.fail(G.failText || G.why); },
  quit() { if (!home.inside && !window.JH_BOT) { location.href = 'index.html' + location.search; return; } this.lost(false); G.menu(true); this.st('menu'); this.hush(); home.send('exit'); },

  frame(dt) {
    if (G.state !== 'play') { this.hud.frame(dt, {}); return; } const urge = !G.over && !!G.ep.urge, mute = urge && !grip.t; // 同一刻只催一件事：催左下角的键时，故障牌、圈、换工具的话都收掉；手上正咬着的那处，圈和手势还留着。手上的活正停着（点着火、泡在油里）也不说怎么修，要说的是键
    const s = G.sim, dark = G.dark, f = G.cur, near = !!f, see = dark || G.over || mute ? [] : G.shown_(), top = dark || mute ? null : G.lead(), bit = grip.t, spots = see.filter(x => (x !== f || !grip.t) && G.fog.of(x) < .6).map(x => { const p = O.at(x); return { t: x, x: p.x, y: p.y, r: near ? O.R(p, x) : 22, top: x === top }; });
    const k = G.offer, sc = G.scan, aid = shots.look(!dark && !G.ep.night && !G.ep.film && !G.over && G.view === 'all' && !s.off); // 白汽盖住的坏处不画圈，照样点得中
    const m = G.gauge; // 场次给的：左上角 gauge、目标 goal、进度 progress、键的数据 act、小图 mini 整张换掉、miniMark 在原图上加画。没有就照旧
    this.hud.frame(dt, {
      // 坠落倒计时单独记，进度由维修和升轨共同决定。
      record:G.ep.finished&&G.ep.id===4?Math.ceil(G.ep.remain):m?.v??s.fuel,
      recordMeter:G.ep.finished&&G.ep.id===4?'坠落倒计时':m?.name??'燃料',
      recordUnit:G.ep.finished&&G.ep.id===4?'秒':m?.unit??'吨',
      recordProgress: G.ep.id === 4, progress:G.progress ?? s.v, objective:G.goal ?? (s.off?'点火升空':s.lean?'解除偏航':s.drive>.25?'冲刺入轨':undefined), measure:m ? m.name : s.off?'坠毁前':'燃料', ...(m ? { main: m.v, unit: m.unit, rate: 0, bar: m.bar, low: m.low } : s.off ? { main: Math.ceil(s.left), unit: '秒', rate: 0, bar: s.left / 30, low: s.left < 8 } : { main: s.fuel, unit:'吨', rate: -s.use, bar: s.fuel / F0, low: s.fuel < 45 }), drop: !m && !!s.cool, mini: g => { if (G.mini) G.mini(g); else { this.mini(g); G.miniMark?.(g); } }, spots,
      act: G.over || G.shy && !this.hud.les || s.off || s.lean ? null : { v: Math.min(1, s.hot), line: RED, on: !!s.cool, stuck: s.stuck ? '降温没反应！' : '', ...G.act }, // 头像那一圈是三段里最红的那段
      part: k && !G.over && !dark ? { icon: this.parts[k.k], name: NAME[k.k], t: k.t, held: !!G.got } : null, // 小机器人手里拿着的新零件；夹走以后 held 为真
      cards: urge ? [] : G.open_().filter(x => G.ep.carded(x)).map(x => ({ text: x.label, w: G.gain(x), t: x })), tip: urge || f && (!G.ep.carded(f) || f.s && f.s.m !== 'scan' && G.ep.still(f)) ? null : tip(bit), shots: shots.pips(), fog: G.fog.look(see), hunt: sc && sc.x.on ? sc.x.look : null, aid, // fog、hunt、aid 界面不用，自动测试看它们
      draw: p => {
        if (sc && sc.x.on) sc.x.draw(p); const w = G.faults.find(x => x.x && x.x.found && x.x.win); if (w) w.x.frame(p);
        if (aid && G.tool === PU && !bit && !shots.still && !near && !G.air) shots.draw(p); if (G.tool === LN && !bit && !near && !dark && !G.over && !G.hard) for (const r of G.reds) if (r.live) { const q = O.at(r); p.ring(q.x, q.y, 20); } if (!G.close) G.fog.mark(p, see); if (!G.over && !dark && !mute && !(G.endT > 0)) draw(p, bit);
      },
    });
  },

  // 小图：地面到轨道的一条弧，箭头是现在飞到哪。火关了，箭头往回走；最底下那道红线，碰到就是掉下去了
  mini(g) {
    const s = G.sim, P = t => { const u = 1 - t; return [u * u * 12 + 2 * u * t * 22 + t * t * 104, u * u * 68 + 2 * u * t * 14 + t * t * 15]; }, seg = (a, b, w, c, d) => { g.beginPath(); for (let i = 0; i <= 24; i++) { const q = P(a + (b - a) * i / 24); i ? g.lineTo(...q) : g.moveTo(...q); } g.lineWidth = w; g.strokeStyle = c; g.setLineDash(d || []); g.stroke(); g.setLineDash([]); }, v = clamp(s.v), off = s.off, bk = Math.sin(G.now * 9) > -.2; g.lineCap = 'round';
    g.fillStyle = 'rgba(12,20,19,.62)'; g.beginPath(); g.roundRect(0, 0, MW, MH, 6); g.fill(); g.save(); g.beginPath(); g.roundRect(0, 0, MW, MH, 6); g.clip(); g.beginPath(); g.arc(30, 172, 108, 0, TAU); g.fillStyle = '#24576a'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#7fc6dc'; g.stroke(); g.restore();
    seg(0, 1, 2, 'rgba(236,232,214,.34)', [2, 5]); seg(0, v, 4, off ? '#ff8a5a' : s.drive>.25?'#7af7db':'#ece8d6'); if (off) seg(v, Math.max(v, s.v0), 4, 'rgba(255,138,90,.34)'); g.beginPath(); g.arc(104, 15, 6, 0, TAU); g.lineWidth = 3; g.strokeStyle = '#8cd6e8'; g.stroke();
    if (off || s.lean) { const [x, y] = P(TUNE.crash), [x1, y1] = P(TUNE.crash + .02), a = Math.atan2(y1 - y, x1 - x) + TAU / 4; g.lineWidth = 4; g.strokeStyle = '#ff3b1f'; g.beginPath(); g.moveTo(x - Math.cos(a) * 9, y - Math.sin(a) * 9); g.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); g.stroke(); }
    const [x, y] = P(v), [x1, y1] = P(Math.min(1, v + .02)), a = Math.atan2(y1 - y, x1 - x); g.save(); g.translate(x, y); g.rotate((v > .985 ? 0 : a) + (off ? Math.PI : 0)); g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, 5.5); g.lineTo(-3, 0); g.lineTo(-6, -5.5); g.closePath(); g.fillStyle = off && bk ? '#ff6a3a' : '#fff4d2'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#0c1413'; g.stroke(); g.restore();
  },
};
// 会坏的地方，全景取景和量间距都用它：[x, y, 半径, z]
UI.pts = () => [...L.valves, ...L.pumps, ...Object.values(L.flanges), ...Object.values(L.tubes).map(t => t.p), L.gas, L.jet, [-1.95, 0, .52], ...L.seams.map(([x, y]) => [x, y, .35])];
// 标题画面的机位：从尾部斜着看，切开的尾舱落在屏幕右边 46%–100%，整支箭往左上方收过去，头锥刚好不被左边的色板盖住
UI.title = function () {
  const w = G.w, h = G.h, id = w + ',' + h; if (this.ti && this.ti.id === id) return this.ti; const F = h / 2 / Math.tan(18 * Math.PI / 180), s = Math.min(w * .52 / 8.8, h * .92 / 6.5); return this.ti = { id, d: F / s, look: [.1, 0, 0], az: .12, el: .05, x: w * (w / h < 2 ? .81 : .79), y: h * .60 };
};
// 全景放多大、放哪：所有会坏的地方一起放大，直到碰上界面或屏幕边。at 是世界坐标，放到屏幕的 x, y，每单位 s 像素
UI.put = function () {
  const B = this.hud.box; if (this.pt && this.pt.id === B.id) return this.pt; const w = B.W, h = B.H, Q = B.solid, tx = .05, ty = .08, at = [-.2, 0], C = this.pts(), R = 18;
  const ok = (x, y, s) => C.every(c => { const z = c[2] || 0, u = c[0] - at[0], v = c[1] - at[1], e = s / (1 - (z + u * tx + v * ty) * s * .65 / h), X = x + (u - z * tx) * e, Y = y - (v - z * ty) * e; return X - R > 0 && X + R < w && Y - R > 0 && Y + R < h && Q.every(q => Math.hypot(Math.max(q.l - X, 0, X - q.r), Math.max(q.t - Y, 0, Y - q.b)) > R); });
  const n = Math.max(10, w / 70); let b = { x: w / 2, y: h / 2, s: 1 }; const scan = (x0, x1, y0, y1, d) => { for (let x = x0; x <= x1; x += d) for (let y = y0; y <= y1; y += d) if (ok(x, y, b.s * 1.004)) { let a = b.s * 1.004, c = 600; for (let i = 0; i < 12; i++) { const m = (a + c) / 2; ok(x, y, m) ? a = m : c = m; } b = { x, y, s: a }; } }; scan(w * .15, w * .85, h * .2, h * .85, n); scan(b.x - n, b.x + n, b.y - n, b.y + n, n / 4); return this.pt = { ...b, at, id: B.id };
};

// 拿探针找的时候靠多近：泵放在中间，留出绕一圈的地方；冷却管连着粗环一起看得见
UI.scan = function (v) {
  const B = this.hud.box.open, w = B.r - B.l, h = B.b - B.t; if (v === 'pipe') { const s = Math.min(h / 1.66, w / 2.5, 260); return { at: [1.22, .14, .1], x: (B.l + B.r) / 2, y: (B.t + B.b) / 2, s }; }
  const p = L.pumps[v === 'pump1' ? 1 : 0], t = h < 180 ? B.t - 30 : B.t, s = Math.min((B.b - t) / (h < 180 ? .80 : .93), w / 1.3, 320); return { at: [p[0], p[1], p[2]], x: (B.l + B.r) / 2, y: (t + B.b) / 2, s }; // 矮屏上推近些，叶片才认得出；最上面那片会挨着故障牌
};
