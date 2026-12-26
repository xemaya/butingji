/* 密码破译机自动试玩：按人的速度操作整场，走的是 js/hud.js 的点按规则。只在本地用，不发布。
   await bot({ skill:1, hard:false, think:秒, gear:'fast'|'slow'|'smart'|'late', stop:秒, until:G=>bool, hold:1 })
   skill 手速；think 每处新故障要想多久（前后浮动四成），同一处的下一步只想三分之一
   gear 四种打法：fast 一直快转，slow 一直慢转，smart 看着头像和小图换，late 头像红了一秒多才想起来换。只有一只手：手上的活放下才点得了
   hunt 拿探针找：sweep 一头滑到另一头，在屏里看见坏的就停住（默认），wander 没有经验的人乱滑乱停，不看屏里
   raw 真：粘住的触点不冻，直接硬敲    fog 假：烟盖住了也不吸，照样去修
   shot 续命针怎么打：smart 坏处堆起来或者快烧掉时打（默认），early 一开场就打光，none 一直不打
   first 当成第一次玩（有来电、试键、教点工具、递零件）    side 1 右手 -1 左手
   real 1 按真实时间一帧一帧放，看节奏用
   tap 每点一下多少秒（默认 0.6）。换工具、点坏处、拿零件、换档都点一下 */
