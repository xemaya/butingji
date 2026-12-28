// 只模拟游戏里的土压平衡。推进把表推向右，排土把表带向左。偏得越多，越钻不动。
// real 是真土压，pressure 是表上看见的数。第四场的表会骗人，两者只有在那时不同。
import { clamp } from '../kit.js';
const SPAN=96;
const smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x);};
export class Sim{
  constructor(hard=false,ep=4){
    this.hard=!!hard;this.ep=ep;this.support=this.low=100;this.real=this.shown=.47;
    this.progress=this.stage=this.boost=this.rate=this.elapsed=0;
    this.danger=this.center=this.shocks=this.good=this.ventTime=this.changes=0;
    this.vent=false;this.rpm=.94;this.speed=0;this.drift=0;
    this.limit=1;this.jam=false;this.burst=0;this.flash=0;
    this.breach=false;this.inspect=false;this.opening=0;this.impact=0;
    // 空洞：light 是刀盘变轻几成（负数是咬着硬岩），eaten 是还差多少塌
    this.light=0;this.park=false;this.eaten=0;this.grace=5;this.falls=0;this.swell=0;
    // 还没判断出前面是空是实：小图和任务条都不许透底。数越大，拖着和判错越伤地面
    this.doubt=0;this.listen=null;
    // 借力：aim 是门栓要的那一段土压
    this.aim=null;this.hush=false;this.rap=0;this.dash=0;
    // 收尾守金格：held 攒够 need 秒才打穿，掉出去就往回退
    this.hold=null;
    // 假表：{off} 偏一截，{lag} 慢几拍
    this.lie=null;this.ended=false;
    // 死因：每次掉稳定度都记在一笔账上，旧账慢慢淡掉。stall 是多久没有进展
    this.why={};this.stall=0;
    // 楼脚：w 是重量在哪，-1 左 1 右。str 是两侧各撑到几成，hurtSide 是两侧各坏几处
    this.w=1;this.str=[.1,.1];this.sick=[0,0];this.test=null;
  }
  get legs(){return this.ep===2;}
  get pressure(){return this.legs?this.ended?.5:this.call:this.lie?this.shown:this.real;}
  set pressure(v){this.real=v;}
  get ratio(){return this.support/100;}
  get left(){return Math.max(0,Math.ceil(SPAN*(1-this.progress)));}
  get safe(){return Math.abs(this.real-.5)<=.2;}
  get edge(){return this.inspect?.585:this.hard?.638:.645;}
  // 表在骗人时，界面上谁都不知道真假：红线够不着，换挡提示也不给，既不泄底也不照假读数催
  get line(){
    if(this.lie||this.hush||this.dash||this.light&&!this.park)return 1.01;
    if(this.aim)return this.vent?1-this.aim[0]:this.aim[1];
    return this.edge;
  }
  // 楼脚那场没有土压，交给 call
  get want(){
    if(this.legs)return undefined;
    if(this.lie||this.dash)return false;
    if(this.hush||this.light<0||this.light&&!this.park)return false;
    const p=this.real;
    if(this.hold)return this.vent?p<=.46:p>=.54;
    if(this.aim)return !this.open&&(this.vent?p<this.aim[0]:p>this.aim[1]);
    // 停着推的时候，挂着排土也泄不过头，不用催人换回去
    if(this.park)return !this.vent&&p>=.655;
    return this.vent?p<=1-this.edge:p>=this.edge;
  }
  get open(){return !this.aim||this.real>=this.aim[0]&&this.real<=this.aim[1];}

  // ---- 楼脚 ----
  get side(){return this.w>.6?1:this.w<-.6?-1:0;} // 重量压在哪侧，正在移就是 0
  bearing(side){return !this.test&&side*this.w>-.6;}
  // 该不该换边：只有压着的那侧坏着，或者撑得快到头
  get call(){
    if(this.test)return this.vent?.5-this.test.pos/2:.5+this.test.pos/2;
    const k=this.side;if(k!==(this.vent?-1:1))return .5; // 正在移，先别催
    const i=k>0?1:0,s=this.str[i];
    if(this.sick[1-i])return s>.82?s:Math.min(s,.6);
    return this.sick[i]?Math.max(.72,s):Math.min(s,.62);
  }
  strain(side,v){const i=side>0?1:0;this.str[i]=clamp(this.str[i]+v);}

