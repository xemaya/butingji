// 沿航路逐步逼近风暴边界。最后全靠玩家等黄叶再敲，过早加速只能再等一圈。
import { G } from './game.js';
import { Lock, Pump, Burn, Impeller, Gate, Duct, Jam, Line, Seal, Lip, Core, Weight } from './faults.js';
import { S as A } from './audio.js';
const clear=()=>!G.faults.length&&!G.leave&&!G.cur&&!G.reveal;
const put=F=>G.add(new F());
export const COUNT=17;
export function* mission(){
  const s=G.sim;
  s.enter(1);yield 1.1;
  if(!G.hard&&!G.ui.told.flip){
    s.heat=.84;
    G.hud.lesson({text:'引擎太热。点「减速」降温',done:()=>s.heat<.47,after:'速度低会失速。点「加速」'});
    yield ()=>!G.hud.les;
    G.ui.tell('flip');yield .44;
  }
  G.yell('不能失速，撑到飞出风暴！','alert');put(Lock);yield clear;
  yield .86;put(Pump);yield clear;
  yield .98;put(Burn);G.yell('尾喷口起火！','panic');yield clear;
  yield 1.3;

  s.enter(2);A.squall();G.yell('吸进碎片了！','panic');
  yield 1.28;put(Impeller);G.yell('用探针找断叶。','alert');yield clear;
  yield .91;put(Gate);yield clear;
  yield .84;put(Duct);yield clear;
  yield .86;

  s.enter(3);A.squall();G.yell('穿进冰雹了！','alert');
  yield 1.23;put(Jam);yield clear;
  yield .75;put(Line);G.yell('漏油了，先吸走！','alert');yield clear;
  while(!G.hard&&G.time<30)yield .24;
  yield .84;put(Lock);yield 1.28;put(Seal);yield clear;
  yield .84;

  s.enter(4);G.yell('风把机身掀起来了！','panic');A.squall();
  yield 1.12;put(Pump);yield 1.14;put(Gate);yield clear;
  yield 1.22;put(Lip);yield .83;put(Duct);yield .86;put(Burn);yield clear;
  yield .9;

  s.enter(5);G.yell('风扇还在抖，拿探针找！','panic');A.squall();
  yield .74;put(Core);yield clear;
  yield .68;

  s.enter(6);G.yell(s.ease?'别加速，装配重！':'减速！装上配重。','alert');
  yield ()=>s.ease&&s.rpm<.68;
  put(Weight);yield clear;
  s.index=false;s.breakout=true;s.rattle=0;
  G.yell('平了！加速冲出去！','joy');
  yield ()=>!s.ease;A.rise();s.route=1;
  yield ()=>s.progress>=1;
  yield .42;G.win();
}
