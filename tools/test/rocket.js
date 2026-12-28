import * as r1 from './rocket1.js';
import * as r2 from './rocket2.js';
import * as r3 from './rocket3.js';
import * as r4 from './rocket4.js';
const testPilot=[null,r1,r2,r3,r4];
// 章内模拟手只使用工具、屏幕触控和左下键，按场次分派。未开局时取当前入口。
export { realTouch } from './thumb.js';
export function drive(p, options={}) {
  const n=p.w.JH.G.ep.id;
  if(!testPilot[n]?.drive)throw Error('火箭场次无效 '+n);
  return testPilot[n].drive(p,options);
}
