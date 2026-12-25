// 发动机的界面：高度、故障牌、点火环、工具栏、助手、暂停和结算；以及画在零件旁边的圈、箭头和进度
import { V, TAU, clamp, lerp } from './kit.js';
import { G, ALT } from './game.js';
import { host } from './host.js';
import { shell } from './shell.js';
import { mountMate } from './mate.js';
import { N, th } from './engine.js';
import { A } from './audio.js';
import { TOOLS, CO } from './tools.js';
import { Buzz, feel } from './feel.js';
import { grip, size, way, spin } from './engine-bite.js';
const el = id => document.getElementById(id), CB = '#fff8dc', RED = '#ff4b2b';
const store = { get(k, d) { try { const v = localStorage.getItem('butingji.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('butingji.' + k, JSON.stringify(v)); } catch (e) { } } };
// 按钮：另一只手还按着屏幕时，浏览器不给第二根手指发 click，所以自己认抬手
const press = (e, f) => { let id = null; e.addEventListener('pointerdown', v => { v.stopPropagation(); id = v.pointerId; }); e.addEventListener('pointerup', v => { if (v.pointerId !== id) return; id = null; const r = e.getBoundingClientRect(); if (v.clientX > r.left - 12 && v.clientX < r.right + 12 && v.clientY > r.top - 12 && v.clientY < r.bottom + 12) f(v); }); e.addEventListener('click', v => { if (!v.detail) f(v); }); };

export const UI = {
  init(ic) {
    this.app = el('app'); this.box = el('face'); this.mate = null; this.last = {};
    el('rail').innerHTML = TOOLS.map((t, i) => `<button type="button" class="tool" data-k="${i}" aria-label="${t.name}" aria-pressed="false"><span class="bay"><img class="dent" src="${ic[i]}" alt=""></span><img class="it" src="${ic[i]}" alt=""><kbd>${i + 1}</kbd><b>${t.name}</b></button>`).join(''); this.tools = [...document.querySelectorAll('.tool')]; this.ic = ic.map(s => { const m = new Image(); m.src = s; return m; });
    this.tools.forEach((b, i) => { b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); G.pick(i); }); b.addEventListener('click', e => { if (!e.detail) G.pick(i); }); });
    feel(G, A, { way: spin, nth: () => { const f = grip.t; return f && f.n || 1; }, hot: () => { const f = grip.t; return f ? clamp(Math.max((G.e.cyls[f.k].temp - .3) / .55, f.hp > 0 ? .45 + f.hp * .55 : 0)) : 0; } });
    const again = () => { this.pause(false); G.start(G.hard); }; press(el('p-go'), () => this.pause(false)); press(el('p-re'), again); press(el('p-me'), () => this.quit()); press(el('p-sn'), () => this.sound()); press(el('p-vb'), () => this.shake()); press(el('pz'), () => this.pause(true)); press(el('focus'), () => G.focus());
    el('log').addEventListener('pointerdown', e => { e.stopPropagation(); const q = e.target.closest('li'); if (q && q.f && !G.hard) G.look(q.f.view); });
    el('dc').addEventListener('pointerdown', e => { e.stopPropagation(); const b = el('dc').getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = b.top + b.height / 2 - e.clientY, r = Math.hypot(x, y) / b.width * 2; if (r < .42) { G.look('front'); return; } let k = 0, m = -9; for (let i = 0; i < N; i++) { const d = x * Math.cos(th(i)) + y * Math.sin(th(i)); if (d > m) { m = d; k = i; } } G.look(k); });
    for (const t of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, () => { if (!A.on) A.start(); else if (A.x.state !== 'running' && !window.JH_NAP) A.x.resume(); }, { capture: true, passive: true });
    for (const t of ['gesturestart', 'dblclick', 'contextmenu', 'selectstart', 'dragstart']) document.addEventListener(t, e => e.preventDefault(), { passive: false });
    shell.watch(() => { }); A.mute = store.get('mute', false); Buzz.on = store.get('buzz', true); this.icon();
  },
  st(s) { this.app.dataset.s = s; this.app.classList.remove('over', 'paused', 'bite'); this.last = {}; },
  play() { this.st('play'); el('say').classList.add('off'); this.room(); },
  win() { this.st('win'); },
  quit() { this.pause(false); this.st('title'); G.title(); host.send('exit'); },
  pause(on) { if (on && (G.state !== 'play' || G.over)) return; G.paused = on; this.app.classList.toggle('paused', on); if (on) { A.quiet(); G.up(); } },
  sound() { A.start(); A.setMute(!A.mute); store.set('mute', A.mute); this.icon(); }, shake() { Buzz.on = !Buzz.on; store.set('buzz', Buzz.on); this.icon(); if (Buzz.on) Buzz.play(30, 3); },
  icon() { el('p-sn').innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 18V6L7.5 9.5z"/>${A.mute ? '<path d="M16 9l5 6M21 9l-5 6"/>' : '<path d="M15.5 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>'}</svg>`; el('p-sn').setAttribute('aria-pressed', !A.mute); el('p-vb').hidden = !Buzz.can; el('p-vb').innerHTML = `<svg viewBox="0 0 24 24"><path d="M8.500 5h7v14h-7z${Buzz.on ? 'M5 9v6M19 9v6M2 11v2M22 11v2' : 'M3 3l18 18'}"/></svg>`; el('p-vb').setAttribute('aria-pressed', Buzz.on); },
  pick(k) { this.tools.forEach((b, i) => { b.classList.toggle('on', i === k); b.setAttribute('aria-pressed', i === k); }); },
  wrong(k, need) { const b = this.tools[need ?? k], c = need == null ? 'bad' : 'want'; b.classList.remove(c); void b.offsetWidth; b.classList.add(c); clearTimeout(b.t); b.t = setTimeout(() => b.classList.remove(c), need == null ? 440 : 1100); }, // 不对：该用的那件闪一下；严苛只是手里这件摇头
  say(s, m = 'calm') { if (!this.mate) this.mate = mountMate(this.box); const t = clamp(1.4 + s.length * .11, 2, 3.4); el('line').textContent = s; el('say').className = m === 'panic' ? 'panic' : ''; this.mate.mood(m); this.mate.talk(t - .6); A.voice(t - .6, m); clearTimeout(this.st_); this.st_ = setTimeout(() => el('say').classList.add('off'), t * 1000); },
  // 修好：评级、分数、三个按钮；失败：一句为什么
  end(h, B) { this.st('done'); this.app.classList.add('over'); el('end').innerHTML = h + `<div class="row">${B.map(([s], i) => `<button type="button" class="${i ? 'ghost' : 'main'}">${s}</button>`).join('')}</div>`; [...el('end').querySelectorAll('button')].forEach((b, i) => press(b, B[i][1])); },
  result(r) { const k = 'engine.' + (G.hard ? 'h' : 'n'), old = store.get(k, 0), nb = r.score > old; if (nb) store.set(k, r.score); host.send('done', { hard: G.hard, rank: r.rank, score: r.score }); A.stamp(); Buzz.play([20, 60, 30], 3); const re = ['再来', () => G.start(G.hard)], me = ['退出', () => this.quit()]; this.end(`<b>${r.rank}</b><h2>${r.score}${nb && old ? '，新纪录' : ''}</h2>`, host.inside ? [['下一台', () => { this.st('title'); G.title(); host.send('next'); }], re, me] : [re, me]); },
  fail() { const T = Object.entries(G.loss).sort((a, b) => b[1] - a[1])[0]; Buzz.play(160, 3); this.end(`<h2>${T ? `${T[0]}没及时修，掉了 ${Math.round(T[1])} 米` : '高度用完了'}</h2>`, [['再来', () => G.start(G.hard)], ['退出', () => this.quit()]]); },

  // ---- 屏幕上哪块是空的 ----
  room() { const o = this.app.getBoundingClientRect(), r = el('rail'), l = el('log').getBoundingClientRect(), w = G.w, h = G.h, H = r.offsetHeight, bb = parseFloat(getComputedStyle(r).bottom) || 0, t = Math.max(l.top - o.top + 34, 40), side = el('am').parentNode.getBoundingClientRect().right - o.left; this.tipY = t + 24; this.R = { free: { l: side, r: w - side, t: t + 6, b: h - bb - H - 14 }, hold: { l: side * .8, r: w - side * .8, t: this.tipY + 25, b: h - 48 } }; G.frames = {}; },
  free() { if (!this.R) this.room(); return this.R.free; }, // 看全机、看一个缸时，机器放这里
  hold() { if (!this.R) this.room(); return this.R.hold; }, // 咬住以后，零件放这里
  stage() { return { l: G.w * .475, r: G.w * .985, t: G.h * .17, b: G.h * .965 }; }, // 标题画面：右边 46% 到 100%
  slot(k) { const o = this.app.getBoundingClientRect(), b = this.tools[k].getBoundingClientRect(); return { x: (b.left + b.right) / 2 - o.left, y: (b.top + b.bottom) / 2 - o.top }; }, // 工具从工具栏的这一格飞出去

  tickets() {
    const L = G.faults.filter(f => !f.done), M = new Map(); for (const f of L) { const s = G.told(f) ? f.name : f.label, m = M.get(s); if (!m || G.gain(f) > G.gain(m)) M.set(s, f); } const Q = [...M].sort((a, b) => G.gain(b[1]) - G.gain(a[1])), k = Q.map(q => q[0]).join('|'); if (k === this.last.q) { [...el('log').children].forEach((e, i) => { if (Q[i]) e.f = Q[i][1]; }); return; } this.last.q = k;
    el('log').innerHTML = Q.slice(0, 3).map(([s], i) => `<li class="${i || Q.length < 2 && !Q[0][1].drain ? '' : 'top'}">${s}</li>`).join('') + (Q.length > 3 ? `<li class="more">+${Q.length - 3}</li>` : ''); [...el('log').children].forEach((e, i) => { e.f = i < 3 && Q[i] && G.told(Q[i][1]) ? Q[i][1] : null; });
  },
  frame() {
    if (G.state === 'play') {
      const L = this.last, a = Math.round(G.alt), v = Math.round(G.vs), o = Math.round(G.oil * 100), b = !!grip.t; if (a !== L.a) { el('am').textContent = L.a = a; el('ab').style.setProperty('--p', clamp(G.alt / ALT) * 100 + '%'); el('alt').classList.toggle('low', a < 400); } if (v !== L.v) { L.v = v; el('vs').textContent = v ? `${v < 0 ? '↓' : '↑'}${Math.abs(v)}` : ''; el('vs').className = v < 0 ? 'dn' : ''; } if (o !== L.o) { L.o = o; el('oil').hidden = o >= 60; el('oil').lastElementChild.style.setProperty('--p', o + '%'); }
      if (b !== L.b) { L.b = b; this.app.classList.toggle('bite', b); } const g = G.gauge >= 1 && !(G.xT > 0); if (g !== L.g) { L.g = g; el('focus').hidden = !g; } const f = G.lead(), k = f && !grip.t && f.need() !== G.tool ? f.need() : -1; if (k !== L.k) { L.k = k; this.tools.forEach((b, i) => b.classList.toggle('want', i === k)); }
      if (Math.floor(G.now * 5) !== L.t) { L.t = Math.floor(G.now * 5); this.tickets(); } this.dial();
    }
    this.over();
  },
  dial() { // 九个点对应九个缸，点着就亮；发红是过热，空圈是没点着。中间是前盖
    const g = el('dc').getContext('2d'), C = 132, F = G.faults.some(f => !f.done && !(typeof f.view === 'number')); g.clearRect(0, 0, 264, 264); g.fillStyle = 'rgba(12,20,19,.82)'; g.beginPath(); g.arc(C, C, 131, 0, TAU); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; const blink = Math.sin(G.now * 9) > -.2;
    for (let k = 0; k < N; k++) { const c = G.e.cyls[k], a = th(k), x = C + Math.cos(a) * 97, y = C - Math.sin(a) * 97, w = G.works(k), h = clamp((c.temp - .6) / .5), fire = G.faults.some(f => !f.done && f.k === k && f.hp > 0); if (h > 0) { g.strokeStyle = `rgba(255,${120 - h * 70 | 0},40,${.35 + h * .65})`; g.lineWidth = 6; g.beginPath(); g.arc(x, y, 31, 0, TAU); g.stroke(); } g.beginPath(); g.arc(x, y, 27, 0, TAU); if (w && !fire) { const b = c.beat || 0; g.fillStyle = `rgb(${lerp(58, 255, b) | 0},${lerp(68, 246, b) | 0},${lerp(60, 205, b) | 0})`; g.fill(); g.fillStyle = b > .4 ? '#101816' : '#ece8d6'; } else { g.fillStyle = fire && blink ? '#a5260e' : '#0c1413'; g.fill(); g.strokeStyle = blink ? RED : '#7a2a1c'; g.lineWidth = 6; g.stroke(); g.fillStyle = '#ffb09a'; } g.font = '700 35px B612,sans-serif'; g.fillText(k + 1, x, y + 2); if (G.view === k) { g.strokeStyle = CB; g.lineWidth = 5; g.beginPath(); g.arc(C, C, 128, -a - .28, -a + .28); g.stroke(); } }
    g.beginPath(); g.arc(C, C, 42, 0, TAU); g.fillStyle = F && blink ? '#a5260e' : '#3a443c'; g.fill(); g.strokeStyle = F ? RED : typeof G.view === 'string' && G.view !== 'all' ? CB : '#7f8f8c'; g.lineWidth = 5; g.stroke();
  },

  // ---- 画面上的提示 ----
  over() {
    const g = this.g, w = G.w, h = G.h; g.setTransform(this.d, 0, 0, this.d, 0, 0); g.clearRect(0, 0, w, h); g.lineCap = g.lineJoin = 'round'; if (G.state !== 'play') return; O.chip_ = null;
    if (!G.over && !G.paused) { if (G.xT > 0) this.see(); else if (G.cur && !G.endT) { const f = G.cur, t = G.hint(); if (!f.done && !G.hard && (G.ct > .5 || G.relay)) f.draw(O); if (t) this.tip(t); } else if (!G.cur && !G.hard && G.ct > .6) { const q = G.lead(); for (const f of G.live()) if (f !== q && G.told(f) && !(f instanceof (q ? q.constructor : Array) && f.row)) O.spot(f); if (q) O.spot(q, 1); } }
    for (const f of G.floats) { const s = G.scr(f.p), k = f.t, z = k < .12 ? lerp(2, 1, k / .12) : 1, B = this.free(); g.save(); g.globalAlpha = k > .8 ? clamp(1 - (k - .8) / .35) : 1; const fs = f.s.length > 3 ? 24 : f.q === 4 ? 42 : 36, T = f.s + (f.n ? ` ×${f.n}` : ''); g.font = `900 ${fs}px "Noto Sans SC",sans-serif`; const tw = g.measureText(T).width / 2 + 10; g.translate(clamp(s.x, tw, w - tw), clamp(s.y - 62 - k * 26, B.t + fs * .8, h - 60)); g.rotate(-.05); g.scale(z, z); const c = ['#ff6a4a', '#ffb08f', '#ece8d6', '#dfe58a', '#fff'][f.q]; g.textAlign = 'center'; g.lineWidth = 9; g.strokeStyle = f.q === 4 ? '#8c922c' : 'rgba(10,16,15,.9)'; g.strokeText(T, 0, 0); g.fillStyle = c; g.fillText(T, 0, 0); g.restore(); }
  },
  tip(t) { O.chip_ = O.chip(G.w / 2, this.tipY, t, { ic: this.ic[G.tool] }); },
  // 看穿：每处故障写上病根，最该先救的那张是红的
  see() {
    const g = this.g, w = G.w, L = [], seen = new Set(), B = this.free(); for (const f of G.live()) { if (!f.drain) { if (seen.has(f.label)) continue; seen.add(f.label); } L.push({ f, p: G.scr(f.a()) }); } const D = L.filter(q => q.f.drain), best = D.length ? D.reduce((a, q) => G.gain(q.f) > G.gain(a.f) ? q : a) : null, c = G.scr(V(0, 0, .3));
    g.globalCompositeOperation = 'lighter'; for (const q of L) { const r = 44 + 8 * Math.sin(G.now * 7), e = g.createRadialGradient(q.p.x, q.p.y, 0, q.p.x, q.p.y, r); e.addColorStop(0, 'rgba(255,120,40,.55)'); e.addColorStop(1, 'rgba(255,60,10,0)'); g.fillStyle = e; g.fillRect(q.p.x - r, q.p.y - r, r * 2, r * 2); } g.globalCompositeOperation = 'source-over';
    for (const m of [-1, 1]) { const S = L.filter(q => (q.p.x >= c.x ? 1 : -1) === m).sort((a, b) => a.p.y - b.p.y); S.forEach((q, i) => { q.y = Math.max(q.p.y, i ? S[i - 1].y + 40 : B.t + 18); }); const o = S.length ? Math.max(0, S[S.length - 1].y - B.b + 10) : 0; for (const q of S) { q.y -= o; q.x = clamp(c.x + m * Math.max(130, Math.abs(q.p.x - c.x) + 90), 80, w - 80); g.beginPath(); g.moveTo(q.p.x, q.p.y); g.lineTo(q.x, q.y); O.ink(2, '#ff9a5a', .9); } }
    for (const q of L) O.chip(q.x, q.y, q.f.cause || q.f.label, { ic: this.ic[q.f.need()], red: q === best && D.length > 1 });
  },
};

// 零件旁边的圈、箭头、进度。R 按零件在画面里的大小走
export const O = {
  ink(w, c = CB, a = 1) { const g = UI.g; g.globalAlpha = a * .8; g.strokeStyle = '#0c1413'; g.lineWidth = w + 4; g.stroke(); g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w; g.stroke(); g.globalAlpha = 1; }, at(f) { return G.scr(f.a()); },
  R(s, f, m = 24) { return Math.max(m, size(f) * s.k * 1.25); },
  ring(s, r, a = 1) { const g = UI.g; g.beginPath(); g.arc(s.x, s.y, r, 0, TAU); this.ink(3, CB, a); },
  spot(f, on) { const s = this.at(f), g = UI.g, r = on ? 19 + 2.5 * Math.sin(G.now * 7) : 13; g.beginPath(); g.arc(s.x, s.y, r, 0, TAU); if (on) { g.fillStyle = 'rgba(255,248,220,.16)'; g.fill(); } this.ink(on ? 3.5 : 2.5, CB, on ? 1 : .6); }, // 坏的地方；on 是最该先修的
  gauge(s, q, f, r = this.R(s, f) + 7) { const g = UI.g; g.beginPath(); g.arc(s.x, s.y, r, 0, TAU); this.ink(5, 'rgba(255,255,255,.25)', .8); g.beginPath(); g.arc(s.x, s.y, r, -TAU / 4, -TAU / 4 + TAU * clamp(q)); this.ink(5, '#dfe58a'); },
  head(x, y, a) { const g = UI.g; g.moveTo(x - Math.cos(a - .6) * 11, y - Math.sin(a - .6) * 11); g.lineTo(x, y); g.lineTo(x - Math.cos(a + .6) * 11, y - Math.sin(a + .6) * 11); },
  turn(s, f) { const dir = spin(f), r = this.R(s, f) + 7; if (f.p > 0) this.gauge(s, f.p, f, r); if (grip.on && grip.touch) return; const g = UI.g, q = r + 11, a = G.now * 2.4 * dir, b = a + 1.7 * dir, x = s.x + Math.cos(b) * q, y = s.y + Math.sin(b) * q; g.beginPath(); g.arc(s.x, s.y, q, a, b, dir < 0); this.head(x, y, b + dir * TAU / 4); this.ink(3.5); },
  arrow(x, y, a, L) { const g = UI.g, k = (G.now * 1.2) % 1, e = k * k * (3 - 2 * k), X = x + Math.cos(a) * L * e, Y = y + Math.sin(a) * L * e; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); if (L * e > 12) this.head(X, Y, a); this.ink(4, CB, 1 - k ** 4); },
  pull(s, f, q) { const r = this.R(s, f); if (q > .02) this.gauge(s, q, f); else this.ring(s, r, .8); if (grip.touch && q > .02) return; const a = way(f); this.arrow(s.x + Math.cos(a) * (r + 10), s.y + Math.sin(a) * (r + 10), a, 62); },
  home(s, f) { const j = f.jaw ? G.scr(f.jaw) : s, a = way(f), d = Math.hypot(j.x - s.x, j.y - s.y); this.ring(s, 26 + 2 * Math.sin(G.now * 7)); if (d > 80) this.arrow(j.x + Math.cos(a) * 34, j.y + Math.sin(a) * 34, a, d - 72); },
  beat(s, q, n, m, hit) { const g = UI.g, r = 25; g.beginPath(); g.arc(s.x, s.y, r, 0, TAU); if (hit) { g.fillStyle = 'rgba(255,75,43,.75)'; g.fill(); } this.ink(4, CB); g.beginPath(); g.arc(s.x, s.y, r + 62 * q, 0, TAU); this.ink(4, '#ff8a66', clamp(1.15 - q * .8)); this.pips(s, n, m); },
  pips(s, n, m) { const g = UI.g; for (let i = 0; i < m; i++) { g.beginPath(); g.arc(s.x + (i - (m - 1) / 2) * 19, s.y + 42, 6, 0, TAU); g.fillStyle = i < n ? '#dfe58a' : 'rgba(12,20,19,.8)'; g.fill(); g.strokeStyle = CB; g.lineWidth = 2; g.stroke(); } },
  seam(f) { const g = UI.g, n = f.L.length, i0 = Math.floor(f.i); if (grip.mode === 'hold' && G.tool === CO) { this.gauge(this.at(f), clamp((1.05 - G.e.cyls[f.k].temp) / .53), f, 30); return; } g.beginPath(); for (let j = i0; j < n; j += 2) { const s = G.scr(f.at(j)); g[j === i0 ? 'moveTo' : 'lineTo'](s.x, s.y); } g.setLineDash([12, 11]); g.lineDashOffset = -G.now * 26; this.ink(3.5); g.setLineDash([]); const e = G.scr(f.at(n - 1)); g.beginPath(); g.arc(e.x, e.y, 6, 0, TAU); this.ink(3); const s = this.at(f); if (G.weld !== f) this.ring(s, 18 + 2 * Math.sin(G.now * 7)); else { g.beginPath(); g.arc(s.x, s.y, 15, 0, TAU); this.ink(3.5, '#bff2ff'); } },
  orbit(c, R, a, s, hit) { const g = UI.g, x = c.x + Math.cos(a) * R, y = c.y - Math.sin(a) * R; g.beginPath(); g.arc(c.x, c.y, R, 0, TAU); this.ink(2, CB, .35); g.beginPath(); g.arc(s.x, s.y, 27, 0, TAU); if (hit) { g.fillStyle = 'rgba(255,75,43,.75)'; g.fill(); } this.ink(4); g.beginPath(); g.arc(x, y, 12, 0, TAU); g.fillStyle = '#ffd21f'; g.fill(); this.ink(3, '#101816'); },
  chip(x, y, t, o = {}) { const g = UI.g, H = 36; g.font = '700 16px "Noto Sans SC",sans-serif'; const iw = o.ic ? H - 4 : 0, W = g.measureText(t).width + iw + 24, l = clamp(x, W / 2 + 8, G.w - W / 2 - 8) - W / 2; g.fillStyle = o.red ? RED : 'rgba(12,20,19,.9)'; g.beginPath(); g.roundRect(l, y - H / 2, W, H, 5); g.fill(); if (o.ic && o.ic.complete) g.drawImage(o.ic, l + 6, y - H / 2 + 4, H - 8, H - 8); g.fillStyle = CB; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(t, l + iw + 12, y + 1); g.textBaseline = 'alphabetic'; return { x: l + W / 2, y, W, H }; },
};
