// 第二场：机器从楼底下过，两组油缸托着楼脚。压着重量的那侧拧不动，先把重量移走再修。
import { V } from '../kit.js';
import { Fault, Weld, WELD, CHILL } from '../chain.js';
import { S as A } from './audio.js';
import { G } from './game.js';
import { L } from './layout.js';
import { PU, GR } from './tools.js';
import { Hidden, refuse, pull, turn } from './faults.js';
import { clear, put } from './beats.js';

const spot=side=>V(...L[side<0?'JackL':'JackR']),name=side=>side<0?'左缸':'右缸';
const jack=side=>G.body.props.jacks[side<0?0:1];
// 压着的时候碰它：打滑、冒火星，这一侧更撑不住，拧好的还退回去一点
const legged=B=>class extends B{
  get locked(){return !this.done&&G.sim.bearing(this.side);}
  deny(){
    const s=G.sim;s.strain(this.side,.1);s.hurt(G.hard?2:1);
    if(!this.L)this.p=Math.max(0,this.p-.2);
    G.fx.spark(this.hole(),16,2.6);A.creak();if(!this.sin){this.sin=1;G.foul();}refuse(this,'压着呢，先移重量');
  }
  move(x,y){this.locked?this.deny():super.move(x,y);}
  hold(...a){this.locked?this.deny():super.hold(...a);}
  stroke(k,dk){this.locked?this.deny():super.stroke(k,dk);}
  upd(dt){
    super.upd(dt);if(this.done)return;
    this.label=name(this.side)+(this.locked?'压着，修不了':this.what());
    const m=jack(this.side).nut.material.emissive;
    if(this.locked)m.setRGB(.9+.4*Math.sin(G.now*9),.05,0);else m.setRGB(.04,.30+.12*Math.sin(G.now*6),.13);
  }
  what(){return this.text;}
  part(){return jack(this.side).nut;}
  gone(){super.gone&&super.gone();const n=jack(this.side).nut;n.material.emissive.setRGB(0,0,0);n.visible=true;n.position.copy(this.pos);}
};
const make=(side,text,load,steps)=>({side,text,label:name(side)+text,load,bias:0,steps,pos:spot(side)});
export class JackNut extends legged(Fault){
  constructor(side){super(make(side,'松了',1,[turn(1.7)]));}
}
export class JackOil extends legged(Fault){
  constructor(side){super(make(side,'没劲了',1.1,[
    {k:PU,m:'pump',dir:1,oil:'old',h:'往回拉，吸脏油'},{k:PU,m:'pump',dir:-1,oil:'new',h:'往前推，打新油'}]));}
}
export class JackPin extends legged(Fault){
  constructor(side){
    super(make(side,'销子断了',1.2,[pull,{k:GR,m:'fit',want:'clamp',h:'推回卡扣'}]));
    this.off=V(-.62*side,-.05,.14);
  }
  left(i){if(!i)this.part().visible=false;}
  put(p){const a=this.part();a.visible=!!p||!this.st;a.position.copy(p||this.hole());}
}
export class JackCrack extends legged(Weld){
  constructor(side){
    const p=spot(side),P=[[-.46,.13],[-.27,-.08],[-.08,.07],[.14,-.07],[.42,.11]];
    super({...make(side,'裂了',1.2,[WELD,CHILL]),secs:G.hard?7:10},P.map(([x,y])=>p.clone().add(V(x,y,.03))),0,.022);
  }
  born(){this.split();}
  what(){return this.red?'焊道发红':'裂了';}
  // 焊道没凉就把重量压上去，当场裂开
  upd(dt){if(this.red&&this.locked)this.hot=-1;super.upd(dt);}
}
// 渡鸦装在油路上的遥控放油阀：不拆掉，两边都在漏劲
class Valve extends Hidden{
  constructor(){super({inside:'clip',label:'有人在放油',load:1,bleed:1,hint:'拿探针照油路。',hint2:'停在夹着黑盒的那格。',steps:[{...pull,h:'拽掉黑盒子'}]});}
  left(i){if(i===0)this.label='遥控放油盒';}
  put(p){G.body.moveInside(G.body.coin,p||this.hole());}
}

// 两侧一起扛，晃不倒才算修好
function* trial(need,push,text){
  const s=G.sim;let on=false;
  G.yell(text,'alert');
  G.hud.once('合扛',()=>{on=true;});
  yield ()=>on;
  s.test={pos:s.w*.3,v:0,held:0,need:need*(G.hard?1.3:1),push:push*(G.hard?1.2:1),slips:0};
  G.yell('歪哪边就往回扶！','alert');A.creak();
  yield ()=>s.test.held>=s.test.need;
  const clean=!s.test.slips;s.test=null;s.str[0]=s.str[1]=.1;s.steady();A.seat();A.rock();
  if(clean)G.score+=400;
  G.yell(clean?'楼稳住了！':'勉强稳住了。','joy');yield 1;
}
export const intro=[
  {name:'阿满',face:'assets/crew/radio.svg',text:'渡鸦说上面的楼早搬空了，让我们直接钻。',mood:'calm'},
  {name:'阿满',face:'assets/crew/radio.svg',text:'可窗户还亮着灯！陆姐，楼里有人！',mood:'panic'},
];
export function* mission(){
  const s=G.sim;s.real=.5;
  s.enter(1,20);yield 1;
  if(!G.hard&&!G.ui.told.side){
    G.hud.lesson({text:'楼压在右缸上，点移左',done:()=>s.w<-.9,after:'再点移右，压回来'});
    yield ()=>!G.hud.les;G.ui.tell('side');yield .4;
  }
  put(JackNut,1);if(!G.hard)G.yell('压着的拧不动，先移左！','alert');
  yield clear;yield .8;
  G.yell('左缸也没劲了！','alert');put(JackOil,-1);yield clear;yield .6;
  yield* trial(2.4,.62,'两边都好了，一起试试。');
  s.enter(2,50);yield 1.2;
  A.rock();G.yell('两边一起坏了！轮着修！','panic');
  put(JackCrack,1);yield .9;put(JackPin,-1);yield clear;yield .6;
  yield* trial(3.2,.72,'再试一次，撑住！');
  s.enter(3,76);yield 1;
  G.yell('楼上有人在跑！快！','alert');put(JackPin,1);yield .8;put(JackNut,-1);yield clear;yield .8;
  A.rock();s.shock();G.yell('有人在远程放油！找黑盒！','panic');
  put(Valve);yield clear;G.yell('是渡鸦的遥控阀！','alert');yield .6;
  put(JackOil,1);yield .8;put(JackCrack,-1);yield clear;yield .5;
  yield* trial(4.2,.82,'最后一次，全压上来！');
  s.enter(6,96);s.sprint(2.4);G.yell('整栋楼过去了！','joy');yield ()=>s.progress>=1;
  G.go(.69);A.rock();yield .7;G.win();
}
