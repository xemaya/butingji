// 06-3 救生舱悬空。选先抬哪只前脚。前两步走掉裂梁，收带时必须让右脚离地。
// 尾段七步走完仍不算救到人。最后晃过中线的那一下，由玩家亲手收绳、插销。
import { V, clamp, damp } from '../kit.js';
import { G } from './game.js';
import { Strap, Leak, Refill, Blaze } from './faults.js';
import { repair } from './service.js';
import { S as A } from './audio.js';
import { build, cabin, model, mount, Stay, TwinReel } from './e3-harness.js';
import { panel, view } from './e3-dial.js';

const clear=()=>!G.cur&&!G.leave&&!G.hud.grip.touch;
const still=()=>G.sim.phase==='stand';
const strides=[2,3,2,3,2,2,2];
const inPod=(...xyz)=>()=>cabin(...xyz),base=(...xyz)=>()=>mount(...xyz);
const fixed=(k,label,ops,model,hints,opts={})=>repair(k,label,ops,{model,hints,...opts});
const cracked=f=>f.done||f.st>0;

export function init(g){
  const s=g.sim,e=g.episode;
  Object.assign(e,{
    cracked:Math.random()<.50,under:s.plant.rf.b+.09,extra:0,slides:0,
    choosing:true,path:'',feet:[],sway:0,take:0,pin:0,phase:0,
    people:false,breath:false,safeT:0,locked:false,
    done:0,needed:27,history:[],when:0,
  });
  g.stage=0;g.lockKey='先点前脚';
  g.checkStep=()=>!e.choosing&&!e.securing;
  build(e);
}

export function at(x,y,g=G){
  const e=g.episode,s=g.sim;
  if(!e.choosing||g.cur||!still()||g.ct<.69)return false;
  const hit=e.feet.find(f=>Math.hypot(f.x-x,f.y-y)<28||Math.abs(f.x1-x)<47&&Math.abs(f.y1-y)<21);
  if(!hit)return false;
  s.turn=hit.key==='rf'?1:0;
  e.path=s.turn?'brace':'rush';e.choosing=false;e.feet=[];
  g.lockKey='';g.instruct='';A.bite();g.hud.buzz(22);
  return true;
}
export const draw=(p,g)=>panel(p,g);
export const shot=g=>view(g);
export const onFrame=(dt,g)=>model(g.episode,g,dt);
export function progress(g){
  const e=g.episode,f=e.task;
  if(e.locked)return 1;
  const a=f&&!f.done?clamp((f.st+f.p)/f.steps.length):0;
  return clamp(.25*g.sim.steps/7+.75*(e.done+a)/e.needed,0,.985);
}
export function deed(g){
  const e=g.episode,s=g.sim;
  if(s.buckles)return [false,'腿发烫，先落脚再接着收带'];
  if(s.stumbles)return [false,'等脚印变绿再迈'];
  if(e.reel?.turns)return [false,'指针过绿格时再收带'];
  if(s.worst>2.65)return [false,'抬左脚后尽快迈，别让舱撞上护栏'];
  if(s.v<(g.hard?26:39))return [false,e.cracked&&e.path==='brace'?'脚下的梁在裂，先离开它':'修好就迈，别在桥上久站'];
  return [true,''];
}
function say(text,until,mood='alert'){
  G.yell(text,mood);G.episode.line={text,until};
}
function goal(t){
  G.episode.objective=t;G.objective=t;G.instruct='';
}
function* finish(f){
  const e=G.episode;e.task=f;
  yield ()=>f.done;
  e.history.push([f.label,+G.time.toFixed(1),G.sim.steps,+G.sim.v.toFixed(2),+G.sim.worst.toFixed(2)]);
  e.done++;
  yield clear;
  e.task=null;
}
function* work(...args){yield* finish(fixed(...args));}

