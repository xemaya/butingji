// 02-4 紧急上浮。两名幸存者已经上船，证物箱挂在前臂。
// 推进把水挤出去，封死的舱里气体却会膨胀。悬停时平压，灯和泵仍然耗电。
import { V, TAU, clamp, lerp, damp, rnd, sm } from '../kit.js';
import { S as A } from './audio.js';
import L from './layout.js';
import { ELEC, GAS, MOTOR, PUMP, CREW } from './sim.js';
import { G, COMPS, CORE, NAME, P, wall } from './game.js';
import { Core, Can, Wall, Foam, Fuse, Keep, Loose, Cut, Grab } from './faults.js';
import { Fault } from '../chain.js';
import { IW, XR, GR, TO, LN, PU } from './tools.js';
import { backMark, sign, toFix } from './story.js';
import { Voyage, MW, MH, LINE_, STOP_, ROCK_, WARN_, label } from './road.js';
import { Crate, Surface, VentPipe, cable, hook } from './sea.js';
import { repair } from './repair.js';
import { Ascent, LIMIT, GRACE, MASS } from './e4-rise.js';
import { Evidence } from './e4-view.js';

const DEEP=MASS, LIGHT=75, HOOK=215;
const OUT=[100,45,225,300], ALT=[false,true,false,true];
const PULL=.86, WEAK=.42, HOT=.65;
const LAMP=[.24,.18,.36,.29,0,.45];
const still=()=> !G.cur && !G.hud.grip.touch && !G.rv;
const ARM = V(6.10, -1.52, .72), hot = v => `rgb(255,${Math.round(lerp(225, 60, clamp(v)))},${Math.round(lerp(77, 40, clamp(v)))})`;
const lerpc = h => { const k = clamp(1 - h / 520); return `rgb(${Math.round(lerp(14, 70, k * k))},${Math.round(lerp(44, 168, k))},${Math.round(lerp(58, 184, k))})`; };
const RIM = OUT.map((o, k) => { const a = o * Math.PI / 180, c = L.comps[k], r = c.r + .04; return { p: V(c.c[0] + Math.cos(a) * r, c.c[1] + Math.sin(a) * r, .64), n: V(Math.cos(a), Math.sin(a), .06) }; });

// 载人球没有能拧的接头：气压枪接上，往回拉活塞，把胀起来的气抽走
class Puff extends Fault {
  constructor(e) { super({ k: CREW, label: '载人球鼓了', cause: '外面压力掉得快', w: 1, pos: P(CREW, -.86, -.66, wall(CREW, -.86, -.66) + .16), steps: [{ k: PU, m: 'pump', dir: 1, oil: 'new', h: '往回拉，抽气' }] }); this.e = e; } fx() { }
  get pri() { return 20 + 60 * G.sim.up.gas[CREW]; } get keep() { return false; }
  on(d) { const g = G.sim.up.gas; if (d > 0) g[CREW] = Math.max(0, g[CREW] - PULL * d * (1 - WEAK * G.sim.push)); } gone() { if (G.state === 'play' && !G.over) { this.e.puff = null; this.e.puffed = 1; } }
}
// 末段推进舱：接头撞歪了拧不动，拿液氮把里头的气冻小。船不会变轻，可是一下就好，推着也能干
class Chill extends Fault {
  constructor(k) { super({ k, label: NAME[k] + '也鼓了', cause: '接头撞歪，拧不动', w: 1.2, pos: P(k, .34, -.10, wall(k, .34, -.10) + .16), steps: [{ k: LN, m: 'paint', v: .62, h: '涂满，把气冻小' }] }); this.g0 = 0; } fx() { }
  get pri() { return 30 + 60 * G.sim.up.gas[this.k]; } on() { const g = G.sim.up.gas; this.g0 ||= g[this.k]; g[this.k] = Math.min(g[this.k], this.g0 * (1 - .9 * this.p)); } gone() { if (G.state !== 'play' || G.over || G.sim.up.broken[this.k]) return; const u = G.sim.up; u.gas[this.k] = .04; u.slow[this.k] = .3; A.ice(); G.fx.smoke(this.hole(), 10, .3, { s0: .3, s1: 1.4, a: .35, vy: .3 }); }
}
// 第二回再鼓，换个一劳永逸的办法：抓钳把泄气管拖过来扣上，以后它自己往外放。推进时水流冲着管子，扣不上，得停稳
class Tap extends Fault {
  constructor(e) { super({ k: -1, label: '载人球又鼓了', cause: '没接泄气管', w: 1.2, pos: e.pipe.rest.clone(), steps: [{ k: GR, m: 'pull', d: 100, way: .36, get h() { return G.sim.push > .35 ? '悬停，才扣得上' : '往右拖，扣上泄气管'; } }] }); this.e = e; } fx() { }
  get pri() { return 20 + 60 * G.sim.up.gas[CREW]; } get keep() { return false; } get free() { return G.sim.push < .35; }
  put(p) { this.e.pipe.put(p); } gone() { if (G.state !== 'play' || G.over) return; this.e.puff = null; this.e.pipe.put(null, true); A.clink(); }
}

