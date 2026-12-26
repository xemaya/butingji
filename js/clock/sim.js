// 礁带压迫来自航向误差。只用输入与累计时间，不依赖 Three 或浏览器。
export const START = 488;
export const WARN = .68;
const limit = (x, a=-1, b=1) => Math.max(a,Math.min(b,x));

export class Sim {
  constructor(hard=false) {
    this.hard=hard; this.v=START; this.low=START; this.rate=0; this.clock=0; this.delta=.16;
    this.turn=0; this.heading=0; this.trim=0; this.wave=0; this.anchor=0;
    this.pressed=false; this.lock=0; this.rebound=0; this.panic=0;
    this.good=0; this.misses=0; this.steers=0;this.correct=0; this.rescued=0; this.shelf=0; this.gate=0; this.approach=0; this.scuffs=0; this.rub=0; this.lastMiss=-9; this.rattle=false;
  }
  get err() { return Math.abs(this.delta); }
  get pace() { return (1+this.delta*.185)*(this.hard?1.095:1); }
  get over() { return this.pressed && this.lock>2.35; }
  get assisted() { return this.pressed && !this.over || this.trim>.15; }
  waveHit(k) { this.delta=limit(this.delta+k);this.wave=1; }
  // 稳舵是给船一个相反的偏角。越过正中再按就会向反面偏。
  helm(on) {
    if(this.pressed===!!on)return;
    if(on) {
      this.anchor=Math.sign(this.delta)||1;
      this.heading=this.err;
      this.steers++;
      this.lock=0;
    } else if(this.heading>.38&&this.lock>.28&&this.lock<2.35&&this.err<.22){
      this.trim=3.2;
      if(this.heading>.61) { this.correct++; this.recover(8); }
    }
    this.pressed=!!on;
  }
  // 进入内礁：同一条外航道，到了内侧只剩正中的一条缝。
  // 收窄外侧的水面，不把靠近礁石的船瞬间推上礁。
  narrows() { this.approach=this.v; this.shelf=6; }
  recover(m) { this.rebound+=m; }
  step(dt, faults, rush=1) {
    this.clock+=dt;
    this.wave=Math.max(0,this.wave-dt*.52);
    this.trim=Math.max(0,this.trim-dt);
    this.panic=Math.max(0,this.panic-dt);
    let damage=0, skew=0;
    for(const f of faults) if(!f.done) {
      damage+=f.load*(1-.43*f.p);
      skew+=f.drift*(1-.64*f.p);
    }
    if(this.pressed) {
      this.lock+=dt;
      const speed=this.lock<1.55?.45:this.lock<2.35?.30:.85;
      this.delta=limit(this.delta-dt*speed*this.anchor);
    } else {
      const drag=this.trim>0?.4:damage?.028:.115;
      this.delta=limit(this.delta+dt*(skew*(this.trim>0?.26:1)-this.delta*drag));
    }
    this.turn+=dt*this.pace;
    const lean=this.err;
    const scrape=Math.max(0,lean-.56)*12;
    // 偏航红线内允许短时漂移。持续顶舵或放任船走偏，舷侧会擦过一块礁。
    this.rub=lean>.72 ? this.rub+dt : Math.max(0,this.rub-dt*1.8);
    if(this.rub>2.1){
      this.scuffs++; this.rub=-1.2; this.panic=.45;
      this.v=Math.max(0,this.v-(this.hard?26:18)); this.wave=1;
    }
    const c=(.68 + damage*.70 + lean*lean*3.32 + scrape + (this.over?5.8:0)) * (this.hard?1.95:1) * rush;
    // 回正后船从礁边切回来，约一秒内就能看见数字向上转。
    const gain=Math.min(24*dt,this.rebound);
    this.rebound-=gain;
    const old=this.v;
    const reef=this.shelf>0 ? Math.max(0,old-218)*.245 : 0;
    this.shelf=Math.max(0,this.shelf-dt);
    this.gate+=reef*dt;
    this.v=limit(old+gain-(c+reef)*dt,0,START);
    this.rate=dt>0?(this.v-old)/dt:0;
    this.rescued+=Math.max(0,this.v-old);
    this.low=Math.min(this.v,this.low);
  }
  repair(q) {
    this.delta*=q>=3?.66:.85;
    if(q>=3)this.recover(q===4?4.8:2.5);
  }
  error() {
    this.misses++;this.panic=.34;
    // 一次错拍只轻蹭；擒纵叉还在颤时继续抢，连带影响下一次回摆和航向。
    this.rattle=this.clock-this.lastMiss<1.86;this.lastMiss=this.clock;
    this.delta=limit(this.delta+(this.delta>=0?1:-1)*(this.rattle?.39:.081));
    this.v=Math.max(0,this.v-(this.rattle?18:this.hard?6:3.5));
    this.low=Math.min(this.low,this.v);
  }
  tap(error) {
    // 正中回摆点，可多校一齿。晚了仍能再接，已修好的齿不倒扣。
    const e=Math.abs(error);
    const window=(this.hard?.106:.166)+(this.assisted?.045:0);
    if(e>window){ this.error();return 0; }
    this.good++;this.rattle=false;this.lastMiss=-9;
    const perfect=e<=(this.hard?.059:.071)+(this.assisted?.028:0);
    this.delta*=perfect?.50:.79;
    this.recover(perfect?8:2.2);
    return perfect?4:3;
  }
}