function* go(n){
  const s=G.sim,e=G.episode;
  G.lockKey='';G.stage=n;e.walking=true;
  yield ()=>s.steps>=n;
  e.walking=false;G.instruct='';
}
function* offBeam(){
  const s=G.sim,e=G.episode;
  yield* go(1);
  // 断缆在第一脚擦过机尾。可以让后脚先跟上，也能在四脚站稳时先松开卡子。
  G.stage=2;goal('松开机尾的缆');
  const f=fixed(base(-1.72,3.19,1.82),'断缆挂在机尾','扳敲 抓拔','cable',
    ['敲松卡住的缆钩','夹住缆头，往外拔'],{art:'chain',opt:true,load:.19});
  e.snag=f;
  say(e.path==='rush'?'机尾还挂着断缆，先迈也行！':'断缆挂住了，松钩就能甩掉！',()=>cracked(f));
  yield* finish(f);
  e.snag=null;A.snap();s.shake=.24;
  if(s.steps<2)yield* go(2);
  yield still;
}
function* down(){
  if(still())return;
  goal('先把脚落下');
  yield still;
}
function* buckle(i){
  const e=G.episode;
  G.lockKey='';
  goal(i?'抬右脚收前带':'抬右脚收后带');
  const f=new Strap(i);
  f.label=i?'前带脱钩':'后带脱钩';
  f.steps[1].dir=1;
  f.steps[1].h='顺时针转，收紧扣带';
  const dir=i?'前':'后';
  say(dir+'面这条垂下来了，抬右脚！',()=>!f.blocked||f.done);
  e.buckle=f;
  yield* finish(G.add(f));
  e.buckle=null;
  yield* down();
}
function* secure(){
  const s=G.sim,e=G.episode;
  // 快走路线已经离开裂梁，站定后临时压低左侧，不额外迈步。
  const next=s.turn;
  s.turn=1;s.place();
  e.securing=true;
  yield* buckle(1);
  G.lockKey='先松棘轮';
  goal('松开后带的棘轮');
  const ratchet=fixed(base(-.91,3.21,1.31),'棘轮锈死了','焊烤 扳松','wheel',['按住，烤红锈口','逆时针松开棘轮']);
  say('后带咬死了。烤松它，再收！',()=>cracked(ratchet));
  yield* finish(ratchet);
  goal('疏通回油管');
  yield* work(base(-1.31,3.08,1.78),'回油管堵了','气吸 气打','pump',['抽出脏油','给绞盘打油']);
  yield* buckle(0);
  G.lockKey='先修导轨';
  e.secured=true;s.turn=next;s.place();
  goal('理顺两条带');
  if(e.path==='brace'){
    yield* work(base(.83,3.14,1.46),'导带轮歪了','扳松 抓拖 扳拧','wheel',
      ['拧松轮座','把导轮拉回轴上','拧紧导轮']);
  }else{
    yield* work(inPod(.83,.27,1.04),'窗框扯开了','焊烤 扳敲 冻','rail',
      ['烤软窗框的弯角','敲正窗框','喷凉定形']);
    goal('把挡块补回去');
    yield* work(inPod(-1.08,-.33,.98),'舱角撞碎了','抓装 焊焊','panel',
      ['把挡块装回舱角','焊牢挡块']);
  }
  e.securing=false;G.lockKey='';
}

function* stays(){
  const e=G.episode,s=G.sim;
  e.phase=3;s.swayOn=1;
  G.lockKey='先看撑杆';
  goal('找断掉的撑杆');
  const scan=G.add(new Stay(e));
  say('外面没裂，听着像是里面断了。',()=>scan.focused);
  yield* finish(scan);
  const rod=base(-.10+(scan.index-1.5)*.448,2.88,1.81);
  goal('接回撑住舱的杆');
  yield* work(rod,'撑杆断了','焊切 抓拖 焊焊','rail',['沿线切开钢罩','把两头拉齐','焊牢接缝']);
  goal('固定撑杆两头');
  const seat=fixed(base(-.10+(scan.index-1.5)*.448,3.49,1.78),'撑杆缺了卡座','气吸 抓装 焊焊','rail',
    ['吸走槽里的焊渣','把新卡座拖入槽中','沿着卡座焊牢']);
  say('杆接上了，还差顶上的卡座。',()=>cracked(seat));
  yield* finish(seat);
  goal('别让撑杆再歪');
  yield* work(base(.48,2.55,1.72),'底座鼓了','冻 扳敲','bolt',['喷凉鼓起的铆钉','敲平底座']);
  yield* work(base(-1.08,2.54,1.84),'护管挤裂了','气打 扳拧','pipe',['把胶打进裂缝','拧紧管箍'],{art:'hose'});
}

