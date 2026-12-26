/* 火箭发动机自动试玩和摆画面。只在本地用，不发布：在 rocket.html#full-0 的控制台里 await import('/tools/bot-rocket.js')
   run(秒, f=>bool)            往前走，不画；最后画一帧
   scene({ hard, f:(G,s)=>{…}, t })   摆一个静止的画面：流程停着，只出自己放的坏处
   bite(f, 秒)                 选对工具咬住这一处
   work(f, 0–1)                把这一步推进到几成
   await games([{ way, hard, slow, aid, n }])   用带手指测试里的那双手打整局。way：watch 看着头像换、always 一直降温、never 一直省油、beat 掐拍子不看头像；slow 1 平常，1.6 慢手；aid:0 不打续命针 */
window.JH_BOT = true; { const s = document.createElement('style'); s.textContent = '*,*::before,*::after{transition:none!important;animation:none!important}#boot{display:none}'; document.head.append(s); }
const { G, UI } = JH, DT = 1 / 60, real = JH.r.render, frame = (dt, on) => { if (!on) JH.r.render = () => { }; JH.frame(dt, true); JH.r.render = real; }; // 不画的那些帧，界面照样走
window.run = (s, f) => { for (let i = 0; i < s * 60; i++) { frame(DT, false); if (f && f()) { frame(DT, true); return i / 60; } } frame(DT, true); return s; };
window.scene = (o = {}) => { window.JH_HOLD = true; for (const k of ['open', 'gas', 'fix', 'ice', 'probe', 'cold', 'tilt', 'shot', 'part', 'fog', ...(o.told || [])]) UI.told[k] = 1; UI.go(!!o.hard); const r = G.run; if (!o.flow) G.run = () => false; G.sim.quiet = !o.flow; run(1.7); G.hud.sayT = 0; if (o.f) o.f(G, G.sim); run(o.t ?? .8); return G; };
window.bite = (f, s = .6) => { if (f.want && !G.got) { G.hud.pick(1); G.got = f.want; } G.hud.pick([].concat(f.need())[0]); G.host.bite(f); run(s); return G.bit === f; };
// 手指：在屏幕一侧按着做，和真的一样走 hud.down/move/up
const pad = () => ({ x: G.w * .86, y: G.h * .60 });
window.work = (f, to = 1, max = 12) => {
  const g = JH.grip, h = G.hud, st = f.st, m = g.mode, c = pad(), live = () => f.st === st && !f.done && !f.dead && f.p < to && G.bit === f; let n = 0; const S = (k = 1) => { for (let i = 0; i < k; i++) { frame(DT, false); n++; } }, M = max * 60;
  if (m === 'turn') { const d = f.s.dir || 1; let a = -1; h.down(c.x + Math.cos(a) * 36, c.y + Math.sin(a) * 36); while (live() && n < M) { a += d * DT * 10; h.move(c.x + Math.cos(a) * 36, c.y + Math.sin(a) * 36); S(); } h.up(); }
  else if (m === 'hold') { h.down(c.x, c.y); while (live() && n < M) S(); h.up(); }
  else if (m === 'tap') { while (live() && n < M) { h.down(c.x, c.y); S(4); h.up(); S(26); } }
  else if (m === 'trace') { let { x, y } = c; h.down(x, y); while (live() && n < M) { const s = G.scr(f.at(Math.floor(f.i) + 10)), dx = s.x - G.vp.x, dy = s.y - G.vp.y, l = Math.hypot(dx, dy) || 1, k = Math.min(1, 2 / l); x += dx * k; y += dy * k; h.move(x, y); S(); } h.up(); }
  else if (m === 'drag' || m === 'pump') { while (live() && n < M) { const a = way(f), l = 170, x = c.x - Math.cos(a) * l / 2, y = c.y - Math.sin(a) * l / 2; h.down(x, y); for (let i = 1; i <= 26 && live(); i++) { h.move(x + Math.cos(a) * l * i / 26, y + Math.sin(a) * l * i / 26); S(); } h.up(); S(12); if (to < 1) break; } }
  frame(DT, true); return +(n / 60).toFixed(2);
};
const { way } = await import('/js/chain.js'); window.way = way;
// 找：把探针滑到坏处上停住
window.seek = f => { G.hud.pick(4); run(1); const x = f.x, h = G.hud; let n = 0; const go = q => { const p = x.hand(q); return p; }; let q = x.rest(); let p = go(q); h.down(p.x, p.y); while (!x.found && n++ < 600) { const s = G.scr(x.pos); q = { x: q.x + Math.max(-3, Math.min(3, s.x - q.x)), y: q.y + Math.max(-3, Math.min(3, s.y - q.y)) }; p = go(q); h.move(p.x, p.y); frame(DT, false); } h.up(); frame(DT, true); return x.found ? +(n / 60).toFixed(1) : false; };

