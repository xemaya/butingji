import * as e1 from './fusion1.js';
import * as e2 from './fusion2.js';
import * as e3 from './fusion3.js';
import * as e4 from './fusion4.js';
const pilots=[null,e1,e2,e3,e4];
export {realTouch} from './thumb.js';
export function drive(p,opts={}){
  const n=p.w.JH.G.E.id;
  if(!pilots[n]?.drive)throw Error('无效场次 '+n);
  return pilots[n].drive(p,opts);
}
