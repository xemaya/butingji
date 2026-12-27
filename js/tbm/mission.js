// 运转时掘进。故障从单发到正负土压叠加，再到刀盘锁死、靠人手打回节拍。
import { G } from './game.js';
import { Ram,Gate,Oil,Plate,Clay,Joint,Head,Seam,Nail,Core } from './faults.js';
import { S as A } from './audio.js';
const clear=()=>!G.faults.length&&!G.leave&&!G.cur&&!G.reveal;
const put=(F,arg)=>G.add(new F(arg));
export function* mission(){
  const s=G.sim;
  s.enter(1,22);
  yield 1.24;
  if(!G.hard&&!G.ui.told.flip){
    s.pressure=.73;
    G.hud.lesson({text:'指针高，点排土',done:()=>s.pressure<=.35,after:'指针低，点推进'});
    yield ()=>!G.hud.les;
    G.ui.tell('flip');yield .58;
    G.yell('守住中间的绿格。');yield .96;
  }
  put(Ram);yield clear;yield .95;
  put(Gate);yield clear;yield .85;
  G.yell('听，刀盘跳了！','alert');put(Head);yield clear;yield 1;

  s.enter(2,42);
  G.yell('油里全是泥。');put(Oil);yield clear;yield .88;
  put(Plate);yield clear;yield .89;
  put(Clay);yield clear;yield .9;
  s.enter(3,59);
  s.strike(Math.min(s.pressure,.202));A.rock();G.hud.buzz([35,40,48]);G.yell('顶上又塌了！','panic');
  yield 1.43;put(Seam);yield clear;yield .85;
  put(Nail);G.yell('油缸不动了。拿探针找！','alert');yield clear;yield .9;
  put(Joint);yield clear;
  while(!G.hard&&G.time<30)yield .3;
  yield 1.2;

  s.enter(4,77);
  // 漏浆降压，堵塞升压。先修哪边都行，修好第一处要立刻判断换挡。
  G.yell('两头都坏了，盯紧表！','alert');
  put(Gate);yield .91;put(Seam);yield clear;yield .93;
  put(Ram);yield .87;put(Clay);yield clear;yield .86;
  put(Plate);yield .89;put(Joint);yield clear;yield .78;
  yield ()=>s.left<=28;
  s.enter(5,79);A.rock();G.yell('钢索卷进去了！','panic');
  s.jam=true;s.inspect=true;s.strike(Math.max(s.pressure,.798));
  yield .73;
  G.yell('指针对准中间，开检修窗！','alert');
  let held=0;
  yield dt=>{
    if(dt)held=Math.abs(s.pressure-.5)<.105?held+dt:0;
    return held>=.43;
  };
  A.valve(true);G.hud.buzz(30);s.centered();
  put(Core);G.yell('窗开了！照刀梁！');yield clear;
  G.yell('跟着响声敲三下！','alert');put(Head,true);yield clear;
  s.jam=false;s.boost=3.08;s.strike(.737);A.rock();yield 1.22;

  s.enter(6,90);
  G.yell('听到他们在敲了！','alert');
  put(Gate);yield .84;put(Oil);yield .93;put(Head);
  yield clear;yield .92;s.enter(6,93);put(Seam);yield clear;
  yield .92;s.enter(6,95);put(Clay);yield clear;
  s.enter(6,96);s.boost=4;
  yield ()=>s.progress>=1;
  G.go(.69);G.yell('通了！','joy');A.rock();yield .56;G.win();
}
