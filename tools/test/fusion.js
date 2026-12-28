// 核聚变四场的手，接在 play.js 上：const p = drive(new Player(win)); await p.game(200)
//   way   'rule'  照规则打；第二、三、四场再用 route 选定稿里的两条路线，'a' 或 'b'
//         'send'  只顾送电：从不稳环，照样去修    'hold' 只顾稳环：从不送电，照样去修
//         'idle'  什么都不做                       'mash' 乱切档：不看环，隔零点几秒到一秒多就按一下，照样去修
//   lag   每一步多想几秒，慢手用 1
// 只用手指点和划，不改游戏里的数。要不要切档是读游戏里的空隙和线圈来定的，所以只能证明打得通，不能证明看得懂
// realTouch(p, send)：手指换成浏览器收到的真触摸。send(类型, [[x, y]]) 返回一个等它送到的 Promise，由 cdp 那边接
// 每一步都先等上一下送到再走，不然手会以为没按上、再按一次，把档又切回去
export function realTouch(p, send) {
  const T = p.thumb, h = p.hud, step = p.step.bind(p); let q = Promise.resolve(); const go = (type, pts) => { q = q.then(() => send(type, pts)); };
  T.down = (x, y) => { Object.assign(T, { x, y, on: true, since: 0 }); go('touchStart', [[x, y]]); };
  T.move = (x, y) => { T.x = x; T.y = y; go('touchMove', [[x, y]]); };
  T.up = () => { if (!T.on) return; T.on = false; go('touchEnd', []); };
  p.step = async (n = 1) => { for (let i = 0; i < n; i++) { await q; await step(1); } };
  p.tap = async (x, y) => { p.taps++; const was = h.held; T.down(x, y); await p.step(4); const mid = h.held; T.up(); await p.step(2); return mid !== was || h.held !== mid; };
  return p;
}
export function drive(p, { way = 'rule', lag = 0, route = 'a' } = {}) {
  const h = p.hud, L = p.look, G = p.w.JH.G, S = t => p.sec(t * p.slow), M = { t: 0, next: 1 }; p.way = way; p.route = route;
  const free = () => h.on && !h.calling && !h.les && !h.one && !h.stuck && !h.paused && h.host.live(), base = { story: p.story.bind(p), fix: p.fix.bind(p), near: p.near.bind(p), spot: p.spot.bind(p) };
  const s = () => G.sim, E = () => G.E, bad = () => G.open_().filter(f => f.bump), cut = p.cut = [];
  // 现在该在哪一档：真是稳环，假是送电，null 是维持
  const ring = () => {
    const q = s(), L = bad(), f = G.cur && G.cur.bump ? G.cur : null, hot = q.heat; if (h.held) { if (hot > .72) return false; if (!L.length && !(E().tightNeed && E().tightNeed())) return false; if (!f && hot > .45 && q.gap > 11 && !G.cur) return false; return null; }
    if (!L.length) return null; const S = q.ahead(3), g = q.tightest(S).gap; if (hot > .62) return q.gap < 2.6 ? true : null; if (f && q.gapOf(f.i) < 7.8) return true; if (g < 1.2 || q.gap < 4) return true; return null;
  };
  const brains = {
    // 偏心：左后、右后一起歪的时候，a 先扶左后（缝窄），b 先扶右后（鼓得快）
    1: { pick(L) { const l = L.find(f => f.i === 3), r = L.find(f => f.i === 1); return l && r ? route === 'b' ? r : l : undefined; } },
    // 热浪：a 先换裂砖，b 先扶磁靴。看热斑下一处要经过什么来定快慢
    2: {
      gear() {
        const e = E(), q = s(), w = e.where, T = e.tile, H = e.shoe, on = h.held; if (!q.spot || !w) return on ? false : null; const d = a => e.ahead(a), v = e.speed(1); if (on && q.heat > .82) return false;
        if (e.loose) { const x = d(w.PORT); if (e.lk) return on ? null : true; if (on) return e.press > .95 && x < w.SEG - .10 && x > .12 ? false : e.press < .95 || x < w.SEG + v * (2.9 + lag) ? null : false; return x > w.SEG && x < w.SEG + v * (2.3 + lag) && q.heat < .6 ? true : null; }
        const near = (a, b, c) => d(a) < b || d(a) > 6.283 - c; if (T && !T.safe && near(w.TILE, .5, .3)) return on ? false : null; if (H && !H.done && !e.demo && near(w.SHOE, .75 + lag * .4, .35)) return on || q.heat > .6 ? null : true; const g = q.gapOf(1); if (G.cur === H && H && !H.done && g < 7.6) return on ? null : true; return on ? false : null;
      },
      pick(L) { const e = E(), T = L.find(f => f === e.tile), H = L.find(f => f === e.shoe); if (T && T.melt > 0) return T; if (!e.loose && e.demo) return null; return route === 'b' ? H || T : T && (T.st > 0 || true) ? T : H; },
    },
    // 黑启动：a 泵站、车站、医院，b 车站、医院、泵站。没接好线以前，隔一会儿稳环看看断在哪
    3: {
      gear() {
        const e = E(), q = s(), on = h.held; if (!e.go) return on ? false : null; if (e.ready) return on ? null : true; if (on) { const got = e.reach.every((r, i) => r >= .99 || e.stuck === i || r === M.r?.[i]); M.r = [...e.reach]; return q.heat > .62 || got && G.time - (M.f || 0) > 1.1 ? false : null; }
        const open = G.open_().length; if (!open && !e.wired && !G.cur && (q.order.length || G.time > (M.pk || 0)) && G.time - (M.f || 0) > 1.6) return true; return null;
      },
      pick(L) { return L[0]; },
      async own() { const e = E(), q = s(); if (!e.go || G.cur || q.live > .5) return false; if (q.now < 0 && q.left && e.hunting) { await S(.4 + lag); await p.tool(1); await S(.5); return true; } if (q.now < 0 && q.left) { const o = (route === 'b' ? [2, 1, 0] : [0, 2, 1]).find(i => !q.lots[i].on), t = e.tags && e.tags[o]; if (t) { await S(.3 + lag); await p.tap(t.x, t.y); return true; } } return false; },
    },
    // 全城的灯：a 南边留一片不亮再剪，b 南边都亮了，剪以前先稳环。平时挑接上以后最不偏的两路开
    4: {
      gear() {
        const e = E(), q = s(), on = h.held, L = bad(), lean = Math.hypot(q.lean.x, q.lean.y); if (on && q.heat > .8) return false;
        if (e.cb && !e.cb.done && G.cur === e.cb && (route === 'b' || e.risky())) return on ? null : q.heat < .5 ? true : null; if (!e.rv && e.snapT < 1.8 && on) return null;
        if (e.tr && (e.tr === 1 || e.trT < 2.4)) { const l = e.loads(); if (Math.hypot(l.x + e.tug, l.y) > 15) return on ? null : true; }
        if (L.length) return ring(); if (on) return lean < 9 ? false : null; return q.gap < 4 ? true : null;
      },
      pick(L) { const e = E(), c = L.find(f => f === e.cb); if (!c) return undefined; if (route === 'b' && e.free.S && e.next_('S')) return null; return c; },
      want() {
        const e = E(), l = e.loads(), V = { S: [0, -7], N: [0, 7], E: [7, 0], W: [-7, 0] }, n = d => s().lots.filter(o => o.d === d && !o.on).length, C = ['S', 'N', 'E', 'W'].filter(d => e.free[d] && n(d) && !(route === 'a' && e.rv && d === 'S' && n(d) < 2) && !(d === 'N' && e.rv && n(d) < 2)), P = []; C.forEach((a, i) => { P.push([a]); C.slice(i + 1).forEach(b => P.push([a, b])); });
        const now = C.filter(d => e.op[d]), cost = L => Math.hypot(L.reduce((x, d) => x + V[d][0], l.x), L.reduce((y, d) => y + V[d][1], l.y)) + (L.length < 2 ? 5 : 0) - (route === 'b' && e.rv && L.includes('S') ? 9 : 0) - (L.join() === now.join() ? 3 : 0); return P.sort((a, b) => cost(a) - cost(b))[0] || [];
      },
      async own() {
        const e = E(); if (G.cur || !e.tg || !e.tg.length || G.time - (M.tg || 0) < .8) return false; const W = this.want(); if (!W.length) return false; const now = ['S', 'N', 'E', 'W'].filter(d => e.op[d] && e.next_(d)), d = now.find(d => !W.includes(d)) || W.find(d => !e.op[d]), t = d && e.tg.find(t => t.d === d); if (!t) return false;
        await S(.35 + lag * .6); M.tg = G.time; await p.tap(t.x, t.y); return true;
      },
    },
  };
  p.brains = brains;
  const wish = () => { if (way === 'send') return h.held ? false : null; if (way === 'hold') return h.held ? null : true; const b = brains[G.no]; const w = b && b.gear ? b.gear() : undefined; return w === undefined ? ring() : w; };
  const flipTo = async on => { if (free() && !!h.held !== on) { await p.flip(); cut.push([+G.time.toFixed(1), on ? '稳' : '送', +s().gap.toFixed(1), +s().heat.toFixed(2)]); } };
  p.near = () => { if (way === 'mash') return G.time > M.next; const w = wish(); return w != null && !!h.held !== w && G.time - (M.f || 0) > .5; };
  p.fix = async t => { if (way === 'idle') return false; if (lag && !L.t) await p.sec(lag); return base.fix(t); };
  p.spot = () => { if (way === 'idle') return undefined; const b = brains[G.no], R = (L.d.spots || []).filter(q => p.clear(q)); if (!R.length) return undefined; if (b && b.pick) { const t = b.pick(R.map(q => q.t)); if (t === null) return undefined; if (t) return R.find(q => q.t === t); } const q = s(), A = q.live > .5 ? q.ahead(4) : null; return R.slice().sort((a, b) => (a.t.bump && A ? q.gapAt(a.t.ang) * .4 + (20 - q.out(a.t.ang, A)) : 9) - (b.t.bump && A ? q.gapAt(b.t.ang) * .4 + (20 - q.out(b.t.ang, A)) : 9))[0]; };
  p.story = async () => {
    if (way === 'idle') { if (h.calling) { await p.sec(.9); if (h.calling) await p.tap(h.W * .5, h.H * .5); return true; } if (h.les) { await p.sec(1); await p.flip(); return true; } await p.step(6); return true; } // 不动的人也得把教学那一下点掉，不然时间是停的
    if (h.calling || h.les) { const a = L.d.act; if (a) a.want = false; return base.story(); }
    if (way === 'mash') { const b = brains[G.no]; if (b && b.own && free() && await b.own()) return true; if (G.time > M.next && free()) { M.next = G.time + .4 + Math.random() * .9; await p.flip(); return true; } return false; }
    const b = brains[G.no]; if (b && b.own && free() && await b.own()) return true;
    if (L.d.hunt && !h.held) { await p.hunt(); return true; }
    const w = wish(); if (w != null && !!h.held !== w && free()) { await S(.25 + lag * .5); const v = wish(); if (v != null) { M.f = G.time; await flipTo(v); } return true; } return false;
  };
  return p;
}
