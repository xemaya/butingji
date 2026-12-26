/* 自动试玩：按人的速度操作整场飞行，检查能不能通关、高度够不够。只在本地用，不发布。
   一处故障的做法和人一样：看清楚、拿工具、点它咬住、就地比手势。用法：await bot({ skill: 1, think: 0, hard: false, stop: 秒, until: G => bool }) */
import { grip, way, spin } from '../js/engine-bite.js';
window.JH_BOT = true;
window.bot = async (o = {}) => {
  const { G, UI, frame } = window.JH, H = G.hud, p0 = H.p, sk = o.skill || 1, dt = 1 / 60, tau = Math.PI * 2, log = [], seen = new Set(), name = f => f.constructor.name, live = () => G.state === 'play' && !G.over; let tk = 0, lastN = 0; window.JH_HOLD = true; if (!o.resume) G.start(o.hard); H.touch = !!o.touch;
  const S = async (n = 1) => { for (let i = 0; i < n && live(); i++) { frame(dt, false); if (o.stop && G.time > o.stop || o.until && o.until(G)) throw 'stop'; if (++tk % 240 === 0) await new Promise(r => setTimeout(r)); } }, er = (a = 9) => (Math.random() - .5) * a / sk, think = () => S(Math.round(13 / sk)), diag = async f => { if (!seen.has(f)) { seen.add(f); await S(Math.round((o.think || 0) * 60 * (.6 + Math.random() * .8) * (/Bolt|Door/.test(name(f)) ? .3 : 1))); } };
  const go = async (x, y, v = 1100) => { const x0 = p0.x, y0 = p0.y, n = Math.max(1, Math.ceil(Math.hypot(x - x0, y - y0) / (v * sk) / dt)); for (let i = 1; i <= n && live(); i++) { H.move(x0 + (x - x0) * i / n, y0 + (y - y0) * i / n); await S(); } };
  const pick = async k => { if (G.tool !== k) { await S(Math.round(18 / sk)); H.pick(k); await S(5); } }, settle = async f => { let n = 0; while (live() && f && grip.t === f && (G.ct < .85 || G.fl < 1) && n++ < 120) await S(); };
  const pr = f => G.xT > 0 && f.drain ? G.gain(f) * 4 + (f.touched ? 1 : 0) : ({ Fire: 9, Plug: 8, Valve: 8, Seam: 7, Union: 6.5, Shard: 5, Dry: 4 }[name(f)] || 3) + (f.view === G.view ? 1.2 : 0) + (f.touched ? .6 : 0);
  const cold = f => G.tool === 3 && grip.t && grip.t.k === f.k; // 喷凉时咬着同一个缸上的别处也算
  const act = async f => { // 已经咬住，就地比手势
    const h = grip.t, m = grip.mode, st = f.st, c = { x: Math.min(G.w - 70, Math.max(70, p0.x)), y: Math.min(G.h - 70, Math.max(70, p0.y)) }; let w = 0; const same = () => live() && !f.done && f.st === st && grip.t === h; if (grip.touch) H.up(); if (!same()) return;
    if (m === 'turn') { let a = 0, nx = 0, ny = 0; /* 手画圈会歪会漂，但是平滑的，不会一帧一跳 */ const d = spin(f); H.down(c.x + 40, c.y); while (same() && w++ < 900) { a += d * dt * tau * 1.75 * Math.sqrt(sk); nx += (er(26) - nx) * .1; ny += (er(26) - ny) * .1; H.move(c.x + Math.cos(a) * 46 + nx, c.y + Math.sin(a) * 46 + ny); await S(); } H.up(); }
    else if (m === 'trace') { H.down(c.x, c.y); while (same() && w++ < 900) { if (!grip.v) { await S(); continue; } const s = G.scr(f.at(Math.min(f.L.length - 1, Math.floor(f.i) + 4))), r = 5 / sk; H.move(p0.x + s.x - G.vp.x + Math.sin(w * .13) * r + er(4), p0.y + s.y - G.vp.y + Math.cos(w * .11) * r + er(4)); await S(); } H.up(); }
    else if (m === 'hold') { H.down(c.x, c.y); while (same() && w++ < 500) await S(); if (G.tool === 3) { let q = 0; while (live() && G.e.cyls[f.k].temp > .5 && grip.t && q++ < 90) await S(); } H.up(); }
    else if (m === 'tap') { if (G.xT > 0) { H.down(c.x, c.y); H.up(); await S(2); } const ph = () => f.phase ? f.phase() : f.f(), at = (Math.random() - .5) * .2 / sk * .7; while (same() && w++ < 400) { const p = ph(), e = (p > .5 ? p - 1 : p) / (G.rps * G.slow); if (e > at - .012 && e < at + .05) break; await S(); } if (same()) { H.down(c.x, c.y); await S(3); H.up(); await S(8); } }
    else { const a = name(f) === 'Cap' ? 0 : way(f); H.down(c.x, c.y); await go(c.x + Math.cos(a) * 175, c.y + Math.sin(a) * 175, 700); H.up(); }
  };
  try { let g = 0; while (live() && g++ < 9000) {
    const n0 = G.tally.reduce((a, b) => a + b); if (n0 !== lastN) { lastN = n0; log.push([Math.round(G.time), Math.round(G.alt)]); }
    const L = G.faults.filter(f => !f.done && (G.view === 'crank') === (f.view === 'crank')); if (!L.length) { await S(4); continue; } const b = grip.t && !grip.t.done && L.includes(grip.t) ? grip.t : null, v = f => pr(f) + (f === b ? 1 : 0), f = L.sort((x, y) => v(y) - v(x))[0], n = name(f);
    if (o.eye && G.gauge >= 1 && !(G.xT > 0) && L.filter(x => x.drain).length > (o.eye > 1 ? 0 : 1)) { H.sight(); L.forEach(x => seen.add(x)); await S(Math.round(40 / sk)); }
    await diag(f); if (f.done || !live()) continue;
    if (grip.t !== f && !cold(f)) { await think(); if (f.done) continue; await pick(f.need()); if (f.done) continue; let q = 0; while (live() && (G.ct < .6 || G.endT > 0) && q++ < 200) await S(); let s = G.scr(f.a()); if (s.x < 24 || s.x > G.w - 24 || s.y < 40 || s.y > H.box.open.b + 6) { window.CARD = (window.CARD || 0) + 1; await think(); G.host.see(f); q = 0; while (live() && G.ct < 1 && q++ < 200) await S(); s = G.scr(f.a()); } await go(s.x + er(), s.y + er()); if (f.done) continue; const p = G.scr(f.a()); H.down(p.x + er(), p.y + er()); await S(4); H.up(); if (grip.t !== f && !cold(f)) { (window.MISS ||= []).push([n, G.view, G.tool, p.x | 0, p.y | 0, G.find(p.x, p.y) && name(G.find(p.x, p.y))].join()); await S(10); continue; } }
    await settle(grip.t); if ((grip.t === f || cold(f)) && !f.done) await act(f); await S(2);
  } } catch (x) { if (x !== 'stop') { window.JH_HOLD = false; throw x; } }
  if (G.state === 'win') for (let i = 0; i < 340; i++) frame(dt, false); frame(dt); if (!o.hold) window.JH_HOLD = false; return { end: G.state, over: G.over, time: +G.time.toFixed(1), alt: Math.round(G.alt), low: Math.round(G.low), rank: G.res && G.state !== 'play' ? G.res.rank : null, score: G.score, tally: G.tally, view: G.view, left: G.faults.map(f => name(f)), log: log.map(l => l.join(':')).join(' ') };
};
