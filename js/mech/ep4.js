// 三足过桥。先拆掉右后腿省拖拽，先修限位销能把重量挪离裂梁。
// 过桥后要把同一只救生舱落在接应车上，两只托架灯都绿了再解最后一根带子。
import {G} from './game.js';
import {Limit,Shed,Stump,Press,Blaze} from './faults.js';
import {S as A} from './audio.js';
import {slot,repair,inspect} from './service.js';
import {THREE as T,V,sm,clamp,lerp,mesh,mg,box,at,damp,tube} from '../kit.js';

const link=()=>G.episode;
const lock=(v='')=>{G.lockKey=v;};
const full=()=>!G.cur&&!G.leave&&!G.hud.grip.touch;
const connect=(k,label,ops,o)=>repair(k,label,ops,{lock:true,...o});
function* clear(f){
  yield ()=>f.done&&full();
  link().fixed++;
}
function* job(k,label,ops,o={}){
  yield* clear(connect(k,label,ops,o));
}
function* stance(){
  yield ()=>full()&&G.sim.phase==='stand';
}
function* walk(n){
  lock();
  const s=G.sim;
  G.stage=n;
  while(s.steps<n&&!s.atEdge&&!s.leaving){
    G.objective=s.k>.55?s.solid?'落脚，往前走':'等脚印变绿':'抬脚，离开这块板';
    yield .10;
  }
}
function* selection(a,b){
  const E=link();
  E.options=[a,b];
  yield ()=>E.options.some(f=>f.touched||f.st||f===G.hud.grip.t||f.done);
  const left=!!(a.touched||a.st||a===G.hud.grip.t||a.done);
  const other=left?b:a;
  other.dead=true;other.gone?.();
  E.options=null;
  yield* clear(left?a:b);
  return left;
}

