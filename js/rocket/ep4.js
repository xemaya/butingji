// 08-4。对接口里能看清两边的咬合，真正点火时拉远看两艘船一起飞。
import { V, clamp, damp, sm } from '../kit.js';
import { XR } from './tools.js';
import { Fault, qt, shots } from '../chain.js';
import { Xray } from '../xray.js';
import {cabin,boxArm,trimPos} from './e4-cabin.js';
import { Ep, A } from './ep.js';
import { Rendezvous } from './night.js';
import { repair } from './service.js';
import { build, frame, diagram, drawLatch, mount, DECK } from './e4-dock.js';

const loc={
  jet:[-2.69,.36], feed:[-1.94,-.45], cover:[-.57,.15], lens:[-.17,.64],
  rail:[-.8,-.66], cloth:[-2.23,.7], ring:[-.9,0], ram:[-.33,-.41],
  right:[.39,-.65], seal:[.13,.13], slot:[.15,.69], pin:[.97,.68], cable:[1.78,-.39],
  tube:[1.59,.38], caliper:[.7,-.44], strut:[-2.56,-.42], pump:[-1.48,.59],
  left:[-.37,.66], tank:[-2.15,.04], flange:[-1.31,-.68], end:[-2.34,.35]
};
class Inspect extends Fault {
  constructor(e){
    const {gap,cracked}=e;
    const at=i=>mount(.758*(i-1)-.93-gap,0,.24);
    super({E:e,kin:'Guide',blind:1,view:'guide',pos:at(cracked),label:'里面有根断销',
      steps:[{k:XR,m:'scan',h:'找从中间断开的那根销'}]});
    this.x=new Xray(this,{view:this.view,kind:'pin',a:at(0),b:at(2),pos:this.pos,
      half:.29,near:.32,hold:.62,hint:'拿探针看看，三根销里哪根断了？',hint2:'对准断口停一停',
      beat:v=>A.tn(495+340*v,.075,.085+.18*v,'sine')});
  }
  upd(dt){
    if(this.done)return;
    this.t+=dt;
    if(this.x.upd(dt)){
      const g=this.E.G;
      this.blind=0;this.next(qt(this.x.tw,[6,12,18]));
      g.go('all',.48);A.clang(.5);
    }
  }
}

export class Ep4 extends Ep {
  constructor(G,n){
    super(G,n);
    this.wait=8.5;this.on=false;this.cut=true;this.live=false;
    this.lift=0;this.gap=.87;this.offset=-.21;this.tilt=.07;
    this.contact=false;this.twin=false;this.sealed=false;
    this.cracked=Math.floor(Math.random()*3);
    this.budget=this.hard?244:297;this.remain=this.budget;
    this.fuel=100;this.burn=0;this.strain=0;this.whip=0;
    this.slips=0;this.fumbles=0;this.jobs=0;this.wear=0;
    this.mode='prep';this.goal_='扶正货船';this.key=null;
    this.backdrop={sky:{horizon:.83,day:.38,sunPos:[.18,.14],earthX:.5,elev:1}};
    build(this);cabin(this);
    this.outside=new Rendezvous('safe');
    this.root.add(this.outside.root);this.outside.root.visible=false;
    boxArm(this);
    shots.start(mount(2.37,.17,.36),2);
  }

