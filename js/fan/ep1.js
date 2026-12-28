// 第一场 借热化冰。冷了结冰，坏处冻住就修不动；故意跑热，趁化开的那几秒修完，再降温。
import { S as A } from './audio.js';
import { G } from './game.js';
import { L } from './layout.js';
import { V } from '../kit.js';
import { Rule, RED, cap, clear, add, rush } from './rule.js';
import { grip } from './bite.js';
import { marks } from '../chain.js';
import { Lock, Lip, Pump, Burn, Duct, Gate, Seal, Crust } from './faults.js';
const STUCK=.35, CHILL=.57;
const LIP=V(...L.lip), L_JET=L.jet;

export class Ice extends Rule {
  constructor(G,s){
    super(G,s);
    Object.assign(this,{ice:.22,storm:1,crust:0,crack:0,dripT:0,soon:false,goal:'化开进气口',tip:'等冰裂开再敲',burst:'太烫了，先减速！',
      // 化冰线。冰越厚，要烧得越热才化，后半场会高过平时的红线
      line:.60});
    s.heat=.58;
  }
  get frost(){return this.line-.05;}
  // 正等着冷下来才修得了的那一处
  get warm(){return this.G.faults.some(f=>f.chill&&!f.done&&!f.st);}
  get cold(){return this.G.faults.some(f=>f.icy&&!f.done&&f.ice>.2);}
  // 眼下在等哪一处的冰：推近了就是手上这处，否则是冻得最厚的
  get job(){
    const L=this.G.faults.filter(f=>f.icy&&!f.done),c=this.G.cur;
    return L.includes(c)?c:L.reduce((a,f)=>!a||f.ice>a.ice?f:a,null);
  }
  // 化没化开只问这一处，小图、提示、弹字、能不能敲都跟着它：open 能动手，melt 正在化，cold 还不够热
  // 喷口的火正对着阀门烤：再厚的冰也在化
  roast(f){return f.id==='gate'&&this.G.faults.some(b=>b.id==='jet'&&!b.done);}
  phase(f){return f.ice<=STUCK?'open':this.roast(f)||this.s.heat>(f.melt||this.line)?'melt':'cold';}
  // 离能动手还差多少
  thawed(f){return cap((1-f.ice)/(1-STUCK));}
  turn(){
    // 两处活之间的空当：后面还要化冰，热别放掉，也别喊减速
    const s=this.s,gap=this.soon&&!this.G.faults.some(f=>!f.done),left=gap||(this.warm?this.cold:this.G.faults.some(f=>f.icy&&!f.done));
    // 冰还没化透就再烧一会儿；坏处都化开了，够热就先降下来。
    if(!s.ease){this.tag=this.warm&&!this.cold?'轴承太烫':'快过热';return this.warm&&!this.cold?s.heat>CHILL-.03:s.heat>=(this.crust?.98:this.cold?.90:gap?.84:RED);}
    this.tag=left?'需要热气':'够凉了';
    return s.heat<=(this.crust?.74:left?this.line+.01:this.warm?.34:.52);
  }
  // 化冰线以下升得快，免得干等；线以上才是要小心的那一段。
  heating(d,load,fire){
    const s=this.s,k=this.G.hard?1.18:1;
    if(this.dash)return s.ease?-.062:s.heat>.7?0:.02;
    if(this.crust&&!s.ease)return s.heat>.89?.005:s.heat<.8?.087:.046;
    return s.ease?-.062+.012*fire:(s.heat<this.line?.078:.040+.022*fire+.003*load)*k;
  }
  // 冰裹着进气口，推力就短一截。
  rate(r,load,dt){
    const v=this.ice*(this.G.hard?2.3:2);this.lose('ice',v*dt);
    return super.rate(r,load,dt)-v-(this.dash?0:.25);
  }
  block(f){return f.icy&&this.phase(f)!=='open'&&!f.s.fire?this.phase(f)==='melt'?'还没化开':'冻住了':f.chill&&!f.st&&this.s.heat>CHILL?'太烫，一涂就化':'';}
  quick(f){return f&&this.block(f)?.09:1;}
  // 起火的那处先放着：它也在替你化冰。
  gain(f){return (f.fire||f.chill)&&this.cold?-20:0;}
  melt(f,dt){
    const h=this.s.heat,was=f.ice,line=f.melt||this.line;
    // 留火会同时化冰并预热阀芯，扑灭后只剩发动机本身的热。
    if(this.roast(f)){
      f.ice-=dt*(.31+Math.max(0,h-line)*2.2);
      if(f.prep&&!f.force&&this.G.held!==f){
        f.heat=Math.min(.78,f.heat+.46*dt);
        f.p=f.heat;
      }
    }else if(h>line)f.ice-=dt*(.30+3.1*(h-line));
    else if(h<line-.05)f.ice+=dt*.13*this.storm;
    // 拧着、敲着也在松冰，等化的时候手别停
    if(this.G.held===f&&h>line-.12)f.ice-=dt*.16;
    // 焊割枪的火直接烤在冰上
    if(this.G.held===f&&f.s.fire)f.ice-=dt*.8;
    f.ice=cap(f.ice);
    if(was>STUCK&&f.ice<=STUCK){
      this.G.note(f.id==='crust'?'冰裂了！':'化开了，快修',f.hole(),3);A.clink();this.G.hud.buzz([14,30,14]);
      this.G.body.guest.shards(this.G.fx,f.hole(),16,1.7);
      if(!this.G.hard&&!this.said){this.said=1;this.G.yell('冰松了！快拧！','joy',()=>!f.done);}
    }
    if(was<=STUCK&&f.ice>STUCK){this.G.note('又冻上了',f.hole(),0);A.creak();}
  }
  // 打了针的五秒：坏处不再变坏，冰照样化，温度也还能往化冰线上走，不让人对着不动的冰干拧
  still(dt){
    const s=this.s,f=this.job;
    if(s.ease&&this.warm)s.heat=Math.max(.26,s.heat-dt*.062);
    if(!f||this.dash)return;
    if(!s.ease&&this.phase(f)==='cold')s.heat=Math.min((f.melt||this.line)+.05,s.heat+dt*.078);
    for(const q of this.G.faults)if(q.icy&&!q.done&&this.phase(q)==='melt')this.melt(q,dt);
    if(s.heat>this.line&&!this.crust)this.ice=cap(this.ice-dt*(.13+.9*(s.heat-this.line)));
  }
  step(dt){
    super.step(dt);
    const h=this.s.heat;
    // 整圈冻死：身上的冰跟着这一处一起变薄，拖累也跟着变小
    if(this.crust)this.ice=this.crack>=1?.2:Math.max(.45,this.job?.ice??1);
    else if(h>this.line)this.ice=cap(this.ice-dt*(.13+.9*(h-this.line)));
    else if(h<this.frost)this.ice=cap(this.ice+dt*.042*this.storm,0,1);
    for(const f of this.G.faults){
      if(f.icy&&!f.done)this.melt(f,dt);
      // 轴承要冷着涂：太烫时刚结的霜一会儿就化光
      if(f.chill&&!f.done&&!f.st&&h>CHILL)f.p=Math.max(0,f.p-dt*1.5);
    }
    const hot=grip.t?.chill;
    if(this.crust)this.goal='敲碎冰壳';
    else if(this.warm&&!this.cold)this.goal='给轴承降温';
    else if(this.dash)this.goal='飞出寒流';
    if(hot?!this.s.ease:this.s.ease)this.bounce(dt,hot?'霜一沾上就化了，先减速！':'冰又封上了，得加速化冰！');
    this.guide=this.dash?(this.s.ease?'点加速，冲出去':''):this.ice>.45&&!this.s.ease&&h<this.line?'让引擎继续升温':'';
  }
  teach(dt){
    const s=this.s,les=this.G.hud.les;
    // 按住减速的几秒：温度掉下去，唇口一圈从透亮长到全白
    if(les&&!les.st){s.heat=Math.max(.44,s.heat-dt*.10);this.ice=cap(this.ice+dt*.42);}
  }
  icy(f,label,ice=1,melt){
    f.icy=1;f.ice=ice;f.melt=melt;f.plain=f.label;
    Object.defineProperty(f,'label',{get(){return this.ice>STUCK?label:this.plain;},set(v){this.plain=v;}});
    // 没化开之前，手势提示说的是等什么，不叫人去敲去拧
    const hint=f.hint.bind(f);
    f.hint=()=>{const h=hint();return h&&f.ice>STUCK&&this.block(f)?[h[0],this.phase(f)==='melt'?this.roast(f)?'让火烤松冰层':'等蓝圈合拢':this.s.ease?'冻住了，先加速':'保持加速化冰']:h;};
    return add(f);
  }
  // 冻着的那处，圈上一截蓝弧就是化了多少，合拢就能动手
  over(p,G){
    const f=G.cur;if(!f||!f.icy||f.done||G.leave||f.ice<=STUCK||f.s.fire)return;
    const a=G.scr(f.a());p.gauge(a.x,a.y,marks.R(a,f),this.thawed(f),this.phase(f)==='melt'?'#8fdcff':'#5b8ba3');
  }
  show(g,dt,G){
    const c=this.crust,m=this.crack>=1?1:c&&this.job?this.thawed(this.job):0;
    g.ice(c?1.5-.55*m:this.ice+this.crust*.5,Math.max(this.crack,m*.4),G.faults);
    if(dt<=0||G.over)return;
    // 火舌从喷口卷到阀门上，阀门那处冒汽滴水
    const v=G.faults.find(f=>f.icy&&!f.done&&f.ice>.05&&this.roast(f));
    if(v&&(this.fireT=(this.fireT||0)-dt)<=0){
      this.fireT=.035;const a=V(...L_JET),b=v.hole(),k=Math.random(),p=a.clone().lerp(b,k);p.y+=.42*Math.sin(k*Math.PI);p.z+=.22;
      const d=b.clone().sub(a);G.fx.add({ty:1,x:p.x,y:p.y,z:p.z,vx:d.x*1.1,vy:d.y*1.1+.2,vz:.15,life:.34,c:[4.2,1.3,.24],a:.8,s0:.2,s1:.07});
      if(k<.4)G.fx.steam(b,1,{vx:.2,vy:.9,vz:.4,life:.7,a:.34,s1:.5});
      if(k<.3)g.drips(G.fx,b,.18,2);
    }
    // 化的时候滴水，越热滴得越急
    if(this.s.heat>this.line&&(this.dripT-=dt)<=0){
      this.dripT=.07;
      if(this.ice>.04)g.drips(G.fx,V(L.fanX-.55,-1.9,1.1),.5,2);
      for(const f of G.faults)if(f.icy&&!f.done&&f.ice>.05)g.drips(G.fx,f.hole(),.16,2);
    }
  }
  mini(g,ink){
    const s=this.s,f=this.job,L=f?.melt||this.line,hot=s.heat>L,ph=f&&this.phase(f);
    ink.wipe(g);
    ink.text(g,'结冰',6,17);ink.bar(g,38,13,68,f?f.ice:this.ice,ph==='open'?'#9cf4dc':'#dff5ff');
    // 降到金线以下就能动手
    if(f)ink.tick(g,38+68*STUCK,13,7,'#ffcd77');
    const need=this.warm&&!this.cold;
    ink.text(g,need?(s.heat>CHILL?'减速到蓝段':'可以喷轴承了'):this.dash?'加速冲出去':this.crust&&ph==='open'?'冰裂了，敲四下':this.want&&!s.ease?'快过热，减速':this.want?'加速化冰':ph==='open'?(f.id==='crust'?'冰裂了！':'化开了，快修'):ph==='melt'?(this.roast(f)?'火在烤冰 ':'正在化冰 ')+Math.floor(this.thawed(f)*100)+'%':ph==='cold'?'升温到黄段':hot?'正在化冰':s.heat<this.frost?'正在结冰':'快到化冰线',6,34,this.want&&!s.ease&&!this.dash?'#ff9a7c':hot?'#ffcd77':'#8fdcff',11);
    // 化冰段涂在温度条上方，指针进了这一段才算有用
    if(!need)ink.band(g,L,Math.max(L+.12,.86),'#ffcd77');
    ink.band(g,.0,need?CHILL:L-.05,'#5fb4e6');
  }
}

