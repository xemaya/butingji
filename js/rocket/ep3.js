// 第三场《废舱分离》。检修臂、牵引绳和两次躲避共用四次侧推。
// 不改发动机通用坐标。本场所有操作都在货船接环的半剖舱里发生。
import { V, clamp, damp, TAU } from '../kit.js';
import { IW } from './tools.js';
import { shots } from '../chain.js';
import { Ep, A } from './ep.js';
import { repair } from './service.js';
import { CouplingBay, DECK, point, pivot } from './e3-bay.js';
import { FinalPin, ReadClaws, ReadGuide, TowHook } from './e3-work.js';
import { panel, overlays } from './e3-panel.js';

const WINCH=()=>point(-1.93,-.762,.82);
const SHOULDER=()=>point(-3.29,-.477,.87);
const ARM=()=>point(-2.52,.77,.89);
const PALM=()=>point(-.53,.96,.96);
const empty=G=>!G.cur&&!G.bit&&!G.endT&&!G.got&&!G.hud.grip.touch;
const scanView='claws';
const warm='沿虚线焊到头';

export class Ep3 extends Ep {
  constructor(G,id){
    super(G,id);
    Object.assign(this,{
      on:false,thrust:0,air:100,lowest:100,fuel:4,burn:0,burnKind:'',spent:0,
      stage:0,goal_:'检查接环',loaded:Math.floor(Math.random()*3),inspected:false,
      loose:[false,false,false],armTravel:0,bent:false,braced:false,lit:false,wired:true,
      offset:0,torque:1,drift:0,swing:0,drag:0,bleedArm:false,airLeak:false,
      reel:0,lineOn:false,hooked:false,tension:0,pinRise:0,alignment:1,
      incoming:false,warning:0,contacts:0,earlyPins:0,redline:0,
      separated:false,fouled:false,safe:false,work:0,stale:0,events:[],path:{},
      wait:4.98,more:'白点到绿格再拔销',tail:'六扇窗都亮着',hiss:0
    });
    this.width=this.hard?.53:.64;
    this.s.thrust=0;this.s.T=[.18,.22,.26];this.s.spd=[0,0];
    this.backdrop={sky:{horizon:.35,day:.45,earthRoll:.17,sunPos:[.11,.24],earthX:.74,elev:1}};
    this.bay=new CouplingBay(this);
    // 原加注口留在发射段。货船的应急口在右侧管架上，重开时公用 start 会重建。
    shots.start(point(3.66,.20,.28),2);
    this.bay.deck(0);
  }
  record(what){this.events.push({what,t:+this.t.toFixed(2),fuel:this.fuel,air:+this.air.toFixed(1),swing:+this.offset.toFixed(2),strikes:this.contacts});}
  change(stage,goal){this.stage=stage;this.goal_=goal;this.record('stage'+stage);}
  get gauge(){return {name:'舱压',v:Math.max(0,Math.round(this.air)),unit:'%',bar:clamp(this.air*.01),low:this.air<32||this.incoming};}
  get goal(){
    if(this.safe)return '货船脱险';
    if(this.incoming)return '避开废舱';
    if(this.on)return this.burnKind==='evade'?'推离废舱':this.request?'拉紧牵引绳':'关火稳住';
    if(this.request)return this.request==='reel'?'点火收绳':'点火拉紧';
    if(this.pin)return this.aligned?'向上拔销':'白点进绿格';
    return this.goal_;
  }
  get progress(){return this.safe?1:this.pm||0;}
  get mini(){return g=>panel(g,this);}
  get urge(){return !!(this.incoming||this.request||this.on);}
  // 检修时侧推阀有联锁。收绳时由绞盘解锁，废舱回摆时碰撞警报直接解锁。
  // 点着之后随时可以关火，关火这一帧也不能重复烧第二格。
  get locked(){return !this.on&&!this.incoming&&(!this.request||this.charged||this.weak);}
  get aligned(){return Math.abs(this.alignment)<=this.width&&!this.on;}
  act(){
    const emergency=this.incoming||this.on&&this.burn>1.39;
    const fire=this.incoming||!!this.request&&!this.on;
    const cut=this.on&&this.burn>=(this.burnKind==='evade'?.78:this.request?.95:.56);
    return {v:this.incoming?clamp(this.warning/2):clamp(this.burn/1.92),line:null,on:this.on,
      stuck:this.locked?'拉绳、闪避时才能点火。':'',
      want:fire||cut,command:fire||!cut&&this.on,now:emergency||!!this.request,even:false,
      advice:this.incoming?'快闪':cut?'够了':fire?'拉绳':'',busy:this.safe?'避开了':''};
  }
  still(f){return this.on&&!f.aid||f===this.pin&&!this.aligned&&!f.hd;}
  why(f){return f===this.pin&&!this.on?'等白点进绿格':'关火再修';}
  deny(f){return this.urge?'先'+(this.on?'关火':'点火'):'';}
  hide(f){return this.deny(f);}
  lost(f){return this.urge||this.G.cur&&f!==this.G.cur;}
  shown(f){return !this.urge&&(!this.G.cur||f===this.G.cur);}
  carded(f){return !this.urge&&!f.dead&&(!this.G.cur||this.G.cur===f);}
  miss(x,y){
    if(!this.urge)return false;
    this.point(x,y,this.incoming?'点火，闪开！':this.on?'点关火':'点火拉绳');return true;
  }
  flame(){return this.thrust;}
  // 只有玩家按下那一下才会推开飞船。预先点着火不会补算为躲避。
  press(on){
    if(this.G.over||this.end||this.safe||on===this.on||on&&this.locked)return false;
    if(on){
      if(this.fuel<=0){this.end='侧推没油了，货船没能躲开';return false;}
      this.on=true;this.burn=0;this.fuel--;this.spent++;this.s.flips++;
      this.burnKind=this.incoming?'evade':this.request;
      this.G.shake=3.6;A.ignite();this.G.hud.buzz([17,42,21]);
      this.record('fire-'+this.burnKind);
      if(this.incoming){
        this.incoming=false;this.avoided=true;
        this.record(this.lastSwing?'evade-final':'evade-side');
        this.drag=-Math.sign(this.offset||1)*.84;
        if(this.lastSwing)this.finish();
      }
    }else{
      this.on=false;this.s.flips++;A.cut();
      if(this.request&&this.request===this.burnKind){
        if(this.burn>=.80){this.charged=true;this.record('tension-ready');}
        else {this.weak=true;this.record('tension-short');}
      }
      this.burnKind='';this.burn=0;
    }
    return true;
  }
  finish(){
    // 剩下的气越多，六个人越安全。留一格燃料有少许奖励，但不把用绞盘的路线挡在 S 外。
    const breathing=clamp((this.air-23)/(this.hard?29:36));
    this.safe=true;
    this.score=clamp(.47+.49*breathing+.04*clamp(this.fuel)-.16*this.contacts
      -.063*this.earlyPins-.08*this.redline-(this.refilled?.095:0));
    this.tail=this.contacts?'补好撞伤，把货船救了回来':'废舱松开，站里六个人都平安';
    this.more=this.contacts?'废舱遮住舷窗就点火':this.redline?'把拉力停在绿格里':
      this.earlyPins?'白点对齐再拔销':this.refilled?'先拧紧检修臂上的油管':'早点堵漏，给站里多留些气';
    this.G.hud.pops.length=0;this.G.flash=.21;
    this.night=this.bay.orbit;this.bay.outside(0);
    this.G.ct=1;this.G.az=this.G.el=0;this.end='win';
  }
  strike(){
    this.incoming=false;this.contacts++;this.avoided=false;this.air-=18;
    this.G.jolt(1.24);this.G.flash=.46;A.burst();this.record('impact');
    this.G.fx.spark(point(.72,-.2,.82),29,3.6);this.G.hud.buzz([67,38,64]);
    if(this.contacts>=2)this.end='废舱又撞上来，接环断了';
  }
  release(){
    if(this.separated)return;
    this.loose[2]=true;this.separated=true;this.pin=null;this.drift=0;
    this.hookPosition=null;this.fouled=true;this.reel=0;
    this.G.jolt(.61);A.clang(.92);this.record('pin-out');
  }
  *settle(...parts){
    yield ()=>parts.every(f=>f.done)&&empty(this.G);
  }
  make(pos,label,ops,model,hints,opts={}){
    const f=repair(this,pos,label,ops,{model,hints,...opts});
    f.t=.55;
    return f;
  }
  *job(...args){const task=this.make(...args);yield* this.settle(task);}
  // 选择取决于先完成的实际动作。只看一眼、换工具或未完成时松手，都能改选。
  *choose(a,b){
    this.choice=[a,b];
    yield ()=>a.done||a.st>0||b.done||b.st>0;
    const first=a.done||a.st>0?a:b,other=first===a?b:a;
    other.dead=true;other.release();
    this.choice=null;
    yield* this.settle(first);
    return first===a;
  }
  *evade(final){
    const G=this.G;
    yield ()=>empty(G)&&G.ct>.92&&!this.on;
    this.lastSwing=final;this.warning=0;this.avoided=false;this.incoming=true;this.G.hud.pops.length=0;
    this.record(final?'incoming-final':'incoming-side');
    this.yell(final?'废舱回来了，快闪！':'它甩过来了，快躲！','panic',()=>!this.incoming);
    G.hud.buzz([38,55,27]);A.beep();this.ring(true);
    yield ()=>!this.incoming;
    this.ring(false);
    if(this.end)return;
    if(this.avoided){
      this.goal_='稳住船身';
      yield ()=>!this.on;
    }
    if(!this.avoided){
      this.goal_='修侧推阀';
      this.yell('擦了一下，阀门卡了！','panic');
      yield* this.job(point(-2.94,.42,.63),'侧推阀卡死','焊烤 扳松','pipe',['按住，烤松阀门','逆时针拧开']);
    }
    if(!final){
      this.goal_='重新托住它';this.braced=false;
      yield* this.job(PALM(),'托回废舱','抓拖','rail',['把托架拖回槽里']);
      this.braced=true;
    }
  }
  *tug(kind){
    // 绞盘多用一格，拉紧主绳再用一格。最后躲废舱的那格不能拿去拉绳。
    // 检修臂漏油太久，玩家仍可以亲手接通备用罐，不必等到最后才发现没油。
    const needed=kind==='reel'?3:2;
    if(this.fuel<needed){
      this.goal_='接通备用油罐';this.refilling=true;
      this.yell('接上备用罐，留油闪避！','alert',()=>!this.refilling||!!this.G.cur);
      yield* this.job(point(-2.67,-.79,.85),'备用罐没接','扳松 气打','pipe',
        ['逆时针开阀','推入一格油'],{art:'hose'});
      this.fuel++;this.refilled=true;this.refilling=false;
      this.record('reserve-filled');A.seat();this.G.hud.buzz(22);
    }
    this.request=kind;this.weak=this.charged=false;
    this.yell(kind==='reel'?'点一下火，让绞盘吃上力！':'点火！把牵引绳拉紧！','alert',this.flip());
    yield ()=>this.charged||this.weak;
    this.request=null;
    if(this.weak){
      this.goal_='补回拉力';this.yell('松早了，给绞盘补口气！','alert');
      yield* this.job(WINCH(),'绳子还松着','气打 扳拧','wheel',['向左上推，给绞盘加压','拧紧止退螺母']);
    }
    this.tension=.91;this.reel=1;this.G.shake=3;A.clang(.79);
  }
  *flow(){
    const G=this.G;
    this.change(1,'修检修臂');
    this.yell('屏上说开了，三只爪还咬着！','alert');
    const elbow=this.make(point(-2.52,.46,.82),'臂肘冻住','焊烤 气打','wheel',['按住，烤化关节的冰','向左上推，伸直检修臂']);
    this.ice=this.make(point(.82,.19,1.14),'碎冰挡路','气吸','pump',['向右下拉，吸走碎冰'],{pr:8});
    yield* this.settle(elbow);
    this.extended=true;
    const head=this.make(point(-1.35,.66,1.02),'夹具松了','抓装 扳拧','socket',['推回夹座','顺时针锁紧']);
    yield* this.settle(head,this.ice);
    this.goal_='照亮爪根';
    yield* this.job(point(-1.04,.748,1.06),'臂灯碎了','抓拔 抓装 焊焊','cable',['拔下坏灯','装上灯座','沿线接回电源']);
    this.lit=true;A.clink();

    this.change(2,'找受力的锁');
    this.inspect=this.add(new ReadClaws(this));
    this.say('拿探针沿着三只爪扫。','alert',()=>!this.inspect.blind);
    yield* this.settle(this.inspect);
    this.goal_='垫住受力点';this.yell(['左爪','右爪','主爪'][this.loaded]+'在抖！垫住它。','alert');
    yield* this.job(pivot(this.loaded),'支脚吃力','抓装 气打','socket',['拖进圆圈垫好支脚','往左上推，顶住爪座']);
    this.jacked=true;this.goal_='托住废舱';
    yield* this.job(point(-.56,.89,1.066),'托架没卡稳','抓拖 扳拧','rail',['推到废舱底下','拧紧支点']);
    this.braced=true;this.record('braced');
    this.goal_='先松哪边';
    const left=this.make(pivot(0),'左爪卡销','冻 扳敲 抓拔','bolt',['来回喷，冻脆销套','敲碎销套','夹走弹簧销']);
    const right=this.make(pivot(1),'右爪焊死','焊切 抓拔','rail',['沿线切开','夹开右爪']);
    const firstLeft=yield* this.choose(left,right);
    this.path.first=firstLeft?'left':'right';this.loose[firstLeft?0:1]=true;
    this.direction=firstLeft?1:-1;
    this.record(firstLeft?'left-first':'right-first');this.braced=false;G.jolt(.47);A.clang(.96);
    yield* this.evade(false);
    if(firstLeft){
      this.change(2,'接回臂灯');this.bleedArm=true;this.wired=false;
      this.oilTime=13;this.yell('先拧紧油管，别漏光了！','panic',()=>!this.bleedArm);
      const pipe=this.make(ARM(),'臂上漏油','扳拧 气打','pipe',['拧回接头','往左上推，补油'],{pr:15,onDone:()=>{this.bleedArm=false;}});
      const signal=this.make(point(2.02,.77,.712),'锁灯全灭','抓拖 焊焊','cable',['把断线对齐',warm],{onDone:()=>{this.wired=true;}});
      yield* this.settle(pipe,signal);
      this.goal_='松右爪';
      yield* this.job(pivot(1),'右爪压死','抓装 焊切 抓拔','rail',['把垫片塞到爪下','沿着缝切开','向右拔出卡销']);
      this.loose[1]=true;
    }else{
      this.change(2,'补好外管');this.airLeak=true;this.yell('左边甩过头了，站里在漏气！','panic');
      yield* this.job(point(3.14,-.416,.63),'外管扯裂','冻 焊焊','pipe',['先冻住漏口',warm],{onDone:()=>{this.airLeak=false;}});
      yield* this.job(point(2.59,-.638,.573),'管口结冰','扳敲 气打','pipe',['敲掉冰壳','向左上推，封住接口']);
      this.goal_='松左爪';
      yield* this.job(pivot(0),'左销弯了','焊烤 抓拔','bolt',['按住，烤红弯销','夹住，往外拔']);
      this.loose[0]=true;
    }
    this.direction=0;this.record('sides-free');A.clang(.88);

    this.change(3,'给站里补气');this.leaking=true;
    const boost=this.make(point(3.56,.293,.32),'补气阀松了','扳拧 气打','pump',['拧紧补气阀','向左上推，补气'],{onDone:()=>{this.air=Math.min(100,this.air+10);this.leaking=false;}});
    const harness=this.make(pivot(2),'电缆缠爪','焊切 抓拔 焊焊','cable',['切掉缠住的线','把线拔出来','接回电缆'],{pr:10});
    yield* this.settle(boost,harness);
    this.goal_='扶正太阳板';
    this.yell('太阳板要刮破舷窗了！','panic');
    yield* this.job(point(2.85,.69,.725),'铰链断了','扳松 抓拔 抓装','socket',['逆时针松开销帽','拔掉断轴','推入备用轴']);
    this.hinged=true;
    yield* this.job(point(1.72,.984,.56),'支架撞弯','焊烤 扳敲 冻','rail',['按住，烤软支架','敲直支架','来回喷，让它定型']);
    this.panelClear=true;

    this.change(4,'打开主爪');
    yield* this.job(pivot(2),'铆钉顶住了','扳敲 抓拖','panel',['把铆钉敲出来','推走外罩']);
    this.coverOff=true;
    this.goal_='硬拉或放绳';
    this.yell('放绳得多烧一次油。','alert',()=>!!G.cur);
    const arm=this.make(point(-.69,.698,1.048),'用臂硬拉','抓拖','rail',['抓住废舱往左带'],{off:V(.57,-.14,0)});
    const reel=this.make(WINCH(),'放牵引绳','焊烤 扳松','wheel',['按住，烤化绞盘上的冰','逆时针松闸']);
    const pull=yield* this.choose(arm,reel);
    this.path.pull=pull?'arm':'line';this.record(pull?'arm-first':'winch-first');
    if(pull){
      this.bent=true;G.jolt(.69);A.buckle(.87);
      this.yell('劲儿太大，臂弯了！','panic');
      this.goal_='修直检修臂';
      yield* this.job(ARM(),'检修臂弯了','焊烤 扳敲 冻','rail',['烤软弯折处','敲直连杆','来回喷凉']);
      this.bent=false;
      yield* this.job(SHOULDER(),'臂座松动','扳拧','bolt',['顺时针锁住臂座']);
    }else{
      yield* this.settle(reel);yield* this.tug('reel');
      this.goal_='给绞盘降温';
      yield* this.job(WINCH(),'绞盘打滑','冻 扳拧','wheel',['来回喷凉轮面','顺时针拧紧']);
    }
    this.goal_='拖钩挂主爪';
    this.hook=this.add(new TowHook(this));yield* this.settle(this.hook);
    this.goal_='查牵引绳';this.blocked=Math.floor(Math.random()*3);
    this.guideScan=this.add(new ReadGuide(this));
    this.yell('绳子卡住了！哪只轮没转？','alert',()=>this.guideScan.done);
    yield* this.settle(this.guideScan);
    yield* this.job(point(-1.45+.72*this.blocked,-.81,.883),'导轮不转','扳松 气打','wheel',['逆时针松半圈','往左上推，打油']);
    this.goal_='清掉焊渣';
    yield* this.job(pivot(2,.92),'焊渣堵住了','气吸 焊切','socket',['向右下拉，吸浮渣','沿线切开硬块']);

    this.change(5,'拉紧牵引绳');yield* this.tug('tug');
    this.goal_='修好牵引绳';G.jolt(.44);A.burst();
    this.yell('两股绳磨断了，底座也裂了！','panic');
    const base=this.make(point(-2.57,-.57,.85),'钩座裂开','抓拖 焊焊 冻','panel',['把底座合拢',warm,'来回喷，冷却焊缝']);
    const strand=this.make(point(-.42,-.834,.859),'绳子磨断','气打 冻','cable',['往左上推，打胶','来回喷，冻硬胶层']);
    yield* this.settle(base,strand);
    this.goal_='堵住回气管';this.venting=true;
    yield* this.job(point(3.41,-.483,.641),'回气管破了','气吸 焊焊 冻','pipe',['抽走泄出的冷气',warm,'来回喷凉焊口']);
    this.venting=false;this.goal_='拔保险销';
    yield* this.job(point(.983,-.936,.81),'保险销卡死','焊烤 抓拔','bolt',['按住，烧红销套','拔出保险销']);

    this.change(6,'还差半圈');
    yield* this.job(pivot(2,.839),'松开止退环',[{k:IW,m:'turn',dir:-1,n:.5,h:'逆时针松半圈'}],'bolt');
    this.goal_='拔主销';this.alignTime=0;
    this.pin=this.add(new FinalPin(this));this.record('pin-ready');
    this.yell('白点进绿格，就拔销！','alert',()=>this.separated);
    const pin=this.pin;yield* this.settle(pin);
    this.goal_='收回检修臂';this.yell('绳头缠住检修臂了！','panic');
    yield* this.job(point(-2.22,.363,.815),'绳头缠臂','冻 扳敲','cable',['冻脆缠绳','敲断绳头']);
    this.fouled=false;
    yield* this.job(ARM(),'检修臂卡了','扳松 抓拖','wheel',['逆时针松开关节','往回收臂']);
    this.folded=true;this.braced=false;
    while(!this.safe&&!this.end)yield* this.evade(true);
  }
  step(dt,wall){
    if(this.safe||this.end)return;
    const G=this.G;
    if(this.on){
      this.burn+=dt;
      if(this.request){
        this.tension=clamp(this.burn/1.16);this.reel=clamp(this.burn/1.24);
        if(this.burn>1.91&&!this.overheat){this.overheat=true;this.redline++;this.air-=6;G.jolt(.37);}
      }
      if(this.burn>3.8){this.end='侧推烧得太久，油管爆了';return;}
    }else this.overheat=false;
    this.thrust=damp(this.thrust,this.on?1:0,6,wall);
    const flex=this.bent||this.bleedArm;
    this.torque=damp(this.torque,this.separated?.59:this.braced?flex?.62:.28:.96,1.95,dt);
    this.swing+=dt*(this.braced?.86:1.39);
    this.drag=damp(this.drag,0,1.29,dt);
    this.offset=damp(this.offset,(this.direction||0)*.64+this.drag+.48*Math.sin(this.swing)*this.torque,2.2,dt);
    if(this.bleedArm&&this.oilTime>0){
      this.oilTime=Math.max(0,this.oilTime-dt);
      if(this.oilTime===0){
        this.fuel=Math.max(0,this.fuel-1);
        this.yell('漏掉了整整一格油！','panic');this.record('lost-fuel');
        G.jolt(.36);
      }
    }
    const goal=this.folded?0:this.braced?1:this.extended?.47:0;
    this.armTravel=damp(this.armTravel,goal,4.1,dt);
    if(this.lineOn&&!this.on&&!this.separated)this.tension=damp(this.tension,.58+.15*Math.sin(this.swing),2.16,dt);
    if(this.pin){
      this.alignTime+=dt;
      this.alignment=Math.cos(this.alignTime*TAU/(this.hard?3.77:4.53));
      this.tension=.53+this.alignment*.32;
    }
    if(this.separated)this.drift+=dt;
    if(this.incoming){
      this.warning+=dt;
      if(this.warning>1.11&&!this.urgentTone){this.urgentTone=true;A.beep();G.hud.buzz([31,35,31]);}
      if(this.warning>=2)this.strike();
    }else{
      this.warning=Math.max(0,this.warning-wall*2.3);this.urgentTone=false;
    }
    const pending=G.open_(),progress=pending.reduce((a,f)=>a+f.st+(f.p||0),0);
    const measure=G.qs.length*7+progress+this.spent;
    if(Math.abs(measure-this.work)>.06){this.stale=0;this.work=measure;}else this.stale+=dt;
    if(this.stale>13&&!this.nag){this.nag=true;this.yell('还在往下掉，快动手！','panic',()=>this.stale<2);}
    else if(this.stale<2)this.nag=false;
    const loss=(this.hard?.204:.171)+.045*pending.length+(this.airLeak?.97:0)+(this.leaking?.76:0)+(this.bleedArm?.27:0)+(this.venting?.51:0)
      +(this.stale>13?(this.stale-13)*.295:0);
    this.air=Math.max(0,this.air-dt*loss);this.lowest=Math.min(this.lowest,this.air);
    if(this.air<=0){this.end='站里漏光了气，六个人还没脱险';return;}
    this.hiss=this.airLeak||this.leaking||this.venting?.67:.04;
    const fraction=pending.reduce((sum,f)=>sum+(f.st+(f.p||0))/Math.max(1,f.steps.length),0);
    const total=this.path.pull==='line'?31:32;
    this.pm=Math.max(this.pm||0,.975*clamp((G.qs.length+fraction)/total));
    this.s.fuel=this.fuel;this.s.still=Math.max(0,this.s.still-wall);this.s.thrust=this.thrust;
    this.s.spd[0]=this.s.spd[1]=this.thrust;
    this.s.T[1]=.31+.38*this.thrust;
  }
  eye(v){
    if(this.night)return this.night.eye(this.G.hud);
    const G=this.G,H=G.hud,h=G.h,w=G.w,B=H.box;
    if(!B)return null;
    const top=B.solid[1].b,bottom=B.solid[3].t;
    if(v==='guideRoll')return {look:[-.73,DECK-.81,.72],x:w*.5,y:top+(bottom-top)*.35,s:Math.min(164,(bottom-top)*.77),n:[0,.04,1]};
    if(v===scanView)return {look:[.796,DECK-.49,.66],x:w*.5,y:top+(bottom-top)*.34,s:Math.min(w*.132,(bottom-top)*.36),n:[0,.04,1]};
    const scale=Math.min((bottom-top-42)/1.92,w*.069);
    return {look:[-.036,DECK-.02,.13],s:Math.max(22,scale),x:w*.5,y:(top+bottom)*.5+3,n:[.086,.124,1]};
  }
  draw(p){overlays(p,this);}
  frame(dt){if(!this.night)this.bay.deck(dt);}
  flows(dt){
    if((this.airLeak||this.leaking||this.venting)&&Math.random()<dt*14){
      this.G.fx.steam(point(3.31,-.35,.41),1,{vx:.55,vy:.43,s0:.05,s1:.48,a:.25,life:.57});
    }
  }
  after(dt,t){if(this.safe)this.bay.outside(t);}
}