function* windowAndDoor(){
  const e=G.episode,s=G.sim;
  e.phase=4;e.people=true;G.lockKey='';G.stage=5;
  goal('先护窗，还是关门');
  G.go(.39);A.snap();s.shake=.45;
  const glass=e.glass=fixed(inPod(-.80,.115,.987),'窗裂了','气打 冻','panel',['往裂纹里打胶','把胶吹硬'],{art:'glass',opt:true});
  const door=e.door=fixed(inPod(.16,-.137,1.022),'门漏烟','扳敲 抓拖','rail',['敲正门闩','把门压回门框'],{opt:true});
  glass.node.scale.setScalar(.67);
  e.choice={glass,door};
  say('手还贴在窗上！门缝里也在进烟！',()=>!!G.cur,'panic');
  yield ()=>cracked(glass)||cracked(door);
  const glassFirst=cracked(glass);
  e.second=glassFirst?'glass':'door';
  const a=glassFirst?glass:door,b=glassFirst?door:glass;
  e.choice=null;
  goal(glassFirst?'先把窗封好':'先把门压紧');
  yield* finish(a);
  goal(glassFirst?'堵住门缝的烟':'赶紧护住窗');
  yield* finish(b);
  if(glassFirst){
    goal('把舱里的烟抽出去');
    const smoke=fixed(inPod(.79,.14,.99),'舱里全是烟','气吸 扳拧','pump',['往回拉，抽走浓烟','拧紧换气口'],{opt:true});
    say('咳得厉害！把烟抽出去！',()=>cracked(smoke),'panic');
    yield* finish(smoke);
  }else{
    goal('卸下开裂的边框');
    const frame=fixed(inPod(-.84,.31,1.01),'窗边要掉了','焊切 抓拔','rail',['割开破掉的金属边','夹走松动的边框'],{opt:true});
    say('门挡住烟了，窗边还有块碎铁！',()=>cracked(frame));
    yield* finish(frame);
  }
  e.breath=true;
  goal('保住换气扇');
  yield* work(inPod(.80,.116,1.04),'风扇被熏黑','气吸 抓装 扳拧','wheel',
    ['吸净叶片里的灰','装回滤网','拧紧轴盖'],{opt:true});
  if(s.steps<5)yield* go(5);
  yield still;
}
function* latch(){
  const e=G.episode;
  e.phase=7;G.lockKey='先扣牢救生舱';
  goal('收回绞盘的余绳');
  yield* work(base(-1.38,3.24,1.31),'卷筒卡住了','焊烤 扳敲','wheel',['烤开卡齿上的锈','敲松绞盘']);
  e.final=true;e.sway=1;e.beat=0;G.go(.44);
  goal('指针进绿格就收');
  const reel=e.reel=G.add(new TwinReel(e));
  say('看中间那一格，两条带一起收！',()=>e.taut);
  yield* finish(reel);
  goal('十二个人，一个没少');
  G.cutscene=true;G.go(.48);
  yield 1.63;
  G.cutscene=false;
}

