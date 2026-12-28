// 停电的寒夜 · 手术室断电。光环、熄灯和送电都取同一份现场的数。
import { V, clamp, damp, TAU } from '../kit.js';
import { Shoe } from './faults.js';
import { LOT } from './layout.js';
import { Ep, A } from './ep.js';
import { point, repair, inspect } from './service.js';
import { Exchange, Settle } from './e1-tools.js';
import { Theatre } from './e1-night.js';

const SWITCH=V(-5.64,1.03,.35), CONTROL=V(5.63,1.02,.37);
const OPEN=0,REAR=3;
const work=(index,r=4.35,y=1.05)=>point(index,r,y);
export class Ep1 extends Ep{
  constructor(G){
    super(G,1);
    Object.assign(this,{all:61,stage:0,goal:'给手术室送电',route:{},active:null,events:[],
      cine:true,power:100,charge:0,ready:false,sign:false,delivery:false,swaps:0,streak:0,
      smallest:20,wrong:0,live:false,fog:0});
    const s=this.s;
    s.plan([{id:LOT.SOUTH2,name:'医院'}]);
    s.heating=new Float32Array(8);
    // 医院从窗前的一路单独取电，不能把整排住宅当作同一盏灯点亮。
    s.dim=.14;s.lotK=i=>i===LOT.SOUTH2?s.show[i]:s.show[i]*s.dim;
    s.warmK=.23;s.feed=.4;s.ease=.42;
    s.pull.x=9.6;s.lean.x=9.6;
    s.split=dt=>this.distribute(dt);
    this.stagecraft=new Theatre(this);
    this.film=t=>this.stagecraft.film(t);this.filmT=8.74;
  }
  top(){
    const q=Math.ceil(this.power);
    return {main:q,unit:'%',measure:'备用电',record:q,recordMeter:'备用电',recordUnit:'%',
      objective:this.instruction(),bar:this.power/100,low:q<=23,rate:0,rateLabel:'',drop:false};
  }
  get progress(){
    if(this.sent)return 1;
    const f=this.active,v=f&&!f.done?f.st+clamp(f.p||0):0;
    return this.ready?.98:Math.min(.96,.96*(this.done+v)/this.all);
  }
  grade(){return clamp(.65*clamp((this.power-18)/25)+.35*clamp((this.smallest+1.2)/6)-.035*this.wrong);}
  brag(){return this.s.hits?'擦墙后又把灯救回来了':'备用电剩 '+Math.ceil(this.power)+'%';}
  why(k){return {wall:'光环第二次擦墙，供电断了',coil:'线圈烧断了，手术灯灭了',empty:'备用电耗尽，手术灯灭了'}[k];}
  reading(k){return k==='empty'?'先接好闸刀片，点送电保住医院。':k==='coil'?'稳环会发热，光一退开就送电。':'光贴近墙时，先点稳环。';}
  instruction(){
    if(this.cine)return this.goal;
    if(this.ready)return '点送电，稳住手术灯';
    if(this.critical)return '快点稳环，别碰墙';
    if(this.s.tight&&this.s.heat>.68)return '点送电，给线圈降温';
    if(this.waitFor!=null&&this.s.tight!==this.waitFor)return this.waitFor?'点稳环，拉开光环':'给手术室送电';
    if(this.align&&!this.align.done&&!this.s.tight)return '点稳环再敲';
    if(this.active?.bump&&!this.active.free&&!this.s.tight)return '先点稳环';
    return this.goal;
  }
  get critical(){return this.s.gap<3.3&&!this.s.tight&&this.s.live>.5&&!this.ready;}
  adv(){
    if(this.cine)return {t:'',want:0};
    if(this.ready)return {t:'手术灯',want:this.s.tight};
    if(this.critical)return {t:'快碰墙',want:1};
    if(this.waitFor!=null)return {t:this.waitFor?'稳住光':'灯在闪',want:this.s.tight!==this.waitFor};
    if(this.align&&!this.align.done&&!this.s.tight)return {t:'先稳住',want:1};
    if(this.active?.bump&&!this.active.free&&!this.s.tight)return {t:'光顶着',want:1};
    if(this.decision===1||this.decision===2)return {t:'',want:0};
    return {t:'',want:0};
  }
  flip(on){
    if(!this.started)return;
    const s=this.s;
    this.swaps++;
    if(on)this.tell('tight');
    if(!on && this.blade?.done){
      if(this.decision===1&&!this.route.first)this.route.first='lamp';
      if(this.decision===2&&!this.route.left)this.route.left='wall';
      if(this.ready)this.sent=true;
    }
    if(s.rough){
      this.streak++;
      s.heat=clamp(s.heat+.18*clamp((s.jig-1.2)/.93));
      this.G.fx.spark(SWITCH,8,2.68,[2.7,1.55,.36]);
      if(s.heat<.64)this.say('开关打火了，别来回切！',()=>!s.rough);
    }
  }
  onGraze(){
    this.sign=false;this.charge=0;
    this.power=Math.max(0,this.power-6);
    this.yell('擦着了！赶紧稳环，还能救！','panic',()=>this.s.tight);
  }
  distribute(dt){
    const s=this.s,h=s.lots[0];
    if(!this.live||s.dead||s.tight||!this.blade?.done){s.flowing=0;return;}
    if(!this.sign){
      this.sign=true;A.light(1);this.events.push(['cross',+this.t.toFixed(2)]);
    }
    s.flowing=s.pace;
    // 闸刀先接外线，手术室只能吃到一部分电，备用电一直在补缺口。
    this.charge=clamp(this.charge+s.pace*dt);
    h.v=Math.max(h.v,this.charge*(this.sent?1:.63));
    if(this.sent&&!h.on){
      s.light(h);
      s.heating[LOT.SOUTH2]=1;this.delivery=true;
    }
  }
  *job(f,goal){
    this.active=f;this.goal=goal||f.label;
    yield ()=>f.done;
    this.done+=f.steps.length;
    this.events.push([f.label,+this.t.toFixed(2),Math.round(this.power)]);
    yield ()=>!this.G.cur&&!this.G.hud.grip.touch&&!this.G.leave;
    this.active=null;
  }
  part(pos,name,ops,model,hints,opts={}){
    return repair(this,pos,name,ops,{model,hints,...opts});
  }
  *fix(pos,name,ops,model,hints,goal,opts){
    const f=this.part(pos,name,ops,model,hints,opts);
    yield* this.job(f,goal);return f;
  }
  *mode(tight){
    this.waitFor=tight;
    yield ()=>this.s.tight===tight;
    this.waitFor=null;
  }
  *flow(){
    const G=this.G,H=G.hud;
    if(this.first('open')){
      this.skyline=true;
      H.call([{text:H.currentScene.opening,mood:'alert'},
        {text:'手术灯在闪！先换备用闸刀片。',mood:'panic',on:()=>{
          this.skyline=false;this.inside=true;G.go(.67);
        }}],()=>{this.skyline=false;this.inside=false;G.go(.6);});
      yield ()=>!H.calling;
    }
    H.hold(true);this.started=this.live=true;this.cine=false;
    yield* this.blades();
    yield* this.leftWall();
    yield* this.clearMist();
    yield* this.monitor();
    yield* this.jump();
    yield* this.surgery();
    this.ready=true;this.goal='给手术室送电';this.s.warmK=.22;
    this.yell('光环正了！把电送过去！','joy',()=>this.sent);
    yield ()=>this.sent&&this.delivery;
    this.cine=true;this.goal='手术灯亮了';G.win();
  }
  *blades(){
    const G=this.G,s=this.s;
    this.stage=1;
    G.body.slide(OPEN,1);
    const loose=s.open(OPEN,7.05,.62,4.66);
    this.blade=this.add(new Exchange(this,SWITCH,'blade','备用闸刀烧断','断片','闸刀片'));
    yield* this.job(this.blade,'换闸刀片');
    this.decision=1;s.pull.x=1.05;s.warmK=.34;
    s.b=s.b.filter(q=>q!==loose);
    this.right=this.add(new Shoe(OPEN,{cm:10.8,g:.78,keep:6.8,label:'右磁靴脱座'}));
    this.yell('先送电救灯，还是先拉回磁靴？','alert',()=>!!this.route.first);
    this.goal='先送电或扶右靴';this.active=this.right;
    yield ()=>!s.tight||this.right.p>.04||this.right.done;
    this.route.first??=s.tight?'shoe':'lamp';this.decision=0;
    if(this.route.first==='lamp'){
      this.yell('十字灯亮了！右墙在冒火星！','panic',()=>s.tight);
      this.redWall=true;
    }
    yield* this.job(this.right,'把右磁靴拉回来');
    s.pull.x=0;
    yield* this.fix(work(0),'右靴螺栓松','扳拧','bolt',['顺时针锁住磁靴'],'锁住右磁靴');
    yield* this.fix(work(.42),'定位销断了','扳敲 抓装','rail',['敲掉断销','把新销推回槽里'],'换定位销');
    if(this.route.first==='lamp'){
      yield* this.fix(work(7.49),'右墙蹭红了','冻 扳敲','panel',['冷却发红的砖','敲回砖墙'],'护住右墙');
      this.redWall=false;
      yield* this.fix(work(.7),'护网破了','焊切 抓拖','rail',['沿破口割开','把网拉回槽里'],'收好护网');
      yield* this.fix(SWITCH,'开关打火','气吸 焊焊','cable',['吸掉黑灰','焊回断片'],'补上开关');
    }else{
      this.yell('墙保住了，手术灯又暗了！','alert',()=>!!G.cur);
      yield* this.fix(SWITCH,'接上电瓶','抓装 扳拧','socket',['把电瓶推进槽里','顺时针接紧'],'接一只备用电瓶');
      this.power=Math.min(100,this.power+8);
      yield* this.fix(work(.6),'线圈接头松','焊烤 扳拧','bolt',['烤热接头','趁热拧紧'],'别让线圈再晃');
      yield* this.fix(CONTROL,'保险丝冻裂','抓拔 抓装','cable',['夹出断保险','推入新保险'],'换掉保险丝');
    }
    if(!this.sign){this.yell('手术灯就靠这一口电了！','alert',()=>!s.tight);yield* this.mode(false);}
  }
  *leftWall(){
    this.stage=2;const s=this.s,G=this.G;
    this.left=this.add(new Shoe(REAR,{cm:6.9,g:.64,keep:5.6,label:'左后磁靴歪了'}));
    this.obstructed=true;
    this.yell('左后那只也滑了，轨道上有焊渣！','alert',()=>!!G.cur);
    yield* this.fix(work(3,3.88,1.09),'焊渣卡轨','焊切','rail',['沿线割下焊渣'],'清空左后滑轨',{art:'scrap'});
    this.obstructed=false;
    yield* this.job(this.left,'把左后磁靴拖回去');
    yield* this.fix(work(3.45),'电机进灰','气吸 气打','pump',['把灰吸干净','给电机打油'],'让滑轨走顺');
    // 先让左线圈吃到电，光退回去。继续只顾送电，滑开的那截仍会擦墙。
    this.pressure=s.open(4,8.45,.81,4.22);this.pressure.busy=1;
    yield* this.mode(true);
    this.decision=2;
    const cold=this.cool=this.part(work(4),'线圈烫了','冻 气打','wheel',['喷凉左线圈','打入冷却液']);
    this.yell('喷凉线圈，或者送电让它歇一歇。','alert',()=>!!this.route.left);
    this.goal='冷却或送电';this.active=cold;
    yield ()=>this.route.left||cold.p>.03||cold.st>0;
    this.route.left??='cool';this.decision=0;
    if(this.route.left==='cool'){
      yield* this.job(cold,'冷却左线圈');s.heat*=.18;
      yield* this.fix(work(3.72),'外皮冻裂了','气打','cable',['往裂口打胶'],'封住裂口');
      yield* this.fix(work(2.56),'水管冻堵','焊烤 气吸','pipe',['化开管里的冰','吸出冰水'],'打通冷却水管',{art:'hose'});
    }else{
      cold.done=cold.dead=true;cold.release();this.active=null;
      this.yell('线圈凉了，左墙掉了块砖！','alert',()=>!!G.cur);
      this.brick=this.add(new Exchange(this,work(3.8),'tile','左墙掉砖了','碎砖','新砖'));
      yield* this.job(this.brick,'补上左墙');
      yield* this.fix(work(3.43),'砖缝冒火星','扳敲 气吸','panel',['敲下红渣','把碎渣吸净'],'清理砖缝',{art:'scrap'});
    }
  }
  shown(f){return !(this.obstructed&&f===this.left || this.choked&&f===this.jammed);}
  *clearMist(){
    const s=this.s;
    this.stage=3;
    this.pressure.g=.66;this.pressure.hold=2.4;
    this.yell('雾里在漏气，先把雾吸走！','alert',()=>!!this.G.cur);
    this.cloud=this.part(work(4.22,3.77,.96),'白雾挡住了','气吸','pump',['把白雾吸走']);
    yield* this.job(this.cloud,'吸掉白雾');
    this.scan=inspect(this,2,{kind:'leak',label:'找漏气的管',hint:'探针扫过五根管子。',hint2:'哪根管子在冒泡？'});
    yield* this.job(this.scan,'拿探针找气泡');
    yield* this.fix(this.scan.pos,'焊缝漏了','冻 焊焊','pipe',['先喷凉','沿着缝焊好'],'封住漏点',{art:'hose'});
    yield* this.fix(work(2.42),'冷凝管堵了','焊烤 气吸','pipe',['化开冷凝管','把冰水抽干'],'抽出冰水');
    yield* this.fix(work(3.66),'泵叶被冰卡住','扳松 抓拔 扳拧','wheel',['松开泵壳','抽出冰片','拧紧泵壳'],'让泵重新转起来');
    this.sealed=true;
  }
  *monitor(){
    this.stage=4;
    this.yell('手术灯还亮着，监视屏黑了！','alert',()=>!!this.G.cur);
    this.camera=this.add(new Exchange(this,work(1.84),'sensor','探头烧了','旧探头','探头'));
    yield* this.job(this.camera,'换掉监视探头');
    this.yell('屏幕还黑着，线头掉下来了！','alert',()=>!!this.G.cur);
    yield* this.fix(work(1.52,4.16,1.24),'接回探头线','抓拖 焊焊','cable',
      ['把线拖回插座','焊住接头'],'接回探头线',{art:'coupler'});
    this.monitorOn=true;A.light(1);
    this.pressure.off=0;
    this.jammed=this.add(new Shoe(REAR,{cm:8.8,g:.58,keep:4.5,label:'左后磁靴卡住'}));
    this.choked=true;
    yield* this.fix(work(3),'滑轨胀开了','冻','rail',['喷凉整条滑轨'],'冷却左后滑轨');
    this.choked=false;
    yield* this.job(this.jammed,'趁凉拉回磁靴');
    yield* this.fix(work(3),'靴座裂了','焊焊 冻','rail',['焊住裂口','沿焊缝喷凉'],'补好靴座');
    yield* this.fix(work(4.24),'冷却管有气','气吸 扳拧','pipe',['吸出气泡','顺时针关紧'],'给水管排气');
  }
  *jump(){
    const s=this.s;
    this.stage=5;this.shaking=true;s.warmK=.45;
    this.pressure=s.open(1,8.5,.78,3.75);this.pressure.busy=1;
    this.yell('光一跳，手术灯就跟着闪！','alert',()=>!this.shaking);
    yield* this.fix(work(1.27),'喷嘴堵住了','扳敲 气打','nozzle',['敲松喷嘴','打进一口气'],'给光环补气');
    yield* this.fix(work(2.17),'吊架裂了','焊焊 冻 扳敲','rail',['焊上断口','喷凉吊架','敲回槽里'],'吊住上磁靴');
    this.shaking=false;
    yield* this.fix(SWITCH,'电缆烧焦了','焊切 抓拖 焊焊','cable',['割掉烧焦的线','拉回插头','把断头焊好'],'接回送电线');
    yield* this.fix(work(4.6,4.1,1.23),'测位线圈歪','扳松 抓拖 扳拧','wheel',['逆时针松开','沿槽拉正','顺时针拧紧'],'对准测位线圈');
    this.positioned=true;
  }
  *surgery(){
    const s=this.s;
    this.stage=6;
    this.yell('医生说，冷得拿不住针了！','alert',()=>!!this.G.cur);
    this.thaw=true;
    yield* this.fix(CONTROL,'泵房闸刀结冰','扳敲 抓拔','rail',['敲碎闸槽里的冰','夹出冰块'],'清开泵房闸刀');
    this.hinge=true;
    yield* this.fix(work(.62,4.63,1.23),'热水管漏了','气打 焊焊','pipe',['给破口打胶','焊住管缝'],'别让热水流走',{art:'hose'});
    yield* this.fix(CONTROL,'暖气泵冻住了','焊烤 气打 扳敲','pump',['烤化冰层','打进热水','敲醒水泵'],'接通医院暖气');
    this.pump=true;this.goal='最后半格';yield* this.mode(true);
    this.pressure.off=0;
    this.align=this.add(new Settle(this,work(0,3.8,.72)));
    this.yell('还差半格，亮圈合上就敲！','alert',()=>this.align.done);
    yield* this.job(this.align,'合圈时敲一下');
    yield* this.mode(true);
  }
  step(dt){
    if(!this.started)return;
    const s=this.s;
    const drain=(!this.sign?.43:s.tight?.38:this.route.first==='lamp'?.210:.256)+(this.stage===3&&!this.sealed?.085:0)+(s.rough?.51:0);
    this.power=Math.max(0,this.power-dt*drain*(this.hard?1.14:1));
    if(!this.power){this.G.lose('empty');return;}
    if(!this.critical)this.warning=false;
    else if(!this.warning){
      this.warning=true;A.alarm();
      this.yell('墙红了，快点稳环！','panic',()=>s.tight);
    }
    if(this.stage>1&&s.gap<20)this.smallest=Math.min(this.smallest,Math.max(0,s.gap));
    if(this.shaking)s.pull.y=2.94*Math.sin(6.2*this.t);
    else s.pull.y=0;
    if(this.align&&!this.align.done){
      const a=this.align.phase*TAU;
      s.pull.x=s.tight?8+7*Math.cos(a):21;
      s.ease=.60;
    }
    this.fog=damp(this.fog,this.cloud&&!this.cloud.done?1-this.cloud.p:0,4,dt);
    s.live=1-.42*this.fog;
  }
  view(t){return this.stagecraft.view(t);}
  draw(p){this.stagecraft.draw(p);}
  frame(dt){this.stagecraft.step(dt);}
  after(t){this.stagecraft.after(t);}
  mini(g,ui){this.stagecraft.mini(g,ui);}
  gone(){this.stagecraft.room.dispose();}
}
