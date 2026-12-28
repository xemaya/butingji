import * as e1 from './mech1.js';
import * as e2 from './mech2.js';
import * as e3 from './mech3.js';
import * as e4 from './mech4.js';
const hands=[null,e1,e2,e3,e4];
// 四场均走 Player 触点，专属选择留在各自场次里。
export function drive(p,options={}){
  const n=p.w.JH.G.ep;
  if(!hands[n]?.drive)throw Error('机甲场次不存在 '+n);
  return hands[n].drive(p,options);
}
