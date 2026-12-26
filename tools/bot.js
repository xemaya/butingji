/* 星形发动机自动试玩：按人的速度操作整场，走的是 js/hud.js 的点按规则。只在本地用，不发布。
   await bot({ skill:1, hard:false, think:秒, wind:'left'|'right'|'smart'|'late', stop:秒, until:G=>bool, hold:1 })
   skill 手速；think 每处新故障要想多久（前后浮动四成），同一处的下一步只想三分之一
   wind 四种打法：left 一直吹左边，right 开场换到右边就不管了，smart 看着头像那一圈换，late 过了红线一秒多才想起来换。只有一只手：手上的活放下才点得了
   hunt 拿探针找：sweep 从头滑到尾，在屏里看见坏的就停住（默认），wander 没有经验的人乱滑乱停，不看屏里
   raw 真：气门粘住了不冻，直接硬敲    fog 假：油雾盖住了也不吸，照样去修
   shot 续命针怎么打：smart 坏处堆起来或者快撑不住时打（默认），early 一开场就打光，none 一直不打
   first 当成第一次玩（有开场、试一次换边、教点工具、递零件）
   film 真：跑到 window.film.t 秒就停住等截图，把 film.t 往后改就接着跑（film.end = 1 不再停）；film.when = G => 条件，成立的那一刻也停
   tap 每点一下多少秒（默认 0.6）。换工具、点坏处、拿零件、换边都点一下 */
