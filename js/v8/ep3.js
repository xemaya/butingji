// 03-3 赛道急修。预约只放出拖钩。Sim 判定真实接驳后才停机；从未按预约次数判路线。
import {G} from './game.js';
import {raceSfx} from './race-sfx.js';
import {S as A} from './audio.js';
import {XR} from './tools.js';
import {station,align,Bent,Chip,NewValve,parts} from './e3-bench.js';

const tag=f=>f.name3||f.constructor.name;
const clear=()=>!G.cur&&!G.endT&&!G.hud.grip.touch;
const log=(g,name)=>g.event.history.push({name,t:+g.sim.t.toFixed(2),metres:Math.round(g.sim.distance),
  delta:+g.sim.d.toFixed(1),tow:g.sim.stopped,n:g.sim.visits,valve:g.sim.valve,chain:g.sim.chain});
function drop(f){
  if(!f||f.done)return;
  if(G.cur===f)G.go('all',.36);
  f.off2=true;f.clear?.();f.gone?.();f.done=f.dead=true;
}
const temporary=new Set(['PushBack','SpringPad','Rap','Slot','NearbySeal','Slack','Washer','Crumbs']);
const obsolete=(s,key)=>s.valve&&temporary.has(key)||s.chain&&key==='LinkOil';
export function setup(g){
  Object.assign(g.event,{history:[],announced:[false,false],
    service:[],damage:0,hammer:0,booked:false,stages:[]});
  g.lid=false;parts(g);
}
export function make(g,type){
  if(type==='Match')return align();
  return station(type);
}
export function affect(g,e){
  const s=g.sim;
  if(s.stopped)return;
  if(s.aligned3&&!s.valve)e.pow*=.99/.97;
  // 没有抑制敲缸、持续给油满一个冷却周期后，排气门逐渐关不严。喷冷或垫住，压缩恢复。
  if(!s.valve&&!s.quiet)e.pow*=1-.064*Math.min(1,Math.max(0,(g.event.hammer-24)/15));
  // 断杆一直敲着活塞。装好弹簧垫圈会卸掉冲击，却不会把弯气门变成新件。
  if(!s.valve&&g.event.damage>50)e.hot*=1.052;
}

export function step(g,dt){
  const s=g.sim,c=g.event;
  if(s.stopped||s.finished)return;
  if(!s.valve&&!s.quiet&&!s.still){
    c.hammer+=dt*s.thr;
    if(c.hammer>21&&!c.losingPressure){
      c.losingPressure=true;
      g.yell('气门关不严，先喷凉它！','alert');
    }
  }else c.hammer=0;
  if(!s.valve&&(s.pad||s.reseated&&s.quiet>0)){
    if(s.pad)s.quiet=Math.max(1,s.quiet);
    const rap=g.open_().find(f=>tag(f)==='Rap');
    if(rap)drop(rap);
  }
  if(s.zone&&!c.announced[s.lap]){
    c.announced[s.lap]=true;g.hud.flashHook=1;A.click(1);
    log(g,'zone-'+(s.lap+1));
    g.yell(s.valve?'链条到了！约车换，还是自己撑？':s.lap?'最后一趟！能把两样一起换。':'点拖钩，再减速。也能边跑边修。');
  }
  if(!!s.hook!==c.booked){
    c.booked=!!s.hook;
    if(s.hook)log(g,'book');
    else{
      log(g,'passed');
      for(const f of g.open_())if(tag(f)==='TowEye')drop(f);
      g.pending=g.pending.filter(p=>p.type!=='TowEye');
      if(!s.visits)g.damage.once.delete('pit3:TowEye');
    }
  }
  if(s.still>0)return;
  if(!s.valve&&s.thr>.60&&s.T>.72){
    c.damage+=dt*(s.pad ? .5 : 1);
    if(c.damage>45&&!c.warned){
      c.warned=true;g.yell('气门在撞活塞！进弯收油！','panic');
    }
    if(c.damage>65&&!c.urgent){
      c.urgent=true;A.alarm();g.yell('活塞快敲穿了，减速！','panic');
    }
    if(c.damage>75){s.piston=true;s.broken=s.finished=true;}
  }
  if(s.ev==='unhook')log(g,'missed');
  if(g.hud.sayT>0&&g.cur&&!g.hud.calling){
    const v=g.hud.e.say.textContent;
    if(/约车换|最后一趟|点拖钩，再减速|直接拆盖|先把它拧紧|先查气门/.test(v))g.hud.sayT=0;
  }
}

