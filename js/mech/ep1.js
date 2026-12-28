// 矿区大火。先把舱从陷车上接下来。压住锁销以后，可以把重量交还给车，也能靠三条腿支撑。
import { V, clamp, lerp, sm, damp } from '../kit.js';
import { G } from './game.js';
import { Pin, Seized, Leak, Refill, Blaze, Press } from './faults.js';
import { S as A } from './audio.js';
import { repair, inspect } from './service.js';
import { Gantry, Search, Dogs, LoadedPin, Winch, footboard, gantry } from './e1-gantry.js';

const free=()=>!G.cur&&!G.leave&&!G.hud.grip.touch;
const event=name=>{const e=G.episode,s=G.sim;e.events.push([name,+G.time.toFixed(2),s.steps,Math.round(s.v),+s.over.toFixed(2)]);};
const bodyAt=(x,y,z)=>()=>G.mech.body.localToWorld(V(x,y,z));
const forward=bodyAt(1.665,2.77,1.747),rear=bodyAt(-1.55,2.72,1.765);
const rightAt=(segment,x,y,z)=>()=>G.mech.legs.rf[segment].localToWorld(V(x,y,z));
export function init(G){
  const e=G.episode,s=G.sim;
  s.cells=2;s.stowed=0;s.kneel=0;
  Object.assign(e,{phase:'start',events:[],jobs:[],active:false,clicked:[false,false,false,false],
    broken:Math.floor(Math.random()*4),rackFire:false,depart:0,onRack:false,kneel:0,
    amount:0,route:{},reeling:false,reveal:false,choice:false,smoke:0,seen:0});
  e.deck=new Gantry(e);
}

function aim(text,hint=''){
  G.objective=text;G.instruct=hint;
}
function *job(f,text=f.label,hint=''){
  const e=G.episode;e.job=f;aim(text,hint);
  yield ()=>f.done;
  e.amount+=f.steps.length;e.jobs.push(f.label);event(f.label);
  yield free;
  e.job=null;
}
function *fix(pos,label,ops,model,hints,goal,opts={}){
  const f=repair(pos,label,ops,{model,hints,...opts});
  yield* job(f,goal);return f;
}

function *dock(e,s){
  e.phase='dock';G.lockKey='先把救生舱背起来';
  const latch=e.latch=repair(gantry,'背架锁着','扳松 抓拔',{model:'rail',hints:['逆时针松开背架','把锁片拔出来']});
  const oil=e.oil=repair(forward,'左腿缺油','气吸 气打',{model:'pump',hints:['抽出脏油','打进新油']});
  oil.priority=.9;latch.priority=.8;
  aim('松背架或打油');
  G.yell('左腿没劲，先打油才蹲得稳。','alert');
  yield ()=>latch.st||oil.st;
  const drop=latch.st>0;
  (drop?latch:oil).priority=1.1;
  e.route.first=drop?'rack':'oil';
  event(e.route.first);
  yield* job(drop?latch:oil,drop?'抽出锁片':'给左腿打油');
  e.kneel=drop?.78:.32;
  if(drop){
    s.dip=.4;s.shake=.6;A.snap();e.rackFire=true;
    G.yell('砸着托架了！底下有火！','panic');
  }
  yield* job(drop?oil:latch,drop?'赶紧给腿打油':'松开背架');
  e.kneel=1;
  if(drop){
    yield* fix(rear,'支杆弯了','焊烤 扳敲','rail',['先烤热支杆','敲直弯头'],'敲直背架');
  }else{
    yield* fix(rear,'横杆卡住了','扳敲 抓拖','rail',['敲松横杆','拖回滑轨'],'把背架伸出去');
  }
  e.phase='chock';
  G.yell('车轮还在滑，把它顶住！','alert');
  const brake=G.rig.truck(-.97,.823,-1.062);
  yield* fix(brake,'车轮打滑','抓拖 扳敲','rail',['拖进轮子底下','敲牢止滑块'],'卡住救援车');
  e.bracedWheel=true;
  e.phase='attach';e.reveal=true;
  e.fog=repair(footboard,'毒烟挡着','气吸',{model:'nozzle',hints:['把烟吸走']});
  G.yell('烟太浓了，舱底的扣子看不见！','alert');
  yield* job(e.fog,'吸掉舱底的烟');
  const scan=e.channel=G.add(new Search(e));
  yield* job(scan,'查舱底四个挂点','拿探针找断口');
  const seam=scan.pos.clone();seam.z+=.165;
  yield* fix(seam,'挂点断了','冻 焊焊','rail',['喷凉断口','顺着缝焊牢'],'补住断口');
  e.cross=G.add(new Dogs(e));
  yield* job(e.cross,'敲紧四只铜扣');
  G.rig.clips?.fill(true);
  yield* fix(bodyAt(-1.73,2.82,1.78),'锁钩锈死了','焊烤 扳松','bolt',['按住烤松铁锈','逆时针松开锁钩'],'松开锁钩');
  yield* fix(bodyAt(-.03,3.12,1.15),'护板翘起来了','抓拖 焊焊','panel',['拖回护板','焊住板边'],'护好背架');
  e.phase='wind';e.reeling=true;
  yield* fix(()=>gantry().add(V(.016,-.026,.248)),'铁丝缠绞盘','焊切 抓拔','rail',['横着割断铁丝','向上夹走断丝'],'清开绞盘',{art:'chain'});
  yield* fix(bodyAt(.88,2.56,1.39),'卷扬泵没劲','气打 扳拧','wheel',['给卷扬泵打油','锁紧油口'],'给绞盘加力');
  e.phase='hoist';
  G.yell('四个扣都紧了。把舱拉过来！','alert');
  const up=e.up=G.add(new Winch());
  yield* job(up,'收绳，背起救生舱');
  yield* slide(e,s,1);
}