export function* run(){
  const e=G.episode,s=G.sim;
  goal(e.cracked?'梁在裂，点一只脚':'梁还稳，点一只脚');
  say(e.cracked?'脚下在裂，先走还是先收带？':'这根梁还结实，能站住收带。',()=>!e.choosing);
  G.go(.45);
  yield ()=>!!e.path;
  e.phase=1;
  if(e.path==='rush'){
    e.needed++;
    yield* offBeam();
    yield* secure();
  }else{
    yield* secure();
    yield* offBeam();
  }
  e.phase=2;G.lockKey='修好后腿';
  goal('堵住后腿漏油');
  const oil=G.add(new Leak());
  say('后腿漏了，再抬可就撑不住了！',()=>cracked(oil),'panic');
  yield* finish(oil);
  yield* finish(G.add(new Refill()));
  goal('扶正后脚');
  yield* work('rr','脚垫偏了','抓拖 扳拧','rail',['把脚垫拖回去','拧紧脚垫'],{clearPort:true});
  yield* go(3);
  yield* stays();
  yield* go(4);
  yield* windowAndDoor();
  e.phase=5;G.lockKey='先灭火';
  goal('扑灭油管上的火');
  const fire=G.add(new Blaze());
  say('火追到油管上了，先灭火！',()=>fire.done,'panic');
  yield* finish(fire);
  goal('封住起火的油管');
  yield* work(base(-1.73,3.28,1.32),'油管烧穿','冻 焊焊','pipe',['先把漏口冻住','沿着裂口焊牢'],{art:'hose'});
  yield* work(base(-1.92,2.86,1.81),'油泵空转','扳松 气吸','pump',['拧松排气阀','抽出气泡']);
  yield* go(6);
  e.phase=6;G.lockKey='先锁滑轨';
  goal('让舱坐回滑轨');
  yield* work(base(.74,3.03,1.41),'滑轨刮住了','焊切 抓拔','rail',['切下卷边','夹掉碎铁'],{clearPort:true});
  yield* work(base(-.77,3.14,1.38),'锁销顶歪了','扳敲 气打','bolt',['敲正插销孔','给孔里打油']);
  yield* work(base(.42,2.71,1.62),'止退片裂了','抓拔 抓装','socket',['把旧片拔掉','把新片送进槽里'],{clearPort:true});
  goal('稳住救生舱');
  const valve=fixed(base(.683,3.11,1.59),'缓冲阀开裂','气打 焊焊 冻','pipe',
    ['往裂口里打胶','焊住阀体裂缝','把焊口喷凉']);
  say('再晃一下就到岸了，别让舱撞上去！',()=>cracked(valve));
  yield* finish(valve);
  yield* go(7);
  yield* latch();
}

export function onStep(dt,g){
  const s=g.sim,e=g.episode;
  const h=g.hud,f=e.buckle;
  if(e.line){
    if(h.sayT<=0||h.e.say.textContent!==e.line.text)e.line=null;
    else if(e.line.until()){h.sayT=0;e.line=null;}
  }
  if(!s.moving)s.cells=strides[s.steps]||2;
  if(e.cracked&&s.steps<2&&e.extra<15){
    const wear=Math.min(15-e.extra,dt*.245);e.extra+=wear;s.v-=wear;
    if(Math.random()<dt*12)g.fx.spark(V(e.under-s.travel,.063,1.73),3,2.2,[3,1,.21]);
  }
  if(!e.choosing&&e.path==='rush'&&!e.impact&&s.phase==='swing'&&s.lead==='lf'){
    // 离开断梁时重心向桥外一甩，后脚抬起前必须把这一步迈完。
    e.impact=1;s.pod+=.16;s.podV+=.18;s.shake=.33;A.snap();
  }
  if(e.choosing&&g.time>6&&g.time<12)g.instruct='直接点一只前脚';
  if(e.walking){
    g.objective=s.moving?'跟上前脚':s.phase==='raised'?(s.solid?'脚印绿了，迈步':'等脚印变绿'):
      s.lead==='rf'?'抬右脚，往前走':'抬左脚，往前走';
    if(!s.moving&&s.phase==='stand'&&s.pt>5&&!g.hard)g.instruct='点撑住，抬脚';
    else g.instruct='';
  }
  if(f&&!f.done){
    g.objective=f.st===2?'点牢固定片':f.blocked?'抬右脚，带子才松':f.st?'拧紧扣带':'趁松挂上带子';
    g.instruct=f.blocked&&still()&&!G.cur?'先点撑住':'';
  }
  if(e.people&&!e.breath&&Math.random()<dt*(e.door?.done?4:14)){
    g.fx.smoke(cabin(-.11,.05,.96),1,.044,{a:.4,s0:.05,s1:.51,vy:.29,life:1.58});
  }
  if(e.breath)e.safeT+=dt;
  if(e.final){
    if(!e.taut&&!e.reel.caught)e.beat+=dt;
    e.sway=e.taut?damp(e.sway,0,12,dt):e.reel.caught?e.catchAt*(1-e.take):Math.cos(e.beat*1.91);
    if(e.reel.centered&&!e.wasGreen&&!e.taut){A.bite();g.hud.buzz(13);}
    e.wasGreen=e.reel.centered;
  }
}
