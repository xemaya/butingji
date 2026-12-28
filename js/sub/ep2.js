// 02-2 海底取证。第一处分岔看船怎样过第一道水头，第二处看先取的是哪管水。
// 只有线索展示锁住操作。接下来该修哪个，尽量让人从正在发生的事上看出来。
import { V, damp, clamp, sm, lerp } from '../kit.js';
import { S as A } from './audio.js';
import { ELEC, MOTOR, PUMP, CREW } from './sim.js';
import { G, P } from './game.js';
import { Crack, Mud, Flange } from './faults.js';
import { repair } from './repair.js';
import { Channel } from './e2-navigation.js';
import { Sample, Stamp, FogBank, Peel, Ballast, Latch, Mooring, Stow, BagLabel, CastOff } from './e2-jobs.js';
import { MARK, ARM, GREEN, CLEAR, BOX } from './e2-evidence.js';

const idle=()=>!G.hud.grip.touch&&!G.cur&&!G.held;

const pipe=()=>ARM.clone().add(V(.69,-.16,.12));

export class Press extends Channel {
  constructor(){
    super();this.waveNo=2;
    this.openGate=false;
    this.site.pipe.flush=3;
    this.startClock=G.hard?10.4:14;
  }
  get bye(){return this.cine&&(!this.old||!!this.going);}
  unlit(k){return k===ELEC&&this.plug&&!this.plug.done&&Math.sin(G.now*11)<-.12;}
  update(dt) {
    const pump=this.joint;
    const to=this.locked?-.1:this.raised?.22:this.filling?-.135:this.extension?.29:
      this.hose&&!this.hose.done?-.076+.029*Math.sin(G.now*8):pump?(pump.st?pump.p:0)*.14:0;
    this.arm=damp(this.arm,to,4.8,dt);
    if(this.cine){G.az=0;G.el=0;}
    if(this.stage==='approach'){
      this.blocked=this.brake&&!this.brake.done;
      this.gear=this.blocked?0:1;
      this.skidView=damp(this.skidView||0,this.blocked&&this.route==='fix'?1:0,8,dt);
      if(this.blocked&&this.brake.art==='stone'&&!this.brake.st){
        const f=this.brake,t=f.p;
        f.surface.color.setRGB(.33-.08*t,.285+.38*t,.235+.63*t);
        f.surface.emissive.setRGB(.057,.051+.078*t,.038+.15*t);
      }
    }else this.gear=1;
    if(this.site.carry)return;
    const f=G.cur;
    if(this.picking&&!this.holdAt&&!f&&this.first==null)this.target=null;
    if(this.stage==='retrieval'&&this.placed){
      const v=this.placed;
      this.drift=v.st?0:v.hd&&v.jaw?clamp(v.jaw.distanceTo(v.pos)/v.off.length()):1;
    }
  }
  setStage(id,goal,p){
    this.stage=id;this.goal=goal;this.progress=p;
  }
  // 完整句子至少等到机械动作已经停稳再出现。触摸翻页时损耗也停。
  *read(text,mood='alert',manual=false) {
    G.heed(true);G.hud.sayT=0;
    G.hud.call([{text,mood}]);
    if(manual)G.hud.lineD=Infinity;
    yield ()=>!G.hud.calling;
  }
  *cutTo(x,y,scale,dur=.72) {
    const q=this.shot||this.camera(G.ui.put('all')),h=G.h,w=G.w;
    let t=0;
    yield d=>{
      const k=sm(0,dur,t+=d);
      this.shot={at:[lerp(q.at[0],x,k),lerp(q.at[1],y,k)],s:lerp(q.s,h*scale,k),
        x:lerp(q.x,w*.50,k),y:lerp(q.y,h*.30,k)};
      return k>=1;
    };
  }
  *release() {
    this.shot=null;G.mark();G.cd=.74;G.az=G.el=0;
    yield ()=>G.ct>=.96;this.cine=false;
  }
  *opening() {
    const s=G.sim;s.lv[MOTOR]=.088;
    if(this.intro){
      A.nz(2.15,275,.48,.55,96,'lowpass');
      yield 2.37;
      yield* this.read(this.scene.opening);
      this.intro=false;
      yield* this.release();
    }else yield ()=>G.ct>.78;
    this.seen();this.going=1;
  }
  *run() {
    yield* this.opening();
    yield* this.approach();
    yield* this.extendArm();
    yield* this.water();
    yield* this.number();
    yield* this.rescueBox();
    yield* this.finish();
  }

