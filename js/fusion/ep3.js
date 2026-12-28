// 07-3 最后一度电。光环熄灭后，仅剩飞轮和医院的应急电。
// 左手把同一股电送往窗外或送进线圈。蓝光在断处停下，接好了才会继续。
// 三条首供路线 × 两种接线。合环前一定要由玩家自己把电切回来，焊通末端。
import { V, TAU, clamp } from '../kit.js';
import { Weld, WELD } from '../chain.js';
import { GR, IW, XR, TO, PU } from '../gear.js';
import { HOSPITAL, TOWER } from './city.js';
import { LOT, polar, deg } from './layout.js';
import { track, A } from './ep.js';
import { CUTA } from './raven.js';
import { U } from './glsl.js';
import { repair } from './service.js';
import { A0, B0, Inside, WinterDeck, Cut } from './e3-deck.js';
import { view, paint, meter } from './e3-signals.js';
import { dress, dressTrain, install, forget } from './e3-fittings.js';

const PUMP=0,HOSP=1,RAIL=2, INITIAL=119, BACKUP=96;
const REVIVE=15, RESCUE=3, ANCHOR=V(0,.48,.74);
const site=(deg_,y=1.08,r=4.32)=>polar(deg(deg_),r,y);
const fresh=(f)=>f?.done||f?.st>0;
const atRest=G=>!G.cur&&!G.leave&&!G.hud.grip.touch;
const wireOpts={art:'coupler'}, steamOpts={art:'hose'};

// 接线两端都已经找到了。稳环时铜线只有检查电流，最后一道缝不会自己焊上。
class Bridge extends Weld{
  constructor(E){
    const P=[[-.41,-.006],[-.25,.066],[-.105,-.052],[.03,.03],[.16,-.09],[.36,.045]];
    super({E,label:'最后一道缝',w:2.1,size:.2,
      steps:[{...WELD,v:36,h:'送电时，沿着亮线焊'}]},
      P.map(([x,y])=>V(x,1.07+y,-3.862)),0,.013);
    this.pos=this.mid();
  }
  born(){this.split();}
  look(){return {at:this.mid(),w:1.08,h:.591,n:V(0,.22,1)};}
  hint(){return [TO,this.E.s.tight?'先点送电，再焊住':'顺着亮线焊到底'];}
  hold(...args){
    if(!this.E.s.tight)return super.hold(...args);
    if(this.t>(this.warnAt||0)){
      this.warnAt=this.t+1.85; A.arc(.4);
      this.E.yell('没电，焊不住！点送电！','alert',()=>!this.E.s.tight);
    }
  }
}

