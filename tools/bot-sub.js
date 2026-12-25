/* 深潜器自动试玩：按人的速度操作整场。只在本地用，不发布。
   await bot({ skill:1, hard:false, eye:0|1, think:秒, seal:'auto'|'never'|'always', stop:秒, until:G=>bool, hold:1 })
   skill 手速，think 每处新故障要琢磨多久（用“看穿”就不用想），eye 攒满就用“看穿”并照它排的顺序修 */
window.JH_BOT = true;
window.bot = async (o = {}) => {
  const { G, P, frame, V } = window.JH, sk = o.skill || 1, dt = 1 / 60, tau = Math.PI * 2, seal = o.seal || 'auto'; window.JH_HOLD = true; if (!o.resume) G.start(o.hard); G.ptr.touch = false; let tk = 0; const log = [], live = () => G.state === 'play' && !G.over, name = f => f.constructor.name, scr = v => G.scr(v);
  const S = async (n = 1) => { for (let i = 0; i < n && live(); i++) { frame(dt, false); if (o.stop && G.time > o.stop) throw 'stop'; if (o.until && o.until(G)) throw 'stop'; if (++tk % 240 === 0) await new Promise(r => setTimeout(r)); if (tk % 900 === 0) log.push(`${Math.round(G.time)}:${Math.round(G.sim.d)}/${Math.round(G.sim.o2 * 100)}/${G.sim.lv.map(v => Math.round(v * 100)).join(',')}`); } };
  const er = (a = 9) => (Math.random() - .5) * a / sk, think = () => S(Math.round(13 / sk)), seen = new Set(), diag = async f => { if (seen.has(f)) return; seen.add(f); await S(Math.round((o.think || 0) * 60 * (.6 + Math.random() * .8) * (/Bolt|Cover|Main|Flood|Cap|Crack|Seat|Pane/.test(name(f)) ? .3 : 1))); };
  const go = async (x, y, v = 1100) => { const x0 = G.ptr.x, y0 = G.ptr.y, n = Math.max(1, Math.ceil(Math.hypot(x - x0, y - y0) / (v * sk) / dt)); for (let i = 1; i <= n && live(); i++) { G.move(x0 + (x - x0) * i / n, y0 + (y - y0) * i / n); await S(); } }, at = async (f, v) => { let s = scr(f.a()); await go(s.x + er(), s.y + er(), v); s = scr(f.a()); G.move(s.x + er(), s.y + er()); return s; };
  const pick = async k => { if (G.tool !== k) { await S(Math.round(18 / sk)); G.pick(k); await S(5); } }, view = async v => { if (G.view === v) return; await think(); G.go(v); let g = 0; while (G.ct < 1 && live() && g++ < 200) await S(); };
  const TOP = { Valve: 9, Fuse: 8.5, Rift: 7, Bearing: 6.6, Cell: 6.5, Flange: 6, Can: 5.5, Chip: 5, Pane: 6 }, pr = f => ((o.eye && G.now < planned + 9) ? G.gain(f) * 10 : (TOP[name(f)] || 3)) + (f.view === G.view ? 1.2 : 0) + (f.touched ? 1 : 0) + (f.ft > 0 ? 6 : 0); let planned = -99;
  const wrench = async (f, dir, done) => { let s = scr(f.a()), a = 0; await go(s.x + 36, s.y); G.down(G.ptr.x, G.ptr.y); let g = 0; const st = f.st; while (live() && !done() && f.st === st && G.held === f && g++ < 900) { a += dir * dt * tau * 1.75 * Math.sqrt(sk); s = scr(f.a()); G.move(s.x + Math.cos(a) * 46 + er(6), s.y + Math.sin(a) * 46 + er(6)); await S(); } G.up(); };
  const spray = async (f, end) => { await at(f); G.down(G.ptr.x, G.ptr.y); let w = 0; while (live() && !f.done && !end() && w++ < 500) await S(); G.up(); };
  try { let g = 0; while (live() && g++ < 9000) {
    const L = G.open_(); if (!L.length || (G.view === 'spool' && !L.some(f => f.view === 'spool'))) { await S(4); continue; }
    if (o.eye && G.gauge >= 1 && !(G.xT > 0) && G.view !== 'spool' && L.filter(f => f.fx).length > 1) { G.focus(); planned = G.now; L.forEach(f => seen.add(f)); await S(Math.round(50 / sk)); }
    // 封舱：某个舱快保不住了，而且里面还有两处以上没堵
    const lost = [0, 1, 2, 3].find(k => !G.sim.sealed[k] && (seal === 'always' ? G.stage && G.victim === k && G.faults.filter(f => f.k === k && !f.done).length >= 2 : seal === 'auto' && G.lost(k) && G.sim.lv[k] > .42 && G.faults.filter(f => f.k === k && !f.done).length >= 2 && k !== 3));
    if (lost != null) { const w = G.wheels[lost]; await pick(0); if (G.view !== 'all' && G.view !== lost) await view(lost); let t = 0; while (live() && !G.sim.sealed[lost] && t++ < 4) await wrench(w, 1, () => G.sim.sealed[lost]); continue; }
    const f = G.view === 'spool' ? L.find(f => f.view === 'spool') : L.sort((a, b) => pr(b) - pr(a))[0], n = name(f);
    if (f.view !== 'spool') { await diag(f); if (f.done || !live()) continue; await view(f.view); } else { let w = 0; while (G.ct < 1 && w++ < 200) await S(); } await think(); if (f.done || G.locked(f)) continue; await pick(f.need()); if (f.done) continue;
    const dn = () => f.done;
    if (n === 'Flange' || n === 'Pane') await wrench(f, 1, dn); else if (n === 'Flood') await wrench(f, -1, dn); else if (n === 'Bolt') await wrench(f, f.out ? -1 : 1, dn);
    else if (n === 'Rift' && f.ft <= 0) await spray(f, () => f.ft > 0);
    else if (n === 'Rift' || n === 'Crack') { await at(f); G.down(G.ptr.x, G.ptr.y); let w = 0; while (live() && !f.done && G.held === f && w++ < 900) { const s = scr(f.at(Math.floor(f.i) + 9)), r = 5 / sk; G.move(s.x + Math.sin(w * .13) * r + er(4), s.y + Math.cos(w * .11) * r + er(4)); await S(); } G.up(); }
    else if (n === 'Cell') await spray(f, () => false);
    else if (n === 'Valve' || n === 'Seat') { await at(f); if (G.xT > 0) { G.down(G.ptr.x, G.ptr.y); G.up(); await S(2); } const rate = () => n === 'Valve' ? Math.max(.2, G.pr * G.slow) : 1 / 1.35; let w = 0; const aim = (Math.random() - .5) * .14 / sk; while (live() && w++ < 400) { const p = f.phase(), e = (p > .5 ? p - 1 : p) / rate(); if (e > aim - .012 && e < aim + .05) break; const s = scr(f.a()); G.move(s.x, s.y); await S(); } G.down(G.ptr.x, G.ptr.y); G.up(); await S(8); }
    else if (n === 'Fuse' || (n === 'Can' && f.st < 2)) { const s = await at(f), h = scr(f.hole()), st = f.st; G.down(G.ptr.x, G.ptr.y); if (st === 0) await go(s.x + 140, s.y - 70, 700); else await go(h.x, h.y, 700); G.up(); } else if (n === 'Can') await wrench(f, 1, dn);
    else if (n === 'Cover') { const s = await at(f); G.down(G.ptr.x, G.ptr.y); await go(s.x + (f.out ? -1 : 1) * scr(V(-1.65, 0, .55)).k * .95, s.y, 900); G.up(); }
    else if (n === 'Main') { const s = await at(f); G.down(G.ptr.x, G.ptr.y); await go(s.x, s.y + (f.off ? 1 : -1) * scr(f.a()).k * .56, 700); G.up(); }
    else if (n === 'Chip' || n === 'Cap') { const s = await at(f), c = n === 'Cap' ? { x: s.x - 1, y: s.y } : scr(f.c()), a = Math.atan2(s.y - c.y, s.x - c.x); G.down(G.ptr.x, G.ptr.y); await go(s.x + Math.cos(a) * 190, s.y + Math.sin(a) * 190, 800); G.up(); }
    else if (n === 'Bearing') { await at(f); G.down(G.ptr.x, G.ptr.y); let w = 0; while (live() && !f.done && G.held === f && w++ < 500) { const s = scr(f.a()); G.move(s.x + er(26), s.y + er(26)); await S(); } G.up(); }
    await S(2);
  } } catch (x) { if (x !== 'stop') { window.JH_HOLD = false; throw x; } }
  if (G.state === 'win' && !o.hold) for (let i = 0; i < 400; i++) frame(dt, false); frame(dt); if (!o.hold) window.JH_HOLD = false;
  return { end: G.state === 'play' ? G.over ? 'dead:' + G.why : 'stop' : 'win', time: +G.time.toFixed(0), d: Math.round(G.sim.d), low: Math.round(G.low), o2: Math.round(G.sim.o2 * 100), sealed: G.sim.sealed.map((v, k) => v ? k : '').join(''), rank: G.res && G.state !== 'play' ? G.res.rank : null, used: G.used, tally: G.tally.join('/'), left: G.open_().map(name).join(), log: log.join(' ') };
};
// 一批：每种设置跑 n 场，给出通关率和余量
window.bots = async (sets, n = 6) => { const out = []; for (const s of sets) { const R = []; for (let i = 0; i < n; i++) R.push(await bot(s)); const w = R.filter(r => r.end === 'win'); out.push({ set: JSON.stringify(s), win: `${w.length}/${n}`, time: Math.round(R.reduce((a, r) => a + r.time, 0) / n), low: R.map(r => r.low).join(','), o2: R.map(r => r.o2).join(','), sealed: R.map(r => r.sealed || '-').join(','), rank: R.map(r => r.rank || r.end).join(','), left: R.filter(r => r.end !== 'win').map(r => r.time + ':' + r.left).join(' | ') }); } return out; };
// 摆一个静止的画面看效果：still('all'|0–4|'core'|'spool', { lv:[…], f:G=>{…}, n:帧数, dark:1 })
window.still = (view, o = {}) => {
  const G = JH.G; window.JH_BOT = 1; window.JH_HOLD = true; if (G.state !== 'play' || o.fresh) { G.start(!!o.hard); G.run = (function* () { yield 1e9; })(); G.wait = null; } G.faults.forEach(f => f.gone && f.gone()); G.faults = []; G.boat.reset(); G.main = !!o.main; G.core = !!o.main; if (o.f) o.f(G); G.go(view, .01); const n = o.n || 100;
  for (let i = 0; i < n; i++) { if (o.lv) G.sim.lv = o.lv.slice(); if (o.dark) G.e.fuse = 1; if (o.each) o.each(G, i); G.sayT = 0; JH.frame(1 / 60, i > n - 50); } return G.faults.length;
};
