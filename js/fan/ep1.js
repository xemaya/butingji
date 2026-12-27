// 第一场 借热化冰。冷了结冰，坏处冻住就修不动；故意跑热，趁化开的那几秒修完，再降温。
import { S as A } from './audio.js';
import { G } from './game.js';
import { L } from './layout.js';
import { V } from '../kit.js';
import { Rule, RED, cap, clear, add, rush } from './rule.js';
import { grip } from './bite.js';
import { Lock, Lip, Pump, Burn, Duct, Gate, Seal, Crust } from './faults.js';
const STUCK=.35, CHILL=.57;
const LIP=V(...L.lip);

export class Ice extends Rule {
  constructor(G,s){
    super(G,s);
    Object.assign(this,{ice:.22,storm:1,crust:0,crack:0,dripT:0,goal:'飞出寒流',tip:'冰一化开就降温',burst:'太热了！提前减速！',
      // 化冰线。冰越厚，要烧得越热才化，后半场会高过平时的红线
      line:.60});
    s.heat=.58;
  }
  get frost(){return this.line-.05;}
  // 正等着冷下来才修得了的那一处
  get warm(){return this.G.faults.some(f=>f.chill&&!f.done&&!f.st);}
  get cold(){return this.G.faults.some(f=>f.icy&&!f.done&&f.ice>.2);}
  turn(){
    const s=this.s,left=this.G.faults.some(f=>f.icy&&!f.done);
    // 冰还没化透就再烧一会儿；坏处都化开了，够热就先降下来。
    if(!s.ease){this.tag=this.warm&&!this.cold?'要冷下来':'快过热';return this.warm&&!this.cold?s.heat>CHILL-.03:s.heat>=(this.crust?.95:this.cold?.90:RED);}
    this.tag=left?'要化冰':'够凉了';
    return s.heat<=(this.crust?.74:left?this.line+.01:this.warm?.34:.52);
  }
  // 化冰线以下升得快，免得干等；线以上才是要小心的那一段。
  heating(d,load,fire){
    const s=this.s,k=this.G.hard?1.18:1;
    if(this.dash)return s.heat>.7?0:.02;
    return s.ease?-.062+.012*fire:(s.heat<this.line?.078:.040+.022*fire+.003*load)*k;
  }
  // 冰裹着进气口，推力就短一截。
  rate(r,load,dt){
    const v=this.ice*(this.G.hard?2.3:2);this.lose('ice',v*dt);
    return super.rate(r,load,dt)-v-(this.dash?0:.25);
  }
  block(f){return f.ice>STUCK&&!f.s.fire?'冻住了':f.chill&&!f.st&&this.s.heat>CHILL?'太烫，一涂就化':'';}
  quick(f){return f&&this.block(f)?.09:1;}
  // 起火的那处先放着：它也在替你化冰。
  gain(f){return (f.fire||f.chill)&&this.cold?-20:0;}
  melt(f,dt){
    const h=this.s.heat,was=f.ice,line=f.melt||this.line;
    if(h>line)f.ice-=dt*(.30+3.1*(h-line));
    else if(h<line-.05)f.ice+=dt*.13*this.storm;
    // 拧着、敲着也在松冰，等化的时候手别停
    if(this.G.held===f&&h>line-.12)f.ice-=dt*.16;
    // 焊割枪的火直接烤在冰上
    if(this.G.held===f&&f.s.fire)f.ice-=dt*.8;
    f.ice=cap(f.ice);
    if(was>STUCK&&f.ice<=STUCK){
      this.G.note('化开了，快修',f.hole(),3);A.clink();this.G.hud.buzz([14,30,14]);
      this.G.body.guest.shards(this.G.fx,f.hole(),16,1.7);
      if(!this.G.hard&&!this.said){this.said=1;this.G.yell('化开了！趁现在修！','joy');}
    }
    if(was<=STUCK&&f.ice>STUCK){this.G.note('又冻上了',f.hole(),0);A.creak();}
  }
  step(dt){
    super.step(dt);
    const h=this.s.heat;
    if(this.crust)this.ice=Math.max(1,this.ice);
    else if(h>this.line)this.ice=cap(this.ice-dt*(.13+.9*(h-this.line)));
    else if(h<this.frost)this.ice=cap(this.ice+dt*.042*this.storm,0,1);
    for(const f of this.G.faults){
      if(f.icy&&!f.done)this.melt(f,dt);
      // 轴承要冷着涂：太烫时刚结的霜一会儿就化光
      if(f.chill&&!f.done&&!f.st&&h>CHILL)f.p=Math.max(0,f.p-dt*1.5);
    }
    const hot=grip.t?.chill;
    if(hot?!this.s.ease:this.s.ease||h<this.frost)this.bounce(dt,hot?'太烫涂不住，点「减速」':'冻着修不动，点「加速」');
    this.guide=this.dash?(this.s.ease?'点加速，冲出去':''):this.ice>.45?(this.s.ease?(h<this.frost?'冰越结越厚，点加速':''):h>this.line?'正在化冰…':'再烧热点，冰才会化'):'';
  }
  teach(dt){
    const s=this.s,les=this.G.hud.les;
    // 按住减速的几秒：温度掉下去，唇口一圈从透亮长到全白
    if(les&&!les.st){s.heat=Math.max(.44,s.heat-dt*.10);this.ice=cap(this.ice+dt*.42);}
  }
  icy(f,label,ice=1,melt){
    f.icy=1;f.ice=ice;f.melt=melt;f.plain=f.label;
    Object.defineProperty(f,'label',{get(){return this.ice>STUCK?label:this.plain;},set(v){this.plain=v;}});
    return add(f);
  }
  show(g,dt,G){
    g.ice(this.ice+this.crust*.5,this.crack,G.faults);
    if(dt<=0||G.over)return;
    // 化的时候滴水，越热滴得越急
    if(this.s.heat>this.line&&(this.dripT-=dt)<=0){
      this.dripT=.07;
      if(this.ice>.04)g.drips(G.fx,V(L.fanX-.55,-1.9,1.1),.5,2);
      for(const f of G.faults)if(f.icy&&!f.done&&f.ice>.05)g.drips(G.fx,f.hole(),.16,2);
    }
  }
  mini(g,ink){
    const s=this.s,hot=s.heat>this.line,L=this.crust?.74:this.line;
    ink.wipe(g);
    ink.text(g,'结冰',6,17);ink.bar(g,38,13,68,this.ice,'#dff5ff');
    const need=this.warm&&!this.cold;
    ink.text(g,need?(s.heat>CHILL?'太烫，先降温':'够凉，快涂轴承'):this.dash?'加速冲出去':this.want&&!s.ease?'快过热，减速':this.want?'够凉了，加速':hot?'正在化冰':s.heat<this.frost?'正在结冰':'快到化冰线',6,34,this.want&&!s.ease&&!this.dash?'#ff9a7c':hot?'#ffcd77':'#8fdcff',11);
    // 化冰段涂在温度条上方，指针进了这一段才算有用
    ink.band(g,L,Math.max(L+.12,.86),'#ffcd77');ink.band(g,.0,L-.05,'#5fb4e6');
  }
}