function *slide(e,s,to){
  const back=!to,from=s.stowed;
  let t=0;
  e.phase=back?'return':'transfer';
  G.cutscene=true;G.scene=1;G.hud.pops.length=0;G.hud.root.classList.add('mech-opening');
  aim(back?'放回托架':'救生舱离地');
  A.pump(!back);A.groan(.97);
  G.go(.36);
  event(e.phase);
  yield dt=>{
    const u=clamp((t+=dt)/(back?2.06:2.48));
    s.stowed=lerp(from,to,u);
    s.kneel=back?sm(0,.46,u):1-sm(.55,1,u);
    e.kneel=s.kneel;
    return u>=1;
  };
  s.stowed=to;
  e.onRack=back;
  G.scene=0;G.cutscene=false;G.hud.root.classList.remove('mech-opening');
  s.dip=back?.13:.32;s.shake=.57;
  A.stomp(.92);G.hud.buzz([22,33,42]);
  event(to?'aboard':'returned');
  G.go(.33);
}

function *weight(e,s){
  const pin=e.pin=G.add(new LoadedPin());
  const lower=e.lower=G.add(new Winch('lower'));
  e.phase='weight';e.choice=true;e.reveal=false;
  e.deck.belt=1;e.deck.clamp=1;
  lower.priority=e.rackFire?.18:.83;pin.priority=e.rackFire?.86:.36;
  G.lockKey='';
  aim('撑住或放回舱','点撑住，或松开绞盘');
  G.yell(e.rackFire?'车底有火！点撑住，抬右腿！':'右膝锁死了。放回舱，腿就不吃劲。','panic');
  yield ()=>s.phase==='lift'||s.free||lower.p>.045||lower.done;
  e.choice=false;
  const back=!!(lower.p>.045||lower.done);
  e.route.method=back?'bench':'brace';event(e.route.method);
  if(back){
    if(s.k>.02)yield ()=>s.phase==='stand';
    G.lockKey='先放回舱，再拔销';
    yield* job(lower,'把舱放回托架');
    yield* slide(e,s,0);
    e.phase='light';pin.weak=0;
    if(e.rackFire){
      e.droppedHot=true;s.hurt(10,'fire');G.body.world.punch(s.travel-4.93);
      A.thunder();G.yell('火窜到舱底了，先压下去！','panic');
      yield* fix(footboard,'托架起火','冻','rail',['喷遍发红的支杆'],'压住托架上的火');
      e.rackFire=false;
    }else G.yell('腿不吃劲了。现在松开锁销！','calm');
    yield* job(pin,'松开右膝，拔出销子');
    e.deck.belt=0;e.deck.clamp=0;
    yield* job(G.add(new Winch('again')),'重新把舱背上');
    yield* slide(e,s,1);
    G.lockKey='';
  }else{
    lower.done=lower.dead=true;
    if(G.cur===lower){G.free();G.cur=null;G.go(.37);}
    e.phase='lift';
    yield* job(pin,'抬空右腿拔锁销');
    const jam=e.clutch=G.add(new Pin('hip'));
    jam.label='限重销还压着';jam.weak=.77;
    G.yell('上边还有一根！撑不住就落脚。','alert');
    yield* job(jam,'拔出限重销');
    yield* fix(forward,'油压顶太高','气吸 扳拧','pump',['退一格油','拧紧回油口'],'稳住三条腿');
  }
  aim('抬脚，迈出第一步');
  G.yell('人都在。走！','joy');
}