  at(k){
    const [x,y]=loc[k];
    return x<0?mount(x-this.gap,y+this.offset+.035+x*this.tilt):mount(x,y);
  }
  fix(k,name,ops,opts={}){
    return repair(this,this.at(k),name,ops,{...opts,cause:opts.cause||name});
  }
  *job(k,name,ops,opts={}){
    this.goal_=opts.goal||(this.sealed?'稳住两艘船':this.twin?'封住对接口':this.contact?'扣住右钩':'修好货船再靠近');
    const f=this.fix(k,name,ops,opts);
    yield ()=>f.done;
    this.jobs++;
    yield ()=>!this.G.cur;
  }
  // 两块都能选，取决于玩家先动了哪一块，没有选中的那一项不会扣分。
  *choose(goal,a,b){
    this.goal_=goal;
    const items=this.selector=[a,b].map(([k,label,ops,choice])=>{
      const f=this.fix(k,label,ops);f.choice=choice;return f;
    });
    yield ()=>items.some(f=>f.touched||f.st||f.done||this.G.bit===f);
    const chosen=items.find(f=>f.touched||f.st||f.done||this.G.bit===f);
    const other=items[+(chosen===items[0])];
    other.dead=true;other.gone();
    this.selector=null;this.goal_=chosen.label;
    yield ()=>chosen.done; this.jobs++;
    yield ()=>!this.G.cur;
    return chosen===items[0];
  }
  *need(on,goal,speech){
    if(this.on===on)return;
    this.key=on;this.goal_=goal;this.callFor=0;
    if(speech)this.yell(speech,'alert',this.flip());
    yield ()=>this.on===on;
    this.key=null;
  }
  *release(goal,speech){
    yield* this.need(false,goal,speech);
  }
  // 油门在玩家手里。拉远只改变镜头，预报、锁钩、燃料都按同一时钟走。
  exterior(far){
    const G=this.G;
    this.night=far?this.outside:null;this.outside.root.visible=far;
    this.bay.visible=!far;this.boxArm.visible=far;
    G.go('all');G.ct=1;G.az=G.el=0;
  }
  *push(target){
    this.mode='boost';
    this.limit=target;
    this.exterior(true);
    let adjusted=false;
    while(this.lift<target){
      yield* this.need(true,'点火，推高空间站',this.lift<.01?'扣牢了。六位，坐稳！':'再点火，还差一点！');
      if(!adjusted){
        yield .25;
        const [label,op,model,action]=target<.3?['推力杆在抖','抓拖','rail','扶正左边的推力杆']:
          target<.6?['气压忽高忽低','气打','pump','往里推，稳住压力']:
          target<.9?['推力钮在松','扳拧','wheel','拧紧推力钮']:
          ['最后一格推力','扳敲','bolt','敲进锁销，用足推力'];
        this.goal_=action;
        this.trim=repair(this,trimPos(),label,op,{model,active:true,off:V(.32,-.13,.04)});
        yield ()=>this.trim.done&&!this.G.cur;
        adjusted=true;
        this.trim=null;
        if(!this.on)continue;
      }
      this.goal_=target>=1?'看轨道最低点':'把两艘船一起推上去';
      yield ()=>!this.on||this.lift>=target;
    }
    if(target===1){
      this.goal_='已出红区，关火';
      yield* this.release(this.goal_,'越过红线了，关火！');
      if(this.slipped){
        this.exterior(false);
        this.lift=.87;
        yield* this.catchHook();
        yield* this.push(1);
      }
      return;
    }
    if(this.slips>=2)return;
    this.mode='stress';
    const red=this.long && this.burn>=6;
    yield* this.release(red?'关火，喷口过热':'关火，锁钩在滑',red?'喷口烧红了，关火！':'钩子歪了，快关火！');
    this.exterior(false);
    yield* this.catchHook();
  }
  *catchHook(){
    if(!this.slipped)return;
    this.slipped=false;
    this.mode='prep';
    this.goal_='把脱开的锁钩扣回去';
    yield* this.job('right','右钩脱开了','抓拖 扳拧',{model:'rail',hints:['把右钩拖回槽里']});
    this.twin=true;this.strain=0;A.clang(.86);
  }

