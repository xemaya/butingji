// 紧急发射。试车时沿供油管找白汽，关火后按霜印动手。起飞时把点火权留给玩家。
import { V, clamp, damp, lerp } from '../kit.js';
import { Ep, A } from './ep.js';
import { IW, TO, PU } from './tools.js';
import { Fault } from '../chain.js';
import * as F from './faults.js';
import { repair } from './service.js';
import { Pad, terminal, umbilical } from './e1-pad.js';
import { Separation } from './e1-separation.js';

const SLOT=[298,249];
const LATCH=V(-3.43,.97,.67), TOWER=V(-2.83,-1.04,.65), INLET=V(-.03,-.90,.53);
const REAR=V(1.04,-.91,.42), PORT=V(-.53,.065,.69);
const SAFE=14;

// 透过剖面找堵塞，沿同一道切口割、吸、焊。原来的冷却管形状就是探针的滑动范围。
class Block extends F.Clog{
  constructor(){
    super();this.kin='Clog';this.label='冷却管堵了';
    this.x.hint='点探针，沿冷却管找堵住的地方。';
    this.x.hint2='找一截没有气泡通过的管子。';
    this.aimSpec={r:.67,p:.11,s:.31};
    this.steps.splice(1,2,
      {k:TO,m:'trace',v:28,h:'顺着线割开管壁'},
      {k:PU,m:'pump',dir:1,oil:'old',h:'向右下拉，把脏东西吸出来'},
      {k:TO,m:'trace',v:25,h:'沿着切口焊回去'});
    const a=this.pos;
    this.cutline([V(-.23,.02,.038),V(-.09,-.03,.044),V(.074,-.023,.044),V(.23,.02,.035)].map(d=>a.clone().add(d)),.012);
  }
  get melt(){return this.st>=2?1:this.st===1?this.p:0;}
  get flush(){return this.st>2?1:this.st===2?this.p:0;}
  a(){return this.st===1||this.st===3?this.at(this.i):this.pos.clone();}
  on(j){
    if(this.st===2)return;
    if(this.st===3&&j%2===0)this.E.G.body.bead(this.at(j),j===0,410);
    const G=this.E.G;if(j%2===0)G.fx.spark(this.at(j),2,2.5,[3,2,.8]);
  }
  left(i){
    if(!i)this.label='割开堵住的管';
    else if(i===1){this.label='吸出杂物';A.clink();}
    else if(i===2){
      this.i=this.dev=this.dn=this.cut=0;this.label='封上切口';A.prime();
    }
  }
}

class Injector extends Fault{
  constructor(E){
    super({E,kin:'Leak',pos:PORT.clone(),look:PORT.clone(),label:'三只喷口不亮',
      aimSpec:{r:.65,p:.085,s:.27},w:1.25,pr:17,
      steps:[0,1,2].map(i=>({k:IW,m:'tap',n:1,h:'敲亮暗喷口 '+(i+1)+'/3'}))});
  }
  hole(){return this.E.pad.tip(Math.min(2,this.st));}
  left(i){
    this.E.pad.ignite(i);this.E.G.fx.spark(this.hole(),12,2);A.clang(.75);
  }
}

class CounterVent extends Fault{
  constructor(E){
    super({E,kin:'Leak',pos:INLET.clone(),label:'备用管鼓了',w:1.2,pr:18,
      steps:[{k:IW,m:'turn',n:1.55,dir:-1,h:'逆时针拧松，放气'}]});
  }
  part(){return this.E.G.body.n.flangeH;}
  on(){this.E.openValve=this.p;}
  gone(){if(this.done){this.E.openValve=1;A.burst();}}
}

