// 一趟飞行：先坏什么、后坏什么。产出数字就等几秒，产出函数就等到它为真。助手只在关键时候说一句
import { mod } from './kit.js';
import { A } from './audio.js';
import { G } from './game.js';
import { Plug, Union, Seam, Crack, Valve, Fire, Bolt, Door, Shard, Dry, Cap, Gate } from './faults.js';
const over = f => () => f.done, clear = (...a) => () => (a.length ? a : G.faults).every(f => f.done), pick = (...a) => a[Math.floor(Math.random() * a.length)];
export function* mission() {
  const e = G.e, H = G.hard; yield 6.6;
  // 一、单缸熄火
  G.strike(); yield .15; const a = G.add(new Plug(pick(1, 2, 7, 8))); yield 1.4; G.say('有个缸熄火了，换火花塞。', 'alert'); if (H) { yield 2; G.add(new Union(mod(a.k + 4, 9))); } yield clear(); yield 3.6;
  // 二、降温没用，要找漏油
  const k2 = pick(3, 6), b = G.add(new Union(k2)); e.cyls[k2].temp = Math.max(e.cyls[k2].temp, .72); yield 4.5; A.alarm(); G.say('油压在掉，有个接头在漏。', 'alert'); let t = 0; yield d => (t += d) > 13 || b.done; G.add(new Valve(mod(k2 + 5, 9), 0)); if (H) G.add(new Plug(mod(k2 + 2, 9))); yield 1; G.say('气门卡死了，跟着节奏敲开。', 'alert'); yield clear(); yield 2.2;
  // 三、三处一起坏
  G.strike(); const k3 = pick(0, 1, 8); e.cyls[k3].temp = 1.12; G.add(new Seam(k3)); G.add(new Fire(k3)); yield 1.2; G.say('先灭火，喷凉了才焊得上。', 'panic'); A.alarm(); yield 5; G.strike(); G.add(new Plug(mod(k3 + 3, 9))); yield 3; G.add(new Union(mod(k3 + 6, 9))); if (H) { yield 2; G.add(new Valve(mod(k3 + 5, 9), 1)); } yield 1; yield clear(); yield 2.6;
  // 四、故障在内部
  G.vib = 1; A.burst(); G.shake = 12; yield 1.2; G.lastBolt = null; G.boltN = 0; e.bolts.forEach((_, i) => G.add(new Bolt(i, true))); G.say('还在抖，故障在里面，拆前盖。', 'alert'); yield clear(); yield over(G.add(new Door(true))); yield .5; [new Shard(0), new Shard(1), new Dry(2), new Dry(0)].forEach(x => G.add(x)); yield 5; G.strike(); G.dark = 1; yield .7; G.say('灯灭了，只剩头灯。', 'panic'); G.add(new Valve(pick(2, 4, 6), 1)); yield clear(); G.dark = 0; A.zap(); yield 1.4;
  // 五、停机的十几秒
  G.say('曲轴裂了。拔掉铜帽，九个缸都会停。', 'panic'); A.alarm(); yield 3; yield over(G.add(new Cap())); yield .5; G.gearsIn = false; A.dead(); G.shake = 14; yield .9; G.go('crank', 1.3); G.say('九缸全停，要快！', 'panic');
  yield over(G.add(new Crack([[-.86, -.36], [-.62, -.30], [-.52, -.46], [-.24, -.34], [-.10, -.54], [.02, -.52]]))); yield over(G.add(new Crack([[.12, -.98], [.20, -.76], [.06, -.62], [.30, -.44], [.52, -.52], [.80, -.36]]))); G.vib = 0; yield .4; G.go('front', .9); G.tween(e, 'gearOut', .44, .9); yield .9; const g = G.add(new Gate()); G.say('对准正时，把齿轮组敲回去。', 'alert'); yield over(g); yield .25; G.gearsIn = true; e.cyls.forEach(q => q.temp = Math.min(q.temp, .5)); G.flash = .7; A.burst(); G.shake = 16; G.rps = 1.3; yield 2.4;
  // 六、翻山
  G.say('山脊到了，快把前盖装回去！', 'alert'); yield over(G.add(new Door(false))); yield .3; G.lastBolt = null; G.boltN = 0; e.bolts.forEach((_, i) => G.add(new Bolt(i, false))); yield 4; const k6 = pick(3, 5); G.strike(); e.cyls[k6].temp = 1.1; G.add(new Fire(k6)); G.add(new Union(k6)); if (H) G.add(new Plug(mod(k6 + 4, 9))); yield clear(); yield 1; G.say('翻过去了！', 'joy'); G.win();
}