  *flow(){
    this.live=true;this.sync();
    this.yell('右钩弹开了，船头还在晃！','alert',()=>this.jobs>0);
    yield* this.job('jet','侧喷口结冰','焊烤 扳敲',{model:'nozzle'});
    this.offset=-.095; this.tilt=.036;
    yield* this.job('feed','推进剂接头漏了','扳拧 气打');
    this.offset=0;this.tilt=0;
    yield* this.job('cover','舱盖卡住了','焊切 抓拖',{model:'panel',hints:['割掉卡住的铁片','把护盖推到旁边']});
    yield* this.job('lens','对接灯蒙了霜','扳敲 气吸');
    // 近处有对接窗口。点火抢这一轮，或松着火修好侧喷口等下一轮。
    this.mode='chance';this.chance=0;
    this.goal_='点火抢位，或修好再靠';
    this.yell('还能挤过去，就怕蹭坏了船头。','alert',()=>this.mode!=='chance');
    const nozzle=this.fix('jet','侧喷口忽大忽小','气吸 扳敲 焊焊',{model:'nozzle',follow:()=>this.at('jet')});
    yield ()=>this.on||nozzle.touched||nozzle.st||nozzle.done||this.G.bit===nozzle;
    this.fast=this.on&&this.G.bit!==nozzle;
    if(this.fast){
      nozzle.dead=true;nozzle.gone();
      this.mode='approach';this.goal_='盯住导向片';
      yield ()=>!this.on||this.gap<.54;
      if(this.gap<.54){
        this.G.jolt(.58);A.clang(.8);
        yield* this.release('擦到边了，关火','听，刮着了！');
      }
      this.mode='prep';
      yield* this.job('jet','侧喷口烧红了','冻 扳拧',{model:'nozzle'});
      yield* this.job('rail','导向片刮弯了','焊烤 扳敲 冻');
    } else {
      this.mode='prep';
      yield ()=>nozzle.done;this.jobs++;yield ()=>!this.G.cur;
      yield* this.job('cloth','隔热布掀开了','抓拖 扳拧',{hints:['把隔热布拉回卡槽']});
      this.aligned=true;this.offset=0;this.tilt=0;
    }
    this.mode='align';
    this.offset=0; this.tilt=0;
    this.yell('外面看着都好，里头怎么咯噔响？','alert',()=>this.replaced);
    this.goal_='用探针查三根销';
    const inspect=this.add(new Inspect(this));
    if(this.G.tool===XR)this.G.pick();
    yield ()=>inspect.done&&!this.G.close&&this.G.ct>.95;
    this.jobs++;
    const broken=mount(.758*(this.cracked-1)-.93-this.gap,0);
    this.goal_='换掉断销';
    const pin=repair(this,broken,'断销卡住了','焊切 抓拔 抓装',{model:'rail',hints:['割开卡箍','拔掉断销','换一根新销']});
    yield ()=>pin.done&&!this.G.cur;
    this.replaced=true;this.jobs++;
    yield* this.job('ram','缓冲杆没气了','扳松 气打 扳拧');
    this.mode='join';
    let guided=false;
    do {
      yield* this.need(true,'点火靠上去','两圈对上了。靠过去！');
      if(!guided){
        this.goal_='拉直导向杆';
        this.trim=repair(this,this.at('slot'),'导向杆滑了','抓拖',{model:'rail',active:true,hints:['把导向杆拉回槽内']});
        yield ()=>this.trim.done&&!this.G.cur;
        this.trim=null;guided=true;
        if(!this.on)continue;
      }
      this.goal_='看锁钩，扣住就关火';
      yield ()=>this.gap<=0||!this.on;
    }while(this.gap>0);
    this.gap=0;this.contact=true;this.mode='stress';A.clang(1);
    this.G.jolt(.38);
    yield* this.release('左钩已扣，关火','听到一声，还差一声。先关火！');
    yield* this.catchHook();
    this.mode='prep';
    yield* this.job('right','右钩差了一点','抓拖 扳拧',{model:'rail',hints:['把右钩拉进槽']});
    this.twin=true;this.strain=0;A.clang(1);
    this.yell('两声了！怎么还在漏？','alert',()=>this.jobs>12);
    yield* this.job('seal','缝里夹了块布','冻 抓拔');
    yield* this.job('slot','密封圈裂了','焊烤 抓拔 抓装',{hints:['烤软旧胶圈','把破圈拉出来','把新胶圈压进槽里']});
    yield* this.job('rail','下导轨翘了','扳敲 焊焊 冻');
    yield* this.job('seal','接口冒白气','气吸 气打',{hints:['吸走白雾','推进去，给缝里打胶']});
    yield* this.job('pin','锁栓没到底','扳敲 扳拧');
    yield* this.job('cable','电缆插头胀住了','冻 抓装',{model:'socket',hints:['冷却插头','把电缆插到底']});
    this.power=true;A.prime();
    this.bleed=yield* this.choose('查清两边哪头紧',
      ['tube','压力管堵住了','扳松 气吸','通压力管'],
      ['caliper','卡尺卡住了','抓拖 扳拧','拉开卡尺']);
    this.sealed=true;
    this.mode='prep';
    yield* this.push(.229);
    this.mode='prep';
    yield* this.job('strut','支架裂开了','抓拖 焊焊 冻');
    yield* this.job('pump','推力断断续续','气吸 气打',{model:'pump'});
    this.long=yield* this.choose('调支座长推，或补钩分段推',
      ['flange','支座偏了','焊烤 扳松 抓拖','调平支座'],
      ['left','左钩被拉长','焊烤 扳拧','收紧左钩']);
    if(this.long){
      yield* this.push(.785);
      this.mode='prep';
      yield* this.job('jet','主喷口烫红了','扳拧 冻',{model:'nozzle'});
      yield* this.job('strut','喷口边裂了','焊焊 冻');
    }else{
      yield* this.push(.492);
      this.mode='prep';
      yield* this.job('flange','启动阀冻住了','焊烤 扳敲');
      yield* this.push(.785);
      this.mode='prep';
      yield* this.job('tank','燃料偏到左边','气打 抓拖',{model:'pump'});
    }
    this.mode='prep';
    yield* this.job('right','右钩在打滑','抓拖 扳拧',{model:'rail'});
    yield* this.job('end','关火阀卡死了','冻 扳敲 扳松');
    this.final=true;
    yield* this.push(1);
    this.key=null;this.live=false;this.finished=true;
    this.boxArm.visible=false;
    this.goal_='轨道安全';
    this.outside.pose(this.t,0,0,0,1,true);
    this.cine=true;
    this.G.hud.sayT=0;
    yield 2.15;
    this.cine=false;
    this.score=clamp(1-.28*this.slips-.073*this.fumbles-Math.max(0,this.t-202)*.0058);
    this.tail='六个人都安全了';
    this.more=this.slips?'听见锁钩响就关火':this.fumbles?'看准红线再关火':'扣紧锁钩，留足升轨时间';
    this.end='win';
  }
  press(on){
    if(!this.live||this.end||this.on===on)return true;
    if(on&&this.locked){
      this.G.hud.hold(false);
      if(this.G.sayT>1.4)this.say(this.contact?'先把接口锁牢。':'船头没稳，先修好。');
      return false;
    }
    this.on=on;this.cut=!on;
    if(on){
      // 每一次点火都得先给管路充气。频繁点一下就关，会白耗掉这部分燃料。
      this.fuel-=2.6;
      if(this.fuel<24)this.yell('燃料不多了，别再空点了！','panic');
      A.ignite();this.G.flash=.18;this.burn=0;
    } else {
      A.cut();
      if(this.mode==='boost'&&this.lift<this.limit-.04)this.fumbles++;
    }
    return true;
  }
  step(dt){
    this.sync();if(!this.live||!dt)return;
    this.cut=!this.on;
    this.remain-=dt;
    if(this.urge){
      this.callFor+=dt;
      if(this.callFor>6.2){
        this.callFor=-9;
        this.yell(this.key?(this.sealed?'锁扣撑得住，点火往上推！':'点火，往空间站那边靠。'):'关火，锁钩受不住了！','alert',this.flip());
      }
    }
    if(this.mode==='chance'&&!this.on&&!this.G.cur&&!this.G.bit){
      this.chance+=dt;
      this.offset=.17*Math.sin(this.chance*1.48);
    }else if(this.mode!=='prep')this.offset=damp(this.offset,0,4,dt);
    if(this.on){
      this.fuel-=dt*(this.trim?.active ? .84 : this.long===false ? 1.46 : 1.72);
      this.burn+=dt;
      if(this.mode==='approach'||this.mode==='join'){
        const v=this.mode==='join'?this.aligned?.118:.093:.061;
        this.gap=Math.max(this.trim?.active ? .22 : 0,this.gap-v*dt);
      }
      if(this.mode==='boost'&&this.lift<this.limit){
        const v=this.long?.069:.039;
        const speed=sm(0,1,this.burn+.21)*(this.trim?.active ? .75 : 1);
        this.lift=Math.min(this.limit-(this.trim?.active ? .057 : 0),this.lift+v*speed*dt);
        this.strain=Math.min(.58,this.strain+dt*(this.long?.031:.05));
      }else if(this.mode==='stress'||this.mode==='boost'&&this.lift>=1){
        this.strain+=dt*(this.hard?.235:.18);
      }
    }else {
      this.burn=0;this.strain=Math.max(0,this.strain-dt*.25);
    }
    if(this.strain>=1){
      ++this.slips;this.G.jolt(.95);this.slipped=true;this.twin=false;this.strain=.24;
      this.fuel-=9;this.yell('锁钩脱了！关火！','panic',this.flip());
    }
    if(this.remain<=0)this.end='没赶在空间站坠落前推高它';
    if(this.fuel<=0)this.end='点火太久，货船没燃料了';
    if(this.slips>=2)this.end='两次脱钩，飞船被甩开了';
    const s=this.s;
    s.thrust=damp(s.thrust,this.on?1:0,3,dt);
    s.spd[0]=s.spd[1]=s.thrust;
    if(this.night){
      this.trimLamp.color.setHex(this.trim?0xff7941:0x75ffd6);
      this.outside.pose(this.t,0,0,this.on?.83:0,this.lift,this.twin,this.strain*.042);

    }
    this.ring(this.urge);
  }
  get locked(){return this.finished||this.mode==='prep'||this.mode==='align';}
  get last(){return 'night';}
  get gauge(){
    if(this.finished)return {v:6,name:'平安',unit:'人',bar:1,low:false};
    return {v:Math.ceil(this.remain),name:'坠落倒计时',unit:'秒',bar:this.remain/this.budget,low:this.remain<45};
  }
  get progress(){return this.finished?1:clamp(this.jobs*.025+.40*this.lift,0,.99);}
  get urge(){return this.key!==null&&this.key!==this.on;}
  get goal(){return this.strain>.52&&this.key===false?'马上关火，锁钩要脱了':this.goal_;}
  top(){if(this.selector||this.urge)return null;}
  still(f){return this.on&&!f?.active;}
  deny(f){return this.on&&!f?.active?'关火再修':'';}
  act(){
    const risk=this.strain>.5;
    return {v:this.strain,line:null,on:this.on,stuck:this.finished?'轨道安全':this.locked?'先修好再点火':'',
      cost:this.fuel>0?'燃料 '+Math.ceil(this.fuel)+'%':'',even:!this.urge,want:this.urge,
      now:this.urge,advice:this.urge?(this.key?'点火':'关火'):risk?'留意锁钩':''};
  }
  flame(){return +this.on;}
  get mini(){return g=>diagram(this,g);}
  eye(view){
    const h=this.G.hud;
    if(this.night)return this.night.eye(h);
    const b=h.box?.solid;
    const y=b?(Math.max(50,b[1].b)+b[3].t)/2:h.H*.48;
    if(view==='guide')return {s:Math.min(h.H*.56,h.W*.36),look:[-.93-this.gap,DECK,.18],x:h.W*.5,y:y-4,n:[0,0,1]};
    return {s:Math.min(h.W/10.68,h.H/4.88),look:[-.38,DECK,.13],x:h.W*.49,y,n:[.08,.1,1]};
  }
  frame(){frame(this);this.boot.scale.x=Math.max(.12,this.gap*1.75);}
  draw(p){drawLatch(this,p);}
  after(dt,t){
    if(this.G.state==='win'){
      this.outside.step(t);
      // 在原生分辨率显示两句告别。镜头走向舷窗时，文字不跟着变形或被裁。
      const text=t<.65||t>=8.2?'':t<3.95?'站长　“唐工，货还送吗？”':'唐工　“送。你们六个，都来签收。”';
      if(text!==this.captionText){
        this.captionText=text;
        if(!this.caption){
          this.caption=document.createElement('p');this.caption.className='orbit-voices';
          this.caption.setAttribute('aria-live','polite');document.getElementById('app').append(this.caption);
        }
        this.caption.hidden=!text;this.caption.textContent=text;
      }
      if(!this.greet&&t>.98){A.radio();this.greet=1;}
    }
  }
  dispose(){this.caption?.remove();super.dispose();}
  log(){return `${this.mode} 活${this.jobs} ${this.on?'点':'关'} 缝${this.gap.toFixed(2)} 轨${this.lift.toFixed(2)} 钩${this.strain.toFixed(1)} 余${this.remain.toFixed(1)}`;}
}
