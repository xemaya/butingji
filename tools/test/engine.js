// 星形发动机四场的新玩法，教给 play.js 的那只手。只在本地用，不发布
//   import { drive } from './engine.js';   await drive(player); await player.game(540);
// 按 js/episode.js 的场次自己分辨打法。只看画面上有的东西（哪个缸亮着、水漫到哪、烟往哪偏、键上写什么），动作全走 player 的点、拖、画圈，不碰游戏状态
//   way   'rule' 照这一场的规则打（默认）    'blind' 不理新规则，只管修，头像红了才换边
//         'order' 第一场：懂换边、懂护火种，就是不管先后    'rush' 第一场：先后都对，雨墙里照样换边
//           'board' 第二场：信气象台的箭头    'dry' 第二场：漏油全修掉，只剩沙子可看
//           第三场：'blind' 见坏就修，看见空缸就拆一个好的补上，不看气泡；'order' 知道要扶平，可是随手拆、随手装
//         'idle' 两场都有：一下都不碰    'keys' 两场都有：台词点过去，键照规则按，坏处一处不修    'once' 两场都有：只修头一处，后面的不修，键照规则按
//   每个动作还是乘 player.slow；think 每一步动手前多想几秒，手慢的人写 1
const sd = k => k ? k < 5 ? 1 : 0 : -1;
export async function drive(p, { way = 'rule', think = 0 } = {}) {
  if(p.w.JH.G.ep?.id===4){
    const {driveRescue}=await import('./delivery-flight.js');
    return driveRescue(p,{way,think});
  }
  const G = () => p.w.JH.G, E = () => G().ep, id = () => E() ? E().id : 0, live = () => p.hud.on && p.hud.host.live() && !p.hud.calling, own = f => (...a) => f.apply(p, a);
  const base = { story: own(p.story), spot: own(p.spot), near: own(p.near), fix: own(p.fix), work: own(p.work), flip: own(p.flip) }, seen = new Map(), still = {}; let leapt = 0, wantT = 0, was = null, lag = .5; p.drove = way;
  const shy = () => p.hud.les || p.hud.stuck || p.hud.one; // 键收着、正在教，都不自己换
  // 这一刻看得出该吹哪边：0 左 1 右 null 不用动
  const want = () => {
    const e = E(); if (!e || !live() || shy()) return null; const s = G().sim;
    if (id() === 1) { // 雨墙里护着火种不换；火种迎着雨了，马上换回去。平时干的缸隔壁有火、就是有风，才换；没风这边还有挨着火的坏处，先修完
      if (way === 'blind') return null; if (!(e.wall > 0)) leapt = 0; else if (way === 'rush') return leapt === e.seed + 1 ? null : s.side ^ 1; else return e.dying ? s.side ^ 1 : null; const near = k => [1, 8].some(d => e.lit[(k + d) % 9]), L = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(k => e.waits(k) && k); if (!L.length || p.look.t && !p.look.t.done) return null;
      return !(e.wall > 0) && [1, 2, 3, 4, 5, 6, 7, 8].some(k => sd(k) !== s.side && e.bad(k) && near(k)) ? null : s.side ^ 1; }
    if (id() === 2) { if (way === 'blind') return null; let d = null; if (way === 'board') d = e.board; else if ((e.leaks.length || e.fire) && Math.abs(e.w) > .35) d = e.w > 0 ? 1 : 0; else if (e.dust > .5) d = e.dusty > 0 ? 1 : 0; return d != null && d !== s.side ? d : null; } // 烟偏过去了；没有烟就看沙子
    if (id() === 3) { const h = e.hot; return h && e.tilt && !p.look.t && h.t > 1 && way !== 'blind' && way !== 'order' && sd(h.k) !== (e.tilt > 0 ? 1 : 0) && leapt !== e.nb ? s.side ^ 1 : null; } // 歪着、又要炸另一边：换边，让气泡那边炸，炸完就平
    return null;
  };
  // 眼睛看见以后过一小会儿手才动
  const step = p.step.bind(p); p.step = async (n = 1) => { for (let i = 0; i < n; i++) { await step(1); const d = want(); if (d == null || d !== was) { was = d; wantT = 0; lag = .35 + Math.random() * .4; } else wantT += 1 / 60; } };
  const due = () => was != null && wantT > lag * p.slow;
  p.near = () => due() || base.near(); // 手上的活先停，松开去换边
  p.story = async () => { if (due()) { if (id() === 2 && p.look.t && p.thumb.on) p.thumb.up(); await base.flip(); if (id() === 1 && E().wall > 0) leapt = E().seed + 1; if (id() === 3) leapt = E().nb; was = null; wantT = 0; return true; } return base.story(); };
  // 第三场：能动的缸不算坏处，画面上是绿方括号和蓝加号。照规则：气泡在哪边，没备件就拆哪边的，有备件就装另一边
  const slot = () => {
    const e = E(), F = G().faults.filter(f => f.slot && !f.done && !f.shut), one = L => L[Math.floor(Math.random() * L.length)], fit = F.filter(f => !e.on[f.k]), good = F.filter(f => e.on[f.k]), up = e.tilt > 0 ? 1 : 0; if (!F.length) return null; if (way === 'blind') { const h = fit.filter(f => f.k !== still.k); return e.spare ? one(h.length ? h : fit) : [0, 1, 2, 3, 4, 5, 6, 7, 8].some(k => !e.on[k]) ? one(good) : null; }
    if (!e.tilt) return null; if (way === 'order') return e.spare && fit.length ? one(fit) : one(good); const low = fit.filter(f => sd(f.k) === (up ^ 1)); if (e.spare && low.length) return one(low); const L = good.filter(f => sd(f.k) === up), hot = L.find(f => e.real.some(b => b.k === f.k)), see = L.filter(f => e.pair.includes(f.k)); return hot || one(see.length ? see : L) || null;
  };
  // 先修哪处
  p.spot = () => {
    // 坠机演出仍显示发动机，交互已经结束。不要把画面里的旧插槽当成下一步。
    if (G().over || G().state !== 'play') return null;
    if (id() === 3 && !p.look.t) { if (want() != null) return null; if (still.t && !still.t.done && !still.t.shut && E().on[still.t.k] === still.on && (way === 'blind' || E().tilt && E().tilt > 0 === still.up)) return still.t && { t: still.t }; const f = way === 'blind' && p.look.d.spots?.length && Math.random() < .5 ? null : slot(); if (f) { still.t = f; still.on = E().on[f.k]; still.up = E().tilt > 0; if (still.on) still.k = f.k; return { t: f }; } }
    const S = (p.look.d.spots || []).filter(s => p.clear(s)); if (way === 'dry' && id() === 2 && !S.length && E().kept && !E().kept.shut) return { t: E().kept, dry: 1 }; if (!S.length || id() !== 1) return base.spot();
    if (way !== 'rule' && way !== 'rush') { const t = E().mine && S.find(s => s.t === E().mine); if (t) return t; const q = S[Math.floor(Math.random() * S.length)]; E().mine = q.t; return q; } // 乱序：随手挑一处，修到底
    const e = E(), on = k => (k + 9) % 9, fire = k => [1, 8].some(d => e.lit[on(k + d)]), cost = f => (fire(f.k) ? 0 : [1, 8].some(d => !e.bad(on(f.k + d)) && fire(on(f.k + d))) ? 10 : 50) + (sd(f.k) === G().sim.side ? 3 : 0) + f.steps.length - f.st; const q = S.slice().sort((a, b) => cost(a.t) - cost(b.t))[0]; if (e.wall > 2 && cost(q.t) >= 10) return null; // 雨墙里别的修了也白修，等火种那圈快走完
    if (cost(q.t) >= 10 && !(e.wall > 0) && e.t - (still.t || -9) > 4) still.t = e.t; if (cost(q.t) >= 10 && !(e.wall > 0) && e.t - still.t < 1.6) return null; return q; // 挨着响缸的先修；火正往那边传、键正要换，等一下看清楚
  };
  p.fix = async s => {
    if (s.t.slot && !p.look.t) { const h = p.hud, f = s.t; if (await ponder(f)) return true; if (h.tool !== 1) { await p.sec(.5 * p.slow); await p.tool(1); } if (f.want && !h.got) { if (h.pt) await p.grab(); if (!h.got) return false; } await p.sec(.45 * p.slow); await p.until(() => h.host.ready(), 2); if (f.done || f.shut) return false; const q = G().scr(f.a()); await p.tap(q.x + (Math.random() - .5) * 18, q.y + (Math.random() - .5) * 18); await p.sec(.35); return !!p.look.t; }
    if (s.dry && !p.look.t) { if (p.hud.tool !== 0) await p.tool(0); const q = G().scr(s.t.a()); await p.tap(q.x, q.y); await p.sec(.35); return !!p.look.t; }
    if (await ponder(s.t)) return true; return base.fix(s); };
  if (way === 'once') { const f0 = p.spot; let one = null; p.spot = () => { if (one && one.done) return null; const q = one ? { t: one } : f0(); if (q) one = q.t; return one && !p.look.t && !one.slot ? (p.look.d.spots || []).find(s => s.t === one) || null : q; }; }
  // 不修东西的两种人：手指不碰坏处，也不点故障牌。一下都不碰的，连台词和教学也不点
  if (way === 'idle' || way === 'keys') { const no = async () => false; p.spot = () => null; p.card = p.blank = p.tool = p.hunt = p.shoot = p.wipe = no; if (way === 'idle') p.story = no; }
  // 每一步想一回：找坏处算头一步，咬住以后换步骤再想
  const ponder = async t => { if (!think || !t || seen.get(t) === t.st) return false; seen.set(t, t.st); await p.until(due, think * (.7 + Math.random() * .6)); return due(); };
  p.work = async t => { if (await ponder(t)) return; return base.work(t); };
  return p;
}
