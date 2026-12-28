// 第二场 借尾流。影子先到，风后到：风里减速稳住，风一过马上加速，白赚一截速度。
import { S as A } from './audio.js';
import { G } from './game.js';
import { grip } from './bite.js';
import { Rule, RED, cap, clear, add, rush } from './rule.js';
import { sm } from '../kit.js';
import { Lock, Lip, Jam, Seal, Gate, Impeller, Burn, Duct } from './faults.js';
// TAIL 风过后几秒内能接顺风，PUSH 接上以后推几秒
const HIT=1.5, TAIL=3.2, PUSH=1, PAIR=2.6, DRAG=.63, SLIP=new Set(['turn','tap','pull','fit']);

export class Wake extends Rule {
  constructor(G,s){
    super(G,s);
    // t 是离下一道风还有几秒，负的就是正在吹、刚吹过
    Object.assign(this,{on:false,t:9,gap:4.6,push:0,warn:G.hard?2.3:2.9,q:[],dir:1,hold:0,sum:0,state:'calm',n:0,caught:0,slipT:0,lean:0,
      goal:'借头一阵风',tip:'影子扫过来就该减速了',eager:false});
    s.heat=.42;
    // 一开场就被掀掉一截：头一道顺风借到的是真的
    s.v=s.low=G.hard?96:91;
  }
  get approachingScan(){
    // 另一件工具还在灭火时，不抢走它的提示。断叶已经是唯一故障再通知收油。
    return this.state==='calm'&&this.t<this.warn+2.75&&this.G.scan&&
      !this.G.faults.some(f=>!f.done&&!f.blind);
  }
  turn(){
    const s=this.s,t=this.state;
    // 扫描要稳稳按住。风快到时可先收油，腾出手看断叶，留给玩家选择是否换挡。
    if(this.approachingScan){
      this.tag='稳住探针';
      return !s.ease;
    }
    this.tag=s.ease?(t==='tail'?'顺风':'风停了'):t==='warn'||t==='hit'?'尾流来了':'温度高';
    if(s.ease)return t==='tail'||t==='calm'&&s.heat<RED-.1;
    return t==='hit'||t==='warn'&&this.t<this.warn-.35||s.heat>=RED;
  }
  heating(d){return d>0?d*.55:d*.7;}
  rate(r,load,dt){
    const s=this.s;
    if(this.state==='hit'){
      const v=(s.ease?.5:this.G.hard?21:9)*(this.soft||1);
      this.lose('wake',v*dt);return r-v;
    }
    // 只有刚才真的稳住了，才攒得到这股顺风
    if(this.state==='tail'&&!s.ease&&this.push>0){this.push-=dt;return r+9*this.hold;}
    // 乱流里一直在掉，只有借到顺风才补得回来
    const d=this.on?this.G.hard?.4:DRAG:.15;this.lose('wake',d*dt);
    return super.rate(r,load,dt)-d;
  }
  // 稳住机身以后，喷、焊、抽都照做；敲、拧、夹要等风过。没减速就什么都拿不稳。
  block(f){return this.state==='hit'&&f.s.m!=='scan'&&(!this.s.ease||SLIP.has(f.s.m))?'打滑':'';}
  gain(f){return (this.state==='warn'||this.state==='hit')&&SLIP.has(f.s.m)?-3:0;}
  quick(f){return f&&this.block(f)?.05:1;}
  get drift(){
    if(!this.s.ease)return '先减速稳住';
    return '风里别拧、敲或夹';
  }
  get reminder(){
    return this.state==='hit'?this.drift+'，现在能喷、焊和抽。':
      this.state==='tail'?'顺风来了，点加速。':this.state==='warn'?'影子扫过来就减速，最后一架飞过去再加速。':'';
  }
  // 每批来几架、隔多久
  send(t,n=1){this.on=true;this.t=t;this.q=Array(n-1).fill(PAIR);this.turnSide();}
  turnSide(){this.n++;this.dir=this.n%2?1:-1;this.soft=this.n===1?.6:1;}
  phase(dt){
    if(!this.on)return;
    // 活干完了就别干等：后面那道风自己赶上来
    const was=this.state;const idle=this.eager&&clear();
    this.t-=dt*(!idle?1:was==='calm'?3:this.s.ease?was==='warn'?3:was==='hit'?1.6:1:1);
    const t=this.t;
    if(t<=-HIT&&this.q.length){this.t+=HIT+this.q.shift();this.t=Math.min(this.t,this.warn);this.pair=true;this.judge(false);this.turnSide();this.state='warn';A.whoosh();return;}
    this.state=t>this.warn?'calm':t>0?'warn':t>-HIT?'hit':t>-HIT-TAIL?'tail':'calm';
    if(this.state==='warn'&&was!=='warn'){A.whoosh();A.radio();this.pair=this.q.length>0;}
    if(this.state==='hit'){
      if(was!=='hit'){
        A.squall();this.hold=this.sum=0;this.G.hud.buzz(this.s.ease?18:[40,30,60]);
        // 没减速就被掀：手里的工具当场脱开，手空出来去减速
        const f=grip.t;if(f&&!f.done&&this.block(f)&&!this.s.ease){this.slipT=.7;this.G.note('先减速',f.a(),1);this.G.slip();this.G.free();}
      }
      this.sum+=dt;if(this.s.ease)this.hold+=dt;
    }
    if(was==='hit'&&this.state==='tail')this.judge(true);
    if(t<=-HIT-TAIL&&was!=='calm')this.t=this.gap+this.warn;
  }
  judge(last){
    this.hold=this.sum?cap(this.hold/this.sum):0;const ok=this.hold>.6;
    this.push=PUSH;
    if(ok)this.caught++;else{this.G.miss++;this.G.combo=0;}
    if(!last)return;
    if(!ok)this.G.yell('让它掀了个跟头！下回看影子。','panic',()=>this.state==='tail');
    else if(this.caught===2)this.G.yell('就是这股劲，咱们追上去了！','joy',()=>this.state==='tail');
  }
  step(dt){
    super.step(dt);this.phase(dt);
    const f=grip.t;
    // 风里还在拧、敲、夹：工具脱开，加速时连已经修好的几成也被震掉
    this.slipT-=dt;
    if(f&&!f.done&&this.block(f)&&this.G.held===f&&this.slipT<=0){
      this.slipT=.7;this.G.note('风里打滑',f.a(),1);this.G.slip();this.G.fx.spark(f.hole(),6,1.6);
      if(!this.s.ease&&(f.s.m==='turn'||f.s.m==='hold')){f.p=Math.max(0,f.p-.28);f.bad+=.25;}
      if(f.hd)f.up();
      if(f.s.m!=='hold')this.G.drop(.45);
    }
    this.guide=this.dash?this.guide:!this.on?'':this.state==='warn'?(this.pair?'连着几道，都过了再加速':'影子到了，先减速'):this.state==='hit'?this.drift:this.state==='tail'&&this.s.ease?'风过了，点加速':'';
  }
  // 教学时真的飞过去一架：按着减速看它掀过来
  teach(dt){this.phase(dt);}
  spool(dt){
    const w=this.state,to=w==='warn'?.055*sm(this.warn,.2,this.t):w==='hit'?(this.s.ease?.045:.15)*(1+.25*Math.sin(this.G.now*31)):0;
    this.lean+=(to*this.dir-this.lean)*(1-Math.exp(-dt*(w==='hit'?9:3)));
  }
  roll(){return this.lean;}
  show(g,dt,G){
    const w=this.state,u=g.u,k=w==='warn'?1-this.t/this.warn:w==='hit'?1:0;
    u.dir.value=-this.dir;
    // 影子从来的那一边扫过来，正好压到中间时风就到
    u.pos.value=w==='warn'?-1.7+1.7*k:w==='hit'?-1.5*this.t/HIT:-2;
    u.dark.value=w==='warn'?Math.min(1,k*3):w==='hit'?1:0;
    const gust=w==='hit'?1:w==='tail'?(G.sim.ease?.18:.55*this.hold):0;
    u.gust.value+=(gust-u.gust.value)*Math.min(1,dt*7);
    for(let i=0;i<3;i++)g.fly(G,i,this.trio?k*1.25-.1*i:i?0:w==='warn'?k*1.02:0,-this.dir*-1,i*.07);
  }
  mini(g,ink){
    const s=this.s,X=26,w=this.state;ink.wipe(g);
    // 左边是自己，右边开过来的是一道道风
    ink.plane(g,X-6,18+this.lean*20,-this.lean*2,s.ease?'#8fdcff':'#effbfa');
    g.strokeStyle='#4e7c91';g.lineWidth=1.4;g.setLineDash([3,3]);g.beginPath();g.moveTo(X+9,18);g.lineTo(112,18);g.stroke();g.setLineDash([]);
    ink.tick(g,X+10,18,10,'#9cf4dc');
    if(this.on){
      let t=this.t;
      for(let i=0;i<=this.q.length;i++){
        const x=X+10+t*14;
        if(x<118&&x>X-20){g.strokeStyle=t<this.warn?'#ff8a5c':'#c5d3d8';g.lineWidth=3;for(const d of [0,5]){g.beginPath();g.arc(x+d+7,18,9,2.3,4);g.stroke();}}
        if(i<this.q.length)t+=HIT+this.q[i];
      }
    }
    ink.text(g,w==='hit'?(s.ease?'别拧、敲、夹':'快减速！'):w==='tail'?(s.ease?'顺风！快加速':this.push>0&&this.hold>.05?'顺风 +'+Math.round(9*this.hold)+' 节':'平稳'):w==='warn'?(s.ease?'影子到，稳住':'影子到，减速'):this.approachingScan?(s.ease?'机身稳了':'风快来了'):'平稳',6,38,w==='tail'?'#9cf4dc':w==='calm'?'#a9c0c8':'#ffb08f',11);
  }
}