export class Rise extends Voyage {
  constructor() {
    super({id:'e4',goal:'上浮阀卡住了'});
    this.cine=true;
    this.drive=new Ascent(this,G.sim);
    Object.assign(this,{
      phase:0,arm:0,lift_:0,view_:0,out:0,pops:0,present:0,release:0,
      raised:false,boot:0,ironA:0,ironB:0,duo:0,blindT:0,
      ballast:null,darkWing:null,first:null,quietCards:false,frame_:0,
      gate:true,order:[],history:[],completed:0,
    });
    this.box=new Crate(this.root,ARM,false);
    this.sky=new Surface(this.root);
    this.pipe=new VentPipe(this.root);
    this.cable=cable(this.root);this.claw=hook(this.root);
    this.outlets=new Map();this.viewFx=new Evidence(this);
    this.gauge={v:MASS,name:'离压扁',unit:'米',bar:1,low:false};
  }
  get up(){return G.sim.up;}
  get afloat(){return this.out>0;}
  get power_(){return this.drive.amps;}
  get meter(){return {record:Math.ceil(this.power_*100),recordMeter:'电量',recordUnit:'%'};}
  get day(){const u=this.up;return !u?.h ? this.out?1:undefined:.05+.42*clamp(1-u.h/u.start)+.46*sm(140,0,u.h);}
  get tie(){return !!this.choice && !this.choice.chosen;}
  get vent(){return !!this.up && !this.out && this.up.gas[CREW]>=HOT;}
  get sealed(){return !this.door?.done;}
  ironStep(i){
    const t=i<3?this.ironA:this.ironB;
    return clamp(t*1.32-(i%3)*.15);
  }
  unlit(k){
    if(this.out)return false;
    if(!this.phase)return k!==CREW && this.boot>.65+(k%5)*.48;
    return k===this.darkWing || this.power_<=LAMP[k] ||
      k===ELEC && !!this.wire && !this.wire.done ||
      k===ELEC && !!this.blackWire && !this.blackWire.done ||
      k===ELEC && !!this.fuse && !this.fuse.done;
  }
  stepSim(dt,e){this.drive.step(dt,e);}
  switched(on){
    // 物证和抛载镜头会暂时收起左手。不能把这种停桨当成玩家在急切换。
    if(this.cine || G.rv || this.out){this.swap=-10;return;}
    if(!on)return;
    this.drive.startMotor();
    if(!this.up && !this.stuck_){
      this.stuck_=true;A.slip();A.clink();G.jolt(6);
      this.shout('推不动！黄盖里有什么卡住了。','alert',()=>this.core&&!this.core.st);
    }
  }
  reach(){return this.drive.reach();}
  act(){
    if(this.cine||this.out)return null;
    const s=G.sim,high=this.drive.high;
    const stop=this.needStop,go=this.needPush;
    let advice='';
    if(s.on&&stop)advice=this.needAnchor?'水流太急':'舱壁发紧';
    if(!s.on&&go)advice=this.up?'能上浮':'顶住船';
    return {v:this.up?high.v:clamp(1-s.d/MASS),line:null,on:s.on,want:false,advice};
  }
  get needAnchor(){return !!this.tapPipe && !this.tapPipe.done && !this.tapPipe.st;}
  get needStop(){
    const tight=this.frost && !this.frost.done && this.power_<.24;
    return this.needAnchor || this.drive.high.v>(tight?.79:.64);
  }
  get needPush(){
    if(!this.up)return G.sim.d<MASS*.88;
    return !this.needAnchor && this.drive.high.v<.30 && !this.cutActive;
  }
  get cutActive(){return !!this.cut&&!this.cut.done;}
  reveal(){this.cine=true;this.shout('有人往阀里塞了颗钢球！','alert');}
  later(f){return !!f.later && G.cur!==f && f.later();}
  mute(f){
    // 断电舱里先让玩家循着抖动的螺丝找。暗中也点得中，过一会儿再补标准圈。
    return this.later(f) || this.darkJoint(f) && !G.hard && !f.touched && G.cur!==f && f.t<1.85;
  }
  darkJoint(f){
    if(!f?.node || f.done || f.k!==this.darkWing || this.tie)return false;
    const c=COMPS[f.k];
    return Math.hypot(f.pos.x-c.c[0],f.pos.y-c.c[1])<c.r+.1;
  }
  service(k,name,ops,pos,model,hints,opts={}){
    return repair(this,k,name,ops,{pos,model,hints,pri:24,...opts});
  }
  // 只在真的按对手势之后分路，点亮、看近景和换工具不算作选择。
  *pick(kind,optionList,tag){
    const q=this.choice={kind,items:optionList,chosen:null};
    this.goal=tag;
    this.quietCards=true;
    G.hud.flash([].concat(q.items[0].f.need())[0],'ask');
    yield ()=>q.items.some(o=>o.f.done || o.f.st>0);
    const a=q.chosen=q.items.find(o=>o.f.done||o.f.st>0);
    this.order.push(a.id);
    for(const o of q.items)if(o!==a){
      // 双舱的后果在原处继续。接头没有修好，也不为它计分。
      o.f.done=o.f.dead=true;
      o.f.release?.();
    }
    this.quietCards=false;this.choice=null;
    yield* this.finish(a.f);
    return a;
  }
  *finish(f){
    this.task=f;
    yield ()=>f.done;
    this.completed++;
    this.history.push([this.phase,f.label,Math.round(this.drive.time*10)/10,Math.round(this.power_*100)]);
    yield still;
    if(this.breachAt!=null && !this.patch){
      const k=this.breachAt;
      this.goal='堵住新裂口';
      this.patch=this.service(k,NAME[k]+'裂口','气打 冻',P(k,.32,.18,.78),'panel',
        ['打胶堵住破口','把胶冻硬']);
      this.shout('只剩这块补板了，别再让它裂！','panic',toFix(this.patch));
      yield ()=>this.patch.done;
      this.completed++;this.up.broken[k]=0;this.releaseAir(k);
      this.shout('堵上了！再裂可就没板了。','alert');
      yield still;
    }
    this.task=null;
  }
  warnBurst(k){
    A.crackle();G.jolt(6);G.hud.buzz([24,36,24]);
    this.shout(NAME[k]+'快裂了，先悬停！','panic',()=>!!this.drive.alarm[k]&&G.sim.on);
  }
  burst(k){
    const c=COMPS[k],p=V(...c.c,.51);
    G.fx.shards(p,22);G.jolt(12);A.bang(1);G.flash=.24;
    this.pops++;this.breachAt=k;this.up.broken[k]=1;
    this.shout(NAME[k]+'裂了，先把气放掉！','panic',()=>this.pops===1&&!this.patch);
  }
  loosen(k){
    const f=G.add(new Loose(k,ALT[k],{label:NAME[k]+'鼓了',cause:'舱里的气在膨胀',pri:35}));
    f.gone=()=>{if(f.done && G.state==='play')this.releaseAir(k);};
    return f;
  }
  releaseAir(k){
    this.drive.release(k);
    if(k!==CREW && !this.outlets.has(k)){
      const leak=G.add(new Keep(k,ALT[k],{q0:.07,cause:'松开的放气口'}));
      leak.later=()=>true;this.outlets.set(k,leak);
    }
    A.release();
  }
  jet(f){
    const u=this.up;if(!u || !(f instanceof Keep))return null;
    if(this.out>3 || G.sim.lv[f.k]<.026)return [];
    const r=RIM[f.k],lv=G.sim.lv[f.k];
    return [{p:r.p,n:r.n,q:Math.min(1.5,.65+1.2*lv),len:.12,out:.31+.15*lv}];
  }
  judge(){
    if(this.cine||this.out)return false;
    if(!this.up&&G.sim.d<=0)return this.lose('crush','船被压扁了','先推进顶住船。拿探针找出卡住的钢球，冻小了再夹。');
    if(this.pops>1)return this.lose('burst','第二个舱也裂了','黄弧快满时悬停。看到舱壁震，三秒内把气放掉。');
    if(this.power_<=0)return this.lose('bat','电耗光了，没能浮上去',
      G.sim.choke>.45?'别来回点。桨在空转，起一次还要多耗一截电。':
      this.cutActive?'缆绳拽住了箱子，横着割断它再往上走。':
      this.up?'悬停也费电。黄弧退下去就推进，别等灯全灭。':'推进顶住船，查出钢球后尽快松开滑轨。');
    return false;
  }
  mark(){
    const n=Math.ceil(this.power_*100);
    // 完好的船舱本身就有分。推进电量留到约六分之一时，精准处理的两条压载路线都够 S。
    const reserve=clamp(this.power_/(G.hard ? .19 : .26));
    return {v:clamp(.28+.72*reserve-.31*this.pops),note:this.pops?'补过一次破舱，剩 '+n+'% 电':'船舱都保住了，剩 '+n+'% 电',
      miss:this.pops?'黄弧快满前先悬停':this.spun!=null?'桨空转过，等水稳了再推':'黄弧退下去就推进，省点电'};
  }

