// 第三场 一路气两头抢。加速＝气给启动机带转，减速＝气给除冰和冷却。借俯冲的迎面风冲到点火线，再点火。
import { S as A } from './audio.js';
import { G } from './game.js';
import { L } from './layout.js';
import { Rule, RED, cap, clear, add } from './rule.js';
import { V, sm } from '../kit.js';
import { Lock, Lip, Seal, Gate, Line, Burn, Pump, Ignite } from './faults.js';
export const LINE=.70, HOLD=.66;

export class Relight extends Rule {
  constructor(G,s){
    super(G,s);
    // spin 风扇转速，ice 导流叶上的冰，wind 俯冲风的进度（负的是还有几秒）
    Object.assign(this,{spin:.08,ice:.62,lit:false,flame:0,wind:-99,want1:false,test:-1,testTime:0,restarts:0,wait:0,tries:0,trips:0,valve:.45,cool:false,
      goal:'重新点火',tip:'赶在风前除冰',burst:'启动机烧跳了！先冷却！'});
    s.heat=.60;s.flame=0;s.rpm=.2;s.core=.45;
  }
  // 负载试验只有两段：先凉到位，再一口气推满
  get part(){return this.test>=0?this.test:undefined;}
  get mastery(){
    const tip=this.restarts?'试推力时别过热熄火':this.testTime>17?'试推力争取 17 秒内完成':'';
    return {tip,label:'试推力 '+this.testTime.toFixed(1)+' 秒'};
  }
  get recovering(){return this.again && !this.lit && this.s.surge>.45;}
  get blow(){return this.wind>0;}
  get ready(){return !this.lit&&this.spin>=HOLD;}
  turn(){
    const s=this.s;
    if(this.recovering){this.tag='除冰';return !s.ease;}
    if(this.lit){
      if(this.test>=0){this.tag=this.cool?'先降温':'推满';return this.cool?!s.ease:s.ease;}
      this.tag=s.ease?'够凉了':'太热';
      return s.ease?s.heat<=.5:s.heat>=RED;
    }
    this.tag=s.ease?(this.blow?'迎面风，带转':'冰清了，带转'):s.heat>=RED?'启动机烫':'冰堵住了，除冰';
    // 除冰要赶在风前面：风一到就把气全给启动机
    if(s.ease)return this.ice<.06&&s.heat<.66&&(!this.arm||this.blow||this.wind>-2.2)||this.blow&&this.ice<.3;
    if(this.ready&&this.arm)return s.heat>=.95||this.ice>.9;
    if(this.blow&&this.spin>.5)return s.heat>=.95||this.ice>.82;
    return s.heat>=RED||this.ice>(this.arm&&this.wind>-1.5?.7:.5);
  }
  heating(d,load,fire){
    const k=this.G.hard?1.14:1,s=this.s;
    if(this.lit)return s.ease?-.085:(this.test>=0?.054+.012*fire:.012)*k;
    return s.ease?-.07:.026*k;
  }
  rate(r,load,dt){
    const s=this.s,hard=this.G.hard;
    if(this.lit){
      // 该推不推、该凉不凉，速度都在往下掉
      if(this.test>=0&&s.ease!==this.cool){this.lose('test',2.4*dt);return -2.4;}
      return s.ease?-1:this.test>=0?1.6-load*.5:3.2;
    }
    // 点火等得越久，高度换来的速度越不够用
    const g=(hard?1.05:.78)+cap((this.wait-(hard?26:34))*.06,0,3);
    this.lose('glide',g*dt);
    return s.boost*1.05-g-load*(hard?.16:.11)-(s.surge>0?1:0)+(this.blow?1.1:0);
  }
  pace(){return this.dash?12:2.2;}
  step(dt){
    super.step(dt);
    const s=this.s,g=this.G;
    if(this.wind>-90){
      const w=this.wind;
      if(w>0){if((this.wind-=dt)<=0)this.wind=-(g.hard?6.4:5.6);}
      else if((this.wind+=dt)>=0){this.wind=3.6;A.squall();if(!g.hard||this.n1!==1){this.n1=1;g.yell('俯冲！迎面风来了！','alert');}}
      else if(w<-1.4&&this.wind>=-1.4)A.whoosh();
    }
    if(!this.lit){
      if(this.arm)this.wait+=dt;
      const load=g.faults.reduce((a,f)=>a+(f.done||f.blind||f.id==='plug'?0:1),0);
      const pull=s.ease?0:.082*(1-.85*this.ice)*(s.heat>RED?.62:1)*(this.gated?this.valve:1)*Math.max(.4,1-.2*load);
      const air=this.blow?(s.ease?.03:.135*(1-.8*this.ice)):0;
      const drag=(s.ease?.055:.135)*this.spin;
      this.spin=cap(this.spin+dt*(pull+air-drag),.05,.96);
      this.ice=cap(this.ice+dt*(s.ease?-.30:(g.hard?.105:.09)));
      // 只管带转不除冰：冰把叶道堵死，风扇当场憋停
      if(this.ice>=1&&!s.ease)this.choke();
    }else{
      this.spin=cap(this.spin+dt*(s.ease?-.03:.14),.6,1);this.ice=cap(this.ice-dt*.4);
      this.flame=Math.min(1,this.flame+dt*1.3);
      if(this.test>=0){
        if(this.test<1)this.testTime+=dt;
        this.goal='试推力 '+Math.ceil(this.testTime)+'秒';
        const load=g.faults.reduce((a,f)=>a+(f.done?0:1),0);
        if(this.cool){if(s.heat<=.42){this.cool=false;A.clink();g.yell('够凉了！加速，推满撑住！','alert');}}
        else if(!s.ease){
          this.test=cap(this.test+dt*.125/(1+.6*load));
          if(s.heat>=.90&&this.test<.92){this.cool=true;g.yell('太热了，先减速降温！','panic');}
        }
      }
    }
    s.flame=this.flame;
    // 点火口只在够得着线的时候亮出来，掉下去就收回
    if(this.arm&&!this.lit){
      const on=g.faults.find(f=>f.id==='plug');
      if(!on&&this.spin>LINE-.035)add(new Ignite());
      else if(on&&this.spin<.54&&!on.done){on.dead=true;clearPlug(g);if(g.cur===on){g.free();g.cur=null;g.go(.39);}}
    }
    this.guide=this.recovering?'先除冰，再借风点火':this.dash?'':this.lit?(this.test<0?'':this.cool?(s.ease?'正在降温，等到 40%':'先减速，把温度降下来'):s.ease?'点加速，推满':'推满，撑住'):this.arm&&!this.want?(s.ease?'气在除冰、冷却…':this.blow?'迎面风！顶到白线':'等俯冲风，还有 '+Math.max(1,Math.ceil(-this.wind))+' 秒'):'';
  }
  dim(f){return f.id==='plug'&&!this.ready;}
  gain(f){return f.id==='plug'?6:0;}
  choke(){
    this.trips++;this.spin*=.3;this.ice=.72;this.s.hurt(this.G.hard?15:12,'choke');A.burst();this.G.hud.buzz([50,30,50]);
    this.G.body.guest.shards(this.G.fx,V(-4.3,-1.2,1.5),18,2.6);this.G.yell('冰堵死了！点减速，先除冰！','panic');
  }
  flameout(f){
    if(this.noteT>0)return;
    this.noteT=1.1;this.tries++;this.G.miss++;this.G.combo=0;
    this.spin=Math.max(.05,this.spin-.10);this.s.hurt(this.G.hard?10:7,'early');A.burst();
    this.G.fx.smoke(f.hole(),10,.12);this.G.fx.pop(f.hole(),.8,[3,1.2,.3]);this.G.hud.buzz([40,30,60]);
    this.G.note('转速不够，吹灭了',f.hole(),0);this.G.yell('点早了！等风扇到白线！','panic');
  }
  light(){
    this.lit=true;this.arm=false;this.wait=0;this.flame=.15;this.wind=-99;A.rise();this.G.hud.buzz([20,30,80]);
    this.G.fx.pop(V(1.3,-.1,.9),2.6,[5,2.2,.5]);this.G.fx.fire(V(1.3,-.2,1),14,1.6);this.G.fx.fire(V(5.4,0,.4),10,2);
    this.s.boost+=3;
  }
  // 又断油了：火没了，转速还剩一点
  out(){this.lit=false;this.flame=0;this.spin=Math.min(this.spin,.42);this.ice=Math.max(this.ice,.45);this.s.flame=0;A.burst();}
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
    const k=1-Math.exp(-dt*4),q=this.lit?.5+.5*this.spin*this.flame:this.spin;
    s.rpm+=(.06+q*.92-s.rpm)*k;s.core+=(.12+q*1.4-s.core)*k;
    s.flame=this.flame;
  }
  roll(){const w=this.wind;return w>0?.06*sm(0,.5,w)*sm(3.6,3,w):0;}
  show(g,dt,G){
    const s=this.s;g.ice(this.ice*.95,0,[]);
    const u=g.u;u.dark.value=0;u.dir.value=1;
    u.gust.value+=((this.blow?.75:0)-u.gust.value)*Math.min(1,dt*4);
    if(dt<=0||G.over||this.lit)return;
    // 这一路气正往哪边去，看管口冒的白气：去除冰是从唇口吹出来，去启动机是从点火口旁边漏
    this.airT=(this.airT||0)-dt;if(this.airT>0)return;this.airT=.06;
    if(s.ease){
      G.fx.steam(V(L.fanX-.45,1.75,1.0),1,{vx:.9,vy:-.7,vz:.5,w:0,life:.5,a:.4,s0:.07,s1:.42});
      if(this.ice>.06)g.drips(G.fx,V(L.fanX-.55,-1.9,1.1),.45,2);
    }else G.fx.steam(V(...L.seal),1,{vx:-1.6,vy:.3,vz:.3,w:0,life:.42,a:.34,s0:.05,s1:.3,c:[.95,.7,.42]});
  }
  mini(g,ink){
    const s=this.s;ink.wipe(g);
    if(this.test>=0){
      ink.text(g,'负载',6,17);ink.bar(g,40,13,66,this.test,'#9cf4dc');
      ink.text(g,this.cool?'先降温':'推满，撑住',6,34,this.cool?'#8fdcff':'#ffcd77');
      if(this.cool)ink.band(g,0,.42,'#5fb4e6');return;
    }
    const x=36,w=72;
    ink.text(g,'转速',6,14);ink.bar(g,x,10,w,this.spin,this.lit||this.ready?'#9cf4dc':this.blow?'#ffcd77':'#8fb2c0');
    ink.tick(g,x+w*LINE,10,7,'#ffffff');
    if(this.lit){ink.text(g,'着了！',6,34,'#9cf4dc');return;}
    ink.text(g,'冰',17,25,'#dff5ff',10);ink.bar(g,x,21.5,w,this.ice,this.ice>.6?'#ff9a7c':'#dff5ff',4);
    // 三通阀：同一时刻只有一头亮
    g.lineCap='round';g.lineWidth=3;
    const [a,b]=s.ease?['#8fdcff','#35505e']:['#35505e','#ffcd77'];
    g.strokeStyle=a;g.beginPath();g.moveTo(58,33);g.lineTo(48,33);g.stroke();
    g.strokeStyle=b;g.beginPath();g.moveTo(60,33);g.lineTo(70,33);g.stroke();
    ink.disc(g,59,33,3.2,'#e9f3ef');
    ink.text(g,'除冰冷却',45,37,s.ease?'#8fdcff':'#5d7986',9,'right');ink.text(g,'启动机',74,37,s.ease?'#5d7986':'#ffcd77',9.5);
  }
}
function clearPlug(g){g.body.plug.material.emissive.setRGB(0,0,0);}