  *approach(){
    const mud=G.add(new Mud());
    mud.label='滤网糊满绿泥';mud.pri=.24;
    const pump=mud.fx.bind(mud);
    mud.fx=e=>{pump(e);e.motor*=.59+.41*mud.p;};
    const rust=repair(this,MOTOR,'接头生锈','扳敲 扳拧',{
      cause:'排污管冲出来的绿泥',model:'pipe',pos:P(MOTOR,-.3,.14,.66),pri:.19,
      hints:['敲掉这圈绿锈','顺时针拧紧'],
      fx(e){e.leak[MOTOR]+=.032*(this.st?1-this.p:1);}
    });
    yield ()=>mud.done||rust.done;
    const window=G.add(new Flange(CREW,false,{cause:'绿水蚀坏了窗边压块',label:'窗边压块松了',q0:.022,pri:.113}));
    yield ()=>this.route&&mud.done&&rust.done;
    const rush=this.route==='rush';
    if(rush){
      A.bang(1);G.jolt(5);
      const tin=repair(this,MOTOR,'桨卷进铁皮','焊切 抓拔',{
        model:'panel',art:'scrap',pos:V(-6.18,-.035,1.017),aimSpec:{r:1.02,p:.193,s:.36},pri:.23,cause:'冲进了碎铁堆',
        hints:['沿虚线割断铁皮','拉出铁皮'],fx(e){e.motor*=.43;}
      });
      this.shout('铁皮卷进桨里了！','alert',()=>!tin.done);
      yield ()=>window.done||tin.done;
      const crack=G.add(new Crack(CREW,true,.95));
      crack.label='船头撞裂了';crack.q0=.040;crack.pri=.21;
      yield ()=>window.done&&(tin.done||crack.done);
      const rock=this.brake=repair(this,MOTOR,'石头压住船尾','冻 扳敲 抓拔',{
        pos:V(-5.48,-1.48,.43),model:'rail',art:'stone',aimSpec:{r:.931,p:.21,s:.38},pri:.16,
        hints:['来回涂，冻脆','敲碎压住的石块','向左拖开碎石'],cause:'水头掀起了石头'
      });
      rock.moving.scale.set(1.42,1.42,1);
      rock.steps[2].way=Math.PI;
      G.jolt(7);G.fx.shards(rock.hole(),15);
      yield ()=>tin.done&&crack.done&&rock.done;
    }else{
      const skid=this.brake=repair(this,PUMP,'滑橇陷进泥里','气打 抓拖',{
        pos:V(.75,-3.39,1.05),model:'rail',pri:.23,aimSpec:{r:1.01,p:.17,s:.39},
        hints:['向左上推，顶出滑橇','拖回滑轨'],cause:'躲在管墩后，沉进了泥里'
      });
      this.shout('躲过了！可底下的泥把船吸住了。','alert',()=>!skid.done);
      yield ()=>window.done||skid.done;
      const intake=repair(this,MOTOR,'进水口堵了','扳松 气吸',{
        model:'pump',pos:P(MOTOR,.11,-.47,.68),
        hints:['逆时针拧开盖子','向右下拉，吸走绿泥'],cause:'启动时吸进了泥',pri:.16,
        fx(e){e.motor*=.49;e.pump*=.75;}
      });
      yield ()=>window.done&&(intake.done||skid.done);
      G.jolt(5);A.bang(2);
      const corner=repair(this,CREW,'护角砸弯了','焊烤 扳敲 焊焊 冻',{
        pos:P(CREW,1.15,-.48,.74),model:'panel',pri:.14,cause:'管墩上的铁板掉了下来',
        hints:['烤软弯角','趁热敲平','沿开裂的折角补焊','来回涂，冷却定型'],
        fx(e){e.leak[PUMP]+=.016;}
      });
      yield ()=>skid.done&&intake.done&&corner.done;
    }
    yield ()=>window.done;
    // 还没够到管口也能先抢修臂，把行船时间留给两只手。
    this.setStage('arm','伸出机械臂',.18);
  }

