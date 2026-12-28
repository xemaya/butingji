// 四场各自独立。规则、仪表和流程都在自己的文件里，这里只负责派活和台词。
import { Ice, thaw } from './ep1.js';
import { Wake, wind } from './ep2.js';
import { Relight, relight } from './ep3.js';
import { Chase, decoy } from './ep4.js';
const R='渡鸦调度';
// open：接手前那几秒的话 [第几秒, 谁, 说什么]，lead 是开场多长，again 是重来时从第几秒接着演（话跳过，征兆还在）
// close：赢了以后画面上的话
const plans=[
  {Rule:Ice,run:thaw,lead:5.2,again:3.6,
    open:[[.3,R,'救援机，你们全机结冰，立即改降！'],[2.5,'林姐','后舱坐稳。让我试一下。']],
    close:[[.5,R,'你们必须降落！重复，必须……'],[2.4,'林姐','扇叶转得好好的。我们直飞。']]},
  {Rule:Wake,run:wind,lead:5.6,again:2.6,
    open:[[3.0,'林姐','影子先到。风在后头。']],
    close:[[.7,'林姐','谢了啊，还送我们一程。']]},
  {Rule:Relight,run:relight,lead:6.0,again:3.2,
    open:[[1.6,'林姐','熄火了。'],[3.2,'林姐','再往下压一点。让风带着它转。']],
    close:[[.6,'后舱','灯亮了！'],[2.2,'林姐','听见没？它又响了。']]},
  {Rule:Chase,run:decoy,lead:4.8,again:2.8,
    open:[[1.0,'林姐','它们跟着咱们的尾焰。先把火收小点。']],
    close:[[.7,'营地','看见你们了，灯都打开了。'],[2.5,'林姐','后舱的各位，到了。']]},
];
export const plan=ep=>plans[ep-1]||plans[0];
export const mission=ep=>plan(ep).run();
