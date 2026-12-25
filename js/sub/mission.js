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
  const H = G.hard, s = G.sim, ok = k => !s.sealed[k], N = !H && !G.ui.best.n; yield 2.2; G.say('五个舱都在转。抛载卡住了，压载铁甩不掉，船还在往下沉。'); yield 4.4;
  if (N) { G.ui.point('alt'); G.say('左上角是离压溃深度，到零船壳就压溃。舱里的水越多，沉得越快。'); yield 5; } // 第一次玩：先认表，再只坏一处

  // 一、一处漏水
  const k1 = pick(MOTOR, GAS); G.jolt(.5); yield .3; const a = G.add(new Flange(k1)); yield 1.2; if (!H) G.ui.point('dial'); G.say(H ? `${NAME[k1]}进水。` : `${NAME[k1]}进水了。右上角看水位，点那个舱靠过去。`, 'alert');
  if (H) { yield 2.5; G.add(new Chip()); } yield clear(); yield .5; if (N) { G.ui.point('dial'); G.say('不漏了。主泵在把水往外抽，水位降下来，沉得也慢了。', 'joy'); yield within(6, () => s.lv[k1] < .04); yield 1.6; } else { G.say('水停了，剩下的主泵会抽干。', 'joy'); yield 3; }

  // 二、上漏下淹，泵又停了
  G.jolt(.9); G.add(new Rift(ELEC)); yield 1.2; if (N) G.ui.point('dial'); G.say(H ? '配电舱壳体开裂。' : '配电舱裂了！水过了黄线，会从梯井灌进下面的推进舱。', 'panic'); A.alarm(); yield within(H ? 5 : N ? 16 : 9, clear()); // 第一次玩，裂缝先单独修完，再叠上第二处
  G.add(new Valve()); yield 1.6; G.say(H ? '主泵的声音不对。' : '主泵没声了。阀卡住，哪个舱都排不出水。', 'alert'); if (H) { yield 3; G.add(new Flange(GAS)); } yield clear(); yield 2.6;

  // 三、灯灭了，病根在别处
  const b = G.add(new Bearing()); yield 3; G.say('推力在掉，灯在抖。', 'alert'); yield within(H ? 5 : 8, clear()); if (H) G.add(new Can()); else if (b.done) yield 1.5; if (!H) G.add(new Can());
  yield 1.4; G.say(H ? '氧气掉得快。' : '氧气掉得比该有的快。气舱的吸收罐该换了。', 'alert'); if (H) { yield 5; G.add(new Cell()); }
  let told = 0; yield () => { if (!H && !told && !b.done && G.faults.some(f => f instanceof Fuse && !f.done)) { told = 1; G.say('保险被拖断了。只换保险还会再烧，先找拖垮它的那处。', 'alert'); } return clear()(); }; G.say('电和氧气都稳住了。', 'joy'); yield 2.6;

  // 四、救还是封
  G.jolt(1.6); const v = pick(...[MOTOR, GAS, ...(H ? [ELEC] : [])].filter(ok), ...(ok(MOTOR) || ok(GAS) ? [] : [ELEC])); G.stage = 1; G.victim = v; G.add(new Rift(v)); yield .8; A.alarm(); G.say(`船壳被压瘪了，${NAME[v]}裂开。`, 'panic'); yield H ? 1.5 : 3; G.jolt(.6); G.add(new Rift(v, true)); yield H ? 2 : 3; G.add(new Flange(v, true)); yield .6;
  G.say(H ? `${NAME[v]}漏了三处。` : `${NAME[v]}漏了三处，泵抽不过来。能救就救，救不过来就封舱：用扳手关它的手轮。`, 'panic'); yield H ? 3 : 6; G.add(new Flange(PUMP, true)); yield 1.5; G.say('泵舱也在漏。', 'alert'); if (H) { yield 4; G.add(new Bearing()); yield 4; G.add(new Chip(1)); } yield clear(); G.stage = 0; yield .6; { const z = s.sealed.findIndex(Boolean); G.say(z < 0 ? '五个舱全保住了。' : H ? '其余的稳住了。' : `其余的稳住了。${NAME[z]}还封着，腾得出手就打开它，补完漏再抽干。`, z < 0 ? 'joy' : 'calm'); } yield 3;

  // 五、水从哪来
  G.seep = .009; A.groan(1.2); yield 4.5; G.say(H ? '四个舱一起涨水，没有漏点。' : '四个舱一起涨水，却找不到漏点。所有管子都从中间的主阀过，毛病在那里。', 'alert'); yield 2; G.coreOpen = true; G.lastBolt = null; G.boltN = 0; for (let i = 0; i < 4; i++) G.add(new Bolt(i, true));
  yield clear(); const cv = G.add(new Cover(true)); yield over(cv); yield .5; if (H) { G.add(new Flange(pick(GAS, MOTOR))); } G.add(new Fuse('trip')); yield 1.6; G.say('又停电了。', 'alert'); yield clear(); yield .8;
  G.say(H ? '阀芯裂了。断电，放水，压平，才拔得开。' : '阀芯裂了，可外面的水压顶着盖子，拔不开。先断电，再把阀腔灌满，里外压平才行。', 'panic'); A.alarm(); yield 3.6;
  if (ok(ELEC)) { const m = G.add(new Main(true)); G.say(H ? '拉总闸。' : '去配电舱拉总闸。一拉下去，泵、灯、推进全停，动作要快。', 'alert'); yield over(m); } else G.m.lever = 1;
  G.main = true; G.core = true; A.blackout(); G.shake = 12; yield .8; G.go('core', 1.1); yield .5; const fl = G.add(new Flood()); G.say('全停了，船在往下掉。放水！', 'panic'); yield over(fl); yield .3; yield over(G.add(new Cap())); yield .55; G.go('spool', 1.2); yield .8;
  yield over(G.add(new Crack([[-.20, .16], [-.12, .11], [-.15, .03], [-.02, .05], [.05, -.02], [.17, .02]]))); G.say('下面还有一条！', 'panic'); yield over(G.add(new Crack([[.19, -.10], [.09, -.13], [.11, -.21], [-.03, -.18], [-.09, -.27], [-.19, -.24]]))); G.seep = 0; yield .3; G.m.spool = 1; const st = G.add(new Seat()); G.say('裂纹补上了。把阀芯敲回去。', 'alert'); yield over(st); yield .3;
  G.go('core', .8); G.tween(G.m, 'out', 0, .8); yield .8; if (ok(ELEC)) { G.go(ELEC, .9); yield .7; const m = G.add(new Main(false)); G.say('合闸！', 'panic'); yield over(m); } else { G.go('all', .9); G.tween(G.m, 'lever', 0, .3); }
  G.main = false; G.core = false; G.tween(G.m, 'cw', 0, 1.6); A.lamp(true); G.flash = .35; G.boat.wake && G.boat.wake(); G.jolt(.3); yield .7; G.go('all', 1.1); yield .5; G.rise = true; G.tween(G.m, 'iron', 1, 3.4); A.release(); G.shake = 14; G.say('电回来了，主阀通了，压载铁甩掉了！我们在往上走。', 'joy'); yield 4;

  // 六、上浮
  G.say('护板要装回去，不然减压时会顶开。', 'alert'); yield over(G.add(new Cover(false))); yield .3; G.lastBolt = null; G.boltN = 0; for (let i = 0; i < 4; i++) G.add(new Bolt(i, false)); yield 4;
  G.jolt(1.1); for (let i = 0; i < 3; i++) G.add(new Pane(i)); if (ok(GAS)) G.add(new Can()); if (H) { G.add(new Rift(pick(...[GAS, MOTOR, ELEC].filter(ok)) ?? PUMP)); G.add(new Valve()); } yield 1; G.say('载人球进水！观察窗的压圈松了。', 'panic'); A.alarm(); yield clear(); yield 1; G.say('都稳住了。上面开始有光了。', 'joy'); yield 1.6; G.win();
}