  *extendArm(){
    const f=this.joint=repair(this,CREW,'机械臂不动了','气吸 气打',{
      pos:ARM,model:'pump',cause:'关节里进了海水',
      hints:['向右下拉，抽出脏油','向左上推，打进新油']
    });
    f.steps[1].oil='new';
    yield ()=>f.done;A.burst();G.fx.bubbles(pipe(),18,1.1,.4);
    const tube=this.hose=repair(this,CREW,'油管喷油','抓拔 抓装 气打',{
      model:'pipe',art:'hose',pos:pipe(),cause:'新油把旧管撑破了',off:V(-.67,.21,.03),
      hints:['夹走破管','拖入新管','向左上推，给新管注油']
    });
    tube.steps[2].oil='new';
    this.shout('油刚打进去，全喷出来了！','alert',()=>!tube.done&&!tube.st);
    yield ()=>tube.done;
    this.extension=true;this.goal='系好定位缆';this.progress=.24;
    const moor=this.mooring=G.add(new Mooring(this));yield ()=>moor.done;
    this.goal='靠上排污管';this.progress=.26;
    yield ()=>this.phase;
    this.inspect=true;
    const shell=repair(this,-1,'取样口结硬壳','扳敲',{
      model:'bolt',pos:GREEN,cause:'绿水留下的硬壳',hints:['敲碎取样口的硬壳'],
      onDone:()=>{this.site.scab.visible=false;this.site.pipe.flush=1.8;G.fx.bubbles(GREEN,21,1.7,.5);}
    });
    this.goal='打开取样口';this.target=GREEN.clone().add(V(-.33,.18,.07));
    yield ()=>shell.done&&idle();
  }

  *water(){
    this.setStage('water','先取哪管水',.29);
    this.target=null;this.picking=true;
    this.samples=[G.add(new Sample(this,0)),G.add(new Sample(this,1))];
    this.samples.forEach(f=>f.t=.56);
    yield ()=>this.first!=null;
    const green=this.first===1;
    this.goal=green?'取管口浓水':'取上游清水';
    yield ()=>this.samples[this.first].done;
    this.picking=false;this.progress=.35;
    this.goal=green?'收好浓水':'收好清水';
    const first=G.add(new Stow(this,this.first));
    yield ()=>first.done;
    if(green){
      this.goal='换干净的管';
      this.shout('瞧这一层绿泥！再抽，清水也得变绿。','alert');
      const scale=repair(this,-1,'取样管沾了泥','冻 扳敲 抓装',{
        pos:GREEN.clone().add(V(-.47,.08,.3)),model:'pipe',cause:'刚才那管浓水粘的',
        hints:['冻脆绿垢','敲掉绿垢','换上干净的管头']
      });
      yield ()=>scale.done;
      this.target=CLEAR.clone().add(V(-.48,.26,.14));
      const ice=repair(this,-1,'抽杆冻住了','焊烤',{
        pos:CLEAR.clone().add(V(-.32,.03,.24)),model:'rail',cause:'石缝里的水太冷',hints:['烤化抽杆上的冰']
      });
      yield ()=>ice.done;
    }else{
      this.goal='稳住取样管';this.openGate=true;this.site.pipe.flush=4;
      this.shout('他们又开了一道闸！盖子都冲弯了。','alert');
      const cap=repair(this,-1,'管口盖板弯了','焊烤 扳敲',{
        model:'panel',pos:GREEN.clone().add(V(.09,.12,.22)),cause:'回到管口，水流变大了',
        hints:['把盖板烤软','趁热敲平盖板']
      });
      yield ()=>cap.done;
      const rod=repair(this,-1,'抽杆在晃','气吸 扳拧',{
        pos:GREEN.clone().add(V(-.56,.24,.24)),model:'rail',
        cause:'管里进了气，抽杆直跳',hints:['向右下拉，抽出气泡','拧紧卡箍']
      });
      rod.steps[0].oil='air';
      yield ()=>rod.done;
    }
    this.second=true;this.picking=true;this.target=null;
    this.goal=green?'取上游清水':'取管口浓水';
    this.progress=.44;
    yield ()=>this.samples[1-this.first].done;
    this.picking=false;this.goal=green?'收好清水':'收好浓水';
    const second=G.add(new Stow(this,1-this.first));yield ()=>second.done;
    this.goal='封好两管水';this.progress=.49;this.inspect=false;
    const bottle=repair(this,CREW,'瓶口裂开了','焊烤 抓装 冻',{
      pos:BOX.clone().add(V(-.27,.21,.44)),model:'pipe',cause:'两只玻璃管碰在了一起',
      hints:['烤软密封圈','压回瓶口','来回涂，封住瓶口']
    });
    yield ()=>bottle.done&&idle();
  }