// 牵引中不能一边开着缸盖一边在路面上焊支架。未完的工作保留进度，脱钩后恢复。
// 重试或退回菜单时，挂在发动机上的零件也跟着清掉。
function park(s){
  const keep=[],bay=[];
  for(const f of G.faults){
    const n=tag(f);
    if(f.done||n==='Knock'||n==='Cover')bay.push(f);
    else if(n==='Rap')drop(f);
    else {keep.push(f);if(f.node)f.node.visible=false;}
  }
  const suspended={done:true,upd(){},gone(){
    for(const f of keep){f.off2=true;f.clear?.();f.gone?.();}
    keep.length=0;
  }};
  G.faults=[...bay,suspended];
  return ()=>{
    G.faults=G.faults.filter(f=>f!==suspended);
    for(const f of keep){
      if(obsolete(s,tag(f)))drop(f);
      else{if(f.node)f.node.visible=true;G.faults.push(f);}
    }
    keep.length=0;
    G.pending=G.pending.filter(p=>!obsolete(s,p.type));G.plan=null;
  };
}
function* task(f,name){
  G.service=name;G.add(f);f.t=.52;
  yield ()=>f.done&&clear();
  log(G,name);
}
function* replaceValve(s){
  // 摇臂盖的锈蚀在接驳前已经露出。如果来不及松，现在仍得补做，不会隔空卸掉。
  if(!s.coverReady){
    const f=G.event.cover||station('Cover');
    G.pending=G.pending.filter(p=>p.type!=='Cover');
    G.service='松开摇臂盖';
    if(!G.faults.includes(f))G.add(f);
    yield ()=>f.done&&clear();
  }
  G.lid=true;G.stopRow();
  for(let i=0;i<2;i++)G.tween(G.m,'nut'+i,1,.19);
  G.tween(G.m,'open',1,.37);G.headOpen=true;A.creak();
  yield .37;G.go('head',.43);
  G.say('把弯杆切开，夹出来。');
  yield* task(new Bent(),'取出弯杆');
  yield* task(new Chip(),'清出断头');
  yield* task(new NewValve(),'装好新气门');
  G.headOpen=false;G.tween(G.m,'open',0,.31);G.go('all',.45);A.creak();yield .31;
  G.body.p.miss=false;G.body.p.fresh=null;
  for(let i=0;i<2;i++)G.tween(G.m,'nut'+i,0,.16);
  G.tween(G.m,'lever',0,.12);A.clink();s.valve=true;G.lid=false;
}
function* service(s){
  const c=G.event,lap=s.towIn.at>=s.road.lap?2:1;
  c.booked=false;c.stages.push(lap);log(G,'coupled-'+lap);
  G.hush=true;G.tired=0;G.service='拖车挂上了';G.found=null;
  c.cover=G.open_().find(f=>tag(f)==='Cover');
  // 拖钩座有裂口仍能挂上，负担只落在牵引速度上。焊补、拧紧都能减轻它。
  const eye=G.open_().find(f=>tag(f)==='TowEye');
  s.hitchDrag=s.socket?0:.78*(1-(eye?(eye.st+eye.p)/eye.steps.length:0));
  const restore=park(s);
  let quit=false;
  const leave=()=>G.hud.once('点火走',()=>{quit=true;raceSfx(A,'ignite');});
  const close=()=>{G.hud.once();G.hud.oneT=-1;};
  if(!s.valve){
    leave();
    const scan=G.open_().find(f=>tag(f)==='Knock');
    if(scan){
      G.service='查气门';G.yell('先查气门，探针找歪的那根。');
      if(!G.hard)G.hud.flash(XR,'ask');
      yield ()=>scan.done||quit;
      if(!quit){G.go('all',.38);G.found=null;}
    }else G.yell('就是刚才找到的那根，开盖！');
    if(!quit){
      close();yield* replaceValve(s);
    }
  }
  if(!quit&&lap===2&&s.chainHere&&!s.chain){
    leave();
    const old=station('OldChain');G.service='拆旧链';
    G.yell('新链到了，换上再走！');G.add(old);old.t=.52;
    yield ()=>old.touched||old.st||old.done||quit;
    if(quit)drop(old);
    else{
      close();yield ()=>old.done&&clear();log(G,'拆旧链');
      yield* task(station('NewChain'),'换新链');G.lid=false;s.chain=true;
    }
  }
  if(!quit){
    G.service='点火';let key=false;
    G.hud.once('点火',()=>{key=true;raceSfx(A,'ignite');});
    G.yell(s.chain?'两样都换齐了，点火！':'盖子扣好了，点火脱钩！');
    yield ()=>key;
  }
  G.ignition=1;G.service='启动';yield .34;
  G.hush=false;G.service='';G.shake=11;G.flash=.2;
  const drag=s.hitchDrag;s.restart();s.hitchDrag=0;restore();
  // 点火只接上离合器。脱离拖车时油门仍收着，玩家自己选哪一刻加速。
  s.slow=true;s.thr=0;
  c.service.push({lap,seconds:+(s.release.t-s.towIn.t).toFixed(2),valve:s.valve,chain:s.chain,quit,drag});
  log(G,'free-'+lap);
  yield .06;
  if(s.slow&&!G.hud.held)G.hud.hold(true);
  G.yell('脱钩了，踩油门！','joy');
}
export function* run(s){
  while(!s.finished){
    yield ()=>s.stopped;
    yield* service(s);
  }
}
