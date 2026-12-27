// 阿澈独立完成四次引航。每场从选择的航段开始，不依赖前一场的存档。
import { G } from './game.js';
import { S as A } from './audio.js';
import { Nut, Pin, Dust, Cup, Cart, Block, Jam, Seam, Stop, Counter, Flux, Ring, Prime, Signal, Inrush, Tow } from './faults.js';

const idle=()=>!G.faults.length&&!G.cur&&!G.leave&&!G.rv;
const say=(text,mood)=>G.yell(text,mood);
const one=(K,arg)=>G.add(new K(arg));
const slot=()=>Math.floor(Math.random()*4);
function* single(K,seconds=1.18,arg){
  one(K,arg);
  yield idle;
  yield seconds;
}

export const trips=[
  null,
  {jobs:9, pace:111, aim:'核对塔灯',
    opening:['我是引航员阿澈。','渡鸦集团说无人灯塔慢了，让船队去废港。','先校钟对灯，看浮标有没有被调包。'],
    ending:'钟和塔灯分秒不差，错的是浮标。'},
  {jobs:10, pace:122, aim:'核对潮汐',
    opening:['渡鸦说浮标被潮水冲走了。','潮正往东涨，那枚标却往西走。','水进钟箱了！赶快排水。'],
    ending:'潮水退了，浮标还在动。下面有拖索！'},
  {jobs:10, pace:124, aim:'追查拖索',
    opening:['渡鸦的拖船正驶向废港 17 号泊位。','追上拖船，扯掉挂钩，拿到浮标上的编号。'],
    ending:'铅封上的鸦印和废港编号对上了。'},
  {jobs:22, pace:274, aim:'接通塔灯',
    opening:['三艘船正跟着假浮标驶向废港！','渡鸦还动过我的航海钟。','抢回灯号，我带他们过礁。'],
    ending:'三船入港，伪标被扣。无人灯塔的灯一秒也没错。'},
];

// 一、灯号的空拍也属于信号。第一个双闪建立记忆，最后再用两组双闪校核。
function* timing(s){
  yield* single(Nut);
  yield* single(Dust);
  G.objective='对准双闪';
  say('圈合拢就敲。敲两次，停一拍。');
  yield* single(Signal,1.3,4);
  G.leg=2;
  G.objective='排查走慢';
  s.waveHit(.62);
  say('发条轴被剪断了。');
  yield* single(Cart);
  yield* single(Cup);
  say('探针找不转的轮。');
  yield* single(Jam,1.25,slot());
  G.leg=3;
  say('前面礁缝变窄，守住航道中线！','panic');
  yield .63;
  s.narrows(103);
  G.objective='校准航钟';
  yield* single(Seam);
  yield* single(Stop);
  G.leg=4;
  G.objective='复核灯闪';
  s.waveHit(-.68);
  say('再看塔灯，连闪两组。');
  yield* single(Signal,.74,4);
}

// 二、第一处单独教排水，随后故障和潮水撞在一起。及早排水可完全避免盐垢。
function* tide(s){
  G.objective='抢排积水';
  say('水到红线，右轴会结盐。');
  yield* single(Inrush);
  yield* single(Cup);
  yield* single(Stop);
  yield* single(Cart);
  G.leg=2;
  G.objective='堵漏排水';
  s.waveHit(.62);
  one(Seam);
  yield 1.1;
  if(!G.hard)yield ()=>G.time>=30;
  say('潮水倒灌，先抽水！','panic');
  one(Inrush);
  yield idle;
  yield 1.08;
  G.leg=3;
  G.objective='核对退潮';
  s.narrows(135);
  say('潮位在降。查查潮汐轮。');
  yield* single(Jam,1.22,slot());
  yield* single(Flux);
  G.leg=4;
  G.objective='追踪逆流';
  s.waveHit(-.71);
  one(Inrush);
  yield 1.24;
  one(Counter);
  yield idle;
  yield .8;
}

// 三、先解掉拖索上的钩，再贴近另一枚标。标门变绿时拖动，错过可续夹。
function* chase(s){
  // 第一件事就是追拖船。先熟悉转舵和拖钩一起做，之后才有钟里的故障。
  G.objective='追上拖船';
  s.waveHit(.41);
  say('先跟上拖船，船到两标之间再拉！');
  yield* single(Tow,1.24,'line');
  G.leg=2;
  G.objective='追上假标';
  say('钩松了！回弹的钢索撞停了钟。','panic');
  yield* single(Stop);
  yield* single(Seam);
  yield* single(Jam,1.22,slot());
  yield* single(Cup);
  yield* single(Cart);
  G.leg=3;
  s.narrows(136);
  s.waveHit(-.68);
  one(Dust);
  yield 1.12;
  one(Pin);
  yield idle;
  yield 1.25;
  yield* single(Flux);
  G.leg=4;
  G.objective='取下铅封';
  say('先冻脆铅封，再进两标之间拉下来。');
  yield* single(Tow,.85,'seal');
}

