// 左上：还有几片没亮。左下一个键：送电、稳环。右上：俯视的光环，实线是现在，虚线是照这样下去五秒后，旁边是那几片街区，中间的箭头是电往哪边去
import { TAU, clamp } from '../kit.js';
const NING = Object.fromEntries(['calm','alert','panic','joy'].map(m=>[m, 'assets/crew/ning-'+m+'.webp']));
const faceOf = m => NING[m] || NING.calm;
import { Hud, link, store } from '../hud.js';
import { GEAR as TOOLS, GR } from '../gear.js';
import { draw, tip, marks, offer } from '../chain.js';
import { S as A } from './audio.js';
import { HOT } from './sim.js';
import { N, R, FACE, THIN, CLEAR, angle, polar } from './layout.js';
import { G } from './game.js';
import { grip } from './bite.js';
export const W = 112, H = 66, MX = 33, MY = 33, RW = 28.5, R0 = 16; // 小图：环心、墙、圆的时候光在哪。缝放大了画，不然看不出鼓了多少
const warmC = '#ffcf6b', coldC = '#8fdcff';
export const home = link('fusion', { start(hard, best) { UI.best = best || 0; UI.go(hard); }, show: () => G.show.start(), stop: () => G.show.stop(), mute: v => G.hud.setMute(v) });
export const UI = {
  best: 0, told: store.get('fusion.told.winter', {}), tell(k) { this.told[k] = 1; if (!window.JH_BOT) store.set('fusion.told.winter', this.told); }, parts: {},
  init(icons, parts) {
    this.parts = parts || {}; if (home.inside) G.host.next = () => { const hard = G.hard; G.menu(); home.send('next', { hard }); };
    G.hud = new Hud({ app: document.getElementById('app'), cv: document.getElementById('gl'), grip, tools: TOOLS.map((t, i) => ({ name: t.name, icon: icons[i] })), unit: '片', mini: [W, H], host: G.host, parts: GR, partner: { name: '叶宁', flip: ['送电', '稳环'], face: NING } }); A.mute = G.hud.mute; // 键上写按下去会怎样：[现在在稳环时写的, 现在在送电时写的]
    for (const t of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, () => { if (window.JH_BOT || G.state === 'menu') return; if (!A.on || A.x.state !== 'running') A.start(); }, { capture: true, passive: true });
  },
  go(hard) { G.show && G.show.off(); if (!window.JH_BOT) A.start(); G.start(hard); },
  quit() { if (!home.inside && !window.JH_BOT) { location.href = 'index.html' + location.search; return; } G.menu(); home.send('exit'); },
  result() {
    if (G.state === 'lost') { G.hud.fail(G.E.why && G.E.why(G.why) || { wall: '光第二次碰墙，全城黑了', coil: '线圈烧断了，全城黑了' }[G.why], G.E.reading && G.E.reading(G.why)); this.face('panic'); return; }
    const done = () => { const { rank, score, note } = G.res; A.stamp(); G.hud.win({ rank, score, note }); this.face('joy'); home.send('done', { hard: !!G.hard, rank, score }); };
    if (G.E.end) G.hud.call(G.E.end, done); else done();
  },
  face(m) { const i = G.hud.log.story?.querySelector('img'); if (i) i.src = faceOf(m); }, // 结算页的头像走公用表，只有平静的一张，这里按输赢换
  // 只在按了就能改变局面的时候说，一次只说一样；不危险就不闪另一档
  advice() {
    const s = G.sim; if (s.tight && s.heat > HOT && s.fuse<12 && !G.E.ready) return { t: `还能稳 ${Math.max(1, Math.ceil(s.fuse))} 秒`, want: 1 }; const own = G.E.adv(); if (own) return own; if (s.live < .5) return null; const L = G.open_();
    if (s.tight) return G.idleT > 1.4 ? { t: '灯停着', want: G.idleT > 2.6 } : null;
    if (s.safe > 0 || s.heat > .9) return null; if (G.pushy) return { t: '光太近', want: 1 }; if (L.length && s.gap < 4) return { t: '快碰墙', want: 1 }; return null;
  },
  frame(dt) {
    if (G.over) { G.hud.frame(dt, {}); return; }
    if (G.hud.calling || (G.ct >= .85 && G.time > 0)) G.hud.root.classList.remove('grid-opening'); const s = G.sim, E = G.E, bit = grip.t, top = G.first(), L = G.seen().filter(f => !G.cur || G.cur === f), adv = G.hard ? null : this.advice(), cur = s.cur, o = offer();
    G.hud.root.classList.toggle('h-even', !G.cur && L.length > 1); this.S = s.live > .5 ? s.ahead() : null;
    if (bit && G.hud.box) this.ghost(bit); const spots = bit ? [] : L.map(f => { const a = G.scr(f.a()); return { t: f, x: a.x, y: a.y, r: G.cur ? marks.R(a, f) : 20, top: f === top }; });
    G.hud.frame(dt, { main: s.left, measure: '待送电', unit: '片', record:100 - Math.round(100*s.heat), recordMeter:'散热余量', recordUnit:'%', objective: E.goal, progress: E.progress, rate: s.tight ? 0 : 1, rateLabel: s.left && s.live > .5 ? s.tight ? '停着' : '正在亮' : '', bar: cur ? cur.v : 1, low: false, drop: false, mini: g => E.mini ? E.mini(g, this) : this.mini(g), ...(E.top ? E.top() : {}),
      act: { v: s.heat, line: s.tight ? HOT : null, on: s.tight, advice: adv ? adv.t : '', want: !!(adv && adv.want), returnCue: true, ...(E.act ? E.act() : {}) },
      cards: G.open_().filter(f => E.shown(f) || f.blind).map(f => ({ text: f.label, w: f.haste || 1, t: f })), spots, part: o && this.parts[o.k] ? { ...this.parts[o.k], t: o.t, held: !!G.got } : null, hunt: E.channel?.x?.on ? E.channel.x.look : E.hunt?.(), tip: tip(bit), draw: p => { this.lines(p); this.tags(p, dt); E.draw(p); if(E.channel?.x?.on)E.channel.x.draw(p); if (!G.leave) draw(p, bit); } });
  },
  // 示范用的手指画在工具跟前，不放到屏幕另一头去
  ghost(f) { const t = G.hud.box.thumb, a = G.scr(f.a()), b = G.hud.box; if (!this.th0) this.th0 = { ...t }; t.x = clamp(a.x + 6, 90, b.W - 90); t.y = clamp(a.y + 74, 110, b.H - 92); t.r = Math.min(t.r, 34); },
  // 全景画虚线：五秒后光会到哪，光边到虚线之间铺一层淡光；虚线碰墙，那截墙先亮起来。近景只留要拖的那条线，手没在拖的时候才亮那截墙。不画尺子
  lines(p) {
    if (G.hard || G.ct < .7 || G.sim.live < .5 || G.cur && (grip.touch || G.cur.bump && G.cur.bump.busy)) return; const g = p.g, s = G.sim, at = (a, r, y = .05) => G.scr(polar(a, r, y));
    const E = G.E, tilt = E.lean && !G.cur ? [{ ang: Math.atan2(s.lean.y, s.lean.x), to: this.S && Math.atan2(this.S.lean.y, this.S.lean.x) }].filter(q => s.gapAt(q.ang) < 12 || this.S && s.tightest(this.S).gap < 6) : []; // 整个环偏过去的那边
    for (const f of tilt.length ? tilt : G.seen()) {
      if (f.ang == null || !tilt.length && !s.bump(f.i) || G.cur && G.cur !== f) continue; if (!this.S) continue; const mid = f.to ?? f.ang, ab = q => at(q, R + THIN + Math.min(CLEAR, s.out(q, this.S)) * (FACE - THIN) / CLEAR), P = [], Q = [], M = [], n = 14, hit = s.out(mid, this.S) >= CLEAR, grow = s.out(mid, this.S) > s.out(mid) + .4;
      for (let i = -n; i <= n; i++) { const q = mid + i * .032; P.push(ab(q)); Q.push(at(q, R + THIN + s.out(q) * (FACE - THIN) / CLEAR)); if (s.out(q, this.S) >= CLEAR - .4) M.push(at(q, R + FACE)); }
      if (grow && !G.cur) { const o = Q[n], e = P[n], F = g.createLinearGradient(o.x, o.y, e.x, e.y + .01), c = hit ? '255,132,74' : '150,205,255'; F.addColorStop(0, `rgba(${c},0)`); F.addColorStop(1, `rgba(${c},${hit ? .42 : .30})`); g.beginPath(); P.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q.x, q.y)); for (let i = Q.length; i--;) g.lineTo(Q[i].x, Q[i].y); g.closePath(); g.fillStyle = F; g.fill(); }
      if (hit && M.length > 1) { const k = .55 + .45 * Math.sin(G.now * 9); g.beginPath(); M.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q.x, q.y)); g.strokeStyle = `rgba(255,112,64,${k})`; g.lineWidth = G.cur ? 9 : 6; g.lineCap = 'round'; g.stroke(); g.lineCap = 'butt'; }
      if (!G.cur) this.dash(g, P, hit);
    }
  },
  // 哪片亮了：小图底下一行小字，不压坏处的圈
  tags(p, dt) { const q = this.tag, b = G.hud.box; if (!q || !b || (q.k += dt) > 1.7) { this.tag = null; return; } const g = p.g, m = b.solid[2], x = m.l + 4, y = m.b + 17, a = Math.min(1, q.k * 8, (1.7 - q.k) * 4); g.globalAlpha = a; g.font = '800 15px "Noto Sans SC",sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; const w = g.measureText(q.t).width; g.fillStyle = 'rgba(8,14,20,.78)'; g.beginPath(); g.roundRect(x - 7, y - 12, w + 14, 24, 5); g.fill(); g.fillStyle = warmC; g.fillText(q.t, x, y + 1); g.globalAlpha = 1; g.textBaseline = 'alphabetic'; },
  dash(g, P, hit, w = G.cur ? 3.4 : 2.4, d = G.cur ? [9, 8] : [6, 5]) { for (const [c, k] of [['rgba(6,12,16,.75)', w + 2.6], [hit ? '#ff9a5c' : '#ffe9a8', w]]) { g.beginPath(); P.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q.x, q.y)); g.setLineDash(d); g.strokeStyle = c; g.lineWidth = k; g.stroke(); } g.setLineDash([]); },
  // ---- 右上的小图 ----
  plate(g) { g.fillStyle = 'rgba(8,14,20,.82)'; g.beginPath(); g.roundRect(0, 0, W, H, 6); g.fill(); },
  rr: c => R0 + clamp(c, -6, CLEAR + 1) / CLEAR * (RW - R0),
  loop(g, S, a0 = 0, a1 = TAU) { const s = G.sim; g.beginPath(); for (let i = 0; i <= 64; i++) { const a = a0 + i / 64 * (a1 - a0), q = this.rr(s.out(a, S)); g[i ? 'lineTo' : 'moveTo'](MX + Math.cos(a) * q, MY - Math.sin(a) * q); } },
  mini(g) {
    const s = G.sim, S = this.S; this.plate(g); g.beginPath(); g.arc(MX, MY, RW, 0, TAU); g.strokeStyle = '#8b979d'; g.lineWidth = 2; g.stroke();
    for (const m of s.marks) { g.beginPath(); g.arc(MX, MY, RW, -m.a - .16, -m.a + .16); g.strokeStyle = '#07090b'; g.lineWidth = 5; g.stroke(); g.strokeStyle = '#ff7a4a'; g.lineWidth = 1.4; g.stroke(); }
    for (let i = 0; i < N; i++) { const a = angle(i), off = G.faults.some(f => f.bump && f.i === i && !f.done), x = MX + Math.cos(a) * RW, y = MY - Math.sin(a) * RW; g.beginPath(); if (off) { g.save(); g.translate(x, y); g.rotate(-a); g.rect(-2.4, -4.2 + 3.4 * (i % 2 ? -1 : 1), 4.8, 8.4); g.restore(); } else g.arc(x, y, 1.8, 0, TAU); g.fillStyle = off ? '#ff7a4a' : '#d9a35c'; g.fill(); }
    G.E.miniOver(g, this); if (S) this.ahead(g, S); this.loop(g); g.strokeStyle = 'rgba(4,10,16,.8)'; g.lineWidth = 5.4; g.stroke(); g.strokeStyle = s.dead ? '#3a4a58' : '#a5d8ff'; g.lineWidth = 3; g.stroke(); G.E.miniTop(g, this); this.power(g); this.lots(g);
  },
  // 五秒后的虚线。贴到墙的地方画一小截粗的，外面点一个三角
  ahead(g, S) {
    const s = G.sim, T = s.tightest(S), hit = T.gap <= .4; this.loop(g, S); g.setLineDash([3.2, 2.6]); g.strokeStyle = hit ? '#ffb27a' : '#ffe9a8'; g.lineWidth = 1.7; g.stroke(); g.setLineDash([]); if (!hit) return;
    const a = T.a, k = .6 + .4 * Math.sin(G.now * 9); g.beginPath(); g.arc(MX, MY, RW, -a - .22, -a + .22); g.strokeStyle = `rgba(255,120,74,${k})`; g.lineWidth = 4; g.stroke();
  },
  // 电往哪边去：三个尖角往右走是进城，往左走是进线圈
  power(g, on = !G.sim.dead && G.sim.live > .5) {
    const s = G.sim, X = 66, Y = MY; if (!on) return; const d = s.tight ? -1 : 1, t = (G.now * 2.4) % 3; for (let i = 0; i < 3; i++) { const k = d > 0 ? i : 2 - i, a = 1 - Math.min(1, Math.abs(((t - k + 4.5) % 3) - 1.5)) * .72, x = X + i * 6; g.beginPath(); g.moveTo(x - 2.4 * d, Y - 6); g.lineTo(x + 2.4 * d, Y); g.lineTo(x - 2.4 * d, Y + 6); g.strokeStyle = d > 0 ? warmC : coldC; g.globalAlpha = a; g.lineWidth = 2.8; g.stroke(); } g.globalAlpha = 1;
  },
  lots(g, L = G.sim.lots.filter(o => !o.old), X = 87, w = 20) {
    const s = G.sim, two = L.length > 4, n = two ? Math.ceil(L.length / 2) : L.length, h = Math.min(15, (H - 8) / n - 2.5), y0 = (H - n * (h + 2.5) + 2.5) / 2, ww = two ? 9 : w;
    L.forEach((o, i) => { const c = two ? i % 2 : 0, r = two ? i >> 1 : i, x = X + c * (ww + 2.5), y = y0 + (n - 1 - r) * (h + 2.5), v = o.on ? 1 : o.v; g.fillStyle = '#1a232b'; g.fillRect(x, y, ww, h); g.fillStyle = o.on ? warmC : '#b98a3c'; g.fillRect(x, y + h * (1 - v), ww, h * v); g.fillStyle = 'rgba(8,14,20,.62)'; const k = two ? 2 : 3; for (let j = 1; j < k; j++) g.fillRect(x + ww * j / k - .7, y, 1.4, h); if (h > 7) g.fillRect(x, y + h / 2 - .7, ww, 1.4); g.strokeStyle = o === s.cur && !s.tight ? '#fff4d2' : o.on ? warmC : '#59666e'; g.lineWidth = 1.2; g.strokeRect(x, y, ww, h); });
  },
};
