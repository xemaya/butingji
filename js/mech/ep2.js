// 06-2 桥面塌陷。前脚能踩窄梁，背着十二个人的后脚只能落宽梁。
// 探不探由玩家决定。踪迹只揭示梁，最后的一步仍要自己踩准。
import { V } from '../kit.js';
import { G } from './game.js';
import { RIM } from './layout.js';
import { S as A } from './audio.js';
import { Leak,Refill,Blaze,Seized } from './faults.js';
import { repair,inspect } from './service.js';
import { Deck,span,guide,here } from './e2-deck.js';
import { Sounding,Brace,PullBack,Sleeve,KneeLock,Pry } from './e2-work.js';

const idle=()=>!G.hud.grip.touch&&!G.cur&&!G.leave;
const foot=(k,x,y,z)=>()=>G.mech.legs[k].foot.localToWorld(V(x,y,z));
const done=f=>()=>f.done;
const pair=(a,b)=>()=>a.done&&b.done;
const work=(p,name,steps,model,hints,opts={})=>repair(p,name,steps,{model,hints,...opts});
const note=(t,until,mood='alert')=>{G.yell(t,mood);G.episode.message={t,until};};
const stand=()=>G.sim.phase==='stand'&&idle();

export function init(game){
  const s=game.sim,e=game.episode;
  Object.assign(e,{dense:Math.random()<.5,checks:0,blind:0,misread:0,workAt:0,recovered:0,
    advancing:false,slid:false,kneeDone:false,choose:false});
  Object.assign(e,span(s,e.dense));
  e.deck=new Deck(e);
  game.scan=()=>{
    const a=s.plant[s.lead].b;
    return [a+.58,Math.min(RIM+.03,a+(s.heavy?3.66:4.24))];
  };
  game.checkStep=()=>e.advancing&&idle();
  game.objective='看清桥面';
}
function *rescue(){
  const s=G.sim,e=G.episode,j=s.jam;
  G.objective='拔出后脚';G.instruct='';
  note('桥板咬住了后脚！得从边上割开。',()=>!s.jam,'panic');
  const blade=G.add(new Pry(j.b));
  yield done(blade);
  G.objective='给后脚垫梁';
  const beam=G.add(new Brace({b:j.b},true));
  yield done(beam);
  e.recovered++;G.objective='把重心移回来';
  yield stand;
}