  enter(stage,meters){this.stage=stage;this.limit=clamp(meters/SPAN);}
  sprint(sec){this.limit=1;this.dash=SPAN*(1-this.progress)/sec;this.boost=sec;}
  // 塌方挤走了泥浆，钢索卡刀会让压力陡升。冲击用半秒传进表针，玩家可以提前反打。
  strike(target){this.impact=target-this.real;}
  steady(){
    this.support=Math.min(100,this.support+(this.hard?1:this.legs?2:this.ep===1?1.25:2.4));
    this.flash=1;
  }
  handle(on){
    if(this.vent===!!on)return;
    this.vent=!!on;this.changes++;
    if(this.legs)return;
    if(this.hold){this.jerk();return;}
    if(this.light||this.hush||this.aim)return;
    // 靠近刻线换档，可吃到一小段刀盘加速。猛点不会叠加。
    const p=on?this.real:1-this.real;
    if(p>=.614&&p<=.72&&!this.jam&&!this.park&&this.boost<=.05){
      this.boost=1.23;this.good++;
    }
  }
  // 守金格时阀不能乱碰：连着点会来回撞，指针已经在往回走又点反，都把土压往外顶一下
  jerk(){
    const H=this.hold,x=this.real-.5,gap=this.elapsed-H.last;H.last=this.elapsed;
    if(gap<.3){H.slams++;H.held=Math.max(0,H.held-.6);this.impact=(x<0?-1:1)*.17;}
    else if((this.vent?-x:x)>.035){H.slams++;H.held=Math.max(0,H.held-1);this.impact=(x<0?-1:1)*.09;}
    else if(Math.abs(x)>.023){H.catches++;H.engaged=true;}
  }
  // 金格里待不住：两档都推着指针走，越偏跑得越快，岩层还隔一会儿顶一下
  holdDrift(dt){
    const H=this.hold,hard=this.hard,x=this.real-.5,to=this.vent?-1:1;
    if(this.open&&H.engaged){
      H.held=Math.min(H.need,H.held+dt);H.inside+=dt;
      if((H.kick-=dt)<=0){H.kick=1.1+Math.random()*.8;H.kicks++;this.impact+=(Math.random()<.5?-1:1)*(hard?.06:.05);}
      return to*(hard?.15:.13)+x*(hard?.7:.55);
    }
    H.held=Math.max(0,H.held-dt);H.outside+=dt;
    return to*(to*x<0?.24:.13);
  }
  // 判错一格掉多少地面。越往后越重
  get stake(){return (this.hard?16:12)*(.6+.4*this.doubt);}
  // 最近把地面拖垮的是哪件事
  get cause(){return Object.keys(this.why).reduce((a,k)=>this.why[k]>(this.why[a]||0)?k:a,'load');}
  // 一直没进展，地面越掉越快，不让一局不输不赢地耗着。平常修一处用不到这么久
  weary(dt){
    this.stall+=dt;for(const k in this.why)this.why[k]*=Math.exp(-dt/14);
    const late=this.stall-(this.hard?16:22);
    if(late>0)this.hurt(dt*Math.min(6,.16*late),'idle');
  }
  hurt(n,why='load'){this.why[why]=(this.why[why]||0)+n;this.support=clamp(this.support-n,0,100);this.low=Math.min(this.low,this.support);}
  repair(q,bias=0){
    this.support=clamp(this.support+((this.hard?.25:.6)+.29*q)*(this.legs?.5:1),0,100);
    if(!this.legs&&!this.aim)this.real=clamp(this.real-clamp(bias*3.55,-.108,.108));
    this.boost=Math.max(this.boost,.39*q);this.flash=1;
  }
  shock(){this.shocks++;this.burst=1;}
  slide(dt){
    const to=this.vent?-1:1;
    this.w+=clamp(to-this.w,-2.3*dt,2.3*dt);
  }
  fade(dt){
    this.burst=Math.max(0,this.burst-1.16*dt);
    this.flash=Math.max(0,this.flash-1.17*dt);
    this.boost=Math.max(0,this.boost-dt);
  }
  // 两组油缸轮流扛楼。扛着的那侧越扛越累，坏着还扛就累得更快
  legStep(dt){
    const hard=this.hard,T=this.test;let toll=0;
    if(T){
      // 试压：重量总往按下的那边晃，两边轮着扶才停得住
      const to=this.vent?-1:1;
      T.v+=(to*T.push-T.v)*(1-Math.exp(-dt*5));
      T.pos+=(T.v+.16*Math.sin(this.elapsed*2.3))*dt;
      this.w=clamp(T.pos,-1,1)*.8;
      if(Math.abs(T.pos)<.5)T.held+=dt;
      this.str[0]=this.str[1]=clamp(.35+Math.abs(T.pos)*.6);
      if(Math.abs(T.pos)>=1){T.pos=T.v=0;T.held*=.5;T.slips++;this.hurt(hard?9:6,'tilt');this.shock();}
      this.center+=dt;toll=smooth(.5,1,Math.abs(T.pos))*1.2;
    }else{
      this.slide(dt);
      for(let i=0;i<2;i++){
        const on=this.side===(i?1:-1);
        this.str[i]=clamp(this.str[i]+dt*(on?(hard?.05:.045)+(hard?.06:.05)*this.sick[i]:-.24));
        if(this.str[i]>=1){
          this.str[i]=.6;this.hurt(hard?13:8,'jack');this.shock();this.breach=true;
        }
        if(on){toll=this.sick[i]*.7+smooth(.5,1,this.str[i])*1.8;if(this.str[i]<.75)this.center+=dt;else this.danger+=dt;}
      }
    }
    if(this.burst<=0)this.breach=false;
    this.rate=-(hard?.42:.26)-(this.sick[0]+this.sick[1])*(hard?.3:.16)-toll*(hard?1.6:1);
    const sag=dt*toll*(hard?1.6:1);this.hurt(sag,T?'tilt':'jack');this.hurt(-dt*this.rate-sag);
    const go=this.dash||(this.test?0:1.35);
    this.speed=go;this.progress=Math.min(this.limit,this.progress+go*dt/SPAN);
    this.rpm+=(.72-this.rpm)*(1-Math.exp(-dt*4));
  }
  read(dt){
    const L=this.lie;
    if(!L){this.shown=this.real;return;}
    if(L.lag){
      // 慢几拍：表针追的是几秒前的土压
      L.t=(L.t||0)+dt;
      this.shown+=(this.real-this.shown)*(1-Math.exp(-dt/L.lag));
    }else{
      L.now=(L.now||0)+clamp(L.off-(L.now||0),-.5*dt,.5*dt);
      this.shown=clamp(this.real+L.now);
    }
  }
  // 门栓离目标远时加快调压，进金格后阀门收小。错过可以立刻反向拉回来。
  latchSpeed(){
    if(this.open)return this.hard?.042:.044;
    const [a,b]=this.aim,low=this.real<a;
    if(this.vent===low)return .061;
    const gap=low?a-this.real:this.real-b;
    return .125+.165*smooth(0,.16,gap);
  }
  step(dt,load=0,bias=0){
    this.elapsed+=dt;
    if(this.vent)this.ventTime+=dt;
    if(this.legs){this.legStep(dt);this.fade(dt);return;}
    const hard=this.hard,stage=this.stage;
    const hollow=this.light>0&&!this.park;
    const change=stage>=4?.046:stage>=2?.041:.033;
    const speed=this.inspect?.072:this.aim?this.latchSpeed():this.ep===3?.076:this.park?.14:change+(hard?.009:0);
    let d=(this.vent?-speed:this.park?this.swell:speed)+(this.aim?bias*.3:bias);
    // 停着推时，排土阀只泄多出来的那点；停了刀，土压自己慢慢回中
    if(this.park&&this.vent&&this.real<.45)d=0;
    // 出口前第一次验表，换对档后排土/补压马上见效，清油缸时不必等表慢慢爬。
    if(this.ep===4&&stage===1&&!this.dash){
      d=(this.vent?-1:1)*((this.vent?this.real>.5:this.real<.5)?.189:.021);
    }
    if(this.hush||this.light<0)d=(.5-this.real)*.3;
    // 前面是空的，推多少漏多少。换挡救不了，只有停推
    if(hollow)d=(.1-this.real)*.55;
    // 没听出来之前，表针在空处和实处走得一模一样，只有刀盘自己会说
    if(this.doubt)d=(.5-this.real)*.3;
    this.drift=this.hold?this.holdDrift(dt):this.aim||this.ep===4&&stage===1?d:clamp(d,-.17,this.park?.16:.105);
    const wave=this.impact*(1-Math.exp(-7*dt));
    this.impact-=wave;
    this.real=clamp(this.real+this.drift*dt+wave);
    if(hollow&&(this.eaten+=dt/this.grace)>=1){
      this.eaten=.25;this.falls++;this.hurt(this.doubt?this.stake:hard?14:9,'void');this.doubt=0;this.shock();this.breach=true;
    }
    this.read(dt);
    const err=Math.abs(this.real-.5);
    const listening=this.listen!=null&&this.listen<1;
    const risk=listening||this.dash?0:(this.lie?(hard?1.91:2.28):1)*smooth(.19,.45,err)*(this.aim&&this.open?.25:this.park?.4:1);
    if(err<=.20||this.aim&&this.open)this.center+=dt;
    else this.danger+=dt;
    if(!this.dash&&err>(this.aim?.46:.415)&&!this.breach&&!hollow){this.shock();this.breach=true;}
    if(err<.25)this.breach=false;
    this.fade(dt);
    const calm=this.hush||this.park?.5:this.ep===3&&this.aim&&hard?.75:1;
    const strain=this.ep===4?(hard?.415:.391):this.ep===1?(hard?.386:.313):(hard?.322:.222);
    this.rate=-calm*(strain+(hard?.415:.197)*load)-(hard?3.86:2.02)*risk;
    if(listening||this.dash)this.rate=0;
    else if(this.doubt)this.rate-=this.doubt*(hard?1.5:1.1);
    const slip=dt*(hard?3.86:2.02)*risk,side=hollow||this.light>0?'void':this.lie?this.real>.5?'liehigh':'lielow':this.real>.5?'high':'low';
    this.hurt(slip,side);this.hurt(-dt*this.rate-slip);
    // 岩层按段推进。快顶到坏点时吃刀量随可用行程变浅，解开最后的障碍才可能贯穿。
    const remain=Math.max(0,(this.limit-this.progress)*SPAN);
    const feed=this.limit<1?clamp(remain/10):1;
    const locked=this.jam||this.park||this.hush||remain<=0;
    const run=(1-smooth(.14,.38,err))*(this.vent?.79:1)/(1+.24*load);
    // 第三场机头已经顶在避难舱外，路程只跟着门栓走
    this.speed=locked?0:feed*(this.boost>0?1.22:1)*(this.ep===3?2.4:run*(stage===6?2.1:this.ep===1?2.5:1.6));
    // 收尾那一冲，剩多远都在几秒里走完
    if(this.dash)this.speed=this.dash;
    // 守得住才往前钻，掉出金格刀盘就停在原地
    if(this.hold)this.speed=this.hold.engaged&&this.open&&remain>0?1.15:0;
    this.progress=Math.min(this.limit,this.progress+this.speed*dt/SPAN);
    // 泥少刀盘就空转，泥多就闷住。表坏了，听转速也分得出高低
    let target=(.51+.61*run*(.65+.35*feed))*(this.boost>0?1.22:1)+clamp((.5-this.real)*1.5,-.35,.5);
    if(this.jam)target=.23;
    if(this.park)target=.3;
    if(this.hush)target=.04;
    if(hollow)target=1.75;
    if(this.light<0&&!this.park)target=.42;
    this.rpm+=(target-this.rpm)*(1-Math.exp(-dt*4));
  }
}
