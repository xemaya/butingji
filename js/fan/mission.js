// 四场各自独立。规则、仪表和流程都在自己的文件里，这里只负责派活。
import { Ice, thaw } from './ep1.js';
import { Wake, wind } from './ep2.js';
import { Relight, relight } from './ep3.js';
import { Chase, breakthrough } from './ep4.js';
const plans=[
  {Rule:Ice,run:thaw,count:11,call:[
    {text:'救援机，你们全机结冰。马上降到我们货场！',name:'渡鸦调度员',face:'assets/crew/radio.svg'},{text:'我看得见，只有进气口结了冰。用引擎的热就能化开。',mood:'alert'}]},
  {Rule:Wake,run:wind,count:9,call:[{text:'渡鸦派无人机来拦路了。刚那一下差点把我掀翻。',mood:'alert'},{text:'它们飞过去，后面有股顺风。咱们搭个便车。'}]},
  {Rule:Relight,run:relight,count:10,flip:['带转','除冰'],call:[{text:'熄火了！我把机头往下压，让风吹动扇叶。',mood:'panic'},{text:'压缩空气只能接一头。你来切，先除冰，再带动风扇。',mood:'alert'}]},
  {Rule:Chase,run:breakthrough,count:10,call:[{text:'后舱的各位，系紧安全带。营地就在山那头。',mood:'alert'},{text:'三架无人机，专追咱们的尾焰。看我怎么甩掉它们。'}]},
];
export const plan=ep=>plans[ep-1]||plans[0];
export const mission=ep=>plan(ep).run();