function *firstBoard(e){
  const m=e.fractured;
  G.objective='托住断梁';
  G.sim.dip=.39;G.sim.shake=.64;A.snap();
  e.deck.show(m);
  const f=G.add(new Brace(m));
  note('前脚勉强过去了，后脚踩这儿准得穿！',()=>f.done);
  yield done(f);
  G.objective='补好后腿油缸';
  const line=G.add(new Leak());
  const toe=work(foot('rf',.15,.38,.63),'前爪缠上铁链','焊切 抓拔','panel',
    ['沿爪缝割开铁链','夹走断链'],{art:'chain',priority:.33});
  yield done(line);
  const refill=G.add(new Refill());
  yield pair(refill,toe);
}
function *rightFront(e){
  G.objective='检查抬腿开关';
  const probe=inspect('front',{label:'抬腿灯不亮',hint:'拿探针扫一下接线盒。',hint2:'找断开的那一根。'});
  yield done(probe);
  const wire=work(probe.pos,'开关线断了','抓拖 焊焊','cable',
    ['把断线拖回接头','沿断口焊好']);
  yield done(wire);
  G.objective='松开右前膝';
  // 先烤，最后拔出的那一下要抬腿。不阻止提前撑住，太热随时能放下。
  G.lockKey='';
  const lock=G.add(new Seized('knee'));
  note('得先烤松。等脚离了地，我才能把销拔出来。',()=>lock.done||lock.warm);
  yield done(lock);
}
function *rightRear(e){
  G.objective='松开后腿套筒';
  const ice=G.add(new Sleeve('rr',false));
  const cuff=work('front','前舱灯忽明忽暗','气吸 扳拧','cable',
    ['向右下拉，抽走黑烟','顺时针拧紧灯座'],{art:'light',load:.073});
  note('后腿这截锈死了，烤松了再敲！',()=>ice.done);
  yield pair(ice,cuff);
  const pressure=work('tail','油压还没回来','扳松 气打','pump',
    ['逆时针松开补油口','向左上推，补进新油']);
  pressure.steps[1].oil='new';
  G.objective='补回油压';yield done(pressure);
}
function *leftFront(e){
  G.objective='救左前腿';
  const heat=G.add(new Sleeve('lf',true));
  const pipe=work('tail','回油管冒烟','冻 焊焊','pipe',
    ['来回涂，封住漏口','沿管壁补焊'],{art:'hose'});
  note('左前腿烫红了！这回可别再用火烤。',()=>heat.done);
  yield pair(heat,pipe);
  G.objective='护住舱底';
  const shield=work('pod','隔热板翘起','焊烤 抓装 气打','panel',
    ['烤软隔热胶','压回隔热板','向左上推，打胶封边']);
  shield.steps[2].oil='mud';yield done(shield);
}
function *sparks(e){
  G.objective='灭掉舱后的火';
  const fire=G.add(new Blaze());
  note('别开舱门！我先把火压下去。',()=>fire.done,'panic');
  const filter=work('front','通风口堵住了','扳敲 气吸','pump',
    ['敲松积灰','向右下拉，吸走积灰']);
  yield pair(fire,filter);
  G.objective='固定防火挡板';
  const damper=work('tail','挡板掉了半边','焊切 抓拖 冻','rail',
    ['切掉翘起的边','拉回防火挡板','来回涂，压住余火']);
  yield done(damper);
}
function *lastBeams(e){
  G.objective='拖回滑出的梁';
  const s=G.sim,m=s.plant.rr.b<e.fractured.b-.39?e.fractured:e.last;
  e.slid=true;
  e.deck.show(e.thin);e.deck.show(e.last);e.deck.slipOut(m);
  G.fx.spark(here(m.b,2.16,.10),15,2.1);
  note('梁头滑出去了。往回拉，给后脚留宽的！',()=>!e.deck.moving,'panic');
  const seat=G.add(new PullBack(m));yield done(seat);
  G.objective='加固承重处';
  const brace=work(()=>here(m.b,1.24,.24),'墩槽裂开了','焊焊 冻','rail',
    ['沿梁座焊一圈','把焊口吹凉'],{priority:.47,aimSpec:{r:1.14,d:V(0,.79,1)}});
  yield done(brace);
  const piston=work('tail','后腿在往下沉','气打 扳拧','pump',
    ['向左上推，顶起后梁','顺时针锁住支柱']);
  yield done(piston);
}
function *finalRail(e){
  G.objective='稳住后腿';
  const hinge=work('rr','后踝护板扭了','扳松 抓拔 气吸','rail',
    ['逆时针松开卡子','拔掉坏护板','向右下拉，清出铁屑']);
  const strap=work('pod','救生舱吊环发烫','冻 扳敲','bolt',
    ['来回涂凉吊环','敲紧环座']);
  yield pair(hinge,strap);
}
function *lastKnee(e){
  G.objective='抬空后脚锁膝';
  G.lockKey='';
  const f=G.add(new KneeLock());
  note('膝锁还差半格！撑住，我把它拧到底。',()=>f.done);
  yield done(f);
}
function *straighten(){
  G.objective='校直制动管';
  const stop=work('tail','制动管弯了','焊烤 扳敲','pipe',
    ['把弯头烤软','敲直管口']);
  yield done(stop);
}
const repairs=[null,firstBoard,rightFront,rightRear,leftFront,sparks,lastBeams,finalRail,straighten];

