// 追赶与关火共用同一根左手指。泵开着盖时不能再点火；进最后一段以前先看够不够滑。
import { V, clamp, damp } from '../kit.js';
import { Ep, A, GO, COLD, fit, word, line, keep } from './ep.js';
import { W, H, RED, INK } from './orbit.js';
import { Rendezvous } from './night.js';
import { U } from './glsl.js';
import L from './layout.js';
import { Bench, vibrationAt, PUMP, PIPE } from './e2-bench.js';

const RANGE=535, THRESHOLD=5;
const white='#f5f1e0',gold='#f6bd53';
// 大小图同一条刻度。白点是此刻关火的预计滑行终点，绿圈两边就是两道判定线。
function projection(distance,span,range,start,goal,radius){
  const extra=distance-range;
  return extra>0 ? goal-radius-(goal-radius-start)*clamp(extra/Math.max(45,span-range))
    :goal-radius-2*radius*Math.max(-1.07,extra/range);
}
const stops=(g,s,x,y,c=white)=>{
  g.font='800 11px "Noto Sans SC",sans-serif';g.textAlign='center';g.textBaseline='middle';
  g.fillStyle=c;g.fillText(s,x,y);
};
function station(g,x,y){
  g.save();g.translate(x,y);g.fillStyle='#84aeff';
  for(const d of [-1,1])g.fillRect(-5,d*6-2,12,4);
  g.fillStyle='#e6eeef';g.fillRect(-8,-2,16,4);g.fillRect(-1,-7,2,14);
  g.restore();
}
function ship(g,x,y,fire){
  g.save();g.translate(x,y);g.fillStyle=white;
  g.beginPath();g.moveTo(8,0);g.lineTo(-5,-4);g.lineTo(-4,4);g.closePath();g.fill();
  if(fire){g.fillStyle='#67eaff';g.beginPath();g.moveTo(-15,0);g.lineTo(-5,2);g.lineTo(-5,-2);g.fill();}
  g.restore();
}
export class Pursuit extends Ep {
  constructor(G,id){
    super(G,id);
    Object.assign(this,{on:true,live:false,P:1,q:.10,shock:0,route:'',catchSide:'',
      phase:'start',gap:217,furthest:217,velocity:0,tank:100,life:0,grade:0,flameT:0,
      rescues:0,pressureTrips:0,brakeTrips:0,recovery:'',offs:0,restarts:0,wait:6.2,lastChange:-20,heat:0,testPressure:0,
      beat:0,goal_:'稳住油管',more:'震动到泵前就关火',silent:0,
      travel:0,pass:1,cutMark:null,clearance:this.hard?58:90});
    this.badPipe=Math.floor(Math.random()*3);
    this.bench=new Bench(this);
    this.s.T=[.4,.44,.36];this.s.fuel=240;this.s.v=.58;
  }
  setPhase(phase,goal,k){
    this.phase=phase;this.goal_=goal;this.grade=k;
  }
  add(f){
    if(this.pumpJobs&&!this.sealed)this.pumpJobs.push(f);
    return super.add(f);
  }
  get accessible(){return !this.recovery&&(this.sealed||!this.vent&&!this.opened);}
  get servicing(){return !!this.vent&&!this.sealed;}
  get pumpProgress(){
    // 泄压、开盖、取叶片、清理切口、排断齿、补齿、校轴、装塞、注油、试转、合盖共 22 步。
    return clamp((this.pumpJobs||[]).reduce((n,f)=>n+(f.done?f.steps.length:f.st+f.p),0)/22);
  }
  get coasting(){return Math.max(0,Math.floor((RANGE-this.gap)/2.04));}
  get jam(){return !this.freeBlade&&!this.trapped;}
  get closing(){return this.phase==='align';}
  get braking(){return this.velocity>0?this.velocity*this.velocity/(2*this.brake):0;}
  get forecast(){return this.gap-this.braking;}
  get brake(){return this.hard?26:23;}
  get green(){return this.closing&&this.on&&this.forecast<=this.clearance&&this.forecast>=-1;}
  get urgentOff(){
    return this.on&&(this.jam&&this.q>=4.40||this.trapped&&!this.freeBlade&&this.heat>.72||this.preOpen&&!this.opened&&this.gap<248);
  }
  get urgentOn(){
    return !this.on&&this.accessible&&!this.safe&&!this.closing&&
      ((this.gap>(this.freeBlade?479:385)&&this.flameT>2.5)||this.preOpen&&this.gap>=284);
  }
  // 先把这次滑行的余量追出来。开盖以后不能靠点火补救。
  get readyToCut(){return this.preOpen&&!this.on&&this.gap<284;}
  get danger(){if(this.phase==='trial')return this.testPressure;return this.jam?clamp(this.q/THRESHOLD):this.trapped&&!this.freeBlade?this.heat:0;}
  still(f){return this.on&&!!f.quiet&&!f.aid;}
  why(){return '先关火，手上的活能接着做';}
  press(on){
    if(on===this.on)return true;
    if(this.safe||!this.live||this.end)return false;
    if(on&&!this.accessible)return false;
    const G=this.G;
    const t=this.life-this.lastChange;
    this.on=on;this.cut=!on;this.flameT=0;
    if(on){
      if(this.closing){this.catching=false;this.lit=false;}
      this.restarts++;
      // 每次开阀都要重新充填；刚关立刻再开，管内的油来不及回流。
      this.tank-=t<1.4?3.1:.75;
      A.ignite();G.flash=.14;G.shake=5;
      G.fx.fire(V(L.lip,0,.18),4,.76);
    }else{
      this.offs++;A.cut();G.shake=0;
      if(this.jam&&this.q>=THRESHOLD){
        if(!this.rescues){
          this.rescues++;this.gap+=26;this.q=THRESHOLD-1.28;
          G.note('退了一节',PUMP,3);A.clang(.7);
        }
        else if(this.shock>0){
          this.stop('泵盖第二次被顶开了','震动只能退一次。先把松动的管子夹住，再追。');
        }
        this.shock=0;
      }
      if(this.phase==='trial'){
        if(this.testPressure>=.55){this.proved=true;A.clang(1);G.fx.steam(V(.16,.83,.78),22,{s1:.4,a:.37});}
        else this.say('还没试出油压，再点一下。','alert',()=>this.on);
      }
      if(this.closing){
        this.cutMark=this.forecast;
        if(this.cutMark>this.clearance){this.short=true;this.shortCuts=(this.shortCuts||0)+1;}
        else if(this.cutMark>=-1){this.catching=true;A.clang(.5);}
      }
    }
    this.lastChange=this.life;
    return true;
  }
  flame(){return this.on&&!this.safe?.14+.86*this.P:0;}
  stop(reason,help){
    if(this.end)return;
    this.end=reason;this.more=help;
    A.alarm();this.G.jolt(.7);
  }
  trip(kind){
    const G=this.G,oil=kind==='pressure';
    if(oil?this.pressureTrips++:this.brakeTrips++){
      if(oil)this.stop('第二次超压，油泵破了','油压进入绿格就关火，别等到红线。');
      else this.stop('又飞过了空间站','白点进绿圈就关火。关早了还能补推一下。');
      return;
    }
    // 先离开试泵与对齐判定，再断油。保护性停机不可算作玩家的合格关火。
    this.recovery=kind;this.recoil=0;
    this.phase=kind;this.grade=oil?.848:.942;
    this.catching=this.short=this.lit=false;
    this.on=false;this.P=0;this.cut=true;this.flameT=0;
    this.testPressure=0;this.velocity=0;
    if(!oil)this.gap=0;
    G.hud.hold(false);G.flash=.27;
    A.cut();A.burst();G.jolt(.42);
    G.hud.buzz([33,54,27]);
    this.goal_=oil?'换泄压芯':'扶正制动喷口';
    this.yell(oil?'泄压芯顶出来了！还好带了备用的。':'飞过头了！备用喷口把咱们推开了。','panic',
      ()=>!this.recovery||this.recoil>3.7);
  }
  spread(dt){
    const G=this.G;
    if(this.freeBlade){this.heat=0;this.q=0;return;}
    if(this.trapped){
      this.heat=clamp(this.heat+dt*(this.on?(this.hard?.116:.094):-.151));
      if(this.heat>=1)this.stop('泵盖被震飞了','黄圈快满时关火，等它落下去再追。');
      return;
    }
    if(!this.on)return;
    const before=this.q;
    const fast=!this.strap?.done?.345:!this.wrapped?.done?.173:.128;
    const speed=fast*(this.hard?1.14:1)*(this.bolts?.done?.89:1);
    this.q+=speed*this.P*dt;
    if(Math.floor(before)<Math.floor(this.q)){
      const at=vibrationAt(this.q);
      G.fx.spark(at,8,1.5,[2.2,1.36,.3]);A.clang(.48);G.shake=Math.max(G.shake,2.6);
    }
    if(this.q>=THRESHOLD){
      if(!this.shock){A.alarm();G.hud.buzz([16,40,18]);this.yell('泵盖跳起来了！快关火！','panic',()=>!this.on);}
      this.shock+=dt;G.shake=Math.max(G.shake,6);
      if(this.shock>=2)this.stop('震动冲进油泵了','看螺丝抖到哪了。泵盖开始跳，赶快关火。');
    }
  }
  chase(dt){
    const G=this.G,live=this.on;
    if(this.recovery){
      this.recoil+=dt;
      // 制动器的备用喷口只带船退出近距离交会区。要再次追齐仍需点火、关火。
      const reverse=this.recovery==='brake'?Math.max(0,1-this.recoil/3.64):0;
      this.velocity=-(2.04+92*reverse);
      this.gap-=this.velocity*dt;
      if(this.gap>=RANGE)this.stop('空间站飞出追赶范围了','把损坏的零件修好，再点火追上去。');
      return;
    }
    if(this.phase==='trial'){
      const was=this.testPressure;
      this.testPressure=clamp(this.testPressure+dt*(this.on?(this.hard?.24:.217):-.17));
      if(was<.55&&this.testPressure>=.55){A.beep();G.hud.buzz([14,50,28]);}
      if(this.testPressure>=1){this.trip('pressure');return;}
    }
    if(this.phase==='trim'){
      // 偏着打出去的推力要分一部分用来修正侧滑，位置仍在变。
      this.velocity=damp(this.velocity,live?35:-2.04,2.5,dt);
      this.gap-=this.velocity*dt;
      if(this.gap<0)this.stop('推力还歪着，飞过头了','离得近时先关火，摆正推力杆再补推。');
      else if(this.gap>RANGE)this.stop('空间站飞出追赶范围了','合好泵盖就点火追。');
      return;
    }
    if(this.closing){
      const speed=this.hard?50:48,v0=this.velocity;
      if(live)this.velocity=Math.min(speed,this.velocity+dt*43);
      else this.velocity=Math.max(0,this.velocity-dt*this.brake);
      this.gap-=(v0+this.velocity)*.5*dt;
      if(this.gap< -1){
        this.trip('brake');return;
      }
      if(this.green&&!this.lit){this.lit=true;A.beep();G.hud.buzz([14,38,22]);}
      if(!live&&this.velocity<=.01){
        if(this.catching){
          this.safe=true;this.goal_='并排飞行';
        }else{
          this.gap+=dt*2.04;
          if(this.short){this.short=false;this.say('还差一点，再补一下。','alert',()=>this.on);}
        }
      }
      return;
    }
    const factor=clamp(G.e.press*G.e.pump,.24,1);
    // 维修时两条航迹还隔着高度。贴近以后沿站侧伴飞，不能凭追得快就跳过关机检查。
    this.velocity=damp(this.velocity,live?factor*(this.preOpen?15:8.2):-2.04,2.7,dt);
    this.gap=Math.max(84,this.gap-this.velocity*dt);
    if(this.gap>=RANGE)this.stop('空间站飞出追赶范围了','点火追近些，停下来再修。别让距离超过 535 米。');
  }
  step(dt,real){
    this.sync();
    const G=this.G,s=this.s;
    if(this.silent>0){this.silent=Math.max(0,this.silent-real);return;}
    if(!dt||!this.live||this.safe||this.end)return;
    this.life+=dt;this.flameT+=dt;
    this.cut=!this.on;
    this.P=damp(this.P,this.on?1:0,this.on?5:8,dt);
    if(this.on)this.travel+=dt;
    this.spread(dt);this.chase(dt);
    this.furthest=Math.max(this.furthest,this.gap);
    const leak=G.e.leak||0;
    this.tank=Math.max(0,this.tank-dt*((this.on?(this.closing?1.28:1.04):.021)+leak));
    if(!this.tank&&!this.safe)this.stop('追赶的油用光了','点火追一段，关火修一阵。刚熄火就重启最耗油。');
    s.fuel=2.4*this.tank;s.thrust=this.P*G.e.press*G.e.pump;
    s.v=clamp(1-this.gap/RANGE);s.t=this.life;
    for(let i=0;i<2;i++)s.spd[i]=damp(s.spd[i],this.P*(i?.99:.89)*G.e.pump,3.7,dt);
    for(let i=0;i<3;i++)s.T[i]=damp(s.T[i],.16+[.34,.46,.36][i]*this.P,this.on?.66:.31,dt);
    if(!this.on&&this.closing&&!this.velocity&&!this.safe&&this.gap>=RANGE)this.stop('第二次机会也错过了','合上泵盖后，点火追到绿圈再关火。');
    if(this.shaft&&!this.shaft.done)s.ice[0]=.81;else s.ice[0]=0;
    if(this.on&&!this.freeBlade&&(this.beat-=dt)<=0){
      this.beat=.48-.29*this.danger;
      A.tn(61+this.danger*52,.088,.22+.18*this.danger,'sine',48,0,0,1);
    }
    if(this.urgentOff&&!this.shock&&!this.soundOff){this.soundOff=true;A.beep();}
    if(!this.urgentOff)this.soundOff=false;
    if(this.urgentOn&&!this.soundOn){this.soundOn=true;A.alarm();}
    if(!this.urgentOn)this.soundOn=false;
  }
  get objective(){
    if(!this.live||this.safe)return this.goal_;
    if(this.phase==='trial')return !this.on?'点火试泵':this.testPressure>=.55?'油压够了，关火':'到绿格关火';
    if(this.phase==='trim')return !this.on&&!this.trimRod?'点火追上去':this.on&&this.gap<138?'关火稳住':this.goal_;
    if(this.closing){
      if(this.on)return this.green?'现在关火':this.forecast<0?'冲得太快':'白点进圈关火';
      return this.catching?'跟上了':this.velocity>0?'滑向空间站':'点火追上去';
    }
    if(this.urgentOff)return this.preOpen&&this.gap<248?'关火开泵盖':'关火止震';
    if(this.urgentOn)return '点火追近些';
    if(this.preOpen&&!this.opened&&this.on)return '追到近处关火';
    return this.goal_;
  }
  get goal(){return this.objective;}
  get gauge(){
    if(this.servicing){
      const k=this.pumpProgress;
      return {v:Math.floor(100*k),name:'修泵',unit:'%',bar:k,low:this.coasting<22};
    }
    if(this.phase==='trial')return {v:Math.floor(this.testPressure*100),name:'试泵油压',unit:'%',bar:this.testPressure,low:this.testPressure>.8};
    const d=this.gap;
    return {v:Math.max(0,Math.ceil(d)),name:'距空间站',unit:'米',bar:clamp(1-d/RANGE),low:d>390};
  }
  get progress(){
    if(this.safe)return 1;
    return this.closing?.932+.066*clamp(1-this.gap/this.from):this.grade;
  }
  get urge(){return this.green||this.phase==='trial'||this.preOpen&&!this.opened&&this.on&&this.gap<248;}
  act(){
    let advice='';
    if(this.phase==='trial')advice=this.on?(this.testPressure>=.55?'关火！':'看油压'):'点火试泵';
    else if(this.phase==='trim')advice=this.on?(this.gap<138?'关火稳住':''):'点火追';
    else if(this.closing)advice=this.on?(this.green?'关火！':''):this.catching||this.velocity>0?'':'点火追';
    else if(this.urgentOn)advice='点火追';
    else if(this.urgentOff)advice='关火止震';
    else if(!this.on&&this.gap>271&&this.accessible&&this.danger<.66&&!this.freeBlade&&this.flameT>2.5)advice='点火追近';
    const locked=!this.accessible;
    return {v:this.danger,line:.83,on:this.on,want:false,even:true,advice,
      now:!!advice,stuck:locked?this.recovery?'先把这处修好':this.opened?'泵盖还没合上':'正在放油，不能点火':'',cost:locked?this.recovery?'保护停机':'开泵检修':this.on?this.freeBlade?'追赶中':'油泵在抖':'滑行'};
  }
  get mini(){return g=>this.drawMap(g);}
  drawMap(g){
    const k=this.closing, low=this.tank<24;
    g.save();g.fillStyle='rgba(6,15,24,.9)';g.beginPath();g.roundRect(0,0,W,H,7);g.fill();
    if(this.display&&!this.display.done&&Math.sin(this.G.now*9)<.49){stops(g,'仪表断电',W*.5,H*.5,gold);g.restore();return;}
    const jitter=this.gyro&&!this.gyro.done?.94*Math.sin(this.G.now*18):0;
    g.translate(0,jitter);
    const x=k?projection(this.gap,this.from,this.clearance,14,97,13):clamp(97-78*this.gap/RANGE,14,100);
    const curve=(a,y,col,offset)=>{
      g.strokeStyle=col;g.lineWidth=1.6;g.beginPath();g.moveTo(a,y+9);
      g.quadraticCurveTo(44,y-2,104,y+offset);g.stroke();
    };
    curve(9,27,'#82cffa',3);curve(9,k?30:39,white,2);
    station(g,98,29);
    const delta=this.phase==='trim'&&this.trimRod&&!this.trimRod.done&&!this.trimRod.st?6.3:0;
    ship(g,x,k?35:43+delta,this.on);
    if(k){
      const target=projection(this.forecast,this.from,this.clearance,14,97,13);
      g.beginPath();g.arc(97,35,13,0,Math.PI*2);g.lineWidth=3;
      g.strokeStyle=GO;g.stroke();
      g.beginPath();g.arc(target,35,3.5,0,Math.PI*2);g.fillStyle=white;g.fill();
      stops(g,this.catching?'并排':this.green?'已进圈':'航迹',W*.5,10,this.green?gold:white);
    }else if(this.servicing){
      stops(g,'能滑 '+this.coasting+' 秒',W*.5,10,this.coasting<22?RED:COLD);
    }else{
      stops(g,this.recovery?'保护停机':'燃料 '+Math.ceil(this.tank)+'%',W*.5,10,low?RED:INK);
    }
    if(!k&&!this.freeBlade){
      for(let i=0;i<6;i++){
        g.fillStyle=i<Math.ceil(6*this.danger)?(this.danger>.81?RED:gold):'#35444f';
        g.fillRect(10+16.5*i,55,13,5);
      }
    }
    const title=k?'油 '+Math.ceil(this.tank)+'%':this.servicing?'合盖后再追':this.freeBlade?this.on?'油泵在转':'泵已停稳':this.shock?'关火！':
      this.trapped?'泵里有碎片':this.on?'震动在传':'震动停了';
    stops(g,title,W*.5,H-9,this.shock?RED:this.on?gold:COLD);g.restore();
  }
  eye(v){
    const h=this.G.hud,b=h.box;
    if(v==='night'&&this.night)return this.night.eye(h);
    if(!b)return null;
    if(v==='feeds'||v==='rotor'){
      const scan=v==='feeds'?PIPE:PUMP;
      return {look:scan.toArray(),s:v==='feeds'?Math.min(h.W*.28,h.H*.43):Math.min(h.W*.287,h.H*.46),
        x:h.W*.50,y:h.H*(v==='feeds'?.406:.365),n:[0,.02,1]};
    }
    if(v!=='all')return null;
    if(this.eid!==b.id){
      const sites=[[-3.5,0,.16,.63],[-2.86,.80,.16,.68],[-2.67,-.87,.16,.63],[-1.32,.88,.24,.7],
        [-1.31,-.83,.22,.86],[-.41,.0,.18,.8],[.38,.8,.18,.58],[.45,-.84,.18,.51],
        [2.14,.79,.21,.62],[2.04,-.86,.21,.53],[2.37,.09,.17,.94]];
      this.eid=b.id;
      this.viewport={...fit(h,sites,[-.38,0],h.H<330?26:32),look:[-.38,0,0]};
    }
    return this.viewport;
  }
  draw(p){
    if(this.G.over||this.G.hud.calling||!this.live)return;
    keep(p);this.bench.paint(p);
    if(this.closing)this.landing(p);
    if(this.phase==='trial')this.testGauge(p);
    p.g.restore();this.pointer(p);
  }
  testGauge(p) {
    const G=this.G,g=p.g,x=G.w*.52,y=(G.hud.box.solid[3].t+32)*.5,u=this.testPressure;
    const w=Math.min(277,G.w*.37),a=x-w*.5;
    g.fillStyle='rgba(5,18,27,.94)';g.beginPath();g.roundRect(a-14,y-40,w+28,81,12);g.fill();
    word(p,x,y-20,this.objective,u>.76?gold:GO,17);
    g.fillStyle='#61707b';g.fillRect(a,y,w,15);
    g.fillStyle=GO;g.fillRect(a+w*.55,y,w*.45,15);
    g.fillStyle=RED;g.fillRect(a+w*.96,y,w*.04,15);
    g.fillStyle=white;g.fillRect(a+u*w-3,y-4,6,23);
    word(p,x,y+29,'油压',COLD,12);
  }
  landing(p){
    const G=this.G,g=p.g;
    const x=G.w*.51,y=(G.hud.box.solid[3].t+40)*.5;
    const w=Math.min(330,G.w*.46),left=x-w*.5+22,right=x+w*.5-36,r=24;
    const sx=projection(this.gap,this.from,this.clearance,left,right,r);
    const px=projection(this.forecast,this.from,this.clearance,left,right,r);
    g.fillStyle='rgba(4,18,26,.965)';g.beginPath();g.roundRect(x-w/2,y-46,w,92,14);g.fill();
    line(p,[{x:x-w*.5+16,y:y+12},{x:right,y:y+12}],'#6e93a1',1,2);
    g.fillStyle='rgba(84,236,181,.22)';g.beginPath();g.arc(right,y+12,r,0,Math.PI*2);g.fill();
    g.strokeStyle=GO;g.lineWidth=2;g.stroke();
    station(g,right,y+12);ship(g,sx,y+12,this.on);
    line(p,[{x:sx,y:y+12},{x:px,y:y+12}],'#f5e3ae',1,2,[4,5]);
    g.beginPath();g.arc(px,y+12,6,0,Math.PI*2);g.fillStyle=white;g.fill();
    g.strokeStyle='#071217';g.lineWidth=1.5;g.stroke();
    word(p,x,y-22,this.catching?'跟上了':this.green?'关火！':this.objective,this.green?gold:GO,17);
  }
  frame(dt){
    const G=this.G;
    if(G.state!=='play'||G.over||this.approach){U.uWv.value.z=0;return;}
    this.bench.frame(dt);
    const p=vibrationAt(this.q);
    U.uWv.value.set(p.x,p.y,this.on&&!G.cur&&!this.freeBlade?.026:0,0);
  }
  sound(live){
    A.loop('quake',live&&this.on&&!this.freeBlade?.25+.42*this.danger:0);
    if(this.silent>0)A.quiet();
  }
  flows(){
    if(!this.on||!this.live||this.freeBlade||this.G.cur)return;
    if(Math.random()<.12)this.G.fx.spark(vibrationAt(this.q),1,1.5,[3.1,1.2,.22]);
  }
  get last(){return 'night';}
  after(dt,t){
    const G=this.G;
    if(G.state!=='win')return;
    if(!this.night){
      this.night=new Rendezvous('parallel');this.root.add(this.night.root);
      G.view='night';G.ct=1;G.fx.a.length=0;
    }
    this.night.step(t);
  }
  gone(){U.uWv.value.set(0,0,0,0);}
  log(){return [this.phase,this.route,this.catchSide,this.gap.toFixed(1),this.tank.toFixed(1),this.danger.toFixed(2),this.on?1:0].join(' ');}
}
