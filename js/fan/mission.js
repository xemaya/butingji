// 四场各自独立。规则、仪表和流程都在自己的文件里，这里只负责派活。
import { Ice, thaw } from './ep1.js';
import { Wake, wind } from './ep2.js';
import { Relight, relight } from './ep3.js';
import { Chase, breakthrough } from './ep4.js';
const plans=[
  {Rule:Ice,run:thaw,count:12,call:[
    {text:'你机全机结冰，立即到指定机场迫降。',name:'渡鸦通告',face:'assets/crew/radio.svg'},{text:'骗人！用发动机的热就能化开。',mood:'alert'}]},
  {Rule:Wake,run:wind,count:10,call:[{text:'渡鸦的无人机来赶人了！',mood:'alert'},{text:'它们掀的风，我借来用。'}]},
  {Rule:Relight,run:relight,count:9,call:[{text:'发动机停了！',mood:'panic'},{text:'只剩一路气，省着用。',mood:'alert'}]},
  {Rule:Chase,run:breakthrough,count:18,call:[{text:'救援队在后舱，冲过去！',mood:'alert'},{text:'无人机专追热气，小心。'}]},
];
export const plan=ep=>plans[ep-1]||plans[0];
export const mission=ep=>plan(ep).run();
