// 八号车归来。开场断线留给发车线。故障只由赛道、旧车伤处和玩家实际操作引出。
import { G } from './game.js';
import { GRAVEL } from './incidents.js';
import { Duct, Core, Refill } from './faults.js';
import { onePart } from './e1-parts.js';
import { V, sm } from '../kit.js';

export function setup(G){
  Object.assign(G.event,{cylinder:Math.floor(Math.random()*4),route:'',seen:[],occupied:[],water:null,
    extra:false,finishReady:false});
}
// 八号车在发车时固定动力，后续只受各工件、温度和油门影响。
export function affect(G,e){
  if(e.liveWire)e.pow*=.93;
  // 长期不堵漏，水泵吸空就降功率。看真实水位，加水后立即恢复，不看两车相距几米。
  if(G.sim.coolant<.56)e.pow*=1-.415*sm(.56,.20,G.sim.coolant);
}
function log(G,what){
  const s=G.sim;
  G.event.seen.push([what,+s.t.toFixed(1),Math.round(s.distance),Math.round(s.d),Math.round(100*s.coolant)]);
}
export function make(G,type,arg,how){
  const e=G.event;
  if(type==='Refill'){
    const f=new Refill();f.label=G.sim.coolant>.72?'补回冷却液':'水位低，补水';
    return f;
  }
  if(type==='Duct'){
    const f=new Duct([0,2,3,5][e.cylinder]);
    f.label='排气冒白汽';
    const move=f.left.bind(f);
    f.left=i=>{
      move(i);
      f.label=i?'焊口还烫':'焊住漏点';
    };
    f.x.hint='外面没漏。拿探针沿缸盖找。';f.x.hint2='找那股往外喷的水。';
    return f;
  }
  if(type==='Core'){
    const f=new Core();
    if(how?.last){f.label='焊口又渗水';f.secs=10;}
    return f;
  }
  return onePart(G,type,arg);
}
export function spawn(G,f,p){
  const e=G.event,{type,how}=p;
  if(type==='Refill'&&G.sim.remaining<360&&G.sim.coolant>.62){
    p.reason='水够冲线了，出弯就加速！';
    f.label='可补水';
  }
  if(type==='Duct')e.duct=f;
  if(type==='Core'){
    if(how?.last)e.last=f;
    else e.water=f;
  }
  if(type==='Vane'||type==='Roller')e.occupied.push(f);
  if(type==='Roller')e.roller=f;
  if(type==='Wet')e.wet=f;
  log(G,'见'+type);
}
function extra(G,type,reason,arg){
  G.pending.push({type,reason,arg,how:{fromCar:true}});
}
export function step(G,dt){
  const e=G.event,s=G.sim;
  if(s.stopped||s.finished||!dt)return;
  if(s.coolant>.70)e.low=false;
  if(!e.low&&s.coolant<.60&&G.sayT>2.36&&!G.cur&&!G.scan){
    const fill=G.open_().some(f=>f.raceEntry?.fault==='Refill');
    e.low=true;
    G.yell(fill?'水不够了，再漏就跑不动了！':'水快漏光了！堵住再添水！','panic');
  }
  if(e.roller&&!G.m.snap&&!G.e.belt){
    if(e.roller.done){
      G.m.slack=0;e.roller=null;
      if(!G.damage.once.has('looseBelt')){G.cue='皮带回槽';G.cueUntil=s.t+1.87;log(G,'保住皮带');}
    }
    else G.m.slack=e.roller.st?.28:Math.min(1,.44+(G.damage.tension||0)*.096);
  }
  if(e.occupied.length===2&&!e.firstWheel){
    const first=e.occupied.find(f=>f.st>0||f.done);
    if(first){e.firstWheel=first.raceEntry?.fault;log(G,e.firstWheel+'先');}
  }
  const c=e.water;
  if(c){
    if(!e.route && c.p>0.015){e.route=s.bend>.25?'bend':'straight';log(G,e.route);}
    if(!c.st&&c.surge&&G.held===c&&!e.flushed){
      e.flushed=true;G.note('先减速，水才会停',c.hole(),1);log(G,'冲开');
    }
    if(c.done&&!e.closed){e.closed=true;log(G,'水箱封住');}
  }
  if(e.duct&&!e.duct.done){
    if(!e.duct.st&&!e.extra&&s.coolant<.94&&!G.pending.some(f=>f.type==='Refill')&&!G.open_().some(f=>f.raceEntry?.fault==='Refill')){
      e.extra=true;extra(G,'Refill','水在往下掉。先补一点也能撑住。');
    }
    if(Math.random()<dt*27&&e.duct.st<2){
      G.fx.steam(V(1.68,.72,2.142),1,{vx:1.86,vy:.36,vz:.43,s0:.062,s1:.58,a:.51,life:.54});
    }
  }
  if(e.duct?.done&&!e.waterFound){
    e.waterFound=true;
    extra(G,'Wet',(2*e.cylinder+1)+'缸泡水了！换掉火花塞。',e.cylinder);
  }
  if(e.wet?.done&&!e.thread){
    e.thread=true;
    extra(G,'Thread','火花塞没咬住，底下滑丝了。');
  }
  if(e.last?.st&&!e.finishReady){
    e.finishReady=true;log(G,'末弯已焊');
  }
}
export function* run(s){
  const free=()=>!G.cur&&!G.hud.grip.t&&G.sayT>1.8;
  yield ()=>s.distance>1440;
  if(free())G.yell(s.d<0?'十七号卷起了碎石，护好水箱！':'前面有碎石，护好水箱！');
  yield ()=>s.distance>GRAVEL.a;
  if(free())G.yell('又是碎石，减速过去！');
  yield ()=>s.lap===3&&s.s>2450;
  if(free()&&s.slow)G.yell('出弯了。加速冲线！','joy');
}
