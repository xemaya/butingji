// 车上只管两件事，救故障和放汽。越过坡顶，原来要守住的汽压得主动扔掉。
import { G } from './game.js';
import { Nut, Block, Cart, Cup, Seam, Pin, Grate, Sand, Relief, Nozzle } from './faults.js';
import { S as A } from './audio.js';
const clear=()=>!G.faults.length&&!G.leave&&!G.cur;
const put=(F,arg)=>G.add(new F(arg));
const stage=n=>G.sim.enter(n);
export function* mission() {
  const s=G.sim;
  stage(1);
  yield 1.5;
  if(!G.hard) G.yell('还剩五百米，甩开火！');
  yield 1.6; put(Nut); yield clear;
  yield .82; G.yell('连杆在跳，跟轮子敲！'); put(Pin);
  yield clear; yield 1.2;
  stage(2); G.yell('轴箱着火了！','alert'); put(Block);
  yield clear; yield .67;
  put(Cup); G.yell('油杯空了。');
  yield clear; yield 1.3; put(Grate);
  yield clear; yield 1.5;

  stage(3);
  A.whistle(); G.yell('烟怎么白了？','alert');
  yield 1; put(Seam);
  yield clear; yield 1;
  put(Cart,0); G.yell('还在漏。用看穿！');
  yield clear; yield .85;
  put(Sand); if(!G.hard) G.yell('轮子空转，敲开沙管！');
  yield clear; yield 1;
  // 验证过上手再叠加；每次并发的故障都分布在不同的检修点。
  while(!G.hard&&G.time<30) yield .3;

  stage(4); G.yell('上坡！阀卡死了！','panic');
  if(!G.hard && !G.ui.told.vent) {
    G.hud.lesson({ text:'按住石叔放汽',done:()=>s.press<.56,after:'松手，留汽爬坡' });
    yield ()=>!G.hud.les; G.ui.tell('vent');
  }
  yield 1; put(Relief); yield .74; put(Nozzle);
  yield clear; yield 1.3;
  G.yell('堵漏会涨压！','alert');
  put(Nut); yield .79; put(Seam);yield clear;
  yield 1; put(Cup);yield .85;put(Grate); yield clear; yield .86;

  stage(5); G.yell('等坡顶再放空。','alert');
  yield ()=>s.crest<=0||s.empty;
  if(!s.empty) { A.whistle(); G.yell('现在！按住放光！','panic'); }
  yield ()=>s.empty;
  G.stopVent(); A.whoosh();
  G.yell(s.early>.6?'早了，还在上坡。':'滑行！找出坏阀！','alert');
  yield .94; put(Cart,1); yield clear;
  yield ()=>!G.reveal;
  s.fireUp(); G.yell('给汽！找回这三拍！','alert');
  put(Pin,true); yield clear;
  yield .8; stage(6);
  A.whistle(); G.yell('到桥了。火上车了！','panic');
  put(Block); yield .77; put(Cup); yield .9; put(Seam);
  yield clear; yield 1.15; put(Nozzle); yield clear;
  yield .9; G.yell('再敲三下！'); put(Pin);
  yield clear; yield .8;
  G.win();
}
