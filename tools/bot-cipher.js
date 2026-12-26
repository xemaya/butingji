/* 密码破译机自动试玩：按人的速度操作整场，走的是 js/hud.js 的点按规则。只在本地用，不发布。
   await bot({ way:'smart'|'never'|'always', skill:1, hard:false, eye:0|1, think:秒, stop:秒, until:G=>bool, side:1|-1, first:1, hold:1 })
   way 停不停：never 从不停；always 一咬住就停；smart 这排已经转满或需要长按时请林姐拉住，其他时候借势追拍
   skill 手速，think 每处新故障要琢磨多久（用“看穿”就不用想），eye 攒满就用“看穿”，照它排的次序来；它说别停就不停，说停也先看一眼圈过没过半
   first 当成第一次玩（会多几句教学）。tap 每点一下多少秒（默认 0.6） */
window.JH_BOT = true;
window.bot = async (o = {}) => {
  const { G, frame, UI, grip } = window.JH, { DANGER } = await import('/js/cipher/faults.js'), { TUNE } = await import('/js/cipher/sim.js'), hud = G.hud, sk = o.skill || 1, q2 = Math.sqrt(sk), dt = 1 / 60, tau = Math.PI * 2, way = o.way || 'smart', TAP = o.tap ?? .6; window.JH_HOLD = true;
  UI.told = o.first ? {} : { call: true, brake: true, clue: true, end: true }; UI.played = !o.first; UI.taught = !o.first; UI.best = 0; if (!o.resume) UI.go(!!o.hard); let tk = 0, taps = 0, peak = 0, early = 0; const log = [], live = () => G.state === 'play', busy = {}, kinds = {};
  const S = async (n = 1) => { for (let i = 0; i < n && live(); i++) { frame(dt, !!o.draw);
      if (hud.calling) hud.endCall(true);
      if (hud.les) {
        if (!hud.held) { hud.pal(G.act(), false); hud.hold(true); }
        hud.pal(G.act(), false);
        if (hud.les?.st) { hud.hold(false); hud.pal(G.act(), false); }
      } const k = G.open_().length; peak = Math.max(peak, k); if (G.time < 30) early = Math.max(early, k); if (o.each) o.each(G); if (o.stop && G.time > o.stop) throw 'stop'; if (o.until && o.until(G)) throw 'stop'; if (++tk % 600 === 0) await new Promise(r => setTimeout(r)); if (tk % 900 === 0) log.push(`${Math.round(G.time)}:${G.sim.lamps}/${Math.round(G.sim.t)}${G.open_().map(f => f.kind.slice(0, 2)).join('')}`); } };
  const er = (a = 9) => (Math.random() - .5) * a / sk, sec = t => S(Math.round(t * 60)), seen = new Set(), tap = async (f, t = TAP) => { await sec(t); taps++; f(); };
  const diag = async f => { if (seen.has(f)) return; seen.add(f); await sec((o.think || 0) * (.6 + Math.random() * .8) * (f.boss ? .3 : 1)); };
  const side = o.side || 1, pad = () => ({ x: G.w * (side > 0 ? .86 : .14), y: G.h * .62 }), at = p => { hud.down(p.x, p.y); hud.up(); }, pick = async k => { if (G.tool !== k) await tap(() => hud.pick(k)); }, hit = f => tap(() => { const s = G.scr(f.mid ? f.mid() : f.a()); at({ x: s.x + er(18), y: s.y + er(18) }); });
  // 停不停
  const halt = async () => { await tap(() => { if (G.act()) G.host.act(true); }, TAP * .8); }, want = f => { if (!f.run || f.done || grip.t !== f || !G.act() || way === 'never') return false; if (way === 'always') return true; const s = G.sim, k = s.phi(f.r), left = 1 - f.p; if (s.full(f.r)) return left > .3; if (tips.has(f) && tips.get(f) !== 'stop') return false; return (f.by === 'fill' || f.by === 'tap' && (sk < .8 || f.r === 2) || f.sl) && left > .25; }, tips = new Map();
  // 不停的时候躲着凸块：看着红弧转过来，手停一下。手慢的人更容易没躲开
  let kid = -1, skip = false; const duck = f => { if (!f.run || f.by === 'tap') return false; const l = f.late(), id = Math.round(G.lug[f.r] - f.phase()); if (id !== kid) { kid = id; skip = Math.random() < .10 / sk; } return !skip && Math.abs(l) < DANGER / 2 + .09; };
  const mid = async f => { if (want(f)) { hud.up(); await halt(); return true; } return false; };
  // 咬住以后手都在一侧拇指底下动，不碰零件
  const circle = async (f, on) => { const c = pad(), r = 36, d = f.way; let a = -1, g = 0; hud.down(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r); while (live() && on() && g++ < 1800) { if (way === 'smart' && g % 12 === 0 && await mid(f)) break; if (!duck(f)) { a += d * dt * tau * 1.6 * q2; hud.move(c.x + Math.cos(a) * r + er(5), c.y + Math.sin(a) * r + er(5)); } await S(); } hud.up(); };
  const drag = async (f, l = 132, v = 420) => { const n = Math.ceil(l / (v * q2) / dt), T = n * dt; let g = 0; while (live() && f.run && !f.done && g++ < 400) { const x = f.late(), P = 1 / Math.max(.05, G.lugv[f.r]), to = x < 0 ? -x : P - x; if (Math.abs(x) > DANGER / 2 && to > T + DANGER / 2 + .08 || Math.random() < .002) break; await S(); } const a = f.way, c = pad(), x = c.x - Math.cos(a) * l / 2, y = c.y - Math.sin(a) * l / 2, st = f.st; hud.down(x, y); for (let i = 1; i <= n && live() && f.st === st && !f.done; i++) { hud.move(x + Math.cos(a) * l * i / n + er(4), y + Math.sin(a) * l * i / n + er(4)); await S(); } hud.up(); await S(8); };
  const press = async (f, end) => { const c = pad(); let g = 0; while (live() && duck(f) && g++ < 90) await S(); hud.down(c.x, c.y); g = 0; while (live() && !end() && !duck(f) && g++ < 700) await S(); hud.up(); };
  const trace = async f => { let { x, y } = pad(), g = 0; hud.down(x, y); while (live() && !f.done && grip.t === f && g++ < 1200) { const s = G.scr(f.at(Math.floor(f.i) + 10)), dx = s.x - G.vp.x, dy = s.y - G.vp.y, m = Math.hypot(dx, dy) || 1, k = Math.min(1, 125 * q2 * dt / m); x += dx * k + er(1.6); y += dy * k + er(1.6); hud.move(x, y); await S(); } hud.up(); };
  const beat = async f => { const c = pad(); if (f.kind === 'Skew' && !f.run) { await sec(.24 / q2); } else { const aim = (Math.random() - .5) * .20 / sk; let g = 0; while (live() && g++ < 400 && !(f.kind === 'Skew' && !f.run)) { const e = f.late(); if (e > aim - .012 && e < aim + .05) break; if (way === 'smart' && g % 12 === 0 && await mid(f)) return; await S(); } } hud.down(c.x, c.y); await S(4); hud.up(); await S(10); };
  // 先修哪处：标准有亮圈指着，照着修；严苛没有，凭看见的样子排，看穿以后照它的
  const TOP = { Plug: 10, Lamp: 9, Ring: 9, Plate: 9, Join: 9, Wire: 8, Hair: 7.6, Slip: 7.2, Leak: 6.4, Motor: 7, Relay: 6.6, Cup: 6.2, Skew: 6, Screw: 6 }; let planned = -99; const pr = f => (o.eye && !o.old && G.now < planned + 14 ? G.gain(f) * 10 : !G.hard ? (f === G.first() ? 9 : 1) : TOP[f.kind] || 3) + (f === G.cur ? 1e3 : 0);
  try { let g = 0; while (live() && g++ < 9000) {
    if (G.search) {
      G.host.sight(); await sec(1.15);
      const p = G.host.odd(); if (p) at(p);
      await sec(.62); continue;
    }
    const L = G.open_(); if (!L.length || G.leave) { await S(4); continue; }
    if (o.eye && G.gauge >= 1 && !(G.xT > 0) && !grip.t && L.length > 1 && !L.some(f => f.boss)) { await tap(() => G.host.sight()); planned = G.now; tips.clear(); L.forEach(f => { seen.add(f); tips.set(f, f.tip === '现在停' ? 'stop' : 'go'); }); await sec(.9 / sk); }
    const f = L.sort((a, b) => pr(b) - pr(a))[0], n = f.kind, st = f.st; kinds[n] = (kinds[n] || 0) + 1; await diag(f); if (f.done || !live()) continue;
    if (!(grip.t === f && G.tool === f.need())) { await pick(f.need()); let w = 0; while (live() && !G.host.ready() && w++ < 90) await S(); if (f.done || !live()) continue; await hit(f); await S(12); } if (f.done || !live()) continue; if (grip.t !== f) { await S(4); continue; }
    if (want(f)) { await halt(); await S(4); } if (f.done || grip.t !== f) continue;
    const m = grip.mode, same = () => grip.t === f && !f.done && f.st === st;
    if (m === 'turn') await circle(f, same); else if (m === 'trace') await trace(f); else if (m === 'tap') await beat(f); else if (m === 'drag') await drag(f);
    else { const a = f.by === 'fill' ? f.line + er(.09) : 9; await press(f, () => !same() || f.p >= a || way === 'smart' && f.by === 'fill' && f.p < .4 && want(f)); }
    await S(2);
  } } catch (x) { if (x !== 'stop') { window.JH_HOLD = false; throw x; } }
  const end = G.state === 'play' ? 'stop' : G.state; if (end !== 'stop' && !o.hold) for (let i = 0; i < 300; i++) { frame(dt, false); if (hud.calling) hud.endCall(true); } frame(dt); if (!o.hold) window.JH_HOLD = false;
  return { end, rings: +G.hasRing, clean: G.clean, pulse: G.boosted, waited: Math.round(G.sim.waited), time: +G.time.toFixed(0), t: Math.round(G.sim.t), lamps: G.sim.lamps, stops: G.sim.stops, lost: Math.round(G.sim.lost), knocks: G.knocks, slips: G.slips, rank: end === 'win' && G.res ? G.res.rank : null, used: G.used, taps, peak, early, tally: G.tally.join('/'), left: G.open_().map(f => f.kind).join(), log: log.join(' ') };
};
// 一批：每种设置跑 n 场，给出通关率和余量
window.bots = async (sets, n = 6) => { const out = []; for (const s of sets) { const R = []; for (let i = 0; i < n; i++) R.push(await bot(s)); const w = R.filter(r => r.end === 'win'), av = (k, Q = R) => Q.length ? +(Q.reduce((a, r) => a + r[k], 0) / Q.length).toFixed(1) : 0; out.push({ set: JSON.stringify(s), win: w.length, n, time: av('time'), t: w.map(r => r.t), lamps: R.filter(r => r.end !== 'win').map(r => r.lamps), stops: av('stops'), lost: av('lost'), knocks: av('knocks'), slips: av('slips'), used: av('used'), taps: av('taps'), peak: Math.max(...R.map(r => r.peak)), early: Math.max(...R.map(r => r.early)), rank: R.map(r => r.rank || 'x').join(''), log: R[0].log }); } return out; };
// 摆一个静止的画面看效果：still({ f:G=>{…}, n:帧数, t:剩几秒, q:[三排转到哪], hard, menu })
window.still = (o = {}) => {
  const G = JH.G; window.JH_BOT = true; window.JH_HOLD = true; if (o.menu) { G.menu(); for (let i = 0; i < (o.n || 90); i++) JH.frame(1 / 60, i > 80); return 0; } if (G.state !== 'play' || o.fresh) JH.UI.go(!!o.hard);
  G.run = (function* () { yield 1e9; })(); G.wait = null; G.free(); G.cur = null; G.body.reset(); G.faults = []; if (o.q) { G.sim.q = [...o.q]; G.lit = G.sim.lamps; } if (o.t) G.sim.t = o.t; G.hud.sayT = 0; if (o.f) o.f(G); const n = o.n || 100; for (let i = 0; i < n; i++) { if (o.t) G.sim.t = o.t; if (!o.say) G.hud.sayT = 0; if (o.each) o.each(G, i); JH.frame(1 / 60, i > n - 50); } return G.faults.length;
};
