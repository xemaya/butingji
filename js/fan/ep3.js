// 第三场 一路气两头抢。加速＝气给启动机带转，减速＝气给除冰和冷却。借俯冲的迎面风冲到点火线，再点火。
import { S as A } from './audio.js';
import { G } from './game.js';
import { grip } from './bite.js';
import { TO } from './tools.js';
import { L } from './layout.js';
import { Rule, RED, cap, clear, add } from './rule.js';
import { V, sm, rnd } from '../kit.js';
import { Lock, Lip, Seal, Gate, Line, Burn, Pump, Ignite } from './faults.js';
// CALM 两阵风隔几秒，DIVE 一次俯冲几秒
export const LINE=.66, HOLD=LINE, CALM=4.6, DIVE=3.65, SINK=5.05;

export class Relight extends Rule {
  constructor(G,s){
    super(G,s);
    // spin 风扇转速，ice 导流叶上的冰，wind 俯冲风的进度（负的是还有几秒）
    Object.assign(this,{spin:.08,ice:.62,lit:false,flame:0,wind:-99,want1:false,test:-1,testTime:0,restarts:0,wait:0,tries:0,trips:0,valve:.45,cool:false,warm:false,fresh:false,jobs:0,burn:0,
      goal:'清掉积冰',tip:'风到之前先把冰除干净',burst:'启动机烫得转不动了！'});
    s.heat=.60;s.flame=0;s.rpm=.2;s.core=.45;
  }
  get reminder(){
    if(this.test>=0)return this.cool?'点降温，温度回到蓝段后再点推满。':'保持满油门。松开会损失推力，过热要重新点火。';
    if(this.arm&&this.ready)return '松开手里的工具。选焊割枪，点亮圈，按住点火。';
    return this.lit?'等引擎稳下来。':'冰堵住时点除冰。风来前点带转，转速过白线再点火。';
  }
  // 负载试验：推着才涨，松了就退，满格才算过。推满一路都在升温，所以要先凉出余量。
  // rest 是推到头还会再升多少温度；有故障就推得慢，升得更多
  get rest(){return (1-this.test)*8*(1+.6*this.jobs)*(.054+.012*this.burn)*(this.G.hard?1.14:1);}
  // 小图和横幅只认这一处：[小图, 横幅]
  get stage(){
    const e=this.s.ease;
    if(this.test>=1)return [this.jobs?'推力足了，先修好':'推力足了',''];
    if(this.cool)return e?['温度在降','等温度退进蓝段']:['温度太高','先点降温'];
    if(e&&this.test>0&&!this.fresh)return ['推力在掉','点推满，把推力拉回来'];
    if(e)return ['温度合适','点推满，别松油门'];
    return this.jobs?['保住推力，先修','']:['推力在涨','保持油门，等推力条满'];
  }
  get part(){return this.test>=0?this.test:undefined;}
  get mastery(){
    const tip=this.restarts?'试推力时别过热熄火':this.testTime>17?'试推力争取 17 秒内完成':'';
    return {tip,label:'试推力 '+this.testTime.toFixed(1)+' 秒'};
  }
  get recovering(){return this.again && !this.lit && this.s.surge>.45;}
  get blow(){return this.wind>0;}
  // 停机时一直有风的钟：正的是离下一阵还有几秒
  get eta(){return !this.lit&&this.wind>-90&&this.wind<=0?-this.wind:0;}
  // 等风点火时不起雾。雾一盖住坏处就会催人拿气压枪，跟要用的工具打架
  get dry(){return !this.lit;}
  get clearForDive(){return this.arm&&!this.blow&&this.wind<-.9&&!this.G.faults.some(f=>!f.done);}
  shift(cooling){
    // 排净冰后给启动机送气，飞行员就能提早压低机头，不必等固定一轮。
    if(!cooling&&this.arm&&this.ice<.14){
      // 空气全给启动机前把冰清干净，同一阵风就能更快跨过白线。
      this.cleanIntake=3.7;
    }else if(cooling)this.cleanIntake=0;
    if(!cooling&&this.clearForDive&&this.ice<.14){
      this.wind=-.9;
      this.G.yell('气路通了，我这就俯冲！','alert',()=>!this.blow&&!this.lit);
    }
  }
  get labels(){return this.lit?['推满','降温']:['带转','除冰'];}
  // 飞行员口中的“带转”对应把压缩空气送去启动机。点的是即将执行的动作。
  lever(){
    const h=this.G.hud;
    if(h.P.flip[0]!==this.labels[0]){
      h.P.flip=this.labels;h.palText();
    }
  }
  // 已经对上点火线时，等当前手势结束再退回全景。避免需要点的喷嘴在镜头外。
  present(plug){
    const g=this.G;
    if(!plug||this.presented===plug||!this.ready||grip.touch||g.held||g.leave||g.cur?.done)return;
    this.presented=plug;
    if(g.cur && g.cur!==plug){g.free();g.cur=null;g.go(.32);}
    if(!g.hard && g.cur!==plug)g.hud.flash(TO,'ask');
    g.yell('转起来了，趁现在点火！','alert',()=>!this.lit&&this.ready&&!g.cur);
  }
  // 注油保住空速。气路、迎面风、降温与已点着的引擎照常响应。
  still(dt){
    if(this.s.ease)this.s.heat=cap(this.s.heat+dt*this.heating(0,0,0),.22,1);
    this.step(dt,true);this.spool(dt);
  }
  get ready(){return !this.lit&&this.spin>=HOLD;}
  turn(){
    const s=this.s;
    if(this.recovering){this.tag='除冰';return !s.ease;}
    if(this.lit){
      if(this.test>=1)return false;
      if(this.test>=0){this.tag=this.cool?'过热':'够凉了';return this.cool?!s.ease:s.ease;}
      this.tag=s.ease?'推力在掉':'太热';
      return s.ease?s.heat<=.5:s.heat>=RED;
    }
    this.tag=s.ease?(this.blow?'风来了':'冰清了'):s.heat>=RED?'启动机烫':'积冰';
    // 除冰要赶在风前面：风一到就把气全给启动机
    if(s.ease)return this.ice<.06&&s.heat<.66&&(!this.arm||this.blow||this.clearForDive||this.wind>-2.2)||this.blow&&this.ice<.3;
    if(this.clearForDive && this.ice>.28 && this.wind<-1.8)return true;
    if(this.ready&&this.arm)return s.heat>=.95||this.ice>.9;
    if(this.blow&&this.spin>.5)return s.heat>=.95||this.ice>.82;
    return s.heat>=RED||this.ice>(this.arm&&this.wind>-1.5?.7:.5);
  }
  heating(d,load,fire){
    const k=this.G.hard?1.14:1,s=this.s;
    // 火刚点着，温度自己往上蹿
    if(this.warm&&!s.ease)return (.74-s.heat)*1.6;
    if(this.test>=1&&!s.ease)return 0;
    if(this.lit)return s.ease?-.085:(this.test>=0?.054+.012*fire:.012)*k;
    return s.ease?-.07:.026*k;
  }
  rate(r,load,dt){
    const s=this.s,hard=this.G.hard;
    if(this.lit){
      // 该推不推、该凉不凉，速度都在往下掉
      if(this.test>=0&&this.test<1&&s.ease!==this.cool){this.lose(this.cool?'soak':'test',2.4*dt);return -2.4;}
      return s.ease?-2:this.test>=0?1.8-load*.6:2;
    }
    // 点火等得越久，高度换来的速度越不够用
    const g=(hard?4.4:SINK)+cap((this.wait-(hard?26:34))*.06,0,3);
    this.lose('glide',g*dt);
    // 俯冲拿高度换速度：越慢捞得越多，但补不满掉的
    const dive=this.blow?g+(hard?1.4:1.8)+6.5*(1-s.ratio):0;
    return s.boost*1.05-g-load*(hard?.16:.11)-(s.surge>0?1:0)+dive;
  }
  pace(){return this.dash?12:2.2;}
  step(dt,protectedFlight=false){
    super.step(dt);
    const s=this.s,g=this.G;
    this.lever();
    if(!this.lit)this.goal=this.arm?'借风点火':this.gated?'松开启动阀':'修复气路';
    if(this.wind>-90){
      const w=this.wind;
      if(w>0){if((this.wind-=dt)<=0){this.wind=-(g.hard?5.4:CALM);this.ends=(this.ends||0)+1;}}
      else if((this.wind+=dt)>=0){this.wind=DIVE;A.squall();g.hud.buzz([20,30,40]);if((this.n1=(this.n1||0)+1)<(g.hard?2:4))g.yell('我压机头了，抓住这阵风！','alert',()=>this.blow&&!this.lit&&!this.ready);}
      else{
        if(w<-1.4&&this.wind>=-1.4)A.whoosh();
        // 最后三秒，一秒一响
        if(w<0&&w>-3&&Math.ceil(-w)!==Math.ceil(-this.wind)&&A.on)A.tn(420+90*(3+Math.floor(w)),.08,.10,'triangle');
      }
    }
    if(!this.lit){
      if(this.arm)this.wait+=dt;
      const load=g.faults.reduce((a,f)=>a+(f.done||f.blind||f.id==='plug'?0:1),0);
      const pull=s.ease?0:.082*(1-.85*this.ice)*(s.heat>RED?.62:1)*(this.gated?this.valve:1)*Math.max(.4,1-.2*load);
      this.cleanIntake=Math.max(0,(this.cleanIntake||0)-dt);
      const air=this.blow?(s.ease?.03:(this.cleanIntake>0?.179:.135)*(1-.8*this.ice)):0;
      // 飞轮刚跨过点火线时还带着惯性，留给换工具和按住点火一次完整手势。
      this.coast=Math.max(0,(this.coast||0)-dt);
      const drag=(s.ease?.055:this.coast>0?.07:.135)*this.spin;
      const previous=this.spin;
      this.spin=cap(this.spin+dt*(pull+air-drag),.05,.96);
      if(previous<LINE&&this.spin>=LINE&&this.arm&&this.blow)this.coast=g.hard?.65:1.55;
      this.ice=cap(this.ice+dt*(s.ease?-.30:protectedFlight?0:(g.hard?.105:.09)));
      // 只管带转不除冰：冰把叶道堵死，风扇当场憋停
      if(this.ice>=1&&!s.ease)this.choke();
    }else{
      this.spin=cap(this.spin+dt*(s.ease?-.03:.14),.6,1);this.ice=cap(this.ice-dt*.4);
      this.flame=Math.min(1,this.flame+dt*1.3);
      if(this.test>=0){
        const live=g.faults.filter(f=>!f.done);this.jobs=live.length;this.burn=live.some(f=>f.fire)?1:0;
        if(this.test<1)this.testTime+=dt;
        this.goal='试推力';
        if(!s.ease)this.fresh=false;
        if(this.test<1){
          if(s.ease)this.test=cap(this.test-(protectedFlight?0:dt*.03));
          else if(!this.cool)this.test=cap(this.test+dt*.125/(1+.6*this.jobs));
        }
        if(this.cool){if(this.cold){this.cool=false;this.fresh=true;A.clink();g.yell('凉下来了。让我试试满油门！','alert',()=>this.test>=0&&!this.cool&&s.ease);}}
        else if(!s.ease&&this.test<1&&s.heat>=.90&&s.heat+this.rest>.97){this.cool=true;g.yell('再这样烧下去，又得熄火！','panic',()=>this.cool&&!s.ease);}
      }
    }
    s.flame=this.flame;
    // 点火口只在够得着线的时候亮出来，掉下去就收回
    if(this.arm&&!this.lit){
      let on=g.faults.find(f=>f.id==='plug'&&!f.dead&&!f.done);
      if(!on&&this.spin>=LINE)on=add(new Ignite());
      else if(on&&this.spin<.54){on.dead=true;clearPlug(g);if(g.cur===on){g.free();g.cur=null;g.go(.39);}}
      if(!this.ready)this.presented=null;
      else this.present(on);
    }
    this.guide=this.recovering?'先除冰，准备重新点火':this.dash?'':this.lit?(this.test<0?'':this.stage[1]):
      !this.arm||this.ready?'':this.want?(s.ease?'点带转，把气送到风扇':'点除冰，疏通进气口'):
      this.blow?'风在吹，转速过白线就点火':s.ease&&this.ice>.06?'冰退到蓝线，再点带转':'保持带转，留心冰层';
  }
  get cold(){return this.s.heat<=Math.max(.30,RED-this.rest);}
  dim(f){return f.id==='plug'&&!this.ready;}
  gain(f){return f.id==='plug'?6:0;}
  choke(){
    this.trips++;this.spin*=.3;this.ice=.72;this.s.hurt(this.G.hard?15:12,'choke');A.burst();this.G.hud.buzz([50,30,50]);
    this.G.body.guest.shards(this.G.fx,V(-4.3,-1.2,1.5),18,2.6);this.G.yell('冰又堵回来了，先除冰！','panic',()=>!this.s.ease&&!this.lit);
  }
  flameout(f){
    if(this.noteT>0)return;
    this.noteT=1.1;this.tries++;this.G.miss++;this.G.combo=0;
    this.spin=Math.max(.05,this.spin-.10);this.s.hurt(this.G.hard?10:7,'early');A.burst();
    this.G.fx.smoke(f.hole(),10,.12);this.G.fx.pop(f.hole(),.8,[3,1.2,.3]);this.G.hud.buzz([40,30,60]);
    this.G.note('转速太低',f.hole(),0);this.G.yell('风扇还太慢，等转速过白线！','panic',()=>!this.ready&&!this.lit);
  }
  light(){
    this.lit=true;this.cleanIntake=0;this.lever();this.arm=false;this.coast=0;this.wait=0;this.flame=.15;this.wind=-99;A.rise();this.G.hud.buzz([20,30,80]);
    this.G.fx.pop(V(1.3,-.1,.9),2.6,[5,2.2,.5]);this.G.fx.fire(V(1.3,-.2,1),14,1.6);this.G.fx.fire(V(5.4,0,.4),10,2);
    this.s.boost+=3;
  }
  // 又断油了：火没了，转速还剩一点
  out(){this.lit=false;this.lever();this.flame=0;this.wind=-CALM;this.spin=Math.min(this.spin,.42);this.ice=Math.max(this.ice,.45);this.s.flame=0;A.burst();}
  fired(){
    this.trips++;
    // 试验里还硬推到冒烟：火又灭了，整套重来
    if(this.lit&&this.test>=0){this.again=true;this.restarts++;this.test=-1;this.out();this.wind=-2;this.arm=true;}
    else{this.spin*=.35;this.ice=cap(this.ice+.2);}
  }
  // 教学：先看气去除冰，再看同一路气去带风扇
  teach(dt){
    const s=this.s,les=this.G.hud.les;
    if(les&&!les.st){this.ice=cap(this.ice-dt*.34);s.heat=Math.max(.42,s.heat-dt*.1);}
  }
  spool(dt){
    const s=this.s;
    if(this.lit&&this.flame>=1&&this.test<0)return;
    // 试验时尾焰和声音跟着负载条一起涨
    const k=1-Math.exp(-dt*4),q=this.test>=0?(s.ease?.3:this.cool?.45:.5+.5*this.test):this.lit?.5+.5*this.spin*this.flame:this.spin;
    s.rpm+=(.06+q*.92-s.rpm)*k;s.core+=(.12+q*1.4-s.core)*k;
    s.flame=this.flame;
  }
  // 俯冲：先微微抬头，再压下去
  roll(){const w=this.wind;return this.lit||w<-1.2?0:w>0?.13*sm(0,.6,w)*sm(DIVE,3,w):-.03*sm(-1.2,-.1,w);}
  show(g,dt,G){
    const s=this.s;g.ice(this.ice*.95,0,[]);
    const u=g.u;u.dark.value=0;u.dir.value=1;
    u.gust.value+=((this.blow?.75:this.eta&&this.eta<1.2?.22:0)-u.gust.value)*Math.min(1,dt*4);
    if(dt<=0||G.over)return;
    // 太热还硬推：喷口呛黑烟，推力上不去
    if(this.test>=0&&this.cool&&!s.ease&&(this.airT=(this.airT||0)-dt)<=0){
      this.airT=.16;G.fx.smoke(V(5.3,.1,.9),2,.03,{vx:rnd(1.2,2.4),s1:rnd(.7,1.2),a:.8});G.fx.fire(V(5.2,0,.8),1,1.3);
    }
    if(this.lit)return;
    // 这一路气正往哪边去，看管口冒的白气：去除冰是从唇口吹出来，去启动机是从点火口旁边漏
    this.airT=(this.airT||0)-dt;if(this.airT>0)return;this.airT=.06;
    if(s.ease){
      G.fx.steam(V(L.fanX-.45,1.75,1.0),1,{vx:.9,vy:-.7,vz:.5,w:0,life:.5,a:.4,s0:.07,s1:.42});
      if(this.ice>.06)g.drips(G.fx,V(L.fanX-.55,-1.9,1.1),.45,2);
    }else G.fx.steam(V(...L.seal),1,{vx:-1.6,vy:.3,vz:.3,w:0,life:.42,a:.34,s0:.05,s1:.3,c:[.95,.7,.42]});
  }
  // 风的钟：一圈收完风就到，修东西、除冰时都在同一个地方
  over(p,G){
    if(this.lit||this.wind<-90)return;
    const b=G.hud.box.solid[2],r=G.h<330?16:19,x=b.r-r-4,y=b.b+r,t=this.eta,w=this.blow,c=w?'#9cf4dc':t<2?'#ffb45a':'#cfe3ea',q=w?this.wind/DIVE:t/(G.hard?5.4:CALM),k=t&&t<3?1+.16*Math.max(0,1-(Math.ceil(t)-t)*4):1,g=p.g;
    p.arc(x,y,r*k);g.fillStyle='rgba(8,24,35,.82)';g.fill();p.gauge(x,y,r*k,q,c);
    g.fillStyle=c;g.textAlign='center';g.textBaseline='middle';
    if(w){
      // 俯冲中：往下压的箭头
      g.beginPath();const d=3*Math.sin(G.now*9);for(const [a,h] of [[-7,-4],[0,4],[7,-4]])g.lineTo(x+a,y+h+d);g.lineCap='round';g.lineJoin='round';g.lineWidth=5;g.strokeStyle=c;g.stroke();
    }else{g.font=`900 ${Math.round(21*k)}px sans-serif`;g.fillText(Math.max(1,Math.ceil(t)),x,y+1);}
    g.font='bold 11px sans-serif';g.textAlign='right';g.lineWidth=3;g.strokeStyle='rgba(6,20,30,.8)';const s=w?'俯冲中':'距来风';g.strokeText(s,x-r-7,y+1);g.fillText(s,x-r-7,y+1);
    g.textAlign='left';g.textBaseline='alphabetic';
  }
  mini(g,ink){
    const s=this.s;ink.wipe(g);
    if(this.test>=0){
      ink.text(g,'推力',6,17);ink.bar(g,40,13,66,this.test,'#9cf4dc');
      ink.text(g,this.stage[0],6,34,this.cool?s.ease?'#8fdcff':'#ff8a72':'#ffcd77');
      if(this.cool)ink.band(g,0,Math.max(.30,RED-this.rest),'#8fdcff');
      // 温度条后面接一段：推到头会烧到哪。绿的够，橙的险，红的推不到头
      const end=s.heat+this.rest,a=36+72*s.heat,b=36+72*Math.min(1.06,end),c=this.cool||end>.97?'#ff6549':end>RED+.03?'#ff9f5a':'#9cf4dc';
      if(b>a+1){g.globalAlpha=.75;ink.bar(g,a,50,b-a,1,c,3);g.globalAlpha=1;ink.tick(g,b,50,5,c);}
      return;
    }
    const x=36,w=72;
    ink.text(g,'转速',6,14);ink.bar(g,x,10,w,this.spin,this.lit||this.ready?'#9cf4dc':this.blow?'#ffcd77':'#8fb2c0');
    ink.tick(g,x+w*LINE,10,7,'#ffffff');
    if(this.lit){ink.text(g,this.dash?'推力够了':'着了！',6,34,'#9cf4dc');return;}
    ink.text(g,'冰',17,25,'#dff5ff',10);ink.bar(g,x,21.5,w,this.ice,this.ice>.6?'#ff9a7c':'#dff5ff',4);ink.tick(g,x+w*.06,21.5,3,'#8fdcff');
    // 三通阀：同一时刻只有一头亮
    g.lineCap='round';g.lineWidth=3;
    const [a,b]=s.ease?['#8fdcff','#35505e']:['#35505e','#ffcd77'];
    g.strokeStyle=a;g.beginPath();g.moveTo(58,33);g.lineTo(48,33);g.stroke();
    g.strokeStyle=b;g.beginPath();g.moveTo(60,33);g.lineTo(70,33);g.stroke();
    ink.disc(g,59,33,3.2,'#e9f3ef');
    ink.text(g,'除冰',43,37,s.ease?'#8fdcff':'#5d7986',11,'right');ink.text(g,'带转',77,37,s.ease?'#5d7986':'#ffcd77',11);
  }
}
function clearPlug(g){g.body.plug.material.emissive.setRGB(0,0,0);}