export function* thaw(){
  const r=G.rule,s=G.sim;
  yield .9;
  if(!G.hard&&!G.ui.told.ice){
    G.hud.lesson({text:'点「减速」，看看进气口',done:()=>r.ice>.95,after:'结冰了，点「加速」化冰'});
    yield ()=>!G.hud.les;G.ui.tell('ice');
  }else{r.ice=.8;}
  r.soon=true;G.yell('就这么飞，热气会把冰化开。','alert',()=>!s.ease);yield .45;
  r.icy(new Lock(),'气管冻住了');yield clear;
  yield 1;

  r.icy(new Lip(),'进气口冻住了');G.yell('进气口还卡着一块。');yield clear;
  yield 1;

  // 中段：风更冷，两处一起冻；喷口的火先留着烤冰
  A.squall();r.storm=1.7;s.gust=2.4;r.ice=Math.max(r.ice,.6);
  G.yell('油都冻稠了！','alert');yield .46;
  r.icy(new Pump(),'油冻稠了');yield clear;
  yield .9;

  // 一冷一热：气管要烧热才化得开，轴承要凉下来才涂得住霜，轮着来
  r.goal='疏通气管';
  const bearing=new Seal();bearing.chill=1;
  r.icy(new Lock(),'气管冻住了');yield .54;add(bearing,'轴承过热');
  G.yell('先把气管化开，再给轴承降温。','alert',()=>r.cold&&r.warm);
  yield clear;
  yield .72;r.line=.66;r.goal='拧开气阀';
  r.icy(new Gate(),'阀门冻死了',1,.82);yield .35;add(new Burn());
  G.yell('先别灭火，借它烤冰！','alert',()=>!!r.job&&r.roast(r.job)&&!r.job.warm);
  yield clear;
  yield .74;r.line=.70;r.goal='补好气管';
  r.icy(new Duct(),'气管冻裂了');yield clear;
  yield .8;r.icy(new Lock(),'气管冻住了');yield 1.4;r.icy(new Lip(),'进气口冻住了');yield clear;
  yield .9;

  // 收尾：整圈冻死。不怕红线，顶上去把冰壳震碎
  A.squall();r.storm=2;s.gust=2;r.crust=1;r.ice=1;
  G.yell('进气口冻死了！别减速，等冰裂开！','panic',()=>!!r.crust&&(!r.job||r.phase(r.job)!=='open'));yield .38;
  r.icy(new Crust(),'整圈冻死',1,.80);yield clear;
  r.soon=false;r.crust=0;r.ice=.0;r.storm=0;A.burst();
  for(const [y,z] of [[1.7,1],[.4,2],[-1.2,1.5],[1.9,-.4],[-.4,2]])G.body.guest.shards(G.fx,V(-4.3,y,z),20,3.4);
  G.hud.buzz([30,20,60]);s.boost+=4;
  yield* rush('进气口通了！告诉渡鸦，我们不降。');
}