function *walk(n,carry=null){
  const s=G.sim,e=G.episode;
  e.phase='walk';G.lockKey='';G.stage=n;
  e.carry=carry;
  aim(s.swayOn?'看准绿脚印':'往前迈一步',carry&&!carry.done?'可以带着走':'' );
  event('step'+n);
  yield ()=>s.steps>=n;
  e.carry=null;e.phase='repair';G.instruct='';
  // 临时允许带着走的故障，下一次抬脚前要修完。
  if(carry)yield* job(carry,carry.label);
}
function *road(e,s){
  yield* walk(1);
  e.phase='trapped';
  s.hole=s.plant.rr.b;s.jam={b:s.hole};
  G.body.world.punch(s.hole-.18);A.snap();s.dip=.36;s.shake=.83;
  G.yell('后脚陷进去了！撬开桥板！','panic');
  const board=()=>V(s.feet.rr.x+.36,.26,s.feet.rr.z+.47);
  yield* fix(board,'桥板夹脚','焊切 抓拔','rail',['割开弯掉的桥板','抽出碎板'],'把后脚放出来',{art:'scrap'});
  yield* fix(board,'脚下缺垫板','抓拖 扳敲','panel',['拖到后脚底下','敲进板缝'],'垫住后脚');
  G.body.world.mend(s.hole-.18);s.jam=null;
  s.dip=-.14;A.stomp(.71);event('freed');
  const oil=G.add(new Leak());oil.opt=true;
  G.yell('油缸裂了。边走边修也行。','alert');
  yield* walk(2,oil);
  const ankle=G.add(new Seized('ankle'));
  G.yell('脚踝咬住了，烤红再撑！','alert');
  yield* job(ankle,'烤松脚踝锁销');
  s.swayOn=1;
  yield* walk(3);
  e.phase='flames';
  const fire=G.add(new Blaze());
  G.yell('舱后头着火了！','panic');
  yield* job(fire,'扑灭油管上的火');
  yield* fix(rear,'油管烧裂','焊切 气吸 焊焊','pipe',['切开烧坏的管皮','抽出焦渣','沿缝焊回去'],'补好油管',{art:'hose'});
  e.phase='line';
  G.yell('火灭了，管子还在漏油！','panic');
  const pipe=inspect('body',{kind:'leak',label:'找漏油的管',hint:'拿探针扫过五根油管。',hint2:'找冒泡的那根。'});
  yield* job(pipe,'拿探针找漏点');
  yield* fix(pipe.pos,'内管裂了','气打 焊焊','pipe',['给裂口打胶','焊牢外圈'],'堵住漏点',{art:'hose'});
  const refill=G.add(new Refill());refill.opt=true;
  yield* walk(4,refill);
  e.phase='chassis';
  yield* fix(rightAt('thigh',0,.79,.485),'拉杆刮壳','气打 扳敲','rail',['打油润滑','敲松拉杆'],'让右腿弯得动');
  yield* fix('body','吊带磨断了','扳松 抓拖 扳拧','rail',['松开旧卡箍','把带子拉回扣环','拧紧卡箍'],'收紧舱带');
  yield* walk(5);
  e.phase='last';
  const toe=G.add(new Pin('ankle'));toe.label='脚踝卡进铁片';toe.steps[0].h='向右拔出铁片';
  yield* job(toe,'抬脚抽出铁片');
  yield* fix(forward,'支撑阀卡死','焊烤 扳松','wheel',['按住烤热阀座','拧开油阀'],'打开支撑阀');
  const final=G.add(new Press());
  G.yell('最后一口油，站直了迈过去！','alert');
  yield* job(final,'给右腿打满油');
  yield* walk(6);
  yield ()=>s.home;
  event('safe');
}

