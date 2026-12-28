// 阿澈独自引航。四次出航可以分别开始，航行目标和故障共用当前这张航图。
import { G } from './game.js';
import { S as A } from './audio.js';
import { Nut, Pin, Dust, Cup, Cart, Block, Jam, Seam, Stop, Counter, Flux, Ring, Prime, Signal, Inrush, Tow } from './faults.js';

const idle=()=>!G.faults.length&&!G.cur&&!G.leave&&!G.rv;
const say=(text,mood)=>G.yell(text,mood);
const one=(K,arg)=>G.add(new K(arg));
const slot=()=>Math.floor(Math.random()*4);
function* single(K,seconds=.63,arg){
  one(K,arg);
  yield idle;
  if(seconds)yield seconds;
}

export const trips=[
  null,
  {jobs:9,pace:108,aim:'核对塔灯',
    opening:['我是引航员阿澈。渡鸦让船队跟着红浮标，改道去废港。',
      '他们说塔灯每次都晚闪一拍。可这枚浮标，昨天还不在这儿。',
      '把船上的钟修准，我来对灯。']},
  {jobs:9,pace:111,aim:'核对潮向',
    opening:['渡鸦说，是潮水把浮标冲走的。','你看，潮水往东，红浮标却在往西走。','糟了，浪打进钟箱了！']},
  {jobs:7,pace:95,aim:'追上拖船',
    opening:['看，拖船在拉那枚红浮标！','绳头上挂着块铅牌。拿到它，就知道这船从哪儿来的。']},
  {jobs:17,pace:222,aim:'叫住船队',
    opening:['三艘船都跟着红浮标走了。再往前就是暗礁！','我的钟也乱了。帮我对上塔灯，我得把他们带回来。']},
];

// 先接一组双闪，第二次要跨过空拍听完两组。拐弯和工具提示不同时抢第一句话。
function* timing(s){
  one(Nut);
  say('左轴松了！拧紧它，船还在往前走。');
  yield idle;
  yield .68;
  yield* single(Dust);
  G.objective='对第一组灯';
  say('灯闪两下就停一拍。听，钟走快了。');
  yield* single(Signal,.66,2);

  G.leg=2;
  G.objective='修发条';
  s.waveHit(.58);
  s.narrows(181);
  say('礁石就在弯后面。发条轴让人剪断了！','panic');
  yield* single(Cart);
  yield* single(Cup);
  G.objective='找停住的轮';
  say('有个轮子没跟上。拿探针看看。');
  yield* single(Jam,.55,slot());

  G.leg=3;
  G.objective='补好钟架';
  say('前面两块礁快挤到一块了，走中间！','panic');
  s.narrows(108);
  yield* single(Seam);
  yield* single(Stop);
  G.leg=4;
  G.objective='对两组灯';
  s.waveHit(-.76);
  say('这次听两组。中间那一拍，别敲。');
  yield* single(Signal,.24,4);
}

function* tide(s){
  G.objective='抽干积水';
  say('快抽水，别让它淹到右轴。');
  yield* single(Inrush);
  yield* single(Flux);
  yield* single(Stop);
  G.leg=2;
  G.objective='堵漏排水';
  s.waveHit(.62);
  one(Seam);
  yield 1.25;
  say('又进水了！钟架能等，右轴等不了。','panic');
  one(Inrush);
  yield idle;
  yield .55;
  G.leg=3;
  G.objective='核对退潮';
  say('水退了，礁石都露出来了。','panic');
  s.narrows(126);
  yield* single(Jam,.63,slot());
  yield* single(Cup);
  G.leg=4;
  G.objective='跟紧红浮标';
  s.waveHit(-.71);
  one(Inrush);
  yield 1.24;
  one(Counter);
  say('钟跑快了，隔一拍再敲。');
  yield idle;
}