export class Ep3 extends WinterDeck{
  constructor(G){
    super(G,3);
    const s=this.s;
    Object.assign(this,{
      dark:false,cine:true,go:false,phase:0,all:27,job:null,done:0,
      rev:INITIAL,bat:BACKUP,ring:0,fit:[0,0,0],reach:[0,0],path:[],
      firstLine:-1,stats:[],back:0,
      lookFor:null,boosted:false,
    });
    s.plan([{id:LOT.WEST2,name:'泵站',tip:'线圈降温'},{id:LOT.SOUTH2,name:'医院'},
      {id:LOT.EAST2,name:'车站',tip:'刹车回电'}]);
    this.at3=[V(-20,-2.25,-45),V(HOSPITAL.x+1.47,-3.49,HOSPITAL.z+.11),V(18.62,-1.05,-11.48)];
    s.heating=new Float32Array(8);
    s.now=-1;s.pick=()=>-1;s.amb=.13;s.warmK=.37;s.spin=5.44;
    s.lotK=()=>this.hosp();
    s.split=dt=>this.flowToCity(dt);
    this.build();this.rail.root.position.set(0,1.65,23.65);this.buildDrive();dressTrain(this);install(this);
    this.hid=new Inside(this,(Math.random()<.5?-1:1)*(.42+Math.random()*.38));this.placeLoose();
    this.film=track([
      [0,V(0,6.2,12.9),V(0,.04,-.22)],[1.1,V(-.56,4.46,6.75),V(.4,.28,-2.95)],
      [2.45,V(1.12,2.46,-.75),polar(CUTA,4.7,.75)],
      [3.8,V(2.42,2.27,-5.29),V(4.5,-2.37,-20)],
      [5.12,V(2.94,1.11,-11.2),V(6.1,-4.08,-40)],
      [6.28,V(4.2,-.75,-19.5),V(TOWER.x,-.42,TOWER.z)],
      [7.15,V(4.7,-.97,-22.3),V(TOWER.x,.6,TOWER.z)]]);
    this.filmT=7.15;
    this.end=[{text:'等等，哪来的黑缆？那头是渡鸦的机房！',mood:'alert'}];
  }
  get progress(){
    const f=this.job,part=f&&!f.done?clamp((f.st+(f.p||0))/f.steps.length):0;
    return this.ring>=1?1:clamp((this.done+part)/this.all,0,.99);
  }
  hosp(){
    if(this.s.dead)return 0;
    const o=this.s.lots[HOSP];
    return o.on?1:Math.max(o.v,(.12+.66*clamp(this.bat/BACKUP))*(.73+.27*Math.cos(this.G.now*7)));
  }
  // 飞轮出线必须修妥，玩家选中的那条支路也得真正接好。变压器合好后才轮得到第三处。
  flowToCity(dt){
    const s=this.s,o=s.cur;s.flowing=0;
    if(!o||o.on||s.dead||s.tight||!this.go)return;
    s.flowing=.55;
    o.v=Math.min(1,o.v+dt*s.flowing);
    if(o.v>=1)s.light(o);
  }
  onLit(o){
    const i=this.s.lots.indexOf(o);
    if(i===PUMP){this.s.warmK=this.firstLine===PUMP?.205:.315;this.s.heating[o.id]=1;A.nz(.52,640,1,.18,1260);}
    if(i===RAIL){
      this.trainT=.001;this.trainFrom=this.rail.x;
      this.lateTrain=this.railWindow!=null && this.railWindow<=0;
      this.railWindow=null;
    }
    if(i===HOSP)this.bat=Math.max(this.bat,1);
  }
  *light(i){
    if(this.s.lots[i].on)return;
    const lamp=this.s.lots[i];
    this.s.now=i;
    this.sendTo=i;
    this.goal='给'+lamp.name+'送电';
    yield ()=>lamp.on;
    this.sendTo=null;
    const reply=i===RAIL?this.lateTrain?'车就快停了，只赶上最后一点！':'看车头灯！一刹车，电就回来了！':
      i===HOSP?'手术灯稳住了！':'有水了！线圈凉得快多了。';
    if(i===this.firstLine){
      // 医院和水塔在临江街后面。切到当地镜头，不把机位从楼里硬穿过去。
      this.cine=true;this.pan=0;this.G.go(i===RAIL?.46:.001);
      this.yell(reply,'joy',()=>this.pan==null);
      yield i===RAIL?3.22:2.16;
      this.pan=null;this.cine=false;this.G.go(i===RAIL?.45:.001);
    }else if(i!==RAIL)this.say(reply,()=>!!this.G.cur,'joy');
  }
  *finish(f){
    this.job=f;
    yield ()=>f.done;
    ++this.done;this.stats.push([f.label,+this.t.toFixed(1),+this.rev.toFixed(1)]);
    yield ()=>atRest(this.G);
    this.job=null;
  }
  make(pos,label,ops,model,hints,opts={}){
    return dress(repair(this,pos,label,ops,{model,hints,...opts}),opts.form);
  }
  *work(...args){yield* this.finish(this.make(...args));}

  *flow(){
    const G=this.G,H=G.hud;
    this.goal='光环熄了';
    const first=this.first('open');
    yield first?.54:.25;
    this.dark=true;
    this.s.live=0;this.s.wheel=1;this.s.amb=.025;
    for(let i=0;i<4;i++)A.dark(i);
    A.burst();G.kickCam=1.44;G.hud.buzz([43,30,88]);
    this.cuts=[new Cut(this,1,A0,'铜线脱开了'),new Cut(this,-1,B0,'断口泡在水里')];
    for(const f of this.cuts)G.fx.spark(f.pos,26,3,[2.3,4,8]);
    yield first?1.23:.44;
    if(first){
      H.call([{text:H.currentScene?.opening||'别停啊！再转几圈，我就能把电接回来！',mood:'alert'}],()=>{});
      yield ()=>!H.calling;
    }
    this.go=true;this.cine=false;G.go(.46);
    yield* this.flywheel();
    yield* this.chooseLine();
    yield* this.coils();
    yield* this.crossing();
    yield* this.panel();
    yield* this.closeRing();
    G.win();
  }

