// 火箭四场的打法，接在 play.js 那双手上：const p = drive(new Player(win), { way: 'rule' }); await p.game(200)
//   way   'rule' 照规则打；另一种能赢的打法见各场（'both' 'below' 'four' 'climb' 'slow2'）
//         'push' 只顾点火；'keep' 只顾关火，不点；'mash' 键乱切，看见什么修什么；'idle' 什么都不做。后四种都不许赢
//   lag   每一步多想几秒。慢手用 1
//   from  只给第三场对照用：{ left, fuel } 跳过两只侧爪，从还能滑几秒、剩多少油开始甩主爪
// 只看画面上有的（圈、故障牌、小图、键上的字、目标那行字），只用手指点和划；不改游戏里的任何东西
export { realTouch } from './thumb.js';
export function drive(p, { way = 'rule', lag = 0, log, from } = {}) {
  const h = p.hud, L = p.look, G = () => p.w.JH.G, E = () => G().ep, ep = () => E() ? E().id : 0, er = a => (Math.random() - .5) * a, S = t => p.sec(t * p.slow), think = (t = .4) => S(t + lag);
  const free = () => h.on && !h.calling && !h.les && !h.one && h.host.ready() && h.host.live(), rings = () => (L.d.spots || []).filter(s => p.clear(s)), goal = () => L.d.objective || '', key = () => h.e.pal.lastChild.textContent;
  const story = p.story.bind(p), fix = p.fix.bind(p), spot = p.spot.bind(p); let on = null, M = {}; if (lag) p.fix = async s => { await p.sec(lag); return fix(s); };
  const press = async (t = .35) => { await think(t); if (h.host.live() && !h.les && !h.palBusy) await p.flip(); return true; }, wait = async (n = 6) => { await p.step(n); return true; };
  // 拿第 k 件，点画面上的一点
  const at = async (k, v) => { if (h.tool !== k) { await think(.4); await p.tool(k); } await S(.35); await p.until(() => h.host.ready(), 2); const s = G().scr(v); await p.tap(s.x + er(18), s.y + er(18)); await p.sec(.35); return !!L.t; };
  const note = t => { if (log && M.note !== t) { M.note = t; log(G().time.toFixed(1) + ' ' + t); } };

  // 一、点火看漏，看清了关火，照霜印去修；试够了关火，松开同一路的备用接头，消了再拧紧，自己点火
  const one = async () => {
    const e = E(), g = goal(), R = rings(); note(g);
    if (way === 'push') { if (L.t) { await p.blank(); return true; } if (!h.held) return press(.1); return wait(); }
    if (way === 'mash') { M.k = (M.k || 0) + 1; if (M.k % 3 === 1) return press(.1); if (R.length && !L.t) return false; return L.t ? false : wait(20); }
    if (way === 'keep' && !h.held && !R.length && !L.t) return wait(); if (L.t) return h.held ? press(.2) : false;
    if (h.held) { if (/关火$/.test(g) && !/再/.test(g)) return press(.5); const need = way === 'both' ? Math.min(2, (M.all || 0) + 2) : 1; if (R.length >= need || way === 'both' && R.length && e.bad > .5) { M.seen = (M.seen || 0) + 1; if (M.seen > 8) { M.seen = 0; return press(.5); } } return wait(); }
    if (/松开/.test(g)) { await think(.9); if (goal() !== g) return true; await at(0, e.vents[e.bulge.z].pos); return true; } if (/等/.test(g)) return wait();
    if (R.length) return false; if (way === 'keep') return wait(); if (/试车|升空/.test(g)) return press(.3); return wait();
  };
  const low3 = e => !h.held && !e.off && e.c.left < 4.2;
  // 三、油在哪头就修另一头：rule 先点火修左头，below 先关火修右头。然后关火等油漂远，点火砸主爪：漂满松两齿；four 每回只漂一半，松一齿。最后点着火够到绿窗
  const three = async () => {
    const e = E(), g = goal(), o = e.claws.filter(f => !f.done), c = e.c; note(g); if (!e.grab) return wait(3);
    if (from && !M.from && !e.main) { M.from = 1; if (!h.held) await p.flip(); e.u = e.v = e.top_ = 0; e.claws.forEach(f => { f.dead = true; f.o3.visible = false; }); e.arms.forEach(a => { a.userData.go = 1; }); e.claws = [0, 1].map(z => ({ z, st: 2, done: true })); e.fuel = from.fuel; e.tug = 0; e.jump = from.left; }
    if (e.jump && e.main) { e.tug = 0; e.c.r = e.c.x + e.jump; e.fuel = from.fuel; e.jump = 0; } // 主爪一收紧就摆成要比的开局：点着火、油在箱底
    if (way === 'push') { if (L.t) { await p.blank(); return true; } if (!h.held) return press(.1); return wait(); }
    if (way === 'mash') { M.k = (M.k || 0) + 1; if (M.k % 3 === 1) return press(.1); if (rings().length && !L.t) return false; return L.t ? false : wait(20); }
    if (way === 'keep') { if (h.held) return press(.1); if (L.t) return false; return rings().some(s => s.f && s.f.air) ? false : wait(); }
    const low = low3(e); if (L.t && L.t.kin !== 'Claw') return false; if (low && !e.main) { M.up = 1; return press(.05); } if (M.up && c.left > 8) M.up = 0;
    if (o.length) { // 先修哪边：手上拔到一半的先焊完；刚被催着点了火，就修这会儿露出来的
      const q = G().cur, t = L.t && L.t.kin === 'Claw' && L.t.st ? L.t : q && q.kin === 'Claw' && q.st && !q.done && q.air ? q : M.up && e.side ? e.side : o.length > 1 ? o.find(f => f.z === (way === 'below' ? 1 : 0)) : o[0], need = t.z === 0; if (h.held !== need && !(M.up && !need)) return press(.3); if (!t.air) return wait(3); if (L.t && L.t !== t) { await p.blank(); return true; } M.aim = t; return false;
    }
    if (e.main) {
      const cost = k => k * (.7 + [0, .1, .3, .6, 1.3][e.teeth]) + .3, short = h.held ? M.short = way === 'four' || !from && e.teeth === 4 && c.left < cost(2.95) : M.short, want = short ? .45 : .9; // 四格全咬着时光点火拉不长，“砸两格”写着来不及，就先砸一格
      if (h.held) { if (e.u > .01 || c.left < cost(short ? 1.7 : 2.95)) return wait(3); return press(.2); }
      if (e.peak >= want || c.left < .5) { await S(.12 + lag * .15); await p.flip(); return true; } return wait(1);
    }
    if (e.off && !h.held && !e.safe) return press(.2); return wait();
  };
  // 二、点着火虚线变长、震动也往下泵跑：rule 多烧一会儿，一次滑行两头都夹；slow2 只求够夹一头，补一回火再夹另一头；late 一直烧到泵壳发颤，先冻一下；long 困住以后还一直烧，把夹座震掉，再夹回去。困住以后点着火照、关了火切，盖好点火
  const two = async () => {
    const e = E(), g = goal(), c = e.c, a = e.way(e.w.d), f = e.shaker; note(g); if (!e.live || e.safe) return wait(3);
    if (way === 'push') { if (L.t) { await p.blank(); return true; } if (!h.held) return press(.1); return wait(); }
    if (way === 'mash') { M.k = (M.k || 0) + 1; if (M.k % 3 === 1) return press(.1); if (rings().length && !L.t) return false; return L.t ? false : wait(20); }
    if (way === 'keep') { if (h.held) return press(.1); return L.t || rings().length ? false : wait(); }
    const one_ = 4.6 + lag * 2.6, out = f && !e.calm && !e.trapped;
    if (h.held) {
      if (way === 'late' && !e.ices && !e.n) return a.far < 1.05 ? press(.02) : wait(1); if (way === 'long' && f && !M.long) { if (out) { M.long = 1; return press(.2); } return wait(); }
      if (out) return c.left >= one_ || a.far < 1.45 ? press(.15) : wait(2);
      if (e.shut) return wait(); if (f && f.blind) { if (h.tool !== 4) { await think(.5); await p.tool(4); await p.sec(.6); return true; } if (L.d.hunt) { await p.hunt(); return true; } return wait(3); }
      const want = f ? (f.done ? 5 + lag * 2 : 10 + lag * 4) : way === 'slow2' || e.n ? one_ : one_ * 2 - 1; if (c.left >= want || !a.stop && a.far < 1.45 + lag * .5) return press(.15); return wait(2);
    }
    if (e.low && !(L.t && L.t.p > .6)) return press(.05); if (L.t || e.shut && rings().length) return false; if (f && f.blind && !out || e.shut) return press(.25); if (!f && !e.trapped && c.left < one_ * .55 && !(e.frost && c.left > 2.6)) return press(.1); if (rings().length) return false; return wait(3);
  };
  // 四、看右上角还能安静几秒、这句还差几秒：rule 够听完一句才关火；climb 先一口气烧得更远；grab 随时关火抢着听，快掉了才点火。霜厚了先烤；断了频段拿探针照断爪
  const four = async () => {
    const e = E(), g = goal(), c = e.c; note(g); if (e.freeze || e.safe) return wait(3);
    if (way === 'push') { if (L.t) { await p.blank(); return true; } if (!h.held) return press(.1); return wait(); }
    if (way === 'mash') { M.k = (M.k || 0) + 1; if (M.k % 3 === 1) return press(.1); if (rings().length && !L.t) return false; return L.t ? false : wait(20); }
    if (way === 'keep') { if (h.held) return press(.1); return L.t || rings().length ? false : wait(); }
    const work = !!(e.dish && !e.dish.done || e.cut_), want = (work ? 5.5 + lag * 3 : 0) + (e.cut_ ? 0 : e.need + 1.3 + lag * .5), far = way === 'climb' ? Math.max(want, 11) : way === 'grab' ? 3.4 : want;
    if (h.held) { if (e.sent) return wait(); if (e.live && !e.inWin && c.win[0] > c.x + 1) return wait(); if (!e.live || e.quiet >= Math.min(far, (c.win[1] - c.x) / .5)) return press(.2); return wait(3); }
    if (e.frost >= 1) return false; if (e.sent) return press(.2); if (c.left < 2 && !(e.sending && e.need < c.left - .3) || e.live && !e.inWin && c.win[0] - c.x > c.left * .5 - 1) return press(.1);
    if (h.tool === 4 && L.d.hunt) { await p.hunt(); return true; } if (e.root_ && !e.root_.done && e.root_.blind && !L.t) { if (h.tool !== 4) { await think(.5); await p.tool(4); await p.sec(1); return true; } return false; }
    if (rings().length || L.t) return false; return wait(3);
  };
  const brain = { 1: one, 2: two, 3: three, 4: four };
  p.story = async () => {
    if (on !== G().ep) { on = G().ep; M = {}; } if (way === 'idle') return wait(); if (h.calling) return story(); if (h.les) { if (way === 'keep') return wait(); if (lag) await p.sec(lag); return story(); } if (h.one) return story();
    const f = brain[ep()]; if (!f) return story(); if (!free()) { if (L.t) return h.held && way !== 'push' ? f() : false; return wait(3); } return f();
  };
  // 第三场：油漫回来了、快掉下去了，就松手去管左下角的键；先修哪头由打法定，不是看见哪个修哪个
  p.near = () => { const e = E(); if ((ep() === 2 || ep() === 4) && way !== 'mash' && way !== 'keep' && !h.held && L.t && E().c.left < 1.6 && !(L.t.p > .6) && !(E().frost >= 1)) return true; return ep() === 3 && way !== 'mash' && way !== 'keep' && !!L.t && L.t.kin === 'Claw' && (!L.t.air || low3(e)); };
  p.spot = () => { const t = ep() === 3 && M.aim, s = t && !t.done && (L.d.spots || []).find(s => s.t === t && p.clear(s)); return s || spot(); }; void key; p.play = w => { way = w; M = {}; on = null; }; // 换一种打法接着打，试“输了再来”用
  return p;
}