export class Ep1 extends Ep{
  constructor(G,id){
    super(G,id);
    this.left=this.limit=SLOT[+this.hard];
    Object.assign(this,{
      stage:0,task:null,phase:'standby',aim:'查点火器',ran:false,on:false,P:0,lit:0,flights:0,
      tear:0,breaches:0,broken:false,pulling:0,
      openValve:0,vented:false,pressure:0,progress_:0,orderOfBurn:null,order:null,fork:null,
      turns:0,stumbled:0,missed:0,history:[],wait:9.48,keys:['关火','点火']
    });
    Object.assign(this.s,{fuel:100,T:[.11,.13,.10],spd:[0,0],ice:[0,0,0],thrust:0});
    this.pad=new Pad(this);
    this.separation=new Separation(this);
  }
  get gauge(){
    return {v:Math.ceil(this.left),name:'发射窗',unit:'秒',bar:this.left/this.limit,low:this.left<48};
  }
  get goal(){
    if(this.end==='win')return '发射';
    if(this.phase==='ready')return this.on?'起飞！':'点火升空';
    if(this.on){
      if(this.strain)return '塔臂没松，关火';
      if(this.bulge)return this.broken?'关火，管子破了':'快关火，管子要破了';
      if(this.test==='first' && this.frontSeen && !this.rearSeen)return '关火，或再看背面';
      if(this.test && !this.tested)return this.test==='high'?'把推力推到七成':this.test==='restart'?'看两台泵能否跟上':'看白汽从哪儿冒';
      return this.igniter?.done?'关火再修':'点不着，先修线头';
    }
    if(this.test && !this.tested)return this.test==='first'?'点火找漏口':this.test==='rear'?'点火查背面':this.test==='high'?'点火试到七成':'点火检查两台泵';
    return this.aim;
  }
  get progress(){return this.progress_;}
  get goal_(){return this.goal;}
  get mini(){return g=>this.pad.board(g);}
  get needle(){return this.bulge?clamp(this.pressure+.043*Math.sin(39*this.G.now)*this.tear):this.P;}
  get urge(){return !!(this.on && this.phase!=='ready' || this.test&&!this.tested || this.phase==='ready'&&!this.on);}
  get strain(){return this.on&&this.stage===6&&!this.lastArm?.done;}
  get avoid(){return this.fork?.filter(f=>!f.done)||[];}
  get hiss(){return clamp((this.liveFront?.57:0)+(this.liveRear?.62:0)+(this.bleed?.33:0)+this.openValve*this.pressure);}
  get liveFront(){return this.on&&this.test==='first'&&this.frontSeen;}
  get liveRear(){return this.on&&(this.test==='first'||this.test==='rear')&&this.rearSeen;}
  get bleed(){return this.major&&!this.major.done;}
  still(f){return !f.aid && this.on;}
  why(){return this.strain?'先关火，塔臂还在拉！':'先关火，才能碰管子';}
  shown(f){return !this.on||f.aid;}
  carded(f){return !this.urge && (!this.fork||this.G.cur===f) && !f.dead;}
  lost(f){return this.on&&!f.aid;}
  hide(){return this.on?'关火后照着霜印修。':'';}
  deny(f){return this.on&&!f.aid?this.why():'';}
  top(){return this.fork||this.urge?null:undefined;}
  press(on){
    if(!this.ran||this.end||this.film)return false;
    if(on===this.on)return true;
    this.on=on;this.lit=0;this.turns++;this.waiting=0;this.pt=null;
    if(on){
      this.s.fuel=Math.max(0,this.s.fuel-(this.hard?3.35:2.8));this.flights++;
      this.G.shake=Math.max(this.G.shake,5);A.ignite();
      if(this.bulge){
        this.yell('快关火！这根管子还在鼓！','panic',()=>!this.on);
        A.alarm();this.G.jolt(1);
      }else if(this.strain){
        this.stumbled++;this.yell('塔臂还抱着箭！快关火！','panic',()=>!this.on);
        A.buckle(1);this.G.jolt(1);
      }else if(!this.igniter?.done){
        this.yell('没点着，线头锈了！','alert',()=>!!this.igniter?.done);
        A.slip();
      }
    }else{
      this.pulling=0;A.cut();
      if(this.test && this.tested)this.signOff();
      else if(this.test && this.ran && this.G.sayT>1)this.say('火还没起来，再试一次。','alert',()=>this.on);
    }
    return true;
  }
  signOff(){
    if(this.test==='first'){
      this.orderOfBurn=this.rearSeen?'long':'short';
      this.pad.frost('front');if(this.rearSeen)this.pad.frost('rear');
    }else if(this.test==='rear')this.pad.frost('rear');
    this.test=null;
  }
  act(){
    const start=!this.on&&this.urge;
    const stop=this.on && (this.strain || this.bulge || (!this.test || this.tested) && this.phase!=='ready');
    const advice=start?this.phase==='ready'?'塔臂全开':this.test==='first'?'找漏口':this.test==='rear'?'查背面':this.test==='high'?'试推力':'查油泵':
      stop?this.strain?'塔臂拉紧':this.bulge?'管子在鼓':this.test==='first'&&!this.rearSeen?'一处白汽':'关火':'';
    return {v:this.on?Math.max(this.tear,this.pulling/3,this.P):this.pressure,on:this.on,
      line:null,want:false,even:!stop,now:!!stop,advice};
  }
  miss(x,y){
    if(this.urge){this.point(x,y,this.on?'点唐工关火。':'点唐工点火。');return true;}
    return false;
  }
  eye(v){return v==='all'?this.pad.eye():null;}
  flame(){return this.night?0:this.G.state==='win'?1:this.on?.12+.88*this.P:0;}
  service(pos,label,ops,model,hints,opts={}){
    return repair(this,pos,label,ops,{model,hints,...opts});
  }
  // 喷气的霜印对应实体接头。看过才会进故障牌；松手、停火都不重置已做的工序。
  *do(f,aim){
    this.task=f;this.aim=aim||f.label;this.phase='work';
    yield ()=>f.done;
    this.history.push([this.stage,f.label,+this.t.toFixed(1),Math.round(this.s.fuel)]);
    this.progress_=Math.min(.96,this.progress_+f.steps.length/(this.order==='arm'?60:62));
    yield ()=>!this.G.cur&&!this.G.hud.grip.touch;
    this.task=null;
    if(this.broken && !this.recovered && f!==this.patch){
      this.recovered=true;
      this.patch=this.service(V(-1.87,-.89,.53),'补住破口','抓装 焊焊 冻','panel',
        ['把钢板拖到破口上','沿着板边焊','把焊缝喷凉']);
      this.patch.steps[0].want='patch';
      this.yell('撑破了！接住补板，焊在裂口上。','panic',()=>!!this.G.cur);
      yield* this.do(this.patch,'补好破口');
      this.broken=false;
    }
  }
  *trial(kind){
    this.aim='等试车';this.phase='test';this.test=kind;
    this.tested=false;this.testAge=0;
    yield ()=>!this.test&&!this.on;
    this.phase='work';
  }
  *flow(){
    const G=this.G;
    this.ran=true;
    yield* this.ignition();
    yield* this.pipes();
    yield* this.tower();
    yield* this.pump();
    yield* this.spare();
    yield* this.cable();
    // 不能把此前误按一直没关的那一把火算成最终点火。
    yield ()=>!this.on;
    this.phase='ready';this.aim='点火升空';this.progress_=.97;
    this.yell('最后一只塔臂松开了。点火！','joy',()=>this.on);
    yield ()=>this.on && this.P>.84;
    this.progress_=1;this.film={name:'离架',t:0};this.end='win';G.jolt(.95);
  }
  *ignition(){
    this.stage=1;
    this.igniter=this.service(PORT,'线头锈死了','抓拔 焊焊','socket',['拔掉锈线头','把新线头焊上'],{buildBase:terminal,finish:0xa75724});
    this.yell('打不着！点火器上全是锈。','alert',()=>!!this.G.cur);
    yield* this.do(this.igniter,'修点火器');
    this.water=this.service(V(2.67,-1.01,.70),'冷却水没开','焊烤 扳松','wheel',['按住烤热阀座','逆时针开水阀']);
    yield* this.do(this.water,'给底座通水');
    this.yell('点火找白汽。看一处，还是两处？','alert',()=>this.rearSeen||!this.test);
    yield* this.trial('first');
    const f=new F.Leak('K');f.jet=()=>null;f.label='拧紧前接头';
    this.front=this.add(f);
    yield* this.do(f,'沿霜印拧紧');
  }
  *pipes(){
    this.stage=2;
    if(this.orderOfBurn==='short'){
      this.yell('背面还在嘶嘶响。再点一次火。','alert',()=>this.rearSeen);
      yield* this.trial('rear');
      this.rear=this.service(REAR,'背管裂了','冻 焊焊','pipe',['冻住白汽','把小裂口焊住']);
      yield* this.do(this.rear,'堵住背面');
      this.soot=this.service(PORT,'点火头烧黑','抓拔 抓装','socket',['夹下烧黑的线头','把备用线头拖回去'],{buildBase:terminal,finish:0x5b4438});
      this.yell('又打了一把火，线头烧黑了。','alert',()=>!!this.G.cur);
      yield* this.do(this.soot,'换点火头');
      this.startValve=this.service(V(-2.6,.86,.50),'启动阀冻住','焊烤 气打','wheel',['按住融冰','给启动阀打油']);
      yield* this.do(this.startValve,'打开启动阀');
    }else{
      this.yell('两处都看清了！背面裂口撕大了。','alert',()=>!!this.G.cur);
      this.rear=this.service(REAR,'背管撕裂','焊切 抓装 焊焊','pipe',['割齐裂边','把补板拖回去','沿边焊牢']);
      this.rear.steps[1].want='patch';
      yield* this.do(this.rear,'补住背面');
      this.rim=this.service(V(2.93,.44,1.08),'喷管烧红','冻','nozzle',['沿喷口喷凉']);
      yield* this.do(this.rim,'喷凉喷口');
      this.blanket=this.service(V(1.98,-.32,.97),'隔热布着火','冻 抓拔','panel',['先压灭火苗','扯掉烧坏的布']);
      this.yell('隔热布着了，别让火往上窜！','panic',()=>!!this.G.cur);
      yield* this.do(this.blanket,'压住火');
    }
    this.clog=this.add(new Block());this.clog.E=this;
    this.yell('水过不去！顺着喷管外圈找。','alert',()=>!!this.clog.st);
    yield* this.do(this.clog,'探针查冷却管');
    this.stem=this.service(V(2.44,.64,.91),'推杆卡住了','气吸 气打 扳敲','rail',['吸掉脏油','打进新油','敲松推杆']);
    yield* this.do(this.stem,'把火焰调正');
  }
  *tower(){
    this.stage=3;A.choke();this.G.jolt(.67);
    this.bridge=this.service(V(-3.54,.39,.84),'塔架断电','抓装 焊焊','cable',['拖回跨接线','焊牢接头']);
    this.yell('塔灯灭了。借箭上的电顶一会儿！','alert',()=>!!this.G.cur);
    yield* this.do(this.bridge,'给塔架送电');
    this.mist=this.service(V(2.32,-.76,.89),'白汽遮住了','气吸','pump',['向右下拉，吸走白汽']);
    yield* this.do(this.mist,'看清塔臂');
    const joint=this.major=this.service(INLET,'大接头漏油','抓装 扳拧','pipe',['把新管送进圈里','顺时针拧紧']);
    joint.steps[0].want='tube';
    const arm=this.service(TOWER,'塔臂缺油','扳拧 气打','wheel',['扳开卡扣','向左上推，打油']);
    this.fork=[joint,arm];this.aim='先保油还是抢时间';
    this.yell('油在漏，左臂快冻住了！','panic',()=>!!this.order);
    yield ()=>this.fork.some(f=>f.st>0||f.done);
    const picked=this.fork.find(f=>f.st>0||f.done), other=picked===arm?joint:arm;
    this.order=picked===arm?'arm':'fuel';other.dead=true;other.release?.();
    this.fork=null;
    yield* this.do(picked,picked===arm?'先松塔臂':'先保住油');
    if(this.order==='fuel'){
      this.frozenArm=this.service(TOWER,'塔臂冻住了','焊烤 扳敲 扳松','wheel',['烤化冰层','趁热敲松','逆时针松开']);
      this.yell('油止住了，可塔臂冻死了！','alert',()=>!!this.G.cur);
      yield* this.do(this.frozenArm,'把塔臂松开');
      this.halfArm=true;
      this.pinched=this.service(V(-2.25,-1.06,.74),'卡销弯了','焊切 抓拔','rail',['切掉弯头','把卡销拔出来']);
      this.yell('只开了一半，卡销被挤弯了！','alert',()=>!!this.G.cur);
      yield* this.do(this.pinched,'拔掉弯卡销');
      this.fuse=this.service(V(-3.57,-.41,.77),'保险丝断了','抓拔 抓装','socket',['取下断保险','把备用保险推回去']);
      yield* this.do(this.fuse,'让塔臂退回去');
    }else{
      this.halfArm=true;
      this.drain=this.service(V(2.64,-1.02,.72),'排焰口结冰','扳敲 气吸','rail',['敲碎冰层','吸走碎冰']);
      this.yell('油漏到底座上，排焰口结冰了！','panic',()=>!!this.G.cur);
      yield* this.do(this.drain,'清空排焰口');
      this.major=this.service(INLET,'接头冻裂','焊切 抓装 扳拧','pipe',['切掉旧接头','把新管拖进圈里','拧紧接头']);
      this.major.steps[1].want='tube';
      yield* this.do(this.major,'换掉裂接头');
    }
    this.retracted=true;
    this.hose=this.service(V(-2.56,.88,.48),'加油管没拆','扳松 抓拖','pipe',['逆时针松开','拖回塔架']);
    yield* this.do(this.hose,'收回加油管');
  }
  *pump(){
    this.stage=4;
    this.yell('再点一次，试到七成推力。','alert',()=>this.tested);
    yield* this.trial('high');
    this.axle=this.service(V(-1.35,-.88,.64),'泵轴咬死了','冻 扳敲 气打','wheel',['先把轴冻小','趁冷敲松','打油润滑']);
    this.yell('泵在抖，先把轴冻小！','alert',()=>!!this.G.cur);
    yield* this.do(this.axle,'稳住油泵');
    // 把轴敲松以后转了一圈，第二声异响来自泵壳里，不在刚修完的轴上。
    this.rotor=this.add(new F.Pump(0));
    this.rotor.x.hint='拿探针照上泵，找缺了一半的叶片。';
    this.yell('下泵转了。听，上泵里还有碎片！','alert',()=>!!this.rotor.st);
    yield* this.do(this.rotor,'找断掉的叶片');
    const cover=this.service(V(-1.35,.86,.68),'封回泵盖','抓装 扳拧','wheel',['把泵盖推回去','拧紧泵盖']);
    yield* this.do(cover,'盖紧泵壳');
    this.inject=this.add(new Injector(this));this.pad.openInjector();
    yield* this.do(this.inject,'敲亮三只暗喷口');
    this.support=this.service(V(.69,-.55,.77),'支架裂了','冻 焊焊','rail',['先降温','焊牢断口']);
    yield* this.do(this.support,'稳住支架');
    this.tile=this.service(V(1.85,.42,.88),'隔热瓦掉了','冻 抓装 气打','panel',['喷凉瓦座','把钢板垫回去','往里打密封胶']);
    this.tile.steps[1].want='patch';
    yield* this.do(this.tile,'护住下段管路');
    this.returnLine=this.add(new F.Tube(2));this.returnLine.label='回水管断了';
    this.yell('隔热瓦底下，回水管也断了！','alert',()=>!!this.G.cur);
    yield* this.do(this.returnLine,'接好回水管');
    this.yell('两路都接好了。再点一下！','alert',()=>this.tested);
    yield* this.trial('restart');
  }
  *spare(){
    this.stage=5;this.bulge=true;this.pressure=.39;A.choke();A.alarm();
    this.vent=this.add(new CounterVent(this));
    this.yell('关了火还在鼓！这回得反着拧。','panic',()=>this.openValve>.3);
    yield* this.do(this.vent,'松开备用接头');
    this.guard=this.service(V(-1.86,-.89,.47),'护罩压扁了','焊切 抓拔','panel',['把护罩割开','掀掉护罩']);
    yield* this.do(this.guard,'给阀门让路');
    this.vented=true;
    this.round=this.service(V(-1.9,-.88,.37),'油管瘪了','焊烤 气打','pipe',['烤软管壁','把管壁顶圆']);
    yield* this.do(this.round,'让油管回圆');
    this.bulge=false;this.pressure=0;this.openValve=0;
  }
  *cable(){
    this.stage=6;
    this.plug=this.service(V(-3.54,.39,.84),'电缆还连着','扳松 抓拔','socket',['逆时针松锁环','拔出塔架插头'],{buildBase:umbilical,finish:0x246887});
    this.yell('先把塔上的电缆拔掉！','alert',()=>!!this.G.cur);
    yield* this.do(this.plug,'切回箭上供电');
    this.lastArm=this.service(LATCH,'塔臂结冰了','焊烤 扳敲','rail',['烤开冻结的卡扣','敲松最后一只塔臂']);
    yield* this.do(this.lastArm,'松最后一只塔臂');
    this.nozzle=this.service(PORT,'点火口有水','气吸 扳敲','socket',['吸干水珠','敲开火花头'],{buildBase:terminal,finish:0xc8975f});
    yield* this.do(this.nozzle,'擦干点火口');
  }