  *flywheel(){
    this.phase=1;this.goal='保住飞轮';
    const axis=this.axle=this.make(ANCHOR,'轴承缺油','气打 扳拧','pump',['把油打进轴承','拧紧油盖']);
    this.yell('只剩中间这只飞轮了，先给它加油！','alert',()=>fresh(axis));
    yield* this.finish(axis);
    this.brake=this.make(V(-1.48,.86,.98),'刹车片粘住了','焊烤 抓拔','rail',['按住，烤松刹车片','往外拔开刹车片']);
    yield* this.finish(this.brake);
    this.goal='接回飞轮的电线';
    this.output=this.make(V(1.59,.81,.42),'出线头脱了','抓拖 焊焊','cable',['拖回飞轮接线口','焊上铜线'],wireOpts);
    yield* this.finish(this.output);
    for(const o of this.s.lots)o.v=.14;
    this.goal='别让盖板刮着轴';
    this.guard=this.make(V(.44,.81,1.61),'盖板刮轴','扳松 抓拖 扳拧','rail',['拧松盖板螺栓','抬起盖板，拖到白圈里','拧紧，别让它掉下去'],{off:V(-.36,.098,.045)});
    yield* this.finish(this.guard);
    this.goal='让三盏灯亮起来';
    yield* this.work(V(-.94,.54,-.88),'电刷冒火星','气吸 扳敲','socket',['吸净电刷上的黑灰','把电刷敲回去']);
    A.light(1);this.s.lots.forEach(o=>o.v=.23);
  }
  *chooseLine(){
    this.phase=2;this.choosing=true;this.goal='点一处，先给谁';
    this.yell('这点电只够先送一处。你来选！','alert',()=>!this.choosing);
    yield ()=>this.firstLine>=0;
    this.choosing=false;this.tags=[];
    const i=this.firstLine,p=this.plant.lines[i].pos;
    if(i===HOSP){
      this.goal='先保手术室';
      yield* this.work(p,'电缆冻硬了','焊烤 抓拖 扳拧','cable',['烤软冻住的线','拖进医院的插座','拧紧护套'],wireOpts);
      yield* this.work(p.clone().add(V(.17,.16,0)),'接头生绿锈','扳敲 扳拧','bolt',['敲掉绿锈','拧紧线头']);
      yield* this.light(i);
      this.goal='拉紧飞轮皮带';
      this.belt=this.make(V(-1.22,.47,-.56),'皮带打滑','抓装 扳拧','wheel',['装回飞轮皮带','拧紧皮带轮'],{form:'belt'});
      this.yell('医院用电多，飞轮都拖不动了！','alert',()=>fresh(this.belt));
      yield* this.finish(this.belt);
    }else if(i===RAIL){
      this.railWindow=11.5;this.goal='赶在列车停下前';
      this.yell('趁车还没停，接上回送开关！','alert',()=>fresh(this.relay));
      this.relay=this.make(p,'回送开关卡住','冻 扳敲','rail',['喷冷，让它缩一点','把开关敲进去']);
      yield* this.finish(this.relay);
      yield* this.light(i);
      this.goal='接住回来的电';
      yield* this.work(p.clone().add(V(-.22,.17,0)),'保险片烧红了','冻 焊焊','cable',['喷凉保险片','补好烧断的地方'],wireOpts);
      this.goal='给医院换电池';
      yield* this.work(this.plant.lines[HOSP].pos,'医院电瓶没电了','抓装 焊焊','socket',['把新电池装回去','焊好接线片']);
    }else{
      this.goal='先让冷却泵转';
      yield* this.work(p,'泵站开关粘住了','扳敲 抓装','socket',['敲开粘住的触点','装上新触点']);
      yield* this.light(i);
      this.goal='给车站解冻';
      this.yell('车还在站外，岔道冻住了！','panic',()=>this.job?.t>1.8);
      yield* this.work(this.plant.lines[RAIL].pos,'道岔冻住了','焊烤 扳松','rail',['烤化冰层','把卡住的杆拧松'],{form:'ice'});
      this.goal='放出冷却泵里的气';
      yield* this.work(p.clone().add(V(.37,-.08,.21)),'冷却泵进气','扳松 气吸','pump',['松开放气口','往回拉，抽出气泡']);
      yield* this.work(p.clone().add(V(.06,.13,.18)),'泵叶擦壳了','抓拖 扳敲','wheel',['把叶轮拖回轴心','敲紧止动销'],{form:'vane'});
    }
    this.goal='稳住送出去的电';
    yield* this.work(site(114),'回线烧断了','气吸 焊焊','cable',['吸走接头里的黑烟','把回线焊住'],wireOpts);
    yield* this.light(i===HOSP?PUMP:HOSP);
  }

