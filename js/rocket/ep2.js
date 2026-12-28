// 08-2 追上空间站。第一回抢位置还是停机稳泵、一个夹点还是两个，都由实际操作决定。
// 船和站能不能并排取决于最后一次关火，不能修完就替玩家追上去。
import { V, clamp } from '../kit.js';
import { A } from './ep.js';
import { repair } from './service.js';
import { Pursuit } from './e2-chase.js';
import { PUMP, FEEDS, AT_OUT } from './e2-bench.js';
import { FeedClamp, Survey, Seat, Shield, Fumes, Cover, Shard } from './e2-work.js';
import { Fault } from '../chain.js';
import { IW } from './tools.js';

const bolt=V(-2.68,.79,.81), socket=V(-3.33,-.18,.74), wall=V(.16,.83,.73);
const fuel=V(-2.65,-.88,.59), jet=V(-.51,0,.81), gyro=V(1.87,.82,.72);
const axis=V(-1.37,.88,.72);
const at=(x,y,z=.12)=>PUMP.clone().add(V(x,y,z));
const pair=(a,b)=>()=>a.done&&b.done;

class HandTurn extends Fault {
  constructor(E){
    super({E,pos:at(-.163,.019,-.055),label:'试转油泵',cause:'检查新齿能不能咬上',
      aimSpec:{r:.727,p:.137,s:.317},w:1.6,quiet:1,
      steps:[{k:IW,m:'turn',n:2,dir:1,h:'顺时针，试转两圈'}]});
  }
  on(){
    this.E.bench.rot=-this.p*Math.PI*4;
    if(Math.floor(this.p*8)!==this.tooth){this.tooth=Math.floor(this.p*8);A.click(.5);}
  }
  gone(){if(this.done)A.spin(.9);}
}

