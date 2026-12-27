// 第一场：渡鸦的图有真有假，只有刀盘不说谎。变轻是空的，停推灌浆；发沉是实的，别停，加力推进咬过去。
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
// 借用左下角的键问一句。换字时 hud 会先把档位拨回推进，问完还给玩家原来的档
function ask(text,f){
  const was=G.sim.vent,back=()=>{if(was)G.hud.hold(true);};
  G.hud.once(text,()=>{f();back();},text==='停推');
  return ()=>{G.hud.once();back();};
}
function stop(){G.sim.park=true;A.valve(true);}
// 钻进空洞，教学用。先只给声音和转速，过一会儿才说话；停推之前一直在塌
export function* hollow({i=0,low=false}={}){
  const s=G.sim;if(G.map)G.map.at=i;
  s.light=1;s.eaten=0;s.grace=7.5*(G.hard?.72:1);A.spin(true);G.hud.buzz([12,30,12,30]);
  ask('停推',stop);
  let elapsed=0;
  yield dt=>s.park || (elapsed+=dt)>.83;
  if(!s.park&&!G.hard)G.yell('刀盘变轻了，点停推！','panic');
  yield ()=>s.park;
  mark(i,'空');yield .5;
  G.yell('前面是空的！拿探针找洞。','alert');
  yield* fill({low,first:true});
}
function* fill({low,both=false,first=false}){
  const s=G.sim;
  put(new Cavity(low));yield clear;
  if(both){G.yell('还有一个空洞，换一排探！','alert');put(new Cavity(!low));yield clear;}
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
// 字放在机身中间，刀盘旁边有地层图挡着
function heard(){G.score+=600;G.hud.note(()=>({x:G.w*.45,y:G.h*.45}),'判断正确',4);}
// 图不一定真，也不一定假。键上只问停不停，空和实给的时间、表针、字都一样，只有刀盘不一样。
// 空的不停会塌；实的停了刀会抱死。等到底才揭晓，拖着不答占不到便宜
function* probe({i,empty,low=false,both=false,teach=false}){
  const s=G.sim,c=G.map.cells[i],lied=(c.paper==='空')!==empty;G.map.at=i;
  G.yell(`图上写${c.paper}，看刀盘！`,'alert');yield 1.3;
  const wait=(empty?5.2:3.6)*(G.hard?.72:1),falls=s.falls;
  s.doubt=[0,1,1.4,2][i];s.light=empty?1:-1;s.eaten=0;s.grace=wait;A.spin(empty);
  if(teach&&!G.hard)G.yell('空转才停，发沉别停！','alert');
  let t=0;const count=dt=>{t+=dt;return true;};
  const drop=ask('停推',stop);
  yield dt=>count(dt)&&(s.park||!empty&&t>=wait);
  const stake=s.stake;s.doubt=0;
  if(empty){
    mark(i,'空');if(s.falls===falls)heard();
    yield .3;G.yell(lied?'真是空的！图又骗人。':'真是空的！图没骗。','alert');yield 1;
    yield* fill({low,both});return;
  }
  mark(i,'实');let on=false;
  if(s.park){
    s.hurt(stake,'halt');G.foul();s.shock();A.rock();G.hud.buzz([42,36,50]);
    G.yell('是实的！刀抱死了，点「加力推进」！','panic');
    ask('加力推进',()=>{on=true;});yield ()=>on;s.park=false;s.boost=1;
  }else{
    drop();heard();G.yell('是硬土！点「加力推进」！','alert');
    ask('加力推进',()=>{on=true;});
    yield* until(()=>on,5,()=>{s.hurt(G.hard?9:6,'rock');G.foul();s.shock();});
    if(!on){G.yell('刀啃不动了！点「加力推进」！','panic');yield ()=>on;}
    s.boost=3;
  }
  s.light=0;s.steady();A.valve(false);
  G.yell(lied?'咬过去了！图又骗人。':'咬过去了！图没骗。','joy');yield .8;
}
// 后三格的真假每局重发。至少一格图是真的、一格是假的，也至少一格空、一格实，背哪种答案都会错
function deal(){
  const mixed=()=>{let n;do n=Math.floor(Math.random()*8);while(n===0||n===7);return [n&1,n&2,n&4].map(Boolean);};
  const empty=mixed(),lied=mixed();
  G.map={at:0,cells:[{paper:'实'},...empty.map((e,k)=>({paper:e!==lied[k]?'空':'实'}))]};
  return empty;
}
export const intro=[
  {name:'阿满',face:'assets/crew/radio.svg',text:'陆姐，渡鸦这张图，第一格写着实土。',mood:'calm'},
  {name:'阿满',face:'assets/crew/radio.svg',text:'刀盘却在空转。盯转速，别照图猜。',mood:'alert'},
];
export function* mission(){
  const s=G.sim,empty=deal();
  s.enter(1,30);yield 1;yield* flip();
  yield* hollow({i:0});yield .9;
  s.enter(2,46);put(Ram);yield clear;yield .8;
  yield* probe({i:1,empty:empty[0],low:true,teach:true});yield .3;
  put(Clay);yield clear;yield .7;
  s.enter(3,66);yield .8;
  yield* probe({i:2,empty:empty[1]});yield .3;
  put(Seam);yield clear;yield .8;
  s.enter(4,84);G.yell('刀盘跳了，跟着响声敲！','alert');put(Head);yield clear;yield 1.1;
  yield* probe({i:3,empty:empty[2],low:true,both:true});
  s.enter(6,96);s.sprint(3.2);yield ()=>s.progress>=1;
  G.go(.69);G.yell('硬是钻过来了！','joy');A.rock();yield .56;G.win();
}