  *follow(side,stop,goal){
    this.lookFor={side,stop};
    this.goal=this.s.tight?goal:'点稳环，追蓝光';
    if(!this.s.tight&&!this.hard)this.yell('点稳环。蓝光停在哪儿，就修哪儿。','alert',()=>this.s.tight);
    yield ()=>{
      this.goal=this.s.tight?goal:'点稳环，追蓝光';
      return this.reach[side]>=stop;
    };
    this.lookFor=null;A.arc(.94);this.G.hud.buzz(20);
    const p=polar(TAU/4+(side?-1:1)*stop*Math.PI,4.42,.68);
    this.G.fx.spark(p,23,2.5,[2,4,8]);
  }
  *coils(){
    this.phase=3;
    yield* this.follow(0,.366,'看蓝光往哪儿走');
    this.goal='接上左侧铜线';
    yield* this.finish(this.add(this.cuts[0]));this.fit[0]=1;
    this.goal='给断口降温';
    yield* this.work(site(194),'冷却管冻裂','焊焊 冻','pipe',['沿裂缝焊到底','来回喷凉焊缝'],steamOpts);
    this.goal='排掉管里的冰水';
    yield* this.work(site(212),'管弯堵住了','焊烤 气吸 扳拧','pipe',['烤化弯头里的冰','吸走积水','拧紧放水阀']);
    yield* this.follow(1,.127,'看蓝光往哪儿走');
    this.goal='找盖子里的断头';this.hidOn=true;
    this.yell('蓝光进了盖子，怎么没出来？','alert',()=>!this.hid.blind||this.hunting);
    yield* this.finish(this.add(this.hid));
    const center=this.hid.pos.clone().add(V(0,.34,.32));
    this.goal='换掉烧黑的线芯';
    yield* this.work(center,'线芯烧黑了','焊切 抓拔','cable',['顺着线皮割开','拔出烧黑的芯'],wireOpts);
    yield* this.work(center,'缺一节铜芯','抓装 扳拧','socket',['插上新铜芯','把线芯压紧'],{form:'core'});
    this.goal='清掉接线盒里的灰';this.smokeAt=center;
    this.soot=this.make(center.clone().add(V(.42,.08,.05)),'接线盒冒烟','气吸 扳敲','socket',['往回拉，吸走浓烟','敲掉触点上的硬壳']);
    yield* this.finish(this.soot);this.fit[1]=1;
  }

  *crossing(){
    this.phase=4;
    yield* this.follow(1,.616,'跟着右边的蓝光');
    this.goal='补原线，或绕开';
    const direct=this.make(this.cuts[1].pos.clone().add(V(-.074,.45,.18)),
      '原线泡水','气吸 焊焊 冻','cable',['吸干断口里的水','焊住泡水的铜线','趁热喷凉焊口'],{...wireOpts,form:'soaked'});
    const bypass=this.make(V(1.37,1.04,.52),'穿墙绕线','焊切 抓装 扳拧','rail',['割开护墙','接上旁边的线','拧紧卡箍']);
    this.choice={direct,bypass};
    this.yell('原线能修。赶时间就绕过去！','alert',()=>!this.choice||!!this.G.cur);
    yield ()=>fresh(direct)||fresh(bypass);
    const shunt=this.bypass=fresh(bypass);
    this.path.push(shunt?'bypass':'direct');
    const keep=shunt?bypass:direct, other=shunt?direct:bypass;
    other.done=other.dead=true;other.release();
    this.choice=null;this.shunt=keep;
    const normalHeat=this.s.warmK;
    if(shunt)this.s.warmK=.61;
    this.goal=shunt?'把电绕过去':'接回原线';
    yield* this.finish(keep);
    if(shunt){
      this.goal='别让细线烧断';
      this.yell('绕过去了！这根线太细，撑不久。','panic',()=>fresh(this.jumper));
      this.jumper=this.make(V(2.44,1.34,1.67),'旁路发红','冻 气打','pipe',['喷凉发红的线','打入冷却液'],steamOpts);
      yield* this.finish(this.jumper);
    }else{
      this.goal='补上烤化的线皮';
      const f=this.make(site(-11,1.26,3.67),'线皮烤裂了','焊切 气打','cable',['切掉焦黑的线皮','沿裂口打胶'],wireOpts);
      this.yell('旁边那根也烫坏了，赶紧封住！','alert',()=>fresh(f));
      yield* this.finish(f);
    }
    this.s.warmK=normalHeat;this.fit[2]=1;
    this.goal='让这股电存得住';
    yield* this.work(site(134),'电容鼓包了','冻 抓拔 抓装','socket',['先喷凉电容','拔掉旧电容','装进新电容']);
    this.goal='稳住电压';
    yield* this.work(site(143,1.18,3.76),'稳压器油黑了','气吸 气打','pump',['抽出黑油','打入新油']);
  }