  spend(dt){
    const cost=.035 +(this.on?1.25+1.35*this.P:0)+(this.frontSeen&&!this.front?.done?.25:0)+
      (this.rearSeen&&!this.rear?.done?(this.orderOfBurn==='long'?.44:.17):0)+
      (this.bleed?(this.order==='arm'?.98:.82):0)+(this.broken?.75:0);
    this.s.fuel=Math.max(0,this.s.fuel-cost*dt*(this.hard?1.1:1));this.s.use=cost;
    this.left=Math.max(0,this.left-dt);
    if(this.s.fuel<SAFE)this.end='油不够把货船送上去了';
    if(this.left<=0)this.end='错过了发射窗口';
  }
  burn(dt){
    if(!this.on)return;
    const first=this.test==='first';
    if(!this.igniter?.done){
      if(this.lit>.52)this.G.hud.hold(false);
      return;
    }
    if(this.test && this.P>.39){
      this.testAge+=dt;
      if(first&&!this.frontSeen){
        this.frontSeen=true;this.tested=true;A.burst();this.G.jolt(.54);
      }
      if(!this.rearSeen && (first&&this.testAge>2.8 || this.test==='rear'&&this.testAge>.9)){
        this.rearSeen=true;this.tested=true;A.burst();this.G.jolt(.75);
        this.yell(first?'背面也漏了，快关火！':'找到了！关火！','panic',()=>!this.on);
      }
      if(this.test==='high' && this.P>=.693 && !this.tested){
        this.tested=true;A.buckle(.9);this.G.jolt(1.25);
        this.yell('七成！泵轴在抖，关火！','panic',()=>!this.on);
      }
      if(this.test==='restart' && this.testAge>1.36 && !this.tested){
        this.tested=true;this.yell('两路都有推力了，关火！','joy',()=>!this.on);
      }
    }
    if(this.strain){
      this.pulling+=dt;
      if(this.pulling>=3)this.end='塔臂没松，箭身被扯歪了';
    }
    if(this.bulge && !this.broken){
      this.tear+=dt/3;
      this.pressure=Math.min(1,this.pressure+dt*.23);
      if(this.tear>=1){
        this.breaches++;this.G.jolt(1.4);A.burst();this.G.fx.steam(this.pad.bladder.position,30,{s1:1.5});
        this.tear=0;this.s.fuel-=10;this.pressure=0;this.broken=true;
        if(this.breaches>1)this.end='备用管又破了，补板用完了';
        else this.yell('管子撑破了！关火，还能补！','panic',()=>!this.on);
      }
    }
    const ceiling=this.water?.done?9.4:4.2;
    if(this.lit>ceiling-3 && !this.hotCue){
      this.hotCue=true;A.alarm();this.yell('喷管快烧穿了，关火！','panic',()=>!this.on);
    }
    if(this.lit>ceiling)this.end='试车太久，喷管烧穿了';
  }
  // 冷缩、热胀只给一小段换工具的时间。下一步一旦下手就保留动作，不把半圈和敲击吞掉。
  thermal(dt){
    const f=this.task;
    if(!f || f.done || f.st!==1 || f.touched || this.G.held===f)return;
    const cold=f===this.axle;
    if(!cold && f!==this.water && f!==this.frozenArm && f!==this.lastArm)return;
    if(f.hot==null){
      f.duration=(this.hard?5.2:7.6)+(this.hard?0:Math.min(6,(f.reheats||0)*3));
      f.hot=f.duration;
    }
    f.hot-=dt;
    if(f.hot>0){
      const v=clamp(f.hot/f.duration)*.85;
      f.surface.emissive.setRGB(cold?.04:v,cold?v*.68:v*.14,cold?v:.035);
      return;
    }
    f.hot=null;f.reheats=(f.reheats||0)+1;this.missed++;
    f.st=0;f.p=f.tw=f.hit=0;f.qs.length=0;f.bad=1;
    this.G.note(cold?'又热了，再冻一下':'凉了，再烤一下',f.hole(),1);
    this.G.hud.flash(f.need(),'ask');A.slip();
  }
  // 钥匙仍由玩家按。没有亮圈可修时，给犹豫的人一次明确的方向和缘由。
  remind(dt){
    if(this.on||!this.urge||this.G.hud.grip.touch||this.G.cur){this.waiting=0;return;}
    const before=this.waiting||0;
    this.waiting=before+dt;
    if(before>=6.6||this.waiting<6.6)return;
    const cue={first:'点我试车，漏口会冒白汽。',
      rear:'点我，查查背面哪儿漏。',
      high:'点我，试试七成推力。',
      restart:'点我试试，两台泵都得转。',
      ready:'点我，送货船上去！'};
    const key=this.test||this.phase;
    this.yell(cue[key]||'点我，把火点起来！','alert',()=>this.on||!this.urge);
    const pal=this.G.hud.box?.solid[5];
    if(pal){
      const x=(pal.l+pal.r)*.5;
      this.point(x+(x<this.G.w/2?1:-1)*Math.min(this.G.w*.144,166),(pal.t+pal.b)*.5+5);
    }
  }
  step(dt){
    if(!dt||!this.ran||this.end)return;
    this.remind(dt);
    this.lit=this.on?this.lit+dt:0;
    const target=!this.on?0:!this.igniter?.done?.035:this.test==='high'?.74+.046*Math.sin(33*this.t):this.phase==='ready'?1:.84;
    this.P+=clamp(target-this.P,-dt*2.25,dt*(this.test==='high'?.42:.82));
    this.burn(dt);
    if(this.end)return;
    this.spend(dt);this.thermal(dt);
    if(!this.on){
      this.hotCue=false;
      this.tear=Math.max(0,this.tear-dt*.8);
      if(this.bulge&&!this.broken){
        const target=this.vented?.06:lerp(.80,.31,this.openValve);
        this.pressure=damp(this.pressure,target,1.4,dt);
      }
    }
    const s=this.s;
    s.thrust=this.P;
    for(let k=0;k<3;k++)s.T[k]=damp(s.T[k],.10+[.48,.65,.60][k]*this.P+(!this.rim?.done&&this.rim&&k===2?.68:0),.96,dt);
    for(let k=0;k<2;k++)s.spd[k]=damp(s.spd[k],this.P*(k&&!this.axle?.done&&this.test==='high'?.66:1),3.2,dt);
    if(this.left<35&&!this.shortTime){this.shortTime=true;A.alarm();this.yell('只剩半分钟了！','panic',()=>this.left<25);}
    // 严苛的发射窗短了 49 秒，同时点火更费油。分别标定，留足一轮查漏才算从容。
    const spare=clamp((this.left-(this.hard?5:12))/(this.hard?56:93));
    const reserve=clamp((s.fuel-SAFE)/(this.hard?17:26));
    const extra=Math.max(0,this.flights-(this.orderOfBurn==='long'?4:5));
    const penalty=.23*this.stumbled+.27*this.breaches+.045*extra+.044*this.missed;
    this.score=clamp(.64*spare+.36*reserve-penalty);
    this.tail='剩 '+Math.ceil(this.left)+' 秒，余油 '+Math.ceil(s.fuel)+'%';
    this.more=this.breaches?'备用管鼓起时别点火':this.stumbled?'等塔臂全松再点火':extra||reserve<.8?'看清漏口就关火':this.missed?'管子凉之前换好工具':spare<.75?'窗口紧就先松塔臂':'试车后顺着霜印找';
  }
  flows(dt){this.pad.flows(dt);}
  draw(p){
    this.pointer(p);this.ring((!this.hard||this.waiting>=6.6)&&this.urge&&(!this.on||this.tested||this.bulge||this.strain));
    this.pad.draw(p);
  }
  frame(dt){
    if(this.G.state==='win'){this.pad.root.visible=false;this.separation.frame();return;}
    this.pad.frame(dt);
  }
  after(dt,t){
    if(this.G.state!=='win')return;
    if(t<4.32){
      this.film=t<3.30?{name:'离架',t:t*5.07/3.30}:{name:'云上',t:(t-3.30)*1.8};
    }else{
      this.film=null;
      this.night=this.separation;
      this.separation.step(t-4.32);
      this.G.m.flame=0;
    }
  }
  gone(){this.G.body.sky.visible=true;this.separation.restore();}
}
