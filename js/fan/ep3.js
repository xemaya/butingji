// 05-3 平流层危机。高度换转速，拉平后靠惯性点火。第一次着半圈，第二次要在点火口亲手打出火花。
import { V, TAU, sm, clamp, damp } from '../kit.js';
import { S as A } from './audio.js';
import { G } from './game.js';
import { Flight, grip, add, wall, peak } from './rule.js';
import { Gate, Line, Lock, Pump, Seal } from './faults.js';
import { repair } from './work.js';
import { Rime, Spark, RotorCheck, build, animate, style } from './e3-hardware.js';

export const MARK=.676,DROP=.536,DIVE=-3.6,GLIDE=-.62,KICK=.127;
const cool='#9cf4dc',amber='#ffcf7c',danger='#ff9476';
const free=()=>!G.leave&&!G.cur&&!grip.touch;
const working=f=>f&&!f.dead&&!f.done;
const taken=f=>f.done||f.st>0;
function remove(f){
  if(!working(f))return;
  if(G.cur===f){G.free();G.cur=null;G.go(.36);}
  if(G.focus===f)G.focus=null;
  f.retired=true;f.gone?.();f.dead=true;
  G.faults=G.faults.filter(o=>o!==f);
}
function job(pos,label,ops,model,hints,form,opts={}){
  const art=['coupler','glass','light','hose','scrap'].includes(form)?form:undefined;
  return style(repair(pos,label,ops,{model,hints,art,...opts}),form);
}
function* finish(f){
  const r=G.rule;r.job=f;
  yield ()=>f.done;
  r.done++;r.record(f.label);yield free;r.job=null;
}
function* fix(...args){yield* finish(job(...args));}
function driveLabel(dive){
  const h=G.hud;
  h.P.flip=dive?['俯冲','拉平']:['加速','减速'];
  h.palText();
}