  *panel(){
    this.phase=5;this.goal='打开总配电箱';
    const latch=this.make(site(51),'箱锁锈死了','焊切 抓拖','rail',['沿锁舌割开','拉开箱门']);
    // 焊枪割锁，或者用扳手慢慢拧开。松开工具以后两种做法的进度互相独立。
    const cut=latch.steps[0], pry={k:IW,m:'turn',dir:-1,n:4.88,h:'逆时针，慢慢拧开锁'};
    latch.need=()=>latch.st?GR:[TO,IW];
    latch.use=k=>{
      if(latch.st||latch.s.k===k)return;
      const next=k===IW?pry:cut;
      latch.s.progress=latch.p;latch.steps[0]=next;latch.p=next.progress||0;
      latch.appear();
    };
    yield* this.finish(latch);
    this.goal='接回仪表';
    yield* this.work(site(46),'表线缩进去了','抓拖 焊焊','cable',['把线头拖回表盘','焊牢表线'],wireOpts);
    this.goal='接通最后一处';
    const index=this.s.lots.findIndex(o=>!o.on);
    const p=this.plant.lines[index].pos;
    yield* this.work(p,'变压器结冰','扳敲 焊烤','socket',['敲碎冰壳','按住，烤干接头'],{form:'ice'});
    yield* this.work(p.clone().add(V(index===RAIL?-.16:.16,.21,.28)),'街口保险熔了','抓拔 抓装 扳拧','socket',['拔下烧坏的保险','装上新保险','拧紧压片'],{form:'fuse'});
    while(this.s.left)yield* this.light(this.s.lots.findIndex(o=>!o.on));
  }
  *closeRing(){
    this.phase=6;this.goal='合上最后一组线圈';
    yield* this.work(site(68),'末节线圈烫手','冻 扳拧','wheel',['喷凉发红的线圈','拧紧压圈']);
    this.goal='给点火嘴通气';
    yield* this.work(site(103,1.26,3.71),'点火嘴堵了','扳敲 气打','nozzle',['敲松堵住的嘴','打一口燃料']);
    yield* this.follow(1,1,'让蓝光走完一圈');
    this.ready=true;
    this.goal='点送电，焊住断口';
    this.seal=this.add(new Bridge(this));
    this.yell('还差这道缝！点送电，焊上！','panic',()=>!this.s.tight);
    yield* this.finish(this.seal);
    this.kept=this.rev;this.ring=1;
    this.s.live=1;this.s.wheel=0;this.s.amb=.38;this.s.dim=1;this.s.warmK=0;
    this.goal='光环亮了';
    U.uSw.value=1;U.uKick.value=1;
    this.G.kickCam=2.12;A.burst();A.light(4);this.G.hud.buzz([63,32,114]);
    for(let i=0;i<12;i++)this.G.fx.pop(polar(i/12*TAU,3,.1),1.15,[1.12,2.64,5]);
    this.cable.root.visible=true;
  }

