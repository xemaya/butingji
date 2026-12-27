// 第四场：原来的整段路，加上渡鸦动过的假表。指针不对就看地面：冒泥是高，掉土是低。
import { S as A } from './audio.js';
import { G } from './game.js';
import { Ram, Gate, Oil, Plate, Clay, Joint, Head, Seam, Core, Clip } from './faults.js';
import { hollow } from './void.js';
import { clear, put, flip } from './beats.js';

const level=()=>Math.abs(G.sim.real-.5)<.16;
// 表还准的时候，把两种样子都见一遍：高了脚下冒泥，低了头顶掉土
function* signs(){
  const s=G.sim,talk=!G.hard;
  s.strike(.79);A.rock();yield .9;if(talk)G.yell('表高，脚下就冒泥。','alert');
  yield level;yield .5;
  s.strike(.2);A.rock();yield .9;if(talk)G.yell('表低，头顶就掉土。','alert');
  yield level;yield .5;
}
function honest(text){
  const s=G.sim;s.lie=null;s.noticed=false;s.steady();A.seat();G.hud.buzz([20,40,20]);G.yell(text,'joy');
}
// 最后几米泥压两头跑，左右点着才留得在金格里。攒够几秒打穿，掉出去往回退，随时能救
function* grip(){
  const s=G.sim;s.enter(6,95.4);
  s.aim=G.hard?[.415,.585]:[.4,.6];
  s.hold={need:5,held:0,inside:0,outside:0,kick:1,kicks:0,last:-9,slams:0};
  s.strike(.5);A.rock();G.yell('守住金格五秒，偏高就排土！','alert');
  let was=true,slams=0,half=false,quiet=1.4;
  yield dt=>{
    const H=s.hold;quiet-=dt;
    if(s.open!==was){
      was=s.open;if(was)A.clink();else A.slip();G.hud.buzz(was?26:[14,40,14]);
    }
    if(H.slams>slams&&quiet<=0){quiet=1.6;G.yell('别乱点，看着指针点！','panic');}
    slams=H.slams;
    // 正在往回走就不催
    if(!was&&s.vent!==(s.real>.5)&&quiet<=0){quiet=2.6;G.yell(G.hard?'掉出金格了！':s.real>.5?'偏高了，点排土！':'偏低了，点推进！','panic');}
    if(!half&&H.held>H.need*.55){half=true;quiet=1;G.yell('顶住，就快通了！','alert');}
    return H.held>=H.need;
  };
  const clean=s.hold.outside<1.5&&!s.hold.slams;
  s.hold=s.aim=null;G.score+=clean?800:400;A.seat();G.hud.buzz([20,40,20]);
  G.yell(clean?'守得真稳！打穿它！':'守住了！打穿它！','joy');
}
export const intro=[
  {name:'阿满',face:'assets/crew/radio.svg',text:'渡鸦要把塌陷的事埋了，真记录在舱里。',mood:'alert'},
  {name:'阿满',face:'assets/crew/radio.svg',text:'陆姐，打通它！路上哪儿不对就喊我。',mood:'calm'},
];
export function* mission(){
  const s=G.sim;
  s.enter(1,18);yield 1;yield* flip();
  yield* signs();
  put(Ram);yield clear;yield .7;
  s.enter(2,38);

  // 第一次骗人：指针偏高一截。照着它排土，顶上就一直掉
  s.lie={off:.25};s.strike(.2);yield 1;
  if(G.hard)G.yell('表不对劲！','alert');else G.yell('表在正中，头顶却在掉土？','alert');
  yield 1.9;s.noticed=true;if(!G.hard)G.yell('别信表！看头顶和脚下！','panic');
  put(Oil);yield clear;yield .5;
  s.lie.off=-.25;s.strike(.73);yield .9;if(!G.hard)G.yell('脚下冒泥了！','alert');
  put(Clay);yield clear;yield .4;
  G.yell('表管上有东西，照一下！','alert');put(Clip);yield clear;
  honest('是渡鸦的夹子！表准了！');yield 1.1;

  s.enter(3,56);G.yell('听刀盘，前面不对！','alert');yield .7;
  yield* hollow();yield .6;
  put(Seam);yield clear;yield .7;

  // 第二次骗人：指针慢几拍。等它走到红格，地面早就出事了
  s.enter(4,76);s.lie={lag:3.4};s.strike(.75);yield .8;
  s.noticed=true;G.yell(G.hard?'指针又慢了！':'指针慢半拍！看地面！','panic');
  put(Gate);yield .9;put(Joint);yield clear;yield .7;
  s.strike(.26);put(Plate);yield clear;yield .6;
  s.enter(5,79);A.rock();s.jam=true;s.strike(Math.max(s.real,.76));G.yell('钢索卷进刀盘了！','panic');
  yield .8;put(Core);yield clear;
  honest('又一个夹子！表准了！');yield .8;
  G.yell('跟着响声敲三下！','alert');put(Head,true);yield clear;
  s.jam=false;s.boost=3.08;s.strike(.737);A.rock();yield 1.1;

  s.enter(6,88);G.yell('里面有人在敲！快！','alert');
  put(Oil);yield .84;put(Gate);yield clear;yield .6;
  s.enter(6,90);put(Ram);yield clear;yield .5;
  // 表、地面、刀盘都对得上了，稳住再一口气打穿
  yield* grip();
  s.steady();s.enter(6,96);s.sprint(3);
  yield ()=>s.progress>=1;
  G.go(.69);G.yell('通了！记录也在！','joy');A.rock();yield .56;G.win();
}
