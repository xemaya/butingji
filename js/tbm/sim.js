// 四场共用的推进、积水和裂纹。只有玩家能推能停，积水按开局定死的速度往终点走，领先落后都不变。
//   pos    机头走了几环        water  水头走到第几环        goal  全程几环        span  水头几秒到终点
//   halted 停推                gear   推力起来几成：起步一秒，停下零点三秒
//   strain 眼前这一处快裂了几成，满一就裂一道。cracks 三道贯通就塌
// 每场自己的险情在 void.js house.js gate.js liar.js，这里只管算账。
import { clamp } from '../kit.js';
export const PACE=.385; // 全力推进一秒几环，约 2.6 秒一环
export const HEAD=8;   // 开场水头落在后面几环
export class Sim{
  constructor(hard=false,ep=1){
    Object.assign(this,{hard:!!hard,ep,pos:0,goal:20,limit:99,water:-HEAD,span:120,halted:false,gear:1,
      drag:1,feed:1,speed:0,rpm:.9,elapsed:0,haltTime:0,changes:0,lead:HEAD,lowLead:HEAD,
      strain:0,cracks:0,shocks:0,healed:0,cause:'',burst:0,flash:0,
      // 刀盘：light 1 空转，-1 咬硬土。jam 抱死或卡住。flow 出土口掉多少土
      light:0,jam:false,opening:0,flow:1,soil:1,sinceTap:9,safe:false,
      // 地面看见的压力 real，表上的数 gauge。只有第四场用得到
      real:.5,gauge:.5,ended:false,events:[],
      // 楼往哪边歪，正数是右边低
      tilt:0,sag:0,swing:0,load:0,sick:[0,0],ram:0,support:100,low:100});
    this.vent=false;this.breach=false;
  }
  get legs(){return this.ep===2;}
  get park(){return this.halted;}
  get pressure(){return this.gauge;}
  set pressure(v){this.real=this.gauge=v;}
  get progress(){return clamp(this.pos/this.goal);}
  get left(){return Math.max(0,Math.ceil(this.goal-this.pos-.001));}
  // 水头速度整场不变
  get tide(){return (this.goal+HEAD)/this.span;}
  handle(on){if(this.halted===!!on)return;this.halted=!!on;this.changes++;this.sinceTap=this.haltTime=0;}
  crack(why){
    this.cracks++;this.shocks++;this.strain=0;this.cause=why;this.burst=1;this.breach=true;this.events.push('crack');
  }
  // 压力攒着，松了会慢慢退
  press(dt,secs,why){if((this.strain+=dt/secs)>=1)this.crack(why);}
  ease(dt,secs=2.5){this.strain=Math.max(0,this.strain-dt/secs);}
  restore(){
    if(this.healed||this.cracks<=0)return false;
    this.cracks--;this.healed=1;return true;
  }
  step(dt){
    this.elapsed+=dt;this.sinceTap+=dt;if(this.halted)this.haltTime+=dt;
    this.gear=clamp(this.gear+(this.halted?-dt/.3:dt/1));
    const at=Math.floor(this.pos),room=Math.max(0,this.limit-this.pos);
    this.speed=this.jam?0:PACE*this.gear*this.drag*this.feed;
    this.pos=Math.min(this.goal,this.pos+Math.min(room,this.speed*dt));
    if(room<=0)this.speed=0;
    if(Math.floor(this.pos)>at)this.events.push('ring');
    this.water=Math.min(this.goal,this.water+this.tide*dt);
    this.lead=this.pos-this.water;this.lowLead=Math.min(this.lowLead,this.lead);
    this.settle(dt);
  }
  // 演出时也走这一段：刀盘转速、闪光、地面高低，不动水和裂纹
  settle(dt){
    let to=this.halted?.10:.62+.34*this.drag;
    if(this.light>0&&!this.halted)to=1.78;
    if(this.light<0&&!this.halted)to=.40;
    if(this.jam)to=.05;
    this.rpm+=(to-this.rpm)*(1-Math.exp(-dt*(to<this.rpm&&this.halted?8:3.4)));
    const f=this.jam||this.halted?0:this.light>0?.04:this.light<0?1:.62;
    this.flow+=(f-this.flow)*(1-Math.exp(-dt*5));
    this.soil+=((this.light>0?.03:1)-this.soil)*(1-Math.exp(-dt*1.5));
    this.burst=Math.max(0,this.burst-dt*1.2);this.flash=Math.max(0,this.flash-dt*1.2);if(this.burst<=0)this.breach=false;
    this.support=100*(1-clamp((this.cracks+this.strain*.7)/3.3));this.low=Math.min(this.low,this.support);
  }
}