export class Relight extends Flight{
  constructor(g,s){
    super(g,s);
    s.v=s.low=94;s.heat=.29;s.km=s.total=43.2;s.flame=0;s.half=0;s.rpm=.38;s.core=.44;
    Object.assign(this,{
      thick:Math.random()<.54,fire:0,n1:.31,armed:false,ready:false,drop:DROP,lostLift:0,
      phase:'battery',route:'',mist:null,tries:0,done:0,events:[],choice:null,
      patience:28,trophy:0,flashT:0,errs:0,climbed:false,vent:false,
      road:[wall(8.4,1.32,26),peak(1.7,36)],
    });
    build(this,g);
  }
  get cold(){return this.fire===0;}
  get hold(){return this.trophy>0;}
  get busyHands(){return this.pathActive&&(!this.s.ease||!this.ready)&&!this.G.cur;}
  get path(){return this.fire<2;}
  get loud(){return this.fire<2||this.fogged;}
  get swift(){return 4.1;}
  get push(){
    if(this.fire)return .102;
    return KICK*(this.cleaned||this.shed?1:this.thick?.64:.93)*
      (this.opened?1:.84)*(this.dryShaft?1:.91)*(this.shutter?1:.89);
  }
  record(name){
    const s=this.s;
    this.events.push({name,t:+s.elapsed.toFixed(2),v:+s.v.toFixed(1),km:+s.km.toFixed(2),
      rev:+this.n1.toFixed(2),heat:+s.heat.toFixed(2),level:s.ease,fire:this.fire});
  }
  get clogged(){return this.thick&&!this.cleaned&&!this.shed;}
  get pathActive(){return this.phase==='dive';}
  get falling(){return (this.phase==='dive'||this.phase==='vent')&&!this.s.ease;}
  spin(){return this.n1;}
  heating(d){
    if(!this.fire)return -.03;
    if(this.fire===1)return this.falling?.012:this.s.ease?.004:.021;
    return d;
  }
  damage(){
    if(this.fire<2)return {lift:this.fire?.81:0,band:0};
    let lift=0,band=0;
    for(const f of this.G.faults)if(working(f)){
      const v=1-.53*clamp((f.st+f.p)/f.steps.length);
      lift+=(f.resist??.04)*v;band+=(f.hotBand??.015)*v;
    }
    return {lift:Math.min(.88,lift),band:Math.min(.16,band)};
  }
  age(dt){
    let delay=0;
    for(const f of this.G.faults)if(working(f)&&f.id!=='plug')delay+=Math.max(0,f.t-26)*.019;
    this.overdue=Math.min(this.fire===2?.39:.24,delay);
  }
  climb(){
    const s=this.s;
    if(this.fire<2){
      if(this.falling)return {dive:DIVE-this.overdue};
      if(this.lostLift>0)return {glide:GLIDE-3.19*this.lostLift};
      if(!this.fire)return {glide:GLIDE-this.overdue};
      if(s.surge>0)return {hot:-5.4};
      return {half:(s.ease?-.091:.14)-this.overdue-(this.supply&&!this.supply.done?.21:0)};
    }
    const c=super.climb();
    if(!s.ease&&s.surge<=0&&s.v<40)c.gain=.60;
    if(!s.ease&&this.fresh>0&&s.surge<=0)c.gain=(c.gain||0)+.49;
    return c;
  }
  pace(v){
    if(this.fire<2)return this.falling?.26:.15;
    return super.pace(v);
  }
  tilt(){
    if(this.falling)return -.143;
    if(this.fire<2)return -.024;
    return super.tilt()+(this.fresh>0?.060:0);
  }
  step(dt){
    // 机组在修的点旁边不能再弹一个同枪口的降温圈。真有空时才允许额外喷冷。
    if(this.fire<2||this.G.faults.some(working)){
      if(this.G.cur!==this.rest)this.rest=null;
      this.restT=1.8;
    }
    super.step(dt);const s=this.s,g=this.G;
    this.fresh=Math.max(0,(this.fresh||0)-dt);
    // 拉平后如果一直不给进气，扇叶逐渐失速。实际俯冲或接上火，才有新的气流。
    const drifting=(this.pathActive||this.phase==='level')&&s.ease&&!this.ready;
    this.drift=drifting?(this.drift||0)+dt:0;
    this.lostLift=sm(5,14,this.drift);
    if(this.phase==='dive'){
      if(!s.ease){
        this.n1=clamp(this.n1+dt*this.push,.1,this.clogged?.562:.94);
        if(this.clogged&&this.n1>=.561){this.puff(this.point,true);return;}
      }else{
        this.n1=Math.max(.131,this.n1-dt*(this.opened?.034:.041));
      }
      if(!this.ready&&this.n1>=MARK){
        this.ready=true;this.record('过白线');g.hud.buzz([22,40,22]);A.tn(753,.13,.13,'triangle',1030);
      }
      if(this.ready&&this.n1<DROP){this.puff(this.point);return;}
      if(this.ready&&s.ease&&!this.offered){
        this.offered=true;g.focus=this.point;
        g.yell(this.fire?'就现在，点一下点火口！':'按住点火口，别松！','alert',()=>this.ready&&s.ease&&!g.cur);
      }
      if(s.ease&&!this.ready&&this.point?.t>5&&!this.reminded){
        this.reminded=true;g.yell('点俯冲，让风把扇叶带起来。','alert',()=>s.ease&&!this.ready);
      }
    }else if(!this.fire)this.n1=Math.max(.145,this.n1-.023*dt);
    else this.n1=damp(this.n1,this.fire===1?(s.ease?.38:.52):(s.ease?.54:.99),this.fire===1?.84:1.47,dt);
    if(this.fire===2&&this.road[1].hit&&!this.down)this.climbed=true;
    if(this.fire<2&&s.km<1.71)this.down=true;
    if(this.down)driveLabel(false);
  }
  puff(f,ice=false){
    if(!this.armed||this.fogged)return;
    if(!ice&&this.ready&&!this.s.ease){
      if(this.noteT<=0){this.noteT=1.12;this.G.yell('还在俯冲！先拉平！','alert',()=>!this.s.ease);}
      return;
    }
    this.fogged=true;this.armed=false;this.ready=false;this.tries++;this.errs++;
    this.n1=ice?.32:.24;this.shed||=ice;this.shake=.69;
    this.G.miss++;this.record(ice?'冰堵失火':'错过点火');
    this.G.fx.smoke(V(1.38,.12,1.51),15,.26,{a:.65,s1:1.68});
    this.G.hud.buzz([34,35,56]);A.slip();A.burst();
    if(ice)this.G.body.guest.shards(this.G.fx,V(-4.31,.32,1.45),48,3.7);
    this.G.yell(ice?'冰堵住了！先拉平，抽油雾！':'火没接上！吸掉油雾，再来。','panic',()=>this.fogged&&!this.G.cur);
  }
  light(){
    const s=this.s,g=this.G;
    this.fire++;this.ready=false;this.armed=false;this.offered=false;
    this.phase=this.fire===1?'half':'climb';
    this.flashT=1.43;this.shake=.49;this.n1=this.fire===1?.61:.96;
    s.heat=this.fire===1?.42:.53;
    this.record(this.fire===1?'半圈着火':'整圈复燃');
    A.rise();A.burst();g.hud.buzz([23,28,68]);g.fx.pop(V(1.37,-.17,1.19),1.94,[5,2.2,.56]);
    g.fx.fire(V(1.27,this.fire===1?.46:-.53,1),11,1.21);g.fx.fire(V(5.4,0,.4),12,1.88);
    if(this.fire===2)this.fresh=8.5;
    driveLabel(false);
  }
  dim(f){return f.id==='plug'&&(!this.ready||!this.s.ease)&&this.G.cur!==f;}
  gain(f){return f.id==='plug'&&this.ready?24:0;}
  labels(){
    const q=this.choice;
    return q&&q.every(([f])=>!taken(f))?q:null;
  }
  fired(){super.fired();this.n1*=.72;}
  watch(g){
    if(this.hold){
      const w=g.w,h=g.h,v=sm(0,1.72,2.12-this.trophy);
      return g.fit({l:w*.16,r:w*.89,t:h*.123,b:h*.776},V(4.68,.03,0),2.47,1.46,V(1,.101,.68-.56*v));
    }
    if(g.scene&&g.sceneT>3.7){
      return g.fit({l:g.w*.08,r:g.w*.92,t:g.h*.071,b:g.h*.84},V(-2.92,.04,.14),3.44,2.65,V(-1.54,.17,1));
    }
    if(!g.scene&&!this.pathActive&&this.phase!=='battery'){
      const f=g.faults.find(q=>working(q)&&!q.blind);
      if(f){
        const v=f.mid?f.mid():f.a();
        const p=V(.24,1.453,1.078);
        if(v.distanceTo(p)<2.27||f.id==='gate'){
          const span=g.hud.box.solid;
          const mid=this.choice?V(1.91,.83,1.37):v.clone().lerp(p,.47);
          return g.fit({l:g.w*.115,r:g.w*.885,t:span[1].b+2,b:span[3].t-3},mid,3.49,1.26,V(-.22,.06,1));
        }
      }
    }
    if(this.climbed)return g.fit({l:g.w*.12,r:g.w*.90,t:g.h*.064,b:g.h*.89},V(-.82,.06,.3),5.4,2.92,V(-1.1,.19,1));
    return null;
  }
  scene(t){
    if(t>.38&&!this.bang){
      this.bang=true;A.burst();A.thunder();this.shake=1.2;
      const p=V(-4.61,.17,.58);this.G.fx.pop(p,5,[7,2.8,.7]);this.G.fx.fire(p,26,3);
      this.G.fx.smoke(p,14,.2,{s1:1.55,life:1.48});this.G.hud.buzz([58,47,90]);
    }
    const off=sm(.33,1.06,t);
    this.s.flame=this.s.half=1-off;
    const dive=sm(3.7,4.36,t)*(1-sm(5.2,5.94,t));
    this.n1=.94*(1-off)+.125*off+.235*dive;
    this.demoPitch=-.132*dive;
    if(t>3.8&&!this.windy){this.windy=1;A.nz(1.72,375,.81,.42,1040,'bandpass',0,A.eng);}
  }
  spool(dt){
    super.spool(dt);
    this.flashT=Math.max(0,this.flashT-dt);
    if(this.G.scene){this.pitch=this.demoPitch||0;return;}
    const s=this.s;
    s.flame=damp(s.flame,this.fire?1:0,5,dt);
    s.half=damp(s.half,this.fire===2?1:0,3.4,dt);
  }
  show(b,dt,g){
    const ice=this.fire||this.shed||this.cleaned?0:(this.thick?.91:.26)*(this.clearing?.st?.41:1);
    b.ice(ice,0,[]);
    const u=b.u;u.dark.value=0;u.dir.value=1;
    u.gust.value=damp(u.gust.value,(this.falling||g.scene&&this.demoPitch<-.035)?.72:0,4,dt);
  }
  onFrame(dt){
    if(this.G.over&&this.G.hud.P.flip[0]!=='加速')driveLabel(false);
    animate(this,this.G,dt);
  }
  get reminder(){
    if(this.phase==='vent')return '先拉平，再用气压枪抽走油雾。';
    if(this.pathActive)return '点俯冲，让风带着扇叶转。转速到白线就拉平，趁它还在转，拿焊割枪点火。';
    if(!this.fire)return '冰厚就先清冰。也能直接俯冲，拿高度换转速。';
    return this.fire===1?'只有半圈在烧。把没亮那边的油管和点火头接好，再冲一次。':'风往下压的时候加速爬升，温度进红线就减速。';
  }
  get cost(){
    if(this.phase==='battery')return '';
    if(this.phase==='vent')return this.s.ease?'抽油雾':'先拉平';
    if(this.pathActive)return this.ready?'':this.s.ease?'借风':'看转速';
    if(this.phase==='inlet')return this.cleaned?'随时能冲':this.thick?'会掉高度':'';
    return this.s.heat>this.s.line?'降温':this.fire===2&&this.s.ease&&this.s.heat<.39?'拉高':'';
  }
  readings(){
    const s=this.s;
    const mode=this.pathActive||this.phase==='inlet'||this.phase==='vent'||this.phase==='battery';
    const glow=this.pathActive&&this.ready&&!s.ease||this.phase==='vent'&&!s.ease;
    const instruction=this.phase==='dive'&&!this.ready&&s.ease?'点俯冲，让转速过白线':
      this.phase==='dive'&&this.ready&&!s.ease?'转速够了，点拉平':
      this.phase==='vent'&&!s.ease?'先点拉平':'';
    return {instruction,act:{v:mode?this.n1:s.heat,line:mode?null:s.line,on:s.ease,advice:'',
      busy:this.phase==='battery'?'滑翔中':this.ready&&s.ease?'已拉平':'',want:glow,cost:this.hold?'':this.cost,modeText:mode?(s.ease?'滑翔中':'俯冲中'):''}};
  }
  chart(g,ink,{X0,Y,PX}){
    if(this.fire===2)return;
    if(this.pathActive&&!this.ready){
      const t=Math.max(0,MARK-this.n1)/this.push;
      const x=Math.min(140,X0+t*.26*PX),y=Y(Math.max(0,this.s.v+DIVE*t*(this.s.hard?1.12:1)));
      g.setLineDash([3,4]);g.beginPath();g.moveTo(X0+7,Y(this.s.v));g.lineTo(x,y);
      g.strokeStyle=this.clogged?danger:cool;g.lineWidth=2;g.stroke();g.setLineDash([]);
      ink.disc(g,x,y,3,this.clogged?danger:cool);
    }
    const x=76,y=8,w=67;
    ink.text(g,'转速',47,11,'#dbe8ea',10);
    g.fillStyle='#364f60';g.fillRect(x,y-2,w,5);
    g.fillStyle=this.ready?cool:amber;g.fillRect(x,y-2,w*this.n1,5);
    g.fillStyle='#fff';g.fillRect(x+w*MARK-1,y-5,2,11);
  }
  words(){
    if(this.phase==='battery')return ['电瓶没接上',amber];
    if(this.phase==='inlet'&&this.cleaned)return ['修好再冲更省力',cool];
    if(this.phase==='inlet')return [this.thick?'冰厚，先清进气口':'冰薄，可以直接冲',this.thick?danger:cool];
    if(this.lostLift>.28)return ['转速掉了，快俯冲！',danger];
    if(this.fogged)return [this.s.ease?'抽净油雾再俯冲':'没点着！先拉平',danger];
    if(this.pathActive){
      if(this.ready&&this.s.ease){
        const left=Math.max(0,(this.n1-DROP)/(this.opened?.034:.041));
        return ['还能点火 '+left.toFixed(1)+' 秒',left<1.8?danger:cool];
      }
      return ['转速 '+Math.round(100*this.n1)+'%',this.ready?cool:amber];
    }
    if(this.fire===1)return ['只着了半圈',amber];
    return super.words();
  }
  deed(s){
    const ok=!this.tries&&!s.surges&&s.low>=34;
    return [ok,this.tries?'冰厚先清，转速过白线就拉平':s.surges?'温度红了，先减速':'拉平再点火，少丢一些高度'];
  }
}

