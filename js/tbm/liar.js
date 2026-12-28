// 表针被动过两次手脚。第一只夹子让它偏，第二只夹子让它慢。
// 字幕只点出矛盾。辨别该推还是排，必须看泥往哪儿走。
import { S as A } from './audio.js';
import { G } from './game.js';
import { Ram, Gate, Oil, Plate, Clay, Joint, Head, Core, Clip } from './faults.js';
import { hollow } from './void.js';
import { clear, put, flip } from './beats.js';

function* signs(){
  const s=G.sim;
  // 第一次偏高就能拧缸，第二次偏低时可收尾。只在尚未学过的现场说出征兆。
  s.strike(.756);A.rock();put(Ram);
  if(!G.hard)G.yell('土压一高，泥就往脚下冒。','alert');
  yield ()=>s.vent&&s.real<.635;
  s.strike(.22);A.rock();
  if(!G.hard)G.yell('土压低了，头顶会掉土。','alert');
  yield ()=>!s.vent&&s.real>.36&&clear();yield .39;
}
function honest(text){
  const s=G.sim;s.lie=null;s.noticed=false;s.steady();A.seat();G.hud.buzz([20,40,20]);G.yell(text,'joy');
}
// 先从金格外把指针带回来才开始算，起点再好也不能蹭到免费时间。
function* grip(){
  const s=G.sim;s.enter(6,95.4);
  s.aim=G.hard?[.415,.585]:[.4,.6];
  G.go(.53);
  s.hold={start:s.progress,need:5,held:0,inside:0,outside:0,kick:1.2,kicks:0,last:-9,slams:0,catches:0,engaged:false};
  s.strike(s.vent?.34:.66);A.rock();G.yell('最后一层！把指针稳在金格里！','alert');
  let was=false,slams=0,half=false,quiet=1.4;
  yield dt=>{
    const H=s.hold;quiet-=dt;
    const inBand=s.open&&H.engaged;
    if(inBand!==was){
      was=inBand;if(was)A.clink();else A.slip();G.hud.buzz(was?26:[14,40,14]);
    }
    if(H.slams>slams&&quiet<=0){quiet=1.6;G.yell('慢点，等指针回过来！','panic');}
    slams=H.slams;
    if(!half&&H.held>H.need*.55){half=true;quiet=1;G.yell('石头裂了，再顶一下！','alert');}
    return H.held>=H.need;
  };
  const clean=s.hold.outside<1.5&&!s.hold.slams;
  s.hold=s.aim=null;G.score+=clean?800:400;A.seat();G.hud.buzz([20,40,20]);
  G.yell('钻透了！','joy');
}
export const intro=[
  {name:'阿满',face:'assets/crew/radio.svg',text:'陆姐，两位师傅跟上来了，原图也在。',mood:'calm'},
  {name:'阿满',face:'assets/crew/radio.svg',text:'渡鸦要封出口！咱们得带着大伙儿出去！',mood:'alert'},
];
export function* mission(){
  const s=G.sim;
  s.enter(1,18);yield .72;yield* flip();
  yield* signs();
  s.enter(2,38);
  s.lie={off:.25};s.strike(.2);yield .76;
  if(!G.hard)G.yell('表上看着没事，地面怎么在晃？','alert');
  put(Oil);yield 1.08;s.noticed=true;
  G.yell(G.hard?'这表让人动过了！':'别信这表，看地面！','panic');
  yield clear;yield .48;
  s.lie.off=-.25;s.strike(.73);put(Clay);yield clear;yield .42;
  G.yell('用探针照照表管！','alert');put(Clip);yield clear;
  honest('一只夹子，把表针拨歪了！');yield .87;

  s.enter(3,56);yield* hollow();yield .66;
  // 空洞刚填，接头和排土口一起受压，省去重复的焊缝。
  s.enter(4,76);s.lie={lag:3.4};s.strike(.75);yield .66;
  s.noticed=true;G.yell('表针慢了！还是看地面！','panic');
  put(Gate);yield .98;put(Joint);yield clear;yield .65;
  s.strike(.26);put(Plate);yield clear;yield .48;
  s.enter(5,79);A.rock();s.jam=true;s.strike(Math.max(s.real,.76));
  G.yell('刀盘怎么停了？照照里头！','panic');put(Core);yield clear;
  honest('钢索底下也藏了只夹子！');yield .94;
  G.yell('圈合拢时敲！敲三下，刀盘就能转了。','alert');put(Head,true);yield clear;
  s.jam=false;s.boost=3.08;s.strike(.737);A.rock();yield .64;

  s.enter(6,88);G.yell('出口就在前头，两位跟紧！','alert');
  put(Oil);yield .84;put(Gate);yield clear;yield .57;
  s.enter(6,90);put(Ram);yield clear;yield .48;
  yield* grip();
  s.steady();s.enter(6,96);s.sprint(.95);
  yield ()=>s.progress>=1;
  G.go(.69);G.yell('见光了！咱们出来了！','joy');A.rock();yield .74;G.win();
}