// 扯开挂钩之后仍要追船。贴近航线才能在拖船带着假标进废港之前靠拢。
function* chase(s){
  G.objective='追上拖船';
  s.waveHit(.41);
  yield* single(Tow,.45,'line');
  s.nav.trackTug();
  G.leg=2;
  G.objective='紧跟船尾';
  say('缆绳打裂了钟架！我得靠这只钟算转弯的时机。','panic');
  s.waveHit(-.57);
  s.narrows(178);
  yield* single(Seam);
  yield* single(Stop);
  say('这轮子卡住了。转晚一步，咱们就撞礁了。');
  yield* single(Jam,.51,slot());
  G.leg=3;
  s.waveHit(.64);
  say('拖船绕过礁了，快躲开它的浪！','panic');
  s.narrows(103);
  one(Dust);
  yield 1.12;
  one(Pin);
  yield idle;
  // 钟一恢复就回甲板，追到船尾立刻取证。没贴近时转回航道，比拖着修钟更有效。
  G.leg=4;
  G.objective='贴近船尾';
  G.hud.pops.length=0;
  s.nav.tug.final=true;
  G.go(.38);
  if(s.nav.tug.gap>12){
    G.instruction='沿虚线追上拖船';
    yield ()=>s.nav.tug.gap<=12;
    G.instruction='';
  }
  s.nav.tug=null;
  G.objective='冻脆封蜡';
  say('铅牌上有蜡。用液氮冻脆它，别用火。');
  yield* single(Tow,0,'seal');
}

// 危险按三段礁带逐步逼近。缆绳、发条和机芯各修一次，最后只留掌舵。
function* lead(s){
  G.objective='叫住船队';
  say('前面的船，回话！你们走错了！','panic');
  yield* single(Signal,.6,2);
  s.waveHit(.74);
  say('他们没听见。浪倒是先到了。');
  yield* single(Dust);
  yield* single(Pin);
  G.leg=2;
  G.objective='恢复走时';
  say('要进浅滩了！发条也绷断了。','panic');
  s.narrows(323);
  yield* single(Cart);
  s.waveHit(-.66);
  yield* single(Block);
  const odd=slot();
  say('齿缝里也进盐了。');
  yield* single(Jam,.45,odd);

  G.leg=3;
  G.objective='抢排海水';
  s.narrows(257);
  s.waveHit(.66);
  say('又一个浪头，钟架撑不住了！','panic');
  one(Seam);
  yield 1.9;
  one(Inrush);
  yield idle;
  yield .52;
  yield* single(Stop);
  say('走快了！隔一拍再敲。');
  yield* single(Counter,.44);

  G.leg=4;
  G.objective='接回灯号';
  s.narrows(208);
  s.waveHit(-.92);
  A.rocks();
  say('小心横浪！稳住，再接两组灯。','panic');
  one(Nut);
  yield 1.54;
  one(Cup);
  yield 1.62;
  one(Signal,4);
  yield idle;
  yield .55;
  G.objective='堵住漏油';
  yield* single(Flux);
  say('拖索横在航道上，得把它解开！','panic');
  yield* single(Tow,.28,'line');

  G.leg=5;
  G.objective='查找倒转轮';
  G.finale=true;
  s.narrows(172);
  say('前面只能一艘艘过。偏偏这只轮子还在倒转！','panic');
  A.rocks();
  yield* single(Ring,0,(odd+1+Math.floor(Math.random()*3))%4);
  say('钟停了！上紧发条，我来接灯号。','panic');
  G.objective='重接灯号';
  yield* single(Prime,0);

  G.leg=6;
  s.nav.startFleet(s);
  G.go(.48);
  A.clearWater();
  const replies=['收到，第一艘跟我走！','第二艘吃水深，贴紧中线！','最后一艘，留神第二道弯！'];
  while(s.nav.fleet.ships<3){
    const passed=s.nav.fleet.ships;
    G.objective='领航 '+passed+'/3';
    say(replies[passed],passed===2?'alert':'joy');
    G.instruction='把船开进两盏灯之间';
    yield ()=>s.nav.fleet.ships>passed;
    G.hud.buzz([16,35,20]);A.salute(passed);
  }
  G.instruction='';
}

const scripts=[null,timing,tide,chase,lead];
export function* mission(){
  const s=G.sim,entry=trips[G.episode],key='pilot'+G.episode;
  G.leg=1;G.objective=entry.aim;
  if(!G.ui.told[key]){
    G.hud.call(entry.opening.map((text,i)=>({who:'partner',text,mood:i?'alert':'calm'})),()=>{});
    G.ui.tell(key);
    yield .1;
  }
  G.steer=true;
  if(!G.hard&&!G.ui.told.helm){
    s.teach();
    yield ()=>!s.lesson;
    G.ui.tell('helm');
  }
  yield .32;
  yield* scripts[G.episode](s);
  G.hud.clearHelm();
  G.steer=false;s.clear=true;
  s.recover(G.episode===4?18:9);
  G.objective=['','塔灯准点','发现拖索','拿到铅封','三船过礁'][G.episode];
  G.progress=1;
  A.clearWater();
  if(G.episode!==3)yield .35;
  G.win();
}
