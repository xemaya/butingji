// 本关的四次引航。判定用相同的相位、船位和标门半宽，不依赖相机或帧率。
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
function ease(v) {
  const d = clamp(v);
  return d * d * (3 - 2 * d);
}

// 白灯连闪两次，第三拍熄灭。缩圈的时长随两次真灯之间的间隔变化。
// 命中判定仍按距实际灯闪的秒数计算，空拍不会因为拉长了缩圈而变宽。
export function flashAt(turn) {
  const cycle = ((turn % 3) + 3) % 3;
  const span = cycle < 1 ? 1 : 2;
  const phase = (cycle - (span === 1 ? 0 : 1)) / span;
  const late = (phase > .5 ? phase - 1 : phase) * span;
  return { phase, late, slot: Math.round(cycle) % 3 };
}

export class Passage {
  constructor(id = 0, hard = false) {
    this.id = id;
    this.short = id > 0 && id < 4;
    this.hard = hard;
    this.light = false;
    this.flood = null;
    this.gate = null;
    this.release = null;
    this.fleet = null;
    this.tug = null;
    this.bonus = 0;
    this.stats = { darkHits: 0, flashes: 0, spills: 0, drained: 0, gates: 0, refused: 0, escorted: 0, offCourse: 0 };
  }

  // 涨潮和退潮会把同一条路线推向不同侧。每次积水都有独立的水位。
  tide(z) {
    return Math.sin(z * .49);
  }
  beginFlood() {
    this.flood = { level: .14, water: .14, spilled: false };
  }
  fill(dt, z, drain) {
    const q = this.flood;
    if (!q || q.spilled) return false;
    const swell = .5 + .5 * this.tide(z);
    q.water += dt * (this.hard ? .177 : .115) * (.76 + .62 * swell);
    q.level = clamp(q.water - .92 * drain);
    if (q.level < 1) return false;
    q.spilled = true;
    this.stats.spills++;
    return true;
  }
  drain() {
    if (this.flood && !this.flood.spilled) this.stats.drained++;
    this.flood = null;
  }

  // 拖船在前面跑，转过头或离开航线会被它拉开。对准虚线即使错过一道弯也追得回。
  trackTug(){
    this.tug={gap:56,opening:false,final:false,kind:'chase'};
  }
  chase(dt,sim){
    if(!this.tug)return;
    const q=this.tug;
    q.opening=sim.err>.57;
    const closing=q.final?3.25:1.15;
    const gain=sim.err<.28?closing:sim.err<.57?.56*closing:-(sim.err-.53)*8.7;
    q.gap=clamp(q.gap-dt*gain,6,92);
    this.stats.furthest=Math.max(this.stats.furthest||0,q.gap);
  }
  // 夹索与取证共用一对随流漂移的浮标。起点在船的另一侧，不能原地等它自己过来。
  chartSnapshot(sim){
    // 保留镜头内前六秒、身后三秒的航道形状，给船移动留出两秒过渡量。
    const start=sim.travel-5, v=Array.from({length:113},(_,i)=>sim.channel(start+i/8));
    return z=>{
      const u=clamp((z-start)*8,0,v.length-1), i=Math.min(v.length-2,Math.floor(u));
      return v[i]+(v[i+1]-v[i])*(u-i);
    };
  }
  mark(sim, kind = 'seal') {
    const from=this.chartSnapshot(sim);
    this.release = null;
    const convoy=kind==='fleet',leg=convoy?this.fleet.ships:0;
    const width=convoy?[.445,.34,.39][leg] : kind==='line'?.45:.345;
    this.gate={kind,leg,open:false,age:0,from,dir:sim.x>=0?-1:1,width:width-(this.hard?.065:0)};
    if(convoy)this.fleet.seconds=[1.84,2.55,3.4][leg]+(this.hard?.35:0);
  }
  clearMark(sim) {
    this.release = { from:this.chartSnapshot(sim), age:0 };
    this.gate = null;
  }
  // 不让地图前方的点提前跳到新河道，显示与判定都按这一刻的进度平滑过渡。
  center(base,z,travel) {
    const gate=this.gate;
    if(gate){
      const t=gate.age+(z-travel)*.68;
      const fleet=gate.kind==='fleet',seal=gate.kind==='seal';
      const angle=fleet?[.78,1.22,.94][gate.leg]:seal?1.36:1.07;
      const width=fleet?[.125,.265,.215][gate.leg]:seal?.31:.22;
      const bend=gate.bend==null?0:ease((gate.age-gate.bend)/1.46);
      const target=gate.dir*(.86+width*Math.sin((seal?-1.3:.37)+t*angle)-1.32*bend);
      const from=gate.from(z);
      return from+(target-from)*ease(gate.age/1.65);
    }
    const channel=base-(this.id===2?.34*this.tide(z):0);
    if(!this.release)return channel;
    const from=this.release.from(z);
    return from+(channel-from)*ease(this.release.age/1.75);
  }
  advance(dt) {
    this.bonus=Math.max(0,this.bonus-dt);
    if (this.gate) this.gate.age+=dt;
    if (this.release && (this.release.age+=dt)>=1.75) this.release=null;
  }
  align(x, center) {
    if (!this.gate) return;
    this.gate.open = this.gate.age >= 1.16 && Math.abs(x - center) <= this.gate.width;
  }

  startFleet(sim) {
    this.fleet = { ships: 0, safe: 0, seconds: 0 };
    this.mark(sim, 'fleet');
  }
  // 一艘船通过后下一道弯移到另一侧。出界时等船，不抹去已经领过的船。
  escort(dt, sim) {
    const f = this.fleet;
    if (!f || f.ships === 3 || !this.gate) return;
    if (!this.gate.open) {
      if (this.gate.age > 1.16) this.stats.offCourse += dt;
      return;
    }
    f.safe += dt;
    // 最后一条船要过两个相连的弯。进度来自实际在两标内的时间。
    if(f.ships===2&&f.safe>f.seconds*.39&&this.gate.bend==null)this.gate.bend=this.gate.age;
    if (f.safe < f.seconds) return;
    f.safe = 0;
    f.ships++;
    this.stats.escorted = f.ships;
    if (f.ships === 3) this.clearMark(sim);
    else this.mark(sim, 'fleet');
  }
  get escorted() {
    const f = this.fleet;
    return f ? (f.ships + f.safe / f.seconds) / 3 : 0;
  }
}
