// 第 1 次换档是保压，第二次题目反过来，得主动扔掉动力。
import { G } from './game.js';
import { Nut,Block,Cart,Core,Cup,Seam,Pin,Grate,Sand,Relief,Nozzle } from './faults.js';
import { S as A } from './audio.js';
const clear=()=>!G.faults.length&&!G.leave&&!G.cur&&!G.reveal;
const put=(F,arg)=>G.add(new F(arg));
const stage=n=>G.sim.enter(n);
export function* mission(){
  const s=G.sim;
  stage(1);yield 1.2;
  if(!G.hard&&!G.ui.told.flip){
    s.press=.84;
    G.hud.lesson({text:'左手点放汽，右手可以接着修',done:()=>s.press<.51,after:'车慢了。看到箭头，点蓄汽'});
    yield ()=>!G.hud.les;
    G.ui.tell('flip'); yield .63;
  }
  G.yell('山火在后面五百米！','alert');
  yield 1.25; put(Nut);yield clear;
  yield .75;G.yell('轴箱着火了！','alert');put(Block);yield clear;
  yield .84;G.yell('连杆跳了，跟轮子敲！');put(Pin);yield clear;
  yield .85;

  stage(2);G.yell('轴瓦里全是脏油。');put(Cup);yield clear;
  yield .96;G.yell('炉渣粘住了！','alert');put(Grate);yield clear;
  yield 1.1;
  stage(3);
  A.whistle();G.yell('风变了，火包过来了！','panic');
  yield 2.9;G.yell('烟怎么白了？','alert');yield .6;put(Seam);yield clear;
  yield .98;put(Cart);G.yell('还在漏。扫一下锅炉！','alert');yield clear;
  yield .89;put(Sand);G.yell('轮子空转，敲开沙管！');yield clear;
  while(!G.hard&&G.time<30)yield .3;
  yield 1;

  stage(4);G.yell('上坡！阀卡死了！','panic');
  put(Relief);yield 1.27;put(Nozzle);
  yield clear;yield .87;
  G.yell('堵漏会涨压！','alert');
  put(Nut);yield .88;put(Seam);yield clear;
  yield .79;put(Cup);yield .9;put(Grate);yield clear;
  yield .73;

  stage(5);G.yell('等坡顶再放空！','alert');
  yield ()=>s.crest<=0||s.empty;
  if(!s.empty){A.whistle();G.yell('点放汽，放空才能滑过去！','panic');}
  yield ()=>s.empty;G.stopVent();A.whoosh();
  G.yell(s.early>.6?'早了，还在上坡。':'滑行！搜主阀！','alert');
  yield .89;put(Core);yield clear;
  s.fireUp();G.yell('给汽！接上三拍！','alert');put(Pin,true);yield clear;

  yield .87;stage(6);
  A.whistle();G.yell('到桥了。火上车了！','panic');
  put(Block);yield .77;put(Cup);yield .88;put(Seam);
  yield clear;yield .87;put(Nozzle);yield clear;
  yield .9;G.yell('再敲三下！');put(Pin);
  yield clear;yield .77;G.win();
}
