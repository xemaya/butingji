// 白斑有两种代价。送电时跑得快，冲向松磁靴；稳环时慢，线圈变热。
// 并斑前，第二团也会把经过的砖烤红，修好屏蔽才真正并回去。
import { V, TAU, clamp, lerp, damp, sm } from '../kit.js';
import { A, wrap } from './ep.js';
import { R, LOT, deg, polar } from './layout.js';
import { Stage, PORT, SEG, SHOE, TILE } from './e2-stage.js';

const ink='#ffe7b4',aqua='#8fe7fc',green='#85ffc1',red='#ff713f';
const text=(g,t,x,y,c,n=13)=>{
  g.textAlign='center';g.textBaseline='middle';g.font='850 '+n+'px "Noto Sans SC",sans-serif';
  g.strokeStyle='#081722';g.lineWidth=4;g.lineJoin='round';g.strokeText(t,x,y);g.fillStyle=c;g.fillText(t,x,y);
};
export class Heat extends Stage{
  constructor(G){
    super(G);
    const s=this.s;
    Object.assign(this,{cine:true,route:'',choice:'',phase:'opening',value:0,delivery:0,separation:0,
      pressure:.17,passed:0,wear:0,breaches:0,slips:0,reserve:0,protection:0,timeOn:0,timeTight:0,turns:0,
      readiness:0,seal:0,waste:0,cycle:0,stalled:0,peakPressure:0});
    s.plan([{id:LOT.SOUTH2,name:'医院',v:1,old:1},{id:LOT.SOUTH,name:'街口',v:1,old:1},
      {id:LOT.EAST2,name:'后街',v:1,old:1},{id:LOT.WEST2,name:'泵房'},{id:LOT.WEST,name:'江堤'},
      {id:LOT.EAST,name:'桥头'},{id:LOT.NORTH2,name:'江北'},{id:LOT.NORTH,name:'北岸'}]);
    s.heating=new Float32Array(8);
    s.amb=.052;s.warmK=.51;s.feed=.218;
    s.spot={a:TILE-.48,cm:4.5,w:.31,hot:1.13};
    s.peek=o=>this.peek(o);
    this.v=this.speed();
  }
  setPhase(name,goal,value){this.phase=name;this.goal=goal;this.value=value;}
  get progress(){return this.running?1:this.value;}
  get aheadShoe(){const d=this.ahead(SHOE);return d<2.10||d>TAU-.52;}
  get looseShoe(){return this.shoe&&!this.shoe.done&&this.shoe.sk>.18;}
  get heating(){return !this.exhausted&&!!this.s.spot;}
  get twinAngle(){return this.s.spot&&this.separation>.025?this.s.spot.a+this.separation:null;}
  get inBand(){return this.ahead(PORT)<SEG&&(this.choice!=='cool'||this.cycle-this.coolLap>=1);}
  get atMouth(){return Math.abs(wrap((this.s.spot?.a??PORT+2)-PORT))<.275;}
  get needTight(){return this.pressure>.62||this.looseShoe&&this.aheadShoe||this.phase==='close'&&!this.closed;}
  get releaseTight(){return this.s.heat>.61||this.pressure<.21&&!this.needTight;}
  ahead(a){
    const p=this.s.spot;
    return p?((p.a-a)%TAU+TAU)%TAU:9;
  }
  speed(k=this.s.tk){
    if(this.launch&&!this.launch.done){
      const d=this.ahead(PORT);
      // 远端白斑飞快绕回，进刻度后拉宽有效节拍。严苛缩短窗口。
      return lerp(deg(145),deg(this.hard?46:33),1-sm(SEG,SEG+.73,d))*(1-.23*k);
    }
    return lerp(deg(this.joined?33:28),deg(16),k)*(this.hard?1.073:1);
  }
  peek(S){
    const p=this.s.spot;if(!p)return;
    let a=p.a-this.speed()*5;
    if(this.looseShoe&&this.ahead(SHOE)<this.speed()*5)a=SHOE;
    S.spot={a,cm:3.1+18.2*clamp(this.pressure+(this.s.tight?-.38:.19))+(a===SHOE?9.1:0),w:.31};
  }
  flip(tight){
    if(this.cine||this.G.over)return;
    const gap=this.t-(this.lastFlip??-20);
    this.lastFlip=this.t;
    // 线圈还在回摆就反复换向，能量会被甩到外壁。
    if(gap<2.5&&this.heating){
      const pulse=(1-gap/2.5)*Math.min(1,.36+this.s.jig*.46);
      this.pressure+=.176*pulse;
      if(this.s.jig>1.11&&this.t-(this.warningAt??-9)>8){
        this.warningAt=this.t;
        this.yell('光环在晃，别来回切！','panic',()=>!this.heating||this.t-this.warningAt>2.6);
      }
    }
    if(this.phase==='close'&&(this.closed||this.closing?.done)&&!tight){this.running=true;this.s.heating[LOT.WEST2]=1;}
    this.turns++;
  }
  step(dt){
    const G=this.G,s=this.s,p=s.spot;
    if(this.cine)return;
    this.jet=Math.max(0,this.jet-dt);
    this.timeOn+=s.tight?0:dt;this.timeTight+=s.tight?dt:0;
    const full=this.running,perf=full?1:this.phase==='close'?.962:this.exhausted?.774:this.joined?.621:this.route?.432:.175;
    if(!s.tight&&this.delivery<perf)this.delivery=Math.min(perf,this.delivery+dt*(full?.55:.015));
    s.feed=this.delivery>=perf?0:full?4.8:.236;
    s.warmK=this.hard?.57:.47;
    if(s.tight)this.stalled+=dt;else this.stalled=0;
    if(this.coolingPipe&&!this.coolingPipe.done&&!this.coolingPipe.st&&Math.random()<dt*8){
      G.fx.steam(this.coolingPipe.pos,2,{s1:.83,a:.21});
    }
    if(this.closing&&!this.closed)this.open=1-.93*(this.closing.st+this.closing.p)/2;
    if(!p)return;
    this.v=damp(this.v,this.speed(),9,dt);p.a-=this.v*dt;
    this.cycle+=this.v*dt/TAU;
    const v=this.magnetic&&!this.magnetic.done?1:this.split&&!this.joined?.65:0;
    this.separation=damp(this.separation,v*1.59,this.joined?2.28:2.7,dt);
    const twin=this.twinAngle;
    if(twin!=null){
      if(!this.secondLobe)this.secondLobe=s.open(9,0,0,0);
      const b=this.secondLobe;
      b.a=twin;b.cm=(2.16+12*this.pressure)*clamp(this.separation/.55);b.busy=1;
    }else if(this.secondLobe){this.secondLobe.off=0;this.secondLobe=null;}
    const rate=(this.joined?.045:v?.039:.031)*(this.hard?1.117:1);
    this.pressure=clamp(this.pressure+(s.tight?-.083:rate)*dt);
    this.peakPressure=Math.max(this.peakPressure,this.pressure);
    const q=wrap(p.a-SHOE),x=wrap(p.a-TILE);
    const throwCM=this.looseShoe?this.shoe.sk*lerp(this.hard?9.66:8.88,1.9,s.tk)*Math.exp(-q*q/.094):0;
    const offset=2.7+18.34*this.pressure+throwCM;
    p.cm=damp(p.cm,s.safe>.1?1:offset,12,dt);
    p.hot=this.joined?1.39:1.04;
    if(twin!=null&&Math.abs(wrap(twin-TILE))<.29&&this.row&&!this.row.done){
      this.rowHeat=clamp((this.rowHeat||0)+dt*.42);
      if(Math.random()<dt*18)G.fx.spark(this.row.pos,2,2.2,[3,1.2,.21]);
    }
    if(!this.replaced){
      const hot=Math.abs(x)<.256;
      this.alertBrick=this.ahead(TILE)<.5*Math.PI&&this.protection<1;
      this.th=damp(this.th,hot?1.02:this.alertBrick?.82:.16,2.78,dt);
      if(hot&&!this.hitTile){
        this.hitTile=true;this.passed++;
        if(this.protection>0)this.protection--;
        else this.breach();
      }
      if(!hot)this.hitTile=false;
      if(this.alertBrick&&Math.random()<dt*7)G.fx.spark(this.bad.position,2,1.9,[4,1.5,.5]);
    }
    if(this.looseShoe&&Math.abs(q)<.29&&Math.random()<dt*33)G.fx.spark(this.shoe.a(),4,2.1);
    if(Math.random()<dt*13)G.fx.spark(polar(p.a,R+.12,.12),2,1.55,[5.5,3.4,1.7]);
    if(this.choice==='cool'&&this.coolLap!=null)this.extraLap=this.cycle-this.coolLap;
    if(this.leakT>0)this.leakT-=dt;this.lk=this.leakT>0;
    if(this.launch&&!this.launch.done){
      if(this.inBand&&!this.inBefore){A.clang(.73);G.hud.buzz([15,45,22]);}
      this.inBefore=this.inBand;
      this.goal=this.inBand?'现在拉盖！':this.choice==='cool'&&this.extraLap<1?'等下一圈':'白斑进线再拉';
    }
  }
  breach(){
    const G=this.G;
    this.breaches++;this.th=1;G.kickCam=1.2;A.arc(1);A.dark(.5);
    G.fx.spark(this.bad.position,20,2.2,[6,2.3,.21]);
    if(this.breaches>=2){G.lose('tile');return;}
    this.pressure=clamp(this.pressure+.13);
    this.yell('烧穿了！再挨一下这面墙就没了！','panic',()=>this.replaced||this.protection);
  }
  onGraze(){this.pressure=.19;}
  ventMiss(){
    this.slips++;this.pressure+=.16;this.leakT=1.08;
    this.G.note('没进线，等下一圈',this.mouth,1);A.arc(.85);
    if(this.slips>2)this.G.lose('gate');
  }
  eject(){
    this.s.spot=null;this.exhausted=true;this.open=1;this.jet=4.4;this.pressure=.13;
    this.goal='把热送过江';
    const G=this.G;G.kickCam=.73;G.hud.buzz([35,44,64]);
    G.fx.spark(this.mouth,26,3.2,[4.6,2.2,.6]);A.burst();
  }
  top(){
    if(this.exhausted)return {measure:'江北供暖',main:Math.round(this.delivery*100),unit:'%',bar:this.delivery,rate:0,rateLabel:''};
    return {measure:'炉墙热度',main:Math.round(this.pressure*100),unit:'%',bar:this.pressure,rate:0,
      rateLabel:'',low:this.pressure>.74};
  }
  adv(){
    if(this.cine)return {t:'',want:0};
    const s=this.s;
    if(this.closed)return {t:s.tight?'送电开泵':'',want:0};
    if(!s.tight&&this.needTight)return {t:this.phase==='close'?'稳环合盖':this.looseShoe&&this.aheadShoe?'稳住磁靴':'稳环降温',want:0};
    if(s.tight&&this.releaseTight&&this.phase!=='close')return {t:'送电散热',want:0};
    return {t:'',want:0};
  }
  act(){return this.cine?{stuck:true}:{};}
  why(w){return {tile:'裂砖第二次被烧穿了',gate:'热气漏光了，江北还在挨冻'}[w];}
  reading(w){return {tile:'先换砖，或先扶磁靴，再赶紧给裂砖打胶。',gate:'选抓钳，等白斑进了白线再拉。',wall:'炉墙发红就稳环，光退开了再送电。',coil:'线圈发热要切回送电，让它凉下来。'}[w]||super.reading(w);}
  grade(){
    // 余热代价取白斑在墙边多走了几圈，停在演出或检修屏里没有热斑就不会再扣。
    return clamp(1-.43*this.breaches-.33*this.slips-.47*clamp((this.cycle-11.5)/3.4)-.15*clamp((this.peakPressure-.77)/.2));
  }
  brag(){return this.breaches?'补住了一处烧穿的墙':'江北的暖气泵转起来了';}
  draw(p){
    const G=this.G;if(G.over||this.cine||G.hud.calling)return;
    const g=p.g;
    if(!G.cur&&G.ct>.91&&this.alertBrick&&!this.replaced){
      const a=G.scr(this.bad.position);
      g.save();p.arc(a.x,a.y,28+3*Math.sin(G.now*14));p.ink(4,red,.8);g.restore();
    }
    if(this.launch&&!this.launch.done&&G.cur===this.launch){
      const B=G.hud.box.bite,x=B.x,y=B.t+20,w=Math.min(196,G.w*.31),d=this.ahead(PORT);
      g.save();g.fillStyle='rgba(5,18,28,.9)';g.beginPath();g.roundRect(x-w/2-7,y-9,w+14,21,7);g.fill();
      g.fillStyle=green;g.fillRect(x-w/2,y-3,w*SEG/TAU,8);
      const u=x-w/2+w*clamp(d/TAU);
      g.beginPath();g.arc(u,y,6,0,TAU);g.fillStyle='#fff';g.fill();
      g.restore();
    }
    if(this.scoreTag&&G.ct>.81&&!G.cur&&!G.hard){
      for(const [f,label,dy] of this.scoreTag){
        if(f.done||f.dead||!this.shown(f))continue;
        const a=G.scr(f.a());g.save();text(g,label,a.x,a.y+dy,ink,12);g.restore();
      }
    }
  }
  mini(g,ui){
    ui.plate(g);
    const s=this.s,p=s.spot;
    g.save();g.beginPath();g.arc(33,33,28.5,0,TAU);g.strokeStyle='#81919b';g.lineWidth=2.4;g.stroke();
    ui.loop(g);g.strokeStyle=aqua;g.lineWidth=3;g.stroke();
    const arc=(a,span,r,c,width)=>{
      g.beginPath();g.arc(33,33,r,-a-span,-a);g.strokeStyle=c;g.lineWidth=width;g.stroke();
    };
    if(!this.replaced)arc(TILE-.145,.29,28.5,this.alertBrick?red:ink,6);
    if(this.looseShoe)arc(SHOE-.118,.236,28.5,red,5);
    if(this.loose)arc(PORT,SEG,28.5,this.inBand?green:'#e3f6ff',4.2);
    for(const a of [p?.a,this.twinAngle]){
      if(a==null||!p)continue;
      const r=ui.rr(s.out(a));
      arc(a-.15,.3,r,'white',5.2);
      const x=33+Math.cos(a)*r,y=33-Math.sin(a)*r;
      g.beginPath();g.arc(x,y,3.8,0,TAU);g.fillStyle='white';g.fill();
    }
    if(this.exhausted){
      text(g,'江北泵',84,12,green,12);
      const a=this.running?this.G.now*7:Math.sin(this.G.now*19)*.083;
      g.translate(85,39);g.rotate(a);
      for(let i=0;i<5;i++){g.fillStyle=this.running?green:aqua;g.fillRect(-2,-13,4,11);g.rotate(TAU/5);}
    }else{
      text(g,s.tight?'稳环':'送电',86,15,s.tight?aqua:ink,12);
      text(g,'线圈',86,33,'#b1ccdd',11);
      text(g,Math.round(s.heat*100)+'%',86,48,s.heat>.64?red:green,13);
    }
    g.restore();
  }
}
