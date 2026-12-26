// 六段航程。目击的现象 → 判断 → 操作。看穿中的四轮各唱一拍，不给错轮画圈。
import { G } from './game.js';
import { S as A } from './audio.js';
import { Nut, Pin, Dust, Cup, Cart, Block, Jam, Seam, Stop, Counter, Flux, Ring, Prime, Finish } from './faults.js';

const idle=()=>!G.faults.length&&!G.cur&&!G.leave;
const say=(s,m)=>G.yell(s,m), one=K=>G.add(new K());
const pickSlot=()=>Math.floor(Math.random()*4);
function* hidden(K,slot) {
  const f=G.add(new K(slot));let wait=0;
  yield dt=>{
    if(!f.hid)return true;
    if((wait+=dt)>9){wait=0;G.hud.say('点看穿，查里面。','alert');}
    return false;
  };
  yield idle;
}
export function* mission(){
  const hard=G.hard, s=G.sim;
  // 一、从上岸的列车接过人和账本。拨针响起，船第一次偏航。
  G.leg=1;
  if(!G.ui.told.call){
    G.hud.call([{who:'partner',text:'接到林姐了。船进了礁带。',mood:'alert'},
      {who:'partner',text:'钟慢了，快撞礁了！',mood:'panic'},
      {who:'mate',text:'师傅的船还在等校时。'}],()=>{});
    G.ui.tell('call');yield .12;
  }
  yield 1.1;one(Nut);say('左轴松了。');
  yield idle;yield 1.35;
  one(Pin);say('跟着高声补拍。');
  yield idle;yield 1.40;
  one(Dust);say('浪从舷窗进来了！','panic');
  yield idle;yield 1.45;
  G.steer=true;s.delta=.84;A.rocks();
  if(!hard&&!G.ui.told.helm){
    G.hud.lesson({text:'按住阿岚，船就回正',done:()=>s.err<.14,after:'松手，别压过头'});
    yield ()=>!G.hud.les;G.ui.tell('helm');
  }else say('回正就松手。');
  yield 1.5;one(Cup);yield idle;yield 1.4;
  // 二、右轴积盐。吹开之后钟仍慢，停住的碎齿才是根因。
  G.leg=2;
  one(Cart);say('发条绷断了！','panic');yield idle;
  yield 1.6;one(Block);s.waveHit(-.65);say('右轴上全是盐。');
  yield idle;yield 1.45;G.hud.say('还慢。点看穿，找停的轮。','alert');
  const odd=pickSlot();yield* hidden(Jam,odd);
  yield 1.15;say('碎屑刮干了油！');one(Cup);yield idle;
  yield 1.25;say('前面就是礁缝。','joy');yield 1.75;
  // 三、罗盘倒下，游丝带磁。第二次对拍改听低声。
  G.leg=3;
  yield ()=>hard||G.time>=30;
  one(Seam);s.waveHit(.66);say('罗盘砸在钟上了！','panic');
  yield 2.25;one(Stop);yield idle;yield 2.10;
  one(Counter);say('快了！这回听低声。');
  yield idle;yield 1.55;
  one(Flux);say('外圈还带着磁。');
  yield 1.25;one(Dust);yield idle;yield 1.75;
  // 四、外浪把船掀向另一侧，三件事挤在同一个回摆窗口。
  G.leg=4;
  s.waveHit(-.92);A.rocks();say('左边有礁！','panic');
  one(Cup);yield 1.50;one(Nut);yield 1.60;one(Pin);yield idle;
  yield 1.90;
  say('浪退了，轴反着拧！');s.waveHit(.88);
  one(Stop);yield 1.37;one(Seam);yield 1.15;one(Cart);yield idle;
  yield 1.85;
  // 五、假拍来自第二只擒纵。拉出铜圈，所有滴答声戛然而止。
  G.leg=5;G.finale=true;s.narrows();say('前面只够一条船！','panic');A.rocks();yield 2.1;
  say('怎么有两声答？','panic');yield 2.25;G.hud.say('看穿，找倒着转的。','alert');
  yield* hidden(Ring,(odd+1+Math.floor(Math.random()*3))%4);
  G.ring=true;G.silent=true;G.lastTurn=G.turn;A.quiet();yield 1.28;
  say('没声了！快上弦。','panic');one(Prime);yield idle;
  yield .71;
  // 六、在压迫声底暂退时接回前三拍。误击可以再接。
  G.leg=6;s.waveHit(-.82);
  G.silent=false;s.turn=G.turn=Math.ceil(G.turn)+.24;one(Finish);say('高、低、高！','panic');yield idle;
  G.steer=false;s.delta=0;s.recover(22);
  A.clearWater();yield 1.15;say('过去了！','joy');yield 1.75;
  G.win();
}