  *number(){
    this.setStage('mark','照漆下的字',.54);
    this.shout('那层漆还没干透。底下藏着什么？','alert',()=>!G.close);
    const mark=G.add(new Stamp());
    yield ()=>mark.done&&!G.hud.grip.touch;
    G.go('all',.55);this.site.pipe.flush=2.1;
    this.fume=1;this.goal='吸走绿雾';
    const fog=G.add(new FogBank(this));yield ()=>fog.done;
    this.goal='揭下假编号';this.progress=.58;
    const chip=G.add(new Peel(this));yield ()=>chip.done&&idle();
    yield* this.showChip();
    this.goal='看清铸印';this.progress=.625;
    const mud=repair(this,-1,'铸印被糊住了','焊烤 气吸',{
      pos:MARK.clone().add(V(.15,-.08,.06)),model:'panel',cause:'有人往字缝里填了腻子',
      hints:['烤软腻子','向右下拉，清出铸印'],
      onDone:()=>{this.site.cover.visible=false;this.site.stamp.visible=true;A.click();G.flash=.24;}
    });
    yield ()=>mud.done&&idle();this.inspect=false;
  }
  *showChip(){
    this.cine=true;this.goal='看清编号';this.extension=true;this.site.skin.material.color.set(0xffffff);
    G.heed(true);G.hud.pops=[];A.whoosh();
    const o=this.site.chip,start=o.position.clone(),at=V(5.46,.45,1.26);
    const show=k=>{this.holdAt=o.position.clone().add(V(-.861*Math.cos(k*Math.PI),.511,.861*Math.sin(k*Math.PI)));};
    let t=0;
    yield d=>{
      const k=sm(0,.86,t+=d);
      o.position.lerpVectors(start,at,k);o.rotation.set(.1*(1-k),-.26*(1-k),-.043*k);show(0);
      return k>=1;
    };
    yield* this.cutTo(at.x,at.y,.308,.61);
    yield* this.read('救援七号？七号还停在船坞里呢。','alert',true);
    this.goal='翻面看背后';A.pull();t=0;
    yield d=>{
      const k=sm(0,1.16,t+=d);
      o.rotation.y=Math.PI*k;o.rotation.z=-.043+.17*Math.sin(k*Math.PI);
      show(k);return k>=1;
    };
    A.ringOut();yield .42;
    yield* this.read('看，背面这只乌鸦！是渡鸦的管子。','alert',true);
    this.goal='封存编号';this.progress=.613;
    const sack=G.add(new BagLabel(this));
    this.site.bag(2,this);
    yield* this.release();
    yield ()=>sack.done&&idle();this.got=3;
  }

