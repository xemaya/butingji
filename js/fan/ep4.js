// 第四场 热气引怪。无人机追着热尾喷口贴上来；平时用减速甩掉，最后故意烧热，把它们全骗到尾巴后面。
import { S as A } from './audio.js';
import { G } from './game.js';
import { L } from './layout.js';
import { grip } from './bite.js';
import { Rule, RED, cap, clear, add } from './rule.js';
import { V, lerp, sm, rnd } from '../kit.js';
import { Lock, Pump, Burn, Impeller, Gate, Duct, Jam, Line, Seal, Lip, Core, Weight } from './faults.js';
const JAM=.64;

export class Chase extends Rule {
  constructor(G,s){
    super(G,s);
    Object.assign(this,{near:.12,hitT:1.6,hits:0,lure:'',take:3,windT:0,gone:0,n:3,goal:'冲破封锁'});
  }
  turn(){
    const s=this.s,L=this.lure;
    if(L){
      // 引的时候不看红线，只看它们：没贴满别松，机头一亮立刻收油
      this.tag=L==='wind'?'':'引它们来';
      return L==='wind'?!s.ease&&this.windT<this.windup-.12:s.ease;
    }
    this.tag=s.ease?(this.n?'甩开了':'够凉了'):this.n&&this.near>JAM-.06?'引来无人机':'温度高';
    if(s.ease)return this.near<.14&&s.heat<=.50||s.v<19&&s.heat<.68;
    return this.near>JAM-.06||s.heat>=RED;
  }
  heating(d,load){
    if(this.lure)return this.s.ease?-.12:this.s.heat>.93?0:.085;
    return d>0?d*1.55:d*1.15;
  }
  rate(r,load,dt){
    const v=Math.max(0,this.near-JAM)*(this.G.hard?4.6:4.2),b=this.lure?cap((this.lureT-16)*.12,0,4):0;
    this.lose('ram',v*dt);this.lose('bait',b*dt);
    return super.rate(r,load,dt)-(this.lure?0:v)-b+(this.lure?1:0);
  }
  pace(){return 1;}
  bait(k){this.lure='bait';this.take=k;this.lureT=0;}
  get windup(){return this.G.hard?1.15:1.6;}
  step(dt){
    super.step(dt);
    const s=this.s,G=this.G;
    this.guide='';
    if(!this.n){this.near=0;return;}
    if(this.lure)return this.play(dt);
    // 追的是热气：越烫贴得越快，凉下来自己跟丢
    const pull=s.ease||s.index?-.17:cap((s.heat-.46)*.5,-.06,.16);
    this.near=cap(this.near+dt*pull*(G.hard&&pull>0?1.2:1));
    if(this.near>JAM&&(this.hitT-=dt)<=0){this.hitT=2.3;this.ram(G.hard?5:4);}
  }
  // 引过来、贴满、机头发亮、扑上来。收油只有在发亮那一下才甩得掉。
  play(dt){
    const s=this.s,G=this.G;this.lureT+=dt;
    if(this.lure==='bait'){
      this.near=cap(this.near+dt*(s.ease?-.4:.10+.42*Math.max(0,s.heat-.45)),0,s.heat>=.86?1:.9);
      if(this.near>=.99){this.lure='latch';this.windT=.8+Math.random()*1.5;A.radio();G.hud.sayT=0;}
    }else if(this.lure==='latch'){
      if(s.ease){this.lure='bait';this.near=.6;G.yell('早了，它们又散开了！','alert');}
      else if((this.windT-=dt)<=0){this.lure='wind';this.windT=this.windup;this.beepT=0;A.whoosh();G.hud.buzz([20,40,20,30,20]);G.hud.sayT=0;}
    }else{
      const k=1-(this.windT-=dt)/this.windup;
      if((this.beepT-=dt)<=0){this.beepT=.26-.18*k;if(A.on)A.tn(760+900*k,.07,.16,'square');this.beat=1;this.glow=true;}
      if(s.ease){this.crash();return;}
      if(this.windT<=0){this.lure='bait';this.near=.55;s.heat-=.12;this.ram(G.hard?16:12);G.yell('慢了！机头一亮就减速！','panic');}
    }
    this.guide=this.lure==='wind'?'机头亮了，减速！':this.lure==='latch'?'等机头亮，先别减速':s.ease?'点加速，引它们过来':'别管红线，烧到它们贴满';
  }
  // 撞上来一下：手上的活被震脱
  ram(v){
    const G=this.G,f=grip.t;this.hits++;this.shake=1;this.s.hurt(v,'ram');A.burst();G.hud.buzz([40,20,40]);G.combo=0;
    G.fx.spark(V(L.jet[0]+.5,.5,1),20,3.4,[6,2.4,1]);
    if(f&&!f.done){G.note('被撞脱手',f.a(),0);G.free();}
    if(!G.hard&&this.hits<3&&!this.lure)G.yell('太热了，它们贴上来了！','panic');
  }
  crash(){
    const G=this.G;this.n-=this.take;this.gone=.001;this.lure='';this.guide='';this.near=this.n?.35:0;this.s.boost+=4;this.s.heat-=.1;
    A.thunder();G.hud.buzz([60,30,90]);
    G.yell(this.n?'甩掉一架！还剩两架！':'全撞一块了！','joy');
  }
  teach(dt){
    const s=this.s,les=this.G.hud.les;
    if(les&&!les.st){s.heat=Math.max(.42,s.heat-dt*.2);this.near=cap(this.near-dt*.42);}
  }
  roll(){return (this.shake||0)*.05*Math.sin(this.G.now*47);}
  show(g,dt,G){
    this.shake=Math.max(0,(this.shake||0)-dt*2.4);
    const t=G.now;
    if(this.gone){
      // 收油那一下它们冲过头，挤在一起炸开
      const k=this.gone+=dt;
      for(let i=this.n;i<this.n+this.take;i++){
        const d=g.drones[i];
        if(k>.5+i*.14){if(d.visible){d.visible=false;G.fx.pop(d.position,3,[6,2.6,.7]);G.fx.fire(d.position,16,2.4);G.fx.smoke(d.position,10,.06);G.fx.spark(d.position,26,5);A.burst();}continue;}
        d.position.x-=dt*(7+2*i);d.position.y+=dt*(i-1)*-1.1+dt*.6;d.rotation.x+=dt*(4+i*2);
      }
      if(k>1.2)this.gone=0;
    }
    const wind=this.lure==='wind';this.beat=Math.max(0,(this.beat||0)-dt*7);
    g.eye.color.setRGB(1+5*this.beat,wind?.75+2.6*this.beat:.23,wind?.3+1.4*this.beat:.13);
    const hide=!this.n||G.scanning||G.sim.index;
    for(let i=0;i<this.n;i++){
      const d=g.drones[i],a=t*.9+i*2.1,q=sm(0,1,this.near);
      d.visible=!hide;if(hide)continue;
      d.position.set(lerp(11.6,7.1,q)-(wind?.5*(1-this.windT/this.windup):0)+.34*Math.sin(a*1.3)+i*.62*(1-.4*q),lerp(1.0,.1,q)+(i-1)*lerp(1.7,1.2,q)+.16*Math.sin(a*1.7),lerp(-4.5,.4,q)+.3*Math.cos(a)+(i===1?.5:0));
      d.scale.setScalar(lerp(1.5,1.15,q));d.rotation.set(.28*Math.sin(a),.12*Math.sin(a*.7),.10*Math.sin(a*1.1));
      if(wind&&this.glow&&dt>0)G.fx.pop(V(d.position.x-.8,d.position.y,d.position.z+.3),1.3,[6,4.4,1.4]);
      if(dt>0&&this.near>JAM&&Math.random()<dt*9)G.fx.spark(d.position,3,1.6,[6,1.2,.4]);
    }
    if(dt>0)this.glow=false;
  }
  mini(g,ink){
    const s=this.s;ink.wipe(g);
    ink.plane(g,28,16,s.ease?.1:-.06,'#effbfa');
    // 尾巴后面那团热气，越烫拖得越长
    const c=this.near>JAM?'#ff6549':'#ffcd77';
    if(!this.n){ink.text(g,'全甩掉了',44,20,'#9cf4dc');}
    else{
      // 飞机朝右，尾巴朝左不好认，所以整只掉头：机头在左
      ink.wipe(g);ink.plane(g,20,15,Math.PI,'#effbfa');
      g.globalAlpha=.5;ink.bar(g,34,15,18+44*cap((s.heat-.4)*1.8),1,c,5);g.globalAlpha=1;
      const x=108-66*this.near;
      for(let i=0;i<this.n;i++)ink.bird(g,x+(i===1?0:6),15+(i-1)*8,.62,this.lure==='wind'&&this.beat>.4?'#fff2a8':this.near>JAM?'#ff8a72':'#c3d0d6');
      ink.tick(g,108-66*JAM-6,15,11,'#ff624b');
    }
    const L=this.lure,hot=s.heat>=RED;
    // 方向只在主提示说一次。小表给出实际状态和剩余反应窗口。
    if(L==='wind'){
      ink.text(g,'突袭',5,36,'#ffb588');
      ink.bar(g,34,32,77,this.windT/this.windup,'#ff7748',5);
      return;
    }
    if(L){
      ink.text(g,L==='latch'?'已贴近':'接近中',5,36,L==='latch'?'#fff2a8':'#bdd3dd');
      ink.bar(g,45,32,65,this.near,'#ffbf59',5);
      return;
    }
    const say=!this.n?(s.breakout?'航线畅通':s.index?'配重未装':hot&&!s.ease?'尾气过热':'路通了')
      :this.near>JAM?(s.ease?'距离拉开':'追兵逼近'):s.ease?'距离拉开':'越热贴得越近';
    ink.text(g,say,6,37.5,this.near>JAM?'#ffb08f':'#c7dbe2',10.5);
  }
}

