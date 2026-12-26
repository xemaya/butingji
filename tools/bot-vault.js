/* 金库门自动试玩：按人的速度操作整场，走的是 js/hud.js 的点按规则。只在本地用，不发布。
   await bot({ hand:'pulse'|'fast'|'slow'|'mid', fan:'smart'|'always'|'never', back:'auto'|'yes'|'no', skill:1, think:秒, eye:0|1, hard:false, stop:秒, until:G=>bool, hold:1 })
   hand  手有多急：fast 一直最快；slow 一直最慢；mid 一直平常；pulse 看着圈抖，抖得厉害就停一停，静下来再快
   fan   排风：always 一有按钮就开着不关；never 从不开；ring 和 smart 一样，但摇栓时总是关着；smart 手上活不重、门又静的时候开，要使劲就关
   back  玻璃片取下来以后：yes 装回去再摇；no 不装，慢慢摇；auto 气少于 30 秒就不装
   skill 手有多稳多准，think 每处新故障要琢磨多久（用“看穿”就不用想），eye 攒满就用“看穿”并照它排的顺序修
   每一场的手速和点按快慢都随机差一点，算作不同的人
   tap   每点一下多少秒（默认 0.6）。换工具点一下，坏处点一下；排风是另一只手按，不占时间 */
window.JH_BOT = true;
const HAND = { fast: 1.65, slow: .5, mid: 1, pulse: 1.45 }; // 是平常手速的几倍。平常：一秒一圈半，拖 420 像素，描线 150 像素
window.bot = async (o = {}) => {
  const { G, frame, UI } = window.JH, { grip } = await import('/js/vault/bite.js'), hud = G.hud, sk = o.skill || 1, nz = a => 1 + a * (Math.random() + Math.random() - 1), HV = nz(.18), q2 = Math.sqrt(sk), dt = 1 / 60, tau = Math.PI * 2, hand = o.hand || 'pulse', fan = o.fan || 'smart', TAP = (o.tap ?? .6) * nz(.3); window.JH_HOLD = true; if (!o.resume) {
    UI.told = o.first ? {} : { call: true, vent: true, clue: true, end: true };
    UI.go(!!o.hard);
  }
  let latch = 0, restT = 0, tk = 0, taps = 0, peak = 0, early = 0, eyes = 0, fanT = 0, planned = -99, rest = false, seenQ = 0, move = 0, still = 0, togT = 0, low = 1e9; const log = [], live = () => G.state === 'play', name = f => f.constructor.name, er = (a = 9) => (Math.random() - .5) * a / sk, seen = new Map();
  // 排风：另一只手按，和手上的活同时进行
  const wind = () => { const s = G.sim, a = G.act();
    if (!a || a.stuck || G.hud.les || fan === 'never') { if (s.fan && !G.hud.les) G.host.act(false); return; }
    if ((togT -= dt) > 0) return; const t = G.cur, by = t && t.by, q = G.tense(), calm = !t || by === 'fill' || by === 'tap' && !G.bare; const want = fan === 'always' ? true : !G.bare && !G.has('Vent') && !G.has('Fan') && (by === 'hold' ? false : calm || (fan === 'ring' ? !t.main : q < (s.fan ? .8 : .45))); if (want !== s.fan) { G.host.act(want); togT = 1.4; } };
  const S = async (n = 1) => { for (let i = 0; i < n && live(); i++) { wind(); frame(dt, !!o.draw);
      if (G.hud.calling) G.hud.endCall(true);
      if (G.hud.les) {
        if (!G.hud.held) { G.hud.pal(G.act(), false); G.hud.hold(true); }
        G.hud.pal(G.act(), false);
        if (G.hud.les?.st) { G.hud.hold(false); G.hud.pal(G.act(), false); }
      } seenQ += (G.tense() - seenQ) * Math.min(1, dt / .12); peak = Math.max(peak, G.open_().length); if (G.time < 30) early = Math.max(early, G.open_().length); low = Math.min(low, G.sim.air); if (G.sim.fan) fanT += dt; if (o.each) o.each(G); if (o.stop && G.time > o.stop) throw 'stop'; if (o.until && o.until(G)) throw 'stop'; if (++tk % 600 === 0) await new Promise(r => setTimeout(r)); if (tk % 900 === 0) log.push(`${Math.round(G.time)}:${Math.round(G.sim.air)}/${G.sim.out.toFixed(1)}${G.open_().map(name).map(n => n.slice(0, 2)).join('')}`); } };
  const sec = t => S(Math.round(t * 60)), tap = async f => { await sec(TAP); taps++; f(); }, pad = () => ({ x: G.w * ((o.side || 1) > 0 ? .86 : .14), y: G.h * .62 }), at = p => { hud.down(p.x, p.y); hud.up(); }, pick = async k => { if (G.tool !== k) await tap(() => hud.pick(k)); }, hit = async f => tap(() => { const s = G.scr(f.mid ? f.mid() : f.a()); at({ x: s.x + er(18), y: s.y + er(18) }); });
  const diag = async f => { if (seen.get(f) === 1) return; seen.set(f, 1); await sec((o.think || 0) * (.6 + Math.random() * .8) * (f.main ? .3 : 1)); };
  // 这一帧手动多快。看着震动的人：一根栓摇到“咔嗒”就歇一下，抖到七成多也停手，静到三成再动；眼睛比手慢一点，所以用 seenQ
  const pace = () => { const f = G.cur, main = f && f.main, k = Math.floor(G.sim.out + .06), up = main && k > latch, frac = main ? G.sim.out - k : 0; latch = k; if (hand !== 'pulse') { move += dt; return HAND[hand] * HV * (G.bare && hand !== 'fast' ? .7 : 1); }
    if (seenQ > (frac > .7 ? .86 : .72) - .06 * (1 / sk - 1) || up && seenQ > .42) { if (!rest) restT = 0; rest = true; } else if (seenQ < .30 || (restT += dt) > 1.3) rest = false; rest ? still += dt : move += dt; return rest ? 0 : HAND.pulse * HV * (G.bare ? .75 : 1) * q2; };
  // 咬住以后手都在一侧拇指底下动，不碰零件
  const circle = async (dir, on) => { const c = pad(), r = 36; let a = -1, g = 0; hud.down(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r); while (live() && on() && g++ < 2400) { if (hand === 'pulse' && G.cur?.main && G.cur.target <= G.stop && G.cur.flash > G.now && G.cur.flash - G.now < .18 * sk) break;
    a += dir * dt * tau * 1.5 * pace(); hud.move(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r); await S(); } hud.up(); };
  const drag = async f => { const c = pad(), a = f.way, l = f.D / f.gain * 1.12; let k = 0, g = 0; const x = c.x - Math.cos(a) * l / 2, y = c.y - Math.sin(a) * l / 2; hud.down(x, y); while (live() && k < 1 && !f.done && grip.t === f && g++ < 900) { k += 420 * pace() * dt / l; hud.move(x + Math.cos(a) * l * k + er(3), y + Math.sin(a) * l * k + er(3)); await S(); } hud.up(); };
  const hold = async end => { const c = pad(); hud.down(c.x, c.y); let g = 0; while (live() && !end() && g++ < 900) await S(); hud.up(); };
  const trace = async f => { let { x, y } = pad(), g = 0; hud.down(x, y); while (live() && !f.done && grip.t === f && g++ < 1500) { const s = G.scr(f.at(Math.floor(f.i) + 8)), dx = s.x - G.vp.x, dy = s.y - G.vp.y, m = Math.hypot(dx, dy) || 1, k = Math.min(1, 150 * pace() * dt / m); x += dx * k; y += dy * k; hud.move(x, y); await S(); } hud.up(); };
  const beat = async f => { const aim = (Math.random() - .5) * .16 / sk, c = pad(), lim = G.sim.limit(G.e); let g = 0; while (live() && g++ < 500) { const p = f.late(), ok = hand === 'fast' || G.sim.q + f.soft * 1.4 * (1 + .55 * G.sim.spin) < lim * .95; if (ok && p > aim - .012 && p < aim + .05) break; await S(); } hud.down(c.x, c.y); await S(4); hud.up(); await S(12); };
  const TOP = { Jam: 9, Rod: 9, Tooth: 9, Pane: 9, Pawl: 8.5, Clock: 8, Leak: 8, Fan: 8, Damper: 7, Dry: 7, Crack: 6.5, Vent: fan === 'never' ? 3 : 5, Back: 6, Ring: 4, Copper: 9 }, skip = f => name(f) === 'Back' && (o.back === 'no' || o.back !== 'yes' && G.sim.air < 30), pr = f => skip(f) ? -9 : (o.eye && G.now < planned + 12 ? G.gain(f) * 10 : TOP[name(f)] || 3) + (f.p > 0 && !f.main ? 1 : 0) + (f === G.cur ? 1.5 : 0); // 不用看穿的人，凭看见的样子排
  const best = () => G.open_().sort((a, b) => pr(b) - pr(a))[0], fresh = f => { const b = best(); if (!b || b === f) return false; if (!seen.has(b)) seen.set(b, G.now + 1.2 / sk + (o.think || 0) * .5); return seen.get(b) === 1 || G.now > seen.get(b); }; // 摇着的时候冒出更急的事，过一会儿才反应过来
  try { let g = 0; while (live() && g++ < 9000) {
    if (G.search) {
      G.host.sight();
      await sec(1.15);
      const p = G.host.odd(); if (p) at(p);
      await sec(.62); continue;
    }
    if (o.eye && G.gauge >= 1 && !(G.xT > 0) && G.open_().length > 1) { await tap(() => hud.host.sight()); planned = G.now; eyes++; G.open_().forEach(f => seen.set(f, 1)); await S(Math.round(60 / sk)); }
    const f = best(); if (!f) { await S(4); continue; } const n = name(f); await diag(f); if (f.done || !live()) continue;
    if (!(grip.t === f && G.tool === f.need())) { await pick(f.need()); let w = 0; while (live() && !G.host.ready() && w++ < 90) await S(); if (f.done || !live()) continue; await hit(f); await S(12); } if (f.done || !live()) continue; if (grip.t !== f) { await S(6); if (grip.t && name(grip.t) !== n && grip.t !== f) hud.back && 0; continue; }
    const m = grip.mode, same = () => !f.done && grip.t === f;
    if (m === 'turn') await circle(1, () => same() && !(f.main && fresh(f))); else if (m === 'trace') await trace(f); else if (m === 'tap') await beat(f); else if (m === 'hold') { const a = f.by === 'fill' ? f.line + er(.07) : 0; await hold(() => !same() || (a ? f.p >= a : false)); } else await drag(f);
    await S(2);
  } } catch (x) { if (x !== 'stop') { window.JH_HOLD = false; throw x; } }
  const res = { rings: +G.hasRing, revs: +G.revs.toFixed(1), coasts: G.coasts, gained: G.gained, maxC: G.maxC, end: G.state === 'play' ? 'stop' : G.state, time: +G.time.toFixed(0), air: Math.round(G.sim.air), out: +G.sim.out.toFixed(1), overs: G.overs, spare: G.sim.spare, slips: G.slips, fanT: Math.round(fanT), move: Math.round(move), still: Math.round(still), q: +(G.qa / Math.max(1, G.time)).toFixed(2), taps, eyes, peak, early, tally: G.tally.join('/'), left: G.open_().map(name).join(), log: log.join(' ') };
  if (G.state === 'win' && !o.hold) for (let i = 0; i < 400; i++) { frame(dt, false); if (G.hud.calling) G.hud.endCall(true); } res.rank = G.res && G.state !== 'play' && res.end === 'win' ? G.res.rank : null; frame(dt); if (!o.hold) window.JH_HOLD = false; return res;
};
// 一批：每种设置跑 n 场
window.bots = async (sets, n = 6) => { const out = []; for (const s of sets) { const R = []; for (let i = 0; i < n; i++) R.push(await bot(s)); out.push(R.map(({ log, ...r }) => r)); } return out; };
// 摆一个静止的画面看效果：still({ f:G=>{…}, n:帧数, air:气, out:退了几根, q:震动 })
window.still = (o = {}) => {
  const G = JH.G; window.JH_BOT = 1; window.JH_HOLD = true; if (G.state !== 'play' || o.fresh) JH.UI.go(!!o.hard); G.run = (function* () { yield 1e9; })(); G.wait = null; G.free(); G.cur = null; G.faults.forEach(f => f.gone && f.gone()); G.faults = []; G.body.reset(); G.sim.out = G.outV = o.out || 0; if (o.f) o.f(G); const n = o.n || 100;
  for (let i = 0; i < n; i++) { if (o.air) G.sim.air = o.air; if (o.q) G.sim.q = o.q; G.sayT = 9; if (o.each) o.each(G, i); JH.frame(1 / 60, i > n - 40); } return G.faults.length;
};
// 排风该不该开：随机造 n 个局面，各往后推三十秒，数一数“一直开、从不开、歇手才开”谁最好的次数。只算规则，不动画面。await fanPolicy(2000)
window.fanPolicy = async (n = 2000) => {
  const { Sim, TUNE, blank } = await import('/js/vault/sim.js'), R = Math.random, dt = 1 / 30, P = { always: () => true, never: () => false, rest: (rest, q) => rest || q < .25 }, count = {}, by = {};
  const run = (s0, e0, hand, busy, want) => { const s = s0.copy(), e = { ...e0 }; let rest = false, lost = 0; for (let t = 0, st = 0; t < 30; t += dt) { const q = s.q / s.limit(e), k = Math.floor(s.out + .06), idle = t < busy; if (e.stop && (st += dt) > 14) { st = 0; e.stop = Math.min(3, e.stop + 1); } rest = rest ? q > .32 : q > .78; const u = idle || rest ? 0 : hand; if (u) s.turn(u * 1.5 * dt, e); if (Math.floor(s.out + .06) > k && q > .42) rest = true; s.fan = want(rest || idle, q); s.step(dt, e, u, e.dry ? TUNE.dry : 1); if (s.ev === 'over') { s.out = Math.floor(s.out); lost += 6; } } return s.air + s.out * 4.2 - lost; };
  for (let i = 0; i < n; i++) { const s = new Sim(0), e = blank(), hand = .7 + R() * .9, busy = R() * 18; Object.assign(s, { air: 60 + R() * 120, out: Math.floor(R() * 8), q: R() * .6, cracks: R() < .25 ? 1 : 0 }); for (const k of ['leak', 'vent', 'blade', 'dry', 'damp']) if (R() < .16) e[k] = 1; if (R() < .15) e.stop = 1; if (R() < .12) e.bare = 1; const w = Object.keys(P).map(k => [run(s, e, hand, busy, P[k]), k]).sort((a, b) => b[0] - a[0])[0][1], tag = e.vent || e.blade ? '风口堵或风扇松' : e.bare ? '玻璃取下' : hand > 1.25 ? '手快' : '手慢'; count[w] = (count[w] || 0) + 1; (by[tag] ||= {})[w] = (by[tag][w] || 0) + 1; } return { count, by };
};
