/* 深潜器自动试玩：按人的速度操作整场，走的是 js/hud.js 的点按规则。只在本地用，不发布。
   await bot({ skill:1, hard:false, think:秒, door:'open'|'shut'|'mix'|'late'|'beat', stop:秒, until:G=>bool, hold:1 })
   skill 手速；think 每处新故障要想多久（前后浮动四成），同一处的下一步只想三分之一
   door 门的五种打法：open 一直开，shut 一直关，mix 看着水和闷换，late 同样看着换、但慢半拍，beat 八秒一换不看画面
   raw 真：裂缝不冻，直接顶着水焊      wet 真：接线盒不吸干就换保险      fog 假：雾盖住了也不吸
   shot 续命针怎么打：smart 坏处堆起来、沉得快的时候打（默认），none 一直不打
   first 当成第一次玩（有来电、教关门开门、教点工具、教递零件）
   tap 每点一下多少秒（默认 0.6）。换工具、点坏处、拿零件、换门都点一下 */
window.JH_BOT = true;
window.bot = async (o = {}) => {
  const { G, frame, UI } = window.JH, { grip, way, PUMP } = await import('/js/sub/bite.js'), { IW, GR, TO, LN, PU, XR } = await import('/js/sub/tools.js'), { SILL, LINE } = await import('/js/sub/sim.js'), hud = G.hud, sk = o.skill || 1, q2 = Math.sqrt(sk), dt = 1 / 60, tau = Math.PI * 2, door = o.door || 'mix', T2 = UI.told, TAP = o.tap ?? .6;
  window.JH_HOLD = true; UI.told = o.first ? {} : { open: 1, door: 1, fix: 1, rift: 1, part: 1, fog: 1, shot: 1 }; const H = { by: {}, use: {}, miss: 0, wipes: 0, thick: 0, two: 0, same: 0, crew: 0 }; if (!o.resume) UI.go(!!o.hard);
  let tk = 0, taps = 0, peak = 0, act = 1; const log = [], marks = [], live = () => G.state === 'play' && !G.over, name = f => f.constructor.name, scr = v => G.scr(v), made = {}, was = new Set(), one = f => o.raw && name(f) === 'Rift' && !f.st ? TO : o.wet && name(f) === 'Fuse' && f.wet ? GR : [].concat(f.need())[0];
  const S = async (n = 1) => { for (let i = 0; i < n && live(); i++) {
    frame(dt, !!o.draw); if (!o.draw && tk % 6 === 0) UI.frame(dt * 6); const L = G.open_(); for (const f of G.faults) if (!was.has(f)) { was.add(f); made[name(f)] = (made[name(f)] || 0) + 1; } peak = Math.max(peak, L.length); H.crew = Math.max(H.crew, G.sim.lv[4]); if (L.length > 1) H.two += dt; if (L.length > 1 && new Set(L.map(f => f.k)).size < L.length) H.same += dt;
    if (G.act !== act) { act = G.act; marks.push(`${Math.round(G.time)}秒${Math.round(G.sim.d)}米`); } if (G.scan) { const k = name(G.scan), x = G.scan.x; H.by[k] = (H.by[k] || 0) + dt; if (x.miss > (x.mi || 0)) { x.mi = x.miss; H.miss++; } } if (G.fog.any && L.some(f => G.fog.of(f) > .55)) H.thick += dt; if (o.each) o.each(G); if (o.stop && G.time > o.stop) throw 'stop'; if (o.until && o.until(G)) throw 'stop';
    if (++tk % 600 === 0) { await new Promise(r => setTimeout(r)); log.push(`${Math.round(G.time)}:${Math.round(G.sim.d)}/${G.sim.lv.map(v => Math.round(v * 100)).join('.')}/${G.sim.shut ? '关' : '开'}${Math.round(G.sim.air * 100)} ${L.map(f => name(f).slice(0, 2) + f.st).join('')}`); } } };
  const er = (a = 9) => (Math.random() - .5) * a / sk, sec = t => S(Math.round(t * 60)), seen = new Map(), tap = async f => { await sec(TAP); taps++; if (live()) f(); };
  const diag = async f => { if (seen.get(f) === f.st) return; const k = seen.has(f) ? .35 : 1; seen.set(f, f.st); let n = Math.round(60 * (o.think || 0) * k * (.6 + Math.random() * .8)); while (n > 0 && live()) { await S(6); n -= 6; await pal(); } }; // 想的时候也看得见头像红了
  const side = o.side || 1, pad = () => ({ x: G.w * (side > 0 ? .86 : .14), y: G.h * .62 }), at = p => { hud.down(p.x, p.y); hud.up(); }, pick = async k => { if (G.tool !== k) await tap(() => hud.pick(k)); }, hit = async f => tap(() => { const s = scr(f.a()); at({ x: s.x + er(22), y: s.y + er(22) }); }), until = async (f, t) => { for (let i = 0; i < t * 60 && live() && !f(); i++) await S(); };
  // 换门：只在手上没活、或者一段手势做完的空当里点
  let red = 0; const pal = async () => {
    const s = G.sim, L = hud.les, ok = () => live() && !G.rv && !hud.calling && !(s.stuck > 0); if (L) { if (!hud.held || L.st === 1) { await sec(TAP + .5); hud.hold(!hud.held); } await S(4); return true; } if (!ok()) return false; const cur = !!hud.held; let to = cur;
    const F = G.open_(), core = F.find(f => name(f) === 'Core'), wet = F.filter(f => f.flow && f.k >= 0 && !(f.ft > 0)), late = door === 'late' ? 1 : 0, hot = wet.some(f => s.lv[f.k] > (f.flow() > .1 ? .10 : s.pumpEff < .3 ? .30 : .44)), lid = core && core.st >= 2;
    if (door === 'open') to = false; else if (door === 'shut') to = true; else if (door === 'beat') to = Math.floor(G.time / 8) % 2 === 1; else if (cur) to = !(s.air > (lid ? .93 : .70 + late * .10) || !wet.length && !lid && s.lv.every(v => v < SILL + .06)); else to = !!(hot || lid) && s.air < .40;
    if (to === cur) { red = 0; return false; } red = red || G.now; if (late && G.now - red < (lid ? .6 : 1.5)) return false; await tap(() => { }); if (!ok()) return false; hud.hold(to); red = 0; await S(2); return true;
  };
  // 咬住以后手都在一侧拇指底下动，不碰零件
  const circle = async (dir, on) => { const c = pad(), r = 36; let a = -1, g = 0; hud.down(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r); while (live() && on() && g++ < 1500) { a += dir * dt * tau * 1.6 * q2; hud.move(c.x + Math.cos(a) * r + er(5), c.y + Math.sin(a) * r + er(5)); await S(); } hud.up(); };
  const drag = async (a, l, v = 420) => { const c = pad(), n = Math.ceil(l / (v * q2) / dt), x = c.x - Math.cos(a) * l / 2, y = c.y - Math.sin(a) * l / 2; hud.down(x, y); for (let i = 1; i <= n && live(); i++) { hud.move(x + Math.cos(a) * l * i / n + er(4), y + Math.sin(a) * l * i / n + er(4)); await S(); } hud.up(); };
  const hold = async end => { const c = pad(); hud.down(c.x, c.y); let g = 0; while (live() && !end() && g++ < 700) await S(); hud.up(); };
  const trace = async (f, on) => { let { x, y } = pad(), g = 0; hud.down(x, y); while (live() && on() && g++ < 1200) { const s = scr(f.at(Math.floor(f.i) + 10)), dx = s.x - G.vp.x, dy = s.y - G.vp.y, m = Math.hypot(dx, dy) || 1, k = Math.min(1, 125 * q2 * dt / m); x += dx * k + er(1.6); y += dy * k + er(1.6); hud.move(x, y); await S(); } hud.up(); };
  // 拿探针找：照着该滑的几个点一行一行走，屏里看见坏的就停住。看见的只有屏里有没有坏的（look.see），不看答案
  const hunt = async () => {
    await sec((o.think || 0) * (.6 + Math.random() * .8)); await pal(); if (G.cur) { await tap(() => G.host.loose(false)); await S(20); } if (G.tool === XR && G.scan && G.view !== G.scan.view) await tap(() => G.host.see(G.scan)); else await pick(XR); await until(() => !G.scan || G.scan.x.on && G.ct >= 1, 2); const s = () => G.scan && G.scan.x.on ? G.scan.x.look : null; let l = s(); if (!l) { await S(10); return; }
    const P = (l.path || [l.a, l.b]).map(p => ({ x: p.x, y: p.y })), hd = p => s() ? s().hand(p) : hud.p, to = async (q, v, f) => { while (live() && s()) { const g = hd(q), p = hud.p, dx = g.x - p.x, dy = g.y - p.y, d = Math.hypot(dx, dy), k = Math.min(1, v * dt / (d || 1)); hud.move(p.x + dx * k, p.y + dy * k); await S(); if (f && f()) return true; if (d < 3) return false; } };
    let i = 0; { const g = hd(P[0]); hud.down(g.x, g.y); } await sec(.3 / sk);
    while (live() && s()) { let c = null, t = 0; i = (i + 1) % P.length; const g = await to(P[i], 170 * q2, () => { const q = s(); if (q && q.see) c = { ...q.see }; if (c) t += dt; return t > .24 / sk; }); if (!s()) break; if (!g || !c) continue; await sec(.12 / sk); await to({ x: c.x + er(16), y: c.y + er(10) }, 260 * q2); let w = 0; while (live() && s() && !s().deaf && w++ < 100) { hud.move(hud.p.x + er(2), hud.p.y + er(2)); await S(); } if (s() && s().deaf) await until(() => !s() || !s().deaf, 2); } hud.up();
  };
  // 雾盖住了：拿气压枪，在一边往回一拉
  const wipe = async f => { await pick(PU); await sec(.25); let n = 0; while (live() && G.airy && G.fog.of(f) > .2 && n++ < 3) { await drag(PUMP, 150); await sec(.3); H.wipes++; } };
  // 续命针：换气压枪，点总注油口，往前一推
  const shot = async () => {
    const s = G.sim; if (o.shot === 'none' || !G.aid || s.still > 0 || !G.port || grip.t && grip.v || G.hush) return false; if (!(G.open_().length > 1 && s.vs < -(o.v0 ?? 9) && s.d < (o.d0 ?? 480))) return false; if (G.cur) { await tap(() => G.host.loose(false)); await until(() => G.host.ready() && !G.cur, 1.5); }
    await pick(PU); await until(() => G.host.ready(), 1); if (G.airy) await wipe(G.open_()[0]); if (!G.aid || !G.port) return false; const a = G.aid; await hit(a); await S(14); let g = 0; while (live() && !a.done && grip.t === a && g++ < 4) { await drag(way(a), 150); await S(4); } return true;
  };
  const TOP = { Rift: 9, Cell: 7.6, Pane: 6.5, Flange: 6.2, Fuse: 7, Rope: 6.8, Bearing: 5.6, Mud: 5, Can: 5.4, Wall: 7, Foam: 6, Core: 9 }, pr = f => (TOP[name(f)] || 3) + (f.touched ? 1 : 0) + (f === G.cur ? 6 : 0); // 凭看见的样子排先后；手上这处先修完
  try { let g = 0; while (live() && g++ < 9000) {
    if (hud.calling) { await S(o.talk ? 6 : 1); if (!o.talk) { await S(40); hud.endCall(true); } continue; } if (G.rv) { await S(4); continue; } if (await pal()) continue; if (!hud.les && hud.frozen) { await S(4); continue; }
    if (G.scan && (!G.open_().some(f => !f.blind && (name(f) === 'Rift' || name(f) === 'Cell')) || G.close)) { if (G.scan.t < .6) await S(4); else await hunt(); continue; }
    if (G.close && !G.cur) { await pick(IW); await S(10); } const L = G.open_().filter(f => f.view === G.view && !f.blind); if (!L.length || G.endT > 0) { await S(4); continue; } if (await shot()) continue;
    const f = L.sort((a, b) => pr(b) - pr(a))[0], n = name(f), st = f.st; await diag(f); if (f.done || !live() || G.rv || hud.calling || hud.les) continue; if (await pal()) continue; if (f.st !== st) continue;
    if (n === 'Core' && f.st === 1 && !f.go && door !== 'open' && door !== 'shut') { f.go = 1; await until(() => G.sim.air < .30, 7); continue; } // 拆盖以前先把气换够
    if (n === 'Core' && f.st === 2 && (door === 'mix' || door === 'late') && !hud.held && G.sim.air < .4) { await S(3); continue; } // 海水灌进来了：先把门关上再动手
    if (o.fog !== false && G.fog.of(f) > .55 && !(grip.t === f && f.p > 0)) { await wipe(f); if (await pal() || f.done) continue; }
    if (!(grip.t === f && one(f) === G.tool && (!f.want || G.got === f.want))) { await pick(one(f)); if (f.want && G.got !== f.want) { await until(() => hud.pt && hud.pt.t === f || G.cur !== null && G.cur !== f, 1); if (hud.pt && hud.pt.t !== f) { await hit(f); await S(20); } await tap(() => hud.grab()); await S(3); } let w = 0; while (live() && !G.host.ready() && w++ < 90) await S(); if (f.done || !live() || f.st !== st) continue; await hit(f); await S(12); } if (f.done || !live()) continue; if (grip.t !== f) { await S(4); continue; }
    const m = grip.mode, k0 = G.tool, same = () => !f.done && grip.t === f && f.st === st; H.use[k0] = (H.use[k0] || 0) + 1;
    if (m === 'tap') { while (live() && same()) { at(pad()); await sec(.24 / sk); } } else if (m === 'turn') await circle(f.s.dir || 1, same); else if (m === 'trace') await trace(f, same); else if (m === 'hold') await hold(() => !same()); else await drag(way(f), m === 'pump' ? 150 : 132);
    await S(2);
  } } catch (x) { if (x !== 'stop') { window.JH_HOLD = false; throw x; } }
  if (G.state === 'win' && !o.hold) for (let i = 0; i < 900; i++) { if (hud.calling && i % 60 === 59) hud.endCall(true); frame(dt, false); } frame(dt); if (!o.hold) window.JH_HOLD = false; UI.told = T2; const s = G.sim;
  return { end: G.state === 'play' ? G.over ? G.why : 'stop' : 'win', time: +G.time.toFixed(0), real: Math.round(tk / 60), d: Math.round(s.d), low: Math.round(G.low), faint: s.faint, flips: s.flips, shut: +(s.shutT / Math.max(1, G.time)).toFixed(2), rank: G.res && G.state !== 'play' ? G.res.rank : null, v: G.res && G.state !== 'play' ? +G.res.v.toFixed(2) : null, harm: G.harmN, crew: +H.crew.toFixed(2), taps, peak, n: was.size, two: +H.two.toFixed(0), same: +H.same.toFixed(1), hunt: Object.fromEntries(Object.entries(H.by).map(([k, v]) => [k, +v.toFixed(1)])), miss: H.miss, wipes: H.wipes, thick: +H.thick.toFixed(1), shots: 2 - G.doses, use: H.use, tally: G.tally.join('/'), left: G.open_().map(name).join(), made, marks: marks.join(' '), log: log.join('\n') };
};
// 一批：每种设置跑 n 场，给出通关率和余量
window.bots = async (sets, n = 6) => { const out = []; for (const s of sets) { const R = []; for (let i = 0; i < n; i++) R.push(await bot(s)); const w = R.filter(r => r.end === 'win'), av = k => +(R.reduce((a, r) => a + r[k], 0) / n).toFixed(1); out.push({ set: JSON.stringify(s), win: w.length, n, end: R.map(r => r.end).join(), time: R.map(r => r.time).join(), real: av('real'), low: R.map(r => r.low).join(), faint: av('faint'), flips: av('flips'), shut: av('shut'), harm: av('harm'), crew: R.map(r => r.crew).join(), faults: av('n'), taps: av('taps'), two: av('two'), same: av('same'), wipes: av('wipes'), thick: av('thick'), shots: av('shots'), miss: av('miss'), peak: Math.max(...R.map(r => r.peak)), rank: R.map(r => r.rank || 'x').join(''), v: R.map(r => r.v).join(), left: R.filter(r => r.end !== 'win').map(r => r.left).join(' | ') }); } return out; };
// 摆一个静止的画面看效果：still({ hard, f:G=>{…}, n:帧数, lv:[五个舱的水], air:闷, d:米数, shut:1, open:1 })
window.still = (o = {}) => {
  const G = JH.G; window.JH_BOT = 1; window.JH_HOLD = true; if (o.told) JH.UI.told = o.told; if (G.state !== 'play' || o.fresh) JH.UI.go(!!o.hard); G.run = (function* () { yield 1e9; })(); G.wait = null; G.rv = G.got = null; G.hush = true; G.still_ = false; G.hud.les = null; G.hud.endCall(); G.cancel(); G.hud.tool = -1; G.black = false; G.faults.forEach(f => f.gone && (f.done || f.gone())); G.faults = []; G.rv = null; G.black = false; G.bits.core = G.bits.wall = G.bits.foam = null; G.boat.reset(); G.fx.a.length = 0; G.m.open = o.open || 0; G.hud.hold(!!o.shut); G.sim.shut = !!o.shut; if (o.f) o.f(G); if (G.view !== (o.view || 'all') || G.ct < 1) G.go(o.view || 'all', .01); const n = o.n || 100;
  for (let i = 0; i < n; i++) { if (o.lv) o.lv.forEach((v, k) => G.sim.lv[k] = v); if (o.air != null) G.sim.air = o.air; G.sim.d = o.d || 900; if (o.each) o.each(G, i); JH.frame(1 / 60, i > n - 60); } return G.faults.length;
};
// 后台跑一批，跑完放在 window.OUT，每种打法一行
window.table = (sets, n) => { window.OUT = null; bots(sets, n).then(r => OUT = r.map(q => [q.set, q.win + '/' + q.n, q.end, 't ' + q.time, 'low ' + q.low, q.rank, 'v ' + q.v, '闷满 ' + q.faint, '换 ' + q.flips, '关 ' + q.shut, '水惹 ' + q.harm, '载人 ' + q.crew, '坏 ' + q.faults, '点 ' + q.taps, '两处 ' + q.two, '雾 ' + q.thick + '/' + q.wipes, '针 ' + q.shots, '错 ' + q.miss, q.left].join(' | ')), e => OUT = String(e.stack)); return 1; };
window.SETS = [{ door: 'open', think: 1 }, { door: 'shut', think: 1 }, { door: 'mix', think: 1 }, { door: 'mix', think: 2, skill: .8 }, { door: 'late', skill: .5, think: 2.5 }, { door: 'beat', think: 1 }, { hard: 1, door: 'open', think: 1 }, { hard: 1, door: 'shut', think: 1 }, { hard: 1, door: 'mix', think: 1 }, { hard: 1, door: 'mix', think: 2, skill: .8 }, { hard: 1, door: 'late', skill: .5, think: 2.5 }, { hard: 1, door: 'beat', think: 1 }];