  *run(){
    const s=G.sim;
    [.20,.19,.26,.23,.05].forEach((v,k)=>s.lv[k]=v);
    if(!this.old){
      yield .43;G.say('“救援艇已沉没。让我们向遇难者……”','calm');
      yield 2.7;
      G.hud.call([{who:'partner',text:this.scene.opening,mood:'alert'}],()=>{});
      yield .1;yield ()=>!G.hud.calling;yield .66;
    }else yield .45;
    this.seen();
    yield* this.bottom();
    yield* this.bubbles();
    yield* this.survivors();
    yield* this.outage();
    yield* this.chase();
    yield* this.sprint();
    yield* this.breach();
  }

  *bottom(){
    this.phase=1;
    const c=this.core=G.add(new Core());
    c.label='先点 X 光探针';
    A.alarm();this.shout('四只阀里，有一只推不动！','alert',()=>!c.st&&G.tool!==XR);
    yield* this.finish(c);
    yield ()=>!G.rv;this.cine=false;
    this.goal='打通主阀';
    const seat=this.service(ELEC,'阀芯还卡着','扳敲',CORE.clone().add(V(0,-.10,.21)),'bolt',['对准阀芯，敲三下']);
    yield* this.finish(seat);
    G.tween(G.m,'open',0,.43);G.black=false;A.lamp?.(true);
    this.goal='松开船底压载铁';
    const rail=this.service(PUMP,'滑轨锈死了','焊烤 扳敲',V(-1.55,-2.14,.83),'rail',['按住烤红锈口','敲松滑轨']);
    this.shout('铁块还在！底下的轨道锈死了。','alert',toFix(rail));
    yield* this.finish(rail);
    G.tween(this,'ironA',1,.82);G.jolt(7);A.buckle();A.release();
    const drop=this.service(MOTOR,'割钩全抛','气打 焊切',V(-3.28,-2.07,.73),'rail',['往挂钩里打油','割断挂钩']);
    const brake=this.service(PUMP,'刹住留半','气打 扳拧',V(-.27,-2.06,.73),'wheel',['给绞盘打油','拧紧刹车']);
    this.shout('全抛快，留一半稳。你定！','alert',()=>this.tie);
    const result=yield* this.pick('weight',[{f:drop,id:'drop',tag:'全抛 · 快'},{f:brake,id:'brake',tag:'留半 · 稳'}],'先润滑一边');
    this.ballast=result.id;
    if(this.ballast==='drop')G.tween(this,'ironB',1,.94);
    this.cine=true;A.release();G.jolt(13);G.rise=true;G.black=false;this.drive.start();
    this.goal='离开沟底';
    this.shout(this.ballast==='drop'?'全抛了！留神，舱壁会鼓！':'绞盘咬住了！带半块铁往上走。','alert');
    yield .92;this.cine=false;
  }
  *bubbles(){
    this.phase=2;
    this.goal='给泵舱放气';
    this.drive.charge(PUMP,.34,.139);
    const valve=this.loosen(PUMP);
    this.shout('水压小了，舱里的气往外顶！反着拧。','panic',toFix(valve));
    yield* this.finish(valve);
    this.drive.charge(MOTOR,.29,.123);
    this.goal='放开推进舱的气';
    const motor=this.service(MOTOR,'气阀锈死','焊烤 扳松',P(MOTOR,.23,-.30,.72),'wheel',['按住烤热阀座','逆时针拧松']);
    this.shout('拧不动？先把铁锈烤松！','alert',toFix(motor));
    yield* this.finish(motor);
    this.releaseAir(MOTOR);
    this.goal='找浸水的浮力块';
    const foam=this.foam=G.add(new Foam());
    this.shout('船歪了！照照顶上的浮力块。','alert',()=>!foam.st);
    yield* this.finish(foam);
    this.goal='留住浮力';
    this.scar=this.service(GAS,'封住切口','焊焊 冻',foam.pos.clone().add(V(0,0,.78)),'panel',['把切口焊住','喷满整条热缝']);
    yield* this.finish(this.scar);
    if(this.ballast==='drop'){
      this.drive.charge(CREW,.23,.092);
      this.goal='正过窗框';
      this.frame=this.service(CREW,'窗框歪了','焊烤 扳敲 冻',P(CREW,.13,.85,.82),'rail',['把窗框烤软','趁热敲正','冷却定形']);
      this.shout('冲太快，窗框都挤弯了！','panic',toFix(this.frame));
      yield* this.finish(this.frame);
      this.releaseAir(CREW);
    }else{
      this.shoe=this.service(PUMP,'刹车片发红','冻 气打',V(-.27,-2.06,.73),'wheel',['来回喷凉刹车片','给绞盘补油']);
      this.shout('铁还在往外滑，刹车快烧了！','alert',toFix(this.shoe));
      yield* this.finish(this.shoe);
    }
  }
  *survivors(){
    this.phase=3;this.goal='看看一号舱';
    this.mist=this.service(CREW,'雾挡住了','气吸',P(CREW,-.44,.13,.68),'pump',['往回拉，吸掉白雾']);
    this.shout('一号的灯暗了！我看不见他了。','panic',toFix(this.mist));
    yield* this.finish(this.mist);
    this.goal='给他们换口气';
    this.can=G.add(new Can());
    this.shout('吸收罐满了，快换一个！','alert',toFix(this.can));
    yield* this.finish(this.can);
    A.seat();this.viewFx.pods[0].kick(.87);G.fx.pop(this.viewFx.podPoint(0),.48,[1,2,1]);
    this.goal='找漏气的地方';
    this.airLeak=G.add(new Wall());
    this.shout('还有气泡！内壁也在漏。','alert',()=>!this.airLeak.st);
    yield* this.finish(this.airLeak);
    this.goal='让风扇转起来';
    this.fan=this.service(CREW,'风扇进水','气吸 气打 扳拧',P(CREW,.15,.81,.72),'wheel',['吸出水滴','往轴里打油','拧紧轴帽']);
    yield* this.finish(this.fan);
    this.shout('听见了！两个人都在。','joy');
  }
  *outage(){
    this.phase=4;this.goal='断一边的灯';
    const a=this.service(ELEC,'拔掉左舱灯','抓拔',P(ELEC,-.42,.10,.75),'cable',['拔掉配电舱的插头']);
    const b=this.service(GAS,'拔掉右舱灯','抓拔',P(GAS,.50,.12,.75),'cable',['拔掉气舱的插头']);
    this.shout(this.ballast==='brake'?'绞盘太费电，得关一盏灯！':'省点电，留一盏灯就够！','panic',()=>this.tie);
    const power=yield* this.pick('power',[{f:a,id:'left',tag:'断左灯'},{f:b,id:'right',tag:'断右灯'}],'关哪边的灯');
    this.darkWing=power.f.k;G.boat.fk[this.darkWing]=.66;A.blackout();
    this.goal='接回主灯';
    if(this.ballast==='drop'){
      // 冲过水压层时进了水。保险盒可以先拔或先抽，水没吸干不能插新件。
      this.fuse=G.add(new Fuse());this.fuse.label='保险盒进水';
      this.shout('冲得太急，保险盒也泡了水！','alert',toFix(this.fuse));
      yield* this.finish(this.fuse);
    }
    this.wire=this.service(ELEC,'主灯线发烫','冻 扳拧',P(ELEC,.33,-.25,.76),'cable',['来回喷凉接头','拧紧接线柱'],{art:'coupler'});
    this.shout(this.darkWing===ELEC?'左舱那束线，接头烫得发红！':'主灯忽明忽暗，接头都烫红了！','alert',toFix(this.wire));
    yield* this.finish(this.wire);A.lamp?.(true);
    this.goal='先救哪一舱';
    this.drive.charge(ELEC,.53,.095);this.drive.charge(GAS,.29,.085);
    const e=this.loosen(ELEC),g=this.loosen(GAS);
    this.shout(this.darkWing===ELEC?'左灯断了，右边挨着人！':'左边管灯，右边挨着人！','panic',()=>this.tie);
    this.duo=1;
    const choice=yield* this.pick('pressure',[{f:e,id:'electric',tag:this.darkWing===ELEC?'保电路':'保灯'},{f:g,id:'air',tag:'保人'}],'先救哪边');
    this.duo=2;this.first=choice.id;
    // 急开一路，另一侧止回阀被压力波顶了一下，损坏落在未选的那一边。
    const other=this.first==='electric'?GAS:ELEC;
    this.up.gas[other]=Math.min(.96,this.up.gas[other]+.24);
    G.jolt(7);G.fx.bubbles(P(other,.12,.24,.52),11,3,1);A.crackle();
    if(this.first==='electric'){
      this.goal='堵住气舱';
      const split=this.service(GAS,'气舱被挤裂','气打 焊焊 冻',P(GAS,.24,-.32,.72),'panel',['把胶打进裂口','沿裂口焊住','来回喷凉']);
      this.shout(this.darkWing===ELEC?'左舱稳了，右边漏气了！':'灯保住了！右边漏气了！','panic',toFix(split));
      yield* this.finish(split);this.releaseAir(GAS);
    }else{
      this.goal='救回断线';
      this.blackWire=this.service(ELEC,'左舱断电','扳松 抓拖 焊焊',P(ELEC,-.40,.18,.75),'cable',['拧松放气口','把电线拉回去','焊住断线']);
      this.shout(this.darkWing===ELEC?'人没事！把左舱断线接回来。':'左舱短路了！快接线！','panic',toFix(this.blackWire));
      yield* this.finish(this.blackWire);this.releaseAir(ELEC);A.lamp?.(true);
    }
    this.goal='固定电池架';
    this.rack=this.service(ELEC,'电池架松了','抓装 焊焊',P(ELEC,.12,-.48,.74),'rail',['拖回架子上的卡座','焊死固定脚']);
    yield* this.finish(this.rack);
    if(this.ballast==='brake'){
      const spare=this.service(ELEC,'备用电池','抓装 扳拧',P(ELEC,-.43,.38,.77),'cable',['把备用电池拖回去','拧紧接线柱']);
      this.shout('半块铁太重了。把备用电也接上！','alert',toFix(spare));
      // 普通难度的备用电池多供绞盘运转约十二秒，给尾轴割链、拔链各留一次换手。
      yield* this.finish(spare);this.drive.spent(G.hard ? -.24 : -.30);A.lamp?.(true);
    }
  }
  *chase(){
    this.phase=5;
    this.goal='保住样本箱';this.snag();
    yield* this.finish(this.cut);
    this.goal='给载人球放气';
    this.drive.charge(CREW,.53,.107);
    this.puff=G.add(new Puff(this));this.puff.label='抽出一管气';
    this.shout('右边是我们！快把气抽出去！','panic',toFix(this.puff));
    yield* this.finish(this.puff);this.releaseAir(CREW);
    this.drive.charge(CREW,.39,.105);
    this.pipe.o.visible=true;
    this.tapPipe=G.add(new Tap(this));
    this.goal='接上泄气管';
    this.shout('再抽就进水了，停稳，把管子接上！','panic',toFix(this.tapPipe));
    yield* this.finish(this.tapPipe);
    const seal=this.service(CREW,'锁住管口','扳拧',this.pipe.port.clone().add(V(-.10,.06,.26)),'pipe',['拧紧管口']);
    yield* this.finish(seal);this.up.vent=1;this.releaseAir(CREW);A.release();
    this.goal='护住观察窗';
    this.glass=this.service(CREW,'玻璃爬裂了','气打 冻',P(CREW,.91,.24,.62),'panel',['往裂纹里打胶','把胶冻硬'],{art:'glass'});
    this.shout('玻璃不能焊！往裂缝里打胶。','alert',toFix(this.glass));
    yield* this.finish(this.glass);
    this.goal='保住浮力';
    this.shout('钩子划到艇顶，浮力块在漏！','panic',()=>!this.tear?.done);
    this.tear=this.service(GAS,'浮力块撕开','冻 焊焊 气打',V(1.37,2.04,.78),'panel',['先把漏口冻住','焊住裂缝','把气补进去']);
    yield* this.finish(this.tear);
  }
  *sprint(){
    this.phase=6;this.goal='冲出水面';
    this.drive.charge(MOTOR,.53,.15);
    this.frost=G.add(new Chill(MOTOR));
    this.shout(this.power_<.24?'只剩一格，边冲边冻也行！':'推进舱憋住了！先停桨，再冷冻！','panic',toFix(this.frost));
    yield* this.finish(this.frost);this.releaseAir(MOTOR);
    if(this.ballast==='drop'){
      const valve=this.service(GAS,'阀被冲歪了','焊烤 扳拧',P(GAS,.33,.28,.74),'wheel',['烤软阀杆','拧回原位']);
      yield* this.finish(valve);
    }
    else{
      // 半排压载铁跟到浅水。先卸绞盘的力，挂钩才切得动；留半路线在这里兑现稳定性。
      this.goal='松开绞盘';
      const drum=this.service(PUMP,'绞盘拉紧了','扳松 抓拔',V(-.28,-2.04,.76),'wheel',['逆时针松闸','抽出止退销']);
      this.shout('看见天光了！剩下的铁也得丢了。','alert',toFix(drum));
      yield* this.finish(drum);
      this.goal='甩掉剩下的铁';
      const tail=this.service(MOTOR,'铁索缠住了','焊切 抓拔',V(-6.08,-.05,1.06),'cable',['割开缠在桨上的铁索','夹住断链，往外拔'],{art:'chain'});
      yield* this.finish(tail);
      this.cutFree=true;this.drive.ratio=1;this.drive.jolt=1;
      G.tween(this,'ironB',1,.93);A.release();G.jolt(10);
    }
    this.shout('门缝在跑气，快把门敲正！','alert',()=>!this.door?.done);
    this.goal='把舱门敲正';
    this.door=this.service(CREW,'舱门歪了','扳敲',P(CREW,-1.08,-.29,.82),'bolt',['敲正舱门']);
    yield* this.finish(this.door);
    A.release();G.jolt(7);this.goal='往上冲';
    yield ()=>this.up.h<=.5;
    yield still;
  }
  along() { return this.box.o.position.clone().add(V(.08, -.41, .19)); }
  line_(gd) { const m = this.claw, c = this.cut; if (!c) return; if (c.done) this.release += gd; if (this.release > .95) { m.visible = this.cable.visible = false; return; } m.visible = true; m.position.copy(this.along()); m.position.y += .13 - 7 * this.release ** 2; m.rotation.z = .07 + this.release * 4.8; this.cable.span(m.position, V(m.position.x + .37, -12, m.position.z + .02), 1.8); }
  snag() {
    const u = this.up, c = this.cut = G.add(new Cut(this)); c.label = '样本箱被挂住'; c.cause = '渡鸦的追钩'; c.steps[0].h = '横着割断拖缆'; Object.defineProperty(c, 'pri', { get: () => 70 }); G.tween(u, 'drag', 1, .8); A.buckle(); G.jolt(12); A.clink(); const m = c.at0; c.cutline([m.clone().add(V(-.115, 0, .04)), m.clone().add(V(.115, 0, .04))], .009);
    c.gone = () => { if (G.state !== 'play') return; G.tween(u, 'drag', 0, .35); G.fx.spark(this.along(), 20, 3); A.clink(); G.jolt(6); }; this.shout('箱子被钩住了，割断它！', 'panic', toFix(c));
  }

