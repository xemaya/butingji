// 四次出车分别看灯、过弯、停站和冲过火线。行车进度只等真实判定。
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
  put(F,arg);yield clear;yield .54;
}
function* whistle(n){
  const s=G.sim;
  stage(n);s.route.signal(s);
  yield passed;yield .42;
}
function* brake(n){
  const s=G.sim;
  stage(n);s.route.stop(s);
  yield parked;yield .58;
}
function* signalRun(){
  yield* check(Bell,'汽笛里塞着颗钉子！');
  yield* check(Nut);
  yield* whistle(2);
  stage(3);
  yield* check(Cart,'笛声太小，拿探针查查锅炉！');
  yield* check(Pin,'圈一合就敲，跟着轮子来！');
  yield* whistle(4);
  stage(5);
  yield* check(Cup,'车轴干了，得给它上油。');
  yield* check(Grate);
  yield* check(Seam);
  yield* check(Block);
  yield* whistle(6);
  G.yell('看，道岔开了！','joy');yield .83;
}
// 第一弯练收汽。第二弯要兼顾灭火。急弯的安全阀失灵，放汽只剩一半力气。
function* mountainRun(){
  const s=G.sim,d=s.route;
  stage(2);d.bend(s);yield passed;yield .48;
  stage(3);
  yield* check(Sand,'没沙就要打滑！拿扳手敲通沙管。');
  put(Pin);yield 1.25;put(Nozzle);yield clear;
  yield .54;
  stage(4);G.yell('左弯里头还有急弯！','alert');d.bend(s);
  yield ()=>!d.job||d.phase==='inside'&&d.distance>d.start+.28;
  G.yell('车轴冒火了！','alert');put(Block);
  yield ()=>passed()&&clear();yield .52;
  stage(5);
  yield* check(Cart,'还在漏汽，拿探针查阀！');
  yield* check(Cup);
  stage(6);G.yell('阀卡住了！还能放汽，得早一点！','panic');
  d.valve=put(Relief);d.bend(s);
  yield ()=>passed()&&clear();
  G.yell('看见站台了！','joy');yield 1.27;
}
function* stationRun(){
  const s=G.sim;
  yield* check(Hitch,'刹车上了锁！');
  yield* check(Nut);
  yield* check(Brake,'抽掉缸里的水，再打气。');
  A.whistle();G.yell('前头没人，试试刹车。');yield .48;
  yield* brake(2);
  s.route.depart();yield passed;yield .53;
  stage(3);
  s.route.air=.23;
  yield* check(Seam,'一刹车就漏气，快补上！');
  yield* check(Cart);
  yield* check(Block);
  stage(4);yield* check(Brake,'再给刹车打足气。',true);
  A.whistle();G.yell('到站了，盯紧右上那条黄线！','alert');yield .45;
  yield* brake(5);
  stage(6);
  yield* check(Hitch,'先锁闸，再开门！',true);
  s.route.board();yield passed;yield .81;
}
function* bridgeRun(){
  const s=G.sim;
  yield* check(Nut,'车上坐满了人，汽管不能漏！');
  yield* check(Block);
  yield* check(Sand,'车轮在空转，敲开沙管！');
  stage(2);
  yield* check(Cup);
  const slag=put(Grate);
  // 夹出最后一块炉渣时，烟和火星先向车尾倒。风扑过来时手上立刻有活。
  yield ()=>slag.st>=2||slag.done;
  s.crosswind=true;G.yell('起风了！快，看车尾！','alert');
  yield clear;
  stage(3);A.whistle();put(Seam);
  G.yell('火借着风上来了，快冲出去！','panic');
  yield clear;yield .52;
  yield* check(Cart,'锅炉还漏，拿探针找！');
  yield* check(Pin,'轮子一颠一颠的，敲紧连杆销！');

  stage(4);
  G.yell('还能放汽！先降压，再修阀！','panic');
  s.relief=put(Relief);yield 1.86;put(Nozzle);
  yield clear;yield .53;
  G.yell('上坡了，别把汽全放掉！','alert');
  put(Nut);yield 1.14;put(Grate);yield clear;
  yield .44;const oil=put(Cup);
  // 补最后一缸油时已经在爬坡。坡顶前可以提前收汽，但放空会丢牵引力。
  yield ()=>oil.st>0||oil.done;
  stage(5);G.yell('到坡顶再放光汽，咱们滑下去！','alert');
  yield ()=>s.crest<=0||s.empty;
  if(!s.empty){A.whistle();if(!s.release)G.yell('到坡顶了，点放汽！','panic');}
  yield ()=>s.empty;G.stopVent();A.whoosh();
  yield clear;
  yield* check(Core,s.early>.6?'放早了，趁还能滑，查主阀！':'趁车还在滑，拿探针找锁！');
  s.fireUp();G.yell('跟着圈敲，把车轮带起来！','alert');put(Pin,true);yield clear;

  yield .51;stage(6);
  A.whistle();G.yell('上桥！守住车尾！','panic');
  put(Block);yield .88;put(Cup);yield .94;put(Seam,true);
  yield clear;yield .62;put(Nozzle);yield clear;
  // 最后一段只顾车，不再补一轮同样的敲击。汽压实实在在地拉着车厢走。
  s.lastSpan=22;G.yell('车尾还在桥上，拉一把！','alert');
  yield ()=>s.lastSpan===0;
  A.whistle();yield .58;
}

export function* mission(){
  const s=G.sim;
  stage(1);yield .68;
  if(!G.hard&&!G.ui.told.flip){
    s.press=.84;
    G.hud.lesson({text:'汽压高了，点放汽',done:()=>s.press<.51,after:'点蓄汽，把车速提起来'});
    yield ()=>!G.hud.les;
    G.ui.tell('flip');yield .33;
  }
  yield* [signalRun,mountainRun,stationRun,bridgeRun][s.ep-1]();
  G.win();
}
