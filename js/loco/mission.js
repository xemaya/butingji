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
  yield* check(Cart,'回笛太轻，拿探针找卡住的阀！');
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
// 手上正修着时看不清小图。到了黄标还没放汽，石叔补喊一声。
const mark=n=>()=>{
  const s=G.sim,d=s.route;
  if(d.job&&d.rung<n)return false;
  if(d.job&&!s.release)G.yell('黄标到了，放汽！','panic');
  return true;
};
// 先开车，再修车。三个弯分别考：收一次、弯中再收一次、阀卡着时先修还是先收。
function* mountainRun(){
  const s=G.sim,d=s.route;
  yield* curve(2);
  stage(3);
  yield* check(Sand,'起风了，快清沙管！');s.clearedSand=true;
  put(Pin);yield .8;put(Nozzle);yield clear;
  yield .9;
  stage(4);G.yell('这弯越走越急！','alert');d.bend(s);
  yield ()=>!d.job||d.phase==='inside'&&d.distance>d.start+.35;
  G.yell('车轮蹭出了火！','alert');put(Block);
  yield mark(1);yield ()=>passed()&&clear();yield .92;
  stage(5);
  G.yell('又起风了，快堵漏！','alert');put(Cart);yield clear;
  yield .93;put(Cup);yield clear;
  yield .9;
  stage(6);G.yell('阀卡了，放汽只能减一半！','panic');
  d.valve=put(Relief);d.bend(s);
  yield mark(0);yield ()=>passed()&&clear();
  G.yell('撤离站到了！','joy');yield 1.8;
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
  stage(4);yield* check(Brake,'再给刹车打气。',true);
  A.whistle();G.yell('到站了，看右上的黄线！','alert');yield .68;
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

  stage(4);G.yell('上坡了！压力高就放汽！','panic');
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
  s.fireUp();G.yell('让轮子转起来！每圈敲一下！','alert');put(Pin,true);yield clear;

  yield .87;stage(6);
  A.whistle();G.yell('上桥！别让火追上车尾！','panic');
  put(Block);yield .77;put(Cup);yield .88;put(Seam);
  yield clear;yield .87;put(Nozzle);yield clear;
  yield .9;G.yell('再敲三下！');put(Pin);
  yield clear;
  s.lastSpan=22;G.yell('车尾还在桥上，稳住汽压！','alert');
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