  rest(dt) { const n = G.boat.n.arm1, o = this.box.o; G.boat.root.updateMatrixWorld(true); this.grab_ ??= n.worldToLocal(G.boat.root.localToWorld(ARM.clone())); o.position.copy(G.boat.root.worldToLocal(n.localToWorld(this.grab_.clone()))); this.arm = damp(this.arm, this.lift_ ? 1.02 : this.present * .75, this.lift_ ? 2.4 : 9, dt); o.rotation.z = this.arm * .15; }
  // 冲出水面：猛地一窜，再落回来一上一下地漂。水从每个口子往外泻
  float(dt) {
    if(this.victory)this.victory+=dt;const t = this.out += dt, s = G.sim; for (let k = 0; k < 5; k++) s.lv[k] = Math.max(0, s.lv[k] - dt * .11); this.up.gas.fill(0); this.view_ = Math.min(1, this.view_ + dt / 1.3);
    const y = -.55 - 2.3 * Math.exp(-t * .85) * Math.sin(Math.min(t * 2.1, 40)) * (t < 6 ? 1 : 0) + .10 * Math.sin(t * 1.1); this.sky.step(dt, lerp(6, y, sm(0, .45, t)), 1, this.lift_ > 0); this.tilt = .05 * Math.sin(t * 1.3) + .10 * Math.exp(-t); if (t < 2.4 && Math.random() < dt * 40) G.fx.bubbles(V(rnd(-4, 4), y + rnd(-.2, .1), 1.2), 3, 6, -1);
  }
  closing(dt) { this.rest(dt); this.float(dt); return false; }
  over_(dt) { this.rest(dt); }
  step(gd,dt){
    const s=G.sim,u=this.up,h=G.hud;
    this.rest(dt);this.viewFx.step(gd,dt);
    if(this.out){
      this.float(dt);
      this.gauge={v:Math.round(100*(this.raised?1:this.present)),name:'举箱',unit:'%',bar:this.present,low:false};
      return;
    }
    if(!this.phase){
      this.boot+=dt;
      return;
    }
    this.instruction='';
    if(!u){
      this.gauge={v:Math.ceil(s.d),name:'离压扁',unit:'米',bar:s.d/DEEP,low:s.d<128,rate:s.vs};
      const c=this.core;
      if(c&&!c.done){
        const x=c.x.on;
        if(!c.st)c.label=x?'找橙色钢球':'先点 X 光探针';
        this.goal=c.st===2?'趁冷拔出钢球':c.st===1?'先冻小钢球':x?'左右慢慢扫':'查中间的黄盖';
      }
      this.progress=.035*this.completed;
      if(!this.cine&&!s.on&&s.d<MASS*.74&&!this.near_){
        this.near_=true;this.shout('往下掉了！推进，先顶住船。','alert',()=>!s.on&&!this.up);
      }
      return;
    }
    this.line_(gd);
    for(const [k,f] of this.outlets)if(s.lv[k]<.026) {
      f.done=f.dead=true;this.outlets.delete(k);
    }
    if(this.drive.hoverHeat>12&&!this.heatWarn){
      this.heatWarn=true;this.shout('悬停泵快烧了，得推进一段！','panic',()=>!s.on);
    }
    if(this.drive.hoverHeat<2)this.heatWarn=false;
    if(this.drive.loss>0&&Math.random()<20*gd*this.drive.loss)
      G.fx.bubbles(P(CREW,-1.08,-.29,.82),3,3,1);
    const k=clamp(1-u.h/u.start),high=this.drive.high;
    this.sky.step(dt,Math.max(5.9,u.h-.6),sm(85,18,u.h),false);
    this.tilt=damp(this.tilt,this.foam&&!this.foam.done?this.foam.low*.134:.028*s.push,2.7,dt);
    this.gauge={v:Math.ceil(this.power_*100),name:'电量',unit:'%',bar:this.power_,low:this.power_<.23};
    this.progress=.14+.8*k;
    if(this.door?.done)this.goal='离海面 '+Math.ceil(u.h)+' 米';
    if(this.up.vent&&Math.random()<16*gd)G.fx.bubbles(this.pipe.port.clone().add(V(.10,.12,.1)),2,2,2);
    if(s.push>.2&&Math.random()<30*gd*s.push)G.fx.wake(V(-5.15,-.05,.25),s.push);
    if(this.cine)return;
    if(high.v>.56&&Math.random()<gd*6){
      const a=rnd(TAU),c=COMPS[high.k];A.crackle();
      G.fx.shards(V(c.c[0]+Math.cos(a)*c.ri,c.c[1]+Math.sin(a)*c.ri,.5),2);
    }
    const danger=this.needStop&&s.on;
    if(danger&&!this.toldStop && !G.hard && !this.needAnchor){
      this.toldStop=true;this.shout('黄弧快满了！悬停能把气放匀。','panic',()=>s.on&&this.needStop);
    }
    if(this.needAnchor&&s.on)this.instruction='先悬停，再接管';
    else if(!s.on && this.needPush&&!G.cur&&!this.tie && !this.cine && !G.scan)this.instruction='推进往上走';
    if(this.power_<.24&&!this.low_&&!danger&&G.sayT>2.4){
      this.low_=1;A.low();h.buzz([23,38,22]);this.shout('只剩一格电了！','alert');
    }
  }
  camera(Q){
    const e=G.hud.box.solid, W=G.w, H=G.h, top=e[1].b, floor=e[3].t;
    const topSlack=top+25, bottom=floor-25;
    let y=lerp(topSlack,bottom,.52);
    // 低矮机位看得见艇底滑轨、艇顶的浮力块和船头的机械臂。
    const s=Math.min(Q.s*1.12,(floor-top-8)/5.48,W*.054);
    const task=this.cutActive?this.cut:this.task;
    let target=task&&!task.done?task.pos?.y:null;
    if(this.choice?.kind==='weight')target=-2.13;
    if(this.cutActive)target=-2.22;
    if(target!=null){
      const projected=y-target*s;
      if(projected>floor-33)y-=projected-(floor-33);
      if(projected<top+27)y+=top+27-projected;
    }
    let X=W*.488;
    if(this.tilt)X-=this.tilt*s;
    const k=sm(0,1,this.view_);
    if(!k)return {at:[.12,0],x:X,y,s};
    const c=sm(1.7,3.8,this.out),lean=this.raised?sm(0,1.2,this.victory||0):0;
    const end=Math.min(s*(.95+.34*c+.37*lean),W/15,H*.18);
    const deckY=this.raised?H*.46:Math.min(H*.46,floor-end*2.12-38);
    return {at:[lerp(.12,2.1+1.6*c+lean,k),lerp(0,.36,k)],x:lerp(X,W*.49,k),y:lerp(y,deckY,k),s:lerp(s,end,k)};
  }
  *breach(){
    this.cine=true;this.bye=true;this.out=.001;this.progress=.94;this.goal='冲出水面';
    G.cancel();G.hud.hold(false);G.go('all',.66);A.flood();A.release();G.shake=19;G.flash=.28;G.m.slosh=1;
    G.hud.sayT=0;
    yield 3;
    this.cine=false;this.bye=false;this.goal='举起样本箱';
    const f=this.grab=G.add(new Grab({label:'举起样本箱',pos:this.box.o.position.clone().add(V(0,.19,.16)),
      reach:()=>true,steps:[{k:GR,m:'pull',d:94,k2:.58,way:-Math.PI/2,h:'夹住提手，向上举'}]}));
    f.looks=()=>f.pos.clone().add(V(0,-.14,0));
    const lift=f.move.bind(f);
    f.move=(x,y)=>{
      const q=G.scr(f.hole());
      if(y>q.y+20&&!f.warned){G.note('向上举',f.hole(),1);f.warned=true;}
      lift(q.x,Math.min(y,q.y));
    };
    f.put=p=>{this.present=p?clamp(f.q):0;};
    f.gone=()=>{if(f.done&&G.state==='play'){this.raised=true;this.present=1;}};
    this.shout('他们还在拍！把箱子举起来！','alert',toFix(f));G.hud.flash(GR,'ask');
    let wait=0;yield dt=>{
      if(this.raised)return true;
      if(!G.cur&&(wait+=dt)>5.2){wait=0;G.say('“据渡鸦方面确认，无人生还……”','alert','',toFix(f));}
      return false;
    };
    this.cine=true;this.lift_=1;this.victory=.01;this.goal='拍到了';G.go('all',.76);A.clink();G.hud.buzz([18,32,22]);
    yield .86;
    this.shout('沉了？看清楚。','alert');
    yield .95;
    this.knock([()=>this.viewFx.podPoint(0),()=>this.viewFx.podPoint(1)],1.3);
    yield 2.9;
    G.win();
  }
  paint(p){
    this.viewFx.paint(p);
    if(!this.up)this.valves(p);
    if(G.cur instanceof Loose&&!G.cur.done)backMark(p,G.cur);
  }
  valves(p) { // 头一眼告诉人四只阀芯排在哪
    const f = this.core; if (!f || f.st || !f.x.on || f.x.held) { this.scan_ = 0; return; } this.scan_ = (this.scan_ || 0) + 1 / 60; if (this.scan_ > 1.12) return; const g = p.g, { a, b } = f.x.span, small = G.h < 330; g.save(); g.globalAlpha = .78 * (1 - sm(.62, 1.12, this.scan_)); g.lineWidth = 2; g.strokeStyle = '#a3eeff'; g.fillStyle = '#063645';
    for (let j = 0; j < 4; j++) { const x = lerp(a.x, b.x, j / 3), y = Math.max(57, lerp(a.y, b.y, j / 3) - f.x.h - 25); g.save(); g.translate(x, y); if (small) g.scale(.82, .54); g.beginPath(); g.roundRect(-9, -12, 18, 24, 4); g.fill(); g.stroke(); g.fillStyle = '#aceaff'; g.fillRect(-5, -9, 10, 11); g.restore(); } g.restore();
  }

