import {G} from './game.js';
import {clamp} from '../kit.js';
import {Oil,inRight} from './e2-sump.js';
import {work} from './e2-bay.js';

export function setup(G){
  // 只在开局抽一次。先修哪头、两车谁在前面都不再改它。
  Object.assign(G.event,{load:0,heavy:Math.random()<.5?'bearing':'rod',jobs:{},clearTo:0,air:0});
}

export function make(G,k){
  if(k==='Track')return new Oil('look');
  if(k==='Catch')return new Oil('catch');
  if(k==='Oil')return new Oil('mount');
  return work(k);
}

const ends=(F,k)=>!!F[k]?.done;
const loss=(F,k,skip)=>F[k] && F[k]!==skip && !F[k].done;
const rush=(f,value)=>{ // 一进右弯，只有几秒能夹。预判节省的米数算不出下一次机会有多远。
  let base=0;
  Object.defineProperty(f,'save',{get(){return value()||base;},set(v){base=v;}});
};
export function spawn(G,f,p){
  const k=p.type,E=G.event,F=E.jobs,s=G.sim;
  F[k]=f;
  if(k==='Bind'){
    // 拆轴换瓦已经包括降温、吸油、注油。一处损伤只出一份工单，不能又让人拆同一副轴承。
    G.damage.once.add('wear1');
    G.damage.once.add('wear2');
    G.pending=G.pending.filter(q=>q.type!=='Bearing');
  }
  if(k==='Catch')rush(f,()=>60);
  if(k==='Oil')rush(f,()=>40);
  if(k==='Patch'&&!F.Cut)f.label='封住底壳裂口';
  if(k==='Track')rush(f,()=>s.corner.left && (s.phase==='approach'||s.phase==='corner')?60:.001);
  if(f.branch){
    rush(f,()=>f.heavy?80:0);
    if(k==='Rod'||k==='Bind')p.reason=E.heavy==='bearing'?'听这闷响！轴承快咬死了！':'咔咔响，连杆在撞底壳！';
  }
}

// 不补发错过的那一弯。没夹上，挡片又滑回壳里，下一圈还能再夹。
function withdraw(G,k){
  const F=G.event.jobs,f=F[k];
  G.pending=G.pending.filter(q=>q.type!==k);
  if(!f||f.done)return;
  if(G.cur===f)G.go('all',.34);
  f.gone?.();
  f.dead=f.done=true;
  delete F[k]; G.plan=null;
}

export function step(G,dt){
  const E=G.event,F=E.jobs,s=G.sim;
  if(s.stopped||s.finished)return;
  const ok=k=>ends(F,k);
  const ready=(k,reason)=>{
    if(F[k]||G.pending.some(q=>q.type===k))return;
    const next={type:k,reason};
    if(k==='Catch')G.pending.unshift(next);
    else G.pending.push(next);
  };

  const straight=s.bend<=.2&&s.phase!=='approach';
  if(ok('Track')&&ok('Plate')&&s.distance>=1810&&straight)ready('Cut','直道上切！一进弯，油就往外涌。');
  if(ok('Cut'))ready('Draw','油把口子淹了，先吸走！');
  if(ok('Draw'))ready('Edge','边上还有一排毛刺，小心刮破油管。');

  const right=s.road.corners[1],lead=s.s>=right.a-190&&s.s<right.b;
  if(ok('Draw')&&!ok('Catch')&&lead){
    ready('Catch',inRight(s)?'铁片滑过来了，快捞！':'右弯快到了，先拿好抓钳！');
  }
  if(!lead&&!ok('Catch')&&(F.Catch||G.pending.some(q=>q.type==='Catch'))&&!F.Catch?.snared){
    withdraw(G,'Catch');
    if(!G.cur)G.yell(s.lap<3?'滑回去了！下个右弯再捞。':'没捞着！左弯前敲开它。');
  }
  if(ok('Catch'))ready('Slot','螺孔被人锉长了！先把缺口补上。');
  if(ok('Slot')&&ok('Edge'))ready('Oil','把挡片装回去，拧紧它！');

  // 左弯前能敲壳，把挡片暂时震离吸口。这一弯过后又会滑回来。
  const left=s.road.corners.find(c=>c.left&&s.s>=c.a-365&&s.s<c.b-20);
  if(left&&!ok('Catch')&&s.distance>1300&&!E.clearTo){
    if(s.s<left.a)ready('KnockFree','连敲两下，让挡片先挪开！');
    // 弯里只留已经亮出的敲击位，出弯前才空出来的位置不再补喊。
    else if(!F.KnockFree&&G.pending.some(q=>q.type==='KnockFree'))withdraw(G,'KnockFree');
    if(ok('KnockFree')){
      E.clearTo=s.lap*s.road.lap+left.b;
      G.note('这弯通了',F.KnockFree.pos,4);
    }
  }else if(!left||ok('Catch')){
    if(F.KnockFree||G.pending.some(q=>q.type==='KnockFree'))withdraw(G,'KnockFree');
    delete F.KnockFree; E.clearTo=0;
  }

  // 挡片反复堵住吸油口，泵里积的气会带上直道。敲壳能撑一个弯，捞出后泵才排得尽。
  if(!ok('Catch')){
    E.air+=dt*s.left*(.75+.25*s.thr)*(E.clearTo>s.distance?.45:1);
    if(E.air>=22&&!E.bubbled&&!G.cur&&G.sayT>1.7){
      E.bubbled=true;
      G.yell(!G.foundAt?'又断油了！左弯用探针照底壳。':!ok('Draw')?'直道上切开底壳，别让它再堵了！':'油泵又吸进气了！右弯得把挡片捞出来。');
    }
  }else E.air=Math.max(0,E.air-14*dt);
  const hit=F[E.heavy==='bearing'?'Bind':'Rod'];
  if(hit&&!hit.done)E.load+=dt*(.42+.58*s.thr);
  if(ok('Bind'))ready('Flush','油里全是铁粉，赶紧换油！');
  if(ok('Flush'))ready('Shell','轴瓦磨薄了，换新的！');
  if(ok('Rod'))ready('Crack','底壳让它刮开了，油往外甩呢！');
  if(ok('Crack'))ready('Bell','后面的飞轮壳也震松了！');
  if(ok('Shell')&&!E.fresh){
    E.fresh=true;s.wear=0;
    G.damage.once.delete('wear1');G.damage.once.delete('wear2');
    G.pending=G.pending.filter(q=>q.type!=='Bearing');
    G.note('换好轴瓦',F.Shell.pos,4);
  }
  if(ok('Flush')&&!E.clean){E.clean=true;s.sump=1;}
  if(ok('Drain')&&s.sump<.84)ready('RefillOil','还剩这么点油，撑得过最后一个弯吗？');
}

