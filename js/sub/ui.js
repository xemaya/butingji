// 深潜器的界面：深度、故障单、机器总览、工具栏、助手、结算；以及画在零件旁边的手势提示
import { V, TAU, clamp, lerp } from '../kit.js';
import { TOOLS, WR } from '../tools.js';
import { G, EYE, FAST, COMPS, NAME, CORE } from './game.js';
import { D0, SILL, LINE, ELEC, GAS, MOTOR, PUMP } from './sim.js';
import { S as A } from './audio.js';
import { mountMate, WORD, RANK, TITLE } from './shared.js';
import L from './layout.js';
const el = id => document.getElementById(id), store = { get(k, d) { try { const v = localStorage.getItem('butingji.sub.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('butingji.sub.' + k, JSON.stringify(v)); } catch (e) { } } };
const LINES = { S: '出水的时候，壳体上一处漏点都没有。', A: '五个舱都干着回来。', B: '回来了，排水泵还得再转一阵。', C: '回来了。壳体要整个返修。' };
// 从主界面打开时地址是 sub.html#full-0 或 #full-1（1 是严苛），直接开修；离开时把成绩发回去
const HOST = /^#full-[01]$/.test(location.hash), INSIDE = HOST && parent !== window, BACK = INSIDE ? '回接诊' : '回主页';
const CB = '#fff8dc', AMB = '#f0b323';

export const UI = {
  best: store.get('best', {}), marks: [],
  init(ic) {
    this.app = el('app'); this.mate = mountMate(el('face')); el('rail').innerHTML = TOOLS.map((t, i) => `<button type="button" class="tool" data-k="${i}" aria-label="${t.name}，${t.verb}"><img src="${ic[i]}" alt=""><kbd>${i + 1}</kbd><b>${t.name}</b></button>`).join(''); this.tools = [...document.querySelectorAll('.tool')]; this.ic = ic.map(s => { const m = new Image(); m.src = s; return m; });
    this.tools.forEach(b => { b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); G.pick(+b.dataset.k); }); b.addEventListener('click', e => { if (!e.detail) G.pick(+b.dataset.k); }); });
    const on = (i, f) => el(i).addEventListener('click', f), dive = () => { A.start(); this.pause(false); G.start(this.hard); };
    on('go', dive); on('f-re', dive); on('p-re', dive); on('p-go', () => this.pause(false)); for (const i of ['f-me', 'p-me']) on(i, () => { this.pause(false); this.menu(); });
    on('hard', () => { this.hard = !this.hard; A.start(); A.sel(); this.note(); }); on('back', () => G.back()); on('log', e => { const q = e.target.closest('li'); if (q && q.dataset.v) this.jump(q.dataset.v === 'core' ? 'core' : +q.dataset.v); });
    el('dial').addEventListener('pointerdown', e => { e.stopPropagation(); const v = this.pickDial(e); if (v != null) this.jump(v); }); on('focus', () => G.focus()); on('pz', () => this.pause(true)); on('snd', () => this.sound()); on('p-sn', () => this.sound()); A.mute = store.get('mute', false); this.icon(); this.note(); el('game').textContent = TITLE; document.title = TITLE + ' 深潜器'; // 游戏名只在 words.js 里定一次
    for (const t of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, () => { if (G.state === 'menu' && !A.on) return; if (!A.on || A.x.state !== 'running') A.start(); }, { capture: true, passive: true }); // 从接诊页直接进来时还没碰过屏幕，声音等第一次触碰再响
    for (const i of ['f-me', 'p-me']) el(i).textContent = BACK;
  },
  point(i, s = 5) { const e = el(i); e.classList.add('pt'); clearTimeout(e.pt); e.pt = setTimeout(() => e.classList.remove('pt'), s * 1000); }, // 教学时把仪表圈出来
  st(s) { this.app.dataset.s = s; this.app.classList.remove('failed', 'paused', 'lost'); }, menu() { if (INSIDE) { A.quiet(); parent.postMessage(Object.assign({ from: 'sub', type: this.ran ? 'done' : 'exit', caseId: 'full', hard: !!this.hard }, this.ran), '*'); return; } this.st('menu'); this.note(); G.menu(); this.st('menu'); },
  auto() { if (!HOST) return; this.hard = location.hash.endsWith('1'); A.start(); G.start(this.hard); },
  note() { const b = this.best[this.hard ? 'h' : 'n']; el('hard').setAttribute('aria-pressed', !!this.hard); el('note').textContent = this.hard ? '助手不提示怎么修，也不报位置，漏得更快。' + (b ? `最好 ${b.rank}，${b.score} 分。` : '') : b ? `最好 ${b.rank}，${b.score} 分。` : '一次大约五分钟。戴上耳机，主泵停了听得出来。'; },
  play() { this.st('play'); el('log').innerHTML = ''; this.last = {}; this.score(); this.mood('calm'); el('line').textContent = '准备下潜。'; }, win() { this.app.classList.remove('paused'); this.app.dataset.s = 'win'; },
  view(v) { this.app.dataset.v = v === 'all' || v === 'menu' || v === 'spool' ? v : 'near'; }, pick(k) { this.tools && this.tools.forEach((b, i) => b.classList.toggle('on', i === k)); },
  say(s, m = 'calm') { el('line').textContent = s; const b = el('say'); b.classList.remove('new'); void b.offsetWidth; b.classList.add('new'); this.mood(m); this.mate.talk(1 + s.length * .07); }, mood(m) { this.mate && this.mate.mood(m); el('say').classList.toggle('panic', m === 'panic'); },
  billH: 0, billW: 0, jump(v) { if (G.state === 'play' && !G.over && !G.paused && G.view !== 'spool') G.go(v); }, mark(x, y) { const m = this.marks.find(m => Math.abs(x - m.x) < m.w / 2 + 8 && Math.abs(y - m.y) < 30); return m ? m.v : null; },
  toast(s) { const t = el('toast'); t.textContent = s; t.classList.remove('go'); void t.offsetWidth; t.classList.add('go'); }, drop(m) { const s = document.createElement('div'); s.className = 'dropn'; s.textContent = `−${m}`; el('hud').append(s); setTimeout(() => s.remove(), 900); }, score() { el('cb').textContent = G.combo > 1 ? `连续到位 ${G.combo}` : ''; },

  // 故障单只写看见的，不写病根；普通单里过几秒会报出在哪个舱
  tickets(F) {
    const box = el('log'), M = new Map(); for (const f of F) if (!f.done && !G.locked(f)) { const m = M.get(f.label) || { v: [] }; if (G.told(f) && f.view !== 'spool' && !m.v.includes(f.view)) m.v.push(f.view); M.set(f.label, m); }
    for (const li of [...box.children]) if (!li.classList.contains('ok') && !M.has(li.dataset.l)) { li.classList.add('ok'); delete li.dataset.v; setTimeout(() => li.remove(), 1300); }
    for (const [l, m] of M) { let li = [...box.children].find(x => x.dataset.l === l && !x.classList.contains('ok')); if (!li) { li = document.createElement('li'); li.dataset.l = l; box.append(li); } const n = m.v.filter(v => typeof v === 'number' && !l.startsWith(NAME[v])).map(v => NAME[v]), h = l + (n.length ? `<i>${n.join('、')}</i>` : ''); if (li.h !== h) { li.h = h; li.innerHTML = h; } if (m.v.length) li.dataset.v = m.v.find(v => v !== G.view) ?? m.v[0]; else delete li.dataset.v; }
  },
  frame() {
    const see = G.state === 'play' && G.xT > 0; if (see !== this.sees) this.app.classList.toggle('see', this.sees = see);
    if (G.state === 'play') {
      const L = this.last, s = G.sim, a = Math.round(s.d); if (a !== L.a) { el('am').textContent = L.a = a; el('ab').style.setProperty('--p', clamp(s.d / D0) * 100 + '%'); el('alt').classList.toggle('low', a < 300 && !G.rise); } const v = Math.round(s.vs * 10) / 10; if (v !== L.v) { L.v = v; el('vs').textContent = Math.abs(v) > .15 ? `${v < 0 ? '沉' : '升'} ${Math.abs(v).toFixed(1)} 米/秒` : ''; el('vs').className = v < -1.5 ? 'dn' : ''; }
      const o = Math.round(s.o2 * 100); if (o !== L.o) { L.o = o; el('oxy').querySelector('i').style.setProperty('--p', o + '%'); el('oxy').querySelector('b').textContent = o + '%'; el('oxy').classList.toggle('low', o < 40); }
      const g = G.xT > 0 ? G.xT / EYE * 100 : G.fastT > 0 ? G.fastT / FAST * 100 : G.gauge * 100; if (Math.round(g) !== L.g) { L.g = Math.round(g); el('fg').style.strokeDasharray = g + ' 100'; el('focus').classList.toggle('full', g >= 100 || G.xT > 0); el('focus').classList.toggle('fast', G.fastT > 0); }
      const h = this.hint = G.hint(), k = h && h.tool !== G.tool ? h.tool : -1; if (k !== L.k) { L.k = k; this.tools.forEach((b, i) => b.classList.toggle('want', i === k)); } if (Math.floor(G.now * 4) !== L.t) { L.t = Math.floor(G.now * 4); this.tickets(G.faults); this.room(); } this.dial();
    }
    this.over();
  },

  // 机器总览：五只圆就是五个舱，里面的水就是真实水位，黄线是门槛，图标灭了就是停转
  DX(x) { return (x + 4.42) * 41.5 + 6; }, DY(y) { return 128 - y * 41.5; },
  pickDial(e) { const b = el('dc').getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 388, y = (e.clientY - b.top) / b.height * 256; let r = null, d0 = 64; COMPS.forEach((c, k) => { const d = Math.hypot(x - this.DX(c.c[0]), y - this.DY(c.c[1])) - (c.r - 1.2) * 41; if (d < d0) { d0 = d; r = k; } }); if (G.coreOpen && Math.hypot(x - this.DX(CORE.x), y - this.DY(CORE.y)) < 26) r = 'core'; return r; },
  dial() {
    const g = el('dc').getContext('2d'), s = G.sim, t = G.now; g.clearRect(0, 0, 388, 256); g.fillStyle = 'rgba(12,20,19,.82)'; g.beginPath(); g.roundRect(0, 0, 388, 256, 14); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; const cx = k => this.DX(COMPS[k].c[0]), cy = k => this.DY(COMPS[k].c[1]), run = [s.power, s.scrub && s.power, s.motorEff > .6, s.pumpEff > .5, true];
    L.links.forEach(([a, b], i) => { const shut = s.sealed[a] || s.sealed[b], q = Math.abs(s.flow[i]) > .002; g.strokeStyle = shut ? '#5b6668' : q ? '#58c8ea' : '#33474c'; g.lineWidth = q ? 13 : 9; g.beginPath(); g.moveTo(cx(a), cy(a)); g.lineTo(cx(b), cy(b)); g.stroke(); });
    { const x = this.DX(CORE.x), y = this.DY(0), on = G.coreOpen; g.beginPath(); g.arc(x, y, 21, 0, TAU); g.fillStyle = on ? Math.sin(t * 8) > 0 || G.rise ? '#ff4b2b' : '#7a2a1c' : '#33474c'; if (G.rise) g.fillStyle = '#b9bf45'; g.fill(); g.fillStyle = '#0c1413'; g.font = '700 21px "Noto Sans SC",sans-serif'; g.fillText('阀', x, y + 1); }
    COMPS.forEach((c, k) => {
      const x = cx(k), y = cy(k), r = c.r * 41.5 - 5, lv = s.lv[k], hot = lv >= LINE; g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = s.sealed[k] ? '#222b2d' : s.power ? '#3a3e33' : '#2b1a17'; g.fill(); g.clip();
      const wy = y + r - 2 * r * lv; g.beginPath(); g.moveTo(x - r, y + r); for (let i = -r; i <= r; i += 6) g.lineTo(x + i, wy + (lv > .01 ? Math.sin(t * 3 + i * .12) * 2.2 : 3)); g.lineTo(x + r, y + r); g.closePath(); g.fillStyle = hot ? '#2f8fd8' : '#2b9cc4'; g.fill(); const sy = y + r - 2 * r * SILL; g.strokeStyle = lv >= SILL ? '#fff' : AMB; g.lineWidth = 2.5; g.setLineDash([7, 6]); g.beginPath(); g.moveTo(x - r, sy); g.lineTo(x + r, sy); g.stroke(); g.setLineDash([]); g.restore();
      const bad = !run[k] || hot; g.beginPath(); g.arc(x, y, r, 0, TAU); g.lineWidth = G.view === k ? 7 : 4; g.strokeStyle = s.sealed[k] ? '#8b9698' : bad && Math.sin(t * 9) > -.2 ? '#ff4b2b' : G.view === k ? CB : '#7f8f8c'; g.stroke();
      g.font = `700 ${k === 4 ? 34 : 30}px "Noto Sans SC",sans-serif`; g.lineWidth = 5; g.strokeStyle = 'rgba(12,20,19,.7)'; const w = '电气推泵人'[k]; g.strokeText(w, x, y - 6); g.fillStyle = s.sealed[k] ? '#8b9698' : bad ? '#ff9a7e' : CB; g.fillText(w, x, y - 6);
      g.font = '700 20px B612,sans-serif'; const n = s.sealed[k] ? '封' : lv > .02 ? Math.round(lv * 100) + (s.net[k] > .006 ? '↑' : s.net[k] < -.006 ? '↓' : '') : ''; if (n) { g.strokeText(n, x, y + 22); g.fillStyle = s.sealed[k] ? '#b9c4c5' : '#fff'; g.fillText(n, x, y + 22); }
    });
  },
  result(r) {
    const h = G.hard ? 'h' : 'n', o = this.best[h], nb = !o || r.score > o.score, K = 'CBAS', mx = Math.max(1, ...r.tally), X = LINES[r.rank]; if (!this.ran || r.score > this.ran.score) this.ran = { hard: !!G.hard, rank: r.rank, score: r.score }; this.best[h] = { score: Math.max(r.score, o ? o.score : 0), rank: o && K.indexOf(o.rank) > K.indexOf(r.rank) ? o.rank : r.rank }; store.set('best', this.best); this.st('done');
    const sub = r.lost ? `封掉了${G.sim.sealed.map((v, k) => v ? NAME[k] : '').filter(Boolean).join('、')}。` : X;
    el('bill').innerHTML = `<div id="stamp">${r.rank}<small>${RANK[r.rank]}</small></div><h2>下潜记录</h2><p class="c">${sub}</p>${[4, 3, 2, 1].map(q => `<div class="bar"><span>${WORD[q]}</span><i style="--w:${r.tally[q] / mx * 100}%"></i><span>${r.tally[q]}</span></div>`).join('')}<div class="nums"><div><b>${Math.round(r.low)}</b><small>离压溃最近</small></div><div><b>${Math.round(r.o2 * 100)}%</b><small>剩余氧气</small></div><div><b>${Math.floor(r.time / 60)}:${String(Math.floor(r.time % 60)).padStart(2, '0')}</b><small>用时</small></div></div><div class="total"><span>${nb && o ? '新纪录' : '总分'}</span><b>${r.score}</b></div><div class="row"><button type="button" class="main" id="r-re">再潜一次</button><button type="button" class="ghost" id="r-me">${BACK}</button></div>`;
    el('r-re').onclick = () => G.start(this.hard); el('r-me').onclick = () => this.menu(); setTimeout(() => A.stamp(), 850); this.billH = el('bill').offsetHeight; this.billW = el('bill').offsetWidth;
  },
  fail() {
    const T = Object.entries(G.loss).sort((a, b) => b[1] - a[1])[0], N = { water: '舱里的积水', motor: '推进停转', core: '阀芯拆开的那段时间' }, Lf = [...new Set(G.open_().map(f => f.cause))]; el('f-h').textContent = G.why === 'air' ? '氧气耗尽' : '到了压溃深度'; const sl = G.sim.sealed.map((v, k) => v ? NAME[k] : '').filter(Boolean);
    el('f-p').textContent = (Lf.length ? `还没修好的：${Lf.slice(0, 4).join('、')}。` : '') + (G.why === 'air' ? '氧气低于四成时，先保气舱和吸收罐。' : T ? `掉深度最多的是${N[T[0]]}，一共 ${Math.round(T[1])} 米。` : '') + (sl.length ? `封掉的舱：${sl.join('、')}。` : ''); this.app.classList.add('failed');
  },
  pause(on) { if (on && (G.state !== 'play' || G.over)) return; G.paused = on; this.app.classList.toggle('paused', on); if (on) { A.quiet(); G.cancel(); } }, sound() { A.start(); A.setMute(!A.mute); store.set('mute', A.mute); this.icon(); },
  icon() { el('snd').innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9.5h4l5-4.5v14l-5-4.5H4z"/>${A.mute ? '<path d="M17 9l5 6M22 9l-5 6"/>' : '<path d="M16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11"/>'}</svg>`; el('p-sn').textContent = A.mute ? '打开声音' : '关掉声音'; },

  // ---- 画面上的提示 ----
  over() {
    const g = this.g, w = G.w, h = G.h; g.setTransform(this.d, 0, 0, this.d, 0, 0); g.clearRect(0, 0, w, h); g.lineCap = g.lineJoin = 'round'; O.q = null; O.box = (this.lg || []).slice(); O.late = null; if (G.state !== 'play') return; this.marks = [];
    if (G.ct >= .8 && !G.over) { if (G.xT > 0) this.see(); else { O.late = []; for (const f of G.faults) if (!f.done && f.view === G.view && !G.locked(f)) f.draw(O); const q = this.hint; if (q && !q.f.done) { const s = O.at(q.f), ic = this.ic[q.tool]; O.chip(s.x, this.lift(s), q.tool === G.tool ? q.text : `${TOOLS[q.tool].name}：${q.text}`, { ic, hot: q.tool !== G.tool, s }); } this.tags(); this.doors(); this.nav(); O.late.forEach(f => f()); O.late = null; this.tags(1); if (O.q) { O.q(); O.q = null; } } }
    for (const f of G.floats) { const s = G.scr(f.p), k = f.t, z = k < .12 ? lerp(2, 1, k / .12) : 1; g.save(); g.globalAlpha = k > .8 ? clamp(1 - (k - .8) / .35) : 1; g.translate(clamp(s.x, 80, w - 80), Math.max(90, s.y - (G.ptr.touch ? 100 : 66) - k * 30)); g.rotate(-.05); g.scale(z, z); const c = ['#ff6a4a', '#ffb08f', '#ece8d6', '#ffd77a', '#fff'][f.q]; g.font = `900 ${f.s.length > 3 ? 24 : f.q === 4 ? 46 : 38}px "Noto Sans SC",sans-serif`; g.textAlign = 'center'; g.lineWidth = 9; g.strokeStyle = f.q === 4 ? '#8a5a08' : 'rgba(10,16,15,.9)'; g.strokeText(f.s, 0, 0); g.fillStyle = c; g.fillText(f.s, 0, 0); g.restore(); }
  },
  // 水密门：快保不住时在手轮旁边给出封舱的提示；封着的舱提示怎么打开
  doors() {
    for (const w of G.wheels) { if (G.view !== 'all' && G.view !== w.k) continue; const s = O.at(w), held = G.held === w; if (held) { O.turn(s, w, w.shut ? -1 : 1, 30); continue; } if (w.shut) { if (G.view === w.k) { O.turn(s, w, -1, 26); O.chip(s.x, s.y + (s.y < G.h / 2 ? 64 : -64), '封着：扳手，逆时针打开', { ic: this.ic[WR] }); } continue; } if (G.lost(w.k)) { O.turn(s, w, 1, G.view === 'all' ? 22 : 28); if (!G.hard) O.chip(s.x, s.y + (s.y < G.h / 2 ? 58 : -58), G.view === 'all' ? `封${NAME[w.k]}` : G.port ? '救不过来就封舱' : '救不过来就封舱：顺时针', { ic: this.ic[WR], red: 1 }); } else if (G.view !== 'all' && G.tool === WR && Math.hypot(s.x - G.ptr.x, s.y - G.ptr.y) < 60) { O.ring(s, 28); O.chip(s.x, s.y + (s.y < G.h / 2 ? 58 : -58), `水密门：封${NAME[w.k]}`, {}); } }
  },
};
// 仪表和工具栏以外的地方
UI.room = function () { // 量一遍仪表和工具栏占了多少，镜头和提示都用剩下的空处。刘海和底部横条已经算在它们的位置里
  const o = el('app').getBoundingClientRect(), R = i => { const b = el(i).getBoundingClientRect(); return { l: b.left - o.left, r: b.right - o.left, t: b.top - o.top, b: b.bottom - o.top }; }, a = R('alt'), l = R('log'), d = R('dial'), f = R('focus'), t = R('rail'), w = G.w, h = G.h, s = h < 480, see = G.xT > 0, lb = see ? 0 : l.b;
  this.bx = G.port ? { l: 8, r: w - 8, t: Math.max(a.b, d.b, lb) + 28, b: see && h < 700 ? t.t - 40 : f.t - 26 } : s ? { l: Math.max(a.r, see ? 0 : l.r) + 14, r: d.l - 14, t: 40, b: t.t - 26 } : { l: 270, r: w - 262, t: 84, b: h - 150 };
  this.lg = see ? [] : [...el('log').children].map(e => { const b = e.getBoundingClientRect(); return [(b.left + b.right) / 2 - o.left, (b.top + b.bottom) / 2 - o.top, b.width, b.height]; });
  G.pad = G.port ? { t: Math.max(a.b, d.b) + 6, b: h - f.t + 4 } : s ? { t: 6, b: h - t.t + 6 } : null;
};
UI.safe = function () { if (!this.bx) this.room(); return { ...this.bx }; };
UI.lift = function (s) { const t = G.port ? this.safe().t : 44, y = s.y - 104; return y >= t ? y : s.y - t >= 60 ? t : s.y + (G.ptr.touch ? 124 : 104); }; // 提示牌在零件上方，手从下面伸过来挡不住；顶到头了才放到下面
// 竖屏看全船时，每个舱下面直接标水位，不用去看右上角
UI.tags = function (ink) { // 先占位，别的牌让开；最后才画，圈不会压住数字
  if (!(G.port || G.h < 480) || G.view !== 'all') return; const g = this.g, s = G.sim; COMPS.forEach((c, k) => { const lv = s.lv[k], t = s.sealed[k] ? '已封' : lv > .02 ? Math.round(lv * 100) + (s.net[k] > .006 ? '↑' : s.net[k] < -.006 ? '↓' : '') : ''; if (!t) return; const p = G.scr(V(c.c[0], c.c[1] - c.r * .97, .5)), hot = !s.sealed[k] && lv >= SILL; g.font = '700 16px B612,"Noto Sans SC",sans-serif'; const W = g.measureText(t).width + 16; if (!ink) { O.box.push([p.x, p.y, W, 24]); return; } g.fillStyle = hot ? '#ff4b2b' : 'rgba(12,20,19,.88)'; g.beginPath(); g.roundRect(p.x - W / 2, p.y - 12, W, 24, 4); g.fill(); g.fillStyle = hot ? '#fff' : CB; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, p.x, p.y + 1); g.textBaseline = 'alphabetic'; });
};
// 指路：别处的故障，在画面里就圈出来，在画面外就在边上给箭头；点一下直接过去
UI.nav = function () {
  if (G.hard || G.held || G.view === 'spool') return; const S = new Map(); for (const f of G.faults) if (!f.done && f.view !== G.view && f.view !== 'spool' && !G.locked(f) && G.told(f)) { const m = S.get(f.view); if (!m || G.gain(f) > G.gain(m)) S.set(f.view, f); } const w = G.w, h = G.h, B = this.safe(), all = G.view === 'all', top = [...S.values()].reduce((a, f) => !a || G.gain(f) > G.gain(a) ? f : a, null);
  for (const [v, f] of S) { const p = G.scr(G.where(f)), sm = all && (G.port || h < 480), mx = sm ? 20 : 60, inn = p.x > mx && p.x < w - mx && p.y > 60 && p.y < B.b + 20; if (inn) { O.ring(p, all ? 46 : 38, sm && f !== top ? 0 : 1); this.marks.push({ x: p.x, y: p.y, w: 90, v }); if (sm && (f !== top || !G.port && G.nth > 1)) continue; /* 手机上地方小，只给最急的那处挂牌；横过来只在头两回挂 */ const y = p.y + (all && G.port ? v < 2 || v === 4 ? -76 : h < 700 ? 84 : 100 : p.y > h * .3 ? -70 : 70), t = G.nth < 2 && all && f === top ? '点这里靠近' : f.label; const W = O.chip(p.x, y, t, { hot: 1 }); this.marks.push({ x: O.cx, y: O.cy, w: W, v }); } else { const e = this.edge(p, B), W = O.chip(e.x, e.y, f.label, { hot: 1, dir: e.a, B }); this.marks.push({ x: O.cx, y: O.cy, w: W, v }); } }
};
UI.edge = (p, B) => { const cx = (B.l + B.r) / 2, cy = (B.t + B.b) / 2, dx = p.x - cx, dy = p.y - cy, k = Math.min((B.r - B.l) / 2 / Math.max(1, Math.abs(dx)), (B.b - B.t) / 2 / Math.max(1, Math.abs(dy))); return { x: cx + dx * k, y: cy + dy * k, a: Math.atan2(dy, dx) }; };
// 看穿：每处病根一张牌，写明多少秒后出事；最该先救的那张标出来
UI.see = function () {
  const g = this.g, w = G.w, h = G.h, B = this.safe(), n = G.port || h < 480; if (!G.plan) G.forecast(); if (n && !G.port) B.l = 12; let F = G.open_(); const seen = new Set(); F = F.filter(f => { if (f.fx) return true; if (seen.has(f.label)) return false; seen.add(f.label); return true; });
  const D = F.filter(f => f.fx), best = D.length > 1 ? D.reduce((a, f) => G.gain(f) > G.gain(a) ? f : a) : null, Q = F.map(f => ({ f, p: f.view === G.view || typeof f.view === 'number' ? G.scr(f.a()) : G.scr(CORE) }));
  g.globalCompositeOperation = 'lighter'; for (const q of Q) { const r = 56 + 10 * Math.sin(G.now * 7), e = g.createRadialGradient(q.p.x, q.p.y, 0, q.p.x, q.p.y, r); e.addColorStop(0, 'rgba(255,120,40,.55)'); e.addColorStop(1, 'rgba(255,60,10,0)'); g.fillStyle = e; g.fillRect(q.p.x - r, q.p.y - r, r * 2, r * 2); } g.globalCompositeOperation = 'source-over';
  const c = G.scr(typeof G.view === 'number' ? V(COMPS[G.view].c[0], COMPS[G.view].c[1], 0) : CORE); for (const q of Q) { q.off = q.p.x < 10 || q.p.x > w - 10 || q.p.y < 10 || q.p.y > B.b + 60; if (q.off) { const e = this.edge(q.p, B); q.x = e.x; q.y = e.y; q.a = e.a; continue; } q.x = q.p.x + (q.p.x >= c.x ? 1 : -1); q.y = clamp(q.p.y - (n ? 20 : 62), B.t, B.b); }
  // 竖屏：机器在中间，上半的牌叠在它上面，下半的牌叠在它下面，把机器让出来
  if (G.port) { const my = c.y, R = Q.sort((a, b) => a.p.y - b.p.y), nu = Math.max(R.length - 3, Math.min(R.filter(q => q.p.y < my).length, G.h < 700 ? 1 : 3)); R.forEach((q, i) => { q.off = false; delete q.a; q.x = clamp(q.p.x, 110, w - 110); q.y = i < nu ? B.t + i * 60 : B.b - 4 - (R.length - 1 - i) * 60; if (i >= nu && q.y > B.b + 10) q.x = Math.min(q.x, w - 214); }); }
  else for (const side of [0, 1]) { // 横屏：左半和右半各排一列
    const R = Q.filter(q => +(q.x >= c.x) === side).sort((a, b) => a.y - b.y), gp = n ? 60 : 70; const I = R.filter(q => !q.off).map(q => q.p.x), cx = side ? clamp(Math.max(...I) + (n ? 118 : 136), 0, w - (n ? 282 : 200)) : clamp(Math.min(...I) - (n ? 118 : 136), n ? 112 : 200, w); for (const q of R) q.x = q.off ? side ? B.r : B.l : cx; if (R.length && side && Math.max(...R.map(q => q.x)) + 105 > w - (n ? 180 : 262)) R[0].y = Math.max(R[0].y, n ? 150 : 224); /* 右上角是总览，牌从它下面排起 */ if (R.length && !side && Math.min(...R.map(q => q.x)) < (n ? 330 : 360)) R[0].y = Math.max(R[0].y, n ? 110 : 148); /* 左上角是深度表 */ for (let i = 1; i < R.length; i++) R[i].y = Math.max(R[i].y, R[i - 1].y + gp); const ov = R.length ? R[R.length - 1].y - B.b : 0; if (ov > 0) { R[R.length - 1].y = B.b; for (let i = R.length - 2; i >= 0; i--) R[i].y = Math.min(R[i].y, R[i + 1].y - gp); }
  }
  for (const q of Q) if (!q.off) { g.beginPath(); g.moveTo(q.p.x, q.p.y); g.lineTo(q.x, q.y); O.ink(2, '#ff9a5a', .9); } // 引线先画，压在牌的下面
  for (const q of Q) { const f = q.f, b = f === best; const W = O.chip(q.x, q.y, (b ? '先救：' : '') + f.cause, { ic: this.ic[f.hint()[0]], red: b, hot: 1, dir: q.a, B: q.off ? B : null, sub: f.after ? (f.flow ? NAME[f.k] + '，' : '') + f.after() : '' }); if (f.view !== G.view && f.view !== 'spool') this.marks.push({ x: q.off ? clamp(q.x, B.l + W / 2, B.r - W / 2) : q.x, y: q.y, w: W, v: f.view }); }
  for (const q of Q) if (!q.off) { g.beginPath(); g.arc(q.p.x, q.p.y, 5, 0, TAU); g.fillStyle = q.f === best ? '#ff4b2b' : '#ff9a5a'; g.fill(); O.ink(2, CB); }
};
const fg = () => G.ptr.touch && G.ptr.down; // 手指正按着屏幕
export const O = {
  // 进度环挪到手指上方，中间是手里的工具，一根细线连回零件
  over(s, q, c) { const g = UI.g, t = UI.safe().t, y0 = s.y - 116, up = y0 > (G.port ? t - 20 : 44), y = up ? y0 : s.y, x = up ? clamp(s.x, 44, G.w - 44) : s.x + (s.x > G.w / 2 ? -122 : 122); g.beginPath(); g.moveTo(s.x + (x - s.x) * .5, s.y + (y - s.y) * .5); g.lineTo(x, y); this.ink(2, CB, .6); g.beginPath(); g.arc(x, y, 34, 0, TAU); g.fillStyle = 'rgba(12,20,19,.9)'; g.fill(); g.drawImage(UI.ic[G.tool], x - 18, y - 18, 36, 36); g.lineWidth = 7; g.beginPath(); g.arc(x, y, 30, 0, TAU); g.strokeStyle = 'rgba(255,248,220,.22)'; g.stroke(); g.beginPath(); g.arc(x, y, 30, -TAU / 4, -TAU / 4 + TAU * clamp(q)); g.strokeStyle = c; g.stroke(); },
  // 放大镜：补焊和加油时手指正好盖住零件，把那一小块放大画在旁边。位置按下时选好，整条缝走完都不压住缝
  lens(q, c, f, ice = 0) {
    const g = UI.g, p = G.ptr, Z = 1.35, R = G.h < 480 ? 50 : 60, w = G.w, cv = UI.gl || (UI.gl = el('gl')), k = cv.width / w, r = R / Z, t = G.port ? UI.safe().t - 30 + R : R + 8; if (this.lf !== G.held) { this.lf = G.held; this.lo = this.spot(G.held, R, t); } const [ox, oy] = this.lo, [xa, xb] = this.span(R), x = clamp(p.x + ox, xa, xb), y = Math.max(ox ? t : Math.min(t, p.y - 100), p.y + oy);
    g.save(); g.beginPath(); g.arc(x, y, R, 0, TAU); g.fillStyle = '#0c1413'; g.fill(); g.clip(); g.drawImage(cv, (p.x - r) * k, (p.y - r) * k, 2 * r * k, 2 * r * k, x - R, y - R, 2 * R, 2 * R); g.translate(x, y); g.scale(Z, Z); g.translate(-p.x, -p.y); f(); g.restore();
    g.beginPath(); g.arc(x, y, R, 0, TAU); g.strokeStyle = '#0c1413'; g.lineWidth = 11; g.stroke(); g.strokeStyle = 'rgba(255,248,220,.35)'; g.lineWidth = 6; g.stroke(); g.beginPath(); g.arc(x, y, R, -TAU / 4, -TAU / 4 + TAU * clamp(q)); g.strokeStyle = c; g.stroke(); if (ice > 0) { g.beginPath(); g.arc(x, y, R - 9, -TAU / 4, -TAU / 4 + TAU * clamp(ice)); this.ink(3, ice < .3 ? '#ff8a66' : '#7fd8e6'); } // 里圈：冰还能撑多久
  },
  span(R) { const B = UI.safe(); return G.h < 480 && !G.port ? [B.l + R, B.r - R] : [R + 8, G.w - R - 8]; }, // 横着拿手机时，两边是仪表
  spot(f, R, t) { const [xa, xb] = this.span(R), L = []; if (f && f.L) for (let j = Math.floor(f.i); j < f.L.length; j += 3) L.push(G.scr(f.at(j))); if (!L.length) L.push(G.ptr); let b = [0, -134], bs = -1e9; for (const o of [[0, -134], [-124, -84], [124, -84]]) { let m = 1e9; for (const a of L) { const x = clamp(a.x + o[0], xa, xb), y = Math.max(t, a.y + o[1]); m = Math.min(m, Math.hypot(a.x - x, a.y - y) - R); for (const e of L) m = Math.min(m, Math.hypot(e.x - x, e.y - y) - R + 26); } const s = m + (o[0] ? 0 : 8); if (s > bs) { bs = s; b = o; } } return b; },
  ink(w, c = CB, a = 1) { const g = UI.g; g.globalAlpha = a * .8; g.strokeStyle = '#0c1413'; g.lineWidth = w + 4; g.stroke(); g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w; g.stroke(); g.globalAlpha = 1; }, at(f) { return G.scr(f.a()); },
  ring(s, r, on) { const g = UI.g, q = r * (on ? 1 + .09 * Math.sin(G.now * 7) : 1); g.beginPath(); g.arc(s.x, s.y, q, 0, TAU); this.ink(on ? 3 : 2, CB, on ? 1 : .55); }, gauge(s, q, r = 34, c = '#ffd77a') { if (fg() && (G.held || G.spray && Math.hypot(s.x - G.ptr.x, s.y - G.ptr.y) < 90)) { this.q = () => G.held && G.held.dry ? this.lens(q, c, () => this.ring(s, 26)) : this.over(s, q, c); return; } const g = UI.g; g.beginPath(); g.arc(s.x, s.y, r, 0, TAU); this.ink(6, 'rgba(255,255,255,.25)', .8); g.beginPath(); g.arc(s.x, s.y, r, -TAU / 4, -TAU / 4 + TAU * clamp(q)); this.ink(6, c); },
  ice(s, f) { if (G.weld === f && fg()) return; if (f.ft > 0) this.gauge(s, f.ft / f.hold_ice(), 48, '#9fe9f2'); else this.gauge(s, f.ice, 44, '#9fe9f2'); }, // 冰还能撑多久
  turn(s, f, dir, r = 34) { if (G.held === f || f.p > 0) this.gauge(s, f.p, r); else this.ring(s, r - 4, 1); if (G.held === f) return; const g = UI.g, R = r + 15, a = G.now * 2.4 * dir, b = a + 1.7 * dir; g.beginPath(); g.arc(s.x, s.y, R, a, b, dir < 0); const x = s.x + Math.cos(b) * R, y = s.y + Math.sin(b) * R, t = b + dir * TAU / 4; g.moveTo(x - Math.cos(t - .6) * 11, y - Math.sin(t - .6) * 11); g.lineTo(x, y); g.lineTo(x - Math.cos(t + .6) * 11, y - Math.sin(t + .6) * 11); this.ink(3.5); },
  arrow(s, a, L) { const g = UI.g, k = (G.now * 1.4) % 1, x = s.x + Math.cos(a) * (40 + L * k * .5), y = s.y + Math.sin(a) * (40 + L * k * .5), X = x + Math.cos(a) * 34, Y = y + Math.sin(a) * 34; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.moveTo(X - Math.cos(a - .6) * 12, Y - Math.sin(a - .6) * 12); g.lineTo(X, Y); g.lineTo(X - Math.cos(a + .6) * 12, Y - Math.sin(a + .6) * 12); this.ink(4, CB, 1 - k * k); }, out(s, c) { this.arrow(s, Math.atan2(s.y - c.y, s.x - c.x), 60); },
  link(a, b) { const g = UI.g; g.setLineDash([4, 12]); g.lineDashOffset = -G.now * 40; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); this.ink(3, CB, .8); g.setLineDash([]); }, text(s, t, dy) { const g = UI.g, y = s.y + dy; g.font = '700 16px "Noto Sans SC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(t).width + 20; g.fillStyle = 'rgba(12,20,19,.86)'; g.beginPath(); g.roundRect(s.x - w / 2, y - 15, w, 30, 4); g.fill(); g.fillStyle = CB; g.fillText(t, s.x, y + 1); g.textBaseline = 'alphabetic'; },
  beat(s, q, n, m, hit) { const g = UI.g, r = 24; g.beginPath(); g.arc(s.x, s.y, r, 0, TAU); if (hit) { g.fillStyle = '#ff4b2b'; g.fill(); } this.ink(4, CB); if (hit) { g.font = '900 24px "Noto Sans SC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('敲', s.x, s.y + 1); g.textBaseline = 'alphabetic'; } g.beginPath(); g.arc(s.x, s.y, r + 78 * q, 0, TAU); this.ink(4, '#ff8a66', clamp(1.15 - q * .8)); this.pips(s, n, m); },
  // 提示牌：ic 工具图标，hot 亮底，red 红底，s 连到零件上的小尖，dir 朝画面外的箭头，sub 第二行小字
  chip(x, y, t, o = {}) {
    const g = UI.g, n = G.port || G.h < 480, fs = n ? 16 : 17, H = (n ? 38 : 44) + (o.sub ? 18 : 0); g.font = `700 ${fs}px "Noto Sans SC",sans-serif`; let tw = g.measureText(t).width; if (o.sub) { g.font = `700 14px "Noto Sans SC",sans-serif`; tw = Math.max(tw, g.measureText(o.sub).width); } const I = n ? 38 : 44, iw = o.ic ? I - 4 : 0, W = tw + iw + 26 + (o.dir != null ? 22 : 0); x = o.B ? clamp(x, o.B.l + W / 2, o.B.r - W / 2) : clamp(x, W / 2 + 8, G.w - W / 2 - 8);
    if (!(G.xT > 0)) { // 先画的占位，后来的让开：往上下找最近的空处
      const hit = q => this.box.some(b => Math.abs(b[0] - x) < (b[2] + W) / 2 + 6 && Math.abs(b[1] - q) < (b[3] + H) / 2 + 6), y0 = y; for (let d = 6; d < 190 && hit(y); d += 6) y = !hit(y0 + d) ? y0 + d : !hit(y0 - d) && y0 - d > 60 ? y0 - d : y; this.box.push([x, y, W, H]); this.cx = x; this.cy = y;
    }
    const ink = () => { // 牌最后画，圈和箭头压不住字
    const l = x - W / 2, bg = o.red ? '#ff4b2b' : o.hot ? CB : 'rgba(12,20,19,.9)', fg = o.red ? '#fff' : o.hot ? '#101816' : CB; if (o.s) { const up = y < o.s.y ? 1 : -1, tx = clamp(o.s.x, l + 18, l + W - 18); g.fillStyle = bg; g.beginPath(); g.moveTo(tx - 10, y + up * (H / 2 - 2)); g.lineTo(tx + 10, y + up * (H / 2 - 2)); g.lineTo(tx, y + up * (H / 2 + 11)); g.fill(); } g.fillStyle = bg; g.beginPath(); g.roundRect(l, y - H / 2, W, H, 5); g.fill();
    if (o.ic && o.ic.complete) { const b = o.s && o.hot ? 1.5 * Math.sin(G.now * 9) : 0; if (o.hot || o.red) { g.fillStyle = '#1a2422'; g.beginPath(); g.roundRect(l + 4, y - I / 2 + 4, I - 8, I - 8, 4); g.fill(); } g.drawImage(o.ic, l + 4 - b, y - I / 2 + 4 - b, I - 8 + b * 2, I - 8 + b * 2); }
    g.fillStyle = fg; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `700 ${fs}px "Noto Sans SC",sans-serif`; g.fillText(t, l + iw + 13, y + 1 - (o.sub ? 10 : 0)); if (o.sub) { g.font = `700 14px "Noto Sans SC",sans-serif`; g.globalAlpha = .82; g.fillText(o.sub, l + iw + 13, y + (n ? 12 : 13)); g.globalAlpha = 1; }
    if (o.dir != null) { const ax = l + W - 18; g.save(); g.translate(ax, y); g.rotate(o.dir); g.beginPath(); g.moveTo(9, 0); g.lineTo(-7, -8); g.lineTo(-2.5, 0); g.lineTo(-7, 8); g.closePath(); g.fillStyle = o.red ? '#fff' : '#ff4b2b'; g.fill(); g.restore(); } g.textBaseline = 'alphabetic'; };
    if (this.late) this.late.push(ink); else ink(); return W;
  },
  pips(s, n, m) { const g = UI.g; for (let i = 0; i < m; i++) { g.beginPath(); g.arc(s.x + (i - (m - 1) / 2) * 20, s.y + 46, 6, 0, TAU); g.fillStyle = i < n ? '#ffd77a' : 'rgba(12,20,19,.8)'; g.fill(); g.strokeStyle = CB; g.lineWidth = 2; g.stroke(); } },
  path(f) { if (G.weld === f && fg()) this.q = () => this.lens(f.i / (f.L.length - 1), '#bff2ff', () => this.seam(f), f.ft > 0 ? f.ft / f.hold_ice() : 0); this.seam(f); },
  seam(f) { const g = UI.g, n = f.L.length, i0 = Math.floor(f.i); g.beginPath(); for (let j = i0; j < n; j += 3) { const s = G.scr(f.at(j)); g[j === i0 ? 'moveTo' : 'lineTo'](s.x, s.y); } g.setLineDash([12, 11]); g.lineDashOffset = -G.now * 26; this.ink(4); g.setLineDash([]); const e = G.scr(f.at(n - 1)); g.beginPath(); g.arc(e.x, e.y, 7, 0, TAU); this.ink(3); if (G.weld === f) { const s = this.at(f); g.beginPath(); g.arc(s.x, s.y, 16, 0, TAU); this.ink(4, '#bff2ff'); } },
};