export function* run(){
  const e=G.episode,s=G.sim;
  e.active=true;G.scene=0;
  yield* dock(e,s);
  yield* weight(e,s);
  yield* road(e,s);
}
export function onStep(dt,G){
  const e=G.episode,s=G.sim;
  if(!e.active)return;
  s.kneel=damp(s.kneel,e.kneel,5,dt);
  e.smoke=damp(e.smoke,e.fog&&!e.fog.done?1-e.fog.p:0,6,dt);
  if(e.phase==='lift'&&e.job?.blocked)G.objective='点撑住，抬右腿';
  else if(e.phase==='lift'&&e.job?.lock)G.objective=e.job.st?'向右拔出销子':'松开锁销';
  if(e.phase==='walk'){
    G.objective=s.moving?'带舱往前走':s.raised?(s.ready?s.solid?'脚印绿了，点迈步':'等脚印变绿':'先落脚'):(s.over>.49?'放下腿歇一下':'点撑住，抬起腿');
    if(!s.steps&&!s.moving&&s.raised&&G.hud.sayT>0)G.hud.sayT=0;
    if(e.carry?.done)G.instruct='';
  }
  if(!e.depart&&(s.steps>0||s.phase==='walk'&&s.pt>.27)){
    e.depart=1;e.rackFire=false;A.thunder();G.body.world.punch(s.travel-5.32);event('collapse');
  }
  if(e.phase==='trapped')s.hole=s.plant.rr.b;
}
export function shot(G){
  const e=G.episode,s=G.sim;
  if(G.over||!G.cutscene)return null;
  const k=sm(.04,.83,s.stowed);
  return G.fit({l:0,r:G.w,t:0,b:G.h*.96},V(-2.79+1.24*k,2.18+.53*Math.sin(s.stowed*Math.PI),.2),
    6.93,3.03,V(-.14+.39*k,.21-.102*k,1));
}
export function onFrame(dt,G){
  const e=G.episode;
  e.deck?.frame(dt);
  if(!e.active||G.paused||G.over)return;
  if(e.rackFire&&Math.random()<dt*42){
    G.fx.fire(G.rig.truck(-.65,1.12,-.94),2,1.12);
    G.fx.fire(G.rig.truck(.22,1.16,-.91),1,.78);
  }
}
export function draw(p,G){
  const e=G.episode,g=p.g;
  if(!e.active||G.over||G.cutscene||e.smoke<.015)return;
  const c=G.scr(footboard()),r=clamp(c.k*1.39,48,G.h*.53);
  g.save();g.globalAlpha=e.smoke*(G.cur?.14:.47);
  for(let i=0;i<7;i++){
    const a=G.now*.57+2.12*i,x=c.x+r*Math.sin(a)*.75,y=c.y-r*Math.cos(a*.8)*.28;
    const haze=g.createRadialGradient(x,y,.2,x,y,r);
    haze.addColorStop(0,'#bec2a6');haze.addColorStop(1,'rgba(100,108,90,0)');
    g.fillStyle=haze;g.fillRect(x-r,y-r,2*r,2*r);
  }
  g.restore();
}
export function progress(G){
  const e=G.episode,s=G.sim;
  const f=e.job,parts=e.amount+(!f||f.done?0:f.st+clamp(f.p||0));
  const work=.56*clamp(parts/57),cargo=.13*clamp(s.stowed),walk=.31*clamp(s.steps/6);
  G.prog=Math.max(G.prog,s.home?1:Math.min(.975,work+cargo+walk));return G.prog;
}
export function deed(G){
  const s=G.sim;
  if(s.buckles||s.stumbles)return [false,'腿红了先放下，等绿脚印再迈。'];
  if(G.episode.droppedHot)return [false,'托架着火时，用三条腿撑住。'];
  if(G.stuckN)return [false,'先抬空，再松开锁销。'];
  if(s.v<(G.hard?27:38))return [false,'少烧些桥，绿脚印一亮就走。'];
  return [true,''];
}