export class Ep2 extends Pursuit {
  constructor(G,id){super(G,id);this.unblocked=()=>!G.cur&&!G.held&&!G.hud.grip.touch;}
  carded(f){return !(this.choose&&!this.catchSide&&!this.G.cur)&&!f.dead;}
  top(){return this.choose&&!this.catchSide&&!this.G.cur?null:undefined;}
  lost(f){return f.dead;}
  miss(x,y){
    if(this.closing&&!this.catching){this.point(x,y,this.green?'点关火！':this.on?'等白点进绿圈。':'点火，追上去。');return true;}
    return false;
  }
  *flow(){
    this.live=true;
    this.sync();
    yield* this.leadIn();
    yield* this.branch();
    yield* this.stopPump();
    yield* this.rebuildPump();
    yield* this.align();
  }
  *leadIn(){
    const G=this.G;
    this.setPhase('lead','换掉断管夹',.01);
    this.strap=this.add(new FeedClamp(this));
    const b=this.bolts=repair(this,bolt,'螺丝松了','扳拧',{model:'bolt',pr:11,
      cause:'第一排螺丝在往外退',hints:['顺时针拧紧这排螺丝']});
    this.yell('螺丝都在跳！关火能稳住，可就要追不上了。','alert',()=>!this.on);
    yield ()=>this.life>5.95||!this.on;
    this.route=this.on?'burn':'coast';
    if(this.on){this.pass=1;this.yell('追近了。泵舱里怎么一股白气？','alert',()=>this.life>11);}
    else{this.pass=2;this.tank-=6.5;this.say('先稳住泵。下一趟就靠剩下这些油了。','alert');}
    yield ()=>b.done||this.strap.done;
    this.grade=.06;this.goal_='接回仪表线';
    const d=this.display=repair(this,socket,'仪表黑了','抓拖 焊焊',{
      model:'cable',pr:15,cause:'导线震断了',hints:['把断线拖回接头','焊好断线'],
      onDone:()=>A.prime()
    });
    yield ()=>b.done&&this.strap.done;
    this.grade=.108;
    if(this.route==='burn'){
      this.goal_='堵住氧气漏口';
      A.burst();G.jolt(.42);
      this.leaking=repair(this,wall,'隔板漏氧','冻 焊焊',{
        model:'panel',pr:19,cause:'一直带着震动追，隔板撑裂了',
        hints:['来回涂，封住漏口','沿裂缝补焊'],
        fx(e){e.leak+=this.st?.031:.22;}
      });
      yield ()=>d.done||this.leaking.done;
      const cold=repair(this,AT_OUT,'接口冻住了','焊烤 扳敲 气打',{
        model:'pipe',pr:13,cause:'喷出的氧气把接口冻住了',
        hints:['烤化接口上的冰','敲紧接口','向左上推，打入密封胶'],
        fx(e){e.press*=.78;}
      });
      cold.steps[2].oil='mud';
      yield ()=>d.done&&this.leaking.done;
      const loose=repair(this,socket,'电线甩出来了','抓拖 扳拧',{
        model:'socket',pr:9,cause:'线接好了，盖板还翘着',hints:['把线压回槽里','拧紧盖板']
      });
      yield pair(cold,loose);
    }else{
      this.goal_='让泵吸到油';
      const oil=this.starved=repair(this,fuel,'泵吸不到油','气打',{
        model:'pump',pr:19,cause:'停火后油飘离泵口',hints:['向左上推，把油压回泵口'],
        fx(e){e.press*=.27;},onDone:()=>A.prime()
      });
      yield ()=>d.done||oil.done;
      const frost=repair(this,jet,'火花头结霜','焊烤 扳敲',{
        model:'nozzle',pr:13,cause:'点火口冷了下来',
        hints:['按住烤化白霜','敲掉冰碴'],fx(e){e.press*=.62;}
      });
      yield ()=>d.done&&oil.done;
      const thick=this.shaft=repair(this,axis,'泵油冻稠了','焊烤 气吸 气打',{
        model:'pump',pr:11,cause:'失去回流热量，润滑油冻稠了',
        hints:['把稠油烤化','向右下拉，吸掉旧油','向左上推，换进新油'],
        fx(e){e.pump*=.72;}
      });
      thick.steps[2].oil='new';yield pair(frost,thick);
    }
    yield this.unblocked;
  }
  *branch(){
    const G=this.G;
    this.setPhase('feed','查三根油管',.213);
    const scan=this.add(new Survey(this));
    this.yell('又抖起来了！这次走的哪根管子？','alert',()=>G.view==='feeds');
    yield ()=>scan.done&&!G.hud.grip.touch;
    G.go('all',.51);
    const p=FEEDS[this.badPipe].clone().add(V(0,0,.14));
    this.goal_='扎紧抖动的管';
    this.wrapped=repair(this,p,'这根管在抖','焊烤 抓拖',{
      model:'pipe',cause:'管壁已经冻脆，不能再冻',
      hints:['先烤软，别让管子裂开','拉过绑带，缠紧管子'],
      onDone:()=>{this.q=Math.max(.39,this.q-.65);A.clang(.63);}
    });
    yield ()=>this.wrapped.done&&this.unblocked()&&G.ct>.96;
    this.goal_='挑个位置夹';this.grade=.276;
    this.choose=true;this.bench.gate.visible=true;
    this.choices=[this.add(new Seat(this,false)),this.add(new Seat(this,true))];
    yield ()=>!!this.catchSide;
    this.choose=false;const double=this.catchSide==='double';
    const f=this.choices[+double];
    this.goal_=double?'夹住两节':'夹住近的一节';
    yield ()=>f.done;
    this.grade=.328;
    if(double){
      this.trapped=true;
      this.looseShield=this.add(new Shield(this));
      this.goal_='冷却空转泵轴';
      const hot=repair(this,axis,'泵轴烧红了','冻 气打',{
        model:'wheel',cause:'两节都夹住了，泵轴空转',pr:13,
        hints:['来回涂，冷却泵轴','向左上推，吹走热气'],fx(e){e.pump*=.62;}
      });
      yield pair(this.looseShield,hot);
    }else{
      this.goal_='堵住漏油接头';
      this.q=Math.min(4.3,this.q+.62);G.jolt(.44);A.burst();
      this.yell('它跳过去了！后面的接头在漏油！','panic');
      const leak=repair(this,AT_OUT,'接头在漏油','扳拧 气打',{
        model:'pipe',pr:18,cause:'只夹了一节，震动跳到了下一节',
        hints:['拧回漏油接头','向左上推，补上密封胶'],
        fx(e){e.leak+=this.st?.071:.21;}
      });
      leak.steps[1].oil='mud';
      const broken=repair(this,f.pos.clone().add(V(0,0,.31)),'夹座裂了','焊焊 冻',{
        model:'rail',pr:12,cause:'这一节独自吃力',hints:['沿裂开的座脚补焊','趁红，来回涂凉']
      });
      yield pair(leak,broken);this.trapped=true;
    }
    this.heat=Math.min(.51,this.heat);this.grade=.37;
  }
  *stopPump(){
    const G=this.G;
    this.setPhase('casing','稳住泵盖',.385);
    const base=repair(this,at(-.23,.07),'泵壳抖得厉害','冻 扳拧',{
      model:'bolt',pr:18,cause:'管子稳住了，震动困在泵里了',
      hints:['压住发颤的泵壳','顺时针拧紧底座'],
      onDone:()=>{this.q=Math.max(0,this.q-1);this.heat*=.48;A.clang(.63);}
    });
    const gyroFix=this.gyro=repair(this,gyro,'航迹在跳','冻 抓拔 抓装',{
      model:'socket',pr:11,cause:'陀螺仪的减震脚裂了',
      hints:['来回涂，冻硬旧脚','拔出旧脚','把新脚拖进座里']
    });
    yield ()=>base.done;
    this.goal_='吸走油雾';this.grade=.428;
    const cloud=this.fumes=this.add(new Fumes(this));
    yield ()=>cloud.done;
    const lid=repair(this,at(.224,.07),'盖上螺栓弹起','扳敲 扳拧',{
      model:'bolt',pr:14,cause:'泵盖从这一边掀开',
      hints:['敲回两颗螺栓','顺时针拧紧']
    });
    this.goal_='压住泵盖';
    yield ()=>lid.done&&gyroFix.done&&this.unblocked();
    this.setPhase('inside','照出断叶片',.502);
    this.yell('管子都稳了，怎么泵里还在响？','alert',()=>G.view==='rotor');
    const scan=this.add(new Survey(this,true));
    yield ()=>scan.done&&!G.hud.grip.touch;G.go('all',.46);
    this.preOpen=true;this.goal_='关火开泵盖';
    if(this.on||!this.readyToCut)this.yell(this.on?'关火！这回得把泵打开。':'再追近点，开了盖就没法点火了。','alert',()=>this.readyToCut);
    yield ()=>this.readyToCut;
    this.goal_='先放掉油压';this.grade=.538;
    // 开盖前先接住管中残油。拧松阀门以后不再允许点火，直至泵腔合严。
    this.pumpJobs=[];
    const vent=repair(this,at(-.38,.22),'泵里还有油压','扳松 气吸',{
      model:'pipe',quiet:1,cause:'两头都夹紧，油压还憋在泵里',
      hints:['逆时针拧松泄压阀','向右下拉，抽走残油'],
      onDone:()=>A.valve(false)
    });
    this.vent=vent;
    yield ()=>vent.done;
    this.goal_='取出碎片';this.grade=.564;
    this.cover=this.add(new Cover(this));
    yield ()=>this.cover.done;
    this.preOpen=false;
    this.blade=this.add(new Shard(this));
    this.goal_='夹出断叶片';this.grade=.60;
    yield ()=>this.blade.done;
    yield ()=>this.silent<=0&&this.unblocked();
    this.bench.blade.visible=false;
    this.yell('安静了。就是这片东西，在里面撞了一路。','calm');
  }
  *rebuildPump(){
    this.setPhase('rebuild','清理泵腔',.65);
    const chips=repair(this,at(.32,.01),'切口全是渣','气吸 冻',{
      model:'rail',cause:'切盖子时溅落的金属屑',
      hints:['向右下拉，吸尽碎渣','来回涂，冷却切口']
    });
    yield ()=>chips.done;
    const oil=repair(this,at(-.165,-.24),'断齿卡在泵底','扳松 气吸',{
      model:'pump',cause:'掉进泵底的半颗齿',
      hints:['逆时针打开底塞','向右下拉，吸出断齿']
    });
    this.goal_='补回缺齿';
    yield ()=>oil.done;
    this.grade=.712;
    this.rebuild=repair(this,at(-.18,.23),'齿轮缺了一齿','焊焊 冻 扳敲',{
      model:'wheel',cause:'碎片崩掉了一颗齿',
      hints:['沿齿根堆焊','来回涂凉新齿','敲平齿面']
    });
    yield ()=>this.rebuild.done;
    this.goal_='校直齿轮轴';this.grade=.761;
    const shaft=repair(this,at(.201,.04),'齿轮轴歪了','焊烤 扳敲',{
      model:'bolt',cause:'碎片挤弯了齿轮轴',hints:['把弯处烤软','沿着轴心敲正']
    });
    yield ()=>shaft.done;
    this.goal_='装回底塞';
    const plug=repair(this,at(-.165,-.24),'底塞还开着','抓装 扳拧',{
      model:'bolt',cause:'刚抽出了断齿，底下还没封住',hints:['把底塞拖回孔里','拧紧，别让新油漏掉']
    });
    yield ()=>plug.done;
    this.goal_='给轴承加油';
    const lube=repair(this,at(-.16,.02),'轴承没油了','气打',{
      model:'pump',cause:'泵空转太久，轴承干了',hints:['向左上推，打进新油']
    });
    lube.steps[0].oil='new';
    yield ()=>lube.done;
    this.goal_='试转新齿';
    const check=this.add(new HandTurn(this));yield ()=>check.done;
    this.goal_='合上泵盖';this.grade=.817;
    const close=this.add(new Cover(this,true));yield ()=>close.done;
  }
  *align(){
    // 短点火给泵做负载检验。油压到了才看得见漏口，继续猛催会冲坏刚换的夹具。
    this.setPhase('trial','点火试泵',.848);
    this.yell('试一下新齿。油压到绿格就关火！','alert',()=>this.testPressure>.56);
    while(!this.proved){
      yield ()=>this.proved||this.recovery==='pressure';
      if(this.proved)break;
      const spare=repair(this,at(.22,.08),'泄压芯脱落','气吸 抓装',{
        model:'pump',pr:29,cause:'油压越过红线，把泄压芯顶了出去',
        hints:['向右下拉，吸走余油','把备用阀芯拖进圈里'],off:V(.57,.17,.09)
      });
      yield ()=>spare.done&&this.unblocked();
      this.recovery='';this.setPhase('trial','重新试泵',.848);
      this.yell('还能试一回。油压进了绿格就关火！','alert',()=>this.on);
    }
    this.setPhase('seal','堵住回油口',.864);
    const inlet=repair(this,wall,'回油口漏油','焊烤 抓拖 扳拧',{
      model:'pipe',pr:18,cause:'一加压，压扁的回油管就往外喷油',
      hints:['把瘪下去的管口烤软','把软管拖回套筒','把管口拧牢'],
      fx(e){e.leak+=this.st===2?.052:.23;}
    });
    this.coupling=inlet;
    yield ()=>inlet.done;
    this.goal_='校正点火口';this.grade=.886;
    const nozzle=repair(this,jet,'点火口歪了','扳敲 焊焊',{
      model:'nozzle',pr:20,cause:'点火口让震动打偏了',
      hints:['把点火口敲正','沿着底座焊牢'],fx(e){e.press*=.53;}
    });
    const valve=repair(this,fuel,'燃料阀松了','扳拧 焊焊',{
      model:'bolt',pr:15,cause:'阀芯退了半圈，关火也漏油',
      hints:['把阀门拧到底','沿着阀座焊住'],fx(e){e.leak+=this.st?.077:.22;}
    });
    yield ()=>nozzle.done&&valve.done&&this.unblocked();
    // 喷口找正后才进入最后接近。这时白点往前滑的距离由真实速度算出。
    this.setPhase('trim','点火追上去',.918);
    yield ()=>this.on;
    this.goal_='摆正推力杆';
    const rod=repair(this,V(2.36,.036,1.01),'推力杆偏了','抓拖 扳拧',{
      model:'rail',cause:'推力一上来，飞船就朝一边歪',off:V(-.55,.26,.08),
      hints:['把偏杆拖回正中','拧紧定向销'],
      onDone:()=>A.clang(.82)
    });
    this.trimRod=rod;
    yield ()=>rod.done&&this.unblocked();
    this.setPhase('align','追上空间站',.932);
    this.from=this.gap;this.velocity=Math.max(0,this.velocity);
    this.G.hud.sayT=0;
    while(!this.safe){
      yield ()=>this.safe||this.recovery==='brake';
      if(this.safe)break;
      const brake=repair(this,V(2.34,-.38,.92),'制动喷口偏了','冻 抓拖',{
        model:'nozzle',pr:29,cause:'强行制动把喷口震偏了',off:V(-.56,.18,.06),
        hints:['给制动喷口降温','拉回中央，对准航向']
      });
      yield ()=>brake.done&&this.unblocked();
      this.recovery='';this.setPhase('align','再追一次',.942);
      this.from=this.gap;this.velocity=0;
      this.yell('再追一次，白点进了绿圈就关火。','alert',()=>this.on);
    }
    this.tail=(this.brakeTrips?'第二次追上了':this.pressureTrips?'换了备用阀芯':this.rescues?'险些震坏油泵':'泵转稳了')+'，还剩 '+Math.ceil(this.tank)+'% 油';
    // 能否留够下一次追赶的油，比用时更重要。压线才关火、丢掉太多距离也有代价。
    const reserve=.255*clamp((56-this.tank)/8),drift=.10*clamp((this.furthest-420)/100);
    this.more=this.brakeTrips?'白点进绿圈就关火':this.pressureTrips?'油压进绿格就关火':this.rescues?'别等泵盖跳起来才关火':this.tank<51?'争取留半箱油，别频繁开关火':
      drift>.035?'别让空间站飞得太远':this.shortCuts?'白点进绿圈再关火':'点火追一段，关火稳住泵';
    this.score=clamp(1-.226*(this.brakeTrips+this.pressureTrips)-.235*this.rescues-.072*(this.shortCuts||0)-reserve-drift);
    this.end='win';
  }
}