export function* thaw(){
  const r=G.rule,s=G.sim;
  yield .9;
  if(!G.hard&&!G.ui.told.ice){
    G.hud.lesson({text:'温度一低就结冰。点「减速」看看',done:()=>r.ice>.95,after:'越冷冻得越死。点「加速」化冰'});
    yield ()=>!G.hud.les;G.ui.tell('ice');
  }else{r.ice=.8;}
  G.yell('用发动机的热，化掉它！','alert');yield 1.4;
  r.icy(new Lock(),'气管冻住了');yield clear;
  yield 1;

  r.icy(new Lip(),'进气口冻住了');G.yell('等冰化开，再往外拉。');yield clear;
  yield 1;

  // 中段：风更冷，两处一起冻；喷口的火先留着烤冰
  A.squall();r.storm=1.7;s.gust=2.4;r.ice=Math.max(r.ice,.6);
  G.yell('更冷了，冰长得更快！','panic');yield 1.3;
  r.icy(new Pump(),'油冻稠了');yield clear;
  yield .9;

  // 一冷一热：气管要烧热才化得开，轴承要凉下来才涂得住霜，轮着来
  G.yell('一处要热，一处要冷！','alert');yield .5;
  const bearing=new Seal();bearing.chill=1;
  r.icy(new Lock(),'气管冻住了');yield .4;add(bearing,'轴承烫得挂不住霜');yield clear;
  yield .9;r.line=.66;G.yell('冰更厚了，要烧得更热！','panic');yield .8;
  r.icy(new Gate(),'阀门冻死了');yield .35;add(new Burn());
  G.yell('先别灭火，借它烤冰！','alert');yield clear;
  yield .9;r.line=.70;
  r.icy(new Duct(),'气管冻裂了');yield clear;
  yield .8;r.icy(new Lock(),'气管冻住了');yield 1.4;r.icy(new Lip(),'进气口冻住了');yield clear;
  yield .9;

  // 收尾：整圈冻死。不怕红线，顶上去把冰壳震碎
  A.squall();r.storm=2;s.gust=2;r.crust=1;r.ice=1;
  G.yell('整圈冻死了！别降温，顶上去！','panic');yield .7;
  r.icy(new Crust(),'整圈冻死',1,.80);yield clear;
  r.crust=0;r.ice=.0;r.storm=0;A.burst();
  for(const [y,z] of [[1.7,1],[.4,2],[-1.2,1.5],[1.9,-.4],[-.4,2]])G.body.guest.shards(G.fx,V(-4.3,y,z),20,3.4);
  G.hud.buzz([30,20,60]);s.boost+=4;
  yield .5;
  yield* rush('冰全碎了！加速，不降落！');
}
