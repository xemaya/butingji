// 同一趟空投。先让人看见后舱，再切到翼下。跳过和重试不改变物理状态。
import {Ice,thaw} from './ep1.js';
import {Wake,wind} from './ep2.js';
import {Relight,relight} from './ep3.js';
import {Chase,decoy} from './ep4.js';
import {sceneOf} from '../stories.js';

const plans=[
  {Rule:Ice,run:thaw,lead:5.7,again:3.76,
    close:[[.42,'后舱','两辆车都在！'],[3.04,'林姐','过了冰云。咱们接着飞。']]},
  {Rule:Wake,run:wind,lead:6.1,again:3.05,
    close:[[.52,'林姐','过去了！刚才机肚子差点蹭着雪。']]},
  {Rule:Relight,run:relight,lead:6,again:3.8,
    close:[[.4,'后舱','灯又亮了！'],[3.15,'林姐','听听，还是这声音好听。']]},
  {Rule:Chase,run:decoy,lead:5.75,again:3.35,
    close:[[.38,'林姐','看那两对车灯。'],[3.7,'营地','接到了！他们正往帐篷这边开。']]},
];
export const plan=n=>{
  const p=plans[n-1]||plans[0],first=sceneOf('fan',n)?.opening;
  return {...p,open:[[.18,'林姐',first||'坐稳了！'],[
    [3.11,3.05,3.3,3.09][n-1]||3,'后舱',
    ['机翼上全是冰！','它又压过来了！','林姐，怎么没声了？','雪崩把跑道埋了，得空投！'][n-1]||''] ]};
};
export const mission=ep=>plan(ep).run();