export function affect(G,e,skip){
  const E=G.event,F=E.jobs,s=G.sim;
  if(!F)return;
  const open=k=>loss(F,k,skip), ok=k=>ends(F,k)||!!skip&&F[k]===skip;
  // 0.36 是吸口堵塞系数，磨损每满一格扣 6% 由 gather 计入。
  // 油压还要算转弯那一下泵口吸空，和松动的轴承每转一圈泄掉的压力。
  const bubbles=clamp((E.air-20)/10);
  e.pow*=1-.27*bubbles;
  e.starve=Math.max(e.starve||0,.62*bubbles);
  if(!ok('Oil')){
    const blocked=ok('Catch')?0:E.clearTo>s.distance?.12:.36;
    e.blockage=blocked;
    if(blocked){
      const shifted=F.Track?.blind ? clamp((F.Track.u-.45)/.3) : s.left;
      e.starve=Math.max(e.starve||0,shifted*s.left*(.58+.39*s.thr)*blocked/.36);
      e.hot*=1+.22*blocked*s.left;
    }else{
      // 挡片离座，油仍会甩到一边。装回并拧紧，下一弯才能放心给油。
      const loose=F.Oil?.st===2?1-F.Oil.p:1;
      e.starve=Math.max(e.starve||0,.69*s.left*loose);
      e.pow*=1-.042*loose;
    }
  }else e.blockage=0;
  for(const k of ['Bind','Shell','Rod','Crack'])if(open(k)){
    e.pow*=F[k].heavy?.88:.985;
    // 轴烧得越久越紧，连杆一再撞击也会越磨越卡。先止住重伤那一头能少丢一段直道。
    if(F[k].heavy&&(k==='Bind'||k==='Rod'))e.pow*=1-.15*clamp((E.load-8)/6);
    if(F[k].heavy&&k==='Bind')e.starve=Math.max(e.starve||0,.46+.24*Math.sin(7.7*s.t));
    if(F[k].heavy&&(k==='Rod'||k==='Crack')&&Math.cos(s.t*7.7)>.9)e.oilLeak=true;
  }
  if(open('Drain')||open('Patch'))e.oilLeak=true;
}

export function* run(s){
  const F=G.event.jobs;
  yield ()=>s.left>.55 && s.oil<.5;
  if(!G.foundAt)G.yell('油压掉了！找那块会滑的铁片。','panic');
  yield ()=>ends(F,'Oil');
  if(G.sayT>1.25)G.yell('卡牢了！再过左弯试试。','joy');
  yield ()=>s.lap===3&&s.s>=2010;
  yield ()=>!s.oilRisk&&s.oil>.78;
  G.yell('爸，你那年没开错。这个弯我替你过！','joy');
}