export function* wind(){
  const r=G.rule,s=G.sim;
  yield .8;
  if(!G.hard&&!G.ui.told.wake){
    r.send(r.warn+.01);r.phase(.02);
    yield .25;
    G.hud.lesson({text:'影子扫来了，点「减速」稳住',done:()=>r.state==='tail',after:'风过去了，点「加速」借力'});
    yield ()=>!G.hud.les;G.ui.tell('wake');r.t=-HIT-.1;r.hold=1;r.push=PUSH;
  }else r.send(r.warn+1);
  yield .58;
  add(new Lock());yield clear;
  yield .7;add(new Jam());G.yell('那块铁片还红着，先把它冻脆。');yield clear;
  yield .8;

  // 成对来：第一道过了不能急着加速
  r.gap=3.5;
  if(r.state==='hit'||r.state==='warn')yield ()=>r.state==='tail'||r.state==='calm';
  r.goal='躲过双机';
  r.send(r.warn+.72,2);G.yell('后面还跟着一架，留心它的影子。','alert',()=>r.state!=='tail');
  yield .48;add(new Gate());yield clear;
  yield .6;add(new Burn(),'喷口窜火');G.yell('喷口着了！这阵风里也能灭。','alert',()=>G.faults.some(f=>f.id==='jet'&&!f.done));yield 1.15;add(new Impeller());yield clear;
  yield .6;

  // 间隔变短，左右交替
  r.gap=2.4;r.goal='清理进气口';A.squall();s.rattle=.5;G.yell('电缆卷进去了，别让它缠上扇叶！','panic');
  yield .9;add(new Lip(),'电缆缠住进气口');yield 1.3;add(new Seal());yield clear;
  yield .5;s.rattle=0;

  // 三架一起压上来。借最后一道顺风冲
  if(r.state==='warn'||r.state==='hit')yield ()=>r.state==='tail'||r.state==='calm';
  r.goal='穿过三道风';
  r.trio=true;r.gap=1.6;r.eager=true;
  for(let last=0;;last=1){
    r.send(last?r.warn:r.warn+.6,last?1:3);G.yell(last?'又来一架，还有机会！':'三架连着来！稳住，趁机把管子焊好。','alert');
    if(!last){yield 1;add(new Duct());yield 1.6;add(new Burn(),'喷口窜火');}
    yield ()=>r.state==='tail';
    // 最后一股顺风未散，收完手还能直接借上，不要求无意义地再等一轮。
    if(!clear()){yield clear;if(r.state!=='tail')continue;}
    if(r.hold<=.6){G.yell('没稳住，下一阵再借！','alert');yield .4;continue;}
    let left=3.4;
    yield d=>(left-=d)<=0||!s.ease;
    if(!s.ease)break;
    G.yell('晚了一步。风一过就加速！','alert');
  }
  r.on=false;r.state='tail';s.boost+=5;
  yield* rush('借上了！咱们走！');
}