function* approach(r,s){
  r.phase='inlet';
  const prep=[
    ()=>r.clearing=add(new Rime(),r.thick?'冰堵进气口':'进气口有薄冰'),
    ()=>{const f=new Gate();f.name='启动阀卡住';return add(f,f.name);},
    ()=>job(V(-2.44,.774,1.737),'挡片翘起来了','焊烤 抓拖','rail',['烤软卡住的挡片','把挡片推回槽里'],'cut'),
    ()=>job(V(-1.074,1.211,1.323),'转轴发涩','扳松 气打','wheel',['松开轴端油盖','给轴承打油'],'valve'),
  ];
  G.yell(r.thick?'这么厚的冰，先清还是直接冲？':'冰不多，能直接俯冲！','alert',()=>r.phase==='inlet'&&s.ease&&!G.cur);
  r.fixed=0;
  for(const create of prep){
    const f=create();r.job=f;
    yield ()=>f.done||!s.ease&&!grip.touch;
    if(!f.done){remove(f);r.job=null;break;}
    yield* finish(f);r.fixed++;
    if(r.fixed===2)r.opened=true;
    if(r.fixed===3)r.shutter=true;
    if(r.fixed===4)r.dryShaft=true;
    if(!s.ease)break;
  }
  r.route=r.fixed===4?'clean':r.fixed?'ice':'dive';
  r.record(r.route);
}