// 四、三种异常都要应对。取下干扰机芯的封箍，重新上弦，带三艘船走完最后三道弯。
function* lead(s){
  const hard=G.hard;
  one(Nut);
  say('左轴松了。');
  yield idle;
  yield 1.15;
  one(Dust);
  say('浪打进来了，拿气压枪吸水！', 'panic');
  yield idle;
  yield 1.2;
  one(Pin);
  say('一拍一下，共三拍。');
  yield idle;
  yield 1.38;
  s.waveHit(0.72);
  one(Cup);
  say('右轴烫手！');
  yield idle;
  yield 1.3;

  // 水退，盐留在齿间。冻脆敲净后仍然慢，探针里真正停住的轮才是根因。
  G.leg = 2;
  G.objective = '恢复走时';
  s.narrows(385);
  one(Cart);
  say('发条绷断了！', 'panic');
  yield idle;
  yield 1.5;
  one(Block);
  s.waveHit(-0.65);
  say('右轴上全是盐。');
  yield idle;
  yield 1.45;
  say('探针找不转的轮！');
  const odd = Math.floor(Math.random() * 4);
  G.add(new Jam(odd));
  yield idle;
  yield 1.15;
  say('碎屑刮干了油！');
  one(Cup);
  yield idle;
  yield 1.25;
  say('前面就是礁缝。', 'joy');
  yield 1.55;

  // 罗盘砸裂钟桥。修好后，拨齿改听相反的低声。
  G.leg = 3;
  G.objective = '抢排潮水';
  yield () => hard || G.time >= 30;
  one(Seam);
  s.waveHit(0.66);
  say('罗盘砸裂了钟架，焊住裂缝！', 'panic');
  yield 2.25;
  one(Inrush);
  yield idle;
  yield 1.1;
  one(Stop);
  say('右轴锈住了。先加热。');
  yield idle;
  yield 1.18;
  one(Counter);
  say('换拍了！看圈敲。');
  yield idle;
  yield 1.45;
  one(Flux);
  say('油封开裂了。');
  yield idle;
  yield 1.32;

  // 三处一起来，右手接着修，左手随弯道打舵。
  G.leg = 4;
  G.objective = '对准双闪';
  s.narrows(255);
  s.waveHit(-0.92);
  A.rocks();
  say('礁缝里有横浪！', 'panic');
  one(Nut);
  yield 1.48;
  one(Cup);
  yield 1.56;
  one(Signal,4);
  yield idle;
  yield 1.65;
  say('浪打回来，轴又卡了！');
  s.waveHit(0.88);
  one(Stop);
  yield 1.45;
  one(Cart);
  yield 1.75;
  one(Seam);
  yield idle;
  yield 1.69;

  one(Tow,'line');
  yield idle;
  yield 1.48;
  // 两声低响，离合轮里的旧销被人套了铜圈。顺着假拍查到它，拔掉，机芯骤停。
  G.leg = 5;
  G.objective = '找出干扰';
  G.finale = true;
  s.narrows();
  say('礁缝只能逐艘过！', 'panic');
  A.rocks();
  yield 2.1;
  say('有个齿轮在倒转！', 'panic');
  G.add(new Ring((odd + 1 + Math.floor(Math.random() * 3)) % 4));
  yield idle;
  say('钟停了！快上弦。', 'panic');
  G.objective = '重接灯号';
  one(Prime);
  yield idle;

  G.leg=6;
  s.nav.startFleet(s);
  A.clearWater();
  say('塔灯对上了。三船跟我走！','joy');
  while(s.nav.fleet.ships<3){
    const passed=s.nav.fleet.ships;
    G.objective='领航 '+passed+'/3';
    G.instruction='驶入两标之间，守住绿线';
    yield ()=>s.nav.fleet.ships>passed;
    G.hud.buzz([16,35,20]);
    A.click(.8);
    if(passed<2)say(passed===0?'第一艘过了！':'第二艘过了，接最后一艘！','joy');
  }
  G.instruction='';
}

const scripts=[null,timing,tide,chase,lead];
export function* mission(){
  const s=G.sim,entry=trips[G.episode],key='pilot'+G.episode;
  G.leg=1;
  G.objective=entry.aim;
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
    say('一边修钟，一边转舵。','joy');
  }
  yield 1.1;
  yield* scripts[G.episode](s);
  G.hud.clearHelm();
  G.steer=false;
  s.clear=true;
  s.recover(G.episode===4?22:9);
  G.objective=G.episode===4?'全船过礁':'核验完成';
  G.progress=1;
  A.clearWater();
  yield .8;
  G.win();
}
