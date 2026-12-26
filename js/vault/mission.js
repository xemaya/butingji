// 一场的流程。生成器：产出数字就等几秒，产出函数就等到它为真。助手只在第一次碰到的时候说一句
import { G } from './game.js';
import { N } from './layout.js';
import { Ring, Clock, Pawl, Vent, Pane, Back, Crack, Leak, Jam, Damper, Dry } from './faults.js';
const left = (n = 0) => () => G.faults.filter(f => !f.done && !f.main).length <= n; // 除了退栓，还剩不到 n 处
const max = (s, f) => { let t = 0; return d => (t += d) > s || f(d); }, over = f => () => f.done;
const ring = to => { const r = G.faults.find(f => f.main && !f.done); if (r) { r.to = to; return r; } return G.add(new Ring(to)); };

export function* mission() {
  const room = () => G.roomy();
  const H = G.hard, say = (k, s, m) => { if (!H) G.once(k, s, m); };
  // 一、学会摇，学会看圈抖
  yield 1.6; say('go', '锁栓全退出来，门才开。'); if (!H) yield 1.6; const a = ring(2); say('tool', '先点摇把，再点亮圈。'); yield () => G.sim.out >= .97; say('rest', '圈一抖，就歇一下。'); yield over(a); yield 1;
  // 二、钟
  const c = G.add(new Clock(0)); say('clock', '钟全停，齿环就锁死。', 'alert'); if (H) { yield 2; G.add(new Damper()); yield left(); } else { yield over(c); yield 1.6; const d = G.add(new Damper()); say('damp', '缓冲没油，门静不下来。', 'alert'); yield over(d); yield 1.4; }
  // 三、排风；摇到一半顶住，病根在对面
  G.fanOn = true; say('fan', '点排风省气，但是门会抖。', 'alert'); yield H ? .5 : 2.6; G.stop = 3.12; const b = ring(6); if (H) G.add(new Leak());
  yield () => G.push > .7; G.host.loose(false); G.add(new Jam('rod')); say('jam', '齿环不动了，拿听筒听。', 'alert'); yield 4; if (!H) { yield room; G.add(new Leak()); } else G.add(new Clock(2)); yield () => b.done; yield max(8, left()); yield 1;
  // 四、棘爪：退出来的会弹回去
  G.add(new Pawl()); A_(); say('pawl', '棘爪松了，栓会弹回去。', 'alert'); yield H ? 1 : 3; const r = ring(H ? 9 : 8); yield 3; yield room; G.add(new Vent()); if (H) { yield 2; G.add(new Leak()); yield 5; G.add(new Clock(0)); yield () => !G.has('Clock'); yield 1; G.add(new Damper()); } yield () => r.done && left()(); yield 1.4;
  // 五、玻璃补好又裂，病根是风扇
  if (!G.has('Crack')) { G.sim.cracks = 1; G.glass(); } yield 1.4; yield room; G.add(new Dry()); say('dry', '缺油摇起来更震。', 'alert'); if (H) { yield 2; G.add(new Clock(0)); } yield max(30, () => !G.has('Crack')); const q = ring(11); yield 4;
  if (!G.has('Crack')) { G.jolt = .8; G.sim.cracks = 1; } G.faults.filter(f => f instanceof Crack && G.cur !== f).forEach(f => f.kill()); G.sim.cracks = Math.max(1, G.sim.cracks); G.add(new Jam('fan')); say('again', '玻璃又裂了，听听是谁在抖。', 'alert'); if (!H) { yield 5; yield room; G.add(new Clock(0)); }
  yield () => !G.has('Jam') && !G.has('Fan'); yield .4; G.glass(); yield () => q.done && left()(); yield 1.2;
  // 六、最后三根：玻璃片得取下来，备用栓只剩细线拽着
  G.faults.forEach(f => f instanceof Crack && f.kill()); G.add(new Pane()); say('pane', '最后三根卡在玻璃后面。', 'alert'); if (H) { yield 3; G.add(new Leak()); } yield () => G.has('Tooth'); yield () => !G.has('Tooth'); yield .6; G.add(new Back()); const z = ring(N); say('last', '装回玻璃再摇，或者慢慢摇。', 'alert'); yield over(z); yield .5; G.win();
}
const A_ = () => { G.jolt = .7; G.sim.q = Math.min(.8, G.sim.q + .2); };