function* windStart(r,s){
  const which=r.fire;
  do{
    driveLabel(true);
    r.armed=true;r.ready=false;r.offered=false;r.reminded=false;r.phase='dive';
    r.point=add(new Spark(!!which));
    if(s.ease)G.yell(which?'油和电都通了，再俯冲一次！':'现在俯冲，让风把扇叶带起来。','alert',()=>s.ease&&!r.ready);
    yield ()=>r.fogged||r.point.done;
    if(r.point.done){
      yield* finish(r.point);r.point=null;
      break;
    }
    remove(r.point);r.point=null;r.phase='vent';
    r.mist=job(V(1.07,.28,1.66),'油雾堵住了','气吸','pump',['往回拉，吸净油雾'],'valve');
    yield* finish(r.mist);r.fogged=false;
    if(!s.ease)G.yell('先拉平，稳住了再冲。','alert',()=>!s.ease);
    yield ()=>s.ease;
    r.record('油雾清掉了');
  }while(r.fire===which);
  // 镜头先停在点火头，再拉远到燃烧室。切回大景时两边的火光直接读同一个状态。
  r.trophy=which?1.96:2.13;G.go(.43);
  G.yell(which?'整圈都亮了！加速翻过山脊！':'只亮了半边，另一头没火！',which?'joy':'alert',()=>r.hold);
  yield ()=>!r.hold;G.go(.46);
}

