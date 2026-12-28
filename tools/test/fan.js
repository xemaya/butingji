import * as h1 from './fan1.js';
import * as h2 from './fan2.js';
import * as h3 from './fan3.js';
import * as h4 from './fan4.js';
const hands=[null,h1,h2,h3,h4];
// 四个飞行任务，沿用 Player 的工具手势。
export function drive(p,opts={}){
  const n=p.w.JH.G.ep;
  if(!hands[n]?.drive)throw Error('涡扇场次无效 '+n);
  return hands[n].drive(p,opts);
}
