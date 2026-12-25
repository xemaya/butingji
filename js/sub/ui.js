// 深潜器的界面：深度、故障单、机器总览、工具栏、助手、结算；以及画在零件旁边的手势提示
import { V, TAU, clamp, lerp } from '../kit.js';
import { TOOLS, WR } from '../tools.js';
import { G, EYE, FAST, COMPS, NAME, CORE } from './game.js';
import { D0, SILL, LINE, ELEC, GAS, MOTOR, PUMP } from './sim.js';
import { S as A } from './audio.js';
import { mountMate, WORD } from './shared.js';
import L from './layout.js';
const el = id => document.getElementById(id), store = { get(k, d) { try { const v = localStorage.getItem('butingji.sub.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('butingji.sub.' + k, JSON.stringify(v)); } catch (e) { } } };
const LINES = { S: ['满分', '出水的时候，壳体上一处漏点都没有。'], A: ['优秀', '五个舱都干着回来。'], B: ['合格', '回来了，排水泵还得再转一阵。'], C: ['勉强', '回来了。壳体要整个返修。'] };
const CB = '#fff8dc', AMB = '#f0b323';

export const UI = {
  best: store.get('best', {}), marks: [],
  init(ic) {
    this.app = el('app'); this.mate = mountMate(el('face')); el('rail').innerHTML = TOOLS.map((t, i) => `<button type="button" class="tool" data-k="${i}" aria-label="${t.name}，${t.verb}"><img src="${ic[i]}" alt=""><kbd>${i + 1}</kbd><b>${t.name}</b></button>`).join(''); this.tools = [...document.querySelectorAll('.tool')]; this.ic = ic.map(s => { const m = new Image(); m.src = s; return m; });
    this.tools.forEach(b => { b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); G.pick(+b.dataset.k); }); b.addEventListener('click', e => { if (!e.detail) G.pick(+b.dataset.k); }); });
    const on = (i, f) => el(i).addEventListener('click', f), dive = () => { A.start(); this.pause(false); G.start(this.hard); };
    on('go', dive); on('f-re', dive); on('p-re', dive); on('p-go', () => this.pause(false)); for (const i of ['f-me', 'p-me']) on(i, () => { this.pause(false); this.menu(); });
    on('hard', () => { this.hard = !this.hard; A.start(); A.sel(); this.note(); }); on('back', () => G.back()); on('log', e => { const q = e.target.closest('li'); if (q && q.dataset.v) this.jump(q.dataset.v === 'core' ? 'core' : +q.dataset.v); });
    el('dial').addEventListener('pointerdown', e => { e.stopPropagation(); const v = this.pickDial(e); if (v != null) this.jump(v); }); on('focus', () => G.focus()); on('pz', () => this.pause(true)); on('snd', () => this.sound()); on('p-sn', () => this.sound()); A.mute = store.get('mute', false); this.icon(); this.note();
  },
  st(s) { this.app.dataset.s = s; this.app.classList.remove('failed', 'paused'); }, menu() { this.st('menu'); this.note(); G.menu(); this.st('menu'); },
  note() { const b = this.best[this.hard ? 'h' : 'n']; el('hard').setAttribute('aria-pressed', !!this.hard); el('note').textContent = this.hard ? '助手不提示怎么修，也不报位置，漏得更快。' + (b ? `最好 ${b.rank}，${b.score} 分。` : '') : b ? `最好 ${b.rank}，${b.score} 分。` : '一次大约五分钟。戴上耳机，主泵停了听得出来。'; },
  play() { this.st('play'); el('log').innerHTML = ''; this.last = {}; this.score(); this.mood('calm'); el('line').textContent = '准备下潜。'; }, win() { this.app.classList.remove('paused'); this.app.dataset.s = 'win'; },
  view(v) { this.app.dataset.v = v === 'all' || v === 'menu' || v === 'spool' ? v : 'near'; }, pick(k) { this.tools && this.tools.forEach((b, i) => b.classList.toggle('on', i === k)); },
  say(s, m = 'calm') { el('line').textContent = s; const b = el('say'); b.classList.remove('new'); void b.offsetWidth; b.classList.add('new'); this.mood(m); this.mate.talk(1 + s.length * .07); }, mood(m) { this.mate && this.mate.mood(m); el('say').classList.toggle('panic', m === 'panic'); },
  jump(v) { if (G.state === 'play' && !G.over && !G.paused && G.view !== 'spool') G.go(v); }, mark(x, y) { const m = this.marks.find(m => Math.abs(x - m.x) < m.w / 2 + 8 && Math.abs(y - m.y) < 30); return m ? m.v : null; },
  toast(s) { const t = el('toast'); t.textContent = s; t.classList.remove('go'); void t.offsetWidth; t.classList.add('go'); }, drop(m) { const s = document.createElement('div'); s.className = 'dropn'; s.textContent = `−${m}`; el('hud').append(s); setTimeout(() => s.remove(), 900); }, score() { el('cb').textContent = G.combo > 1 ? `连续到位 ${G.combo}` : ''; },

  // 故障单只写看见的，不写病根；普通单里过几秒会报出在哪个舱
  tickets(F) {
    const box = el('log'), M = new Map(); for (const f of F) if (!f.done && !G.locked(f)) { const m = M.get(f.label) || { v: [] }; if (G.told(f) && f.view !== 'spool' && !m.v.includes(f.view)) m.v.push(f.view); M.set(f.label, m); }
    for (const li of [...box.children]) if (!li.classList.contains('ok') && !M.has(li.dataset.l)) { li.classList.add('ok'); delete li.dataset.v; setTimeout(() => li.remove(), 1300); }
    for (const [l, m] of M) { let li = [...box.children].find(x => x.dataset.l === l && !x.classList.contains('ok')); if (!li) { li = document.createElement('li'); li.dataset.l = l; box.append(li); } const n = m.v.filter(v => typeof v === 'number' && !l.startsWith(NAME[v])).map(v => NAME[v]), h = l + (n.length ? `<i>${n.join('、')}</i>` : ''); if (li.h !== h) { li.h = h; li.innerHTML = h; } if (m.v.length) li.dataset.v = m.v.find(v => v !== G.view) ?? m.v[0]; else delete li.dataset.v; }
  },
  frame() {
    if (G.state === 'play') {
      const L = this.last, s = G.sim, a = Math.round(s.d); if (a !== L.a) { el('am').textContent = L.a = a; el('ab').style.setProperty('--p', clamp(s.d / D0) * 100 + '%'); el('alt').classList.toggle('low', a < 300 && !G.rise); } const v = Math.round(s.vs * 10) / 10; if (v !== L.v) { L.v = v; el('vs').textContent = Math.abs(v) > .15 ? `${v < 0 ? '沉' : '升'} ${Math.abs(v).toFixed(1)} 米/秒` : ''; el('vs').className = v < -1.5 ? 'dn' : ''; }
      const o = Math.round(s.o2 * 100); if (o !== L.o) { L.o = o; el('oxy').querySelector('i').style.setProperty('--p', o + '%'); el('oxy').querySelector('b').textContent = o + '%'; el('oxy').classList.toggle('low', o < 40); }
      const g = G.xT > 0 ? G.xT / EYE * 100 : G.fastT > 0 ? G.fastT / FAST * 100 : G.gauge * 100; if (Math.round(g) !== L.g) { L.g = Math.round(g); el('fg').style.strokeDasharray = g + ' 100'; el('focus').classList.toggle('full', g >= 100 || G.xT > 0); el('focus').classList.toggle('fast', G.fastT > 0); }
      const h = this.hint = G.hint(), k = h && h.tool !== G.tool ? h.tool : -1; if (k !== L.k) { L.k = k; this.tools.forEach((b, i) => b.classList.toggle('want', i === k)); } if (Math.floor(G.now * 4) !== L.t) { L.t = Math.floor(G.now * 4); this.tickets(G.faults); this.lb = el('log').getBoundingClientRect().bottom - el('app').getBoundingClientRect().top; } this.dial();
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
    const h = G.hard ? 'h' : 'n', o = this.best[h], nb = !o || r.score > o.score, K = 'CBAS', mx = Math.max(1, ...r.tally), X = LINES[r.rank]; this.best[h] = { score: Math.max(r.score, o ? o.score : 0), rank: o && K.indexOf(o.rank) > K.indexOf(r.rank) ? o.rank : r.rank }; store.set('best', this.best); this.st('done');
    const sub = r.lost ? `封掉了 ${G.sim.sealed.map((v, k) => v ? NAME[k] : '').filter(Boolean).join('、')}。` : X[1];
    el('bill').innerHTML = `<div id="stamp">${r.rank}<small>${X[0]}</small></div><h2>下潜记录</h2><p class="c">${sub}</p>${[4, 3, 2, 1].map(q => `<div class="bar"><span>${WORD[q]}</span><i style="--w:${r.tally[q] / mx * 100}%"></i><span>${r.tally[q]}</span></div>`).join('')}<div class="nums"><div><b>${Math.round(r.low)}</b><small>离压溃最近</small></div><div><b>${Math.round(r.o2 * 100)}%</b><small>剩余氧气</small></div><div><b>${Math.floor(r.time / 60)}:${String(Math.floor(r.time % 60)).padStart(2, '0')}</b><small>用时</small></div></div><div class="total"><span>${nb && o ? '新纪录' : '总分'}</span><b>${r.score}</b></div><div class="row"><button type="button" class="main" id="r-re">再潜一次</button><button type="button" class="ghost" id="r-me">回母船</button></div>`;
    el('r-re').onclick = () => G.start(this.hard); el('r-me').onclick = () => this.menu(); setTimeout(() => A.stamp(), 850);
  },
  fail() {
    const T = Object.entries(G.loss).sort((a, b) => b[1] - a[1])[0], N = { water: '舱里的积水', motor: '推进停转', core: '阀芯拆开的那段时间' }, Lf = [...new Set(G.open_().map(f => f.cause))]; el('f-h').textContent = G.why === 'air' ? '氧气耗尽' : '到了压溃深度'; const sl = G.sim.sealed.map((v, k) => v ? NAME[k] : '').filter(Boolean);
    el('f-p').textContent = (Lf.length ? `还没修好的：${Lf.slice(0, 4).join('、')}。` : '') + (G.why === 'air' ? '氧气低于四成时，先保气舱和吸收罐。' : T ? `掉深度最多的是${N[T[0]]}，一共 ${Math.round(T[1])} 米。` : '') + (sl.length ? `封掉的舱：${sl.join('、')}。` : ''); this.app.classList.add('failed');
  },
  pause(on) { if (on && (G.state !== 'play' || G.over)) return; G.paused = on; this.app.classList.toggle('paused', on); if (on) { A.quiet(); G.cancel(); } }, sound() { A.start(); A.setMute(!A.mute); store.set('mute', A.mute); this.icon(); },
  icon() { el('snd').innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9.5h4l5-4.5v14l-5-4.5H4z"/>${A.mute ? '<path d="M17 9l5 6M22 9l-5 6"/>' : '<path d="M16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11"/>'}</svg>`; el('p-sn').textContent = A.mute ? '打开声音' : '关掉声音'; },

  // ---- 画面上的提示 ----
  over() {
    const g = this.g, w = G.w, h = G.h; g.setTransform(this.d, 0, 0, this.d, 0, 0); g.clearRect(0, 0, w, h); g.lineCap = g.lineJoin = 'round'; if (G.state !== 'play') return; this.marks = [];
    if (G.ct >= .8 && !G.over) { if (G.xT > 0) this.see(); else { for (const f of G.faults) if (!f.done && f.view === G.view && !G.locked(f)) f.draw(O); this.doors(); this.nav(); const q = this.hint; if (q && !q.f.done) { const s = O.at(q.f), ic = this.ic[q.tool]; O.chip(s.x, s.y + (s.y < (G.port ? 304 : 190) ? 104 : -104), q.tool === G.tool ? q.text : `${TOOLS[q.tool].name}：${q.text}`, { ic, hot: q.tool !== G.tool, s }); } } }
    for (const f of G.floats) { const s = G.scr(f.p), k = f.t, z = k < .12 ? lerp(2, 1, k / .12) : 1; g.save(); g.globalAlpha = k > .8 ? clamp(1 - (k - .8) / .35) : 1; g.translate(clamp(s.x, 80, w - 80), Math.max(90, s.y - 66 - k * 30)); g.rotate(-.05); g.scale(z, z); const c = ['#ff6a4a', '#ffb08f', '#ece8d6', '#ffd77a', '#fff'][f.q]; g.font = `900 ${f.s.length > 3 ? 24 : f.q === 4 ? 46 : 38}px "Noto Sans SC",sans-serif`; g.textAlign = 'center'; g.lineWidth = 9; g.strokeStyle = f.q === 4 ? '#8a5a08' : 'rgba(10,16,15,.9)'; g.strokeText(f.s, 0, 0); g.fillStyle = c; g.fillText(f.s, 0, 0); g.restore(); }
  },
  // 水密门：快保不住时在手轮旁边给出封舱的提示；封着的舱提示怎么打开
  doors() {
    for (const w of G.wheels) { if (G.view !== 'all' && G.view !== w.k) continue; const s = O.at(w), held = G.held === w; if (held) { O.turn(s, w, w.shut ? -1 : 1, 30); continue; } if (w.shut) { if (G.view === w.k) { O.turn(s, w, -1, 26); O.chip(s.x, s.y + (s.y < G.h / 2 ? 64 : -64), '封着：扳手，逆时针打开', { ic: this.ic[WR] }); } continue; } if (G.lost(w.k)) { O.turn(s, w, 1, G.view === 'all' ? 22 : 28); if (!G.hard) O.chip(s.x, s.y + (s.y < G.h / 2 ? 58 : -58), G.view === 'all' ? `封${NAME[w.k]}` : '救不过来就封舱：顺时针', { ic: this.ic[WR], red: 1 }); } else if (G.view !== 'all' && G.tool === WR && Math.hypot(s.x - G.ptr.x, s.y - G.ptr.y) < 60) { O.ring(s, 28); O.chip(s.x, s.y + (s.y < G.h / 2 ? 58 : -58), `水密门：封${NAME[w.k]}`, {}); } }
  },
};
// 仪表和工具栏以外的地方
UI.safe = () => { const w = G.w, h = G.h, s = h < 480; return G.port ? { l: 8, r: w - 8, t: Math.max(214, (UI.lb || 0) + 32), b: h - 236 } : { l: s ? 196 : 270, r: w - (s ? 180 : 262), t: s ? 74 : 84, b: h - (s ? 100 : 150) }; };
// 指路：别处的故障，在画面里就圈出来，在画面外就在边上给箭头；点一下直接过去
UI.nav = function () {
  if (G.hard || G.held || G.view === 'spool') return; const S = new Map(); for (const f of G.faults) if (!f.done && f.view !== G.view && f.view !== 'spool' && !G.locked(f) && G.told(f)) { const m = S.get(f.view); if (!m || G.gain(f) > G.gain(m)) S.set(f.view, f); } const w = G.w, h = G.h, B = this.safe();
  for (const [v, f] of S) { const p = G.scr(G.where(f)), inn = p.x > 60 && p.x < w - 60 && p.y > 60 && p.y < B.b + 20; if (inn) { O.ring(p, G.view === 'all' ? 46 : 38, 1); const y = p.y + (p.y > h * .3 ? -70 : 70), t = G.nth < 2 && G.view === 'all' ? '点这里靠近' : f.label; O.chip(p.x, y, t, { hot: 1 }); this.marks.push({ x: p.x, y: p.y, w: 90, v }); } else { const e = this.edge(p, B), W = O.chip(e.x, e.y, f.label, { hot: 1, dir: e.a, B }); this.marks.push({ x: e.x, y: e.y, w: W, v }); } }
};
UI.edge = (p, B) => { const cx = (B.l + B.r) / 2, cy = (B.t + B.b) / 2, dx = p.x - cx, dy = p.y - cy, k = Math.min((B.r - B.l) / 2 / Math.max(1, Math.abs(dx)), (B.b - B.t) / 2 / Math.max(1, Math.abs(dy))); return { x: cx + dx * k, y: cy + dy * k, a: Math.atan2(dy, dx) }; };
// 看穿：每处病根一张牌，写明多少秒后出事；最该先救的那张标出来
UI.see = function () {
  const g = this.g, w = G.w, h = G.h, B = this.safe(), n = G.port || h < 480; let F = G.open_(); const seen = new Set(); F = F.filter(f => { if (f.fx) return true; if (seen.has(f.label)) return false; seen.add(f.label); return true; });
  const D = F.filter(f => f.fx), best = D.length > 1 ? D.reduce((a, f) => G.gain(f) > G.gain(a) ? f : a) : null, Q = F.map(f => ({ f, p: f.view === G.view || typeof f.view === 'number' ? G.scr(f.a()) : G.scr(CORE) }));
  g.globalCompositeOperation = 'lighter'; for (const q of Q) { const r = 56 + 10 * Math.sin(G.now * 7), e = g.createRadialGradient(q.p.x, q.p.y, 0, q.p.x, q.p.y, r); e.addColorStop(0, 'rgba(255,120,40,.55)'); e.addColorStop(1, 'rgba(255,60,10,0)'); g.fillStyle = e; g.fillRect(q.p.x - r, q.p.y - r, r * 2, r * 2); } g.globalCompositeOperation = 'source-over';
  const c = G.scr(CORE); for (const q of Q) { q.off = q.p.x < 10 || q.p.x > w - 10 || q.p.y < 10 || q.p.y > B.b + 60; if (q.off) { const e = this.edge(q.p, B); q.x = e.x; q.y = e.y; q.a = e.a; continue; } q.x = clamp(q.p.x + (q.p.x >= c.x ? 1 : -1) * (G.port ? 20 : 100), G.port ? 118 : 200, w - (G.port ? 118 : 200)); q.y = clamp(q.p.y - 62, B.t, B.b); }
  Q.sort((a, b) => a.y - b.y); const gp = n ? 62 : 70; for (let i = 1; i < Q.length; i++) if (Q[i].y - Q[i - 1].y < gp) Q[i].y = Q[i - 1].y + gp; const ov = Q.length ? Q[Q.length - 1].y - B.b : 0; if (ov > 0) Q.forEach(q => q.y -= ov);
  for (const q of Q) { const f = q.f, b = f === best; if (!q.off) { g.beginPath(); g.moveTo(q.p.x, q.p.y); g.lineTo(q.x, q.y); O.ink(2, '#ff9a5a', .9); } const W = O.chip(q.x, q.y, (b ? '先救：' : '') + f.cause, { ic: this.ic[f.hint()[0]], red: b, hot: 1, dir: q.a, B: q.off ? B : null, sub: f.after ? (f.flow ? NAME[f.k] + '，' : '') + f.after() : '' }); if (f.view !== G.view && f.view !== 'spool') this.marks.push({ x: q.x, y: q.y, w: W, v: f.view }); }
};
export const O = {
  ink(w, c = CB, a = 1) { const g = UI.g; g.globalAlpha = a * .8; g.strokeStyle = '#0c1413'; g.lineWidth = w + 4; g.stroke(); g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w; g.stroke(); g.globalAlpha = 1; }, at(f) { return G.scr(f.a()); },
  ring(s, r, on) { const g = UI.g, q = r * (on ? 1 + .09 * Math.sin(G.now * 7) : 1); g.beginPath(); g.arc(s.x, s.y, q, 0, TAU); this.ink(on ? 3 : 2, CB, on ? 1 : .55); }, gauge(s, q, r = 34, c = '#ffd77a') { const g = UI.g; g.beginPath(); g.arc(s.x, s.y, r, 0, TAU); this.ink(6, 'rgba(255,255,255,.25)', .8); g.beginPath(); g.arc(s.x, s.y, r, -TAU / 4, -TAU / 4 + TAU * clamp(q)); this.ink(6, c); },
  ice(s, f) { if (f.ft > 0) this.gauge(s, f.ft / f.hold_ice(), 48, '#9fe9f2'); else this.gauge(s, f.ice, 44, '#9fe9f2'); }, // 冰还能撑多久
  turn(s, f, dir, r = 34) { if (G.held === f || f.p > 0) this.gauge(s, f.p, r); else this.ring(s, r - 4, 1); if (G.held === f) return; const g = UI.g, R = r + 15, a = G.now * 2.4 * dir, b = a + 1.7 * dir; g.beginPath(); g.arc(s.x, s.y, R, a, b, dir < 0); const x = s.x + Math.cos(b) * R, y = s.y + Math.sin(b) * R, t = b + dir * TAU / 4; g.moveTo(x - Math.cos(t - .6) * 11, y - Math.sin(t - .6) * 11); g.lineTo(x, y); g.lineTo(x - Math.cos(t + .6) * 11, y - Math.sin(t + .6) * 11); this.ink(3.5); },
  arrow(s, a, L) { const g = UI.g, k = (G.now * 1.4) % 1, x = s.x + Math.cos(a) * (40 + L * k * .5), y = s.y + Math.sin(a) * (40 + L * k * .5), X = x + Math.cos(a) * 34, Y = y + Math.sin(a) * 34; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.moveTo(X - Math.cos(a - .6) * 12, Y - Math.sin(a - .6) * 12); g.lineTo(X, Y); g.lineTo(X - Math.cos(a + .6) * 12, Y - Math.sin(a + .6) * 12); this.ink(4, CB, 1 - k * k); }, out(s, c) { this.arrow(s, Math.atan2(s.y - c.y, s.x - c.x), 60); },
  link(a, b) { const g = UI.g; g.setLineDash([4, 12]); g.lineDashOffset = -G.now * 40; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); this.ink(3, CB, .8); g.setLineDash([]); }, text(s, t, dy) { const g = UI.g, y = s.y + dy; g.font = '700 16px "Noto Sans SC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(t).width + 20; g.fillStyle = 'rgba(12,20,19,.86)'; g.beginPath(); g.roundRect(s.x - w / 2, y - 15, w, 30, 4); g.fill(); g.fillStyle = CB; g.fillText(t, s.x, y + 1); g.textBaseline = 'alphabetic'; },
  beat(s, q, n, m, hit) { const g = UI.g, r = 24; g.beginPath(); g.arc(s.x, s.y, r, 0, TAU); if (hit) { g.fillStyle = '#ff4b2b'; g.fill(); } this.ink(4, CB); if (hit) { g.font = '900 24px "Noto Sans SC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('敲', s.x, s.y + 1); g.textBaseline = 'alphabetic'; } g.beginPath(); g.arc(s.x, s.y, r + 78 * q, 0, TAU); this.ink(4, '#ff8a66', clamp(1.15 - q * .8)); this.pips(s, n, m); },
  // 提示牌：ic 工具图标，hot 亮底，red 红底，s 连到零件上的小尖，dir 朝画面外的箭头，sub 第二行小字
  chip(x, y, t, o = {}) {
    const g = UI.g, n = G.port || G.h < 480, fs = n ? 15 : 17, H = (n ? 38 : 44) + (o.sub ? (n ? 16 : 18) : 0); g.font = `700 ${fs}px "Noto Sans SC",sans-serif`; let tw = g.measureText(t).width; if (o.sub) { g.font = `700 ${n ? 12 : 14}px "Noto Sans SC",sans-serif`; tw = Math.max(tw, g.measureText(o.sub).width); } const I = n ? 38 : 44, iw = o.ic ? I - 4 : 0, W = tw + iw + 26 + (o.dir != null ? 22 : 0); x = o.B ? clamp(x, o.B.l + W / 2, o.B.r - W / 2) : clamp(x, W / 2 + 8, G.w - W / 2 - 8);
    const l = x - W / 2, bg = o.red ? '#ff4b2b' : o.hot ? CB : 'rgba(12,20,19,.9)', fg = o.red ? '#fff' : o.hot ? '#101816' : CB; if (o.s) { const up = y < o.s.y ? 1 : -1, tx = clamp(o.s.x, l + 18, l + W - 18); g.fillStyle = bg; g.beginPath(); g.moveTo(tx - 10, y + up * (H / 2 - 2)); g.lineTo(tx + 10, y + up * (H / 2 - 2)); g.lineTo(tx, y + up * (H / 2 + 11)); g.fill(); } g.fillStyle = bg; g.beginPath(); g.roundRect(l, y - H / 2, W, H, 5); g.fill();
    if (o.ic && o.ic.complete) { const b = o.s && o.hot ? 1.5 * Math.sin(G.now * 9) : 0; if (o.hot || o.red) { g.fillStyle = '#1a2422'; g.beginPath(); g.roundRect(l + 4, y - I / 2 + 4, I - 8, I - 8, 4); g.fill(); } g.drawImage(o.ic, l + 4 - b, y - I / 2 + 4 - b, I - 8 + b * 2, I - 8 + b * 2); }
    g.fillStyle = fg; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `700 ${fs}px "Noto Sans SC",sans-serif`; g.fillText(t, l + iw + 13, y + 1 - (o.sub ? (n ? 9 : 10) : 0)); if (o.sub) { g.font = `700 ${n ? 12 : 14}px "Noto Sans SC",sans-serif`; g.globalAlpha = .82; g.fillText(o.sub, l + iw + 13, y + (n ? 11 : 13)); g.globalAlpha = 1; }
    if (o.dir != null) { const ax = l + W - 18; g.save(); g.translate(ax, y); g.rotate(o.dir); g.beginPath(); g.moveTo(-7, -7); g.lineTo(7, 0); g.lineTo(-7, 7); g.closePath(); g.fillStyle = o.red ? '#fff' : '#ff4b2b'; g.fill(); g.restore(); } g.textBaseline = 'alphabetic'; return W;
  },
  pips(s, n, m) { const g = UI.g; for (let i = 0; i < m; i++) { g.beginPath(); g.arc(s.x + (i - (m - 1) / 2) * 20, s.y + 46, 6, 0, TAU); g.fillStyle = i < n ? '#ffd77a' : 'rgba(12,20,19,.8)'; g.fill(); g.strokeStyle = CB; g.lineWidth = 2; g.stroke(); } },
  path(f) { const g = UI.g, n = f.L.length, i0 = Math.floor(f.i); g.beginPath(); for (let j = i0; j < n; j += 3) { const s = G.scr(f.at(j)); g[j === i0 ? 'moveTo' : 'lineTo'](s.x, s.y); } g.setLineDash([12, 11]); g.lineDashOffset = -G.now * 26; this.ink(4); g.setLineDash([]); const e = G.scr(f.at(n - 1)); g.beginPath(); g.arc(e.x, e.y, 7, 0, TAU); this.ink(3); if (G.weld === f) { const s = this.at(f); g.beginPath(); g.arc(s.x, s.y, 16, 0, TAU); this.ink(4, '#bff2ff'); } },
};