window.JH_BOT = true;
window.bot = async (o = {}) => {
  const { G, frame, UI, grip } = window.JH, { way, shots } = await import('/js/chain.js'), { PUMP } = await import('/js/cipher/bite.js'), { IW, PU, XR } = await import('/js/cipher/tools.js'), hud = G.hud, sk = o.skill || 1, q2 = Math.sqrt(sk), dt = 1 / 60, tau = Math.PI * 2, gear = o.gear || 'smart', TAP = o.tap ?? .6, T2 = UI.told; window.JH_HOLD = true; UI.told = o.first ? {} : { open: 1, gear: 1, mesh: 1, fix: 1, part: 1, fog: 1, shot: 1, jolt: 1 }; UI.best = 0; if (!o.resume) UI.go(!!o.hard);
  const H = { by: {}, miss: 0, wipes: 0, thick: 0, use: [0, 0, 0, 0, 0, 0], jolt: 0 }, log = [], live = () => G.state === 'play', name = f => f.constructor.name, made = {}, was = new Set(), st0 = new Map(), scr = v => G.scr(v), need = f => o.raw && f.hs === 0 && !f.st ? IW : [].concat(f.need())[0]; const t0r = performance.now(); let rf = 0, tk = 0, taps = 0, peak = 0, early = 0, flips = 0, slowT = 0, hotT = 0, idle = 0, mark = {};
  const S = async (n = 1) => { for (let i = 0; i < n && live(); i++) {
    const h0 = G.hop; frame(dt, !!(o.draw || o.real)); if (!o.draw && !o.real && tk % 6 === 0) UI.frame(dt * 6); if (G.hop && G.hop !== h0) H.jolt++; for (const f of G.faults) if (!was.has(f)) { was.add(f); made[name(f)] = (made[name(f)] || 0) + 1; st0.set(f, 0); } for (const f of was) { while ((st0.get(f) || 0) < (f.done ? f.steps.length : f.st)) { const k = st0.get(f); H.use[f.steps[k].k]++; st0.set(f, k + 1); } }
    const k = G.open_().length; peak = Math.max(peak, k); if (G.time < 28) early = Math.max(early, k); if (!k) idle += dt; if (G.sim.h > .8) hotT += dt; if (G.sim.slow) slowT += dt; if (G.scan) { const n = name(G.scan), x = G.scan.x; H.by[n] = (H.by[n] || 0) + dt; if (x.miss > (x.mi || 0)) { x.mi = x.miss; H.miss++; } } if (G.fog.any && G.open_().some(f => G.fog.of(f) > .55)) H.thick += dt; const L = G.sim.half * 10 + G.sim.got; if (!mark[L]) mark[L] = Math.round(G.time);
    if (o.each) o.each(G); if (o.stop && G.time > o.stop) throw 'stop'; if (o.until && o.until(G)) throw 'stop'; if (o.real) { const w = t0r + ++rf * 1000 / 60 - performance.now(); if (w > -400) await new Promise(r => requestAnimationFrame(r)); if (w > 8) await new Promise(r => setTimeout(r, w - 8)); } if (++tk % 600 === 0) await new Promise(r => setTimeout(r)); if (tk % 600 === 0) log.push(`${Math.round(G.time)}:${G.sim.lit}/${Math.round(G.sim.t)}/${Math.round(G.sim.h * 100)}${G.sim.slow ? '-' : ''}${G.open_().map(f => name(f).slice(0, 2) + f.st).join('')}`); } };
  const er = (a = 9) => (Math.random() - .5) * a / sk, sec = t => S(Math.round(t * 60)), seen = new Map(), tap = async f => { await sec(TAP); taps++; f(); };
  const diag = async f => { if (seen.get(f) === f.st) return; const k = seen.has(f) ? .35 : 1; seen.set(f, f.st); let n = Math.round(60 * (o.think || 0) * k * (.6 + Math.random() * .8)); while (n > 0 && live()) { await S(6); n -= 6; await pal(); } }; // 想的时候也看得见头像红了
  const side = o.side || 1, pad = () => ({ x: G.w * (side > 0 ? .86 : .14), y: G.h * .62 }), at = p => { hud.down(p.x, p.y); hud.up(); }, pick = async k => { if (G.tool !== k) await tap(() => hud.pick(k)); }, hit = async f => tap(() => { const s = scr(f.a()); at({ x: s.x + er(22), y: s.y + er(22) }); }), until = async (f, t) => { for (let i = 0; i < t * 60 && live() && !f(); i++) await S(); };
  // 换档：只在手上没活、或者一段手势做完的空当里点。看得见的只有头像那一圈、小图上太阳追到哪、手上是不是鼓上的活
  let red = 0; const pal = async () => {
    if (hud.one) { await sec(.75 * TAP + .4); if (hud.one) hud.tapPal(); return true; }
    const m = G.sim, L = hud.les; if (L) { if (!hud.held || L.st === 1) { await sec(TAP + .5); hud.hold(!hud.held); } await S(4); return true; } if (!live() || G.dark || G.shy || G.locked || m.trip > 0 || m.open) return false;
    const h = m.h, cur = !!hud.held, F = G.open_(), stop = F.some(f => f.stop), drum = F.some(f => f.drum && !f.blind && f.steps.length - f.st > 0), lead = G.lead; red = h > .80 ? red || G.now : 0; let to = cur;
    if (gear === 'fast') to = false; else if (gear === 'slow') to = true; else if (gear === 'late') to = cur ? h > .5 : !!red && G.now - red > 1.2;
    else if (stop) to = cur; else to = cur ? h > .42 && !(lead < .25 && h < .66) || drum && lead > .9 && h > .16 : h > .78 || drum && lead > 1.1 && h > .34 || F.length > 1 && drum && lead > .6 && h > .5;
    if (to === cur) return false; await tap(() => { }); if (!live() || G.shy || G.locked || m.trip > 0 || m.open) return false; hud.hold(to); flips++; red = 0; await S(2); return true;
  };
  // 咬住以后手都在一侧拇指底下动，不碰零件
  const circle = async (dir, on) => { const c = pad(), r = 36; let a = -1, g = 0; hud.down(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r); while (live() && on() && g++ < 1500) { a += dir * dt * tau * 1.6 * q2; hud.move(c.x + Math.cos(a) * r + er(5), c.y + Math.sin(a) * r + er(5)); await S(); } hud.up(); };
  const drag = async (a, l, v = 420) => { const c = pad(), n = Math.ceil(l / (v * q2) / dt), x = c.x - Math.cos(a) * l / 2, y = c.y - Math.sin(a) * l / 2; hud.down(x, y); for (let i = 1; i <= n && live(); i++) { hud.move(x + Math.cos(a) * l * i / n + er(4), y + Math.sin(a) * l * i / n + er(4)); await S(); } hud.up(); };
  const hold = async end => { const c = pad(); hud.down(c.x, c.y); let g = 0; while (live() && !end() && g++ < 700) await S(); hud.up(); };
  const trace = async (f, on) => { let { x, y } = pad(), g = 0; hud.down(x, y); while (live() && on() && g++ < 1200) { const s = scr(f.at(Math.floor(f.i) + 10)), dx = s.x - G.vp.x, dy = s.y - G.vp.y, m = Math.hypot(dx, dy) || 1, k = Math.min(1, 125 * q2 * dt / m); x += dx * k + er(1.6); y += dy * k + er(1.6); hud.move(x, y); await S(); } hud.up(); };
  // 拿探针找。看见的只有屏里有没有坏的（look.see），不看答案
  const hunt = async () => {
    await sec((o.think || 0) * (.6 + Math.random() * .8)); if (G.cur) { await tap(() => G.host.loose(false)); await S(20); } await pick(XR); await until(() => !G.scan || G.scan.x.on && G.ct >= 1, 2); const s = () => G.scan && G.scan.x.on ? G.scan.x.look : null; let l = s(); if (!l) { if (G.scan && G.tool === XR) G.go(G.scan.view); await S(30); return; }
    const mix = (a, b, k) => a + (b - a) * k, P = u => { const q = s() || l; return { x: mix(q.a.x, q.b.x, u) - q.ox, y: mix(q.a.y, q.b.y, u) - q.oy + (q.kind === 'up' ? 0 : 6) }; }, to = async (p, v, f) => { while (live() && s()) { const q = hud.p, dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy), k = Math.min(1, v * dt / (d || 1)); hud.move(q.x + dx * k, q.y + dy * k); await S(); f && f(); if (d < 3) break; } };
    if (o.hunt === 'wander') { const a = P(Math.random()); hud.down(a.x, a.y); while (live() && s()) { const b = P(-.1 + Math.random() * 1.2); await to({ x: b.x + er(120), y: b.y + er(120) }, 90 + Math.random() * 420); let n = Math.random() < .45 ? 6 + Math.random() * 90 : 0; while (n-- > 0 && s()) { hud.move(hud.p.x + er(3), hud.p.y + er(3)); await S(); } if (Math.random() < .15 && s()) { hud.up(); await sec(.3 + Math.random()); const c = P(Math.random()); if (s()) hud.down(c.x, c.y); } } hud.up(); return; }
    let e = 1; { const a = P(-.02); hud.down(a.x, a.y); } await sec(.3 / sk);
    while (live() && s()) { let c = null, t = 0; await to(P(e ? 1.02 : -.02), 170 * q2, () => { const q = s(); if (q && q.see) c = { ...q.see }; if (c) t += dt; if (t > .24 / sk) throw 0; }).catch(x => { if (x) throw x; }); if (!s()) break; if (!c) { e = 1 - e; continue; } // 一头滑到另一头，看见不对的那个，愣一下，再挪回去停住
      const q = s(); await sec(.12 / sk); await to(q.kind === 'up' ? { x: hud.p.x, y: c.y - q.oy + er(12) } : { x: c.x - q.ox + er(16), y: hud.p.y }, 260 * q2); let w = 0; while (live() && s() && !s().deaf && w++ < 100) { hud.move(hud.p.x + er(2), hud.p.y + er(2)); await S(); } if (s() && s().deaf) await until(() => !s() || !s().deaf, 2); } hud.up();
  };
  // 烟盖住了：拿气压枪，在一边往回一拉
  const wipe = async f => { await pick(PU); await sec(.25); let n = 0; while (live() && G.airy && G.fog.of(f) > .2 && n++ < 3) { await drag(PUMP, 150); await sec(.3); H.wipes++; } };
  // 续命针：换气压枪，点铜油杯，往前一推
  const shot = async () => {
    const m = G.sim, n = G.open_().length, how = o.shot || 'smart'; if (how === 'none' || !shots.aid || m.still > 0 || G.close || grip.t && grip.v || G.dark || G.shy || m.hold || G.open_().some(f => f.stop)) return false; if (how === 'smart' && !(m.h > .92 && !m.slow || n >= 3 || n >= 2 && G.lead < .1 || m.open && m.base < 3)) return false;
    if (G.cur) { await tap(() => G.host.loose(false)); await until(() => G.host.ready() && !G.cur, 1.5); } await pick(PU); await until(() => G.host.ready(), 1); if (G.airy) { await drag(PUMP, 150); await sec(.3); } const a = shots.aid; if (!a || G.close) return false; await hit(a); await S(14); let g = 0; while (live() && !a.done && grip.t === a && g++ < 4) { await drag(way(a), 150); await S(4); } await S(14); return true;
  };
  const TOP = { Plug: 9, Lamp: 9, Clutch: 9, Relay: 7.6, Motor: 7.8, Bar: 7.4, Leak: 7.2, Slip: 7, Screw: 6.5, Skew: 6.4, Squeal: 6.3, Brush: 6.2 }, pr = f => (TOP[name(f)] || 3) + (f.touched ? 1 : 0) + (f === G.cur ? 6 : 0); // 凭看见的样子排先后；手上这处先修完
  try { let g = 0; while (live() && g++ < 9000) {
    if (hud.calling) { await S(o.talk ? 6 : 1); if (!o.talk) { await S(40); hud.endCall(true); } continue; } if (await pal()) continue; if (G.dark) { await S(4); continue; } if (G.scan && !G.open_().some(f => f.stop)) { if (G.scan.t < .6) await S(4); else await hunt(); continue; }
    if (G.close && !G.cur && G.scan) G.go('all'); const L = G.open_().filter(f => f.view === G.view && !(f.mute > 1.2)); if (!L.length || G.end > 0) { await S(4); continue; } if (await shot()) continue;
    const f = L.sort((a, b) => pr(b) - pr(a))[0], n = name(f), st = f.st; await diag(f); if (f.done || !live() || G.dark || hud.calling || hud.les) continue; if (await pal()) continue; if (f.st !== st) continue;
    if (n === 'Clutch' && !f.st && gear === 'smart' && G.sim.h > .5 && f.t < 9) { if (!hud.held && !G.locked) { await tap(() => { }); hud.hold(true); flips++; } await S(10); continue; } // 先退退热再拆
    if (o.fog !== false && G.fog.of(f) > .55 && !(grip.t === f && f.p > 0)) { await wipe(f); if (await pal() || f.done) continue; }
    if (!(grip.t === f && G.fits(f))) { await pick(need(f)); if (f.want && G.got !== f.want) { await until(() => hud.pt && hud.pt.t === f || G.cur !== null && G.cur !== f, 1); if (hud.pt && hud.pt.t !== f) { await hit(f); await S(20); } await tap(() => hud.grab()); await S(3); } let w = 0; while (live() && !G.host.ready() && w++ < 90) await S(); if (f.done || !live()) continue; await hit(f); await S(12); } if (f.done || !live()) continue; if (grip.t !== f) { await S(4); continue; }
    const m = grip.mode, same = () => !f.done && grip.t === f && f.st === st;
    if (m === 'tap') { let c = 0; while (live() && same()) { at(pad()); await sec(.24 / sk); if (++c % 6 === 0 && await pal()) break; } } else if (m === 'turn') await circle(f.s.dir || 1, same); else if (m === 'trace') await trace(f, same); else if (m === 'hold') await hold(() => !same());
    else await drag(way(f), m === 'pump' ? 150 : 140, 420); await S(2);
  } } catch (x) { if (x !== 'stop') { window.JH_HOLD = false; throw x; } }
  const end = G.state === 'play' ? 'stop' : G.state; if (end !== 'stop' && !o.hold) for (let i = 0; i < 700; i++) { if (hud.calling && i % 60 === 59) hud.endCall(true); frame(dt, false); } frame(dt); if (!o.hold) window.JH_HOLD = false; UI.told = T2;
  return { end, time: +G.time.toFixed(0), real: Math.round(tk / 60), synced: G.synced, lifts: G.sim.lifts, t: Math.round(G.sim.t), low: +G.low.toFixed(1), rank: G.res && end === 'win' ? G.res.rank : 'x', trips: G.sim.trips, flips, slow: +slowT.toFixed(0), hot: +hotT.toFixed(0), taps, peak, early, idle: +idle.toFixed(0), n: was.size, row: +(H.by.Tooth || 0).toFixed(1), wire: +(H.by.Cut || 0).toFixed(1), miss: H.miss, wipes: H.wipes, thick: +H.thick.toFixed(1), shots: 2 - shots.n, jolt: H.jolt, lit: G.sim.lit, use: H.use, tally: G.tally.slice(1).join('/'), left: G.open_().map(name).join(), made, mark, log: log.join(' ') };
};
// 一批：每种设置跑 n 场，给出通关率和余量
window.bots = async (sets, n = 6) => { const out = []; for (const s of sets) { const R = []; for (let i = 0; i < n; i++) R.push(await bot(s)); const av = k => +(R.reduce((a, r) => a + r[k], 0) / n).toFixed(1), sum = f => R.reduce((a, r) => { const o = f(r); for (const k in o) a[k] = +((a[k] || 0) + o[k] / n).toFixed(1); return a; }, {}); out.push({ set: JSON.stringify(s), win: R.filter(r => r.end === 'win').length, n, ...Object.fromEntries(['time', 'real', 't', 'low', 'trips', 'flips', 'slow', 'hot', 'taps', 'idle', 'wipes', 'thick', 'shots', 'jolt', 'row', 'wire', 'miss'].map(k => [k, av(k)])), faults: av('n'), peak: Math.max(...R.map(r => r.peak)), early: Math.max(...R.map(r => r.early)), ts: R.map(r => r.end === 'win' ? r.t : 'x' + r.lit), rank: R.map(r => r.rank).join(''), use: sum(r => r.use), made: sum(r => r.made), mark: sum(r => r.mark), left: R.filter(r => r.end !== 'win').map(r => r.time + ':' + r.left).join(' | '), log: R[0].log }); } return out; };
// 摆一个静止的画面看效果：still({ f:G=>{…}, n:帧数, h:离合多热, open:1 })
window.still = (o = {}) => {
  const G = JH.G; window.JH_BOT = 1; window.JH_HOLD = true; G.hud.endCall(true); JH.UI.told = { open: 1, gear: 1, mesh: 1, fix: 1, part: 1, fog: 1, shot: 1, jolt: 1 }; G.start(!!o.hard); G.run = (function* () { for (;;) yield 1; })(); G.wait = null; G.hush = true; if (o.f) o.f(G); const n = o.n || 100;
  for (let i = 0; i < n; i++) { if (o.h) G.sim.h = o.h; if (o.each) o.each(G, i); JH.frame(1 / 60, i > n - 50); } return G.faults.length;
};

// 回归：电机位置连续 8 秒不能放，长于支线故障的 5 秒超时。
// 在浏览器独立测试环境中运行 await motorCase()。不填灯、不代修，结束时还原距离判断。
window.motorCase = async (delay = 8) => {
  const G = window.JH.G, distance = G.apart;
  let t = null, blocked = 0, empty = 0;
  G.apart = function (f) {
    if (f.constructor.name === 'Motor') {
      t ??= this.time;
      if (this.time - t < delay) { blocked++; return 0; }
    }
    return distance.call(this, f);
  };
  try {
    const r = await window.bot({ gear: 'smart', think: 1.2, each: g => { if (g.sim.lit === 7 && !g.open_().length) empty++; } });
    return { ...r, blocked, idleSeven: +(empty / 60).toFixed(1), passed: !!blocked && !!r.made.Motor && r.lit === 8 && r.end === 'win' };
  } finally { G.apart = distance; }
};
