// 深潜器这边的界面接线：把这一帧的状态整理成 ../hud.js 要的数据，右上角的小图怎么画，船在屏幕上放多大、放哪。坏处的圈和箭头在 ../chain.js
import { TAU, clamp } from '../kit.js';
import { TOOLS, GR, PU } from './tools.js';
import { shots, marks as O, draw, tip, spin, heat } from '../chain.js';
import { Hud, store, link, scores } from '../hud.js';
import { feel } from '../feel.js';
import { S as A } from './audio.js';
import L from './layout.js';
import { D0, SILL, LINE, RED } from './sim.js';
import { G, COMPS } from './game.js';
import { grip } from './bite.js';

const NEW = { fuse: '保险', can: '吸收罐' }, FACE = 'assets/sub/zhou-', el = id => document.getElementById(id), MW = 118, MH = 78, MX = x => 7 + (x + 4.22) * 12, MY = y => MH / 2 - y * 12.4; // 小图：世界坐标 → 画布
export const home = link('sub', { start(hard, best) { const h = hard ? 'h' : 'n', o = UI.best[h]; if (best > (o ? o.score : 0)) UI.best[h] = { score: best }; UI.go(hard); }, show: () => G.show.start(), stop: () => G.show.stop(), mute: v => G.hud.setMute(v) }); // 主界面发来的消息

