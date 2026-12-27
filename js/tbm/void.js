// 第一场：图上写着实土，前面其实是空的。刀盘突然变轻就先停推，找到空洞，灌浆填实。
import { S as A } from './audio.js';
import { G } from './game.js';
import { PU } from './tools.js';
import { Ram, Clay, Head, Seam, Hidden, refuse } from './faults.js';
import { clear, put, flip } from './beats.js';

export class Cavity extends Hidden{
  constructor(low){
    super({low,inside:'soil',label:'前面有空洞',load:.8,hint:'拿探针照注浆孔。',hint2:'停在黑洞那一格。',steps:[
      {k:PU,m:'pump',dir:-1,oil:'mud',h:'往前推，打浆'},
      {k:PU,m:'pump',dir:-1,oil:'mud',h:'再推一针，压实'},
    ]});
    this.fill=0;
  }
  left(i){
    this.label=i===1?'再补一针':'往洞里打浆';
    if(i===0)this.bias=.03;
  }
  // 浆灌进去，土压跟着往上顶。太高了浆从孔里喷回来，得先排土
  stroke(k,dk){
    const s=G.sim;
    if(s.real>.82){G.fx.oil(this.hole(),14,undefined,2.4);refuse(this,'浆顶回来了，先排土');return;}
    const p=this.p,st=this.st;super.stroke(k,dk);
    s.real=Math.min(1,s.real+Math.max(0,(this.st===st?this.p:1)-p)*(G.hard?.25:.22));this.fill=(this.st-1+this.p)/2;
  }
  gone(){super.gone();this.fill=1;}
}

const mark=(i,real)=>{const c=G.map?.cells[i];if(c){c.real=real;c.t=G.now;}};
// 钻进空洞。先只给声音和转速，过一会儿才说话；停推之前一直在塌
export function* hollow({i=0,low=false,first=false,both=false}={}){
  const s=G.sim;if(G.map)G.map.at=i;
  s.light=1;s.eaten=0;s.grace=(first?7.5:5.2)*(G.hard?.72:1);A.spin(true);G.hud.buzz([12,30,12,30]);
  yield first?1.1:.7;yield ()=>!s.want;
  if(first&&!G.hard)G.yell('刀盘变轻了，点停推！','panic');
  G.hud.once('停推',()=>{s.park=true;A.valve(true);});
  if(!first&&!G.hard)yield* until(()=>s.park,2.6,()=>G.yell('又轻了！别信图！','panic'));
  yield ()=>s.park;
  mark(i,'空');yield .5;
  G.yell(first?'前面是空的！拿探针找洞。':'停住了，找洞！','alert');
  put(new Cavity(low));yield clear;
  if(both){G.yell('还有一个，在另一排！','alert');put(new Cavity(!low));yield clear;}
  s.light=0;
  // 浆还在胀。土压没回到绿格就开推，会把路面拱起来
  if(s.real>.6)G.yell(first?'浆在顶，点排土！':'浆在胀，排土！','alert');
  // 不排土浆就一直胀，隔几秒再催一次，不让人干等
  let late=0;s.swell=.03;
  yield dt=>{if((late+=dt)>4){late=0;G.yell('浆还在胀，先点排土！','panic');}return s.real<.655;};
  s.swell=0;s.park=false;s.boost=2;s.steady();A.rock();G.yell(both?'两个洞都填实了！':'填实了，接着推！','joy');
}
function* until(f,sec,late){
  let t=0;yield dt=>f()||(t+=dt)>=sec;if(!f())late();
}
// 反过来的一招：图上画着空洞，其实是硬土。空转才停，发沉要加推，慢了刀就啃不动
export function* rock({i}){
  const s=G.sim;if(G.map)G.map.at=i;
  G.yell('图上说有空洞。听刀盘！','alert');yield 1.1;
  s.light=-1;A.spin(false);yield .9;yield ()=>!s.want;let on=false;
  G.yell(G.hard?'刀盘发沉了！':'发沉是硬土，点加推！','alert');
  G.hud.once('加推',()=>{on=true;});
  yield* until(()=>on,5,()=>{s.hurt(G.hard?9:6,'rock');G.foul();s.shock();});
  mark(i,'实');
  if(!on){G.yell('刀啃不动了！点加推！','panic');yield ()=>on;}
  s.light=0;s.boost=3;s.steady();G.score+=600;A.valve(false);
  G.yell('咬过去了！图全是反的。','joy');yield .8;
}
export const intro=[
  {name:'阿满',face:'assets/crew/radio.svg',text:'陆姐，渡鸦给的地层图上，前面全是实土。',mood:'calm'},
  {name:'阿满',face:'assets/crew/radio.svg',text:'可这刀盘声音不对。你来听！',mood:'alert'},
];
export function* mission(){
  const s=G.sim;
  G.map={at:0,cells:[{paper:'实'},{paper:'空'},{paper:'实'},{paper:'实'}]};
  s.enter(1,30);yield 1;yield* flip();
  yield* hollow({i:0,first:true});yield .9;
  s.enter(2,46);put(Ram);yield clear;yield .8;
  yield* rock({i:1});
  put(Clay);yield clear;yield .7;
  s.enter(3,66);G.yell('图上又写实土，盯住刀盘。');yield 1.5;
  yield* hollow({i:2,low:true});yield .3;
  put(Seam);yield clear;yield .8;
  s.enter(4,84);G.yell('刀盘跳了，跟着响声敲！','alert');put(Head);yield clear;yield 1.1;
  yield* hollow({i:3,both:true});
  s.enter(6,96);s.sprint(3.2);yield ()=>s.progress>=1;
  G.go(.69);G.yell('硬是钻过来了！','joy');A.rock();yield .56;G.win();
}
