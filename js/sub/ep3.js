// 黑艇追击。灯扫过时桨、扳手和火花会传声，停桨能抽水，也能让追兵失去目标。
import { V, TAU, lerp, sm, damp, clamp } from '../kit.js';
import { G, P } from './game.js';
import { ELEC, GAS, MOTOR, PUMP, CREW } from './sim.js';
import { S as A } from './audio.js';
import { IW, TO, LN } from './tools.js';
import { grip } from './bite.js';
import { Voyage, M } from './road.js';
import { Crack, Cell, Cut, Flange, Foam, Fuse, Bearing } from './faults.js';
import { repair } from './repair.js';
import { Deck, BOX, BIN } from './e3-deck.js';
import { Clatter, Shavings, Net, Reeve, Answer } from './e3-work.js';
import { sonar, signals } from './e3-sonar.js';

const ANCHOR=267, OUT=287;
const SHELTERS=[[26,51,1],[78,108,0],[136,165,1],[187,212,0]];
const START=62,END=-40,HALF=12,RESET=1.31,RECOVER=3;
const clear=()=>!G.cur&&!grip.t&&!grip.touch&&!G.endT&&!G.got;

export class Hide extends Voyage {
  constructor(){
    super({id:'e3',goal:'保住样本箱',len:OUT});
    Object.assign(this,{stage:0,phase:'hunt',T:0,going:false,cine:true,glance:0,
      anchorX:ANCHOR,rel:START,turning:false,returnT:0,rounds:0,stay:0,alert:0,
      heat:0,close:0,listen:0,calm:0,hearingDelay:0,echoes:[],noiseT:0,counted:0,stopped:0,
      locks:3,hooks:0,flare:0,taut:0,reties:0,answered:false,fallT:0,
      dead:false,stall:0,work:0,peak:0,route:{},events:[],masked:0,
      response:G.hard?6.15:8.35,rough:.22,beatDelay:0});
    this.lamp={k:0,r:3,from:V(8,2,-4),to:V(0,0,0),c:V(1,1,1)};
    this.stops=SHELTERS.map(([a,b,high])=>({a,b,high}));
    this.deck=new Deck(this);
    G.sim.seepy=.76;G.sim.lv[MOTOR]=.14;
    this.worn=[13,.05,1.48,.18];
    this.deck.step(this,0);
  }
  drop(){this.deck.drop();super.drop();}
  // 主循环在场景交还操作前不消耗水位。不是关机暂停，灯、艇、缆绳仍在动。
  get afloat(){return this.cine;}
  get dim(){return this.masked>.5;}
  get solo(){return !!(this.cine||this.snag||this.pending);}
  get meter(){return {record:this.locks,recordMeter:'箱扣剩',recordUnit:'个'};}
  get lens(){return this.rover.lamp.getWorldPosition(V());}
  get belly(){return this.rover.o.localToWorld(V(-.06,-.43,.32));}
  along(k){return this.hk.position.clone().add(V(0,.24,0)).lerp(this.belly,k);}
  get gap(){return Math.max(0,this.cap-this.x);}
  get sp(){return (G.hard?10.5:9.35)+this.close*.83;}
  get distracted(){return !!this.diversion&&this.diversion.t<this.diversion.end;}
  get over_us(){return !this.distracted&&!this.dead&&!this.turning&&Math.abs(this.rel)<=HALF;}
  get eta(){
    if(this.dead)return Infinity;
    if(this.distracted)return Math.max(0,this.diversion.end-this.diversion.t);
    if(this.turning)return RESET-this.returnT+(START-HALF)/this.sp;
    if(this.rel>HALF)return (this.rel-HALF)/this.sp;
    return this.over_us?0:(this.rel-END+START-HALF)/this.sp+RESET;
  }
  get covered(){
    const q=this.under();
    if(!q||G.sim.push>.36)return false;
    const f=grip.t||G.cur;
    return q.high||!f||f.hole().x<.82;
  }
  get lit(){return this.going&&this.over_us&&!this.covered&&!this.snag;}
  get shadeOn(){return this.over_us&&this.covered&&!this.snag;}
  get danger(){return this.lit||this.listen>0;}
  get docked(){return this.gap<1.45;}
  get drive(){return !this.cine&&!this.snag&&!this.dead&&this.going;}
  // 铆钉和焊枪会响，气压枪、液氮、抓钳和探针可在灯下使用。
  noisy(f,tool){
    if(!f||f.quiet||f.aid||f.done||f.blind)return false;
    const k=tool??[].concat(f.need())[0];
    return k===IW||k===TO;
  }
  mute(f){
    if(this.cine||this.pending)return true;
    if(this.snag)return f!==this.hookWork;
    if(G.cur&&G.cur!==f)return true;
    return super.mute(f);
  }
  // 允许冒险。提示停手不会取消咬合、收回工具或把画好的焊缝清掉。
  tip(bit){
    const f=bit||G.cur;
    if(!f||!this.danger||this.snag||!this.noisy(f,bit?G.tool:undefined))return null;
    const k=[].concat(f.need())[0];
    return {key:'beam/'+this.rounds+'/'+f.st,tool:k,quietTool:true,text:bit?'停手，灯正照着':'灯转开再动手'};
  }
  act(){
    if(this.cine)return null;
    const s=G.sim;
    const urgent=this.snag||this.docked||this.pending||s.danger>.76||this.over_us||this.eta<1.18||this.listen>0;
    const want=this.dead?!s.on:s.on?!!urgent:this.drive&&!urgent&&s.danger<.42&&this.eta>2.2;
    let advice='';
    if(want)advice=!s.on?(this.dead?'脱险':'灯转开'):s.danger>.76?'抽水':this.snag||this.pending?'稳住':this.docked?'到了':'灯来了';
    return {v:clamp(s.danger),line:null,on:s.on,want,command:want?!s.on:s.on,advice,returnCue:true};
  }
  switched(on){
    if(!this.drive)return;
    if(on&&G.sim.choke>.70)this.turbulence=1.6;
    if(!on)this.stopped++;
  }
  log(what){this.events.push({what,t:+this.T.toFixed(2),clock:+G.time.toFixed(2),x:+this.x.toFixed(2),alert:this.alert,locks:this.locks});}
  soundFrom(v,scale=1){
    this.echoes.push({v:v.clone(),t:0,scale});
    if(this.echoes.length>6)this.echoes.shift();
  }
  choosePlate(soft){
    this.route.plate=soft?'clamp':'rivet';
    if(soft){
      this.shout('先夹着，撑过这段。','calm');this.deck.temp=true;
    }else{
      this.close=1;this.pinged=false;this.soundFrom(P(GAS,0,0,.66),1);
      this.shout('钉牢了。它也听见了！','alert');
    }
    this.log(this.route.plate);
  }
  // 每轮先在小图上看到灯锥，临到船前再用短促双震。返扫是灭灯转头，不制造假危险。
  sweep(gd){
    if(!this.drive||this.distracted||this.pending)return;
    if(this.listen>0){
      this.listen=Math.max(0,this.listen-gd);this.rel=damp(this.rel,0,5,gd);
      if(this.listen===0)this.rel=-HALF-.03;
      return;
    }
    if(this.turning){
      this.returnT+=gd;
      this.rel=lerp(END,START,sm(0,RESET,this.returnT));
      if(this.returnT>=RESET){this.turning=false;this.pinged=false;this.rel=START;}
      return;
    }
    this.rel-=this.sp*gd;
    if(this.eta<1.38&&!this.pinged){
      this.pinged=true;A.ping(1.4);G.hud.buzz([12,42,12]);
    }
    if(this.rel<=END){
      this.turning=true;this.returnT=0;this.rounds++;
    }
  }
  hear(){
    this.heat=0;this.calm=0;this.counted++;this.alert++;this.log('heard');
    A.alarm();G.hud.buzz([48,35,55]);
    if(this.alert>=3){this.lost=true;this.lose('box','黑艇循声追上，拖走了样本箱','灯扫过来，先悬停。拧和焊都等灯走开。');return;}
    if(this.alert===1){
      // 灯停下倾听时先给人一次松手的机会。同一把焊枪的尾音不能马上算第二声。
      this.hearingDelay=G.hard?2.10:2.42;
      this.listen=this.hearingDelay+2.03;this.rel=0;
      this.shout(G.sim.on?'它听见了，快悬停！':'它听见了！松手，等三秒。','panic',()=>this.alert>0&&this.listen>0);
    }else{
      // 第二声惊动黑艇。打断这一次响动，保留焊到的位置。退回全景才能看到整段放钩。
      this.pending=true;this.listen=0;this.noiseT=0;
      if(G.held&&this.noisy(G.held,G.tool)){G.drop();G.go('all',.35);}
      this.shout('钩子冲着箱子来了！','panic',()=>this.pending||this.snag?.st==='fly');
    }
  }
  noise(gd){
    if(!this.drive||!gd||this.pending)return;
    const s=G.sim,f=grip.t,working=f&&G.held===f&&grip.touch&&this.noisy(f,G.tool);
    const hit=G.kick>(this.wasKick||0)+.28&&G.tool===IW;
    const moving=working&&(G.weld===f||f.s.m==='hold'||f.p!==this.lastProgress);
    this.wasKick=G.kick;this.lastProgress=f?.p;
    if(hit||moving)this.noiseT=.18;
    else this.noiseT=Math.max(0,this.noiseT-gd);
    this.turbulence=Math.max(0,(this.turbulence||0)-gd);
    const spinning=s.push>.39;
    const loud=spinning||this.noiseT>0||!!this.turbulence;
    this.audible=loud;
    const rattle=this.rattle&&!this.rattle.done&&this.rattle.t>1.3;
    const buzz=rattle?.16:this.electric&&!this.electric.done?.14:0;
    if((this.beatDelay-=gd)<=0&&(loud||buzz)){
      this.beatDelay=loud?.34:.66;
      this.soundFrom(loud?(f&&this.noiseT?f.hole():V(-5.05,-.14,.48)):rattle?P(GAS,.05,.18,.55):this.electric.hole(),loud?.63:.44);
      if(buzz&&!loud)A.click(.21);
    }
    this.hearingDelay=Math.max(0,this.hearingDelay-gd);
    const exposed=!this.hearingDelay&&(this.lit||this.listen>0||this.turbulence>0);
    const hear=G.hard?1.26:1.64;
    const impact=hit&&this.noisy(f)?(G.hard?.29:.21):0;
    const gain=exposed?(loud?1/hear:buzz||-.46):-.65;
    this.heat=clamp(this.heat+gd*gain+(exposed?impact:0));
    if(this.heat>=1)this.hear();
    else if(this.heat>.5&&!this.warn&&exposed){
      this.warn=true;A.ping(1.75);G.hud.buzz(19);
      this.shout(spinning?'灯扫过来了，快悬停！':'它在听，先别动手！','panic',()=>this.lit&&this.heat>.35);
    }else if(this.heat<.22)this.warn=false;
    if(this.alert&&!this.pending&&!loud){
      this.calm+=gd;
      if(this.calm>=RECOVER){
        this.calm=0;this.alert--;this.log('quiet');A.seat();
        if(!this.alert)this.shout('灯挪开了，走。','calm',()=>!this.over_us&&!s.on&&!this.docked);
      }
    }else this.calm=0;
  }
  popLock(){
    this.box.pop(3-this.locks);this.locks--;this.box.sag=3-this.locks;
    G.note('箱扣断了',this.box.top,1);
    if(this.locks<=0){this.lost=true;this.lose('box','箱扣全断，证据沉进了海沟','先悬停，灯转开再敲。');}
  }
  // 先出钩、钩住再扣箱扣。救箱子时不会再把割绳声记作下一声。
  launch(hang=false,extra=false){
    this.pending=false;this.snag={st:'fly',t:0,hang,extra,from:this.goal};this.taut=0;this.hookWork=null;
    this.hk.visible=true;this.hk.position.copy(this.belly);this.box.pull=0;
    this.listen=0;this.heat=0;A.whoosh();G.hud.pops.length=0;
  }
  catchBox(){
    const g=this.snag;
    g.st='drag';g.t=0;g.limit=g.hang?(G.hard?10:13):(G.hard?8.5:11);
    this.box.pull=1;this.hk.position.copy(this.box.top);this.hooks++;
    G.jolt(7);A.clink();G.fx.spark(this.box.top,13,2.55);
    if(g.extra){this.log('hook');this.popLock();}
    if(G.over)return;
    if(g.hang){
      this.flare=4.1;this.hookWork=G.add(new Reeve(this));
      this.shout('这回别割！把钩子挂到锚上！','panic',()=>this.snag===g&&g.st==='drag'&&!this.hookWork?.st);
    }else{
      const f=this.hookWork=G.add(new Cut(this));
      f.label='割断拖缆';
      f.gone=()=>{
        if(!f.done)return;
        this.log('cut');g.t=0;g.st='cut';this.hookWork=null;
        G.fx.spark(this.box.top,18,2.4);A.clink();
      };
      this.shout('它在拖箱子！割断那根绳！','panic',()=>this.snag===g&&g.st==='drag'&&G.held!==f);
    }
    this.hookWork.t=1;
  }
  tension(){
    const g=this.snag;
    g.st='hung';g.t=0;this.log('hang');
    this.hk.position.copy(this.anchor.eye());this.box.pull=0;this.hookWork=null;
    A.seat();this.flare=2.3;
  }
  tow(gd,dt){
    const g=this.snag;if(!g||this.dead)return;
    if(g.st==='hung'){
      if(!clear())return;
      this.cine=true;this.bye=true;G.hud.pops.length=0;
      g.t+=dt;this.taut=sm(.05,.9,g.t);
      if(g.t>1.08){
        this.cine=this.bye=false;g.st='ready';g.t=0;
        const f=this.hookWork=G.add(new Answer(this));f.t=.57;
        this.shout('就这一下，骗它收绳！','alert',()=>!this.answered&&g.st==='ready');
      }
      return;
    }
    g.t+=gd;
    if(g.st==='fly'){
      const u=clamp(g.t/.86);
      this.hk.position.lerpVectors(this.belly,this.box.top,u*u);this.hk.rotation.z=(1-u)*5;
      if(u>=1)this.catchBox();
    }else if(g.st==='drag'){
      // 绳头已被钳子提起后，拖力不再传到箱扣。
      this.box.x=clamp(g.t/g.limit)*.55;
      if(!g.hold)this.hk.position.copy(this.hookWork?.st?this.hookWork.hole():this.box.top);
      if(g.t>=g.limit&&!this.hookWork?.st){
        this.lost=true;this.lose('box','钩子把箱子拽走了',g.hang?'先用抓钳往上提，再往金色锚眼拖。':'拿焊割枪横着割断拖缆。');
      }
    }else if(g.st==='cut'){
      this.box.x=damp(this.box.x,0,5,gd);
      this.hk.position.y-=gd*(1+g.t*5);this.hk.rotation.z+=gd*4;
      if(g.t>.83){
        this.box.x=0;this.hk.visible=false;this.snag=null;this.hookWork=null;
        this.rel=START;this.turning=false;this.pinged=false;
        this.goal=g.from;
        if(g.extra){
          // 它还在听。三秒里不再弄响能退回一级，此刻继续敲就是第三次暴露。
          this.calm=0;this.listen=3.45;this.hearingDelay=1.28;this.rel=0;
          this.shout('它还在听，停三秒！','panic',()=>this.listen>0&&this.alert>=2);
        }
      }
    }else if(g.st==='ready'&&!this.answered&&g.t>this.response&&!grip.touch){
      const f=this.hookWork;f.done=f.dead=true;
      this.hookWork=null;this.retract(g);
    }else if(g.st==='retry'&&clear()){
      if(this.reties>1){this.lost=true;this.lose('box','黑艇认出了锚，把箱子夺走了','绳子绷紧以后，用扳手敲一下船壳。');}
      else this.launch(true);
    }
  }
  retract(g){
    this.reties++;this.taut=0;g.st='retry';g.t=0;
    this.shout('它松钩了！这次要快！','panic');
    this.log('missed');A.slip();
  }
  routeTo(stage,cap,goal){
    this.stage=stage;this.cap=cap;this.goal=goal;this.log('stage'+stage);
    this.pinged=false;this.stall=0;this.stay=0;
  }
  // 进度既看船也看维修，不靠时间偷走一截。
  readings(){
    const s=G.sim,n=this.snag;
    const done=this.dead?.965+.035*clamp((this.x-ANCHOR)/(OUT-ANCHOR)):Math.min(.965,.50*this.x/ANCHOR+.46*Math.min(1,G.qs.length/24)+.025*this.taut);
    this.progress=Math.max(this.progress,done);
    this.gauge={name:'箱扣',v:this.locks,unit:'个',bar:1-this.heat,low:this.alert>=2||this.locks===1||!!n&&n.st==='drag'};
    this.instruction='';
    if(this.dead||this.cine){if(this.dead&&!this.cine&&!s.on)this.instruction='推进，冲出海沟';return;}
    if(n){
      if(n.st==='ready')this.goal='引它收绳';
      else if(n.hang)this.goal='反挂旧锚';
      else this.goal='护住样本箱';
      return;
    }
    if(!this.docked&&!G.open_().length&&!G.scan&&!G.cur){
      this.instruction=this.danger?'灯在扫，先悬停':s.danger>.75?'悬停抽水':s.on?'驶向前方':'点推进，往前走';
    }else if(this.alert&&!s.on&&!this.audible)this.instruction='安静三秒，甩掉它';
  }
  step(gd,dt){
    const s=G.sim;
    if(this.drive){
      const prev=this.x;this.T+=gd;
      super.step(gd,dt);
      if(this.x>prev+.01)this.stay=0;else this.stay+=gd;
      this.sweep(gd);this.noise(gd);
      if(G.over)return;
      if(this.pending&&!grip.touch){
        // 没有打响的工作等玩家抬手。镜头回正时再放钩，不偷跑特写外的绳索计时。
        if(G.cur||G.close)G.go('all',.36);
        else if(G.ct>=.96){G.got=null;this.launch(false,true);}
      }
    }
    if(this.dead&&!this.cine){
      this.gear=1;this.move(gd);
      this.rover.o.position.x=this.after.x-(this.x-ANCHOR)*M;
    }
    if(this.diversion)this.diversion.t+=this.cine?dt:gd;
    if(this.snag)this.tow(gd,dt);
    if(G.over)return;
    this.peak=Math.max(this.peak,s.danger);
    this.masked=damp(this.masked,(this.over_us||this.glance)&&!this.dead?1:0,7,dt);
    this.flare=Math.max(0,this.flare-dt);
    this.echoes=this.echoes.filter(q=>(q.t+=dt)<.93);
    if(this.going&&!this.cine&&!this.dead){
      // 停着听一会儿没事。既没挪动也没修东西，黑艇会逐寸搜到这一块。
      const f=G.open_();
      const measure=this.x+G.qs.length*8+f.reduce((v,z)=>v+z.st+z.p,0);
      if(Math.abs(measure-this.work)>.04){this.work=measure;this.stall=0;}else this.stall+=gd;
      const stalled=!f.length&&!this.snag&&!this.docked;
      const warning=stalled?6:13;
      if(this.stall>warning&&!this.warned){
        this.warned=true;this.shout(stalled?'一转灯就推进，别留在这儿！':'它就要搜到这儿了！','panic',()=>this.stall>warning);
      }
      if(this.stall<3)this.warned=false;
      if(this.stall>(stalled?(G.hard?13:16):(G.hard?27:34))){
        this.lost=true;this.lose('box','黑艇搜到了藏身处','修好漏口，等灯扫过去就推进。');return;
      }
      if(this.stay>40&&!this.docked)this.close=damp(this.close,1,2,gd);
    }
    s.hush=!this.dead&&this.masked>.56&&!s.on;
    if(this.winch&&!this.winch.done)this.spinWinch=(this.winch.st+this.winch.p)*TAU*.7;
    this.deck.step(this,dt);this.readings();
  }
  judge(){return !this.cine&&!this.dead&&super.judge();}
  *wait(...faults){yield ()=>faults.every(f=>f.done)&&!this.snag&&!this.pending&&clear();}
  *advance(){yield ()=>this.docked&&!this.snag&&!this.pending&&clear();}
  *release(late){
    const b=this.deck.beacon.b;
    this.cine=this.bye=true;
    this.diversion={late,t:0,end:late?22:25,from:b.position.clone()};
    this.rel=START;this.turning=false;this.heat=this.alert=this.listen=this.hearingDelay=0;
    this.log(late?'anchor-beacon':'early-beacon');
    G.hud.pops.length=0;A.ping(1.52);G.fx.bubbles(b.position,16,3,1);
    yield 2.79;
    this.cine=this.bye=false;
    this.shout(late?'它就停在锚上方！':'它追着桶走了！','joy');
  }
  *run(){
    const s=G.sim,old=this.old;
    this.cine=true;this.bye=!old;this.glance=1;this.rel=29;
    // 先看见光掠过胶囊和箱沿。按钮与计时在通话结束后同时交还。
    G.tween(this,'rel',-24,old?.55:2.06);
    yield old?.64:2.17;
    this.glance=0;
    if(!old)G.hud.call([{text:this.scene.opening,mood:'alert'}]);
    yield .34;
    this.seen();this.bye=false;this.going=true;this.rel=START;
    this.routeTo(1,47,'进石影');
    const impact=G.add(new Crack(MOTOR,false,.52));impact.q0=.075;impact.label='推进舱裂了';impact.pri=.165;
    this.box.jig=1;
    const strap=repair(this,CREW,'箱扣松了','抓装 气打',{model:'rail',pos:BOX.clone().add(V(.1,.08,.37)),quiet:1,
      hints:['夹紧，往右推回去','往左上推，压牢'],onDone:()=>{this.box.jig=0;this.log('locked');}});
    this.shout('灯来就悬停。','alert',()=>this.stage===1&&!impact.st);
    yield* this.wait(impact,strap);
    const prop=G.add(new Shavings(this));this.shout('吸出来没声，敲一下也行。','calm',()=>!prop.st);
    yield* this.wait(prop);yield* this.advance();

    this.routeTo(2,103,'找出响声');
    this.rattle=G.add(new Clatter(this));
    this.shout('哪块板在响？拿探针找。','alert',()=>this.rattle.blind);
    yield* this.wait(this.rattle);
    const bearing=G.add(new Bearing());
    bearing.steps.unshift({k:LN,m:'paint',v:.67,h:'往返喷凉轴承'});bearing.label='轴承发烫';
    bearing.left=i=>{bearing.label=i===0?'抽出旧油':'打入新油';};
    bearing.on=()=>{
      if(!bearing.st)return;
      const b=G.bits.bear;
      if(bearing.st===1)b.dirt=1-bearing.p;
      else b.dry=1-bearing.p;
    };
    const fan=repair(this,CREW,'风扇刮壳','焊切 抓拔 抓装',{pos:P(CREW,.53,.63,.67),model:'wheel',fx:e=>{e.motor*=.86;},
      hints:['沿线切开轴套','向右拉出旧套','把新轴套送进圈']});
    yield* this.wait(bearing,fan);yield* this.advance();

    this.routeTo(3,159,'穿过窄缝');
    if(this.route.plate==='rivet'){
      const mud=this.mud=repair(this,CREW,'窗上全是泥','气吸',{model:'panel',pos:P(CREW,.32,.43,.69),hints:['往右下拉，吸泥']});
      const split=G.add(new Crack(GAS,true));split.q0=.067;
      this.shout('它卷了咱们一窗泥！','panic',()=>!mud.done);
      yield* this.wait(mud,split);this.close=.25;
    }else this.shout('这块石头小，船头还露在外边。','alert');
    const net=G.add(new Net(this));
    yield* this.wait(net);
    const guard=repair(this,PUMP,'泵罩歪了','焊烤 扳敲',{model:'rail',fx:e=>{e.pump*=.56;}});
    const nose=repair(this,CREW,'船头又漏了','冻 焊焊 气打',{model:'panel',pos:P(CREW,1.01,.09,.61),
      fx(e){e.leak[CREW]+=.013*(this.st?.23:1);},hints:['来回喷，冻住漏口','沿线焊住','往左上推，补胶']});
    yield* this.wait(guard,nose);yield* this.advance();

    this.routeTo(4,206,'灭火藏光');
    const cell=G.add(new Cell());this.shout('火光漏出去了！先灭火！','panic',()=>!cell.st);
    yield* this.wait(cell);
    const fuse=G.add(new Fuse());fuse.label='保险烧了';
    // 已经抽走了黑烟，接线盒还在渗水，抽干后再接新保险。
    yield* this.wait(fuse);
    this.electric=repair(this,ELEC,'断线打火','焊切 抓拖 焊焊',{model:'cable',pos:P(ELEC,.39,.05,.79),fx:e=>{e.motor*=.74;}});
    if(this.route.plate==='clamp'){
      const patch=repair(this,GAS,'夹片磨穿了','抓拔 抓装 扳拧',{model:'panel',pos:P(GAS,.06,.04,.63),fx:e=>{e.leak[GAS]+=.034;}});
      this.deck.temp=false;this.shout('那片夹子撑不住了！','alert',()=>!patch.done);
      yield* this.wait(this.electric,patch);
    }else yield* this.wait(this.electric);
    yield* this.advance();

    this.routeTo(5,236,'甩开黑艇');
    this.launch();yield ()=>!this.snag&&clear();
    this.goal='放桶或关阀';
    // 两个真实目标。先动应答器就原地放，先修气阀就把它留给出口。
    const beacon=repair(this,GAS,'现在放诱饵','扳松 抓拔',{pos:BIN,model:'bolt',pri:.12,quiet:1});
    const valve=repair(this,GAS,'先关气阀','扳拧',{pos:P(GAS,-.58,.1,.66),model:'pipe',pri:.11,fx(e){e.leak[GAS]+=.04*(1-.77*this.p);}});
    // 两个作业点同时开放。时间零点就能选，不让从左到右的排序替人决定。
    beacon.t=valve.t=1;
    beacon.beacon=true;valve.saveBeacon=true;
    this.choice=true;
    this.shout('先关阀，就能留到锚边再放。','calm',()=>this.choice);
    yield ()=>beacon.p>.03||beacon.st||valve.p>.03||valve.done;
    const early=!!(beacon.p>.03||beacon.st);
    this.route.beacon=early?'early':'late';this.choice=false;this.log(early?'send-now':'keep');
    this.goal=early?'给桶接电':'带桶去锚边';
    if(early){
      valve.label='关紧气阀';
      yield* this.wait(beacon);
      const flat=repair(this,GAS,'应答器没电','焊焊 气打',{model:'cable',pos:BIN,quiet:1,hints:['焊好电线','给桶打气']});
      yield* this.wait(flat);
    }else{
      beacon.dead=beacon.done=true;beacon.release();
      yield* this.wait(valve);
    }
    const seam=repair(this,GAS,'铁桶漏气','扳敲 焊焊',{model:'panel',pos:BIN,hints:['敲平桶口','沿裂缝焊牢']});
    yield* this.wait(seam);
    if(early){yield* this.release(false);yield* this.wait(valve);}
    this.goal='扶正船头';
    const foam=G.add(new Foam());
    this.shout('一头沉下去了，查浮力块！','alert',()=>foam.blind);
    yield* this.wait(foam);yield* this.advance();
    this.routeTo(6,ANCHOR,'找旧船锚');
    const hiss=G.add(new Flange(GAS,true,{q0:.049,label:'气管冒泡'}));
    const cable=repair(this,PUMP,'收缆轮卡了','焊烤 扳拧',{model:'wheel',fx:e=>{e.motor*=.72;}});
    yield* this.wait(hiss,cable);
    if(early){
      // 应答器离船后拖缆没有配重，浪一推，箱架又被拖歪。
      const rack=repair(this,CREW,'箱架被扯歪','冻 抓拖 扳拧',{model:'rail',pos:BOX.clone().add(V(-.03,-.22,.31)),hints:['冻住发烫的接头','拖回滑轨','顺时针锁紧']});
      this.box.jig=.78;this.shout('桶漂远了，托架在晃！','alert',()=>!rack.done);
      yield* this.wait(rack);this.box.jig=0;
    }else{
      const wet=repair(this,GAS,'应答器进水','气吸 焊焊',{model:'pump',pos:BIN});
      this.shout('桶底进水了，赶紧抽！','alert',()=>!wet.st&&!wet.done);
      yield* this.wait(wet);
    }
    yield* this.advance();
    this.x=ANCHOR;
    if(!early){
      const install=repair(this,GAS,'把桶挂锚边','抓装 气打',{model:'rail',pos:this.anchor.eye().add(V(-.48,.16,.06)),quiet:1});
      yield* this.wait(install);
      yield* this.release(true);
    }else this.shout('出口没石头，灯快扫回来了！','alert');
    this.goal='把锚眼打开';
    const rust=repair(this,GAS,'锚眼锈死了','焊烤 扳敲',{model:'bolt',pos:this.anchor.eye().add(V(0,0,.07))});
    this.flare=3;yield* this.wait(rust);
    this.goal='拉紧锚链';
    const winch=this.winch=repair(this,PUMP,'绞盘不转','焊烤 气打 扳拧',{model:'wheel',pos:this.anchor.position.clone().add(V(-.72,.33,.34)),
      hints:['按住，烤松锈块','往左上推，给油','顺时针收紧锚链']});
    yield* this.wait(winch);
    this.goal='反挂旧锚';this.launch(true);
    yield ()=>this.answered&&clear();
    yield* this.flip();
    this.shout('走，咱们回家！','joy');
    this.goal='带证据出沟';this.cine=this.bye=false;this.going=true;this.cap=OUT;
    yield ()=>this.x>=OUT-.4;
    this.cine=true;this.bye=true;this.knock(this.deck.pods.map(q=>()=>q.o.localToWorld(V(0,.32,.16))));
    yield 1.8;G.win();
  }
  *flip(){
    this.log('answer');this.cine=this.bye=this.dead=true;this.going=false;
    G.hud.pops.length=0;G.go('all',.51);this.heat=0;
    const o=this.rover.o,start=o.position.clone(),yaw=o.rotation.y,eye=this.anchor.eye();
    this.rollAim=this.deck.aim.clone();
    const saved=this.rollAim.clone();let jolted=false;
    A.groan(1.3);
    yield dt=>{
      const t=this.fallT+=dt;
      const pull=sm(0,.78,t),turn=sm(.63,2.42,t),descent=sm(1.36,4.11,t);
      o.position.set(start.x+.46*pull-1.48*turn+.53*descent,start.y+.48*pull-2.93*descent,start.z+.27*turn-.53*descent);
      o.rotation.set(-.42*turn-.38*Math.sin(Math.PI*turn),yaw*(1-turn),-.16-.32*pull+3.71*turn);
      this.hk.position.copy(eye);
      // 探照灯向艇首照，翻转时与艇首同向扫过。绳断后灯头垂下，光束不穿过艇身。
      const angle=o.rotation.z-Math.PI+.99-2.46*sm(2.12,3.44,t);
      const aim=this.lens.add(V(Math.cos(angle)*6.32,Math.sin(angle)*6.32,.49));
      this.rollAim.lerpVectors(saved,aim,sm(.12,.66,t));
      if(t>.76&&!jolted){
        jolted=true;G.flash=.28;G.jolt(10);A.buckle();A.bang(2);G.hud.buzz([28,42,64]);
        G.fx.spark(eye,22,2.8);
      }
      if(t<2.9&&Math.random()<dt*21)G.fx.bubbles(o.position,3,2,1);
      if(t>2.63&&this.snag){
        this.snag=null;this.hk.visible=false;A.clink();G.fx.shards(this.lens,16);
      }
      return t>=4.14;
    };
    this.after=o.position.clone();this.log('capsized');
  }
  over_(dt){
    if(this.lost){
      this.hk.visible=true;
      this.box.p0.lerp(this.belly,1-Math.exp(-dt*1.5));this.hk.position.copy(this.box.top);
    }
    this.deck.step(this,dt);
  }
  closing(dt){this.deck.step(this,dt);return false;}
  mark(){
    const misses=Math.max(0,this.hooks-2-this.reties)+this.reties;
    return {v:clamp(1-Math.max(0,misses)*.2-this.counted*.09),
      note:'样本箱保住了，剩'+this.locks+'只箱扣',miss:this.reties?'挂稳就敲响船壳':'灯照着时先停桨'};
  }
  camera(Q){
    // 玩家修理时一律用公共机位。放桶、收锚和翻艇三段只在交接完成后推近。
    const d=this.diversion,g=this.snag,fall=this.fallT||0;
    const close=sm(13,2,this.anchorX-this.x);
    const reveal=d?sm(.08,.68,d.t)*(1-sm(2.1,2.76,d.t)):0;
    const taut=!this.dead&&g?.st==='hung'?sm(0,.29,g.t)*(1-sm(.78,1.07,g.t)):0;
    const tumble=this.dead?sm(.04,.68,fall)*(1-sm(3.22,4.14,fall)):0;
    const k=Math.max(reveal,taut,tumble);
    // 翻到竖直时为艇尾留出一整段高度。大灯朝下后跟着艇身下沉，锚仍在画中。
    const atX=tumble?6.8-.41*sm(.82,2.65,fall):reveal&&!d.late?6.62:5.30;
    const atY=tumble?.82-1.27*sm(1.54,3.51,fall):.24;
    const scale=Math.min(G.h*(tumble?.157+.037*sm(1.54,2.41,fall):.163),G.w/(reveal&&!d.late?13.2:10.84));
    return {at:[lerp(.64+close*.82,atX,k),lerp(.01,atY,k)],x:lerp(G.w*.473,G.w*.5,k),
      y:lerp(Q.y,G.h*.5,k),s:lerp(Q.s*(.936+.032*close),scale,k)};
  }
  paint(p){signals(p,this);}
  mini(g){sonar(g,this);}
}
