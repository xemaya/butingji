// 深潜器四场短篇的手：给 play.js 的 Player 补上这一章才有的判断。只用真手势（点键、点工具、点坏处、拖），不改游戏里的任何数
//   import { drive } from './sub.js';   await drive(player);   await player.game(540);
//   rule   真：照这一场的规则打。假：不理规则，只管修：见漏就关门、见坏就修、修完再开门
//   door   'shut' 一直关着门，'open' 一直开着门，别的照 rule 打。第四场验“一直关门必须输”用
//   think  每次换工具、换门以前多想几秒，手慢的人写 1
// 眼睛看的都是画面上有的：小图里的水、窗里的人、爪子离管口多远。照规则打不用分场：每一场什么时候该换门、哪处该修，画面上都标着
const SILL = .5;
export async function drive(p, { rule = true, think = 0, door = '' } = {}) {
  const G = p.w.JH.G, hud = p.hud, L = p.look, tool0 = p.tool.bind(p), flip0 = p.flip.bind(p), story0 = p.story.bind(p), spot0 = p.spot.bind(p);
  p.tool = async k => { if (think) await p.sec(think * (.6 + Math.random() * .8)); await tool0(k); }; p.flip = async () => { if (think) await p.sec(think * (.4 + Math.random() * .4)); await flip0(); };
  const lv = () => G.sim.lv, ready = () => hud.on && !hud.calling && !hud.les && !hud.one && !hud.stuck && hud.host.live(), act = () => L.d.act;
  if (door) { const to = door === 'shut'; p.story = async () => { if (G.E?.id === 'e4' && !G.sim.up) return story0(); /* 主阀那段照常 */ const a = act(); if (a) a.want = false; hud.e.pal.classList.remove('ask'); if (a && !a.stuck && ready() && !!hud.held !== to) { await p.flip(); return true; } return story0(); }; }
  // 第三场：灯照着的时候，手上那件会响就松手，等灯走了再接着；没声的活照干。画面上看得见：四边亮着、提示写着“先停手”
  if (rule) {
    const lit = () => !!G.E?.on, noisy = t => !!(t && G.E?.mute?.(t)), work0 = p.work.bind(p), near0 = p.near.bind(p);
    p.near = () => near0() || noisy(L.t); p.work = async t => { if (noisy(t)) { await p.sec(.2); return; } return work0(t); };
    p.spot = () => { const s = spot0(); return s && noisy(s.t) ? undefined : s; };
    return p; // 其余的，该换门的时候键会闪、旁边有字，留着别堵的不闪：照着做就是照规则打
  }

  // 不理规则：老习惯。漏得凶就关门，修好、抽干再开；闷过红线也开
  const leaks = () => G.faults.filter(f => !f.done && !f.blind && f.flow && f.flow() > .03), habit = async () => {
    const a = act(); if (!a || a.stuck || !ready()) return false; const F = leaks(), wet = !!G.e.sea || F.some(f => lv()[f.k] > (f.flow() > .1 ? .10 : .30)), to = hud.held ? !(a.v > .70 || !F.length && lv().every(v => v < SILL + .06)) : wet && a.v < .40;
    if (to === !!hud.held) return false; await p.sec(.4 * p.slow); if (ready() && to !== !!hud.held) await p.flip(); return true;
  };
  p.story = async () => { const a = act(); if (a) a.want = false; hud.e.pal.classList.remove('ask'); if (await habit()) return true; return story0(); };
  // 叫他留着的也照修，叫他反着拧开的不理
  p.spot = () => { if (!hud.host.ready()) return spot0(); const S = G.faults.filter(f => !f.done && !f.blind && !f.back && f.t > .5 && f.view === G.view).map(t => ({ t, ...G.scr(t.a()) })).filter(s => p.clear(s)); if (!S.length) return undefined; const top = S.find(s => s.t === G.lead()); return top || S.sort((a, b) => (b.t.flow ? b.t.flow() : .02) - (a.t.flow ? a.t.flow() : .02))[0]; };
  const fix0 = p.fix.bind(p); p.fix = async s => { if (L.t || (L.d.spots || []).some(q => q.t === s.t)) return fix0(s); await p.sec(.5 * p.slow); const k = p.need(s.t); if (hud.tool !== k) await p.tool(k); await p.until(() => hud.host.ready(), 2); const q = G.scr(s.t.a()); if (!hud.host.ready() || !p.clear(q)) return false; await p.tap(q.x, q.y); await p.sec(.35); return L.t === s.t ? fix0(s) : false; };
  return p;
}