  *rescueBox(){
    this.setStage('retrieval','捞回样本箱',.66);
    this.openGate=true;this.drift=1;this.site.pipe.flush=4.2;
    G.jolt(8);A.bang(2);
    this.shout('箱子要漂走了！船头再低一点，我能捞到。','panic',()=>!this.filling);
    const low=G.add(new Ballast(this));
    yield ()=>low.done;
    const box=this.placed=repair(this,CREW,'箱子被冲开了','抓拖 焊焊',{
      pos:BOX.clone().add(V(.03,.16,.42)),off:V(1.61,-.58,.09),model:'rail',pri:.29,
      aimSpec:{r:1.84,p:.16,s:.47},cause:'一只锁扣断了',
      hints:['拖回样本箱','沿断口焊牢滑轨']
    });
    box.look.addScaledVector(box.off,.5);
    const pane=repair(this,CREW,'窗角在渗水','扳拧 冻 焊焊',{
      pos:P(CREW,1.08,.47,.8),model:'panel',art:'glass',pri:.23,cause:'水压把窗角顶裂了',
      hints:['拧紧窗边压块','冻住漏水处','沿破口焊好'],
      fx(e){e.leak[CREW]+=[.004,.002,.0004][this.st];}
    });
    yield ()=>box.done||pane.done;
    this.goal='挡住这股水';this.progress=.735;
    const pump=repair(this,PUMP,'泵舱撞裂了','气打 焊焊 冻',{
      pos:P(PUMP,.18,.16,.68),model:'pipe',pri:.21,cause:'倒下的管墩撞穿泵舱',
      hints:['向左上推，打胶止漏','沿口子焊住','来回涂，吹凉焊缝'],
      fx(e){e.leak[PUMP]+=this.st?.011:.055;e.pump*=this.st?.86:.53;}
    });
    yield ()=>box.done&&pane.done;
    // 捞回箱子就可以关阀，别让人等修完电路才能救前舱。泵还在漏时由玩家决定先后。
    this.drift=0;
    this.setStage('drain','拧回进水阀',.79);
    const drain=G.add(new Ballast(this,true));
    if(G.sim.lv[CREW]>.42)drain.pri=.32;
    yield ()=>drain.done||pump.done;
    const plug=this.plug=repair(this,ELEC,'灯在闪','抓装 焊焊',{
      pos:P(ELEC,.35,-.2,.64),cause:'插头脱开，接线片也裂了',model:'cable',art:'coupler',pri:.16,
      hints:['插回电源线','沿裂口焊牢接线片'],onDone:()=>A.lamp(true)
    });
    yield ()=>pump.done&&drain.done;
    this.setStage('surge','顶住大水',.843);
    const rush=this.route==='rush';
    const weak=rush?
      repair(this,CREW,'旧焊缝又开了','冻 焊焊 扳敲',{
        pos:P(CREW,-.93,.39,.74),model:'panel',cause:'来时撞伤的船头扛不住了',pri:.17,
        hints:['冻住旧焊缝','顺着旧缝补焊','敲实补片'],fx(e){e.leak[PUMP]+=.026;}
      }):repair(this,MOTOR,'推进器发红','冻 气打',{
        pos:P(MOTOR,-.08,.22,.76),model:'wheel',cause:'逆着大水，推进器一直吃力',pri:.17,
        hints:['来回涂，给桨降温','向左上推，打进冷气'],fx(e){e.motor*=.74;}
      });
    this.shout(rush?'坏了！来时撞过的那道缝又开了。':'桨顶得太久，都烧红了！','alert',()=>!weak.done);
    yield ()=>plug.done&&weak.done;
    this.goal='补回抓头销';this.progress=.878;
    const pin=repair(this,CREW,'销子塞不进','冻 抓装',{
      pos:pipe(),model:'bolt',cause:'抓箱子时掉了颗销，备用销太粗',hints:['来回涂，冷缩销子','把销子压回孔里']
    });
    yield ()=>pin.done&&idle();
    this.setStage('release','卸下定位缆',.912);
    this.tension=Math.max(.58,this.tension);
    const cut=G.add(new CastOff(this));
    this.shout('绳子绷得太紧，先往前顶一把！','alert',()=>cut.tight);
    yield ()=>cut.done&&idle();
  }

  *finish(){
    this.setStage('lock','锁住样本箱',.95);
    this.final=true;this.clock=this.startClock;
    const lock=G.add(new Latch(this));
    this.shout('浪头来了，快扣上！','panic',()=>!lock.done&&!lock.st);
    yield ()=>lock.done&&idle();
    this.clockSaved=this.clock;this.cine=true;this.goal='样本保住了';this.progress=1;
    this.extension=false;A.door(true);
    yield* this.cutTo(BOX.x,BOX.y,.321,.92);
    this.knock(this.site.pods.map(p=>()=>p.o.position.clone()),.7);
    yield .48;
    yield* this.read('一管清，一管绿。这回看他们怎么赖。','joy');
    yield 1.95;
    this.shot=null;this.end_=true;G.mark();G.cd=1.06;
    A.flood();G.jolt(5);this.clock=.36;
    yield d=>{this.clock-=d;return this.clock<-.86;};
    G.win();
  }
  closing(dt){
    this.clock-=dt;this.x+=dt*7.3;this.place(dt);return false;
  }
  mark(){
    const n=this.hits,b=this.burned||0,r=this.tension,m=this.maxT||0;
    return {v:clamp(1-.145*n-.12*b-.48*clamp(m-.58)-.14*clamp(r-.39)),
      note:n?'船头撞了 '+n+' 次，三样证据都在':'船头没挨撞，三样证据都在',
      miss:n?'看见管墩发抖，就点悬停':b?'漆边一翘就松开，趁热夹走':m>.58?'回流一来就推进，绳子会松':'系缆一松就悬停，泵能抽水'};
  }
}