export function* relight(){
  const r=G.rule,s=G.sim;
  yield .8;
  if(!G.hard&&!G.ui.told.relight){
    G.hud.lesson({text:'点「除冰」，让风扇先通气',done:()=>r.ice<.06,after:'冰清了，点「带转」吹动风扇'});
    yield ()=>!G.hud.les;G.ui.tell('relight');
  }
  r.wind=-CALM;G.yell('得快点，再滑下去可就拉不起来了！','panic');yield 1.2;
  r.gated=true;const valve=new Gate();valve.name='启动阀卡死';add(valve,valve.name);yield clear;r.gated=false;
  yield .7;add(new Lip(),'冰块堵住进气');yield clear;
  yield .25;r.arm=true;r.ends=0;
  G.yell('我来俯冲。白线一过，就靠你点火了！','alert');
  yield .9;add(new Lock(),'气管漏气');
  // 头一阵没顶到线，冰块又卷进来：等风的空当有活干
  yield ()=>r.lit||r.ends>0&&!r.blow;
  if(!r.lit){add(new Lip(),'冰块又堵上了');}
  yield ()=>r.lit;yield clear;

  G.yell('听见没？它又响了！','joy');yield 1.18;
  r.out();G.yell('坏了，油管断了！火又灭了！','panic');A.squall();
  yield .35;add(new Line());yield clear;
  yield .42;add(new Seal(),'启动机过热');yield clear;
  yield .4;r.arm=true;G.yell('油路通了。还能再借一阵风。','alert');
  yield .42;add(new Pump(),'轴承油变黑');
  yield ()=>r.lit;yield clear;

  G.yell('这回没灭。试试它还能不能爬高。','joy');r.warm=true;yield 1.32;
  // 负载试验：一口气推到头才算。没先降温就推，半路准过热
  const begin=()=>{
    r.test=0;r.jobs=r.burn=0;r.warm=r.again=false;r.cool=!r.cold;r.goal='试推力';
    if(r.cool)G.yell('先凉下来，才能一口气推到底。','alert',()=>r.cool);
  };
  begin();
  for(let lock=0,burn=0;r.test<1||G.faults.length||G.cur;){
    yield ()=>r.again||r.lit&&(r.test>.2&&!lock||r.test>.5&&!burn||r.test>=1&&clear());
    if(r.again){r.goal='重新点火';yield ()=>r.lit;r.warm=true;yield 1.4;begin();continue;}
    if(!lock){lock=1;add(new Lock());G.yell('气管在漏气，帮我拧紧！','alert',()=>G.faults.some(f=>f.id==='lock'&&!f.done));}
    else if(!burn&&r.test>.5){burn=1;add(new Burn());G.yell('喷口着了！火快烧到机翼了！','panic',()=>G.faults.some(f=>f.id==='jet'&&!f.done));}
  }
  r.test=-1;r.guide='';r.goal='飞回航线';r.dash=true;s.route=1;s.boost+=5;s.rattle=0;A.rise();G.fx.pop(V(5.4,0,.6),3,[2,3.6,5]);
  G.yell('能爬高了，咱们回航线！','joy');
  yield ()=>s.progress>=1;yield .4;G.win();
}