export function* relight(){
  const r=G.rule,s=G.sim;
  yield .8;
  if(!G.hard&&!G.ui.told.relight){
    G.hud.lesson({text:'只剩一路气。点「减速」，先去除冰',done:()=>r.ice<.06,after:'冰清了。点「加速」，气去启动机'});
    yield ()=>!G.hud.les;G.ui.tell('relight');
  }
  G.yell('两头只能顾一头！','alert');yield 1.2;
  r.gated=true;add(new Gate(),'启动阀卡死');yield clear;r.gated=false;
  yield .7;add(new Lip(),'冰块堵住进气');yield clear;
  yield .5;r.wind=-2.6;r.arm=true;
  G.yell('我压机头，借风吹转它！','alert');
  yield .9;add(new Lock(),'气管漏气');
  yield ()=>r.lit;yield clear;

  G.yell('着了！','joy');yield 1.8;
  r.out();G.yell('油管断了，又灭了！','panic');A.squall();
  yield 1.2;add(new Line());yield clear;
  yield .7;add(new Seal(),'启动机发烫');yield 1;yield clear;
  yield .4;r.wind=-1.4;r.arm=true;G.yell('再来一次！先除冰，再借风！','alert');
  yield .9;add(new Pump(),'轴承缺油');
  yield ()=>r.lit;yield clear;

  G.yell('着了！别急，还要试推力！','joy');yield 1.9;
  // 负载试验：一口气推到头才算。没先降温就推，半路准过热
  s.heat=Math.max(s.heat,.70);
  const begin=()=>{r.test=0;r.cool=true;r.again=false;r.goal='推力试验';G.yell('试推力！先减速降温，17 秒内冲 S！','alert');};
  begin();
  for(let lock=0,burn=0;r.test<1||G.faults.length||G.cur;){
    yield ()=>r.again||r.lit&&(r.test>.2&&!lock||r.test>.5&&!burn||r.test>=1&&clear());
    if(r.again){r.goal='重新点火';yield ()=>r.lit;yield 1.4;begin();continue;}
    if(!lock){lock=1;add(new Lock());}
    else if(!burn&&r.test>.5){burn=1;add(new Burn());G.yell('喷口起火！灭掉，接着推！','panic');}
  }
  r.test=-1;r.guide='';r.goal='飞回航线';r.dash=true;s.route=1;s.boost+=5;s.rattle=0;A.rise();
  G.yell('撑住了！发动机活了！','joy');
  yield ()=>s.progress>=1;yield .4;G.win();
}
