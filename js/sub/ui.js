// 深潜器的界面：深度、故障单、机器总览、工具栏、助手、结算；以及画在零件旁边的手势提示
import { V, TAU, clamp, lerp } from '../kit.js';
import { TOOLS, WR } from '../tools.js';
import { G, EYE, FAST, COMPS, NAME, CORE } from './game.js';
import { D0, SILL, LINE, ELEC, GAS, MOTOR, PUMP } from './sim.js';
import { S as A } from './audio.js';
import { mountMate, WORD, RANK, TITLE } from './shared.js';
import L from './layout.js';
import { grip, size, way, spin, tipline } from './bite.js';
import { shell } from '../shell.js';
const el = id => document.getElementById(id), store = { get(k, d) { try { const v = localStorage.getItem('butingji.sub.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('butingji.sub.' + k, JSON.stringify(v)); } catch (e) { } } };
const LINES = { S: '出水的时候，壳体上一处漏点都没有。', A: '五个舱都干着回来。', B: '回来了，排水泵还得再转一阵。', C: '回来了。壳体要整个返修。' };
// 从主界面打开时地址是 sub.html#full-0 或 #full-1（1 是严苛），直接开修；离开时把成绩发回去
const HOST = /^#full-[01]$/.test(location.hash), INSIDE = HOST && parent !== window, BACK = INSIDE ? '回接诊' : '回主页';
// 按钮：另一只手还按着屏幕时，浏览器不给第二根手指发 click，所以自己认抬手
const press = (e, f) => { let id = null; e.addEventListener('pointerdown', v => { id = v.pointerId; }); e.addEventListener('pointerup', v => { if (v.pointerId !== id) return; id = null; const r = e.getBoundingClientRect(); if (v.clientX > r.left - 12 && v.clientX < r.right + 12 && v.clientY > r.top - 12 && v.clientY < r.bottom + 12) f(v); }); e.addEventListener('click', v => { if (!v.detail) f(v); }); };
// 故障牌缩小以后的图标：画看见的，不画病根
const ICON = [[/进水/, 'M12 3c4 5 6 8 6 11a6 6 0 01-12 0c0-3 2-6 6-11z'], [/主泵/, 'M4 13a8 8 0 1016 0 8 8 0 10-16 0M12 13V5h9M12 13l-4 4'], [/灯灭/, 'M13 3L6 14h5l-1 7 8-12h-6z'], [/冒烟/, 'M12 21c-4 0-6-3-6-6 0-4 4-5 4-11 4 2 8 6 8 11 0 3-2 6-6 6z'], [/氧气/, 'M4 9h11a3 3 0 10-3-3M4 13h14a3 3 0 11-3 3M4 17h7'], [/推力/, 'M12 12c-1-5 0-8 3-8s2 5-3 8c5-1 8 0 8 3s-5 2-8-3c1 5 0 8-3 8s-2-5 3-8c-5 1-8 0-8-3s5-2 8 3'], [/断电|合闸/, 'M12 3v9M7 6a8 8 0 1010 0'], [/./, 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM9 12a3 3 0 106 0 3 3 0 10-6 0']];
const glyph = l => `<svg viewBox="0 0 24 24"><path d="${ICON.find(q => q[0].test(l))[1]}"/></svg>`;
const CB = '#fff8dc', AMB = '#f0b323', VERB = ['画圈拧', '拖', '沿缝拖', '按住喷', '按住加油', '踩点敲'];

export const UI = {
  best: store.get('best', {}), marks: [],
  init(ic) {
    this.app = el('app'); this.mate = mountMate(el('face')); el('rail').innerHTML = TOOLS.map((t, i) => `<button type="button" class="tool" data-k="${i}" aria-label="${t.name}，${VERB[i]}"><img src="${ic[i]}" alt=""><kbd>${i + 1}</kbd><b>${t.name}</b></button>`).join(''); this.tools = [...document.querySelectorAll('.tool')]; this.ic = ic.map(s => { const m = new Image(); m.src = s; return m; });
    this.tools.forEach(b => { b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); G.pick(+b.dataset.k); }); b.addEventListener('click', e => { if (!e.detail) G.pick(+b.dataset.k); }); });
    const on = (i, f) => el(i).addEventListener('click', f), hit = (i, f) => press(el(i), f), dive = () => { A.start(); this.pause(false); shell.land(); G.start(this.hard); };
    on('go', dive); on('f-re', dive); on('p-re', dive); on('p-go', () => this.pause(false)); for (const i of ['f-me', 'p-me']) on(i, () => { this.pause(false); this.menu(); });
    on('hard', () => { this.hard = !this.hard; A.start(); A.sel(); this.note(); }); hit('back', () => G.back()); hit('log', e => { const q = e.target.closest('li'), f = q && q.f; if (!f) return; if (G.hard) this.jump(f.view); else G.call(f); });
    el('dial').addEventListener('pointerdown', e => { e.stopPropagation(); const v = this.pickDial(e); if (v != null) this.jump(v); }); hit('focus', () => G.focus()); el('door').querySelector('img').src = ic[WR]; hit('door', () => { const w = this.gw; if (w) G.door(w.k); }); hit('pz', () => this.pause(true)); on('snd', () => this.sound()); on('p-sn', () => this.sound()); A.mute = store.get('mute', false); this.icon(); this.note(); el('game').textContent = TITLE; document.title = TITLE + ' 深潜器'; // 游戏名只在 words.js 里定一次
    for (const t of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, () => { if (G.state === 'menu' && !A.on) return; if (!A.on || A.x.state !== 'running') A.start(); }, { capture: true, passive: true }); // 从接诊页直接进来时还没碰过屏幕，声音等第一次触碰再响
    for (const i of ['f-me', 'p-me']) el(i).textContent = BACK; for (const i of ['fs', 'p-fs']) on(i, () => shell.toggle()); shell.watch(s => { for (const i of ['fs', 'p-fs']) { el(i).hidden = !s.can; el(i).querySelector('b').textContent = s.on ? '退出全屏' : '全屏'; } });
    on('p-hd', () => this.hand(!G.lefty)); this.hand(store.get('lefty', false));
  },
  hand(l) { G.lefty = l; store.set('lefty', l); this.app.classList.toggle('lefty', l); el('p-hd').textContent = l ? '换成右手修' : '换成左手修'; if (this.g) { this.room(); this.tickets(G.faults); } }, // 只在手机横屏时有用：修东西的手和换工具的手对调
  point(i, s = 5) { const e = el(i); e.classList.add('pt'); clearTimeout(e.pt); e.pt = setTimeout(() => e.classList.remove('pt'), s * 1000); }, // 教学时把仪表圈出来
  st(s) { this.app.dataset.s = s; this.app.classList.remove('failed', 'paused', 'lost'); }, menu() { if (INSIDE) { A.quiet(); parent.postMessage(Object.assign({ from: 'sub', type: this.ran ? 'done' : 'exit', caseId: 'full', hard: !!this.hard }, this.ran), '*'); return; } this.st('menu'); this.note(); G.menu(); this.st('menu'); },
  auto() { if (!HOST) return; this.hard = location.hash.endsWith('1'); A.start(); G.start(this.hard); },
  note() { const b = this.best[this.hard ? 'h' : 'n']; el('hard').setAttribute('aria-pressed', !!this.hard); el('note').textContent = this.hard ? '助手不提示怎么修，也不报位置，漏得更快。' + (b ? `最好 ${b.rank}，${b.score} 分。` : '') : b ? `最好 ${b.rank}，${b.score} 分。` : '一次大约五分钟。戴上耳机，主泵停了听得出来。'; },
  play() { this.st('play'); el('log').innerHTML = ''; this.last = {}; this.ord = []; this.score(); this.mood('calm'); el('line').textContent = '准备下潜。'; this.sv = 0; this.s0 = G.now; }, win() { this.app.classList.remove('paused'); this.app.dataset.s = 'win'; },
  view(v) { this.app.dataset.v = v === 'all' || v === 'menu' || v === 'spool' ? v : 'near'; }, pick(k) { this.tools && this.tools.forEach((b, i) => b.classList.toggle('on', i === k)); },
  sv: 0, s0: 0, sn: 0, say(s, m = 'calm') { this.sv = 0; this.s0 = G.now; el('line').textContent = s; const b = el('say'); b.classList.remove('new'); void b.offsetWidth; b.classList.add('new'); this.mood(m); this.mate.talk(1 + s.length * .07); }, mood(m) { this.mate && this.mate.mood(m); el('say').classList.toggle('panic', m === 'panic'); },
  billH: 0, billW: 0, jump(v) { if (G.state === 'play' && !G.over && !G.paused && G.view !== 'spool') G.go(v); }, mark(x, y) { const m = this.marks.find(m => Math.abs(x - m.x) < m.w / 2 + 8 && Math.abs(y - m.y) < 30); return m ? m.v : null; },
  toast(s) { const t = el('toast'); t.textContent = s; t.classList.remove('go'); void t.offsetWidth; t.classList.add('go'); }, drop(m) { const s = document.createElement('div'); s.className = 'dropn'; s.textContent = `−${m}`; el('hud').append(s); setTimeout(() => s.remove(), 900); }, score() { el('cb').textContent = G.combo > 1 ? `连续到位 ${G.combo}` : ''; },

  // 故障牌：按轻重排成一排，写看见的和还剩多少秒，不写病根；点一下镜头直接过去。严苛工况不报位置，只有牌上写了舱名的才能点
  tickets(F) {
    const box = el('log'), M = new Map(), T = G.now; for (const f of F) if (!f.done && !G.locked(f)) { const m = M.get(f.label) || { l: f.label, n: 0, w: 0, t: 1e9 }, g = G.gain(f) * (f.fx ? 1 : .01), q = f.left ? f.left() : null; m.n++; if (g > m.w || !m.f) { m.w = Math.max(g, 1e-6); m.f = f; } if (q != null) m.t = Math.min(m.t, q); M.set(f.label, m); }
    for (const li of [...box.children]) if (!li.classList.contains('ok') && !M.has(li.dataset.l)) { li.classList.add('ok'); li.f = null; setTimeout(() => li.remove(), 900); }
    const Q = [...M.values()], old = this.ord || []; Q.sort((a, b) => { const i = old.indexOf(a.l), j = old.indexOf(b.l); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j) || b.w - a.w; }); for (let i = 1; i < Q.length; i++) for (let j = i; j > 0 && Q[j].w > Q[j - 1].w * (old.includes(Q[j].l) && old.includes(Q[j - 1].l) ? 1.5 : 1.02); j--) [Q[j], Q[j - 1]] = [Q[j - 1], Q[j]]; this.ord = Q.map(m => m.l); // 差得不多就不换位置，免得手指点下去时牌跑了
    const W = G.port ? G.w - 24 : G.wide ? box.clientWidth - (G.cur && G.h < 330 ? (this.chipW || 200) + 10 : 0) : 0; let x = 0, more = 0; Q.forEach((m, i) => {
      let li = [...box.children].find(e => e.dataset.l === m.l && !e.classList.contains('ok')); if (!li) { li = document.createElement('li'); li.dataset.l = m.l; box.append(li); } const f = m.f, k = f.view, named = typeof k === 'number' && m.l.startsWith(NAME[k]), told = !G.hard || named, bolts = f.bolt ? `剩 ${m.n} 颗` : '', sec = m.t < 99 ? m.t < .5 ? '淹到设备' : `${Math.ceil(m.t)} 秒` : '', place = !G.hard && typeof k === 'number' && !named && f.view !== G.view ? NAME[k] : '', h = `<b>${m.l}${m.n > 1 && !f.bolt ? `<u>${m.n} 处</u>` : ''}</b>${bolts || sec || place ? `<i>${[place, sec, bolts].filter(Boolean).join(' ')}</i>` : ''}${G.wide ? `<s>${glyph(m.l)}${typeof k === 'number' ? '电气推泵人'[k] : ''}${sec || bolts ? `<i>${m.t < .5 ? '淹到' : m.t < 99 ? sec : m.n + ' 颗'}</i>` : ''}</s>` : ''}`;
      if (li.h !== h) { li.h = h; li.innerHTML = h; } li.f = told && k !== 'spool' ? f : null; li.style.order = i; li.className = `${i ? '' : 'top'}${!i && Q.length > 1 && !G.hard && f.fx ? ' first' : ''}${G.cur && G.cur.label === m.l ? ' cur' : ''}${li.f ? ' tap' : ''}${m.t < 6 ? ' hot' : ''}`; if (W && !G.port) li.hidden = false; else if (W) { li.hidden = false; x += li.offsetWidth + 6; if (x - 6 > W - (i < Q.length - 1 ? 34 : 0) && i) { li.hidden = true; more++; } } else li.hidden = i > 6;
    }); if (G.wide) more = this.row(box, W); else if (W) { x = [...box.children].reduce((a, e) => a + (e.hidden || e.classList.contains('ok') ? 0 : e.offsetWidth + 6), 0); for (const e of box.children) if (e.classList.contains('ok') && !e.hidden && (x += e.offsetWidth + 6) - 6 > W) e.hidden = true; } // 刚修好的牌还没退场，放不下就先撤它，别把新牌挤出屏幕
    el('more').textContent = more ? `+${more}` : '';
  },
  // 横屏：一排放不下就从后往前缩成图标，再放不下收成 +N；不换行
  row(box, W) {
    const A_ = [...box.children], L = A_.filter(e => !e.classList.contains('ok')).sort((a, b) => a.style.order - b.style.order), sum = () => A_.reduce((a, e) => a + (e.hidden ? 0 : e.offsetWidth + 6), -6); for (const e of A_) if (!L.includes(e)) e.hidden = sum() > W; for (let i = L.length; i-- > 0 && sum() > W;) L[i].classList.add('min'); let n = 0; for (let i = L.length; i-- > 1 && sum() > W - (n ? 30 : 0);) { L[i].hidden = true; n++; } el('more').style.left = box.offsetLeft + sum() + 8 + 'px'; return n;
  },
  frame() {
    const see = G.state === 'play' && G.xT > 0; if (see !== this.sees) this.app.classList.toggle('see', this.sees = see);
    if (G.state === 'play') {
      const L = this.last, s = G.sim, a = Math.round(s.d); if (a !== L.a) { el('am').textContent = L.a = a; el('ab').style.setProperty('--p', clamp(s.d / D0) * 100 + '%'); el('alt').classList.toggle('low', a < 300 && !G.rise); } const v = Math.round(s.vs * 10) / 10; if (v !== L.v) { L.v = v; el('vs').textContent = Math.abs(v) > .15 ? `${v < 0 ? '沉' : '升'} ${Math.abs(v).toFixed(1)} 米/秒` : ''; el('vs').className = v < -1.5 ? 'dn' : ''; }
      const o = Math.round(s.o2 * 100); if (o !== L.o) { L.o = o; el('oxy').querySelector('i').style.setProperty('--p', o + '%'); el('oxy').querySelector('b').textContent = o + '%'; el('oxy').classList.toggle('low', o < 40); }
      const g = G.xT > 0 ? G.xT / EYE * 100 : G.fastT > 0 ? G.fastT / FAST * 100 : G.gauge * 100; if (Math.round(g) !== L.g) { L.g = Math.round(g); el('fg').style.strokeDasharray = g + ' 100'; el('focus').classList.toggle('full', g >= 100 || G.xT > 0); el('focus').classList.toggle('fast', G.fastT > 0); }
      const bt = !!G.cur; if (bt !== L.b) { L.b = bt; this.app.classList.toggle('bite', bt); } if (!bt) this.sv += Math.max(0, G.now - this.sn); this.sn = G.now; const sl = Math.max(4.5, 2 + el('line').textContent.length * .16), os = !bt && (this.sv > sl || G.now - this.s0 > sl + 6); /* 手上忙的时候说的话，松开以后再看得见 */ if (os !== L.os) { L.os = os; el('say').classList.toggle('old', os); }
      const h = this.hint = G.hint(), k = h && h.tool !== G.tool ? h.tool : -1; if (k !== L.k) { L.k = k; this.tools.forEach((b, i) => b.classList.toggle('want', i === k)); } if (Math.floor(G.now * 4) !== L.t) { L.t = Math.floor(G.now * 4); this.tickets(G.faults); this.room(); } this.dial(); this.gate();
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
  pause(on) { if (on && (G.state !== 'play' || G.over)) return; G.paused = on; this.app.classList.toggle('paused', on); if (on) { A.quiet(); G.up(); } }, sound() { A.start(); A.setMute(!A.mute); store.set('mute', A.mute); this.icon(); },
  icon() { el('snd').innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9.5h4l5-4.5v14l-5-4.5H4z"/>${A.mute ? '<path d="M17 9l5 6M22 9l-5 6"/>' : '<path d="M16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11"/>'}</svg>`; el('p-sn').textContent = A.mute ? '打开声音' : '关掉声音'; },

  // ---- 画面上的提示 ----
  over() {
    const g = this.g, w = G.w, h = G.h; g.setTransform(this.d, 0, 0, this.d, 0, 0); g.clearRect(0, 0, w, h); g.lineCap = g.lineJoin = 'round'; O.box = (this.lg || []).slice(); O.late = null; if (G.state !== 'play') return; this.marks = [];
    if ((G.ct >= .8 || G.cur) && !G.over) { if (G.xT > 0) this.see(); else { O.late = []; const f = G.cur || G.lead(); // 只有正在修的那处有圈、箭头和一句话，别的坏处只留一个亮点
      for (const x of G.faults) if (x !== f && !x.done && x.view === G.view && !G.locked(x)) O.dot(O.at(x)); if (f && !f.done && !G.endT) { if (f.wheel) this.wheel(f); else f.draw(O); const q = this.hint; if (q && !q.f.done && q.f === f) { const s = O.at(f), ic = this.ic[q.tool], on = q.tool === G.tool; this.tip(s, f, on ? q.text : `${TOOLS[q.tool].name}：${q.text}`, { ic, hot: !on, s: G.cur ? null : s }); } this.pad(f); }
      this.tags(); if (!G.cur) { this.doors(); this.nav(); } O.late.forEach(f => f()); O.late = null; this.tags(1); } }
    for (const f of G.floats) { const s = G.scr(f.p), k = f.t, z = k < .12 ? lerp(2, 1, k / .12) : 1; g.save(); g.globalAlpha = k > .8 ? clamp(1 - (k - .8) / .35) : 1; const lo = G.cur && !G.endT, fs = f.s.length > 3 ? 24 : f.q === 4 ? 46 : 38, B = this.safe(); g.font = `900 ${fs}px "Noto Sans SC",sans-serif`; const tw = g.measureText(f.s).width / 2 * z + 10; /* 落在仪表和故障牌之间的空处，不会被它们盖住 */ const X = clamp(s.x, B.l + tw, B.r - tw), up = G.wide ? [this.hud[0], this.hud[2]].reduce((a, q) => X + tw > q.l - 6 && X - tw < q.r + 6 ? q.b + 6 + fs * z : a, 0) : 0; g.translate(X, lo ? Math.min(s.y + O.R(s, G.cur) + 52, (this.rt || h) - 16) - k * 16 : Math.max(up, 90, (G.top || 0) + 12 + fs * z, s.y - 84 - k * 30)); g.rotate(-.05); g.scale(z, z); const c = ['#ff6a4a', '#ffb08f', '#ece8d6', '#ffd77a', '#fff'][f.q]; g.textAlign = 'center'; g.lineWidth = 9; g.strokeStyle = f.q === 4 ? '#8a5a08' : 'rgba(10,16,15,.9)'; g.strokeText(f.s, 0, 0); g.fillStyle = c; g.fillText(f.s, 0, 0); g.restore(); }
  },
  // 封舱按钮：眼前的舱快保不住时，出现在拇指够得着的固定位置，点了直接咬住手轮。不画在船上，免得压着坏点。一次只给一个
  gate() {
    const o = G.gate(), w = o && o.w, k = w ? w.k + (w.shut ? 'o' : 's') : ''; if (k === this.gk) return; this.gk = k; this.gw = w; const b = el('door'); b.hidden = !w; this.app.classList.toggle('gate', !!w); if (!w) return; b.className = w.shut ? 'open' : ''; b.querySelector('b').textContent = `${w.shut ? '打开' : '封'}${NAME[w.k]}`;
  },
  doors() { if (!G.hard) return; const W = G.wheels.filter(w => G.view === 'all' || G.view === w.k), w = W.find(w => !w.shut && G.lost(w.k)) || G.view !== 'all' && W.find(w => w.shut); if (w) O.ring(O.at(w), 0, 0, w); }, // 严苛工况没有按钮，只在手轮上留一圈细线
  wheel(w) { const s = O.at(w); O.turn(s, w, spin(w)); this.tip(s, w, `${w.shut ? '逆' : '顺'}时针画圈，${w.shut ? '打开' : '封'}${NAME[w.k]}`, { ic: this.ic[WR], red: !w.shut }); },
  tip(s, f, t, o) { if (!G.wide) return O.chip(G.cur ? G.w / 2 : s.x, this.lift(s, f), t, o); if (!G.cur) return O.chip(s.x, this.lift(s, f), t, { ...o, B: this.hd.row }); const B = this.hold(), w = O.chip(B.low ? 1e4 : B.x, this.tipY, t, { ...o, ic: B.low ? null : o.ic, B: B.low ? B.row : { l: 8, r: G.w - 8 } }); if (Math.abs(w - (this.chipW || 0)) > 4) { this.chipW = w; if (B.low) this.tickets(G.faults); } }, // 横屏很矮时，提示和故障牌排在同一排
  spotOf(k) { const o = this.app.getBoundingClientRect(), b = this.tools[k].getBoundingClientRect(); return { x: (b.left + b.right) / 2 - o.left, y: (b.top + b.bottom) / 2 - o.top }; }, // 工具从工具栏的这一格飞出去
  // 头几回用一种手势：在下半屏空处示范一遍手怎么动
  pad(f) {
    const m = grip.mode; if (!m || grip.t !== f || grip.touch || !(G.ptr.touch || G.port) || (G.pads[m] || 0) > 1 && f.idle < 3) return; const x = G.port ? G.w / 2 : G.wide ? this.hold().px : G.w * .76, y0 = G.port ? G.h / 2 + 40 : G.wide ? this.dl.b + 4 : G.h * .34, y1 = this.rt || G.h - 100, y = (y0 + y1) / 2, r = Math.min(46, (y1 - y0) / 2 - 22), t = G.now; let X = x, Y = y, z = 1; const g = this.g;
    if (m === 'turn') { const d = spin(f), a = t * 4.2 * d; X += Math.cos(a) * r; Y += Math.sin(a) * r; g.beginPath(); g.arc(x, y, r, a - 2.4 * d, a, d < 0); O.ink(3, CB, .55); } else if (m === 'drag') { const a = way(f), u = t * .8 % 1, e = u * u * (3 - 2 * u), l = Math.min(100, r * 2); X += Math.cos(a) * l * (e - .5); Y += Math.sin(a) * l * (e - .5); g.beginPath(); g.moveTo(x - Math.cos(a) * l * .5, y - Math.sin(a) * l * .5); g.lineTo(X, Y); O.ink(3, CB, .55); z = u > .85 ? (1 - u) / .15 : 1; }
    else if (m === 'trace') { const n = f.L.length - 1, a = G.scr(f.at(f.i)), u = t * .35 % 1, P = q => { const s = G.scr(f.at(Math.round(lerp(f.i, n, q)))); return [x + (s.x - a.x) * .5, y + (s.y - a.y) * .5]; }, e = P(.5), ox = x - e[0], oy = y - e[1]; g.beginPath(); for (let i = 0; i <= 10; i++) { const [a, b] = P(u * i / 10); g[i ? 'lineTo' : 'moveTo'](a + ox, b + oy); X = a + ox; Y = b + oy; } O.ink(3, CB, .55); } else z = m === 'tap' ? (O.hit ? 1 : .5) : .75 + .25 * Math.sin(t * 4);
    g.globalAlpha = .9 * z; g.fillStyle = 'rgba(255,248,220,.35)'; g.strokeStyle = CB; g.lineWidth = 2.5; g.beginPath(); g.arc(X, Y, m === 'tap' && O.hit ? 20 : 17, 0, TAU); g.fill(); g.stroke(); g.globalAlpha = 1;
  },
};
// 仪表和工具栏以外的地方
UI.room = function () { // 量一遍仪表和工具栏占了多少，镜头和提示都用剩下的空处。刘海和底部横条已经算在它们的位置里
  const o = el('app').getBoundingClientRect(), R = i => { const b = el(i).getBoundingClientRect(); return { l: b.left - o.left, r: b.right - o.left, t: b.top - o.top, b: b.bottom - o.top }; }, a = R('alt'), l = R('log'), d = R('dial'), f = R('focus'), t = R('rail'), w = G.w, h = G.h, see = G.xT > 0, lb = see ? 0 : l.b;
  this.lg = see ? [] : [...el('log').children].filter(e => !e.hidden).map(e => { const b = e.getBoundingClientRect(); return [(b.left + b.right) / 2 - o.left, (b.top + b.bottom) / 2 - o.top, b.width, b.height]; });
  if (G.wide) {
    const z = R('pz'), L = G.lefty, row = { l: L ? d.r + 8 : a.r + 8, r: L ? a.l - 8 : d.l - 8, t: 0, b: l.t + 46 }, W = clamp(w * .33, 150, 215); this.dl = d; this.bx = { l: L ? f.r + 10 : t.r + 10, r: L ? t.l - 10 : f.l - 10, t: row.b + 28, b: h - 28 }; G.top = row.b; this.rt = h - 4; G.pad = { t: 6, b: 6 };
    const low = h < 330, B = { low, row, l: L ? W : t.r + 8, r: L ? t.l - 8 : w - W, t: low ? row.b + 4 : row.b + 46, b: h - 8, px: L ? W / 2 : w - W / 2 }; this.tipY = low ? l.t + 23 : row.b + 23; B.x = (B.l + B.r) / 2; B.y = B.t + (B.b - B.t) * .48; this.hd = B; // 咬住以后零件放在这一块：工具栏和手之间，提示牌下面
    this.hud = [a, row, d, z, t, f, { l: z.l, r: z.r, t: z.b, b: z.b + 60 }, L ? { l: f.r, r: f.r + 134, t: f.t + 10, b: f.b } : { l: f.l - 134, r: f.l, t: f.t + 10, b: f.b }]; /* 最后两块是“全船”和封舱按钮的位置，没显示也留着 */ const k = JSON.stringify(this.hud.map(q => [q.l, q.r, q.t, q.b].map(Math.round))); if (k !== this.hk) { this.hk = k; this.pt = {}; } return;
  }
  this.bx = G.port ? { l: 8, r: w - 8, t: Math.max(a.b, d.b, lb) + 28, b: see && h < 700 ? t.t - 40 : f.t - 26 } : { l: 270, r: w - 262, t: 84, b: h - 150 };
  G.top = Math.max(G.port ? Math.max(a.b, d.b) : 0, G.port ? lb : 0); this.rt = t.t;
  G.pad = G.port ? { t: Math.max(a.b, d.b) + 6, b: h - f.t + 4 } : null;
};
UI.hold = function () { if (!this.hd) this.room(); return this.hd; };
// 横屏时船放多大、放哪：几个圆（会坏的那一片和手轮）一起放大，直到碰上仪表、工具栏或屏幕边。at 是世界坐标，放到屏幕的 x, y，每单位 s 像素。
// 圆写成 [x, y, 半径, z, 另留几像素]：离镜头近的东西看着更靠外，要按 z 折算；镜头稍微俯看，近的还会往下移
UI.put = function (v) {
  if (!this.hud) this.room(); if (this.pt[v]) return this.pt[v]; const w = G.w, h = G.h, all = v === 'all', W = k => { const p = G.wheels[k].a(); return [p.x, p.y, .22, p.z, all ? 2 : 4]; }, C = all ? [...COMPS.map((c, k) => [c.c[0], c.c[1], k < 4 ? 1.09 : 1.2, .1, k < 4 ? 13 : 0]), ...L.pane.map(p => [COMPS[4].c[0] + p[0], p[1], 0, p[2], 18]), ...[0, 1, 2, 3].map(W)] : v === 'core' ? [[CORE.x, CORE.y, .82, .5, 4]] : v === 'spool' ? [[CORE.x, CORE.y, .50, .1, 4]] : [[COMPS[v].c[0], COMPS[v].c[1], COMPS[v].r * .97, .1, 6], ...(v < 4 ? [W(v)] : [])], tx = all ? .05 : 0, ty = all ? .06 : .07, at = all ? [.09, 0] : [C[0][0], C[0][1]], Q = this.hud.filter((_, i) => !all || i !== 6);
  const ok = (x, y, s) => C.every(c => { const z = c[3] - .1, e = s / (1 - z * s * .65 / h), X = x + (c[0] - at[0] - z * tx) * e, Y = y - (c[1] - at[1] - z * ty) * e, r = c[2] * e + c[4]; return X - r > 0 && X + r < w && Y - r > 0 && Y + r < h && Q.every(q => Math.hypot(Math.max(q.l - X, 0, X - q.r), Math.max(q.t - Y, 0, Y - q.b)) > r); });
  let b = { x: w / 2, y: h / 2, s: 1 }; const scan = (x0, x1, y0, y1, d) => { for (let x = x0; x <= x1; x += d) for (let y = y0; y <= y1; y += d) if (ok(x, y, b.s * 1.004)) { let a = b.s * 1.004, c = 900; for (let i = 0; i < 12; i++) { const m = (a + c) / 2; ok(x, y, m) ? a = m : c = m; } b = { x, y, s: a }; } }; scan(w * .15, w * .85, h * .2, h * .85, 12); scan(b.x - 12, b.x + 12, b.y - 12, b.y + 12, 3); return this.pt[v] = { ...b, at };
};
UI.safe = function () { if (!this.bx) this.room(); return { ...this.bx }; };
UI.lift = function (s, f) { const t = G.wide && !G.cur ? this.hd.row.b + 24 : tipline(), y = s.y - O.R(s, f) - 46; return G.cur ? t : y >= t ? y : s.y + O.R(s, f) + 48; }; // 提示牌：咬住以后固定在故障牌下面，手在下半屏，挡不住
// 竖屏看全船时，每个舱下面直接标水位，不用去看右上角
UI.tags = function (ink) { // 先占位，别的牌让开；最后才画，圈不会压住数字
  if (!(G.port || G.h < 480) || G.view !== 'all') return; const g = this.g, s = G.sim; COMPS.forEach((c, k) => { const lv = s.lv[k], t = s.sealed[k] ? '已封' : lv > .02 ? Math.round(lv * 100) + (s.net[k] > .006 ? '↑' : s.net[k] < -.006 ? '↓' : '') : ''; if (!t) return; const p = G.scr(V(c.c[0], c.c[1] - c.r * .97, .5)), hot = !s.sealed[k] && lv >= SILL; g.font = '700 16px B612,"Noto Sans SC",sans-serif'; const W = g.measureText(t).width + 16; if (!ink) { O.box.push([p.x, p.y, W, 24]); return; } g.fillStyle = hot ? '#ff4b2b' : 'rgba(12,20,19,.88)'; g.beginPath(); g.roundRect(p.x - W / 2, p.y - 12, W, 24, 4); g.fill(); g.fillStyle = hot ? '#fff' : CB; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, p.x, p.y + 1); g.textBaseline = 'alphabetic'; });
};
// 看全船：坏的地方各一个亮点，最急的那处套个圈。画面外的不再指路，故障牌点了直接到
UI.nav = function () {
  if (G.hard || G.view !== 'all') return; const F = G.faults.filter(f => !f.done && !G.locked(f) && G.told(f) && f.view !== 'spool'), top = F.reduce((a, f) => !a || G.gain(f) > G.gain(a) ? f : a, null); for (const f of F) { const s = f.view === 'core' ? G.scr(CORE) : O.at(f); if (f === top && !G.gt) O.ring(s, 24, 1); O.dot(s); }
};
UI.edge = (p, B) => { const cx = (B.l + B.r) / 2, cy = (B.t + B.b) / 2, dx = p.x - cx, dy = p.y - cy, k = Math.min((B.r - B.l) / 2 / Math.max(1, Math.abs(dx)), (B.b - B.t) / 2 / Math.max(1, Math.abs(dy))); return { x: cx + dx * k, y: cy + dy * k, a: Math.atan2(dy, dx) }; };
// 看穿：每处病根一张牌，写明多少秒后出事；最该先救的那张标出来
// 横屏看穿：每块牌找离自己那处最近的空地，不压仪表、工具栏、别的牌和别的坏处
UI.spread = function (Q) {
  const g = this.g, w = G.w, h = G.h, D = !el('door').hidden, S = this.hud.filter((_, i) => i !== 1 && (i !== 6 || G.view !== 'all') && (i !== 7 || D)), key = [w, h, G.view, D, ...Q.map(q => q.t + Math.round(q.x / 24) + ',' + Math.round(q.y / 24))].join(), put = [];
  if (this.sk !== key) { this.sk = key; this.sp = Q.map(q => { g.font = '700 16px "Noto Sans SC",sans-serif'; let W = g.measureText(q.t).width; g.font = '700 14px "Noto Sans SC",sans-serif'; W = Math.max(W, g.measureText(q.u).width) + 66 + (q.a != null ? 22 : 0); const H = q.u ? 56 : 38; let b = [w / 2, h / 2, W, H], bc = 1e9;
    for (let x = W / 2 + 8; x <= w - W / 2 - 8; x += 12) for (let y = H / 2 + 6; y <= h - H / 2 - 6; y += 10) { const far = (p, m) => Math.max(Math.abs(p.x - x) - W / 2, Math.abs(p.y - y) - H / 2) > m; let c = Math.hypot(Math.max(0, Math.abs(q.p.x - x) - W / 2), Math.max(0, Math.abs(q.p.y - y) - H / 2)) + Math.abs(q.p.x - x) * .1; for (const s of S) if (x + W / 2 + 5 > s.l && x - W / 2 - 5 < s.r && y + H / 2 + 5 > s.t && y - H / 2 - 5 < s.b) c += 900; for (const s of put) if (Math.abs(s[0] - x) < (s[2] + W) / 2 + 6 && Math.abs(s[1] - y) < (s[3] + H) / 2 + 6) c += 700; for (const o of Q) if (!o.off && !far(o.p, 15)) c += 200; if (c < bc) { bc = c; b = [x, y, W, H]; } }
    put.push(b); return b; }); }
  Q.forEach((q, i) => { [q.x, q.y] = this.sp[i]; });
};
UI.see = function () {
  const g = this.g, w = G.w, h = G.h, B = this.safe(), n = G.port || h < 480; if (!G.plan) G.forecast(); if (n && !G.port && !G.wide) B.l = 12; let F = G.open_(); const seen = new Set(); F = F.filter(f => { if (f.fx) return true; if (seen.has(f.label)) return false; seen.add(f.label); return true; });
  const D = F.filter(f => f.fx), best = D.length > 1 ? D.reduce((a, f) => G.gain(f) > G.gain(a) ? f : a) : null, Q = F.map(f => ({ f, p: f.view === G.view || typeof f.view === 'number' ? G.scr(f.a()) : G.scr(CORE) }));
  g.globalCompositeOperation = 'lighter'; for (const q of Q) { const r = 56 + 10 * Math.sin(G.now * 7), e = g.createRadialGradient(q.p.x, q.p.y, 0, q.p.x, q.p.y, r); e.addColorStop(0, 'rgba(255,120,40,.55)'); e.addColorStop(1, 'rgba(255,60,10,0)'); g.fillStyle = e; g.fillRect(q.p.x - r, q.p.y - r, r * 2, r * 2); } g.globalCompositeOperation = 'source-over';
  const c = G.scr(typeof G.view === 'number' ? V(COMPS[G.view].c[0], COMPS[G.view].c[1], 0) : CORE); for (const q of Q) { q.off = q.p.x < 10 || q.p.x > w - 10 || q.p.y < 10 || q.p.y > B.b + 60; if (q.off) { const e = this.edge(q.p, B); q.x = e.x; q.y = e.y; q.a = e.a; continue; } q.x = q.p.x + (q.p.x >= c.x ? 1 : -1); q.y = clamp(q.p.y - (n ? 20 : 62), B.t, B.b); }
  for (const q of Q) { const f = q.f; q.t = (f === best ? '先救：' : '') + f.cause; q.u = f.after ? (f.flow ? NAME[f.k] + '，' : '') + f.after() : ''; }
  // 竖屏：机器在中间，上半的牌叠在它上面，下半的牌叠在它下面，把机器让出来
  if (G.wide) this.spread(Q); else if (G.port) { const my = c.y, R = Q.sort((a, b) => a.p.y - b.p.y), nu = Math.max(R.length - 3, Math.min(R.filter(q => q.p.y < my).length, G.h < 700 ? 1 : 3)); R.forEach((q, i) => { q.off = false; delete q.a; q.x = clamp(q.p.x, 110, w - 110); q.y = i < nu ? B.t + i * 60 : B.b - 4 - (R.length - 1 - i) * 60; if (i >= nu && q.y > B.b + 10) q.x = Math.min(q.x, w - 214); }); }
  else for (const side of [0, 1]) { // 横屏：左半和右半各排一列
    const R = Q.filter(q => +(q.x >= c.x) === side).sort((a, b) => a.y - b.y), gp = n ? 60 : 70; const I = R.filter(q => !q.off).map(q => q.p.x), cx = side ? clamp(Math.max(...I) + (n ? 118 : 136), 0, w - (n ? 282 : 200)) : clamp(Math.min(...I) - (n ? 118 : 136), n ? 112 : 200, w); for (const q of R) q.x = q.off ? side ? B.r : B.l : cx; if (R.length && side && Math.max(...R.map(q => q.x)) + 105 > w - (n ? 180 : 262)) R[0].y = Math.max(R[0].y, n ? 150 : 224); /* 右上角是总览，牌从它下面排起 */ if (R.length && !side && Math.min(...R.map(q => q.x)) < (n ? 330 : 360)) R[0].y = Math.max(R[0].y, n ? 110 : 148); /* 左上角是深度表 */ for (let i = 1; i < R.length; i++) R[i].y = Math.max(R[i].y, R[i - 1].y + gp); const ov = R.length ? R[R.length - 1].y - B.b : 0; if (ov > 0) { R[R.length - 1].y = B.b; for (let i = R.length - 2; i >= 0; i--) R[i].y = Math.min(R[i].y, R[i + 1].y - gp); }
  }
  for (const q of Q) if (!q.off) { g.beginPath(); g.moveTo(q.p.x, q.p.y); g.lineTo(q.x, q.y); O.ink(2, '#ff9a5a', .9); } // 引线先画，压在牌的下面
  for (const q of Q) { const f = q.f, b = f === best; const W = O.chip(q.x, q.y, q.t, { ic: this.ic[f.hint()[0]], red: b, hot: 1, dir: q.a, B: q.off && !G.wide ? B : null, sub: q.u }); if (f.view !== G.view && f.view !== 'spool') this.marks.push({ x: q.off && !G.wide ? clamp(q.x, B.l + W / 2, B.r - W / 2) : q.x, y: q.y, w: W, v: f.view }); }
  for (const q of Q) if (!q.off) { g.beginPath(); g.arc(q.p.x, q.p.y, 5, 0, TAU); g.fillStyle = q.f === best ? '#ff4b2b' : '#ff9a5a'; g.fill(); O.ink(2, CB); }
};
export const O = {
  bit: f => grip.t === f && G.fl >= 1, R: (s, f, r = 24) => Math.max(r, size(f) * s.k * 1.3 + 7), // 圈的大小跟着零件走
  ink(w, c = CB, a = 1) { const g = UI.g; g.globalAlpha = a * .8; g.strokeStyle = '#0c1413'; g.lineWidth = w + 4; g.stroke(); g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w; g.stroke(); g.globalAlpha = 1; }, at(f) { return G.scr(f.a()); },
  dot(s) { this.box.push([s.x, s.y, 22, 22]); const g = UI.g, k = .5 + .5 * Math.sin(G.now * 5); g.beginPath(); g.arc(s.x, s.y, 9 + 3 * k, 0, TAU); g.fillStyle = `rgba(255,154,90,${.30 + .15 * k})`; g.fill(); g.beginPath(); g.arc(s.x, s.y, 5, 0, TAU); g.fillStyle = '#ff9a5a'; g.fill(); g.strokeStyle = '#0c1413'; g.lineWidth = 2; g.stroke(); },
  ring(s, r, on, f) { const g = UI.g; if (f) r = this.R(s, f); const q = r * (on ? 1 + .07 * Math.sin(G.now * 7) : 1); g.beginPath(); g.arc(s.x, s.y, q, 0, TAU); this.ink(on ? 3 : 2, CB, on ? 1 : .55); },
  // 零件的描边：等着工具时是虚线，咬住以后变实，咬上的那一下往里一收
  mark(s, f) { const g = UI.g, r = this.R(s, f), on = this.bit(f), z = on ? clamp(1 - (G.now - (f.bt || 0)) / .22) : 0; g.beginPath(); g.arc(s.x, s.y, r * (1 + .45 * z) * (on ? 1 : 1 + .05 * Math.sin(G.now * 6)), 0, TAU); if (!on) { g.setLineDash([9, 9]); g.lineDashOffset = G.now * 14; } this.ink(on ? 4 : 3, z > 0 ? '#fff' : CB); g.setLineDash([]); return r; },
  gauge(s, q, f, c = '#ffd77a') { const g = UI.g, r = this.mark(s, f); g.beginPath(); g.arc(s.x, s.y, r, -TAU / 4, -TAU / 4 + TAU * clamp(q)); this.ink(7, c); },
  ice(s, f) { const q = f.ft > 0 ? f.ft / f.hold_ice() : f.ice; if (!(q > 0)) return; const g = UI.g, r = f.L ? f.ft > 0 ? 32 : 40 : this.R(s, f) + 13; g.beginPath(); g.arc(s.x, s.y, r, 0, TAU); this.ink(4, 'rgba(159,233,242,.28)', .8); g.beginPath(); g.arc(s.x, s.y, r, -TAU / 4, -TAU / 4 + TAU * clamp(q)); this.ink(5, f.ft > 0 && q < .3 ? '#ff8a66' : '#9fe9f2'); }, // 冰结到几成，冻住以后是还能撑多久
  turn(s, f, dir) { if (f.p > 0) this.gauge(s, f.p, f); else this.mark(s, f); if (this.bit(f) && grip.touch && f.idle < 1.2) return; const g = UI.g, R = this.R(s, f) + 15, a = G.now * 2.4 * dir, b = a + 1.7 * dir; g.beginPath(); g.arc(s.x, s.y, R, a, b, dir < 0); const x = s.x + Math.cos(b) * R, y = s.y + Math.sin(b) * R, t = b + dir * TAU / 4; g.moveTo(x - Math.cos(t - .6) * 11, y - Math.sin(t - .6) * 11); g.lineTo(x, y); g.lineTo(x - Math.cos(t + .6) * 11, y - Math.sin(t + .6) * 11); this.ink(3.5); },
  arrow(s, f) { if (this.bit(f) && grip.touch && f.idle < 1.2) return; const g = UI.g, a = way(f), o = this.R(s, f) + 6, k = (G.now * 1.4) % 1, x = s.x + Math.cos(a) * (o + 22 * k), y = s.y + Math.sin(a) * (o + 22 * k), X = x + Math.cos(a) * 34, Y = y + Math.sin(a) * 34; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.moveTo(X - Math.cos(a - .6) * 12, Y - Math.sin(a - .6) * 12); g.lineTo(X, Y); g.lineTo(X - Math.cos(a + .6) * 12, Y - Math.sin(a + .6) * 12); this.ink(4, CB, 1 - k * k); },
  // 油位：到刻度线松手，再往上是溢出
  level(s, q, m) { const g = UI.g, H = 132, W = 24, x = G.wide ? Math.max(UI.hold().l + 6, s.x - 124) : Math.max(16, s.x - (G.port ? 138 : 150)), y = s.y - H / 2, Y = v => y + H * (1 - v), ok = Math.abs(q - m) < .085; g.beginPath(); g.roundRect(x, y, W, H, 5); g.fillStyle = 'rgba(12,20,19,.86)'; g.fill(); g.fillStyle = 'rgba(255,75,43,.5)'; g.fillRect(x + 3, Y(1) + 3, W - 6, H * (1 - m - .085) - 3); g.fillStyle = ok ? '#ffe9a8' : '#e2a04a'; g.fillRect(x + 3, Y(clamp(q)), W - 6, H * clamp(q) - 3); g.beginPath(); g.roundRect(x, y, W, H, 5); this.ink(2.5); g.beginPath(); g.moveTo(x - 7, Y(m)); g.lineTo(x + W + 13, Y(m)); this.ink(ok ? 5 : 3.5, ok ? '#fff' : '#ffd77a'); },
  link(a, b) { const g = UI.g; g.setLineDash([4, 12]); g.lineDashOffset = -G.now * 40; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); this.ink(3, CB, .8); g.setLineDash([]); },
  beat(s, q, n, m, hit, f) { const g = UI.g, r = this.R(s, f); this.hit = hit; if (G.cur !== f) { this.mark(s, f); return; } if (hit) { g.beginPath(); g.arc(s.x, s.y, r, 0, TAU); g.fillStyle = 'rgba(255,75,43,.45)'; g.fill(); } this.mark(s, f); g.beginPath(); g.arc(s.x, s.y, r + 70 * q, 0, TAU); this.ink(4, '#ff8a66', clamp(1.15 - q * .8)); this.pips(s, n, m, r); },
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
  pips(s, n, m, r) { const g = UI.g; for (let i = 0; i < m; i++) { g.beginPath(); g.arc(s.x + (i - (m - 1) / 2) * 20, s.y + r + 20, 6, 0, TAU); g.fillStyle = i < n ? '#ffd77a' : 'rgba(12,20,19,.8)'; g.fill(); g.strokeStyle = CB; g.lineWidth = 2; g.stroke(); } },
  path(f) { const g = UI.g, n = f.L.length, i0 = Math.floor(f.i); g.beginPath(); for (let j = i0; j < n; j += 3) { const s = G.scr(f.at(j)); g[j === i0 ? 'moveTo' : 'lineTo'](s.x, s.y); } g.setLineDash([12, 11]); g.lineDashOffset = -G.now * 26; this.ink(4); g.setLineDash([]); const e = G.scr(f.at(n - 1)); g.beginPath(); g.arc(e.x, e.y, 7, 0, TAU); this.ink(3); const s = this.at(f); g.beginPath(); g.arc(s.x, s.y, 13, 0, TAU); if (!this.bit(f)) g.setLineDash([6, 6]); this.ink(4, G.weld === f ? '#bff2ff' : CB); g.setLineDash([]); },
};
