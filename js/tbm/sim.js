// 只模拟游戏里的土压平衡。推进把表推向右，排土把表带向左。偏得越多，越钻不动。
const SPAN=96;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x);};
export class Sim{
  constructor(hard=false){
    this.hard=!!hard;this.support=this.low=100;this.pressure=.47;
    this.progress=this.stage=this.boost=this.rate=this.elapsed=0;
    this.danger=this.center=this.shocks=this.good=this.ventTime=this.changes=0;
    this.vent=false;this.rpm=.94;this.speed=0;this.drift=0;
    this.limit=1;this.jam=false;this.burst=0;this.flash=0;
    this.breach=false;this.inspect=false;this.opening=0;this.impact=0;
  }
  get ratio(){return this.support/100;}
  get left(){return Math.max(0,Math.ceil(SPAN*(1-this.progress)));}
  get safe(){return Math.abs(this.pressure-.5)<=.2;}
  get line(){return this.inspect?.585:this.hard?.638:.645;}
  get want(){return this.vent?this.pressure<=1-this.line:this.pressure>=this.line;}
  enter(stage,meters){this.stage=stage;this.limit=clamp(meters/SPAN);}
  // 塌方挤走了泥浆，钢索卡刀会让压力陡升。冲击用半秒传进表针，玩家可以提前反打。
  strike(target){this.impact=target-this.pressure;}
  centered(){
    // 对准检修窗才算卸下刀梁的载荷。指针走过中线时，支撑立刻回升。
    this.inspect=false;
    this.support=Math.min(100,this.support+(this.hard?1:3.2));
    this.flash=1;
  }
  handle(on){
    if(this.vent===!!on)return;
    this.vent=!!on;this.changes++;
    // 靠近刻线换档，可吃到一小段刀盘加速。猛点不会叠加。
    const p=on?this.pressure:1-this.pressure;
    if(p>=.614&&p<=.72&&!this.jam&&this.boost<=.05){
      this.boost=1.23;this.good++;
    }
  }
  hurt(n){this.support=clamp(this.support-n,0,100);this.low=Math.min(this.low,this.support);}
  repair(q,bias=0){
    this.support=clamp(this.support+(this.hard?.25:.6)+.29*q,0,100);
    const dp=clamp(bias*3.55,-.108,.108);
    this.pressure=clamp(this.pressure-dp);
    this.boost=Math.max(this.boost,.39*q);this.flash=1;
  }
  step(dt,load=0,bias=0){
    this.elapsed+=dt;
    if(this.vent)this.ventTime+=dt;
    const hard=this.hard,stage=this.stage;
    const change=stage>=4?.046:stage>=2?.041:.033;
    const speed=this.inspect?.072:change+(hard?.009:0);
    this.drift=clamp((this.vent?-speed:speed)+bias,-.095,.095);
    const wave=this.impact*(1-Math.exp(-7*dt));
    this.impact-=wave;
    this.pressure=clamp(this.pressure+this.drift*dt+wave);
    const err=Math.abs(this.pressure-.5);
    const risk=smooth(.19,.45,err);
    if(err<=.20)this.center+=dt;
    else this.danger+=dt;
    if(err>.415&&!this.breach){this.shocks++;this.burst=1;this.breach=true;}
    if(err<.25)this.breach=false;
    this.burst=Math.max(0,this.burst-1.16*dt);
    this.flash=Math.max(0,this.flash-1.17*dt);
    this.rate=-(hard?.322:.222)-(hard?.415:.197)*load-(hard?3.86:2.02)*risk;
    this.hurt(-dt*this.rate);
    this.boost=Math.max(0,this.boost-dt);
    // 岩层按段推进。快顶到坏点时吃刀量随可用行程变浅，解开最后的障碍才可能贯穿。
    const remain=Math.max(0,(this.limit-this.progress)*SPAN);
    const feed=this.limit<1?clamp(remain/10):1;
    const locked=this.jam||remain<=0;
    const run=(1-smooth(.14,.38,err))*(this.vent?.79:1)/(1+.24*load);
    this.speed=locked?0:feed*(this.boost>0?1.22:1)*run*(stage===6?1.59:1.03);
    this.progress=Math.min(this.limit,this.progress+this.speed*dt/SPAN);
    const target=this.jam?.23:(.51+.61*run*(.65+.35*feed))*(this.boost>0?1.22:1);
    this.rpm+=(target-this.rpm)*(1-Math.exp(-dt*4));
  }
}
