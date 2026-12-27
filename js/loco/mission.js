// 章内可独立重开的四次出车。行车事件只等模拟判定，不把时间当作成功。
import { G } from './game.js';
import { Nut,Block,Cart,Core,Cup,Seam,Pin,Grate,Sand,Relief,Nozzle,Bell,Brake,Hitch } from './faults.js';
import { S as A } from './audio.js';
const clear=()=>!G.faults.length&&!G.leave&&!G.cur&&!G.reveal;
const put=(F,arg)=>G.add(new F(arg));
const stage=n=>G.sim.enter(n);

const passed=()=>!G.sim.route.job;
const parked=()=>G.sim.route.phase==='parked';
function* check(F,msg,arg){
  if(msg)G.yell(msg,'alert');
  put(F,arg);yield clear;
  yield .93;
}
function* whistle(n){
  const s=G.sim;
  stage(n);s.route.signal(s);
  yield passed;yield 1.33;
}
function* curve(n){
  const s=G.sim;
  stage(n);s.route.bend(s);
  yield passed;yield .92;
}
function* brake(n){
  const s=G.sim;
  stage(n);s.route.stop(s);
  yield parked;yield .78;
}
function* signalRun(){
  yield* check(Bell,'汽笛让人塞住了！');
  yield* check(Nut);
  yield* whistle(2);
  stage(3);
  yield* check(Cart,'回笛太轻，查分汽阀！');
  yield* check(Pin,'跟车轮敲三下。');
  yield* whistle(4);
  stage(5);
  yield* check(Cup,'再拐过去就是道岔。');
  yield* check(Grate);
  yield* check(Seam,'汽室漏气了！');
  yield* check(Block);
  yield* whistle(6);
  G.yell('道岔开了！','joy');yield 1.5;
}
function* mountainRun(){
  yield* check(Sand,'先让轮子咬住铁轨。');
  yield* check(Cup);
  yield* curve(2);
  stage(3);
  yield* check(Block,'车轮蹭出了火！');
  yield* check(Pin);
  yield* curve(4);
  stage(5);
  yield* check(Cart,'查一下不转的阀。');
  yield* check(Nozzle);
  yield* check(Relief,'最后一道是急弯！');
  yield* curve(6);
  G.yell('看见站台了！','joy');yield 1.56;
}
function* stationRun(){
  const s=G.sim;
  yield* check(Hitch,'拉杆被锁住了。');
  yield* check(Nut);
  yield* check(Brake,'抽掉水，再打满气。');
  A.whistle();G.yell('先试一次刹车。');yield .77;
  yield* brake(2);
  s.route.depart();yield passed;yield .87;
  stage(3);
  s.route.air=.23;
  yield* check(Seam,'试刹漏气了，补上！');
  yield* check(Cart);
  yield* check(Block);
  stage(4);yield* check(Brake,'再给风缸补气。',true);
  A.whistle();G.yell('站台到了。看黄标！','alert');yield .68;
  yield* brake(5);
  stage(6);
  yield* check(Hitch,'把停车闸锁紧！',true);
  s.route.board();yield passed;yield 1.45;
}
function* bridgeRun(){
  const s=G.sim;
  G.yell('载满了人，别让火追上！','alert');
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

  G.stopVent();stage(5);G.yell('主阀卡了，带压拆不开！','alert');
  yield ()=>s.crest<=0||s.empty;
  if(!s.empty){A.whistle();G.yell('下坡了，趁现在！','panic');}
  yield ()=>s.empty;G.stopVent();A.whoosh();
  G.yell(s.early>.6?'早了，还在上坡。':'滑行！搜主阀！','alert');
  yield .89;put(Core);yield clear;
  s.fireUp();G.yell('给汽！接上三拍！','alert');put(Pin,true);yield clear;

  yield .87;stage(6);
  A.whistle();G.yell('到桥了。火上车了！','panic');
  put(Block);yield .77;put(Cup);yield .88;put(Seam);
  yield clear;yield .87;put(Nozzle);yield clear;
  yield .9;G.yell('再敲三下！');put(Pin);
  yield clear;
  s.lastSpan=22;G.yell('最后一节也要过桥！','alert');
  yield ()=>s.lastSpan===0;
  A.whistle();yield .79;
}

export function* mission(){
  const s=G.sim;
  stage(1);yield 1.13;
  if(!G.hard&&!G.ui.told.flip){
    s.press=.84;
    G.hud.lesson({text:'汽压太高，点「放汽」降压',done:()=>s.press<.51,after:'车慢了，点「蓄汽」提速'});
    yield ()=>!G.hud.les;
    G.ui.tell('flip'); yield .63;
  }
  yield* [signalRun,mountainRun,stationRun,bridgeRun][s.ep-1]();
  G.win();
}
