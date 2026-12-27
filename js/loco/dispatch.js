// 城郊专线的三套行车规则。这里只读真实的两档手柄和模拟时间。
// 事件在 game 中配音、反馈；暂停、通话、缓冲针都不推进行车判定。
const cap=(v,l=0,h=1)=>Math.min(h,Math.max(l,v));
const slide=(a,b,v)=>cap((v-a)/(b-a));
// 三个弯，一道比一道险。zones 是进弯后多远换成哪条限速。
const BENDS=[
  {dir:1,start:3.3,length:2.0,lean:.85,zones:[[0,.72]]},
  {dir:-1,start:3.2,length:3.4,lean:1.05,zones:[[0,.70],[1.7,.55]]},
  {dir:1,start:6.4,length:3.3,lean:1.25,zones:[[0,.62],[1.55,.51]]},
];
export class Dispatch {
  constructor(ep) {
    this.ep=ep;this.job='';this.phase='';this.events=[];
    this.signals=0;this.turns=0;this.stops=0;this.boarded=0;
    this.errors=0;this.elapsed=0;this.until=0;this.bank=0;
    this.whistle=0;this.air=0;this.distance=0;
  }
  event(name){this.events.push(name);}
  phaseAt(name){this.phase=name;this.elapsed=0;}
  finish(){
    this.job='';this.phase='';this.elapsed=0;this.bank=0;
  }
  signal(s){
    this.job='signal';this.phaseAt('charge');this.at=.68;
    s.press=Math.min(.38,s.press);this.distance=0;
  }
  whistleStep(s,dt){
    this.distance+=dt;
    const on=s.release;
    this.whistle=Math.max(0,this.whistle-dt);
    if(this.phase==='charge'){
      s.press=cap(s.press+dt*(on?-.24:.119),.18,.84);
      if(!on&&s.press>=this.at){
        this.phaseAt('lit');this.until=s.hard?1.53:2.47;
        this.event('light');
      }
    }else if(this.phase==='lit'){
      this.until-=dt;
      if(on){
        this.signals++;this.whistle=.78;this.event('reply');this.phaseAt('sound');
        s.boost+=3.75;
      }else if(this.until<=0){
        s.hurt(s.hard?26:15);s.press=.41;this.errors++;
        this.event('late');this.phaseAt('charge');
      }
    }else if(this.phase==='sound'){
      s.press=Math.max(.32,s.press-dt*.42);
      if(!this.whistle)this.phaseAt('clear');
    }else if(!on){
      this.event('green');this.finish();
    }
    s.rpm+=((on?.32:.69)-s.rpm)*(1-Math.exp(-dt*2));
  }
  bend(s){
    const b=BENDS[this.turns];
    this.job='bend';this.phaseAt('straight');
    this.zones=b.zones;this.start=b.start;this.end=b.start+b.length;this.dir=b.dir;this.lean=b.lean;
    this.distance=0;this.from=this.start;this.over=0;this.skid=this.slipped=false;this.rung=-1;this.bank=0;this.recovered=0;
    this.react=s.hard?.95:1.12;
    s.press=cap(s.press,.53,.70);this.look(s);
  }
  // 安全阀没修好时放汽只有一半力气，修一点回一点，黄标跟着挪。
  get bite(){
    const f=this.valve;
    return !f||f.done?1:.5+.5*(f.st+f.p)/f.steps.length;
  }
  // 现在压着哪条限速、下一次该在哪收汽。小图、提示和判定读同一份结果。
  look(s){
    const x=this.distance-this.start,v=s.rpm,Z=this.zones;
    let k=-1;while(k+1<Z.length&&x>=Z[k+1][0])++k;
    this.zone=k;this.need=k>=0&&v>Z[k][1]-.12;
    const n=Z[k+1];
    this.brakeAt=n?this.start+n[0]-v*this.react-Math.max(0,v*v-n[1]*n[1])/((k<0?.80:.46)*this.bite):null;
    const due=!!n&&this.distance>=this.brakeAt&&v>n[1]-.15;
    this.need||=due;
    // 过了黄标，红线先换成下一段的，收汽要收到哪里一眼能看见。
    if(n&&(due||this.rung>k))this.limit=n[1];
    else this.limit=(Z[k]||n)[1];
    const near=k>=0||n&&x>n[0]-1.35;
    this.slow=near?v<Math.max(.35,this.limit-.24):v<.80;
    return due;
  }
  curveStep(s,dt){
    const on=s.release,inside=this.phase==='inside';
    const steam=cap((s.press-.17)/.22,.32,1);
    // 弯里回汽慢，一次放到底会掉得很慢，火就贴上来。
    s.press=cap(s.press+dt*(on?-.133:.066),.20,.74);
    s.rpm=on?Math.max(Math.min(s.rpm,.30),s.rpm-dt*(inside?.23:.407)*this.bite)
      :Math.min(1.02,s.rpm+dt*(inside?.17:.41)*steam);
    this.distance+=dt*s.rpm;
    const x=this.distance,due=this.look(s);
    const deep=this.zones.length>1?slide(this.start+this.zones[1][0]-.5,this.start+this.zones[1][0]+.35,x):1;
    this.bank=this.dir*this.lean*slide(this.start-1.1,this.start,x)*(.68+.32*deep)*(1-slide(this.end,this.end+.69,x));
    if(due&&this.rung<=this.zone){
      this.rung=this.zone+1;this.event('bend');
      if(this.phase==='straight')this.phaseAt('brake');
    }
    if((this.phase==='straight'||this.phase==='brake')&&x>=this.start)this.phaseAt('inside');
    if(this.phase==='inside'){
      const fast=s.rpm-this.zones[this.zone][1];
      if(fast>0)this.over+=dt*s.rpm;
      if(fast>0)s.chase=(s.hard?4:3)*(1+4*fast); // 超得越多、拖得越久，丢得越多
      if(fast>.025&&!this.skid){
        this.skid=true;this.errors++;s.hurt(s.hard?8:9);
        this.event('slip');
      }
      // 大半个弯都超速才会冲上缓冲线。不会靠等时间自动通过。
      if(x>=this.end){
        if(this.over>(this.end-this.from)*.55){
          this.phaseAt('escape');this.recovered=0;this.event('rescue');
        }else{
          this.phaseAt('exit');this.event('clear');
        }
      }
    }else if(this.phase==='escape'){
      if(on&&s.rpm<.54)this.recovered+=dt;else this.recovered=0;
      if(s.rpm>.54)s.chase=3; // 冲上缓冲线还不收汽，火不会等人
      if(this.recovered>.68){
        // 稳住了就从弯尾接着走。整个弯重来一遍，慢手一次失误就赔掉半场。
        this.distance=this.from=this.end-1.1;this.over=0;this.skid=false;this.slipped=true;this.rung=this.zones.length-1;
        this.phaseAt('inside');
      }
    }else if(this.phase==='exit'&&!on&&s.rpm>=.85){
      this.turns++;s.boost+=this.skid||this.slipped?1.75:4;this.valve=null;
      this.event('curveDone');this.finish();
    }
  }
  stop(s){
    this.job='brake';this.phaseAt('approach');
    this.distance=0;this.speed=this.stops?5.82:5.32;
    this.decel=this.stops?2.17:2.37;
    this.mark=this.stops?27:22;
    this.radius=(this.stops?3.12:3.92)*(s.hard?.74:1);
    this.settle=0;this.short=false;this.warning=false;
    this.brakePoint=this.mark-this.speed*this.speed/(2*this.decel)-.51*this.speed;
    s.press=.55;
  }
  get ready(){
    return this.job==='brake'&&this.distance>=this.brakePoint;
  }
  brakeStep(s,dt){
    const on=s.release;
    if(this.phase==='parked'||this.phase==='doors'){
      this.speed=s.rpm=0;
      if(this.phase==='doors'&&on){
        this.boardTime+=dt;
        const count=Math.min(3,Math.floor(this.boardTime/1.54));
        if(count>this.boarded){this.boarded=count;this.event('group');}
        if(count>=3){this.phaseAt('depart');this.event('aboard');}
      }
      return;
    }
    if(this.phase==='depart'){
      if(!on){
        this.speed+=dt*2.06;this.distance+=this.speed*dt;
        s.press=cap(s.press+.187*dt);s.rpm=cap(this.speed/6.25);
        if(this.speed>3.53){s.boost+=4;this.event('depart');this.finish();}
      }
      return;
    }
    if(this.phase==='reverse'){
      // 越过黄线只退回一小段，不重做已经修好的零件。
      this.distance=Math.max(this.mark-12.7,this.distance-6.32*dt);
      s.rpm=-.38;
      if(this.distance<=this.mark-12.7){
        this.speed=s.rpm=0;this.phaseAt('approach');this.short=true;this.warning=false;
        this.event('retry');
      }
      return;
    }
    const v=this.speed,full=this.stops?5.82:5.32;
    // 误刹以后从实际速度重新计算黄标，低速挪动车时不会困在上一个刹车点。
    if(!on)this.brakePoint=this.mark-v*v/(2*this.decel*(.75+.25*this.air))-.51*v;
    this.speed=cap(v+dt*(on?-this.decel*(.75+.25*this.air):2.63),0,full);
    this.distance+=dt*(v+this.speed)*.5;
    s.rpm=this.speed/6.25;
    s.press=cap(s.press+dt*(on?-.118:.062),.216,.644);
    if(v>.04&&on)this.air=cap(this.air-dt*.039,.52,1);
    if(this.short&&!on&&this.speed>1.02)this.short=false;
    if(this.ready&&!this.warning){
      this.warning=true;this.event('mark');
    }
    if(this.distance>this.mark+this.radius){
      this.errors++;s.hurt(s.hard?51:34);this.phaseAt('reverse');
      this.speed=0;this.settle=0;this.event('past');
    }else if(on&&this.speed===0){
      if(this.distance<this.mark-this.radius){
        if(!this.short)this.event('short');
        this.short=true;this.warning=false;
      }else if((this.settle+=dt)>.66){
        this.stops++;this.phaseAt('parked');this.event('stop');
      }
    }else this.settle=0;
  }
  depart(){this.phaseAt('depart');}
  board(){this.boardTime=0;this.phaseAt('doors');}
  step(s,dt){
    this.elapsed+=dt;
    if(this.job==='signal')this.whistleStep(s,dt);
    else if(this.job==='bend')this.curveStep(s,dt);
    else if(this.job==='brake')this.brakeStep(s,dt);
  }
  // 头像是换档键，亮起时表示玩家还要再点一次。小图直接读取判定用的距离与速度。
  demand(s){
    const on=s.release;
    const call=(want,advice,text,busy='')=>({
      v:s.press,line:s.red,on,want:!!want,returnCue:true,
      advice:want?advice:'',instruction:text,busy,
    });
    if(this.job==='signal'){
      if(this.phase==='charge')return call(on,'备汽',on?'点蓄汽，等绿灯':'等绿灯亮起');
      if(this.phase==='lit')return call(!on,'应笛','灯亮了，点放汽');
      if(this.phase==='sound')return call(false,'','汽笛应答中','鸣笛');
      return call(on,'收笛','点蓄汽，关汽笛');
    }
    if(this.job==='bend'){
      if(this.phase==='exit')return call(on,'出弯',on?'点蓄汽，出弯':'提速出弯');
      if(this.phase==='escape')return call(!on,'打滑','点放汽，稳住车');
      if(on)return call(this.slow,'太慢',this.slow?'车慢了，点蓄汽':'压到红线下面');
      if(this.phase==='straight')return call(this.need,'进弯','黄标前保持蓄汽');
      return call(this.need,this.zone<0?'进弯':this.rung>this.zone?'弯更急':'太快',
        this.rung>this.zone?'到黄标了，点放汽':this.need?'快超速了，点放汽':'贴着红线走');
    }
    if(this.job==='brake'){
      if(this.phase==='reverse')return call(false,'','越线了，退回重试','退车');
      if(this.phase==='depart')return call(on,'开车',on?'点蓄汽，开车':'正在起步');
      if(this.phase==='doors'||this.phase==='parked')return call(!on,'停车',
        !on?'点放汽，别让车动':this.phase==='doors'?'等人上齐再开车':'停稳了');
      if(this.short)return call(on,'挪车',on?'早了，点蓄汽前挪':'往黄标挪一点');
      const want=on?false:this.ready;
      return call(want,'停车',on?'保持放汽，等车停稳':this.ready?'到黄标了，点放汽':'到黄标再点放汽');
    }
    return null;
  }
}
