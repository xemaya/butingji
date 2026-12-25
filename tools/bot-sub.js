/* 深潜器自动试玩：按人的速度操作整场。只在本地用，不发布。
   await bot({ skill:1, hard:false, eye:0|1, think:秒, seal:'auto'|'never'|'always', stop:秒, until:G=>bool, hold:1 })
   skill 手速，think 每处新故障要琢磨多久（用“看穿”就不用想），eye 攒满就用“看穿”并照它排的顺序修
   tap 每点一下多少秒（默认 0.6），see 换舱后看清要多少秒（默认 0.8），手势都在下半屏空处做 */
window.JH_BOT = true;
window.bot = async (o = {}) => {
  const { G, frame, V } = window.JH, { grip, way } = await import('/js/sub/bite.js'), sk = o.skill || 1, q2 = Math.sqrt(sk), dt = 1 / 60, tau = Math.PI * 2, seal = o.seal || 'auto', TAP = o.tap ?? .6, SEE = o.see ?? .8; window.JH_HOLD = true; if (!o.resume) G.start(o.hard); let tk = 0, taps = 0, views = 0, peak = 0; const log = [], live = () => G.state === 'play' && !G.over, name = f => f.constructor.name, scr = v => G.scr(v);
  const S = async (n = 1) => { for (let i = 0; i < n && live(); i++) { frame(dt, false); peak = Math.max(peak, G.open_().filter(f => f.fx).length); if (o.stop && G.time > o.stop) throw 'stop'; if (o.until && o.until(G)) throw 'stop'; if (++tk % 240 === 0) await new Promise(r => setTimeout(r)); if (tk % 900 === 0) log.push(`${Math.round(G.time)}:${Math.round(G.sim.d)}/${Math.round(G.sim.o2 * 100)}/${G.sim.lv.map(v => Math.round(v * 100)).join(',')}`); } };
  const er = (a = 9) => (Math.random() - .5) * a / sk, sec = t => S(Math.round(t * 60)), seen = new Set(), tap = async f => { await sec(TAP); taps++; const v = G.view; f(); if (G.view !== v) { views++; await sec(SEE); } }; // 手指成本：每点一下 0.6 秒，换舱后看清 0.8 秒
  const diag = async f => { if (seen.has(f)) return; seen.add(f); await sec((o.think || 0) * (.6 + Math.random() * .8) * (/Bolt|Cover|Main|Flood|Cap|Crack|Seat|Pane/.test(name(f)) ? .3 : 1)); };
  const pad = () => ({ x: G.w / 2, y: G.h * .72 }), pick = async k => { if (G.tool !== k) await tap(() => G.pick(k)); };
  // 手都在下半屏空处动，不碰零件
  const circle = async (dir, on) => { const c = pad(), r = 36; let a = -1, g = 0; G.down(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r); while (live() && on() && g++ < 1500) { a += dir * dt * tau * 1.6 * q2; G.move(c.x + Math.cos(a) * r + er(5), c.y + Math.sin(a) * r + er(5)); await S(); } G.up(); };
  const drag = async (a, l, v = 420) => { const c = pad(), n = Math.ceil(l / (v * q2) / dt), x = c.x - Math.cos(a) * l / 2, y = c.y - Math.sin(a) * l / 2; G.down(x, y); for (let i = 1; i <= n && live(); i++) { G.move(x + Math.cos(a) * l * i / n + er(4), y + Math.sin(a) * l * i / n + er(4)); await S(); } G.up(); };
  const hold = async end => { const c = pad(); G.down(c.x, c.y); let g = 0; while (live() && !end() && g++ < 700) await S(); G.up(); };
  const trace = async f => { let { x, y } = pad(), g = 0; G.down(x, y); while (live() && !f.done && grip.t === f && g++ < 1200) { const s = scr(f.at(Math.floor(f.i) + 10)), dx = s.x - G.vp.x, dy = s.y - G.vp.y, m = Math.hypot(dx, dy) || 1, k = Math.min(1, 125 * q2 * dt / m); x += dx * k + er(1.6); y += dy * k + er(1.6); G.move(x, y); await S(); } G.up(); };
  const beat = async f => { const rate = () => name(f) === 'Valve' ? Math.max(.2, G.pr * G.slow) : 1 / 1.35, aim = (Math.random() - .5) * .14 / sk, c = pad(); let g = 0; while (live() && g++ < 400) { const p = f.phase(), e = (p > .5 ? p - 1 : p) / rate(); if (e > aim - .012 && e < aim + .05) break; await S(); } G.down(c.x, c.y); await S(4); G.up(); await S(14); };
  const TOP = { Valve: 9, Fuse: 8.5, Rift: 7, Bearing: 6.6, Cell: 6.5, Flange: 6, Can: 5.5, Chip: 5, Pane: 6 }, pr = f => ((o.eye && G.now < planned + 9) ? G.gain(f) * 10 : (TOP[name(f)] || 3)) + (f.view === G.view ? 1.2 : 0) + (f.touched ? 1 : 0) + (f.ft > 0 ? 6 : 0) + (f === G.cur ? 2 : 0); let planned = -99;
  const near = async f => { if (G.cur === f) return; if (f.view === G.view && (G.view === 'spool' || G.view === 'core')) { await S(30); if (G.cur === f) return; } /* 主阀里只剩一件事时会自己推近 */ if (!o.hard || f.view === 'spool' || typeof f.view === 'number' && f.label.startsWith(['配电舱', '气舱', '推进舱', '泵舱', '载人球'][f.view])) { await tap(() => G.call(f)); if (G.cur !== f) await S(20); return; } if (G.view !== f.view || G.cur) await tap(() => G.go(f.view)); await S(30); await tap(() => { const s = scr(f.a()); G.down(s.x + er(30), s.y + er(30)); G.up(); }); };
  try { let g = 0; while (live() && g++ < 9000) {
    const L = G.open_(); if (!L.length || (G.view === 'spool' && !L.some(f => f.view === 'spool'))) { await S(4); continue; }
    if (o.eye && G.gauge >= 1 && !(G.xT > 0) && G.view !== 'spool' && L.filter(f => f.fx).length > 1) { await tap(() => G.focus()); planned = G.now; L.forEach(f => seen.add(f)); await S(Math.round(50 / sk)); }
    // 封舱：某个舱快保不住了，而且里面还有两处以上没堵
    const lost = [0, 1, 2, 3].find(k => !G.sim.sealed[k] && (seal === 'always' ? G.stage && G.victim === k && G.faults.filter(f => f.k === k && !f.done).length >= 2 : seal === 'auto' && G.lost(k) && G.sim.lv[k] > .42 && G.faults.filter(f => f.k === k && !f.done).length >= 2 && k !== 3));
    if (lost != null) { const w = G.wheels[lost]; await pick(0); if (G.view !== lost || G.cur && G.cur !== w) await tap(() => G.go(lost)); await S(30); await tap(() => { const s = scr(w.a()); G.down(s.x, s.y); G.up(); }); await S(10); await circle(1, () => !G.sim.sealed[lost]); await S(30); continue; }
    const f = G.view === 'spool' ? L.find(f => f.view === 'spool') : L.sort((a, b) => pr(b) - pr(a))[0], n = name(f), dir = n === 'Flood' || f.out && n === 'Bolt' ? -1 : 1;
    if (f.view !== 'spool') { await diag(f); if (f.done || !live()) continue; } else { let w = 0; while (G.ct < 1 && w++ < 200) await S(); }
    if (o.hard && !G.fits(f) || G.tool !== f.need() && G.cur === f) { if (G.cur !== f) G.cur && !G.endT ? await tap(() => G.go(G.view)) : 0; await pick(f.need()); } await near(f); if (f.done || G.locked(f) || !live()) continue; if (G.tool !== f.need()) await pick(f.need()); await S(10); if (grip.t !== f) { await S(4); continue; }
    const m = grip.mode, same = () => name(G.cur || {}) === n && !!grip.t;
    if (m === 'turn') await circle(dir, () => same() && !(G.cur.p >= 1 && G.cur.done)); else if (m === 'trace') await trace(f); else if (m === 'tap') await beat(f); else if (m === 'hold') { const a = n === 'Bearing' ? .78 + er(.09) : 0; await hold(() => f.done || grip.t !== f || (a ? f.p >= a : f.ft > 0)); }
    else { const st = f.st; await drag(way(f), n === 'Main' || n === 'Cover' ? 150 : 128); if (f.st !== st) await S(18); }
    await S(2);
  } } catch (x) { if (x !== 'stop') { window.JH_HOLD = false; throw x; } }
  if (G.state === 'win' && !o.hold) for (let i = 0; i < 400; i++) frame(dt, false); frame(dt); if (!o.hold) window.JH_HOLD = false;
  return { end: G.state === 'play' ? G.over ? 'dead:' + G.why : 'stop' : 'win', time: +G.time.toFixed(0), d: Math.round(G.sim.d), low: Math.round(G.low), o2: Math.round(G.sim.o2 * 100), sealed: G.sim.sealed.map((v, k) => v ? k : '').join(''), rank: G.res && G.state !== 'play' ? G.res.rank : null, used: G.used, taps, views, peak, tally: G.tally.join('/'), left: G.open_().map(name).join(), log: log.join(' ') };
};
// 一批：每种设置跑 n 场，给出通关率和余量
window.bots = async (sets, n = 6) => { const out = []; for (const s of sets) { const R = []; for (let i = 0; i < n; i++) R.push(await bot(s)); const w = R.filter(r => r.end === 'win'); out.push({ set: JSON.stringify(s), win: `${w.length}/${n}`, time: Math.round(R.reduce((a, r) => a + r.time, 0) / n), taps: Math.round(R.reduce((a, r) => a + r.taps, 0) / n), views: Math.round(R.reduce((a, r) => a + r.views, 0) / n), peak: R.map(r => r.peak).join(','), low: R.map(r => r.low).join(','), o2: R.map(r => r.o2).join(','), sealed: R.map(r => r.sealed || '-').join(','), rank: R.map(r => r.rank || r.end).join(','), left: R.filter(r => r.end !== 'win').map(r => r.time + ':' + r.left).join(' | ') }); } return out; };
// 摆一个静止的画面看效果：still('all'|0–4|'core'|'spool', { lv:[…], f:G=>{…}, n:帧数, dark:1 })
window.still = (view, o = {}) => {
  const G = JH.G; window.JH_BOT = 1; window.JH_HOLD = true; if (G.state !== 'play' || o.fresh) { G.start(!!o.hard); G.run = (function* () { yield 1e9; })(); G.wait = null; } G.faults.forEach(f => f.gone && f.gone()); G.faults = []; G.boat.reset(); G.main = !!o.main; G.core = !!o.main; if (o.f) o.f(G); G.go(view, .01); const n = o.n || 100;
  for (let i = 0; i < n; i++) { if (o.lv) G.sim.lv = o.lv.slice(); if (o.dark) G.e.fuse = 1; if (o.each) o.each(G, i); G.sayT = 0; JH.frame(1 / 60, i > n - 50); } return G.faults.length;
};
