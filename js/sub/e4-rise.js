// 紧急上浮。桨速、载重、上浮电池与五个气室同时演算。右上绿线和艇使用同一组读数。
import { clamp, lerp } from '../kit.js';
import { TUNE, CREW, ELEC } from './sim.js';

export const LIMIT=.83, GRACE=3;
export const MASS=474;
const amount = f => f && !f.done ? clamp((f.st+clamp(f.p||0))/f.steps.length) : 1;

export class Ascent {
  constructor(ship,s) {
    this.ship=ship;
    this.s=s;
    this.amps=1;
    this.time=0;
    this.pressure=new Float32Array(5);
    this.alarm=new Float32Array(5);
    this.bleed=new Float32Array(5);
    this.ratio=1;
    this.draw=0;
    this.thrust=0;
    this.jolt=0;
    this.hoverHeat=0;
    s.d=MASS;s.seepy=.30;s.strong=.15;
  }
  start() {
    const s=this.s;
    s.lift(this.amps);
    const u=s.up;
    // 主阀卡住时下沉了多少，离水面就多远。
    u.h=u.start=670+MASS-s.d;
    u.gas.fill(0);s.flow.fill(0);
    s.d=MASS;
    this.thrust=0;
    this.ratio=this.ship.ballast==='drop'?1:.77;
    this.jolt=this.ratio;
  }
  spent(amount) {
    this.amps=clamp(this.amps-amount);
    if(this.s.up)this.s.up.bat=this.amps;
  }
  get load() {
    const q=this.ship;
    // 低速带铁飞升时，绞盘和制动器也要吃电。断掉一盏舱灯省下的是之后每秒的电。
    let w=.00235 + this.s.push*.00119;
    if(q.darkWing==null)w+=.00071;
    if(q.ballast==='brake'&&!q.cutFree)w+=q.shoe&&!q.shoe.done ? .00245 : .00145;
    if(q.wire&&!q.wire.done)w+=.0018;
    // 留着的线路带电，受挤压的接头会短路。已经拔掉左灯则不会白白烧掉这一份电。
    if(q.blackWire&&!q.blackWire.done&&q.darkWing!==ELEC)w+=.0032;
    if(q.rack&&!q.rack.done)w+=.0022;
    w+=.015*clamp((this.hoverHeat-11)/12);
    if(q.airLeak&&!q.airLeak.done)w+=.0014;
    if(q.patch&&!q.patch.done)w+=.0019;
    return w * (this.s.hard?1.08:1);
  }
  get speed() {
    const e=this.ship,s=this.s,u=s.up;
    const head=clamp(1-u.h/u.start);
    let drag=1-.104*s.lv.slice(0,4).reduce((a,b)=>a+b,0);
    drag*=1-.46*(1-amount(e.foam))-.25*(1-amount(e.scar));
    drag*=1-.33*(1-amount(e.fan))-.25*(1-amount(e.airLeak));
    drag*=1-.33*(1-amount(e.frame))-.33*(1-amount(e.shoe));
    drag*=1-.53*(1-amount(e.wire))-.63*(1-amount(e.rack));
    drag*=1-.77*(1-amount(e.patch));
    drag*=1-.47*(1-amount(e.tear))-.47*(1-amount(e.glass));
    const kick=2.5*this.jolt;
    // 浅水处门缝的气泡散开，越来越难蓄住气；敲正舱门，最后一股压缩气推船冲出水面。
    const seal=e.door?.done;
    this.loss=seal ? 0 : 1-clamp(u.h/82);
    const v=(6.85+1.75*head+kick)*this.ratio*Math.max(.12,drag)*(1-.93*u.drag);
    return seal ? v+10.4 : v*(1-this.loss);
  }
  charge(k,initial,rate) {
    const u=this.s.up;
    u.gas[k]=Math.max(u.gas[k],initial);
    this.pressure[k]=rate;
    this.alarm[k]=0;
    this.bleed[k]=0;
  }
  release(k) {
    this.pressure[k]=0;
    this.alarm[k]=0;
    this.bleed[k]=1;
  }
  get rate() {return (this.s.hard?1.1:1)*this.ratio;}
  get high(){
    const u=this.s.up;
    let m=-1,v=0;
    if(u)for(let k=0;k<5;k++)if(this.pressure[k]>0 && u.gas[k]>v){v=u.gas[k];m=k;}
    return {k:m,v};
  }
  reach(){
    const u=this.s.up;
    if(!u)return 0;
    let sec=this.amps/Math.max(.0001,this.load);
    this.pressure.forEach((v,k)=>{
      if(v>0)sec=Math.min(sec,Math.max(0,LIMIT-u.gas[k])/(v*this.rate));
    });
    return sec*this.speed;
  }
  startMotor() {
    const s=this.s;
    if(s.still<=0)this.spent((.0038+.043*s.choke)*(s.up?1:.6));
  }
  step(dt,eff){
    const s=this.s,e=this.ship,u=s.up;
    if(e.cine||e.out)return;
    this.time+=dt;
    if(!u){
      s.step(dt,eff);
      if(s.still>0)return;
      const fall=lerp(6.6,1.15,s.push)*(s.hard?1.08:1);
      s.vs=-fall;
      s.d=Math.max(0,s.d-fall*dt);
      this.spent((.00128+s.push*.00059)*dt);
      return;
    }
    s.t+=dt;
    s.still=Math.max(0,s.still-dt);
    s.choke=Math.max(0,s.choke-dt*TUNE.calm);
    s.push+=clamp((s.on?1:0)-s.push,-TUNE.stop*dt,TUNE.spin*(1-TUNE.slip*s.choke)*dt);
    s.motorEff=1-.4*s.choke;
    s.pumpEff=.6*(1-s.push);
    s.power=this.amps>0;
    this.jolt=Math.max(0,this.jolt-.20*dt);
    this.thrust=this.speed;
    if(s.still>0)return;
    const push=s.push;
    this.hoverHeat=Math.max(0,this.hoverHeat+dt*(1-3*push));
    this.draw=this.load;
    this.spent(this.draw*dt);
    const drag=u.drag;
    const climb=(this.thrust*s.motorEff)*push-drag*.54-(e.patch&&!e.patch.done ? .75 : 0);
    s.vs+= (climb-s.vs)*(1-Math.exp(-dt*2.75));
    u.h=Math.max(0,u.h-s.vs*dt);
    // 过线后还留三秒。悬停会让压力退下来，手上的修理不用重来。
    for(let k=0;k<5;k++) {
      const p=this.pressure[k], vent=this.bleed[k], before=s.lv[k];
      if(vent) {
        u.gas[k]=Math.max(0,u.gas[k]-dt*(k===CREW?.85:1.15));
        s.lv[k]=Math.max(.015,s.lv[k]-dt*(.06+.075*push));
      }else if(p>0){
        const drift=push*p*this.rate-(1-push)*Math.min(.073,u.gas[k]*.24);
        u.gas[k]=clamp(u.gas[k]+drift*dt);
        if(u.gas[k]>=LIMIT){
          if(!this.alarm[k])e.warnBurst(k);
          this.alarm[k]+=dt;
          if(this.alarm[k]>=GRACE) {
            this.alarm[k]=0;this.pressure[k]=0;u.gas[k]=0;
            s.lv[k]=Math.min(.99,s.lv[k]+.45);e.burst(k);
          }
        }else this.alarm[k]=0;
      }
      s.net[k]=(s.lv[k]-before)/Math.max(dt,.0001);
      s.out[k]=Math.max(0,-s.net[k]);
    }
  }
}