// 整局：手还是 tools/test/play.js 那双，只换降温省油怎么决定
const { Player } = await import('/tools/test/play.js');
class Bot extends Player {
  async story() {
    const d = this.look.d, a = d.act, w = this.way; if (this.noaid) this.aided = 1; if (w === 'watch' || !a || this.hud.les || this.hud.calling || this.hud.one) return super.story();
    if (!this.look.t && !a.stuck) { const on = this.hud.held, want = w === 'always' ? true : w === 'never' ? false : G.now % 19 < 4; if (on !== want) { await this.sec(.3 * this.slow); await this.flip(); return true; } } d.act = { ...a, stuck: '1' }; const r = await super.story(); return r;
  }
}
window.games = async L => { const R = []; for (const o of L) for (let i = 0; i < (o.n || 1); i++) {
  for (const k in UI.told) delete UI.told[k]; if (o.told !== 0) for (const k of ['open', 'gas', 'fix', 'ice', 'probe', 'cold', 'tilt', 'shot', 'part', 'fog']) UI.told[k] = 1; const p = new Bot(window, { slow: o.slow || 1, side: i % 2 ? -1 : 1 }); p.way = o.way || 'watch'; p.noaid = o.aid === 0; const C = {}, add = G.add, sh = G.shut, re = G.relight; let t1 = 0, off = 0; G.add = (k, z) => { const f = add.call(G, k, z); if (f) C[k] = (C[k] || 0) + 1; return f; }; G.shut = () => { t1 = p.time; sh.call(G); }; G.relight = () => { off = p.time - t1; re.call(G); };
  UI.go(!!o.hard); const r = await p.game(); p.free(true); G.add = add; G.shut = sh; G.relight = re; const bad = Object.entries(p.look.bad).map(([k, v]) => k + '×' + v.n); R.push({ way: p.way, hard: !!o.hard, slow: o.slow || 1, aid: o.aid ?? 1, win: r.win, rank: r.win ? r.rank : r.note, sec: r.time, fuel: Math.round(G.sim.fuel), v: +G.sim.v.toFixed(2), off: +off.toFixed(1), taps: r.taps, C, bad }); } return R; };
window.table = R => R.map(r => `${r.hard ? '严苛' : '标准'} ${r.way}${r.slow > 1 ? ' 慢' + r.slow : ''}${r.aid ? '' : ' 不打针'}：${r.win ? '赢 ' + r.rank : '输（' + r.rank + '，飞到 ' + Math.round(r.v * 100) + '%）'} ${r.sec}秒 剩${r.fuel}吨 关火${r.off}秒 点${r.taps}下 ${Object.entries(r.C).map(([k, v]) => k + v).join(' ')}${r.bad.length ? ' ！' + r.bad.join('；') : ''}`).join('\n');
// 看一局：手自己打，到了想看的地方停住，好截图。await tour({hard,slow,told}); await till(p => 停在哪)；停住以后画面是真画的
window.tour = o => { for (const k in UI.told) delete UI.told[k]; if (o.told) for (const k of ['open', 'gas', 'fix', 'ice', 'probe', 'cold', 'tilt', 'shot', 'part', 'fog']) UI.told[k] = 1; const p = window.P = new Bot(window, { slow: o.slow || 1, side: o.side || 1 }); p.way = 'watch'; const st = p.step.bind(p); let go; p.gate = null;
  p.step = async (n = 1) => { for (let i = 0; i < n; i++) { await st(1); if (p.gate && p.gate(p)) { p.gate = null; JH.r.render = p.render; const s = G.slow; JH.frame(1e-5, true); p.thumb.draw && p.thumb.draw(); JH.r.render = () => { }; p.hit(true); await new Promise(r => go = r); } } }; window.till = (f, s = 60) => { if (p.res) return p.res; const t = p.time, r = new Promise(k => p.hit = k); p.gate = () => { try { return f(p) || p.time - t > s; } catch (e) { p.err = e.message; return true; } }; go && go(); go = null; return r; }; /* s 秒还没等到也停 */ UI.go(!!o.hard); p.done = p.game().catch(e => ({ err: e.stack })).then(r => (p.res = r, p.hit && p.hit(r), r)); };
