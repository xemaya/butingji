// 虚构的追车模型。只看离火线的距离，汽压可以换时间，也可能把下一处冲坏。
// dt 是游戏内秒，v 以米计。所有数值都是关卡参数，不对应真实机车。
import { Dispatch } from './dispatch.js';
export const START=520, RED=.80, SLOPE=5.8;
const cap=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export class Sim {
  constructor(hard=false,ep=4) {
    this.hard=hard;
    this.ep=ep;this.route=new Dispatch(ep);
    this.start=this.v=this.low=[0,236,258,254,START][ep];this.progress=0;
    this.rate=0; this.press=.55; this.rpm=.78;
    this.stage=0; this.elapsed=0; this.since=0; this.release=false;
    this.burst=0; this.boils=0; this.boost=0; this.gust=0; this.cuts=0;
    this.crest=null; this.coast=0; this.early=0; this.dump=false; this.empty=false;
    this.ventTime=0; this.risk=0;this.lastSpan=null; this.leaking=0;
  }
  enter(n) {
    this.stage=n; this.since=0;
    if(this.ep<4){
      if(n===3||n===5)this.gust=this.ep===3?2.91:3.1;
      return;
    }
    if(n===3)this.gust=10; // 风向变了，火从山脊抄过来
    if(n===4) this.press=Math.max(.81,this.press);
    if(n===5) { this.crest=SLOPE; this.dump=true; this.press=.62; }
    if(n===6) this.empty=false;
  }
  get red() { return this.dump && this.crest<=0 ? .145 : RED; }
  get ratio() { return this.v/this.start; }
  get steamLoss() { return cap((this.leaking-12)/20); }
  get traction() { return cap((this.press-.09)/.45)*(1-.68*this.steamLoss); }
  handle(on) { if (!this.release && on) this.cuts++; this.release=on && !this.empty; }
  hurt(m) { this.v=Math.max(0,this.v-m);this.low=Math.min(this.v,this.low); }
  repair(q,jet=0) {
    if (jet && !this.empty) this.press=cap(this.press+jet,0,.99);
    this.boost=Math.min(10,this.boost+[0,.3,1.4,3.35,6.8][q]);
  }
  // 上坡前放到底仍能修，只是需要更早开始滑行。
  unload() {
    this.early=Math.max(0,this.crest); this.dump=false; this.empty=this.emptied=true;
    this.handle(false); this.press=0; this.coast=0;
    if (this.early) this.hurt(8*this.early);
  }
  // 爆管会损失车距。只有主动放汽才能卸下最后一场的主阀锁。
  blow() {
    ++this.boils; this.burst=1.3; this.press=.44; this.boost=0;
    this.hurt(this.ep<4?(this.hard?37:31):(this.hard?92:86));
  }
  fireUp() { this.empty=false; this.press=.28; }
  get want(){
    if(this.lastSpan!=null&&this.release)return this.press<.56;
    return this.dump?(this.crest<=0&&!this.release):this.release?this.press<.53:this.press>=this.red;
  }
  // 这三段都在桥前。同一台车，为汽笛、过弯和停车临时改接汽路。
  approach(dt,load,leak){
    const d=this.route,work=!!d.job;
    if(this.release)this.ventTime+=dt;
    if(work)d.step(this,dt);
    else {
      const heat=this.ep===2?.018:this.ep===3?.015:.014;
      const flow=this.release?.239*cap((this.press-.19)/.39)+.014:0;
      this.press=cap(this.press+dt*(heat*(this.hard?1.16:1)-leak-flow));
      if(this.press>=RED)this.risk+=dt;
      if(this.press>=1)this.blow();
      const rpm=cap(.43+.45*this.traction-.024*load-(this.release?.128:0)-.08*this.burst,.31,.93);
      this.rpm+=(rpm-this.rpm)*(1-Math.exp(-dt*2.2));
    }
    const slow=work?Math.max(0,.88-this.rpm)*1.38:(1-this.traction)*2.44+(this.release?1.16:0);
    const gust=7.04*Math.min(1,this.gust/dt);
    this.gust=Math.max(0,this.gust-dt);
    const severity=this.hard?[0,1.22,1.17,1.035][this.ep]:[0,.739,.694,.638][this.ep];
    const cost=(.98+Math.min(5.4,load)+slow+.72*this.burst+(work?.36:0))*severity;
    this.rate=this.boost*1.26-cost-gust;
    this.boost*=Math.exp(-1.25*dt);
    this.v=cap(this.v+dt*this.rate,0,this.start);
    this.low=Math.min(this.low,this.v);
  }
  step(dt, load, leak) {
    this.elapsed+=dt;this.since+=dt;this.burst=Math.max(0,this.burst-dt);
    if(this.ep<4){this.approach(dt,load,leak);return;}
    const hill=this.stage===4, climb=this.dump && this.crest>0, run=this.stage===6;
    if(this.dump) this.crest-=dt;
    if(this.empty) this.coast+=dt;
    else {
      const vent=this.release?(this.dump?.362:.324*cap((this.press-.13)/.41)+.031):0, k=this.hard?1.15:1;
      const heat=this.lastSpan!=null?.059:hill?.031:this.dump?(climb?.018:.074):run?.016:.012;
      const stabilizer=this.stage<4?.22*(.50-this.press):0;
      this.press=cap(this.press+dt*(heat*k+stabilizer-leak-vent));
      if(this.release) this.ventTime+=dt;
      if(this.press>=RED) this.risk+=dt;
      if(this.dump&&this.release&&this.press<.062)this.unload();
      else if(this.press>=1) this.blow();
    }
    // 满载时持续漏汽越久，送到动轮的推力越小。放汽能暂时卸载，
    // 换好零件或焊住裂缝后立即停止漏损，已经缩短的火距仍要靠自己追回。
    if (leak<.001 || this.empty) this.leaking=0;
    else this.leaking=cap(this.leaking+dt*(this.release ? -.75 : cap(leak/.018,0,1.45)),0,32);
    const traction=this.traction, high=this.press>.94, hard=this.hard?.758:.376;
    // 动轮跟着牵引力加减速，断汽后保留惯性。太久不接回去就会越滑越慢。
    const rpm=this.empty?Math.max(.30,.77-.018*this.coast):cap(.47+.35*traction-.026*load-(this.release?.08:0)-.09*this.burst,.33,.92);
    this.rpm+=(rpm-this.rpm)*(1-Math.exp(-dt*1.8));
    const gas=this.empty?Math.min(6,.9+.17*this.coast)+.52*this.early:(1-traction)*(hill||climb?5.4:3.8);
    const force=this.release?(hill||climb?4.25:2.85):0;
    const cost=(.81+Math.min(6.2,load)+gas+force+.97*this.burst+(high?1.05:0)+(hill?.72:0))*hard;
    const gust=dt>0?9.1*Math.min(1,this.gust/dt):0;
    this.gust=Math.max(0,this.gust-dt);
    this.rate=this.boost*1.26-cost-gust-4.65*this.steamLoss;
    // 末节车厢也必须离开桥面。坡后低压只能空转，放着汽等时间不算通过。
    if(this.lastSpan!=null){
      const grip=cap((this.press-.266)/.248);
      this.lastSpan=Math.max(0,this.lastSpan-dt*6.6*grip);
      this.rpm+=(.95*grip-this.rpm)*(1-Math.exp(-dt*4));
      this.rate-=(1-grip)*6.1;
    }
    this.boost*=Math.exp(-1.25*dt);
    this.v=cap(this.v+dt*this.rate,0,START);
    this.low=Math.min(this.v,this.low);
  }
}
