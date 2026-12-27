// 第四场 热气引怪。无人机追着热尾喷口贴上来；平时用减速甩掉，最后故意烧热，把它们全骗到尾巴后面。
import { S as A } from './audio.js';
import { G } from './game.js';
import { L } from './layout.js';
import { grip } from './bite.js';
import { Rule, RED, cap, clear, add } from './rule.js';
import { V, lerp, sm, rnd } from '../kit.js';
import { Lock, Pump, Burn, Impeller, Gate, Duct, Jam, Line, Seal, Net, Core, Weight } from './faults.js';
// PULL 被咬住时每秒掉多少，HAUL 拖着它们飞的底子
const JAM=.64, NIP=.30, PULL=3.2, HAUL=.2;
// 相撞那几秒按画面摆：R 是画面往右，HUB 是撞在哪
const R=V(.79,0,.61), HUB=V(6.9,.55,1.5), HITS=.95, END=[2.5,3.1];
const spot=(r,u,z=0)=>HUB.clone().addScaledVector(R,r).add(V(-.61*z,u,.79*z));

export class Chase extends Rule {
  constructor(G,s){
    super(G,s);
    Object.assign(this,{near:.12,hitT:1.6,hits:0,lure:'',take:3,seen:.12,wide:0,half:false,windT:0,gone:0,n:3,dartT:0,due:0,goal:'冲破封锁',tip:'它们一扑上来就减速'});
  }
  // 引的那几步该做什么，只在主提示说这一次
  get stage(){
    const L=this.lure,two=this.take>1;
    if(L==='wind')return '机头亮了，减速！';
    if(L==='latch')return this.half?'才亮一架，先别减速':two?'等两架机头都亮，先别减速':'等机头亮，先别减速';
    return this.s.ease?'点加速，引它们过来':'别管红线，烧到它们贴满';
  }
  turn(){
    const s=this.s,L=this.lure;
    if(L){
      // 引的时候不看红线，只看它们：没贴满别松，机头一亮立刻收油
      this.tag=L==='wind'?'':'引它们来';
      return L==='wind'?!s.ease:s.ease;
    }
    this.tag=s.ease?(this.n?'甩开了':'够凉了'):this.n&&(this.near>JAM-.06||this.dartT>0)?'引来无人机':'温度高';
    if(s.ease)return this.near<.14&&this.dartT<=0&&s.heat<=.50||s.v<19&&s.heat<.68;
    return this.near>JAM-.06||this.dartT>0&&this.dartT<2.6||s.heat>=RED;
  }
  heating(d,load){
    if(this.lure)return this.s.ease?-.12:this.s.heat>.93?0:.085;
    return d>0?d*1.55:d*1.15;
  }
  rate(r,load,dt){
    // 咬得越近，尾流被搅得越凶：没撞上也一直在掉
    const free=!this.n||this.s.index,k=.35+.85*this.s.ratio;
    // 自己越慢，它们也越使不上劲：掉到底以前还有得救
    const v=free?0:k*(Math.max(0,this.near-NIP)*(this.G.hard?1:PULL)+Math.max(0,this.near-JAM)*4),haul=!free&&!this.lure?k*(this.G.hard?0:HAUL):0,b=this.lure?cap((this.lureT-16)*.12,0,4):0;
    this.lose('ram',(v+haul)*dt);this.lose('bait',b*dt);
    return super.rate(r,load,dt)-(this.lure?0:v)-haul-b+(this.lure?1.6:this.s.index?.6:0);
  }
  pace(){return 1;}
  // 失手：早了它们散开，晚了撞上来。都退回去重新引
  fail(near){this.lure='bait';this.near=near;this.half=false;}
  bait(k){this.lure='bait';this.half=false;this.take=k;this.lureT=0;}
  get windup(){return this.G.hard?1.15:1.6;}
  step(dt){
    super.step(dt);
    const s=this.s,G=this.G;
    this.guide='';
    if(!this.n){this.near=0;this.guide=s.breakout&&s.ease?'封锁开了，点加速':'';return;}
    if(this.lure)return this.play(dt);
    // 追的是热气：越烫贴得越快，凉下来自己跟丢
    // 扑上来的那几秒不管冷热都在逼近，收了油才甩得掉
    if(this.due&&!s.ease&&this.near>.02&&(this.due-=dt)<=0)this.pounce();
    const dart=this.dartT>0;
    if(dart){
      this.dartT-=s.ease?dt*2.2:dt;
      if((this.beepT-=dt)<=0){this.beepT=.24;this.beat=1;this.glow=true;if(A.on)A.tn(690,.07,.11,'square');}
    }
    const pull=s.index?-.17:s.ease?dart?-.05:-.15:dart?this.near<.82?.30:0:cap((s.heat-.46)*.5,-.06,.16);
    this.near=cap(this.near+dt*pull*(G.hard&&pull>0?1.2:1));
    if(this.near>JAM&&(this.hitT-=dt)<=0){this.hitT=2.3;this.ram(this.bump);}
  }
  // 被贴上：余量越足，这一下掉得越多。快见底时轻一些，还追得回来
  get bump(){return 2+(this.G.hard?8:10)*this.s.ratio;}
  // 突然扑上来一次：机头闪着逼近，手上在忙也得收油
  // 收着油的时候它们没热气可追，等推力回来再扑
  dart(){this.due=.5;}
  pounce(){
    this.due=0;if(this.n<1||this.lure||this.s.index)return;
    this.dartT=3;this.beepT=0;this.near=Math.max(this.near,.22);this.hitT=Math.max(this.hitT,1.1);
    A.whoosh();this.G.hud.buzz([30,30,30]);this.G.yell('扑上来了！快减速！','panic');
  }
  // 引过来、贴满、机头发亮、扑上来。收油只有在发亮那一下才甩得掉。
  play(dt){
    const s=this.s,G=this.G,two=this.take>1;this.lureT+=dt;
    if(this.lure==='bait'){
      this.near=cap(this.near+dt*(s.ease?-.4:.10+.42*Math.max(0,s.heat-.45)),0,s.heat>=.86?1:.9);
      if(this.near>=.99&&!s.ease){this.lure='latch';this.windT=.8+Math.random()*1.5+(two?.7:0);A.clink();G.hud.buzz(20);G.hud.sayT=0;}
    }else if(this.lure==='latch'){
      if(s.ease){this.fail(.6);s.hurt(2+6*s.ratio,'bait');A.tn(620,.34,.13,'triangle',210);G.yell('早了，散开了！再引一次！','alert');}
      // 两架的时候先亮一架，忍住，都亮了才扑
      else if((this.windT-=dt)<=0){this.lure='wind';this.half=false;this.windT=this.windup;this.beepT=0;A.whoosh();G.hud.buzz([20,40,20,30,20]);G.hud.sayT=0;}
      else if(two&&this.windT<.8){
        if(!this.half){this.half=true;this.beepT=0;}
        if((this.beepT-=dt)<=0){this.beepT=.3;this.beat=1;this.glow=true;A.tn(560,.09,.12,'square');}
      }
    }else{
      const k=1-(this.windT-=dt)/this.windup;
      if((this.beepT-=dt)<=0){this.beepT=.26-.18*k;if(A.on)A.tn(760+900*k,.07,.16,'square');this.beat=1;this.glow=true;}
      if(s.ease){this.crash();return;}
      if(this.windT<=0){this.fail(.55);s.heat-=.12;this.ram(G.hard?16:12);G.fx.pop(V(L.jet[0]+.9,.4,1),4,[6,2.2,.6]);G.fx.smoke(V(L.jet[0]+.7,.4,1),12,.05);G.yell('晚了，挨撞了！再引一次！','panic');}
    }
    this.guide=this.stage;
  }
  // 撞上来一下：手上的活被震脱
  ram(v){
    const G=this.G,f=grip.t;this.hits++;this.shake=1;this.s.hurt(v,'ram');A.burst();G.hud.buzz([40,20,40]);G.combo=0;
    G.fx.spark(V(L.jet[0]+.5,.5,1),20,3.4,[6,2.4,1]);
    if(f&&!f.done){G.note('被撞脱手',f.a(),0);G.free();}
    if(!G.hard&&this.hits<3&&!this.lure)G.yell('太热了，它们贴上来了！','panic');
  }
  crash(){
    const G=this.G;this.n-=this.take;this.gone=.001;this.step2=0;this.from=null;G.go(.55);this.lure='';this.guide='';this.near=this.n?.35:0;this.s.boost+=4;this.s.heat-=.1;
    A.whoosh();G.hud.buzz(30);G.yell('它们刹不住了！','alert');
  }
  // 相撞时镜头让到喷口后面，看完再回来
  watch(G){
    if(!this.gone||this.gone>END[this.n?0:1]-.35)return null;
    const q=G.hud.box;return G.fit({l:G.w*.24,r:G.w*.80,t:q.solid[1].b,b:q.solid[3].t},spot(-1.1,.05),this.n?3.5:3.7,1.75,V(-.61,.05,.79));
  }
  // 收油以后热气一断，它们刹不住：一架急拉，一架躲不开，拦腰撞上；打着转冒烟，先后炸开
  wreck(g,dt,G){
    const k=this.gone+=dt,two=this.take>1,a=g.drones[this.n],b=two?g.drones[this.n+1]:null,all=[a,b].filter(Boolean);
    if(!this.from)this.from=all.map(d=>d.position.clone());
    const boom=(d,s,n)=>{const p=d.position;G.fx.pop(p,3*s,[6,2.8,.8]);G.fx.fire(p,Math.round(16*s),2.2*s);G.fx.smoke(p,Math.round(9*s),.05,{s1:1.5*s,life:1.5});G.fx.spark(p,Math.round(26*s),5);g.scrap(p,n,V(1.1,.2,.4),s);A.burst();G.hud.buzz([50,30,80]);};
    // 冲过头：从喷口两边抢进来，对着同一点
    const way=[[spot(-1.9,-.62),spot(-.16,-.10)],[spot(1.5,1.05),spot(.30,.16)]];
    if(k<HITS)all.forEach((d,i)=>{
      const u=k/HITS,[m,e]=way[i],p=this.from[i],q=u*u*(1.6-.6*u);
      d.visible=true;d.position.copy(p).multiplyScalar((1-q)**2).addScaledVector(m,2*q*(1-q)).addScaledVector(e,q*q);
      d.rotation.set((i?-1:1)*1.15*q,(i?-.5:.9)*q,(i?-.55:.75)*q);d.scale.setScalar(1.2+.35*q);
      if(dt>0&&Math.random()<dt*30)G.fx.spark(d.position,2,1.2,[6,1.6,.5]);
    });
    else{
      if(this.step2<1){
        this.step2=1;this.shake=1.3;const p=spot(.05,.05);
        G.fx.pop(p,4.2,[7,5,2.4]);G.fx.spark(p,44,6.5);g.scrap(p,two?6:4,V(.7,.3,.3));A.thunder();A.burst();G.hud.buzz([70,30,110]);
        G.yell(two?'撞上了！':'它刹不住，散架了！','joy');
      }
      const t=k-HITS;
      all.forEach((d,i)=>{
        if(!d.visible)return;
        // 撞歪的两架往两边翻着掉，一路冒烟带火
        const out=i?1.35:.70,s=i?-1:1;
        d.position.copy(spot(s*-.16+(i?1.25:-.55)*t,(i?.16:-.10)+(i?.95:.75)*t-.75*t*t,.3*t));
        d.rotation.x+=dt*(5+2*i)*s;d.rotation.z+=dt*(3.6+i)*s;d.rotation.y+=dt*2.2;
        if(dt>0){if(Math.random()<dt*42)G.fx.smoke(d.position,1,.045,{life:1.2,s1:.9,a:.7});if(Math.random()<dt*34)G.fx.fire(d.position,1,1.1);}
        if(t>out){d.visible=false;boom(d,i===all.length-1?1.25:.9,4);if(two&&i)G.yell('全撞碎了！','joy');}
      });
    }
    if(k>END[this.n?0:1]){this.gone=0;all.forEach(d=>d.visible=false);if(!G.cur)G.go(.6);}
  }
  teach(dt){
    const s=this.s,les=this.G.hud.les;
    if(les&&!les.st){s.heat=Math.max(.42,s.heat-dt*.2);this.near=cap(this.near-dt*.42);}
  }
  roll(){return (this.shake||0)*.05*Math.sin(this.G.now*47);}
  show(g,dt,G){
    this.shake=Math.max(0,(this.shake||0)-dt*2.4);
    const t=G.now;
    if(this.gone)this.wreck(g,dt,G);
    // 位置慢慢跟上，散开和退回都看得见，不会一闪就换地方
    this.seen=lerp(this.seen,this.near,1-Math.exp(-dt*6));
    // 镜头是斜的，远处的看着反而挨着喷口。引的时候让它们从画面右边过来，才看得出越来越近
    this.wide=lerp(this.wide,this.lure?1:0,1-Math.exp(-dt*2));
    const wind=this.lure==='wind',go=wind?1-this.windT/this.windup:0,dive=.5*go+1.5*Math.max(0,go*2-1)**2;this.beat=Math.max(0,(this.beat||0)-dt*7);
    g.eye.color.setRGB(1+5*this.beat,wind?.75+2.6*this.beat:.23,wind?.3+1.4*this.beat:.13);
    const hide=!this.n||G.scanning||G.sim.index;
    for(let i=0;i<this.n;i++){
      const d=g.drones[i],a=t*.9+i*2.1,on=!this.lure||i>=this.n-this.take,q=this.gone?0:sm(0,1,on?this.seen:Math.min(.25,this.seen));
      d.visible=!hide;if(hide)continue;
      d.position.set(lerp(11.6+1.4*this.wide,7.1,q)-(on?dive:0)+.34*Math.sin(a*1.3)+i*.62*(1-.4*q),lerp(1-this.wide,.1,q)+(i-1)*lerp(1.7,1.2,q)+.16*Math.sin(a*1.7),lerp(-4.5+8*this.wide,.4,q)+.3*Math.cos(a)+(i===1?.5:0));
      d.scale.setScalar(lerp(1.5,1.15,q));d.rotation.set(.28*Math.sin(a),.12*Math.sin(a*.7),.10*Math.sin(a*1.1));
      if(on&&dt>0&&this.glow&&(wind||i===this.n-1))G.fx.pop(V(d.position.x-.8,d.position.y,d.position.z+.3),1.3,[6,4.4,1.4]);
      if(dt>0&&on&&(this.lure?this.lure!=='bait':this.near>JAM)&&Math.random()<dt*9)G.fx.spark(d.position,3,1.6,[6,1.2,.4]);
    }
    if(dt>0)this.glow=false;
  }
  mini(g,ink){
    const s=this.s;ink.wipe(g);
    ink.plane(g,28,16,s.ease?.1:-.06,'#effbfa');
    // 尾巴后面那团热气，越烫拖得越长
    const L=this.lure,on=i=>!L||i>=this.n-this.take,full=L?L!=='bait':this.near>JAM;
    const c=full?'#ff6549':'#ffcd77';
    if(!this.n){if(!this.gone)ink.text(g,'全甩掉了',44,20,'#9cf4dc');}
    else{
      // 飞机朝右，尾巴朝左不好认，所以整只掉头：机头在左
      ink.wipe(g);ink.plane(g,20,15,Math.PI,'#effbfa');
      g.globalAlpha=.5;ink.bar(g,34,15,18+44*cap((s.heat-.4)*1.8),1,c,5);g.globalAlpha=1;
      for(let i=0;i<this.n;i++){
        const x=108-66*(on(i)?this.seen:.05),lit=L==='wind'?this.beat>.4:this.half&&i===this.n-1;
        ink.bird(g,x+(i===1?0:6),15+(i-1)*8,.62,lit?'#fff2a8':on(i)&&full?'#ff8a72':'#c3d0d6');
      }
      // 平时红线是别让它们越过的，引的时候换成要它们贴到的
      ink.tick(g,L?40:108-66*JAM-6,15,11,L?'#ffcd77':'#ff624b');
      if(L==='bait')ink.band(g,.86,1,'#ffcd77');
    }
    const hot=s.heat>=RED;
    // 方向只在主提示说一次。小表给出实际状态和剩余反应窗口。
    if(L==='wind'){
      ink.text(g,'突袭',5,36,'#ffb588');
      ink.bar(g,34,32,77,this.windT/this.windup,'#ff7748',5);
      return;
    }
    if(L){
      ink.text(g,L==='latch'?this.half?'亮一架':'已贴近':'接近中',5,36,L==='latch'?'#fff2a8':'#bdd3dd');
      ink.bar(g,45,32,65,this.near,'#ffbf59',5);
      return;
    }
    const dart=this.dartT>0&&!s.ease;
    const say=this.gone?(this.step2?'撞毁了！':'它们刹不住了！'):s.index?(s.ease?'配重未装':'转太快了'):!this.n?(s.breakout?'航线畅通':hot&&!s.ease?'尾气过热':'路通了')
      :dart?'扑上来了':this.near>JAM?(s.ease?'距离拉开':'追兵逼近'):s.ease?'距离拉开':'越热贴得越近';
    ink.text(g,say,6,37.5,dart||this.near>JAM?'#ffb08f':'#c7dbe2',10.5);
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
  yield .91;add(new Gate());yield 1.2;r.dart();yield clear;
  yield .86;

  s.enter(3);A.squall();G.yell('冰雹把铁片打进热管了！','alert');
  yield 1.23;add(new Jam('铁片烧红'));yield 1.8;r.dart();yield clear;
  yield .75;add(new Line());G.yell('漏油了，先吸走！','alert');yield clear;
  yield .84;add(new Seal());yield clear;
  yield .6;
  // 先拿一架练手：引过来，等它机头发亮，猛收油
  r.bait(1);G.yell('甩不掉，就烧热骗它来撞！','alert');
  yield ()=>!r.lure&&!r.gone;yield .3;

  s.enter(4);G.yell('机身被掀起来了！','panic');A.squall();
  yield 1.12;add(new Pump());yield 1.14;add(new Gate());yield clear;
  yield 1.22;add(new Net());yield .83;add(new Duct());yield .86;add(new Burn());yield 1.4;r.dart();yield clear;
  yield .9;

  s.enter(5);G.yell('它们怎么总找得到我？','panic');A.squall();
  yield .74;add(new Core());G.yell('风扇在抖，拿探针找！','alert');yield clear;
  yield .68;

  // 趁它们还没跟上，把配重装了。剩下两架留到最后
  s.enter(6);G.yell('风扇还抖，装上配重！','alert');
  yield ()=>s.ease&&s.rpm<.68;
  add(new Weight());yield clear;
  s.index=false;s.rattle=.2;yield .4;

  // 两架一起：先亮一架要忍住，都亮了才收油。撞完就冲
  r.bait(2);G.yell('平了！骗那两架对撞！','alert');
  yield ()=>!r.n&&(!r.gone||r.gone>END[1]-.5);
  s.breakout=true;s.rattle=0;r.goal='送到营地';
  G.yell('封锁开了！加速，冲！','joy');
  yield ()=>!s.ease;A.rise();s.route=1;
  yield ()=>s.progress>=1;
  yield .42;G.win();
}
