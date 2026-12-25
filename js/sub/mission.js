// 一场抢修的流程。生成器：产出数字就等几秒，产出函数就等到它为真
import { rnd } from '../kit.js';
import { S as A } from './audio.js';
import { G, NAME } from './game.js';
import { ELEC, GAS, MOTOR, PUMP } from './sim.js';
import { Flange, Rift, Pane, Valve, Chip, Fuse, Cell, Can, Bearing, Bolt, Cover, Main, Flood, Cap, Crack, Seat } from './faults.js';

const MAKE = { Fuse: why => new Fuse(why), Cell: () => new Cell() };
export const make = (n, w) => MAKE[n](w); // 连锁生出来的故障
const over = f => () => f.done, clear = () => () => !G.open_().length, pick = (...a) => a[Math.floor(Math.random() * a.length)];
const within = (sec, f) => { let t = 0; return d => (t += d) > sec || f(); }; // 等到条件成立，最多等 sec 秒

export function* mission() {
  const H = G.hard, s = G.sim, ok = k => !s.sealed[k], N = !H && !G.ui.best.n, tip = (t, m = 'alert') => { if (!H) G.say(t, m); }; yield 2; G.say('压载铁甩不掉，船在往下沉。'); yield 3.6; // tip：教怎么做的话，严苛不说
  if (N) { tip('左上角到零，船壳就压溃。'); yield 3.6; } // 第一次玩：先认表，再只坏一处

  const room = () => H || G.open_().length < 3; // 标准工况同时最多坏三处，手指点不过来

  // 一、一处漏水
  const k1 = pick(MOTOR, GAS); G.jolt(.5); yield .3; G.add(new Flange(k1)); yield 1; if (N) tip('先点亮着的工具，再点亮圈。');
  if (H) { yield 2.5; G.add(new Chip()); } yield clear(); yield .5; if (N) { yield within(6, () => s.lv[k1] < .04); yield 1.6; } else yield 3;

  // 二、上漏下淹，泵又停了
  G.jolt(.9); G.add(new Rift(ELEC)); yield 1.2; if (N) tip('水过了黄线，会漫到隔壁。', 'panic'); A.alarm(); yield within(H ? 5 : N ? 16 : 9, clear()); // 第一次玩，裂缝先单独修完，再叠上第二处
  G.add(new Valve()); if (H) { yield 4.6; G.add(new Flange(GAS)); } yield clear(); yield 2.6;

  // 三、灯灭了，病根在别处
  const b = G.add(new Bearing()); yield 3; yield within(H ? 5 : 8, clear()); if (H) G.add(new Can()); else if (b.done) yield 1.5; if (!H) G.add(new Can());
  if (H) { yield 6.4; G.add(new Cell()); }
  let told = 0; yield () => { if (!told && !b.done && G.faults.some(f => f instanceof Fuse && !f.done)) { told = 1; tip('先修推进舱，不然保险还会断。'); } return clear()(); }; yield 2.6;

  // 四、救还是封
  G.jolt(1.6); const v = pick(...[MOTOR, GAS, ...(H ? [ELEC] : [])].filter(ok), ...(ok(MOTOR) || ok(GAS) ? [] : [ELEC])); G.stage = 1; G.victim = v; G.add(new Rift(v)); yield .8; A.alarm(); yield H ? 1.5 : 3; G.jolt(.6); G.add(new Rift(v, true)); yield H ? 2 : 3; G.add(new Flange(v, true)); yield .6;
  tip(`救不过来，就把${NAME[v]}封掉。`, 'panic'); yield H ? 3 : 6; yield room; G.add(new Flange(PUMP, true)); if (H) { yield 5.5; G.add(new Bearing()); yield 4; G.add(new Chip(1)); } yield clear(); G.stage = 0; yield .6; { const z = s.sealed.findIndex(Boolean); if (z >= 0) tip(`拿扳手拧手轮，能打开${NAME[z]}。`); } yield 3;

  // 五、水从哪来
  G.seep = .009; A.groan(1.2); yield 4.5; tip('都没漏，水从中间的主阀来。'); yield 2; G.coreOpen = true; G.lastBolt = null; G.boltN = 0; for (let i = 0; i < 4; i++) G.add(new Bolt(i, true));
  yield clear(); const cv = G.add(new Cover(true)); yield over(cv); yield .5; if (H) { G.add(new Flange(pick(GAS, MOTOR))); } G.add(new Fuse('trip')); yield 1.6; yield clear(); yield .8;
  tip(ok(ELEC) ? '阀芯裂了，先拉总闸断电。' : '阀芯裂了，先放水压平。', 'panic'); A.alarm(); yield 3;
  if (ok(ELEC)) yield over(G.add(new Main(true))); else G.m.lever = 1;
  G.main = true; G.core = true; A.blackout(); G.shake = 12; yield .8; G.go('core', 1.1); yield .5; const fl = G.add(new Flood()); tip('放水，里外压平才拔得开。', 'panic'); yield over(fl); yield .3; yield over(G.add(new Cap())); yield .55; G.go('spool', 1.2); yield .8;
  yield over(G.add(new Crack([[-.20, .16], [-.12, .11], [-.15, .03], [-.02, .05], [.05, -.02], [.17, .02]]))); yield over(G.add(new Crack([[.19, -.10], [.09, -.13], [.11, -.21], [-.03, -.18], [-.09, -.27], [-.19, -.24]]))); G.seep = 0; yield .3; G.m.spool = 1; yield over(G.add(new Seat())); yield .3;
  G.go('core', .8); G.tween(G.m, 'out', 0, .8); yield .8; if (ok(ELEC)) { G.go(ELEC, .9); yield .7; yield over(G.add(new Main(false))); } else { G.go('all', .9); G.tween(G.m, 'lever', 0, .3); }
  G.main = false; G.core = false; G.tween(G.m, 'cw', 0, 1.6); A.lamp(true); G.flash = .35; G.boat.wake && G.boat.wake(); G.jolt(.3); yield .7; G.go('all', 1.1); yield .5; G.rise = true; G.tween(G.m, 'iron', 1, 3.4); A.release(); G.shake = 14; G.say('压载铁甩掉了，在上浮！', 'joy'); yield 4;

  // 六、上浮
  yield over(G.add(new Cover(false))); yield .3; G.lastBolt = null; G.boltN = 0; for (let i = 0; i < 4; i++) G.add(new Bolt(i, false)); yield 4;
  G.jolt(1.1); for (let i = 0; i < 3; i++) G.add(new Pane(i)); if (H && ok(GAS)) G.add(new Can()); if (H) { G.add(new Rift(pick(...[GAS, MOTOR, ELEC].filter(ok)) ?? PUMP)); G.add(new Valve()); } yield 1; tip('载人球不能封，先保这里。', 'panic'); A.alarm(); if (!H && ok(GAS)) { yield room; G.add(new Can()); } yield clear(); yield 2; G.win();
}
