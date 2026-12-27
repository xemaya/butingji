// 城郊专线的三套行车规则。这里只读真实的两档手柄和模拟时间。
// 事件在 game 中配音、反馈；暂停、通话、缓冲针都不推进行车判定。
const cap=(v,l=0,h=1)=>Math.min(h,Math.max(l,v));
const slide=(a,b,v)=>cap((v-a)/(b-a));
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
    this.job='bend';this.phaseAt('straight');
    this.distance=0;this.skid=false;this.safe=0;this.bank=0;
    this.limit=[.71,.65,.59][this.turns];
    this.start=[4.13,3.56,3.77][this.turns];
    this.end=this.start+[1.67,1.84,1.95][this.turns];
    this.brakeAt=this.start-(s.hard?[1.83,1.72,1.61]:[2.17,2.09,2.02])[this.turns];
    this.dir=this.turns===1?-1:1;
    this.warning=false;this.recovered=0;
    s.press=cap(s.press,.53,.70);
  }
  curveStep(s,dt){
    const on=s.release;
    const speed=on?.432:1.063;
    s.press=cap(s.press+dt*(on?-.133:.066),.254,.74);
    s.rpm+=cap(speed-s.rpm,-dt*.407,dt*.39);
    this.distance+=dt*s.rpm;
    const x=this.distance;
    this.bank=this.dir*slide(this.brakeAt,this.start,x)*(1-slide(this.end,this.end+.69,x));
    if(this.phase==='straight'&&x>=this.brakeAt){
      this.phaseAt('brake');this.event('bend');
    }
    if(this.phase==='brake'&&x>=this.start){
      this.phaseAt('inside');
    }
    if(this.phase==='inside'){
      if(s.rpm<=this.limit&&on)this.safe+=dt*s.rpm;
      else if(!this.skid&&s.rpm>this.limit+.025){
        this.skid=true;this.errors++;s.hurt(s.hard?48:28);
        this.event('slip');
      }
      if(x>=this.end){
        // 超速时先在缓冲线上救回控制，再由工人重扳道岔。不会靠等时间自动通过。
        if(this.safe<(this.end-this.start)*(s.hard?.76:.54)){
          this.phaseAt('escape');this.recovered=0;this.event('rescue');
        }else{
          this.phaseAt('exit');this.event('clear');
        }
      }
    }else if(this.phase==='escape'){
      if(on&&s.rpm<.54)this.recovered+=dt;else this.recovered=0;
      if(this.recovered>.68){
        this.distance=0;this.safe=0;this.skid=false;
        this.phaseAt('straight');this.event('retry');
      }
    }else if(this.phase==='exit'&&!on&&s.rpm>=.85){
      this.turns++;s.boost+=this.skid?1.75:6.5;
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
      if(this.phase==='charge')return call(on,'备汽',on?'点蓄汽，等手灯':'等绿灯亮起');
      if(this.phase==='lit')return call(!on,'应笛','灯亮了，点放汽');
      if(this.phase==='sound')return call(false,'','汽笛应答中','鸣笛');
      return call(on,'收笛','点蓄汽，关汽笛');
    }
    if(this.job==='bend'){
      if(this.phase==='straight')return call(on,'直道',on?'出弯了，点蓄汽':'黄标前保持蓄汽');
      if(this.phase==='exit')return call(on,'出弯',on?'点蓄汽，出弯':'提速出弯');
      if(this.phase==='escape')return call(!on,'打滑','点放汽，稳住车');
      return call(!on,'进弯',on?'等出弯再蓄汽':'到黄标了，点放汽');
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