export function init(){
  const E=link(),s=G.sim;
  E.fixed=0;E.cracked=Math.random()<.5;E.sink=0;E.atStart=s.travel;E.test=0;
  G.objective='点撑住，试试脚下的梁';
  // 踩一次看横梁。开裂时有断口、翘起的钢筋和下沉，没有则只有承重黄条。
  const floor=E.floor=new T.Group();G.root.add(floor);
  const iron=c=>new T.MeshStandardMaterial({color:c,metalness:.46,roughness:.48});
  const paw=E.paw=new T.Group(); G.root.add(paw);
  const hooks=[-1,0,1].flatMap(i=>[
    at(box(.65,.085,.078,.02),.46,0,i*.16),
    at(box(.095,.201,.078,.018),.768,-.071,i*.16,0,0,-.27)
  ]);
  paw.add(mesh(mg(hooks),iron(0xc18a31),true));
  const cross=box(1.02,.13,1.76,.025);
  floor.add(mesh(cross,iron(0x394047),true));
  const marks=[];
  for(let i=-2;i<=2;i++)marks.push(at(box(.12,.117,.096,.01),i*.174,.012,.885,0,0,.26));
  floor.add(mesh(mg(marks),iron(0xffab16),false));
  if(E.cracked){
    const c=[[.41,.081,.31],[.21,.09,.49],[.23,.092,.67],[-.08,.091,.86],[-.09,-.09,.96]];
    floor.add(mesh(tube(c,.031,17,7),iron(0x100f0e),false));
    floor.add(mesh(tube([[-.31,.025,.84],[-.44,.11,.93],[-.31,.17,1.04]],.023,11,6),iron(0xce5524),false));
  }
  floor.position.set(-2.62,-.032,1.62);
  s.open=1;
  G.body.world.chasm(s.edge);
}
export function onFrame(dt){
  const e=link(),s=G.sim;
  e.paw.visible=!!e.hookAngle;
  const foot=s.feet.rf;
  e.paw.position.set(foot.x+.24,foot.y+.2,foot.z);e.paw.rotation.z=foot.tilt||0;
  e.paw.scale.x=Math.max(.02,e.hookAngle||0);
  e.floor.position.x=e.atStart-2.62-s.travel;
  e.floor.position.y=-.04-e.sink*.28;
  e.floor.rotation.z=e.sink*.19;
  e.floor.visible=s.steps<3;
  if(s.ashore){
    for(let i=0;i<2;i++)G.rig.clips[i]=!!e['fast'+i];
  }
}
export function onStep(dt){
  if(!dt)return;
  const E=link(),s=G.sim;
  if(E.snared){
    E.tension=clamp(E.tension+(E.sling?.012:.027)*dt);
    if(E.tension>.75&&!E.warned){G.yell('绳子绷白了，快把它割断！','panic');E.warned=true;}
    if(E.tension>=1){s.hurt(12,'tug');E.tension=.4;A.snap();}
  }
  if(!s.steps){
    E.sink=damp(E.sink,E.cracked?(E.test?.98:.52):.04,3.6,dt);
    if(E.cracked&&E.test&&!E.padded)s.v-=.186*dt;
  }
  if(!s.gone&&E.dragging&&!E.cracked&&s.moving)s.v-=.7*dt;
  if(E.nearSide&&s.atEdge&&!s.leaving&&!s.ashore){
    E.hookAngle=damp(E.hookAngle||0,E.connected?1:0,4,dt);
  }
  if(s.ashore&&E.lowering){
    E.offset=clamp(E.offset+dt*.40);
    s.stowed=1-sm(0,1,E.offset);
  }
}
export function progress(){
  const e=link(),s=G.sim;
  if(e.delivered)return 1;
  if(s.ashore)return .81+.18*clamp((e.fixed-(e.bank??e.fixed))/6);
  return Math.min(.80,.075*clamp(e.test)+.32*s.steps/8+.4*clamp(e.fixed/22));
}
export function deed(){
  const e=link(),s=G.sim;
  if(s.stumbles||s.buckles)return [false,'等脚印变绿再迈，发热就先落脚'];
  if(s.low<(s.hard?31:44))return [false,'少让坏腿拖着走，多保住一根主缆'];
  if(!!e.cracked!==!!G.late)return [false,e.cracked?'下次先走出裂梁再拆':'整梁上就能稳稳卸腿'];
  return [true,''];
}
export function draw(p){
  const g=p.g,e=link(),s=G.sim;
  if(G.cur||G.pre||G.hud.calling||G.cutscene||G.ct<.72)return;
  g.save();g.font='900 12px "Noto Sans SC",sans-serif';g.textAlign='center';g.textBaseline='middle';
  const label=(v,t,c='#ffe2a2',offset=32)=>{
    const q=G.scr(v),w=g.measureText(t).width+18;
    let x=clamp(q.x,w*.5+4,G.w-w*.5-4),y=q.y+offset;
    if(y>G.hud.box.solid[3].t-14)y=q.y-33;
    if(y<58)y=62;
    g.fillStyle='rgba(10,15,16,.96)';g.beginPath();g.roundRect(x-w/2,y-12,w,24,5);g.fill();g.fillStyle=c;g.fillText(t,x,y+.5);
  };
  if(e.options)for(const f of e.options)label(f.a(),f.choice);
  if(e.snared&&!e.options)label(slot('tail'),e.sling?'救生舱已扣牢':'绳子在绷紧',e.tension>.62?'#ff8d56':'#ffce93');
  if(!s.steps&&!e.options&&!G.faults.length&&e.test)label(e.floor.position,e.cracked?'横梁裂了':'梁没沉',e.cracked?'#ff8a60':'#a1f3c1',-38);
  if(s.ashore&&e.fast0&&!e.fast1)label(G.rig.truck(-.82,1.43,1),'这边扣住了','#acffc6',-36);
  g.restore();
}
function* releaseLeg(){
  const s=G.sim,E=link();
  if(s.gone)return;
  yield* stance();
  G.objective='查清右后腿的接头';
  const shoulder=()=>slot('tail').add(V(0,-.52,.34));
  const x=inspect(shoulder,{label:'哪根是救生舱的线',kind:'bypass',
    hint:'用探针找那根绕过油管的线。',hint2:'四根直线里，找打弯的那根。'});
  yield* clear(x);
  G.objective='别把舱灯一起卸了';
  yield* job(shoulder,'灯线绕在腿上','抓拖 扳拧',{model:'cable',hints:['把灯线拉回机身','压紧接线柱']});
  G.objective='先截断后腿油路';
  yield* job('rr','油管关不严','扳拧 气吸',{model:'pipe'});
  G.objective='放开关节的保险';
  yield* job('tail','暗销被灰堵住','扳敲 抓拔',{model:'bolt'});
  G.objective='卸掉右后腿';
  E.removing=true;
  const shed=G.add(new Shed());
  yield* clear(shed);E.removing=false;G.cutAt=s.steps;
  // 锁销、油管、暗销都随腿落下。之后只在机身断口、其它三腿上操作。
  G.objective='止住断口漏油';
  yield* clear(G.add(new Stump()));
  yield* job('tail','断口盖不住','抓装 扳拧',{model:'panel'});
}
function* carry(){
  const s=G.sim,E=link();
  G.late=true;E.dragging=true;
  G.objective='抬脚，把限位销抽出来';
  yield* clear(G.add(new Limit(2)));
  yield* walk(1);
  G.objective='护住舱底';
  yield* job('pod','舱底被刮穿','焊焊 冻',{model:'panel'});
  yield* walk(2);
  G.objective='挪开那条腿';
  yield* job('rr','脚掌拖进了缝里','扳松 抓拖 扳拧',{model:'rail'});
  G.objective='让脚掌能收回去';
  yield* job('tail','油缸吸进了烟','气吸 气打',{model:'pump'});
  yield* clear(G.add(new Limit(2)));
  yield* walk(3);
  G.objective='撑到下一根整梁';
  yield* job('front','撑杆烫弯了','冻 扳敲',{model:'rail'});
  yield* walk(4);
  yield* job('body','散热片裂开了','抓装 焊焊',{model:'panel'});
  yield* walk(5);
  G.yell('脚下这块够宽。再拖下去，腿就卡死在断口了！','alert');
  E.dragging=false;
}
function* three(){
  G.objective='把油分到另外三条腿';
  yield* clear(G.add(new Press()));
  yield* job('front','左前油阀压死了','焊烤 扳松',{model:'pipe'});
  yield* walk(1);
  G.objective='右前脚在打滑';
  yield* job('rf','脚钉磨平了','抓拔 抓装 扳敲',{model:'rail'});
  yield* walk(2);
  G.objective='护住左后腿';
  yield* job('tail','左后腿轴承发烫','冻 气打',{model:'wheel'});
  yield* walk(3);
  G.objective='别让舱滑出去';
  yield* job('pod','护栏崩开了','抓拖 焊焊',{model:'rail'});
  yield* walk(4);
  G.objective='给左腿减负';
  yield* job('body','减振器漏油','扳松 气打 扳拧',{model:'pump'});
  G.objective='刹住机身的晃动';
  yield* job('front','平衡锤松了','扳拧 扳敲',{model:'rail'});
  yield* walk(5);
}
function* unload(){
  const E=link(),s=G.sim;
  // 后脚踏实才松绑。到岸后桥火不再扣分，未卸下仍不能结算。
  s.leaving=false;s.set('stand');s.ready=false;G.go(.67);
  E.bank=E.fixed;lock('卸舱中');
  G.objective='稳住三条腿';
  G.yell('接应车到了。谁也别动，我把舱放过去。','calm');
  yield* job('front','支腿油压不齐','气吸 气打',{model:'pump'});
  s.kneel=.72;
  G.objective='敲平车上的托架';
  yield* job(G.rig.truck(-.825,1.37,1.12),'托架被顶歪','扳敲 扳拧',{model:'rail'});
  G.objective='扣住托架左侧';
  yield* job(G.rig.truck(-.825,1.37,1.12),'左扣悬空','抓拖',{model:'socket',hints:['拖进左边的托槽']});
  E.fast0=true;A.clang(.8);
  E.offset=0;E.lowering=true;
  G.cutscene=true;yield ()=>E.offset>=1;G.cutscene=false;
  G.objective='把另一边放实';
  yield* job(G.rig.truck(.825,1.39,1.12),'右扣没压到底','抓拖 扳拧',{model:'socket',hints:['把扣眼对上灯','压紧右扣']});
  E.fast1=true;A.clang(1);
  G.objective='松开背架的锁钩';
  yield* job('body','锁钩烧死了','焊烤 抓拔',{model:'bolt'});
  G.objective='解开最后一条背带';
  G.yell('两盏绿灯。松开吧！','joy');
  yield* job('pod','最后的背带','扳松 抓拔',{model:'rail',hints:['松开带扣','把背带拉出来']});
  E.delivered=true;s.kneel=0;
  G.objective='十二个人都在';
  lock();
}
export function* run(){
  const s=G.sim,E=link();
  G.yell('先踩一下，看看这梁牢不牢。','alert');
  yield ()=>s.free;
  E.test=1;G.hud.buzz(25);
  if(E.cracked){s.dip=.26;A.snap();G.yell('梁裂了！可以先修腿，赶紧挪开。','alert');}
  else G.yell('整梁，站得住。可以在这儿拆。','calm');
  G.objective='先落脚，选怎么过桥';
  yield* stance();
  G.objective='现在卸腿，还是再走几步';
  const remove=connect('tail','卸腿油阀','扳松 气吸',{model:'pipe'});
  const free=connect('rr','拖脚钢板','焊烤 扳敲',{model:'rail'});
  remove.choice='就地卸腿';free.choice='先修再走';
  const early=yield* selection(remove,free);
  if(early&&E.cracked){
    G.objective='先把裂梁垫稳';
    yield* job('rr','横梁在下沉','抓装 焊焊',{model:'rail'}); E.padded=true;
  }
  if(!early)yield* carry();
  yield* releaseLeg();
  if(early)yield* three();
  G.objective='扑灭油管上的火';
  yield* clear(G.add(new Blaze()));
  yield* job('body','冷却管被熏黑了','气吸 冻',{model:'pipe'});
  G.objective='找出哪根绳还在拉';
  G.yell('后脚叫缆绳钩住了！舱都被它带歪了。','panic');
  E.tension=0;E.snared=true;
  const bind=connect('tail','背带往下滑','抓拖 扳拧',{model:'rail',hints:['把带子扣回去','拧紧保险']});
  bind.choice='稳舱，松开缆绳';
  const pull=connect('rf','脚掌往前滑','扳敲 焊焊',{model:'rail'});
  pull.choice='撑脚，护住机身';
  E.sling=yield* selection(bind,pull);
  if(E.sling){
    G.objective='拉回被拽松的护栏';
    yield* job('pod','护栏顶住舱门','扳松 抓拖',{model:'rail'});
  }else{
    G.objective='托住救生舱的重量';
    yield* job('body','横杆被压弯了','焊烤 扳敲 冻',{model:'rail'});
  }
  G.objective='救出最后一条后腿';
  const cable=()=>slot('lr').add(V(.16,.09,.48));
  yield* job(cable,'钢索挂住了后脚','焊切 抓拔',{art:'chain',hints:['顺着铁索的裂缝割断','把断头扯开']});
  E.snared=false;A.snap();G.hud.buzz(58);
  yield* walk(6);
  G.objective='调平肩上的油缸';
  yield* job('front','伸缩杆走偏','抓拖 扳拧',{model:'rail'});
  while(!s.atEdge&&!s.leaving)yield* walk(s.steps+1);
  yield ()=>!s.moving;
  G.stage=s.steps;
  E.nearSide=true;
  // 断口和前脚都在画面里。先把前脚收紧，临起跳才把控制权还给落脚键。
  G.objective='把前脚的爪尖放出来';
  G.yell('还差一截！把脚尖伸出去，抓住对岸。','alert');
  yield* job('rf','爪尖缩不出来','气吸 扳松 抓拖',
    {model:'rail',hints:['吸掉槽里的灰','松开锁扣','把爪尖拉出卡槽']});
  E.connected=true;
  if(E.sling){
    G.objective='把肩上的缆扣锁死';
    yield* job('tail','背上的缆扣崩开了','抓装 扳拧',{model:'socket'});
  }else{
    G.objective='稳住刚修过的前脚';
    yield* job('front','泄压阀烧红了','冻 扳拧',{model:'nozzle'});
  }
  G.objective='看准绿脚印，跨过去';
  G.stage=s.steps+1;G.yell('够得着！等桥摆回来。','alert');
  yield ()=>s.ashore;
  G.objective='先把舱放上车';
  yield* unload();
}