function* halfRing(r,s){
  // 两条线都在同一侧。先接点火，油会在低处积着。先送油，没电的点火盒更容易结霜。
  const line=r.supply=add(new Line(),'供油管漏了');
  const cap=r.igniter=job(V(4.261,.443,1.519),'点火头裂了','冻 抓拔 抓装','socket',
    ['把裂开的瓷头喷凉','夹出旧瓷头','把新瓷头送回槽里'],'igniter');
  r.choice=[[line,'先堵漏油'],[cap,'先接点火']];
  yield ()=>taken(line)||taken(cap);
  r.choice=null;r.first=taken(line)?'fuel':'spark';r.record(r.first);
  yield* finish(r.first==='fuel'?line:cap);
  yield* finish(r.first==='fuel'?cap:line);
  if(r.first==='fuel'){
    const box=job(V(2.52,-.46,1.451),'点火盒结霜','焊烤 气吸','socket',['烤化霜层','把水抽出来'],'coupler');
    G.yell('油通了，点火盒还结着霜！','alert',()=>!G.cur&&!box.done);
    yield* finish(box);
  }else{
    const drain=job(V(.556,-.68,1.818),'积油漫出来了','气吸 扳拧','pump',['抽净积油','拧紧放油口'],'valve');
    G.yell('火花有了，先把下面的油吸干净。','alert',()=>!G.cur&&!drain.done);
    yield* finish(drain);
  }
  yield* fix(V(2.176,.283,1.432),'高压线破了','焊切 抓拖 焊焊','cable',['切掉烧黑的线皮','把铜线拖回接头','焊住两端'],'coupler');
  yield* fix(V(3.46,.81,1.418),'喷嘴堵了','扳敲 气打','nozzle',['敲松积炭','吹通喷嘴'],'pin');
  yield* fix(V(.686,-.88,1.835),'供油泵卡死','扳松 气吸','pump',['逆时针松开阀门','把气泡抽出来'],'valve');
  // 轴上的碎片要看停转位置，不能拿一块无关的盖板代替。
  const rotor=add(new RotorCheck());
  G.yell('有只小叶轮没转。探针扫底下一排。','alert',()=>!G.scanning&&!rotor.done);
  yield* finish(rotor);
  yield* fix(rotor.pos.clone().add(V(0,.06,.34)),'异物卡住了','焊切 抓拔 焊焊','rail',
    ['割断卡死的碎片','把碎片夹出来','补好划伤的叶片'],'wheel');
  yield* fix(V(1.78,-.736,1.794),'燃烧室裂了','冻 焊焊','pipe',['冻住漏口','焊住燃烧室外壁'],'hose');
  yield* fix(V(-1.713,.899,1.497),'转速表发卡','气吸 扳敲','socket',['吸出表里的灰','敲松指针'],'wheel');
  yield* fix(V(-2.234,-.736,1.755),'隔热罩翘起','抓拖 焊焊 冻','rail',['把罩子拖回原位','沿边焊牢','趁热喷凉'],'cut');
  if(!r.opened){
    const f=new Gate();f.name='启动阀没全开';
    G.yell('阀门还卡着，先让另一半进气！','alert',()=>!f.st&&!G.cur);
    yield* finish(add(f,f.name));r.opened=true;
  }
  if(!r.shutter){
    yield* fix(V(-2.64,1.10,1.56),'导叶卡在半路','扳松 抓拖','rail',['松开销帽','把导叶拉直'],'cut');
    r.shutter=true;
  }
  if(s.ease===false){
    r.phase='level';driveLabel(true);
    G.yell('先拉平。第二趟得重新借风。','alert',()=>!s.ease);
    yield ()=>s.ease;
  }
}

