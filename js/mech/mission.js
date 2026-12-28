// 四场的事件单。只排“什么时候坏什么、什么算走完”，怎么抬怎么落由玩家定。
import { G } from './game.js';
import { Pin, Seized, Remote, Leak, Refill, Blaze, Probe, Splice, Strap, Limit, Shed, Stump, Press } from './faults.js';
import { S as A } from './audio.js';
const put = (F, ...a) => G.add(new F(...a)), has = F => G.faults.some(f => f instanceof F && !f.done), still = () => G.sim.phase === 'stand', walked = n => () => G.sim.steps >= n;

// 一、跛行：这一次撑住，干多少活
function* limp() {
  const s = G.sim; s.cells = 2; G.stage = 1; yield .4; put(Pin, 'knee'); yield walked(1); G.yell('好，走起来了。下一步先看看后腿。', 'joy'); yield .7;
  G.stage = 2; put(Leak); G.yell('后腿漏油了！它撑不住太久。', 'panic'); yield 1.4; put(Pin, 'ankle'); yield walked(2); yield .5;
  G.stage = 3; s.swayOn = 1; put(Blaze); G.yell('火烧到油管了！', 'panic'); A.groan(); yield .5; put(Seized, 'hip'); yield 1.6; put(Pin, 'knee'); G.yell('还剩两只，一口气拔，还是歇一次？', 'alert'); yield walked(3); yield .5;
  G.stage = 4; s.cells = 3; put(Refill); yield .3; put(Remote); G.yell('原来是这个盒子锁住了腿！', 'alert'); yield () => s.home;
}
// 二、如履薄冰：好桥板自己踩，还是留给后脚
function* ice() {
  const s = G.sim; yield .4; let said = 0, fire = 0, oil = 0; G.scan = () => { const L = s.lead, a = s.plant[L].b; return [a + .55, a + (L === 'rf' ? 4.6 : 3.3)]; };
  for (;;) {
    yield still; if (s.home) return; if (s.jam) { put(Splice, s.jam.b, true); G.yell('后脚陷下去了！先焊根梁垫住。', 'panic'); yield () => !s.jam; continue; }
    if (!has(Probe) && s.plant[s.lead].b < 17 && !s.seenTo(Math.min(17.5, s.plant[s.lead].b + 1.9))) put(Probe); if (s.steps === 0 && !said) { said = 1; } if (s.steps >= 1 && said < 2) { said = 2; G.yell('轮到后脚了。它背着舱，窄梁托不住它。', 'alert'); }
    if (s.steps >= 2 && !fire) { fire = 1; put(Blaze); G.yell('舱后头着火了！', 'panic'); } if (s.steps >= 4 && !oil) { oil = 1; put(Leak); G.yell('后腿又漏油了，抬不了太久。', 'alert'); }
    const gap = s.lead === 'rr' && !s.beams.some(m => !m.broken && m.kind !== 'N' && m.b > s.plant.rr.b + .5 && m.b < s.plant.rr.b + 3.3) && s.plant.rr.b + 2.95 < 17.8, lost = gap && s.beams.find(m => m.broken && m.b > s.plant.rr.b + .5 && m.b < s.plant.rr.b + 3.3); if (lost && !G.faults.some(f => f.again && !f.done)) { put(Splice, lost.b, false, true); G.yell('后脚前头没梁了。把踩断的那根重新搭上！', 'alert'); }
    const h = s.beams.find(m => m.kind === 'H' && m.seen && !m.broken && !m.fix); if (h && !has(Splice)) { h.fix = 1; put(Splice, h.b); if (!G.saidH) { G.saidH = 1; G.yell('黄的那根断了一半，踩一脚就没了。焊牢，后脚才有得踩。', 'alert'); } }
    const n = s.steps, seen = s.scans.length, j = s.beams.filter(m => m.fix).length; yield () => s.steps > n || s.jam || s.home || still() && (s.scans.length !== seen || s.beams.filter(m => m.kind === 'H' && m.seen && !m.broken && !m.fix).length && !has(Splice)); yield .25;
  }
}
// 三、偏载：借哪一下晃，把舱收回来
function* tilt() {
  const s = G.sim; yield .4; put(Strap, 0); yield walked(1); yield .4; G.yell('抬右脚，舱就往回滑。带子一松，马上收！', 'alert');
  yield walked(2); put(Leak); G.yell('后腿漏油，撑不久了。', 'alert'); yield () => s.strap[0] >= 1; yield .4; put(Strap, 1); G.yell('还有后头那条，也断了。', 'alert');
  yield walked(3); s.swayOn = 1; put(Blaze); G.yell('火追上来了！', 'panic'); yield () => s.home && s.strap[0] >= 1 && s.strap[1] >= 1;
}
// 四、最后一步：再修它一次，还是现在就卸
function* last() {
  const s = G.sim; yield .4; let fixes = 0, late = 0, cut = false; put(Shed); put(Limit, 2);
  for (;;) {
    const n = s.steps; yield () => s.steps > n || s.gone !== cut || s.good > 0 && !fixes || s.ashore; if (s.ashore) return; if (s.gone && !cut) { G.cutAt = s.steps; G.late = late; put(Stump); } cut = s.gone; if (cut && !G.pressed && !s.leaving && !s.cross && s.steps >= G.cutAt + 2) { G.pressed = 1; put(Press); G.yell('油压在掉，补一管！', 'alert'); } if (s.good > 0 && fixes < 1) fixes = 1;
    if (s.steps === 2 && !G.fired) { G.fired = 1; put(Blaze); G.yell('舱后头着火了！', 'panic'); }
    if (!s.gone && s.good <= 0 && !has(Limit) && fixes < 2 && !s.atEdge && s.steps > n) { fixes = 2; put(Limit, 1); G.yell('又锁上了！再修，只够走一步。', 'alert'); }
    if (!s.gone && !late && s.nose > s.edge - 7) { late = 1; s.gap = 2.5; G.body.world.chasm(s.edge); s.open = 1; A.thunder(); s.dip = .5; s.shake = 1; G.yell('桥头裂开了！得腾出一步大的。', 'panic'); }
    if (s.gone && !s.open) { s.open = 1; G.body.world.chasm(s.edge); }
    if (!s.gone && s.atEdge && !G.saidEdge) { G.saidEdge = 1; G.yell('拖着它跨不过去。卸了它！', 'alert'); }
  }
}
export const mission = ep => (function* () { yield* [limp, ice, tilt, last][ep - 1](); yield .35; G.win(); })();
