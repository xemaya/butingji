// 第一场：图纸有真有假。刀盘空转就停，咬住硬土时顶过去。
import { S as A } from './audio.js';
import { G } from './game.js';
import { PU } from './tools.js';
import { Ram, Clay, Head, Seam, Plate, Hidden, refuse } from './faults.js';
import { clear, put, flip } from './beats.js';

export class Cavity extends Hidden{
  constructor(low){
    super({low,inside:'soil',label:'找出空洞',load:.8,hint:'用探针扫注浆孔。',hint2:'对准黑洞，别松手。',steps:[
      {k:PU,m:'pump',dir:-1,oil:'mud',h:'向左上推，灌浆'},
      {k:PU,m:'pump',dir:-1,oil:'mud',h:'再向左上推，压实'},
    ]});
    this.fill=0;
  }
  left(i){
    this.label=i===1?'再灌一次':'往洞里灌浆';
    if(i===0)this.bias=.03;
  }
  // 浆灌进去，土压跟着往上顶。太高了浆从孔里喷回来，得先排土。
  stroke(k,dk){
    const s=G.sim;
    if(s.real>.82){G.fx.oil(this.hole(),14,undefined,2.4);refuse(this,s.vent?'等土压降下来':'先点排土');return;}
    const p=this.p,st=this.st;super.stroke(k,dk);
    s.real=Math.min(1,s.real+Math.max(0,(this.st===st?this.p:1)-p)*(G.hard?.25:.22));this.fill=(this.st-1+this.p)/2;
  }
  gone(){super.gone();this.fill=1;}
}

const mark=(i,real)=>{const c=G.map?.cells[i];if(c){c.real=real;c.t=G.now;}};
// 左下角临时借给停推或加力。结束后还原排土档，不能逼玩家先点推进。
function ask(text,f){
  const was=G.sim.vent,back=()=>{if(was)G.hud.hold(true);};
  G.hud.once(text,()=>{f();back();},true);
  return ()=>{G.hud.once();back();};
}
function stop(){G.sim.park=true;A.valve(true);}
export function* hollow({i=0,low=false}={}){
  const s=G.sim;if(G.map)G.map.at=i;
  s.light=1;s.eaten=0;s.grace=6.2*(G.hard?.72:1);A.spin(true);G.hud.buzz([12,30,12,30]);
  ask('停推',stop);
  if(!G.hard)G.yell('刀盘突然转快了，点停推！','panic');
  yield ()=>s.park;
  mark(i,'空');
  yield* fill(low,'底下是空的！拿探针找洞。');
}
function* fill(low,msg){
  const s=G.sim;
  G.yell(msg,'alert');put(new Cavity(low));yield clear;
  s.light=0;
  if(s.real>=.655&&!s.vent)G.yell('浆往上顶了，点排土！','alert');
  s.swell=.03;
  yield ()=>s.real<.655;
  s.swell=0;s.park=false;s.boost=2;s.steady();A.rock();
  G.yell('填实了，走！','joy');
}
function heard(){G.score+=600;A.clink();G.hud.buzz([18,34,18]);}
// 在同一段观察时间内，只有转弧、转速和声音能说明前方是空是实。
// 看准前不扣地面。若听出刀盘发沉，等弧走满就能主动加力。
function* probe({i,empty,low=false}){
  const s=G.sim,c=G.map.cells[i],lied=(c.paper==='空')!==empty;G.map.at=i;
  const listen=G.hard?1.27:1.69,falls=s.falls;
  s.doubt=[0,1,1.4,2][i];s.light=empty?1:-1;s.eaten=0;s.grace=G.hard?3.05:4.1;
  s.listen=0;A.spin(empty);
  const drop=ask('停推',stop);
  yield dt=>{
    s.listen=Math.min(1,s.listen+dt/listen);
    return s.park||!empty&&s.listen>=1;
  };
  const stake=s.stake;s.doubt=0;s.listen=null;
  if(empty){
    mark(i,'空');if(s.falls===falls)heard();
    yield* fill(low,lied?'标错了！拿探针找洞！':'这里真有洞！拿探针找！');
    return;
  }
  mark(i,'实');let on=false,late=0;
  const wrong=s.park;
  if(wrong){
    s.hurt(stake,'halt');G.foul();s.shock();A.rock();G.hud.buzz([42,36,50]);
  }else{drop();heard();}
  G.yell(wrong?'卡住了！点加力推进！':'硬土！点加力推进！',wrong?'panic':'alert');
  ask('加力推进',()=>{on=true;});
  yield dt=>{
    if(!on&&late<3.6&&(late+=dt)>=3.6){
      s.hurt(G.hard?9:6,'rock');G.foul();s.shock();G.yell('刀要卡死了，快加力！','panic');
    }
    return on;
  };
  s.park=false;s.boost=wrong?1:3;s.light=0;s.steady();A.valve(false);
  G.yell(lied?'咬过去了！又标反了！':'这回图上写对了。','joy');
}
function deal(){
  const mixed=()=>{let n;do n=Math.floor(Math.random()*8);while(n===0||n===7);return [n&1,n&2,n&4].map(Boolean);};
  const empty=mixed(),lied=mixed();
  G.map={at:0,cells:[{paper:'实'},...empty.map((e,k)=>({paper:e!==lied[k]?'空':'实'}))]};
  return empty;
}
export const intro=[
  {name:'阿满',face:'assets/crew/radio.svg',text:'陆姐，渡鸦给的图，头一格写着实土。',mood:'calm'},
  {name:'阿满',face:'assets/crew/radio.svg',text:'你听，这刀怎么越转越快了？',mood:'alert'},
];
export function* mission(){
  const s=G.sim,empty=deal();
  s.enter(1,30);yield .72;yield* flip();
  yield* hollow();yield .72;
  s.enter(2,46);put(Ram);yield clear;yield .64;
  yield* probe({i:1,empty:empty[0],low:true});yield .8;
  put(Clay);yield clear;yield .58;
  s.enter(3,66);yield* probe({i:2,empty:empty[1]});yield .8;
  // 多遇一段硬土时震坏卡扣，换一次零件。少一次探洞也要为硬岩承担代价。
  if(empty.filter(Boolean).length===1){
    G.yell('硬土震断了卡扣，换一只！','alert');
    put(Plate);yield clear;yield .55;
  }
  put(Seam);yield clear;yield .73;
  s.enter(4,84);G.yell('刀盘在跳，圈合拢就敲！','alert');put(Head);yield clear;yield .66;
  yield* probe({i:3,empty:empty[2],low:true});
  s.enter(6,96);s.sprint(1.17);yield ()=>s.progress>=1;
  G.go(.69);G.yell('阿满，记上这几处！','joy');A.rock();yield .72;G.win();
}