window.JH_BOT = true;
let ch; const breathe = () => new Promise(r => { ch ||= new MessageChannel(); ch.port1.onmessage = r; ch.port2.postMessage(0); }); // 网页在后台时 setTimeout 一秒才响一次，用它代替
window.bot = async (o = {}) => {
  const { G, frame, UI } = window.JH, { grip, PUMP } = await import('/js/engine-bite.js'), { way, fits } = await import('/js/chain.js'), { IW, PU, XR } = await import('/js/gear.js'), { WARN } = await import('/js/engine-sim.js');
  const one = f => { const n = [].concat(f.need()); return o.raw && n[1] === IW && f.prep ? IW : n[0]; }, hud = G.hud, sk = o.skill || 1, q2 = Math.sqrt(sk), dt = 1 / 60, tau = Math.PI * 2, wind = o.wind || 'smart', T2 = UI.told, TAP = o.tap ?? .6; window.JH_HOLD = true;
  UI.told = o.first ? {} : { open: 1, wind: 1, fix: 1, blow: 1, plug: 1, fire: 1, seam: 1, ice: 1, fog: 1, shot: 1 }; const H = { by: {}, miss: 0, wipes: 0, thick: 0 }; G.start(!!o.hard); let tk = 0, taps = 0, peak = 0, hotT = 0; const log = [], live = () => G.state === 'play' && !G.over, name = f => f.constructor.name, scr = v => G.scr(v), made = {}, was = new Set(), marks = {};
  const S = async (n = 1) => { for (let i = 0; i < n && live(); i++) {
    const film = o.film && window.film; if (film) { if (film.when && film.when(G)) { film.when = null; film.t = tk / 60; } while (tk / 60 >= film.t && !film.end) { film.at = film.t; await new Promise(r => setTimeout(r, 20)); } } const dr = !!(o.draw || film && tk / 60 > film.t - .8); frame(dt, dr); if (!dr && tk % 6 === 0) UI.frame(dt * 6); for (const f of G.faults) if (!was.has(f)) { was.add(f); made[name(f)] = (made[name(f)] || 0) + 1; if (f.k != null) (marks[name(f)] ||= []).push(`${Math.round(G.time)}@${f.k + 1}`); } peak = Math.max(peak, G.open_().length); if (G.sim.heat > WARN) hotT += dt; const x = G.scan && G.scan.x; if (x) { const k = name(G.scan); H.by[k] = (H.by[k] || 0) + dt; if (x.miss > (x.mi || 0)) { x.mi = x.miss; H.miss++; } } if (G.fog.any && G.open_().some(f => !f.blind && G.fog.of(f) > .55)) H.thick += dt;
    if (o.each) o.each(G); if (o.stop && G.time > o.stop) throw 'stop'; if (o.until && o.until(G)) throw 'stop'; if (++tk % 600 === 0) { await breathe(); log.push(`${Math.round(G.time)}:${Math.round(G.sim.alt)}/${Math.round(G.sim.heat * 100)}${G.sim.side ? 'R' : 'L'}${G.open_().map(f => name(f).slice(0, 2) + f.st).join('')}`); } } };
  const er = (a = 9) => (Math.random() - .5) * a / sk, sec = t => S(Math.round(t * 60)), seen = new Map(), tap = async f => { await sec(TAP); taps++; f(); };
  const diag = async f => { if (seen.get(f) === f.st) return; const k = seen.has(f) ? .35 : 1; seen.set(f, f.st); let n = Math.round(60 * (o.think || 0) * k * (.6 + Math.random() * .8)); while (n > 0 && live()) { await S(6); n -= 6; await pal(); } }; // 想的时候也看得见头像红了
  const side = o.side || 1, pad = () => ({ x: G.w * (side > 0 ? .86 : .14), y: G.h * .62 }), at = p => { hud.down(p.x, p.y); hud.up(); }, pick = async k => { if (G.tool !== k) await tap(() => hud.pick(k)); }, hit = async f => tap(() => { const s = scr(f.a()); at({ x: s.x + er(18), y: s.y + er(18) }); }), until = async (f, t) => { for (let i = 0; i < t * 60 && live() && !f(); i++) await S(); };
  // 换边：只在手上没活、或者一段手势做完的空当里点
  let red = 0; const pal = async () => {
    const m = G.sim, L = hud.les; if (L) { await sec(TAP + .5); if (!hud.held || L.st === 1) hud.hold(!hud.held); await S(4); return true; } if (G.dark || !live() || G.shy || !G.gearsIn || m.lag > 0) return false;
    const T = m.heat, cur = !!m.side; red = T > WARN ? red || G.now : 0; let to = cur; if (wind === 'left') to = false; else if (wind === 'right') to = true; else if (wind === 'late' ? red && G.now - red > 1.3 : T > (o.at || .76)) to = !cur;
    if (to === cur) return false; await tap(() => { }); if (!live() || !G.gearsIn || G.dark) return false; hud.hold(to); red = 0; await S(2); return true;
  };
  // 咬住以后手都在一侧拇指底下动，不碰零件
  const circle = async (dir, on) => { const c = pad(), r = 36; let a = -1, g = 0; hud.down(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r); while (live() && on() && g++ < 1500) { a += dir * dt * tau * 1.6 * q2; hud.move(c.x + Math.cos(a) * r + er(5), c.y + Math.sin(a) * r + er(5)); await S(); } hud.up(); };
  const drag = async (a, l, v = 420) => { const c = pad(), n = Math.ceil(l / (v * q2) / dt), x = c.x - Math.cos(a) * l / 2, y = c.y - Math.sin(a) * l / 2; hud.down(x, y); for (let i = 1; i <= n && live(); i++) { hud.move(x + Math.cos(a) * l * i / n + er(4), y + Math.sin(a) * l * i / n + er(4)); await S(); } hud.up(); };
  const hold = async end => { const c = pad(); hud.down(c.x, c.y); let g = 0; while (live() && !end() && g++ < 700) await S(); hud.up(); };
  const trace = async (f, on) => { let { x, y } = pad(), g = 0; hud.down(x, y); while (live() && on() && g++ < 1200) { const s = scr(f.at(Math.floor(f.i) + (name(f) === 'Crack' ? 4 : 6))), dx = s.x - G.vp.x, dy = s.y - G.vp.y, m = Math.hypot(dx, dy) || 1, k = Math.min(1, 125 * q2 * dt / m); x += dx * k + er(1.6); y += dy * k + er(1.6); hud.move(x, y); await S(); } hud.up(); };
  // 拿探针找。看见的只有屏里有没有坏的（look.see），不看答案
  const hunt = async () => {
    await sec((o.think || 0) * (.6 + Math.random() * .8)); if (G.cur) { await tap(() => G.host.loose(false)); await S(20); } await pick(XR); await until(() => !G.scan || G.scan.x.on && G.ct >= 1, 2); const s = () => G.scan && G.scan.x.on ? G.scan.x.look : null; let l = s(); if (!l) return; const P = l.path || [{ x: l.a.x - l.ox, y: l.a.y - l.oy + 6 }, { x: l.b.x - l.ox, y: l.b.y - l.oy + 6 }];
    const to = async (x, y, v, f) => { while (live() && s()) { const p = hud.p, dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy), k = Math.min(1, v * dt / (d || 1)); hud.move(p.x + dx * k, p.y + dy * k); await S(); if (f && f()) return true; if (d < 3) return false; } }, any = () => { const i = Math.floor(Math.random() * (P.length - 1)), k = Math.random(); return { x: P[i].x + (P[i + 1].x - P[i].x) * k + er(30), y: P[i].y + (P[i + 1].y - P[i].y) * k + er(30) }; };
    if (o.hunt === 'wander') { let q = any(); hud.down(q.x, q.y); while (live() && s()) { q = any(); await to(q.x, q.y, 90 + Math.random() * 320); let n = Math.random() < .5 ? 6 + Math.random() * 90 : 0; while (n-- > 0 && s()) { hud.move(hud.p.x + er(3), hud.p.y + er(3)); await S(); } if (Math.random() < .15 && s()) { hud.up(); await sec(.3 + Math.random()); if (s()) { q = any(); hud.down(q.x, q.y); } } } hud.up(); return; }
    let i = 1, d = 1; hud.down(P[0].x, P[0].y); await sec(.3 / sk);
    while (live() && s()) { let c = null, t = 0; while (live() && s() && !(c && t > .24 / sk)) { await to(P[i].x, P[i].y, (l.path ? 90 : 170) * q2, () => { const q = s(); if (q && q.see) { c = { ...q.see }; t += dt; } return t > .24 / sk; }); if (c && t > .24 / sk) break; i += d; if (i >= P.length || i < 0) { d = -d; i += 2 * d; } } if (!s()) break;
      await sec(.12 / sk); const z = s(); if (!z) break; await to(c.x - z.ox + er(10), l.path ? c.y - z.oy + er(10) : hud.p.y, 200 * q2); let w = 0; while (live() && s() && !s().deaf && w++ < 100) { hud.move(hud.p.x + er(2), hud.p.y + er(2)); await S(); } if (s() && s().deaf) await until(() => !s() || !s().deaf, 2); } hud.up();
  };
  // 油雾盖住了：拿气压枪，在一边往回一拉
  const wipe = async f => { await pick(PU); await sec(.25); let n = 0; while (live() && G.airy && G.fog.of(f) > .2 && n++ < 3) { await drag(PUMP, 150); await sec(.3); H.wipes++; } };
  // 续命针：换气压枪，点正中的注油嘴，往前一推
  const shot = async () => {
    const m = G.sim, n = G.open_().length, how = o.shot || 'smart'; if (how === 'none' || !G.aid || m.still > 0 || G.view !== 'all' || grip.t && grip.v || G.hush && how !== 'early') return false; if (how === 'smart' && !(m.vs < -7 && G.alt < 620 || n >= 3 && m.vs < -5 || G.alt < 260 && m.vs < -3)) return false;
    if (G.cur) { await tap(() => G.host.loose(false)); await until(() => G.host.ready() && !G.cur, 1.5); } await pick(PU); await until(() => G.host.ready(), 1); if (!G.aid || G.view !== 'all') return false; const a = G.aid; if (G.airy) { await drag(PUMP, 150); await sec(.3); } await hit(a); await S(14); let g = 0; while (live() && !a.done && grip.t === a && g++ < 4) { await drag(way(a), 150); await S(4); } return true;
  };
  const TOP = { Fire: 9, Plug: 7.6, Seam: 7.4, Valve: 7, Wet: 7.2, Flood: 6.4, Union: 6.2, Rod: 8 }, pr = f => (TOP[name(f)] || 3) + (f.touched ? 1 : 0) + (f === G.cur ? 6 : 0) + (f.warm || f.red ? 8 : 0); // 凭看见的样子排先后；手上这处先修完
  let boom = null; try { let g = 0; while (live() && g++ < 9000) {
    if (hud.calling) { await S(o.talk ? 6 : 1); if (!o.talk) { await S(40); hud.endCall(true); } continue; } if (await pal()) continue; if (G.dark) { await S(4); continue; } if (G.scan) { if (G.scan.t < .6) await S(4); else await hunt(); continue; }
    const L = G.open_().filter(f => f.view === G.view); if (!L.length || G.endT > 0 || G.view !== 'all' && G.ct < 1) { await S(4); continue; } if (await shot()) continue;
    const f = L.sort((a, b) => pr(b) - pr(a))[0], n = name(f), st = f.st; await diag(f); if (f.done || !live() || G.dark || hud.calling || hud.les) continue; if (await pal()) continue; if (f.st !== st) continue;
    if (o.fog !== false && G.fog.of(f) > .55 && !(grip.t === f && f.p > 0)) { await wipe(f); if (await pal() || f.done) continue; }
    if (!(grip.t === f && fits(f))) { await pick(one(f)); if (f.want && G.got !== f.want) { await until(() => hud.pt && hud.pt.t === f || G.cur !== null && G.cur !== f, 1); if (hud.pt && hud.pt.t !== f) { await hit(f); await S(20); } await tap(() => hud.grab()); await S(3); } let w = 0; while (live() && !G.host.ready() && w++ < 90) await S(); if (f.done || !live()) continue; await hit(f); await S(12); } if (f.done || !live()) continue; if (grip.t !== f) { await S(4); continue; }
    const m = grip.mode, same = () => !f.done && grip.t === f && f.st === st;
    if (m === 'tap') { if (n === 'Gate') { let w = 0; const e = Math.random() * .16 / sk; while (live() && same() && w++ < 400) { if (f.off < .05 + e) break; await S(); } at(pad()); await S(12); } else while (live() && same()) { at(pad()); await sec(.24 / sk); } } else if (m === 'turn') await circle(f.s.dir || 1, same); else if (m === 'trace') await trace(f, same); else if (m === 'hold') await hold(() => !same());
    else await drag(way(f), m === 'pump' ? 150 : 132, 420);
    await S(2);
  } } catch (x) { if (x !== 'stop') { window.JH_HOLD = false; throw x; } boom = x; }
  if (G.state === 'win' && !o.hold) for (let i = 0; i < 700; i++) { if (hud.calling && i % 60 === 59) hud.endCall(true); frame(dt, false); } frame(dt); if (!o.hold) window.JH_HOLD = false; UI.told = T2; const { shots } = await import('/js/chain.js');
  return { end: G.state === 'play' ? G.over ? 'dead' : 'stop' : 'win', time: +G.time.toFixed(0), real: Math.round(tk / 60), alt: Math.round(G.res && G.state !== 'play' ? G.res.alt : G.alt), low: Math.round(G.low), flips: G.sim.flips, hot: Math.round(hotT), rank: G.res && G.state !== 'play' ? G.res.rank : null, taps, peak, n: was.size, rod: +(H.by.Rod || 0).toFixed(1), core: +(H.by.Core || 0).toFixed(1), miss: H.miss, wipes: H.wipes, thick: +H.thick.toFixed(1), shots: 2 - shots.n, deep: Math.round(G.deep || 0), tally: G.tally.join('/'), left: G.open_().map(f => name(f) + f.st).join(), made, at: JSON.stringify(marks), log: log.join(' ') };
};
// 一批：每种设置跑 n 场，给出通关率和余量
window.bots = async (sets, n = 6) => { const out = []; for (const s of sets) { const R = []; for (let i = 0; i < n; i++) R.push(await bot(s)); const w = R.filter(r => r.end === 'win'), av = k => +(R.reduce((a, r) => a + r[k], 0) / n).toFixed(1); out.push({ set: JSON.stringify(s), win: w.length, n, time: R.map(r => r.time), real: av('real'), low: R.map(r => r.low), alt: R.map(r => r.alt), flips: av('flips'), faults: av('n'), hot: av('hot'), taps: av('taps'), rod: av('rod'), core: av('core'), deep: av('deep'), shots: av('shots'), miss: av('miss'), wipes: av('wipes'), thick: av('thick'), peak: Math.max(...R.map(r => r.peak)), rank: R.map(r => r.rank || 'x').join(''), left: R.filter(r => r.end !== 'win').map(r => r.time + ':' + r.left).join(' | ') }); } return out; };
// 摆一个静止的画面看效果：still('all'|'rods'|'front'|'open'|'crank', { f:G=>{…}, n:帧数, T:[左,右], side:0|1, alt, open:1 盖子开着 })
window.still = (view, o = {}) => {
  const G = JH.G; window.JH_BOT = 1; window.JH_HOLD = true; if (G.state !== 'play' || o.fresh) G.start(!!o.hard); G.run = (function* () { yield 1e9; })(); G.wait = null; G.reset(); G.state = 'play'; G.run = (function* () { yield 1e9; })(); G.hud.endCall(); G.hush = true; G.shy = false; G.time = 5; if (o.open) { G.e.open = 1; G.e.bolts.forEach(b => b.visible = false); } if (o.f) o.f(G); if (view !== G.view || G.ct < 1) G.go(view, .01); const n = o.n || 100;
  for (let i = 0; i < n; i++) { if (o.T) G.sim.T = o.T.slice(); if (o.side != null) { G.sim.side = o.side; G.sim.lag = 0; } G.sim.alt = o.alt || 900; G.sayT = 0; if (o.each) o.each(G, i); JH.frame(1 / 60, i > n - 50); } document.getElementById('boot').style.display = 'none'; return G.faults.length;
};
// 推近看一处坏的：await near('Flood', 4, { st: 走到第几步, wait: 帧数, T, side }) 工具自己拿、自己点
window.near = async (N, k, o = {}) => {
  const F = await import('/js/faults.js'), G = JH.G; let f, s0 = -1, t = 0; const n = o.wait || 60; still(o.view || 'all', { fresh: 1, side: 0, T: [.4, .6], ...o, f: G => { if (o.f) o.f(G); if (k != null || o.args) f = G.add(new F[N](...(o.args || [k]))); for (let i = 0; i < 9 && !f.done && f.st < (o.st || 0); i++) f.next(3); }, n: 80 + n, each: (G, i) => { if (i === 10) G.hud.pick([].concat(f.need())[0]); if (i === 60 && !o.far) { const s = G.scr(f.a()); G.hud.down(s.x, s.y); G.hud.up(); } if (o.each) o.each(G, i, f); } });
  await new Promise(r => setTimeout(r, 500)); JH.frame(1 / 60); const s = G.scr(f.a()); window.f = f; return JSON.stringify([N, k, 'st' + f.st, Math.round(s.x), Math.round(s.y), G.w, G.h, !!G.cur]);
};
// 一张表：await table([{…},…], 每组几局)
window.table = async (L, n = 4) => { const out = []; for (const s of L) { const [o] = await bots([s], n); out.push([o.set, o.win + '/' + o.n, 't' + o.time, 'low' + o.low, o.rank, 'fl' + o.flips, 'n' + o.faults, 'pk' + o.peak, 'sh' + o.shots, 'wp' + o.wipes, 'th' + o.thick, 'rod' + o.rod, 'core' + o.core, 'ms' + o.miss, 'deep' + o.deep, o.left].join(' ')); } return out.join('\n'); };
// 从真打的一局里截：先 cut.go({…}) 开一局，再 await cut.to(G => G.cur && G.cur.st === 1)，停住以后截图
window.cut = { r: null, go(o = {}) { this.r = null; window.film = { t: 1e9 }; bot({ film: 1, hold: 1, ...o }).then(r => this.r = r); }, async to(f, w = 900) { film.at = null; film.when = f; film.t = 1e9; const s = Date.now(); while (film.at == null && !this.r && Date.now() - s < 30000) await new Promise(r => setTimeout(r, 10)); JH.frame(1 / 600); await new Promise(r => setTimeout(r, w)); JH.frame(1 / 600); const G = JH.G; return JSON.stringify([+G.time.toFixed(1), G.view, G.cur && [G.cur.constructor.name, G.cur.st, +(+G.cur.p || 0).toFixed(2)], G.open_().map(f => f.constructor.name + f.st), this.r && this.r.end]); } };
