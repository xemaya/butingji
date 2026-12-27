// 这是一场虚构检修。横向余速是唯一生命值，温度改变可用推力和叶片的经过间隔。
// rpm、core 都是镜头里看得清的每秒圈数。显示相位与敲击判定读取同一根轴。
export const START=120, RED=.77, BLUE=.47;
export const cap=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
export class Sim {
  constructor(hard=false) {
    this.hard=hard;this.v=this.low=START;this.rate=0;this.heat=.52;this.rpm=.91;this.core=1.27;
    this.stage=0;this.since=0;this.elapsed=0;this.progress=0;this.route=0;
    this.ease=false;this.boost=0;this.gust=0;this.surge=0;this.surges=0;
    this.recover=0;this.cuts=0;this.offTime=0;this.risk=0;this.rattle=0;this.index=false;this.breakout=false;this.flame=1;
  }
  enter(n) {
    this.stage=n;this.since=0;
    if(n===2){this.gust=2.2;this.rattle=.81;}
    if(n===3){this.gust=3.8;this.heat=Math.max(.65,this.heat);}
    if(n===4){this.gust=4.1;this.heat=Math.max(.72,this.heat);}
    if(n===5){this.rattle=1;this.gust=2.8;}
    if(n===6)this.index=true;
  }
  get ratio(){return this.v/START;}
  // 红线先响，仍不减速才逐步掉推力。到上限才喘振。
  get loss(){return cap((this.heat-.80)*9);}
  // 什么时候该换挡由这一场的规则说。
  get want(){return !!this.rule?.want;}
  handle(on){
    if(on&&!this.ease)this.cuts++;
    if(!on&&this.ease){
      this.boost=Math.min(8,this.boost+this.recover);this.recover=0;
    }
    this.ease=on;
  }
  hurt(x,who){
    if(who)this.rule.lose(who,x);
    this.v=cap(this.v-x,0,START);this.low=Math.min(this.low,this.v);}
  repair(q,cooling=0){
    // 一次修复的回升通过推力传到仪表，不直接跳表。
    this.boost=Math.min(8,this.boost+[0,.42,1.14,1.85,2.43][q]);
    this.heat=cap(this.heat-cooling,.26,1);
  }
  burst(){
    this.surges++;this.surge=2.2;this.heat=.57;this.boost=0;
    this.hurt(this.hard?30:25,'hot');
  }
  spool(dt,load=0){
    const shake=this.rattle*.11*Math.sin(this.elapsed*9.8);
    const fan=(this.ease?(this.index?.54:.586):this.breakout?1.19:.955)-load*.019;
    const axis=(this.ease?.93:this.breakout?1.73:1.41)+shake-load*.017;
    this.rpm+=(cap(fan-.154*this.surge-.088*this.loss+shake*.26,.35,1.2)-this.rpm)*(1-Math.exp(-dt*2.7));
    this.core+=(cap(axis-.272*this.surge,.41,1.79)-this.core)*(1-Math.exp(-dt*1.5));
  }
  step(dt,load,fire=0,route=this.route){
    this.elapsed+=dt;this.since+=dt;
    this.surge=Math.max(0,this.surge-dt);
    // 减速越久，再次推上时越有力。反复空点不会累积额外推力。
    if(this.ease){this.offTime+=dt;this.recover=Math.min(1.87,this.recover+.33*dt);}
    const k=this.hard?1.11:1;
    const heating=this.rule.heating(this.ease?-.062+.004*fire:(.014+.0028*load+.006*fire)*k,load,fire);
    this.heat=cap(this.heat+dt*heating,.22,1);
    if(this.heat>=RED)this.risk+=dt;
    if(this.heat>=1){this.burst();this.rule.fired();}
    this.spool(dt,load);this.rule.spool?.(dt);
    const adverse=this.hard?1.84:1.055;
    const damaged=Math.min(5.4,load)*.248+fire*.118+this.rattle*.116;
    const push=this.ease?-(this.index?.66:1.34):this.breakout?7.52:.17;
    const gust=+(this.gust>0)*1.68;
    this.gust=Math.max(0,this.gust-dt);
    this.rate=this.rule.rate(push+this.boost*1.37-(damaged+gust+this.surge*.69+this.loss)*adverse,load,dt)-this.rule.overdue;
    this.rule.tally(dt,{slow:push<0?-push:0,fault:(Math.min(5.4,load)*.248+fire*.118)*adverse+this.rule.overdue,hot:(this.surge*.69+this.loss)*adverse});
    this.boost*=Math.exp(-dt*1.36);
    this.v=cap(this.v+this.rate*dt,0,START);this.low=Math.min(this.low,this.v);
    // 航程受实际修复进度约束。等待或重复咬合不能靠计时冲出去。
    this.route=Math.max(this.route,route);
    if(!this.breakout||!this.ease)this.progress=Math.min(this.route,this.progress+dt*(this.breakout?.044:(.009+.008*this.ratio)*this.rule.pace()));
  }
}