// 骨架是原来那一整关：起手、碎片、冰雹、掀机身、找追踪器、装配重、等黄叶、冲出去。
export function* breakthrough(){
  const r=G.rule,s=G.sim;
  s.enter(1);yield 1.1;
  if(!G.hard&&!G.ui.told.chase){
    s.heat=.80;r.near=.9;
    G.hud.lesson({text:'无人机在追热气。点「减速」降温',done:()=>r.near<.08,after:'跟丢了。速度会掉，点「加速」'});
    yield ()=>!G.hud.les;G.ui.tell('chase');yield .44;
  }
  G.yell('别烧太热，别让它们贴上！','alert');add(new Lock());yield clear;
  yield .86;add(new Pump());yield clear;
  yield .98;add(new Burn());G.yell('火光会引它们来！快灭！','panic');yield clear;
  yield 1.3;

  s.enter(2);A.squall();G.yell('吸进碎片了！','panic');
  yield 1.28;add(new Impeller());G.yell('用探针找断叶。','alert');yield clear;
  yield .91;add(new Gate());yield clear;
  yield .84;add(new Duct());yield clear;
  yield .86;

  s.enter(3);A.squall();G.yell('冰雹！抓稳！','alert');
  yield 1.23;add(new Jam(),'冰雹堵住');yield clear;
  yield .75;add(new Line());G.yell('漏油了，先吸走！','alert');yield clear;
  yield .84;add(new Lock());yield 1.28;add(new Seal());yield clear;
  yield .6;
  // 先拿最近的一架练手：引过来，等它机头发亮，猛收油
  r.bait(1);G.yell('有架太近！烧热，引它来！','alert');
  yield ()=>!r.lure;yield 1.5;

  s.enter(4);G.yell('机身被掀起来了！','panic');A.squall();
  yield 1.12;add(new Pump());yield 1.14;add(new Gate());yield clear;
  yield 1.22;add(new Lip(),'拖网缠住进气口');yield .83;add(new Duct());yield .86;add(new Burn());yield clear;
  yield .9;

  s.enter(5);G.yell('它们怎么总找得到我？','panic');A.squall();
  yield .74;add(new Core());G.yell('风扇在抖，拿探针找！','alert');yield clear;
  yield .68;

  // 反过来用：烧热，把三架全引到尾巴后头，再突然收油
  s.index=false;r.bait(2);s.rattle=.2;
  G.yell('剩下两架，一起引来！','joy');

  yield ()=>!r.n;yield 1.6;

  s.enter(6);G.yell(s.ease?'别加速，装配重！':'减速！装上配重。','alert');
  yield ()=>s.ease&&s.rpm<.68;
  add(new Weight());yield clear;
  s.index=false;s.breakout=true;s.rattle=0;r.goal='送到营地';
  G.yell('平了！加速，冲过封锁！','joy');
  yield ()=>!s.ease;A.rise();s.route=1;
  yield ()=>s.progress>=1;
  yield .42;G.win();
}
