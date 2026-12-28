// 第一场：图纸有真有假。刀盘发飘就停下灌浆，发沉就接着推。
import { V } from '../kit.js';
import { Fault } from '../chain.js';
import { S as A } from './audio.js';
import { G } from './game.js';
import { L } from './layout.js';
import { LN, PU } from './tools.js';
import { Ram, Oil, Plate, Seam, Clay, Head, parked } from './faults.js';
import { clear, put, man, lu, crew, coin, Rule } from './beats.js';
import { repair, inspect } from './work.js';
import { logStrip,survey } from './e1-paper.js';
import { Strata } from './e1-strata.js';
import { Collapse } from './e1-rubble.js';

const push=(h='向左上推，灌浆')=>({k:PU,m:'pump',dir:-1,oil:'mud',h}),back={k:PU,m:'pump',dir:1,oil:'mud',h:'浆顶回来了，向右下拉'};
const chill={k:LN,m:'paint',v:.72,h:'来回喷，冻住流泥'};
const LABEL={[PU]:'往洞里灌浆',[LN]:'洞边在流泥'};
const name=f=>f.s.dir>0?'浆顶回来了':f.st&&f.s.k===PU&&f.st===f.steps.length-1?'再灌一次':LABEL[f.s.k];
// 洞口塌在前盾边上，看得见，直接灌
class Hole extends parked(Fault){
  constructor(steps=[push(),push('再向左上推，压实')]){super({label:'往洞里灌浆',load:1,pos:V(...L.Pit),steps});this.fill=0;}
  born(){this.label=name(this);G.body.props.pit(0);}
  left(){this.fresh=1;}
  upd(dt){
    super.upd(dt);if(this.done)return;
    if(this.fresh){this.fresh=0;this.label=name(this);}
    this.fill=Math.max(this.fill,(this.st+this.p)/this.steps.length);G.body.props.pit(this.fill);
  }
  gone(){G.body.props.pit(1);}
}
function shuffle(a){
  for(let i=a.length-1;i;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
  return a;
}
function chart(){
  // 五格中有三个空洞，位置和被人改过的格子分开抽。笔迹可疑不是铁证。
  const holes=shuffle([1,1,1,0,0]),changed=shuffle([0,1,2,3,4]).slice(0,Math.floor(Math.random()*5));
  const cell=(a,empty,lie,mark=false)=>({a,empty,paper:empty!==lie?'空':'实',doubled:mark,real:null,done:false});
  return [
    cell(0,true,true),cell(8,false,false),
    ...[12.4,16.3,19.9,26.8,31.4].map((a,i)=>{
      const lie=changed.includes(i);
      return {...cell(a,!!holes[i],lie,coin(lie?.84:.16)),i};
    }),
    {...cell(35,true,true),last:true}
  ];
}
export class Law extends Rule{
  constructor(G,s){
    super(G,s);s.goal=38;s.span=s.hard?262:305;s.limit=.7;
    this.land=new Strata(G);this.A=[6,3];this.S=[14,7];this.zones=chart();this.stage='launch';
    this.stuck=0;this.surveys=0;this.misread=0;this.impacts=0;
  }
  showCrew(){
    this.tunnel=new Collapse(G);
    G.ct=1;
  }
  shot(){
    if(this.stage==='break')return this.land.view(G);
    // 短屏给刀盘上面的转速字留出一行。否则它只好挪到左边，正盖住敲击座。
    if(G.h<330&&G.state==='play'){
      const d=Math.max(12.36,19.1*G.h/G.w);
      if(!this.tunnel?.node.visible)return {at:V(-.67,-.09,.13),n:V(.855,.148,1),d,x:G.w*.516,y:G.h*.502};
    }
    if(this.tunnel?.node.visible){
      if(G.hud.calling)return this.tunnel.view(G);
      this.machine();
    }
  }
  machine(){if(this.tunnel)this.tunnel.node.visible=false;G.ct=1;}
  scene(dt){
    this.s.light=1;
    if(this.tunnel?.node.visible)this.tunnel.frame(dt);
  }
  onFrame(dt,g){this.land.frame(g,this);}
  winShot(g){return this.land.view(g);}
  enter(z){
    const s=this.s;
    this.ask=null;this.z=z;z.real=z.empty?'空':'实';z.at=this.t;z.k=s.shocks;
    this.stay=0;this.half=Math.floor(s.pos*2);
    s.light=z.empty?1:-1;s.drag=z.empty?1:.69;A.spin(z.empty);
    G.hud.buzz(z.empty?[12,28,12,28]:[48,32,48]);
    if(!z.empty)return;
    s.limit=s.pos+.58;G.body.props.pit(0);
    if(!z.scanned&&z.i!=null&&z.paper==='实'){
      // 错图上的空洞比标出的地层更早到，一头扎进去。提前停推才能免掉这一下。
      if(!s.halted){this.misread++;s.crack('void');}
    }
  }
  leave(){
    const s=this.s;
    this.z.done=true;this.z=null;s.light=0;s.drag=1;s.strain=0;
  }
  step(dt){
    const s=this.s,z=this.z;
    s.feed=G.faults.some(f=>f.slow&&!f.done)?.7:1;
    if(this.shutAt!=null&&s.pos>this.shutAt+.55){G.body.props.hidePit();this.shutAt=null;}
    if(this.rap!=null&&this.rap<3&&this.t>this.rapAt+this.rap*.48){
      this.rap++;s.flash=1;A.rap();G.hud.buzz(35);
    }
    if(!z){
      // 笔迹未必露馅。离洞边还差一点时刀盘先失去负荷，耳朵快的人仍来得及停推。
      const q=this.ask;
      if(q?.empty&&q.paper==='实'&&s.pos>=q.a-.27&&!q.warning){
        q.warning=true;s.light=1;A.spin(true);G.hud.buzz([16,22,16]);
        if(!s.halted)G.yell('土断了！停推！','panic');
      }
      s.ease(dt);return;
    }
    if(z.empty){
      if(s.halted)s.ease(dt,3.2);
      else if(this.t-z.at>(z.i==null?1.55:.88))s.press(dt,s.hard?3.6:4.5,'void');
      return;
    }
    s.ease(dt);
    if(s.jam)return;
    if(s.halted){
      this.stay+=dt;
      if(this.stay>.76&&(!z.scanned||z.moving)){
        this.stuck++;s.jam=true;G.foul();A.rock();G.yell('刀盘卡死了！先把手边的活干完！','panic');
      }
    }else{z.moving=true;this.stay=0;}
    const h=Math.floor(s.pos*2);
    if(h>this.half){
      this.half=h;s.flash=.65;A.clink();G.hud.buzz(22);
      for(let i=0;i<4;i++)G.fx.spark(V(3.7,1.1-i*.7,1.3),7,2.7);
    }
  }
  cracked(why,n){
    if(n<3){G.foul();G.yell('路面塌了！快停推，往洞里灌浆！','panic');}
  }
  deeds(){return [[!this.s.shocks,'看准空洞再推，别让路面开裂'],[!this.stuck,'刀盘发沉时别停']];}
  get objective(){
    if(this.s.jam)return '松开刀盘';
    if(this.ask)return this.s.halted?'探查地层':this.ask.warning?'空转，停推':this.ask.doubled?'图上有重笔':'核对地层图';
    if(this.park&&!this.s.halted)return '停推再修';
    if(this.z)return this.z.empty?this.s.halted?'填实空洞':'空转，停推':'硬土，推进';
    if(this.s.halted&&!this.park)return '继续推进';
    return this.job||'打通救援通道';
  }
  get instruction(){
    if(this.s.jam)return this.wash?'冲水，敲松刀盘':'先修亮圈里的零件';
    if(this.ask)return this.s.halted?this.ask.warning?'拿探针查清洞口':'用探针查，或直接推进':this.ask.warning?'停推，前面没土了':'照图推，或停推探查';
    if(this.z?.empty)return this.s.halted?this.fault?.s?.h:'点陆禾，停推';
    if(this.s.halted&&!this.park)return '点陆禾，继续推进';
    if(this.z)return '发沉要推，别停';
    if(this.park&&!this.s.halted)return '先停推';
  }
  mini(g){logStrip(g,this);}
}
export const intro=[
  {...lu('还有人在里面，我们要快！','alert'),on:()=>G.law.showCrew()},
  crew('陆姐！我们俩都在，水快淹上来了！','panic'),
  {...man('图上写着实，怎么一粒土都不掉？','alert'),on:()=>G.law.machine()},
];
export const ending=[
  ()=>({...man('陆姐，你看！渡鸦把楼下的空洞画成了实地！','alert'),img:survey(G.law.zones)}),
  lu('正好在旧楼底下。先去把楼撑住！','alert'),
];

const done=(...jobs)=>()=>jobs.every(f=>f.done);
function* reach(n){
  const s=G.sim;s.limit=n;
  yield ()=>s.pos>=n-.001;
}
// 先给整整一段可见的进尺。推着过去就是信图，停下才打开探孔；针还没找到土样时仍可改主意。
function* sound(law,z){
  const s=G.sim;law.stage='choice';law.ask=z;s.limit=z.a;
  if(z.i===0)G.yell('重笔的字可能改过。停推就能查。');
  else if(z.doubled)law.once('mark','这字描了两遍，谁改过图？');
  while(s.pos<z.a-.001||s.halted){
    yield ()=>s.halted&&s.gear<=.01||!s.halted&&s.pos>=z.a-.001;
    if(!s.halted)break;
    G.mute();
    const scan=inspect(V(-1.82,.87,2.08),{id:'survey',kind:'bypass',label:'查前方土层',hint:'沿盖板扫，找弯管。',hint2:'对准弯管，别松手。'});
    yield ()=>scan.done||!s.halted;
    if(!scan.done){
      scan.done=scan.dead=true;scan.gone();G.go(.35);
      continue;
    }
    law.ask=null;law.stage='sample';law.park=true;law.job='抽取土样';
    const core=repair(V(-1.82,.87,2.08),'取出土样','气吸 抓拔',{park:true,model:'pipe',hints:['往右下拉，抽土样','向右拔出取样管']});
    yield done(core);law.park=false;
    z.scanned=true;law.surveys++;G.yell(z.empty?'没抽到土！对准洞口，一管就够。':'满管都是碎石，接着推！','alert');
    break;
  }
}
// 冲进空洞的补救多三处。只有停稳时才接得住手里的浆。
function* plug(law,z){
  const s=G.sim;law.stage='hole';
  if(!s.halted&&z.k===s.shocks)G.yell(z.last?'他们回了三下！停推填洞！':z.a===0?'一粒土都不掉，底下是空的！':'刀盘空转，停推！','alert');
  yield ()=>s.halted&&s.gear<=.01;
  const burst=s.shocks>z.k;
  const steps=z.scanned?[push()]:z.i===3?[chill,push(),push('把洞口封严')]:[push(),push('再向左上推，压实')];
  if(burst)steps.unshift(back);
  law.fault=put(new Hole(steps));
  if(burst){law.fault.label='抽回涌浆';G.yell('洞比原先大了，先把涌浆抽回来！','alert');}
  else if(z.a===0)G.yell('拿气压枪，把洞填实！');
  yield done(law.fault);
  law.fault=null;s.strain=0;law.shutAt=s.pos;
  law.leave();A.seat();
  if(s.shocks>z.k){
    law.stage='collapse';law.impacts++;law.job='拉回油缸';law.park=true;
    const f=repair(V(-3.73,.26,2.15),'油缸冲出去了','抓拖 扳拧',{model:'rail',park:true});
    yield done(f);law.park=false;
    G.yell('油缸回位，推起来再补路面。');
    s.limit=z.a+1.34;
    const b=repair(V(-.21,1.12,2.01),'撑住裂口','焊焊 冻',{model:'panel'});
    yield done(b);
    const c=repair(V(1.97,-.52,2.12),'补平路面','气打',{model:'pipe'});
    yield done(c);
    if(s.restore())G.yell('好，路上少了一道裂！','joy');
  }else if(!z.last)G.yell('填实了，继续推进！','joy');
}
function* hard(law,z,ready){
  const s=G.sim;
  while(!ready()||s.jam){
    yield ()=>ready()||s.jam;
    if(!s.jam)break;
    yield ready();
    law.wash=true;G.yell('冲水，敲开刀盘！');
    const f=repair(V(.43,.91,2.09),'冲开石屑','气打 气吸',{model:'pipe',hints:['向左上推，冲水','向右下拉，抽掉碎屑']});
    yield done(f);yield done(put(new Head(true)));
    s.jam=false;s.opening=0;law.stay=0;law.wash=false;
    G.yell('松了，继续推！','joy');
  }
  law.leave();
}
function* bedrock(law){
  const z=law.zones[1],s=G.sim;law.stage='rock';law.enter(z);s.limit=11.1;
  G.yell('滚石头，别停！','alert');
  const head=put(Head),rock=repair(V(-3.21,-.39,2.07),'输送带卡石头','扳敲 抓拔',{art:'stone',top:.19,hints:['敲三下，敲松石块','向右夹走石块']});
  yield ()=>head.done||rock.done;
  law.headFirst=head.done;
  yield done(head,rock);
  // 先稳刀头就保住刀齿，石头晚出来会扯坏输送带。反着修则要补刀齿。
  const f=law.headFirst?repair(V(-4.27,-.54,2.08),'输送带撕开了','焊焊 冻',{model:'rail'}):
    repair(V(2.14,-.45,2.15),'刀齿歪了','焊烤 扳拧',{model:'wheel'});
  yield* hard(law,z,done(f));
  law.stage='belt';law.job='接回传动链';
  const chain=repair(V(-3.26,-.24,2.17),'链条脱槽','扳松 抓拖 扳拧',{model:'rail',art:'chain',off:V(.36,.33,0),hints:['逆时针，松开压板','夹住，拖回链轮','顺时针，锁上压板']});
  yield done(chain);
}
// 不同地层的阻力不同，修起来也不同。填平后才能在上面拼接新管片。
function* cross(law,z,end){
  const s=G.sim;
  yield* sound(law,z);
  law.enter(z);
  if(z.empty){
    yield* plug(law,z);
    s.limit=end;law.job='封住湿土';
    if(z.i===0||z.i===3)yield done(put(Seam));
    else yield done(repair(V(-4.49,.72,2.04),'锁住管片','抓拖 扳拧',{model:'rail'}));
  }else{
    law.stage='stone';s.limit=end;
    if(!z.scanned)G.yell(z.paper==='空'?'这儿根本没洞，别停！':'滚石头了，顶过去！');
    const f=z.i%2?put(Clay):repair(V(1.25,-.67,2.12),'夹出碎石','扳敲 抓拔',{art:'stone'});
    yield done(f);
    const f2=repair(V(-3.14,.71,2.13),'滚轮发烫','冻 扳拧',{model:'wheel'});
    yield* hard(law,z,done(f2));
  }
  law.stage='haul';law.job='加固隧道';
  if(z.i===0){
    law.job='稳住左侧';
    yield done(repair(V(-2.07,.86,2.14),'左撑杆下滑','抓拖 扳拧',{model:'rail',off:V(.26,-.31,0)}));
  }
  if(z.i===1)yield done(put(Ram));
  if(z.i===3)yield done(put(Plate));
  if(z.i===4){
    law.job='排掉积水';
    yield done(repair(V(-4.71,-.24,2.09),'排水阀锈死','焊烤 扳松 气吸',{model:'pump',hints:['按住，烤松锈层','逆时针，打开排水阀','向右下拉，排掉积水']}));
  }
  yield clear;
  yield* reach(end);
}
function* pipe(law){
  const s=G.sim;law.stage='pipe';law.job='流沙里有钢管';s.limit=23.1;
  G.yell('机头歪了！还有根旧管！','alert');
  const ram=put(Ram);ram.label='机头往下偏';
  const pos=V(.77,-.61,2.19);law.land.steel(pos);
  const pipe=repair(pos,'割断旧钢管','焊切 抓拔',{model:'pipe',art:'hose',finish:0x8f5628,top:.19});
  yield ()=>ram.done||pipe.done;
  law.cutFirst=pipe.done;
  yield done(ram,pipe);
  s.limit=25.55;
  if(law.cutFirst){
    G.yell('歪着顶了一下，导轨挤弯了！','alert');
    yield done(repair(V(-3.97,-.58,2.15),'导轨压弯了','焊烤 抓拖 扳拧',{model:'rail'}));
  }else{
    G.yell('旧管里还在冒沙，堵上它！','alert');
    yield done(repair(V(.86,-.64,2.17),'旧管冒沙','冻 气打 焊焊',{model:'pipe',art:'hose'}));
  }
  law.cleared=true;
  G.yell('有人挖过这儿。可图上没画这根管！','alert');
  yield done(put(Clay));
  law.job='送风进隧道';
  yield done(repair(V(-2.4,1.01,2.03),'送风口进沙','扳松 气打 扳拧',{art:'scrap',model:'wheel',hints:['逆时针，松开风罩','向左上推，吹掉沙子','顺时针，锁好风罩']}));
  yield clear;
  yield* reach(25.55);
}
export function* mission(law){
  const s=G.sim;
  law.enter(law.zones[0]);yield* plug(law,law.zones[0]);
  law.job='稳住隧道';law.stage='brace';s.limit=4.8;
  yield done(put(Plate));yield done(put(Oil));
  s.limit=8;
  yield done(put(Seam));yield clear;
  law.stage='cable';law.job='找断线';
  G.yell('前灯灭了，找找哪根线断了！','alert');
  const lost=inspect(V(-1.94,.73,2.21),{label:'查灯线',hint:'沿盖板扫一遍。',hint2:'对准断线，别松手。'});
  yield done(lost);law.job='接回前灯';G.mute();
  yield done(repair(lost.pos,'接回灯线','抓拖 焊焊',{model:'cable',art:'coupler',off:V(.31,-.14,.09)}));
  law.lit=true;s.flash=1;yield clear;
  yield* reach(8);
  yield* bedrock(law);yield clear;yield* reach(11.1);
  const a=law.zones;
  yield* cross(law,a[2],15.05);
  yield* cross(law,a[3],18.65);
  yield* cross(law,a[4],21.1);
  yield* pipe(law);
  yield* cross(law,a[5],30.15);
  yield* cross(law,a[6],35);
  law.stage='listen';law.job='听听动静';s.limit=36.58;
  G.yell('听不见敲击了！管子在漏气！','alert');
  const leak=inspect(V(-2.82,.87,2.13),{kind:'leak',label:'找漏气的管子',hint:'沿盖板扫，找气泡。',hint2:'对准冒气的管子，别松手。'});
  yield done(leak);law.job='堵住漏气口';G.mute();
  yield done(repair(leak.pos,'封住气管','焊焊 冻',{art:'hose',model:'pipe'}));yield clear;
  law.job='听听动静';G.yell('拧紧螺栓，敲三下。');
  const bolt=repair(V(...L.Head),'拧紧中心螺栓','扳拧 扳敲',{model:'bolt',hints:['顺时针，拧紧','敲三下，给里面传个信']});
  yield ()=>bolt.st>=1;bolt.label='敲三下回信';
  yield done(bolt);law.rap=0;law.rapAt=law.t+.22;yield clear;yield* reach(36.58);
  const last=a[7];law.enter(last);yield* plug(law,last);
  law.stage='break';law.job='顶到楼脚下';
  G.yell('垫实了。推进，顶过去！','joy');
  s.limit=s.goal;
  yield* reach(s.goal);
  s.safe=true;law.land.end=G.now;A.rock();G.hud.buzz([46,62,80]);G.win();
}
