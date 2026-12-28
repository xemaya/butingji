import * as ep1 from './sub1.js';
import * as ep2 from './sub2.js';
import * as ep3 from './sub3.js';
import * as ep4 from './sub4.js';
const hands={e1:ep1,e2:ep2,e3:ep3,e4:ep4};
// 深潜器四场短篇的手：给 play.js 的 Player 补上这一章才有的左手。只用真手势（点键、点工具、点坏处、拖），不改游戏里的任何数
//   import { drive } from './sub.js';   await drive(player);   await player.game(300);
//   plan   左手怎么打。mix 看船况和前面的距离自己选；fix 每次先停下修好再走；rush 能冲就先冲到石头后面再修
//          push 只顾推进；hover 只顾悬停；idle 两只手都不动；mash 乱切档；bare 左手照 mix，右手漏口一个都不修；lamp 只照着亮起来的提示点
//   real   (x, y) => 真触点。给了就用它点左下角的键，不给就发合成事件
//   think  每次换工具、换档以前多想几秒，手慢的人写 1
// 眼睛看的都是画面上有的：右上角侧视图里的绿线、石头、灯、水头，管子有多紧，舱里的水有多深
const V0 = 7.5;
export async function drive(p, { plan = 'mix', think = 0, real = null } = {}) {
  const w = p.w, G = w.JH.G, hud = p.hud, tool0 = p.tool.bind(p), spot0 = p.spot.bind(p), story0 = p.story.bind(p), fix0 = p.fix.bind(p); let react = 0, t0 = 0, mash = 1, want = null, finger = null; p.raceCrew = true; p.plan = plan; p.flips = 0;
  p.tool = async k => { if (think) await p.sec(think * (.6 + Math.random() * .8)); await tool0(k); };
  if (plan === 'idle') { p.story = async () => { if (hud.calling || hud.les) return story0(); return false; }; p.spot = () => undefined; p.fix = async () => { await p.sec(.2); return false; }; p.card = p.blank = async () => { await p.sec(.2); }; }
  if (plan === 'bare') { p.spot = () => { const L = (p.look.d.spots || []).filter(s => p.clear(s) && !(s.t.flow && s.t.k >= 0)); return L.find(s => s.top) || L[0]; }; p.card = async () => { await p.sec(.3); }; }
  // 第三场：灯照着的时候，手上那件会响就松手，等灯走了再接着；没声的活照干。画面上看得见：四边亮着、提示写着“先停手”
  if (!['push', 'idle'].includes(plan)) { const loud = t => !!(t && !t.done && !t.aid && G.E?.mute?.(t) && G.E.id === 'e3'), work0 = p.work.bind(p), near0 = p.near.bind(p), spot1 = p.spot.bind(p); p.near = () => near0() || loud(p.look.t); p.work = async t => { if (loud(t)) { await p.sec(.2); return; } return work0(t); }; p.spot = () => { const s = spot1(); return s && loud(s.t) ? undefined : s; }; }
  // 推进着扣不上的（字条上写着“悬停，才扣得上”），先不去点
  { const s1 = p.spot.bind(p); p.spot = () => { const s = s1(); return s && s.t.constructor.name === 'Tap' && s.t.free === false ? undefined : s; }; }
  // 左手是另一根手指：右手在修，它照样点
  p.crewStep = (dt = 1 / 60) => {
    if (finger) { if ((finger.left -= dt) > 0) return; finger.t.dispatchEvent(new w.PointerEvent('pointerup', { ...finger.e, buttons: 0 })); finger = null; return; }
    const E = G.E; if (plan === 'idle' || !E || !hud.on || hud.calling || hud.les || hud.stuck || hud.one || hud.palBusy || hud.pid != null || !hud.host.live()) { react = 0; return; }
    if (plan === 'mash') { if ((mash -= dt) > 0) return; mash = .5 + Math.random() * 1.3; want = !hud.held; } else want = pilot(E, plan); if (want == null || want === !!hud.held) { react = 0; return; } if (plan !== 'mash' && (react += dt) < .40 * p.slow + think * .8) return; react = 0;
    const r = hud.e.pal.querySelector('.ring').getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, t = w.document.elementFromPoint(x, y); if (!hud.e.pal.contains(t)) return; p.flips++; p.taps++; if (real) { react = -.35; real(x, y); return; } const e = { pointerId: 8, pointerType: 'touch', isPrimary: false, button: 0, buttons: 1, bubbles: true, cancelable: true, clientX: x, clientY: y }; finger = { t, e, left: .066 }; t.dispatchEvent(new w.PointerEvent('pointerdown', e));
  };
  const leaks = () => G.faults.filter(f => !f.done && !f.blind && f.flow && f.k >= 0 && f.flow() > .012);
  function pilot(E, plan) {
    const s = G.sim, on = hud.held; if (plan === 'push') return true; if (plan === 'hover') return false; if (plan === 'lamp') { const k = hud.e.pal.classList; return k.contains('ask') || k.contains('recommend') || k.contains('hot') ? !on : on; } const own=hands[E.id]?.pilot?.(E,s,on,plan,p); if(own!==undefined)return own; return (EYES[E.id] || (() => false))(E, s, on, plan === 'bare' ? 'rush' : plan);
  }
  const wet = s => Math.max(...s.lv.slice(0, 4)), EYES = {
    // 敲门声：绿线够得着下一块石头就走，石头要砸下来就在檐下等；接人时管子一紧就跟，松了就停
    e1(E, s, on, plan) {
      if (E.phase) { if (E.off || E.end_) return false; if (E.joined) return on ? E.tight > .28 : E.tight > .58; return on ? E.gap > 5.8 : E.gap > 8.4; }
      const r = E.reach(), k = E.fk ?? -20, x = E.x, need = (74 - x) / V0 + .8, fall = k < 0 ? -k : k < 1.4 ? 0 : 10 - k, eave = x > 31 && x < 56, before = x <= 31, line = (n) => r > n;
      if (before) { if (on) return r > 9; return plan === 'fix' ? !leaks().length && wet(s) < .10 : plan === 'rush' ? line(36 - x + 1) : line(40 - x + 4) || !leaks().length && wet(s) < .2; }
      if (eave) { const go = (k > .8 || fall > need) && r > 74 - x + 5; if (on) return go && !(plan !== 'rush' && leaks().length) || x < 46 && r > 10 && !leaks().length; if (!go && !leaks().length && x < 44 && r > 16) return true; /* 等的时候往檐口再挪一点 */ return go && (!leaks().length || plan === 'rush') && (plan !== 'fix' || wet(s) < .12); }
      if (on) return r > 7 || x < 74 && s.lv[4] < .3; return r > Math.min(40, E.gap - 4);
    },
    // 那块漆：绿线和水头一起看。下一座管墩赶得到就走，赶不到就在背水处等；到了管口，水头来就顶住
    e2(E, s, on, plan) {
      const T = E.T, w = E.wave, k = w ? w.t - T : 9, live = k <= 0, rest = w ? w.t + w.d - T : 0; if (E.end_) return false; if (E.phase) return !(wet(s) > .61) && (E.gap > (on ? .3 : 1) || live || k < .5);
      const x = E.x, r = E.reach(), S = E.stops, here = S.find(q => x >= q.a && x <= q.b), nx = S.find(q => q.a > x + (here ? 6 : 0)), to = (nx ? nx.a + 2.5 : 139) - x, need = to / V0 / (E.scrap ? .5 : 1) + .7, dry = !leaks().length;
      if (here) { const safe = live ? rest < .15 || dry && plan !== 'fix' : k > need - (w.d < 3 || dry && plan !== 'fix' ? 9 : 0); if (on && x < here.b - 2) return true; if (plan !== 'rush' && !dry && !(plan === 'mix' && r > to + 12)) return false; if (plan === 'fix' && wet(s) > .2) return false; return safe && r > to * .92; }
      if (on) return r > 4; return r > 14 && !(live && rest > 2.6 && x < 5);
    },
    // 别出声：光离得远就推，绿线够得着才走；灯照到以前停桨。最后那段没石头，推进引它出钩
    e3(E, s, on, plan) {
      if (E.dead) return !E.cine; if (E.snag) return false; if (E.lure) return !E.stray_; const x = E.x, r = E.reach(), S = E.stops, here = E.under(), k = E.eta, nx = S.find(q => q.a0 > x + (here ? 6 : 0)), to = (nx ? nx.a0 + 3 : 133) - x, need = to / V0 + .7, dry = !leaks().length, stale = E.stay >= 2;
      if (E.lit) return false; const near = E.over_us || k < (on ? .45 : 1.2); if (here) { if (on && x < here.b0 - 3) return true; if (E.over_us) return false; if (plan === 'fix' && (!dry || wet(s) > .25) && !stale) return false; if (plan === 'mix' && !dry && r < to + 10 && !stale) return false; return k > (plan === 'fix' ? need : need - 2.5) && r > to * .9; }
      if (near) return false; if (on) return r > 4; return r > 14;
    },
    // 看清楚：沉的时候推进顶着；往上走时看黄弧和电量，载人球的弧走过一半多就停下来抽，抽下去接着推
    e4(E, s, on, plan) {
      const u = E.up; if (E.out) return false; if (!u) return true; const b = u.gas[4], arcs = Math.max(...u.gas.slice(0, 4)), low = u.bat < .16, final = u.h < 90 && b + .06 * u.h / 15 < .92;
      if (final) return true; if (plan === 'fix') return b < .50 && arcs < .3; if (plan === 'rush') return on ? b < .82 && arcs < .9 : b < .50; return on ? b < (low ? .84 : .62) && arcs < .72 : b < .50 && arcs < .72;
    },
  };
  await hands[G.E.id]?.setup?.(p,{plan,think,real});
  return p;
}