  // ---- 右上角。左半边是从沟底到水面，绿线是还能升多高；右半边是五个舱，哪道黄弧长 ----
  mini(g) {
    if(this.out){this.viewFx.lens(g);return;}
    const u = this.up, W = MW, H = MH, t = G.now, X = 36, Y = 57, SPAN = 280; g.save(); g.fillStyle = 'rgba(9,18,20,.80)'; g.beginPath(); g.roundRect(0, 0, W, H, 7); g.fill(); g.beginPath(); g.roundRect(0, 0, W, H, 7); g.clip();
    if (!u) { this.valve_(g);this.viewFx.cells(g,8,5,11);g.restore(); return; }
    const y = h => Y - 8 - (u.h - h) * 46 / SPAN, top = y(0), r = this.r_ = damp(this.r_ ?? this.reach(), this.reach(), 14, 1 / 60), over = r >= u.h, e = Math.max(over ? Math.max(top, 3) : y(u.h - r), 3), c = r < 55 && !over ? STOP_ : LINE_; g.save(); g.beginPath(); g.rect(0, 0, 72, H); g.clip();
    const w = g.createLinearGradient(0, Math.min(0, top), 0, H); w.addColorStop(0, lerpc(u.h)); w.addColorStop(1, '#0a1a22'); g.fillStyle = w; g.fillRect(0, 0, 72, H); g.fillStyle = ROCK_; for (let i = -1; i < 5; i++) { const q = (i * 18 + (u.start - u.h) * 46 / SPAN % 18); g.beginPath(); g.moveTo(0, q); g.lineTo(7, q + 6); g.lineTo(4, q + 13); g.lineTo(0, q + 18); g.moveTo(72, q + 4); g.lineTo(65, q + 11); g.lineTo(69, q + 17); g.lineTo(72, q + 22); g.fill(); }
    if (top > 0) { g.fillStyle = '#ffe9b8'; g.fillRect(0, 0, 72, top); g.fillStyle = '#e9fbff'; for (let i = 0; i < 72; i += 8) g.fillRect(i, top - 1 + Math.sin(t * 2 + i) * .7, 6, 2.4); }
    if (!this.cut?.done && u.h > HOOK - 60) { const q = y(HOOK) + 4, on = !!this.cut; if (q > -8 || on) { g.strokeStyle = on ? STOP_ : WARN_; g.lineWidth = 2; g.beginPath(); const Q = on ? Y - 4 : q; g.moveTo(58, H); g.lineTo(58, Q); g.arc(53.5, Q, 4.5, 0, Math.PI, true); g.stroke(); } }
    if (Y - 7 - e > 1.5) { g.beginPath(); g.moveTo(X, Y); g.lineTo(X, e + (over || e <= 3 ? 5 : 0)); g.strokeStyle = 'rgba(6,14,14,.9)'; g.lineWidth = 8; g.stroke(); g.strokeStyle = c; g.lineWidth = 4.5; g.stroke(); } if (over || e <= 3) { g.beginPath(); g.moveTo(X - 6, e + 7); g.lineTo(X, e - 1); g.lineTo(X + 6, e + 7); g.fillStyle = c; g.fill(); } else { g.fillStyle = STOP_; g.fillRect(X - 7, e - 1, 14, 3); label(g, Math.round(r) + '米', 20, clamp(e + 1, 9, 44), c); }
    g.translate(X, Y); g.rotate(-.35 * G.sim.push); g.fillStyle = '#0b1414'; g.beginPath(); g.ellipse(0, 0, 12, 7, 0, 0, 7); g.fill(); g.fillStyle = '#f3b61f'; g.beginPath(); g.ellipse(0, 0, 10.2, 5.2, 0, 0, 7); g.fill(); g.fillRect(-5, -8, 6, 5); g.fillStyle = '#cfeef0'; g.beginPath(); g.arc(5, 0, 2.8, 0, 7); g.fill(); g.restore();
    this.viewFx.cells(g,78,3,17);
    // 五个舱
    for (let k = 0; k < 5; k++) { const c = COMPS[k], x = 115 + (c.c[0] + .6) * 9.2, yy = 37 - c.c[1] * 10.2, r = c.r * 8.1, v = u.gas[k], bad = u.broken[k]; g.beginPath(); g.arc(x, yy, r, 0, 7); g.fillStyle = bad ? '#13262c' : '#24464c'; g.fill(); g.save(); g.clip(); g.fillStyle = 'rgba(90,205,215,.75)'; g.fillRect(x - r, yy + r - 2 * r * (bad ? 1 : G.sim.lv[k]), 2 * r, 2 * r); g.restore(); g.lineWidth = 1.4; g.strokeStyle = bad ? '#56696c' : '#b9cfcd'; g.stroke(); if (bad) { g.beginPath(); g.moveTo(x - 5, yy - 5); g.lineTo(x + 5, yy + 5); g.moveTo(x + 5, yy - 5); g.lineTo(x - 5, yy + 5); g.strokeStyle = STOP_; g.lineWidth = 2.4; g.stroke(); continue; } if (v > .03) { g.beginPath(); g.arc(x, yy, r, -Math.PI / 2, -Math.PI / 2 + TAU * v); g.lineWidth = 2.6 + 2 * v; g.strokeStyle = hot(v * 1.25 - .15); g.stroke(); } }
    g.restore();
  }
  // 还在沉：四只阀芯，都在往下推。哪只弹回来，得拿探针看
  valve_(g) { const s = G.sim, k = clamp(1 - s.d / DEEP), t = G.now; g.fillStyle = '#3c4f4e'; g.beginPath(); g.moveTo(0, MH); g.lineTo(0, 20); g.lineTo(16, 34); g.lineTo(22, MH); g.moveTo(MW, MH); g.lineTo(MW, 16); g.lineTo(MW - 20, 36); g.lineTo(MW - 24, MH); g.fill(); const y = lerp(16, 56, k); g.fillStyle = STOP_; g.fillRect(20, 62, MW - 42, 3); label(g, '压扁', 112, 54, STOP_); g.save(); g.translate(70, y); g.rotate(.06 * Math.sin(t)); g.fillStyle = '#f3b61f'; g.beginPath(); g.ellipse(0, 0, 13, 6.6, 0, 0, 7); g.fill(); g.fillRect(-6, -10, 7, 6); g.fillStyle = '#cfeef0'; g.beginPath(); g.arc(6, 0, 3.4, 0, 7); g.fill(); g.restore(); g.strokeStyle = STOP_; g.lineWidth = 2.2; for (let i = 0; i < 2; i++) { const a = y + 11 + i * 6 + (t * 8) % 6; if (a < 57) { g.beginPath(); g.moveTo(64, a - 3); g.lineTo(70, a + 1); g.lineTo(76, a - 3); g.stroke(); } } }
}