function needsScan(s){
  const a=s.plant[s.lead].b;
  if(a+.85>RIM+.15)return false;
  const lo=a+.85,hi=Math.min(RIM-.1,a+2.94);
  return !s.scans.some(([x,y])=>x<=lo&&y>=hi-.10);
}
function clearScan(e){
  if(e.probe&&!e.probe.done&&!e.probe.dead){
    e.probe.dead=true;e.blind++;
    if(G.cur===e.probe){G.free();G.cur=null;G.go(.28);}
  }
  e.probe=null;e.choose=false;
}
export function* run(){
  const s=G.sim,e=G.episode;
  yield ()=>G.ct>.89;
  while(!s.home){
    yield stand;
    if(s.jam){yield* rescue();continue;}
    if(s.home)break;
    if(s.steps>e.workAt){
      e.workAt=s.steps;
      G.stage=s.steps;e.advancing=false;
      const task=repairs[s.steps];
      if(task){
        G.lockKey='先修好这处再抬腿';
        yield* task(e);
        yield idle;
        G.lockKey='';
      }
    }
    if(s.home)break;
    if(s.steps>=8&&!e.kneeDone&&s.heavy&&s.plant.rr.b>15.15){
      yield* lastKnee(e);
      yield idle;
    }
    const n=s.steps;
    if(needsScan(s)){
      e.probe=G.add(new Sounding());e.choose=true;
      e.probe.label=s.heavy?'先照后脚的梁':'先照前脚的梁';
    }
    e.advancing=true;G.stage=n+1;
    while(!s.jam&&s.steps===n&&!s.home){
      yield ()=>s.moving||s.jam||s.steps>n||s.home;
      clearScan(e);
      yield ()=>s.phase==='stuck'||s.phase==='sunk'||s.phase==='walk'||s.steps>n||s.home;
      if(s.phase==='stuck'){
        // 前脚踩空能收回。还抬着便可以直接照梁，不必等再迈一步才继续。
        yield ()=>s.raised||s.phase==='stand';
        if(needsScan(s)){e.probe=G.add(new Sounding());e.choose=true;}
        continue;
      }
      yield ()=>s.steps>n||s.jam||s.home;
    }
    e.advancing=false;
    yield stand;
  }
  G.objective='踏上石墩';G.instruct='';G.lockKey='';
  clearScan(e);
}
export function onStep(dt,g){
  const s=g.sim,e=g.episode,msg=e.message;
  if(msg&&msg.until()){
    const h=g.hud;if(h.e.say.textContent===msg.t)h.sayT=0;e.message=null;
  }
  if(e.advancing&&!s.moving&&!s.jam){
    const scan=e.probe&&!e.probe.done,up=s.raised;
    g.objective=up?(s.heavy?'给后脚找宽梁':'给前脚找梁'):scan?'照梁或抢步':s.heavy?'轮到后脚':'轮到前脚';
    if(e.kneeDone)g.objective='迈上石墩';
    g.instruct=up&&s.ready?(s.mark?.ok?'脚印绿了，点迈步':scan?'没照过，可以先探':'等绿脚印'):
      s.phase==='stand'&&!scan?'点撑住，抬起这只脚':'';
  }else g.instruct='';
  if(s.moving)g.objective=s.hit?'往前挪重心':'收回踩空的脚';
}
export function onFrame(dt,g){
  const e=g.episode;
  // 板缝炸开的声音在脚下，坠到底下的撞击声迟两秒才传上来。
  if(g.pre&&g.scene&&g.pre0>2)e.fallAt??=g.now;
  if(e.fallAt&&!e.echo&&g.now-e.fallAt>2&&!g.over){
    e.echo=true;A.thunder();g.hud.buzz(16);
  }
  e.deck.draw(dt);
}
export function draw(p){guide(p);}
export function progress(g){
  const e=g.episode,s=g.sim;
  e.progress=Math.max(e.progress||0,s.home?1:Math.min(.966,s.steps/9));
  return e.progress;
}
export function shot(g){
  const s=g.sim;
  if(g.over||g.cur||g.episode.channel||g.pre>0)return null;
  const h=g.hud,b=h.box.solid,short=g.h<330;
  const x=s.heavy?.0:1.02;
  return g.fit({l:g.w*.118,r:g.w*.884,t:b[1].b+5,b:b[3].t-4},
    V(x,1.56,.27),5.60,short?3.06:3.22,V(s.heavy?-.11:.19,.385,1));
}