function* climbOut(r,s){
  const valve=add(new Lock(),'放气阀漏气');
  const cap=add(new Seal(),'轴承发烫');
  valve.resist=.33;cap.hotBand=.087;
  r.choice=[[valve,'先保推力'],[cap,'先降温']];
  G.yell('别让气跑光了！还得留神温度。','alert',()=>!!r.choice&&!G.cur);
  yield ()=>taken(valve)||taken(cap);r.choice=null;
  const pressure=taken(valve);r.firstHigh=pressure?'pressure':'heat';r.record(r.firstHigh);
  yield* finish(pressure?valve:cap);yield* finish(pressure?cap:valve);
  if(pressure)yield* fix(V(3.02,-.442,1.425),'冷却孔烫红了','气吸 冻','nozzle',['吸走堵孔的油泥','喷凉外圈'],'valve',{hotBand:.079});
  else yield* fix(V(-2.072,1.118,1.462),'管箍被气顶开','抓拖 扳拧','pipe',['把管箍拉回去','拧紧管箍'],'hose',{resist:.21});
  const oil=add(new Pump(),'齿轮箱冒油');oil.resist=.15;
  yield* finish(oil);
  yield* fix(V(3.672,.54,1.439),'喷管支架弯了','焊烤 扳敲','rail',['烤软变形的地方','把支架敲正'],'cut',{resist:.19});
  // 留给发电机和灯线的走廊是固定的。从机头到山口的位置决定能不能顺路修旁支。
  if(s.km>10.4)yield* fix(V(-1.242,.881,1.503),'回油管破了','冻 焊焊','pipe',['先冻住破口','补上油管'],'hose',{resist:.16});
  if(s.km>10.4)yield* fix(V(-1.97,-.91,1.868),'滑油泵进气','气吸 气打 扳拧','pump',
    ['抽出气泡','补回润滑油','压紧阀盖'],'valve',{hotBand:.06});
  if(s.km>10.4)yield* fix(V(2.141,.711,1.288),'油门连杆歪了','扳松 抓拖 扳拧','rail',
    ['松开连杆','把油门杆扳正','拧紧油门杆'],'cut',{resist:.25});
  // 发电机和舱灯反映接通的真实动作，不会因为飞到某个里程自己恢复。
  if(s.km>10.4)yield* fix(V(3.262,.21,1.57),'传动锁销卡死','焊烤 扳松','bolt',
    ['烤松过紧的销套','逆时针松开传动销'],'pin');
  r.phase='power';
  const generator=job(V(-2.469,.286,1.898),'发电机空转','抓装 扳敲','wheel',
    ['把传动轮装回轴上','敲牢轮毂'],'wheel');
  G.yell('发动机转起来了，后舱怎么还黑着？','alert',()=>!G.cur&&!generator.done);
  yield* finish(generator);
  const surge=job(V(-1.63,.758,1.648),'整流器过热','气吸 冻 扳敲','socket',
    ['抽走壳里的烟','喷凉发红的触点','敲正保险座'],'coupler');
  yield* finish(surge);
  const lamp=job(V(.789,1.219,1.317),'舱灯断线','抓拖 焊焊','cable',
    ['把断线拉到一起','焊牢接头，给后舱送电'],'coupler');
  yield* finish(lamp);r.power=true;r.phase='ridge';r.record('舱灯接通');
  if(s.ease)G.yell('电通了！加速，拉起机头！','alert',()=>s.ease);
  yield ()=>r.climbed&&!s.ease;
  G.win();
}

export function* relight(){
  const r=G.rule,s=G.sim;
  const battery=job(V(-1.962,.36,1.757),'电瓶接头松了','扳拧','bolt',['顺时针拧紧电瓶接头'],'battery');
  yield 0;
  driveLabel(true);G.hud.hold(true);
  G.yell('先接电瓶，点火才有电！','alert',()=>!G.cur&&!battery.done);
  yield* finish(battery);
  yield* approach(r,s);
  yield* windStart(r,s);
  yield* halfRing(r,s);
  yield* windStart(r,s);
  yield* climbOut(r,s);
}
