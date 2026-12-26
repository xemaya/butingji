// 虚构的追车模型。只看离火线的距离，汽压可以换时间，也可能把下一处冲坏。
// dt 是游戏内秒，v 以米计。所有数值都是关卡参数，不对应真实机车。
export const START=520, RED=.80, SLOPE=5.8;
const cap=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export class Sim {
  constructor(hard=false) {
    this.hard=hard;
    this.start=this.v=this.low=START; this.rate=0; this.press=.55; this.rpm=.78;
    this.stage=0; this.elapsed=0; this.since=0; this.release=false;
    this.burst=0; this.boils=0; this.boost=0; this.gust=0; this.cuts=0;
    this.crest=null; this.coast=0; this.early=0; this.dump=false; this.empty=false;
    this.ventTime=0; this.risk=0;
  }
  enter(n) {
    this.stage=n; this.since=0;
    if(n===3)this.gust=10; // 风向变了，火从山脊抄过来
    if(n===4) this.press=Math.max(.81,this.press);
    if(n===5) { this.crest=SLOPE; this.dump=true; this.press=.62; this.initial=this.boils; }
    if(n===6) this.empty=false;
  }
  get red() { return this.dump && this.crest<=0 ? .145 : RED; }
  get ratio() { return this.v/this.start; }
  get traction() { return cap((this.press-.09)/.45); }
  handle(on) { if (!this.release && on) this.cuts++; this.release=on && !this.empty; }
  hurt(m) { this.v=Math.max(0,this.v-m);this.low=Math.min(this.v,this.low); }
  repair(q,jet=0) {
    if (jet && !this.empty) this.press=cap(this.press+jet,0,.99);
    this.boost=Math.min(10,this.boost+[0,.3,1.4,3.35,6.8][q]);
  }
  // 上坡前放到底仍能修，只是需要更早开始滑行。
  unload() {
    this.early=Math.max(0,this.crest); this.dump=false; this.empty=true;
    this.handle(false); this.press=0; this.coast=0;
    if (this.early) this.hurt(8*this.early);
  }
  // 爆管会泄掉一截压力，同时损失车距。错过两次窗口时紧急放空，仍能接着修。
  blow() {
    ++this.boils; this.burst=1.3; this.press=.44; this.boost=0;
    this.hurt(this.hard?92:86);
    if (this.dump && this.boils-this.initial>=2) this.unload();
  }
  fireUp() { this.empty=false; this.press=.28; }
  step(dt, load, leak) {
    this.elapsed+=dt;this.since+=dt;this.burst=Math.max(0,this.burst-dt);
    const hill=this.stage===4, climb=this.dump && this.crest>0, run=this.stage===6;
    if(this.dump) this.crest-=dt;
    if(this.empty) this.coast+=dt;
    else {
      const vent=this.release?.362:0, k=this.hard?1.15:1;
      const heat=hill?.031:this.dump?(climb?.018:.074):run?.016:.012;
      const stabilizer=this.stage<4?.22*(.50-this.press):0;
      this.press=cap(this.press+dt*(heat*k+stabilizer-leak-vent));
      if(this.release) this.ventTime+=dt;
      if(this.press>=RED) this.risk+=dt;
      if(this.dump&&this.release&&this.press<.062)this.unload();
      else if(this.press>=1) this.blow();
    }
    const traction=this.traction, high=this.press>.94, hard=this.hard?.955:.486;
    // 动轮跟着牵引力加减速，断汽后保留惯性。太久不接回去就会越滑越慢。
    const rpm=this.empty?Math.max(.30,.77-.018*this.coast):cap(.47+.35*traction-.026*load-(this.release?.08:0)-.09*this.burst,.33,.92);
    this.rpm+=(rpm-this.rpm)*(1-Math.exp(-dt*1.8));
    const gas=this.empty?Math.min(6,.9+.17*this.coast)+.52*this.early:(1-traction)*(hill||climb?5.4:3.8);
    const force=this.release?(hill||climb?4.25:2.85):0;
    const cost=(.81+Math.min(6.2,load)+gas+force+.97*this.burst+(high?1.05:0)+(hill?.72:0))*hard;
    const gust=dt>0?9.1*Math.min(1,this.gust/dt):0;
    this.gust=Math.max(0,this.gust-dt);
    this.rate=this.boost*1.26-cost-gust;
    this.boost*=Math.exp(-1.25*dt);
    this.v=cap(this.v+dt*this.rate,0,START);
    this.low=Math.min(this.v,this.low);
  }
}
