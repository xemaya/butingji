/* V8 自动试玩：按人的速度操作整场，走的是 js/hud.js 的点按规则。只在本地用，不发布。
   await bot({ skill:1, hard:false, eye:0|1, think:秒, gas:'never'|'hot'|'smart', stop:秒, until:G=>bool, hold:1 })
   skill 手速，think 每处新故障要琢磨多久（用“看穿”就不用想），eye 攒满就用“看穿”并照它排的顺序修
   gas 怎么管油门：never 从不松油；hot 水温一高就松；smart 看着弯道松。松油按钮在咬着东西时看不见，三种都一样
   first 当成第一次玩（会多几句教学，头半分钟只坏一处）
   tap 每点一下多少秒（默认 0.6）。换工具点一下，坏处点一下，松油点一下 */
window.JH_BOT = true;
window.bot = async (o = {}) => {
  const { G, frame, UI } = window.JH, { grip, way } = await import('/js/v8/bite.js'), hud = G.hud, sk = o.skill || 1, q2 = Math.sqrt(sk), dt = 1 / 60, tau = Math.PI * 2, gas = o.gas || 'smart', TAP = o.tap ?? .6; window.JH_HOLD = true; UI.best = o.first ? {} : { n: { score: 1 }, h: { score: 1 } }; if (!o.resume) UI.go(!!o.hard); let tk = 0, taps = 0, peak = 0, hotT = 0, lifts = 0; const log = [], live = () => G.state === 'play' && !G.over, name = f => f.constructor.name, scr = v => G.scr(v);
  const S = async (n = 1) => { for (let i = 0; i < n && live(); i++) { frame(dt, !!o.draw); peak = Math.max(peak, G.open_().filter(f => f.fx).length); if (G.sim.T > .82) hotT += dt; if (o.each) o.each(G); if (o.stop && G.time > o.stop) throw 'stop'; if (o.until && o.until(G)) throw 'stop'; if (++tk % 600 === 0) await new Promise(r => setTimeout(r)); if (tk % 900 === 0) log.push(`${Math.round(G.time)}:${Math.round(G.sim.d)}/${Math.round(G.sim.T * 100)}${G.open_().map(name).map(n => n[0] + n[1]).join('')}`); } };
  const er = (a = 9) => (Math.random() - .5) * a / sk, sec = t => S(Math.round(t * 60)), seen = new Set(), tap = async f => { await sec(TAP); taps++; f(); };
  const diag = async f => { if (seen.has(f)) return; seen.add(f); await sec((o.think || 0) * (.6 + Math.random() * .8) * (/Nut|Cut|Shard/.test(name(f)) ? .3 : 1)); };
  const side = o.side || 1, pad = () => ({ x: G.w * (side > 0 ? .86 : .14), y: G.h * .62 }), at = p => { hud.down(p.x, p.y); hud.up(); }, pick = async k => { if (G.tool !== k) await tap(() => hud.pick(k)); }, hit = async f => tap(() => { const s = scr(f.a()); at({ x: s.x + er(22), y: s.y + er(22) }); });
  // 管油门：三种人。只有没咬着东西的时候按钮才在
  const pedal = async () => {
    const s = G.sim, b = G.gas(); if (b !== '松油' || grip.t || gas === 'never') return; const nx = s.next, T = s.T; const go = gas === 'hot' ? T > .76 : T > .62 && (nx < -1.6 || nx >= 0 && nx < 1.4) || T > .92 && nx > 2.5; if (go) { await tap(() => { if (G.gas() === '松油') { G.host.act(); lifts++; } }); }
  };
  // 咬住以后手都在一侧拇指底下动，不碰零件
  const circle = async (dir, on) => { const c = pad(), r = 36; let a = -1, g = 0; hud.down(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r); while (live() && on() && g++ < 1500) { a += dir * dt * tau * 1.6 * q2; hud.move(c.x + Math.cos(a) * r + er(5), c.y + Math.sin(a) * r + er(5)); await S(); } hud.up(); };
  const drag = async (a, l, v = 420) => { const c = pad(), n = Math.ceil(l / (v * q2) / dt), x = c.x - Math.cos(a) * l / 2, y = c.y - Math.sin(a) * l / 2; hud.down(x, y); for (let i = 1; i <= n && live(); i++) { hud.move(x + Math.cos(a) * l * i / n + er(4), y + Math.sin(a) * l * i / n + er(4)); await S(); } hud.up(); };
  const hold = async end => { const c = pad(); hud.down(c.x, c.y); let g = 0; while (live() && !end() && g++ < 700) await S(); hud.up(); };
  const trace = async f => { let { x, y } = pad(), g = 0; hud.down(x, y); while (live() && !f.done && grip.t === f && g++ < 1200) { const s = scr(f.at(Math.floor(f.i) + 10)), dx = s.x - G.vp.x, dy = s.y - G.vp.y, m = Math.hypot(dx, dy) || 1, k = Math.min(1, 125 * q2 * dt / m); x += dx * k + er(1.6); y += dy * k + er(1.6); hud.move(x, y); await S(); } hud.up(); };
  const beat = async f => { const aim = (Math.random() - .5) * .14 / sk, c = pad(); let g = 0; while (live() && g++ < 400) { const p = f.phase(), e = (p > .5 ? p - 1 : p) / Math.max(.2, G.mr * G.slow); if (e > aim - .012 && e < aim + .05) break; await S(); } hud.down(c.x, c.y); await S(4); hud.up(); await S(14); };
  const TOP = { Belt: 9, Rag: 8.5, Clamp: 7.5, Core: 7, Mud: 7.2, Spring: 7.4, Lead: 6.6, Timing: 6.8, Gasket: 6, Cap: 6.2, Chain: 6.4, Header: 5.5, Oil: 4 }; let planned = -99; const pr = f => ((o.eye && G.now < planned + 9) ? G.gain(f) * 10 : (TOP[name(f)] || 3)) + (f.touched ? 1 : 0) + (f === G.cur ? 2 : 0); // 不用看穿的人，凭看见的样子排
  try { let g = 0; while (live() && g++ < 9000) {
    await pedal(); const L = G.open_().filter(f => f.view === G.view); if (!L.length || G.endT > 0 || G.view === 'head' && G.ct < 1) { await S(4); continue; }
    if (o.eye && G.gauge >= 1 && !(G.xT > 0) && G.view !== 'head' && L.filter(f => f.fx).length > 1) { await tap(() => G.focus()); planned = G.now; L.forEach(f => seen.add(f)); await S(Math.round(50 / sk)); }
    const f = L.sort((a, b) => pr(b) - pr(a))[0], n = name(f), dir = n === 'Nut' && f.out ? -1 : 1; await diag(f); if (f.done || !live()) continue; await pedal();
    if (!(grip.t === f && G.tool === f.need())) { await pick(f.need()); let w = 0; while (live() && !G.host.ready() && w++ < 90) await S(); if (f.done || !live()) continue; await hit(f); await S(12); } if (f.done || !live()) continue; if (grip.t !== f) { await S(4); continue; }
    const m = grip.mode, same = () => name(G.cur || {}) === n && !!grip.t;
    if (m === 'turn') await circle(dir, () => same() && !(G.cur.p >= 1 && G.cur.done)); else if (m === 'trace') await trace(f); else if (m === 'tap') await beat(f);
    else if (m === 'hold') { const a = f.need() === 4 ? .78 + er(.09) : 0, st = f.st; await hold(() => f.done || grip.t !== f || f.st !== st || (a ? f.p >= a : false)); }
    else { if (n === 'Shard') { let w = 0, r0 = 0; while (live() && w++ < 300) { const r = G.body.rise(f.k); if (f.free && r < r0 && r > .3 && w > 6) break; r0 = r; await S(); } await sec(.12 / sk); } await drag(way(f), n === 'Shard' ? 110 : 132, n === 'Shard' ? 480 : 420); if (n === 'Shard') await S(20); }
    await S(2);
  } } catch (x) { if (x !== 'stop') { window.JH_HOLD = false; throw x; } }
  if (G.state === 'win' && !o.hold) for (let i = 0; i < 400; i++) frame(dt, false); frame(dt); if (!o.hold) window.JH_HOLD = false;
  return { end: G.state === 'play' ? G.over ? 'dead' : 'stop' : 'win', time: +G.time.toFixed(0), d: Math.round(G.sim.d), low: Math.round(G.low), boils: G.sim.boils, lifts, hot: Math.round(hotT), rank: G.res && G.state !== 'play' ? G.res.rank : null, used: G.used, taps, peak, tally: G.tally.join('/'), left: G.open_().map(name).join(), log: log.join(' ') };
};
// 一批：每种设置跑 n 场，给出通关率和余量
window.bots = async (sets, n = 6) => { const out = []; for (const s of sets) { const R = []; for (let i = 0; i < n; i++) R.push(await bot(s)); const w = R.filter(r => r.end === 'win'), av = k => +(R.reduce((a, r) => a + r[k], 0) / n).toFixed(1); out.push({ set: JSON.stringify(s), win: w.length, n, time: av('time'), low: R.map(r => r.low), boils: av('boils'), lifts: av('lifts'), hot: av('hot'), taps: av('taps'), peak: Math.max(...R.map(r => r.peak)), rank: R.map(r => r.rank || 'x').join(''), left: R.filter(r => r.end !== 'win').map(r => r.time + ':' + r.left).join(' | ') }); } return out; };
// 摆一个静止的画面看效果：still('all'|'head'|'menu', { f:G=>{…}, n:帧数, T:水温, d:领先, open:1 })
window.still = (view, o = {}) => {
  const G = JH.G; window.JH_BOT = 1; window.JH_HOLD = true; if (G.state !== 'play' || o.fresh) JH.UI.go(!!o.hard); G.run = (function* () { yield 1e9; })(); G.wait = null; G.cancel(); G.faults.forEach(f => f.gone && f.gone()); G.faults = []; G.body.reset(); G.m.open = o.open || 0; if (o.f) o.f(G); if (view !== G.view || G.ct < 1) G.go(view, .01); const n = o.n || 100;
  for (let i = 0; i < n; i++) { if (o.T) G.sim.T = o.T; G.sim.d = o.d || 90; G.sayT = 0; if (o.each) o.each(G, i); JH.frame(1 / 60, i > n - 50); } return G.faults.length;
};