  // 城市回路、飞轮的惯性、线圈热量和供电损耗分开算。选择改变之后每秒的用电。
  step(dt){
    const s=this.s,G=this.G;
    if(!this.go||G.over)return;
    if(this.pan!=null)this.pan+=dt;
    if(this.railWindow!=null)this.railWindow=Math.max(0,this.railWindow-dt);
    if(this.trainT){
      this.trainT+=dt;
      if(this.trainT>=1.05&&!this.paid){
        this.paid=true;
        this.back=this.firstLine===RAIL&&!this.lateTrain?12:4;
        A.nz(1.67,1200,.68,.32,250);
      }
    }
    if(this.back>0){
      const amount=Math.min(this.back,dt*6.75);
      this.back-=amount;this.rev+=amount;
    }
    if(this.cine)return;
    if(!s.lots[HOSP].on){
      this.bat-=dt*(this.hard?1.06:1);
      if(this.bat<=0){this.bat=0;G.lose('hospital');return;}
      if(this.bat<19&&!this.finalLamp){
        this.finalLamp=true;A.alarm();
        this.yell('手术室只剩最后一排灯了！','panic',()=>s.lots[HOSP].on);
      }
    }
    const worn=(!this.axle?.done?.315:0)+(!this.brake?.done?.178:0)+(!this.guard?.done?.083:0);
    const load=(s.tight?.099:s.cur?.17:.036)+(this.belt&&!this.belt.done?.25:0);
    const branch=this.firstLine===HOSP?.031:this.firstLine===PUMP?.006:this.firstLine===RAIL?.039:0;
    const wire=this.bypass&&!this.fit[2]?.12:0;
    const coasting=.318+.072*clamp(this.rev/INITIAL);
    // 还在往外送，电就从尚未接通的母线逸出。稳环立即截断漏流。
    this.leak=this.lookFor&&!s.tight?clamp(((this.lookFor.wait||0)-3.2)/6):0;
    this.drawRate=(coasting+load+worn+branch+wire+5.4*this.leak)*(this.hard?1.105:1);
    if(this.leak>0&&Math.random()<dt*13){
      const side=this.lookFor.side,ang=TAU/4+(side?-1:1)*this.reach[side]*Math.PI;
      G.fx.spark(polar(ang,4.42,.78),6,2.25,[3.7,1.25,.6]);
    }
    this.rev=Math.max(0,this.rev-this.drawRate*dt);
    s.spin=.19+5.15*Math.sqrt(this.rev/INITIAL);
    if(this.rev<=0){s.spin=0;G.lose('wheel');return;}
    if(this.rev<20&&!this.limp){
      this.limp=true;A.alarm();
      this.say('飞轮慢下来了，得抓紧！',()=>this.rev>22||this.ready,'panic');
    }
    // 换工位时飞轮先打颤。看得见轴承、能换工具以后才算最后三秒。
    if(!this.boosted&&this.rev<8.8&&!this.rescue&&!this.choice&&!this.choosing&&atRest(G)&&!this.hunting&&!this.ready){
      this.rescue=this.make(ANCHOR,'飞轮快停了','气打','pump',['给轴承再打一口油']);
      this.reserveT=RESCUE;this.shudder=1.95;
      this.yell('轴承卡住了！快补一口油！','panic',()=>!this.rescue);
      G.hud.flash(PU,'ask');A.low();
    }
    if(this.rescue){
      if(this.rescue.done){
        this.rescue=null;this.boosted=true;this.rev+=REVIVE;A.seat();G.hud.buzz(28);
        this.yell('又转起来了！','joy',()=>!!G.cur);
      }else if(this.shudder>0){
        this.shudder-=dt;
        if(this.shudder<=0){G.hud.buzz(32);A.alarm();}
      }else if((this.reserveT-=dt)<=0){
        this.rev=0;s.spin=0;G.lose('wheel');return;
      }
    }
    if(this.lookFor&&s.tight){
      const {side,stop}=this.lookFor;
      this.reach[side]=Math.min(stop,this.reach[side]+dt*.424);
      if(this.reach[side]>.008&&Math.random()<dt*14){
        const a=Math.PI/2+(side?-1:1)*this.reach[side]*Math.PI;
        G.fx.spark(polar(a,4.42,.71),3,1.36,[.41,1.44,4.6]);
      }
    }
    if(this.fit[0])this.reach[0]=Math.min(this.ready?1:.978,this.reach[0]+dt*.29);
    if(this.fit[1]&&!this.fit[2]&&!this.lookFor)this.reach[1]=Math.min(.486,this.reach[1]+dt*.20);
    if(this.fit[2]&&this.phase<6)this.reach[1]=Math.min(.922,this.reach[1]+dt*.18);
    if(this.ready){
      this.goal=s.tight?'点送电，焊住断口':'沿着亮线焊到底';
      if(this.seal){
        this.ring=clamp(this.seal.done?1:this.seal.p*.97);
        s.live=this.ring>.05?1:0;U.uSw.value=this.ring>.05?this.ring:1;
      }
    }
    if(this.lookFor&&!s.tight){
      this.lookFor.wait=(this.lookFor.wait||0)+dt;
      if(this.lookFor.wait>6&&!this.lookFor.told){
        this.lookFor.told=true;
        this.yell('断口在漏电！点稳环，把电收回来！','alert',()=>!this.lookFor||s.tight);
      }
    }
    if(s.tight&&s.heat>.53&&!G.cur&&!this.ready&&!this.lookFor)this.say('线圈热了，先送电。',()=>!s.tight||!!G.cur);
  }
  flip(){
    const now=this.G.now;
    if(!this.go||this.cine||this.ring>=1)return;
    const quick=now-(this.lastFlip??-12)<1.65;
    this.rev=Math.max(0,this.rev-(quick?2.25:.46));
    this.lastFlip=now;
    if(quick&&this.s.rough&&!this.gulp){
      this.gulp=true;this.yell('来回切太费电，别急！','alert',()=>!this.s.rough);
    }
    this.kick=1;
  }
  shown(f){return (this.G.cur||this.G.ct>=.7)&&(!this.rescue||f===this.rescue);}
  at(x,y){
    if(!this.choosing||this.firstLine>=0)return false;
    const hit=this.tags?.find(q=>Math.abs(q.x-x)<q.w*.5+5&&Math.abs(q.y-y)<q.h*.5+4);
    if(!hit)return false;
    this.firstLine=hit.i;this.path.push(['pump','hospital','rail'][hit.i]);
    if(hit.i===PUMP)this.all++;
    this.G.hud.buzz(18);A.sel();this.G.log.push([+this.G.time.toFixed(1),'line',hit.i]);
    return true;
  }
  get hunting(){return !!this.hidOn&&!!this.hid.blind&&this.G.tool===XR&&!this.G.cur;}
  picked(){if(this.hidOn&&this.hid.blind&&!this.G.cur)this.G.go(.37);}
  hunt(){const x=this.hidOn&&this.hid.x;return x&&x.on&&!x.found?x.look:null;}
  view(T){return view(this,T);}
  draw(p){paint(this,p);}
  mini(g,ui){meter(this,g,ui);}
  top(){
    const emergency=!!this.rescue&&this.shudder<=0;
    return {main:emergency?Math.ceil(this.reserveT):Math.ceil(this.rev),
      measure:emergency?'补油':'飞轮',unit:emergency?'秒':'圈',
      low:this.rev<20,bar:clamp(this.rev/INITIAL),drop:this.rev<20,
      record:Math.ceil(this.rev),recordMeter:'飞轮',recordUnit:'圈',rateLabel:this.leak>0?'漏电':this.back>0?'回电':this.railWindow>0?'刹车 '+Math.ceil(this.railWindow)+'秒':'',
      objective:this.rescue?'给飞轮补油':this.goal};
  }
  adv(){
    if(!this.go||this.cine||this.rescue)return {t:'',want:false};
    if(this.ready&&this.s.tight)return {t:'焊住它',want:true};
    if(this.sendTo!=null&&this.s.tight)return {t:'接通线路',want:true};
    if(this.lookFor&&!this.s.tight)return {t:'查断线',want:true};
    if(this.s.tight&&this.s.heat>.5)return {t:'线圈烫了',want:true};
    return {t:'',want:false};
  }
  grade(){
    return clamp(.32+.68*clamp((this.kept-4)/(this.hard?17:23))-(this.boosted?.26:0)-(this.lateTrain?.15:0));
  }
  brag(){return this.boosted?'飞轮救回来一次':'合环时还剩 '+Math.ceil(this.kept)+' 圈';}
  why(w){return {wheel:'飞轮停了，光环没能点着',hospital:'手术室的备用灯灭了'}[w];}
  reading(w){return {wheel:this.leak>0?'断线时点稳环，让蓝光带你找到缺口。':'先接车站，列车刹车能回一股电。',hospital:'先给医院送电，保住手术灯。',coil:'蓝光停下来就能修。点送电，让线圈凉一凉。'}[w];}
  gone(){forget(this);super.gone();}
  after(t,dt){
    const s=this.s;
    if(this.G.state==='lost'){s.live=0;s.amb=0;s.spin=Math.max(0,(s.spin||0)-dt*1.2);this.reach=this.reach.map(v=>Math.max(0,v-dt));}
    else{s.live=1;s.amb=.40;s.dim=1;}
    U.uSw.value=1;
  }
}