// 同一场全程只采一种读数。第四场的上浮电池在抛载前尚未启动。
const reading=s=>G.E?.id==='e4'?100*(s.up?.bat??1):100*(1-s.air);
function failureHint(){
  if(!G.over)return '';
  const e=G.E;
  switch(G.why){
    case 'lost':return '开门让橙色救生舱先过，等人过了再关门挡水。';
    case 'wash':return '堵住船尾，船头的水留着。爪子够到管口就往上提。';
    case 'box':return e?.lure?'用抓钳把钩子从箱子上拖到锚上。':'灯下别拧、别焊。钩住箱子就横着割断缆绳。';
    case 'tip':return '灯一走，先堵漏水最急的地方，别让样本箱滑下去。';
    case 'crush':return '先点探针，按住左右扫。看见橙色钢球，停住别松手。';
    case 'air':return '右上角看余氧。快憋不住就开门，换口气再关上。';
    case 'crew':return e?.id==='e4'?'阀盖拧开就关门。要换气只开一会儿，马上关回去挡水。':
      e?.id==='e2'?'漆皮到手就拧紧载人球的接头，别再放水进来。':'关门挡住海水，先堵靠近右边载人球的漏口。';
    case 'ball':return '右边的载人球靠开门放气。黄弧退下去，再关门排水。';
    case 'bat':return e.cut&&!e.cut.done?'拖缆在把船往下拽。趁还有电，用焊割枪横着割断它。':
      e.grab&&!e.raised?'割断缆绳后，趁机械臂还有电，用抓钳向上提样本箱。':
      '右上角看电量。关门排水才能快点上浮，放完气就关回去。';
    default:return '';
  }
}
export const UI = {
  best: scores('sub.best'), told: store.get('sub.told', {}), pt: {}, // told：开场 open、关门开门 door、点工具 fix、先关门 rift、续命针 shot、递零件 part、吸雾 fog，教过的就不再教
  tell(k) { this.told[k] = 1; if (!window.JH_BOT) store.set('sub.told', this.told); },
  init(ic, parts) {
    this.parts = parts; this.app = el('app'); if (home.inside) G.host.next = () => { G.menu(true); this.st('menu'); this.hush(); home.send('next', { hard: G.hard0 }); };
    const hud = this.hud = G.hud = new Hud({ app: this.app, cv: el('gl'), grip, tools: TOOLS.map((t, i) => ({ name: t.name, icon: ic[i] })), unit: '', mini: [MW, MH], host: G.host, parts: GR, partner: { name: '老周', flip: ['开门', '关门'], face: { calm: FACE + 'calm.webp', alert: FACE + 'alert.webp', panic: FACE + 'panic.webp', joy: FACE + 'joy.webp' } } }); feel(G, A, { table: TOOLS, way: spin, hot: heat }); // 每件工具按下、干活、做完、失手的声音和震动，用公用的
    A.mute = hud.mute; for (const t of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, () => { if (G.state === 'menu' && !G.show.active) return; if (!A.on || A.x.state !== 'running') A.start(); }, { capture: true, passive: true }); // 直接进来时还没碰过屏幕，声音等第一次触碰再响
  },
  st(s) { this.app.dataset.s = s; }, lost(on) { this.app.classList.toggle('lost', on); },
  go(hard) { if (G.show && G.show.active) G.show.stop(); clearTimeout(this.ht); A.start(); this.lost(false); this.st('play'); G.hard0 = !!hard; G.start(hard); this.frame(0); }, // 界面一亮出来，左上就是这一场自己的数
  hush() { clearTimeout(this.ht); this.ht = setTimeout(() => { if (A.on && G.state === 'menu' && !G.show.active) A.x.suspend(); }, 700); }, // 标题画面不出声，也省电
  win() { this.st('win'); },
  result(r) {
    this.st('done'); A.stamp();
    const {rank,score,note}=r;
    this.hud.win({rank,score,note});
    home.send('done',{hard:!!G.hard,rank,score});
  },
  fail() {
    const why=G.failText || (G.why==='air'?'门关得太久，老周闷倒了':G.why==='crew'?'水漫进载人球，老周淹了':'沉到了压溃深度');
    this.hud.fail(why,reading(G.sim));
  },
  quit() { if (!home.inside && !window.JH_BOT) { location.href = 'index.html' + location.search; return; } this.lost(false); G.menu(true); this.st('menu'); this.hush(); home.send('exit'); },

  frame(dt) {
    this.hud.root.classList.toggle('breaking-surface',G.state==='play'&&G.E?.id==='e4'&&G.E.out>0);
    if (G.state !== 'play') { this.hud.frame(dt, {}); return; } const s = G.sim, off = G.over || !!G.rv, f = G.cur, near = !!f, see = off ? [] : G.shown_(), top = off ? null : G.lead(), bit = grip.t, ga = G.gauge;
    const gate=G.E?.gate, inspecting=!!G.rv;
    const battery=s.up&&!G.E.afloat;
    this.hud.e.num.classList.toggle('on-cell',!!battery);
    const spots = gate ? [] : see.filter(x => (x !== f || !bit) && G.fog.of(x) < .6).map(x => { const p = O.at(x); return { t: x, x: p.x, y: p.y, r: G.view === 'all' && !near ? 22 : O.R(p, x), top: x === top || !!(x.back && G.E?.tie) }; }); // 雾盖住的坏处不画圈，照样点得中
    const k = G.offer, sc = G.scan, aid = shots.look(!off && G.port); this.hud.e.pal.classList.toggle('ask', !off && G.nag);
    // 主阀已断电，关门时仍要看得出闷度过线。只变环的颜色，不提前要求开门。
    this.hud.e.pal.classList.toggle('thin-air', !off && G.e.sea && s.shut && s.air >= RED);
    this.hud.frame(dt, {
      rateLabel:battery?'电 '+Math.ceil(100*s.up.bat)+'%':undefined,
      failHint:failureHint(), record:reading(s), recordMeter:G.E?.id==='e4'?'上浮电量':'余氧', recordUnit:'%', main: s.d, mile: G.act, objective: G.goal, instruction: G.E?.instruction, reminder: G.E?.reminder, progress: G.progress, measure: G.rise?'上浮':'距压溃', unit:'米', rate: s.still > 0 || inspecting ? 0 : s.vs, bar: s.d / D0, low: s.d < 300 && !G.rise, drop: s.vs < -9 && !(s.still > 0) && !G.rise, ...(ga && { main: ga.v, measure: ga.name, unit: ga.unit, bar: ga.bar, low: !!ga.low, rate: s.still > 0 ? 0 : ga.rate || 0, drop: false }), mini: g => { this.mini(g); G.miniMark?.(g); }, spots,
      act: inspecting ? {v:s.air,line:null,on:s.shut,want:false,busy:'老周'} : off ? null : { v: s.air, line: RED, want: G.turn, advice: G.advice, on: s.shut, stuck: s.stuck > 0 ? '让我喘口气！' : '' }, // 头像那一圈就是舱里有多闷
      part: k && !off ? { icon: this.parts[k.k], name: NEW[k.k], t: k.t, held: !!G.got } : null, // 小机器人手里拿着的新零件；夹走以后 held 为真
      cards: gate||inspecting ? [] : G.open_().filter(x => (!x.blind || x.x) && !x.keep && !G.E?.later(x) && !G.E?.mute(x) && !(x.back && G.E?.tie)).map(x => ({ text: x.label, w: Math.max(1e-6, G.gain(x) * (x.fx ? 1 : .01)), t: x })), tip: gate||inspecting ? null : G.E?.tip(bit) || tip(bit), shots: shots.pips(),
      fog: G.fog.look(see), hunt: sc && sc.x.on ? sc.x.look : null, aid, // fog、hunt、aid 界面不用，自动测试看它们
      draw: p => {
        if (sc && sc.x.on) sc.x.draw(p); const w = G.faults.find(x => x.x && x.x.found && x.x.win); if (w) w.x.frame(p);
        if (aid && G.tool === PU && !bit && !shots.still && !near && !G.air) shots.draw(p); if (!G.close) G.fog.mark(p, see);
        if (!off) G.paint?.(p); if(!off && !(G.endT>0) && (!gate || G.held) && !G.E?.tip(bit))draw(p,bit);
      },
    });
  },
  // 小图：五只圆就是五个舱，里面的水就是真实水位，虚线是漫到隔壁的门槛；红圈是出事的。关门以后，舱与舱之间横着一道
  mini(g) {
    const s = G.sim, t = G.now, hit = G.open_().filter(f => !f.blind && !(s.up && f.keep)).map(f => f.k), run = [s.power, true, s.motorEff > .6, s.pumpEff > .5, true]; g.fillStyle = 'rgba(12,20,19,.62)'; g.beginPath(); g.roundRect(0, 0, MW, MH, 6); g.fill();
    // 头像外圈是憋气的程度。小图空角给出同一变量的余量，数值与结算页一致。
    g.save();g.fillStyle=s.air>RED?'#ff9d74':'#cbefe9';g.font='700 11px sans-serif';
    g.textAlign='center';g.fillText('氧 '+Math.round(100*(1-s.air))+'%',88,s.up?12:73);g.restore();
    L.links.forEach(([a, b], i) => {
      const A_ = [MX(COMPS[a].c[0]), MY(COMPS[a].c[1])], B_ = [MX(COMPS[b].c[0]), MY(COMPS[b].c[1])], q = Math.abs(s.flow[i]) > .002; g.strokeStyle = q ? '#58c8ea' : '#4a5a5a'; g.lineWidth = q ? 5 : 3; g.beginPath(); g.moveTo(...A_); g.lineTo(...B_); g.stroke(); if (!s.shut) return;
      const dx = B_[0] - A_[0], dy = B_[1] - A_[1], l = Math.hypot(dx, dy), ra = COMPS[a].r * 12.2, k = (ra + (l - ra - COMPS[b].r * 12.2) / 2) / l, x = A_[0] + dx * k, y = A_[1] + dy * k, ux = -dy / l * 5, uy = dx / l * 5; g.strokeStyle = '#fff4d2'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - ux, y - uy); g.lineTo(x + ux, y + uy); g.stroke();
    });
    COMPS.forEach((c, k) => {
      const x = MX(c.c[0]), y = MY(c.c[1]), r = c.r * 12.2 - 1.5, lv = s.lv[k]; g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = s.power ? '#3a3e33' : '#2b1a17'; g.fill(); g.clip(); const wy = y + r - 2 * r * lv; if (lv > .01) { g.beginPath(); g.moveTo(x - r, y + r); for (let i = -r; i <= r; i += 2) g.lineTo(x + i, wy + Math.sin(t * 3 + i * .4) * .7); g.lineTo(x + r, y + r); g.closePath(); g.fillStyle = lv >= LINE ? '#2f8fd8' : '#2ba0c8'; g.fill(); }
      const sy = y + r - 2 * r * SILL; g.strokeStyle = '#f0b323'; g.lineWidth = 1; g.setLineDash([3, 2.5]); g.beginPath(); g.moveTo(x - r, sy); g.lineTo(x + r, sy); g.stroke(); g.setLineDash([]); g.restore();
      const bad = hit.includes(k) || !run[k] || lv >= LINE || !s.up && s.net[k] > .008; g.beginPath(); g.arc(x, y, r, 0, TAU); g.lineWidth = bad ? 3 : 1.8; g.strokeStyle = bad ? '#ff5a3a' : 'rgba(236,232,214,.6)'; g.stroke();
    });
  },
};
// 标题画面的机位：整条船（连同慢慢摆动的幅度）刚好放进屏幕右边 46%–100%，主界面的色板在左边
UI.title = function () {
  const w = G.w, h = G.h, id = w + ',' + h; if (this.ti && this.ti.id === id) return this.ti; const P = this.hull ||= G.boat.hull(), F = h / 2 / Math.tan(18 * Math.PI / 180), az = .13, el = .05, look = [-.9, .1, 0], p = Math.max(6, h * .04), R = { l: w * .46 + p, r: w - p, t: p, b: h - p };
  const V3 = []; for (const a of [-az, 0, az]) for (const e of [-el, 0, el]) { const z = G.face(a, e), m = Math.hypot(z.x, z.z), X = [z.z / m, 0, -z.x / m], Y = [-z.y * z.x / m, m, -z.y * z.z / m]; for (const q of P) { const o = q.map((v, i) => v - look[i]), dot = b => o[0] * b[0] + o[1] * b[1] + o[2] * b[2]; V3.push([dot(X), dot(Y), o[0] * z.x + o[1] * z.y + o[2] * z.z]); } }
  const box = d => { let l = 1e9, r = -1e9, t = -1e9, b = 1e9; for (const [x, y, z] of V3) { const k = F / Math.max(.5, d - z); l = Math.min(l, x * k); r = Math.max(r, x * k); t = Math.max(t, y * k); b = Math.min(b, y * k); } return { l, r, t, b }; }; let a = 5, c = 90; for (let i = 0; i < 26; i++) { const d = (a + c) / 2, q = box(d); q.r - q.l > R.r - R.l || q.t - q.b > R.b - R.t ? a = d : c = d; }
  const q = box(c); return this.ti = { id, d: c, look, az, el, x: (R.l + R.r) / 2 - (q.l + q.r) / 2, y: (R.t + R.b) / 2 + (q.t + q.b) / 2 };
};
// 船放多大、放哪：几个圆（会坏的那一片和手轮）一起放大，直到碰上界面或屏幕边。at 是世界坐标，放到屏幕的 x, y，每单位 s 像素。
// 圆写成 [x, y, 半径, z, 另留几像素]：离镜头近的东西看着更靠外，要按 z 折算；镜头稍微俯看，近的还会往下移
UI.put = function (v) {
  const B = this.hud.box; if (this.id !== B.id) { this.id = B.id; this.pt = {}; } if (this.pt[v]) return this.pt[v]; const w = B.W, h = B.H, Q = B.solid, W = c => { const q = c.wheel * Math.PI / 180; return [c.c[0] + Math.cos(q) * (c.r + .02), c.c[1] + Math.sin(q) * (c.r + .02), .22, L.cut + .16, 2]; };
  const C = [...COMPS.map((c, k) => [c.c[0], c.c[1], k < 4 ? 1.09 : 1.2, .1, k < 4 ? 13 : 0]), ...L.pane.map(p => [COMPS[4].c[0] + p[0], p[1], 0, p[2], 18]), ...COMPS.slice(0, 4).map(W)], tx = .05, ty = .06, at = [.09, 0];
  const ok = (x, y, s) => C.every(c => { const z = c[3] - .1, e = s / (1 - z * s * .65 / h), X = x + (c[0] - at[0] - z * tx) * e, Y = y - (c[1] - at[1] - z * ty) * e, r = c[2] * e + c[4]; return X - r > 0 && X + r < w && Y - r > 0 && Y + r < h && Q.every(q => Math.hypot(Math.max(q.l - X, 0, X - q.r), Math.max(q.t - Y, 0, Y - q.b)) > r); });
  const n = Math.max(12, w / 64); let b = { x: w / 2, y: h / 2, s: 1 }; const scan = (x0, x1, y0, y1, d) => { for (let x = x0; x <= x1; x += d) for (let y = y0; y <= y1; y += d) if (ok(x, y, b.s * 1.004)) { let a = b.s * 1.004, c = 900; for (let i = 0; i < 12; i++) { const m = (a + c) / 2; ok(x, y, m) ? a = m : c = m; } b = { x, y, s: a }; } }; scan(w * .15, w * .85, h * .2, h * .85, n); scan(b.x - n, b.x + n, b.y - n, b.y + n, n / 4); return this.pt[v] = { ...b, at };
};
