// 一架只剩一台发动机的救援机。v 是机腹到山脊的余量，0 就是撞上；heat 是温度；km 是还要飞多远。
// 加速拿温度换高度，减速拿高度换凉快。数都是试调出来的，不是真飞机的数。
export const TOP=100, RED=.80, BURST=.13, FAST=.32, SLOW=.14;
export const cap=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
// 一处坏：[少几成爬升, 红区提前多少]。没列出来的不拖累飞机。
export const EFF={lock:[.70,.04],lip:[.30,.12],oil:[.25,.10],jet:[.45,.05],seal:[.10,.12],gate:[.40,.06],
  duct:[.65,.06],line:[.70,.08],net:[.40,.10],crust:[1,.10]};
export class Sim {
  constructor(hard=false){
    this.hard=hard;this.v=this.low=60;this.heat=.45;this.km=this.total=16;
    this.rpm=.91;this.core=1.27;this.elapsed=0;this.rate=this.shown=0;this.line=RED;this.lift=0;
    this.ease=false;this.surge=0;this.surges=0;this.over=0;this.thump=0;this.offTime=0;this.cuts=0;
    this.rattle=0;this.index=false;this.breakout=false;this.flame=1;this.half=1;this.speed=FAST;this.log=[];
  }
  get ratio(){return this.v/TOP;}
  get progress(){return cap(1-this.km/this.total);}
  // 声音和抖动用：进红区多深
  get loss(){return cap((this.heat-this.line)*6);}
  handle(on){if(on&&!this.ease)this.cuts++;this.ease=on;}
  // 每一段高度是怎么丢的。连着的同一件事并成一段，输了回看，赢了点评都读它。
  lose(who,x){
    if(x<=0)return;
    let e=this.log[this.log.length-1];
    if(!e||e.who!==who||this.elapsed-e.b>1.2)this.log.push(e={who,a:this.elapsed,b:this.elapsed,x:0});
    e.b=this.elapsed;e.x+=x;
  }
  hurt(x,who){
    x=Math.min(x,this.v);this.lose(who,x);
    this.v=cap(this.v-x,0,TOP);this.low=Math.min(this.low,this.v);
  }
  // 修得准，那一处当场凉下来一截。不送高度，也不送路程。
  repair(q){this.heat=cap(this.heat-[0,0,.02,.05,.08][q],.2,1);}
  burst(){
    this.surges++;this.surge=2.5;this.over=0;this.heat=Math.min(.60,this.line-.05);
  }
  spool(dt){
    const r=this.rule,to=r.spin?.()??(this.ease?.60:.96-.10*this.lift);
    this.rpm+=(cap(to-.4*Math.min(1,this.surge),.04,1.2)-this.rpm)*(1-Math.exp(-dt*2.7));
    r?.spool?.(dt);
    this.core+=(cap(to*1.45-.3*Math.min(1,this.surge),.08,1.79)-this.core)*(1-Math.exp(-dt*1.6));
  }
  // still：应急针打进去的五秒，高度不掉，也不往前赶路
  step(dt,still=false){
    this.elapsed+=dt;this.surge=Math.max(0,this.surge-dt);if(this.ease)this.offTime+=dt;
    const r=this.rule,k=this.hard?1.12:1,{lift,band}=r.damage();
    this.lift=lift;this.line+=(Math.max(.56,RED-band)-this.line)*(1-Math.exp(-dt*7));
    this.heat=cap(this.heat+dt*r.heating(this.ease?-.07:.04*k,still),.18,1);
    // 先闷响两声，还有大约三秒可以收
    this.thump=0;
    if(this.heat>this.line&&!r.cold){const n=Math.floor(this.over/.85);this.over+=dt;if(this.over-dt<=0||Math.floor(this.over/.85)>n)this.thump=1;}
    else this.over=0;
    if(this.heat>=this.line+BURST&&!r.cold){if(still)this.heat=this.line+BURST-.001;else{this.burst();r.fired();}}
    this.spool(dt);
    const c=r.climb(),down=Object.entries(c).filter(a=>a[1]<0);
    let rate=Object.values(c).reduce((a,b)=>a+b,0);
    if(rate<0)rate*=k;
    if(still)rate=Math.max(0,rate);
    this.rate=rate;this.shown+=(rate-this.shown)*(1-Math.exp(-dt*5));
    this.v=cap(this.v+rate*dt,0,TOP);this.low=Math.min(this.low,this.v);
    if(rate<0&&down.length)this.lose(down.reduce((a,b)=>b[1]<a[1]?b:a)[0],-rate*dt);
    this.speed=r.pace(this.surge>0?SLOW:this.ease?SLOW:.17+(FAST-.17)*(1-Math.min(1,lift)));
    if(!still)this.km=Math.max(0,this.km-this.speed*dt);
  }
}
