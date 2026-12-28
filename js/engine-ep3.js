// 机身失衡。大多数时候看左右哪边有劲；结冰后还要看张线、配重和点了火却不做功的缸。
import {drawLevel} from './flight-level.js';
import {THREE,V,damp,clamp,lerp,rnd,sm,TAU} from './kit.js';
import {G} from './game.js';
import {P} from './engine.js';
import {A} from './engine-audio.js';
import {side} from './engine-sim.js';
import {GR,IW,LN} from './gear.js';
import {Fault} from './chain.js';
import {Pass,OVER} from './engine-pass.js';
import {Rack,Stub} from './engine-rack.js';
import {Cut,makeCrate} from './engine-notice.js';
import {Ep,ALL} from './engine-ep.js';
import {repair,inspect} from './engine-work.js';
import {Airframe} from './engine-e3-airframe.js';

export const ROUTE={name:'离雪岭',goal:'ridge',len:4260,
  pts:[[-200,76],[0,90],[360,98],[690,173],[944,249],[1135,173],[1600,229],[1870,282],
    [2070,144],[2420,177],[2890,287],[3300,213],[3670,257],[3910,309],[4120,364],[4260,404],[4610,256],[5000,94]]};
export const RULE={fuse:5.15,slow:.42,cool:2.05,first:15};
const clock=(dir,h)=>({k:IW,m:'turn',dir,n:1.42,h});
const tap={k:IW,m:'tap',n:3,h:'连敲三下，清掉碎渣'};
const pull={k:GR,m:'pull',d:87,k2:.69,way:-.38,h:'往外拔出旧塞'};
const fit={k:GR,m:'fit',want:'plug',h:'把火花塞送进孔里'};
const out=clock(-1,'逆时针松开'),lock=clock(1,'顺时针拧紧');
const chain={
  broken:[pull,tap],donor:[out,{...pull,h:'拔下好塞，留着用'}],
  rescue:[{k:LN,m:'paint',v:.83,h:'喷遍红圈，给塞子降温'},{...pull,h:'夹住，赶紧拔出来'}],
  fit:[fit,lock],
};
const done=f=>()=>f.done&&!G.cur;
function withdraw(f){
  if(!f||f.done)return;
  if(G.cur===f)G.go('all',.29);
  f.done=f.dead=true;f.release?.();
}
// 真正拆走气缸上的火花塞。装回去以前，线束和座都是空的。共用托盘只在有实物时才会递件。
class Transfer extends Fault{
  constructor(k,mode,label){
    super({k,label,mode,slot:true,off:V(.62,-.46,.3),cameraKind:mode==='fit'?'Fit':'Pull',
      pos:P(k,0,3.5,.66),steps:chain[mode]});
    this.c=G.e.cyls[k];
  }
  born(){
    if(this.mode==='broken'){
      this.c.plug.children[1].material=G.e.M.black;this.c.soot=1;
      G.fx.spark(this.hole(),13,3.6);G.fx.smoke(this.hole(),5);A.burst();
    }
  }
  part(){return this.c.plug;}
  put(p){
    if(this.done)return;
    const fitting=this.mode==='fit',c=this.c;
    c.wire.visible=!p&&!fitting;
    c.plug.visible=!!p||!fitting;
    if(p)c.plug.position.copy(c.g.worldToLocal(p.clone()));
    else c.plug.position.set(0,3.5,.49);
  }
  on(){
    const c=this.c;
    if(this.s.m==='turn'){c.wire.visible=false;c.plug.position.z=.49+.18*(this.st?1-this.p:this.p);}
    if(this.s.m==='paint')c.frost=this.p;
    if(this.s.m==='tap'){A.clang(.62);G.fx.spark(this.hole(),8,1.6);}
  }
  left(){
    if(this.s.m==='pull'){
      if(this.mode==='broken')G.parts.toss(this.c.plug);
      this.c.plug.visible=this.c.wire.visible=false;this.c.plug.children[1].material=G.e.M.ceramic;
    }
    if(this.s.m==='fit'){
      this.c.plug.visible=true;this.c.plug.position.set(0,3.5,.67);this.c.plug.rotation.z=0;
    }
  }
  gone(){
    if(!this.done)return;
    const e=G.ep,inside=this.mode==='fit';
    e.set(this.k,inside);
    if(inside){
      e.spare--;this.c.soot=0;A.zap();G.fx.spark(this.hole(),14,3,[2,4,7]);
    }else if(this.mode==='rescue'){
      e.coolant=RULE.cool;e.hot=null;A.ice();G.fx.steam(this.hole(),7,{a:.58,s1:.83});
    }else if(this.mode==='donor'){e.spare++;A.seat();}
    if(e.options?.includes(this)){
      for(const f of e.options)if(f!==this)withdraw(f);
      e.picked=this.k;e.options=null;
    }
    e.count();
  }
}

export class Ep3 extends Ep{
  id=3;goal='扶平两翼';fail='撞上雪坡了';low='要贴到雪坡了！';look={rain:.22,warm:.12,alt:.75};
  tune={start:310,speed:17.8,top:575,sink:[2.6,.24],climb:[-8.5,12.4],view:[20,560],route:ROUTE};
  live=false;on=Array(9).fill(true);glow=Array(9).fill(1);n=9;bal=0;trim=0;spare=0;coolant=0;
  hot=null;skew=0;dip=0;dips=0;saved=0;lost=0;scrape=0;grace=0;slide=.20;tied=false;
  up=0;fin=0;fly=0;crest=-1.5;roll=0;rv=0;ball=0;bv=0;show3=0;cuts=0;corrections=0;burns=0;
  story=[];phase='start';prop='';ring=-1;good=-1;heater=0;
  proof={seconds:3.5,at:2.7,make:()=>makeCrate(true),cues:[[.86,()=>{A.clang(1);A.burst();}],[1.4,()=>A.slip()],[2.3,()=>A.clink()]]};
  get hideAid(){
    if(this.fume||this.film||G.cur&&!G.cur.aid)return true;
    if(G.tool!==5)return false;
    const q=G.scr(V(0,0,1.02));
    return this.real.some(f=>{const u=G.scr(f.hole());return Math.hypot(q.x-u.x,q.y-u.y)<56;});
  }
  get pitch(){return G.h<330?.25:.5;}
  get real(){return G.faults.filter(f=>!f.done);}
  get asks(){return !!this.hot||this.phase==='ice'||this.ready;}
  get instruction(){
    if(G.cur||this.press||this.up||this.film)return;
    if(this.hot)return '滑翔抢塞子，或先爬高';
    if(this.options)return this.phase==='choose'?'气泡在哪边，就从哪边拆':'把真塞子装在低的一边';
    if(this.phase==='fork')return '切短桨，或加固机架';
    if(this.fume)return '气压枪往右下拉，吸走油烟';
    if(this.ready&&!this.takeoff)return this.mustGlide?'先滑翔，卸掉拉杆上的力':'点爬升，越过雪岭';
  }
  mark(name){this.story.push({name,t:+this.t.toFixed(2),x:Math.round(G.sim.x),clear:Math.round(G.sim.clear),n:this.n,bal:this.bal});}
  stage(code,title){this.phase=code;G.goal=title;this.mark(code);}
  works(k){return this.on[k]&&this.ring!==k;}
  set(k,yes){
    const c=G.e.cyls[k];this.on[k]=yes;c.out=yes?0:1;c.frost=0;
    c.plug.visible=c.wire.visible=yes;c.plug.position.set(0,3.5,.49);
    c.plug.children[1].material=G.e.M.ceramic;this.count();
  }
  count(){
    let right=0,left=0,n=0;
    for(const k of ALL)if(this.works(k)){n++;if(side(k)===0)left++;else if(side(k)===1)right++;}
    this.n=n;this.bal=right-left+this.trim;
  }
  *choose(keys,mode){
    this.picked=-1;
    this.options=keys.map(k=>G.add(new Transfer(k,mode,(mode==='fit'?'装到':'拆下')+(k+1)+'号塞')));
    yield ()=>this.picked>=0&&!G.cur;
  }
  *plug(k,mode,label){yield done(G.add(new Transfer(k,mode,label)));}
  *fix(p,label,ops,opts){yield done(repair(p,label,ops,opts));}
  burst(){
    const h=this.hot;this.hot=null;withdraw(h?.fault);withdraw(this.bend);
    const p=P(7,0,3.5,.75),c=G.e.cyls[7];if(c.plug.visible)G.parts.toss(c.plug);
    this.set(7,false);this.lost++;this.coolant=0;this.mark('塞子损坏');
    G.fx.spark(p,24,4.6);G.fx.pop(p,1.34,[4,1.7,.4]);G.fx.smoke(p,8,.04,{s1:1.35,life:1.64});
    A.burst();G.shake=16;G.flash=.3;G.hud.buzz([51,29,66]);this.yell('塞子碎了！缸盖也裂了！','panic',null,true);
  }
  step(gd){
    const s=G.sim;
    this.count();if(!this.live||this.stop||this.film||s.still>0)return;
    if(this.up){this.up+=gd;return;}
    this.t+=gd;this.grace=Math.max(0,this.grace-gd);this.dip=Math.max(0,this.dip-gd);
    if(this.fly>0&&this.fly<3.4)this.fly+=gd;
    const push=s.up&&s.thrust>.25;
    if(this.hot){
      const f=this.hot.fault;
      this.hot.t-=gd*(push?1:RULE.slow)*(f.st===1?.46:1);
      if(this.hot.t<=0)this.burst();
    }
    this.coolant=Math.max(0,this.coolant-gd);
    if(this.bend&&!this.bend.done){
      if(!this.bend.st&&(this.bendTime-=gd)<=0)this.burst();
      else if(this.bend.st)this.coolant=Math.max(0,this.coolant-gd*this.bend.p*2);
    }
    const b=Math.min(3,Math.abs(this.bal));
    // 转向时真有一段滑移，刚敲错或换错边还有时间收油。点滑翔会立即卸掉药箱横向的力。
    if(!this.tied){
      const stress=b&&push?.105*b:b?.017*b:-.112;
      this.slide=clamp(this.slide+gd*stress*(G.cur?.slot?.62:1),.075,1);
      if(this.slide>.73&&!this.edge){this.edge=1;A.alarm();G.hud.buzz(56);this.yell('药箱要滑出去了！快滑翔！','panic',()=>!this.tied&&this.slide>.67,true);}
      if(this.slide<=.56)this.edge=0;
      if(this.slide>=1){G.failText='药箱滑出舱门了';G.lose();return;}
    }else this.slide=damp(this.slide,.46,4,gd);
    const stress=b?(push?.041:.009)*b:0;
    this.skew=clamp(this.skew+gd*(stress-(b?0:.48))*(G.cur?.slot?.58:1));
    if(this.skew>=1)this.tumble();
    if(this.fume){
      G.fog.step(gd,true,this.plumes);G.fog.pull(gd,!G.close);
      if(G.fog.pulled>this.dry){this.fume=false;this.mark('油烟吸走');}
    }else if(G.fog.air)G.fog.pull(gd,false);
    if(this.phase==='final'&&this.takeoff&&s.up&&s.thrust>.54&&!this.climbing){
      this.climbing=true;this.mark('拉起机头');A.whoosh();G.hud.buzz(46);G.goal='越过雪岭';
    }
    // 冰把桨距卡住以后，飞得慢，爬升余量小。两翼通暖气、拉杆锁好并真给油，前进速度才恢复。
    const heading=this.hitIce?(this.prop==='frame'?13.4:12.65):16.9;
    const fast=this.climbing?(s.alt<425?22:38):heading;
    s.U.speed=damp(s.U.speed,fast,3.2,gd);
    // 飞行路径上没有下一处危险才快进。视线下方仍可能碰山时，给足换档时间。
    s.U.haste=this.climbing?(s.alt>435?12:4):1;
    if(this.climbing&&s.heat<.79)this.easy=Math.max(1.7,this.easy);
    if(s.x>=s.len){
      if(!this.climbing||this.bal){G.failText=this.ready?'没来得及拉起机头':'没赶在雪岭前修好机身';G.lose();return;}
      this.up=.01;G.progress=1;this.mark('翻岭');G.go('all',.45);this.yell('翻过去了！药箱稳着呢！','joy',null,true);
    }
  }
  tumble(){
    this.dips++;this.dip=1.3;this.skew=.23;const dir=this.bal<0?1:-1;
    A.clang(1);A.whoosh();G.shake=15;G.hud.buzz([72,41,72]);this.rv+=dir*1.8;
    this.yell('要翻了，先收油！','panic',()=>this.dip>0&&G.sim.up,true);
  }
  env(o){
    super.env(o);if(!this.live||this.up){o.hold=true;return;}
    const b=Math.abs(this.bal);
    o.sag+=.81*b+(this.dip>0?25:0);
    if(this.hot)o.hot+=.25;
    if(this.axis&&!this.axis.done){o.sag+=1.5;o.power*=.76;}
    if(this.prop==='short')o.power*=this.pitched?.937:.71;
    if(this.prop==='frame'){o.shake+=this.secured?.77:1.84;o.hot+=.091;}
    if(this.burns)o.power*=1-.14*Math.min(4,this.burns);
    o.power=Math.max(.04,o.power-.022*this.real.length);
  }
  event(){
    this.burns++;G.shake=13;A.burst();G.hud.buzz([38,38,52]);
    if(this.burns>=3){G.failText='一直爬升，发动机烧坏了';G.lose();return;}
    this.yell('机油滚了！松油门，滑一段！','panic',()=>G.sim.up,true);
  }
  act(up){
    if(!up){this.slide=Math.max(.075,this.slide-.16);this.skew=clamp(this.skew-.24);}
    if(!this.ready)return;
    if(!up){this.mustGlide=false;if(!this.climbing)this.takeoff=false;}
    else if(!this.mustGlide)this.takeoff=true;
  }
  urge(s){
    this.why='';
    if(!this.live||this.up||this.film)return null;
    if(this.ready&&!this.takeoff){
      if(this.mustGlide){this.why='卸掉拉力';return 'down';}
      if(!s.up){this.why='翻过雪岭';return 'up';}
    }
    if(!this.tied&&s.up&&this.slide>.56){this.why='药箱在滑';return 'down';}
    if(this.hot&&s.up&&s.spare()>5){this.why='塞子要炸';return 'down';}
    if(!s.up&&s.spare()<5&&s.heat<.76)return 'up';
    if(s.up&&s.heat>.77&&s.since>2&&s.spare()>2)return 'down';
    return null;
  }
  tick(gd,dt){
    if(this.ready&&!this.takeoff)this.warned=this.t0;
    super.tick(gd,dt);
    if(this.why&&this.press)G.act.advice=this.why;
  }
  open(){return this.climbing&&!this.up;}
  margin(){return clamp(.76+.17*clamp(G.sim.low/60)+.07*this.saved-.12*this.dips-.18*this.scrape-.09*this.burns);}
  gradeFlight(r){
    r.text=this.n+' 缸翻过雪岭，药箱没滑出去';
    if((this.dips||this.scrape||this.burns||this.corrections)&&r.rank==='S'){r.rank='A';r.note='稳住机翼，一次装对火花塞，就有机会拿 S';}
    r.score=G.score=Math.round(15000*r.v+780*this.saved);
  }

  *run(){
    const s=G.sim;
    this.on[0]=this.on[1]=false;this.count();G.e.cyls[1].out=1;G.e.cyls[0].out=1;
    this.roll=.18;this.ball=-.6;
    if(!this.told.s3){
      this.tell('s3');
      yield* this.show(new Cut({make:()=>makeCrate(false),dur:4.75,
        lines:[[1.58,'阿岚','石头？行，没备件我也能飞！']],
        cues:[[.62,()=>A.creak()],[.96,()=>A.clang(.6)],[1.86,()=>{A.clang(.8);A.slip();}]]}));
    }
    this.live=true;
    this.stage('broken','清空一号塞座');G.shake=11;
    this.yell('右边沉！先拔掉一号缸的碎塞。','alert');
    yield* this.plug(0,'broken','1 号塞炸了');
    this.stage('choose','从高的一侧拆');
    this.yell('左边高，拆一只好塞给一号缸。','alert',()=>this.phase==='choose');
    yield* this.choose([6,8],'donor');this.donor=this.picked;
    this.stage('swap','给一号缸补火');
    yield* this.plug(0,'fit','装到 1 号缸');
    this.stage('wire','让右侧点着火');
    yield* this.fix(1,'2 号线是空的','焊切 焊焊',{model:'cable',hints:['沿线切开空皮','焊上真线']});
    this.set(1,true);
    this.stage('hot','抢塞子或爬高');
    const hot=G.add(new Transfer(7,'rescue','8 号塞发红'));
    const fuse=G.hard?4.5:RULE.fuse;
    this.hot={k:7,fault:hot,t:fuse,all:fuse};A.alarm();
    const strap=repair(V(-8.13,-.16,.87),'收紧药箱带','抓拖 扳拧',{model:'rail',hints:['拉回绑带，扣上','顺时针收紧绑带'],onDone:()=>{this.tied=true;}});
    this.yell('滑翔能保住这只塞子。太低就先爬高！','alert',()=>!!this.hot);
    yield ()=>!this.hot&&!G.cur;
    if(!this.lost){
      this.stage('bend','趁红敲直');this.bendTime=G.hard?6.8:8.8;
      this.bend=repair(V(5.71,-.22,.91),'敲直弯塞','扳敲 冻',{model:'bolt',hints:['趁红敲直，敲三下','来回喷，冷透再装']});
      this.yell('还热着！快把它敲直。','alert',()=>this.bend&&!this.bend.done&&!this.bend.st);
      yield done(this.bend);
      if(!this.lost){this.saved++;this.spare++;}
    }
    if(!strap.done){this.stage('tie','把药箱拉回来');yield done(strap);}
    if(this.saved){
      this.stage('saved','补回左边空座');
      yield* this.plug(this.donor,'fit','装回左边');
      this.stage('wireLeft','接好左翼张线');
      this.yell('刚才拉得太猛，张线崩了！','alert');
      yield* this.fix(V(-4.74,.81,.03),'左翼张线断了','抓拖 焊焊',{model:'cable',hints:['把钢线拽回去','焊牢接头']});
      // 四号缸断电，借它的火花塞点燃除冰器，等除冰阀开了才能拿回来。
      this.stage('divert','借火给除冰器');
      this.yell('四号缸还有火，借它给机头除冰。','calm');
      yield* this.plug(3,'donor','借 4 号塞');this.heater=1;this.spare--;
    }else{
      this.stage('blown','补好炸裂的缸盖');
      yield* this.fix(7,'8 号缸扎了碎片','抓拔 焊焊 冻',{art:'scrap',hints:['拔掉碎片','顺着裂口焊紧','来回喷，冷却缸盖']});
      yield* this.fix(3,'机油烫手','冻 气打',{model:'pump',hints:['喷冷油壶','往左上推，送油']});
      yield* this.fix(7,'塞孔炸宽了','抓装 焊焊 扳拧',{model:'socket',hints:['把套管装进孔里','焊住套管','顺时针锁紧']});
      this.stage('replace','把右边的火借给左边');
      this.yell('左翼沉。拆只右边的塞子给它！','alert');
      yield* this.plug(3,'donor','借 4 号塞');
      yield* this.plug(this.donor,'fit','装到左边');
    }
    this.stage('ice','当心崖顶落冰');this.fly=.001;A.whoosh();this.yell('小心，崖上掉冰了！','panic');
    yield ()=>this.fly>=1.48;
    this.hitIce=true;this.show3=1;this.angle=0;this.trim=-1;G.mo=.96;
    A.ice();A.burst();G.shake=18;G.flash=.39;G.hud.buzz([80,36,78]);
    this.yell('桨尖断了！冰咬住了轴。','panic');
    yield ()=>this.fly>=2.48;
    this.stage('axis','清掉桨轴上的冰');
    this.axis=repair(V(.1,-.08,1.8),'冰卡桨轴','扳敲 抓拔',{model:'wheel',hints:['敲碎冰块','拔出碎冰']});
    yield done(this.axis);
    this.stage('hub','稳住桨轴');
    yield* this.fix(V(.98,.41,1.11),'桨毂螺栓松了','扳拧',{model:'bolt'});
    yield* this.fix(2,'油箱划破了','气吸 焊焊 冻',{model:'panel',hints:['往右下拉，抽干油','沿裂口焊住','来回喷，冷却焊缝']});
    this.stage('fork','切桨或加固机架');
    this.yell('切短了劲小。留着这截，就得扛住抖！','alert',()=>this.phase==='fork');
    // 三叶桨。切短时逐片转到同一个夹具下，软件不会替人切第二刀。
    const cut=repair(V(5.74,0,-3.34),'切短桨尖','焊切',{model:'rail',hints:['沿切线割下长桨尖']});
    const brace=repair(V(-3.91,1.1,.43),'加固机架','冻 焊焊 扳拧',{model:'rail',hints:['喷冷发红的机架','焊上裂口','顺时针拧紧螺母']});
    yield ()=>cut.touched||brace.touched;
    if(cut.touched){
      withdraw(brace);this.prop='short';this.stage('short','把两片长桨切齐');
      yield done(cut);this.cuts=1;A.clang(1);this.indexed=this.t;
      yield ()=>this.t-this.indexed>.65;
      yield* this.fix(V(5.74,0,-3.34),'另一片也切齐','焊切 扳敲',{model:'rail',hints:['切到同样长','敲平毛边']});
      this.cuts=2;this.trim=0;
      yield* this.fix(V(-.41,1.02,1.17),'调大桨叶角度','扳松 抓拖 扳拧',{model:'wheel',hints:['逆时针松开','把桨叶转到刻线','顺时针锁好']});
      this.pitched=true;
    }else{
      withdraw(cut);this.prop='frame';this.stage('frame','顶住断桨的震动');
      yield done(brace);this.trim=0;
      yield* this.fix(V(3.76,.71,.4),'螺母震松了','扳敲 扳拧',{model:'bolt',hints:['敲回座里','顺时针拧紧']});
      this.secured=true;
    }
    this.released=true;this.skew=0;
    this.stage('false','找出没劲的缸');this.ring=[5,6,8][Math.floor(Math.random()*3)];
    this.trim=1;this.count();
    this.yell('两边都亮三缸。怎么还往左栽？','alert');
    const port=P(this.ring,0,2.68,1.14);
    const c=inspect(port,{label:'左边有缸空响',kind:'leak',hint:'用探针扫左边漏气的缸。',hint2:'对准冒泡的那一根。'});
    yield done(c);
    yield* this.fix(this.ring,'活塞环断了','扳松 抓拔 气吸',{model:'wheel',hints:['逆时针开盖','夹出断环','往右下拉，吸走碎屑']});
    yield* this.fix(this.ring,'缸壁刮花了','气打',{model:'pump',hints:['往左上推，注入厚油']});
    this.ring=-1;
    this.stage('weight','扶平左翼');
    this.yell('还差一点。左边的配重也掉了！','alert');
    yield* this.fix(V(-7.62,-1.06,.69),'配重片掉了','抓装 扳拧',{model:'panel',hints:['拖回配重片','顺时针锁牢']});
    this.trim=0;this.count();
    this.stage('smoke','清掉左侧油烟');
    this.plumes=[6,7,8].map(k=>({hole:()=>P(k,0,2.43,.78)}));
    this.fume=true;this.dry=G.fog.pulled;G.fog.whoosh(this.plumes);
    this.yell('油滴到排气管上了，快吸走烟！','alert',()=>this.fume);
    yield ()=>!this.fume;
    yield* this.fix(4,'5 号缸漏火','焊烤 扳拧',{model:'bolt',hints:['按住，烤热垫圈','趁热拧紧']});
    this.stage('last','最后一只好塞');
    // 没切桨，右侧承受偏心力。切短后，左侧刚补上的缸少一分劲。
    this.good=this.prop==='frame'?3:7;this.trim=this.good===3?-1:1;this.count();this.spare++;
    this.yell('石头底下还有一只！哪边低，就补哪边。','alert',()=>this.phase==='last');
    yield* this.choose([3,7],'fit');
    if(this.picked!==this.good){
      this.corrections++;this.stage('again','换到另一边');
      this.yell('更歪了！拆下来，装到另一边。','panic');
      yield* this.plug(this.picked,'donor','拆下装偏的塞子');
      yield* this.plug(this.good,'fit','装到低的一边');
    }
    this.stage('rocker','救回三号缸');
    yield* this.fix(2,'3 号摇臂弯了','焊烤 扳敲 气打',{model:'rail',hints:['按住，烤软弯头','趁热敲平','往左上推，打一口油']});
    this.stage('thaw','化开冷却阀');
    yield* this.fix(V(.96,-.54,1.16),'冷却阀结冰','焊烤 扳敲',{model:'nozzle',hints:['按住，化开冰层','敲开阀门']});
    if(this.heater){
      this.heater=0;this.spare++;this.trim=0;
      this.stage('return','收回除冰器上的塞子');
      this.yell('冰化了，借出去的塞子能拿回来了。','joy');
      yield* this.plug(this.good===3?7:3,'fit','补上最后一缸');
    }
    // 两根暖风管是相通的。先找出漏风那一头，堵住它，才能吹掉另一边升降舵上的霜。
    this.stage('duct','找漏风的接头');this.frost=true;
    this.yell('阀门开了，机翼怎么还在结冰？','alert');
    const pipe=inspect(V(3.51,.35,.98),{kind:'bypass',label:'暖风跑偏了',hint:'探针扫过暖风管。',hint2:'对准歪掉的那根管子。'});
    yield done(pipe);
    this.stage('seal','接好暖风管');
    yield* this.fix(pipe.hole(),'管里卡着冰碴','气吸 焊烤 抓拖',{model:'pipe',art:'hose',
      hints:['向右下拉，抽走冰碴','按住，烤软接头','把管口推回卡座']});
    this.stage('deice','吹开舵面上的冰');G.hud.buzz(36);
    yield* this.fix(V(-4.13,.69,.87),'升降舵冻住了','扳松 气打 扳拧',{model:'nozzle',
      hints:['逆时针，松开风嘴','向左上推，吹走积冰','顺时针，关紧风嘴']});
    this.frost=false;A.ice();G.fx.steam(V(-4.13,.69,.87),13,{a:.63,s1:1.02});
    this.stage('pin','稳住升降杆');
    yield* this.fix(V(3.71,1.02,.63),'拉杆销裂了','冻 焊焊',{model:'rail',hints:['喷冷裂销','焊合裂口']});
    this.stage('final','爬升，翻过雪岭');this.ready=true;this.mustGlide=s.up;
    this.yell(this.mustGlide?'先滑一段，再拉起来！':'药箱稳了，拉起来！','alert',()=>!this.climbing);
    yield ()=>this.up>.52;
    G.win();
  }
  touch() { const s = G.sim; if (this.grace > 0) { s.alt = s.ground(s.x) + 6; s.vs = Math.max(s.vs, 4); return true; } if (this.scrape || G.hard && this.dip > 0) return false; this.scrape = 1; this.grace = 2.4; this.dip = 0; s.alt = s.ground(s.x) + 14; s.vs = 9; A.burst(); A.clang(1); G.shake = 24; G.flash = .5; G.hud.buzz([60, 40, 90]); for (let i = 0; i < 26; i++) G.fx.smoke(V(rnd(-4, 4), rnd(-4.6, -3.4), rnd(.6, 1.6)), 1, .9, { a: .6, vx: rnd(-1, 1), vy: rnd(1.4, 3.6), s1: rnd(1.2, 2.2), life: rnd(.8, 1.6) }); this.yell('擦到雪了，拉起来！', 'panic', () => this.grace > 0, true); return true; }
  draw3(dt) {
    const F = G.flame, s = G.sim, t = G.now; F.show(true); if (this.up) this.over(dt);
    // 歪：整个画面跟着倒，像真的在栽；气泡慢半拍，晃两下才停
    const to = this.up ? 0 : clamp(this.bal, -3, 3), a = -Math.sign(to) * ([0, .15, .23, .29][Math.abs(to)] + .10 * this.skew), h = Math.min(dt, .033); if (!G.paused) { this.rv += ((a - this.roll) * 26 - this.rv * 4.6) * h; this.roll += this.rv * h; this.bv += ((clamp(to * .5, -1, 1) - this.ball) * 34 - this.bv * 5) * h; this.ball += this.bv * h; } this.tilt = this.roll / .060; G.lean = this.tilt;
    for(const k of ALL){
      const c=G.e.cyls[k],lit=this.on[k],hot=this.hot?.k===k;
      const g=this.glow[k]=damp(this.glow[k],lit?1:0,lit?9:6,dt),z=hot?1.25+.73*Math.sin(t*19):1;
      c.keep=.66*g;c.dim=.9*(1-g);
      if(hot)c.temp=1.21;else if(!lit)c.temp=Math.min(c.temp,.4);
      F.a[k].set(g*z*.9,.92*(1-g),-1,c.beat||0);F.b[k].set(0,0,0,0);
      if(hot&&Math.random()<dt*19)G.fx.spark(P(k,0,3.5,.8),4,2.6);
    }
    F.step(dt,G.near,0);
    this.airframe.frame(this);
    // 顶缸靠近故障牌，尤其是极宽的手机。只平移这一段的全景，不改变咬住后的手势坐标。
    if(!G.cur&&G.view==='all'&&['broken','choose','swap'].includes(this.phase)){
      const dy=clamp(G.hud.box.solid[1].b+23-G.scr(P(0,0,3.5,.66)).y,0,19);
      if(dy>0){G.cam.setViewOffset(G.w,G.h,G.ox,G.oy-dy,G.w,G.h);G.cam.updateMatrixWorld();}
    }
    if(this.phase==='ice'){
      // 沿机翼向外推近，冰在两片钢索之间打掉桨尖。慢镜跟着断木，回到全景再把工具交给玩家。
      const t=this.fly,k=sm(.01,.87,t)*(1-sm(1.78,2.45,t)),c=G.cam,at=V(5.94,.23,-3.45),n=V(1.23,.51,8.08);
      c.position.lerp(at.clone().add(n),k);c.quaternion.slerp(G.face(at,n.clone().normalize(),V(0,1,0)),k);
      c.setViewOffset(G.w,G.h,G.ox*(1-k),G.oy*(1-k),G.w,G.h);c.updateMatrixWorld();
      if(!this.hitIce){
        const a=(t-1.48)*TAU*.67;
        this.stub.step(k,a,0,0,true);G.e.propMat.uniforms.v.value=1-k;G.e.propMat.uniforms.a.value=-a;
      }
    }
    const bend=this.bend&&!this.bend.done;
    const rack=[...Array(Math.max(0,this.spare)).fill(0)];
    if(this.coolant>0||bend)rack.push(bend?Math.max(.24,this.coolant/RULE.cool):this.coolant/RULE.cool);
    this.rk.step(dt,rack,this.live&&!this.up&&!G.over&&G.near<.4&&G.view==='all');
    const q=clamp(s.x/s.len),z=this.up?-1.9:-1.5+1.42*q**2+.4*q*clamp((440-s.alt)/160,-.6,1);
    this.crest=damp(this.crest,z,2.4,dt);G.crest.step(this.crest,G.w/G.h);
    const u=G.e.propMat.uniforms;
    if(this.hitIce){
      if(this.released)this.angle+=dt*G.slow*G.rps*TAU;
      else if(this.phase==='fork'||this.prop==='short'){
        const a=this.indexed?sm(0,.65,this.t-this.indexed):0;this.angle=(1+a)*TAU/3;
      }else this.angle=sm(1.61,2.74,this.fly)*TAU/3;
      this.show3=damp(this.show3,this.released?(this.up?.03:.46):1,7,dt);
      this.stub.step(this.show3,this.angle,this.cuts,+!!this.pitched);
      u.cut.value=this.cuts===2?1:.66;u.v.value=1-this.show3;
      u.a.value=-this.angle;
      if(this.cuts===2)G.e.disc.scale.setScalar(.66);
    }
  }
  map() { return { tilt: clamp(this.roll * 2.2, -.9, .9) }; }
  // 结尾两秒半：镜头往后拉，机器让到上半边；雪岭过去，天亮开，露出山谷
  over(dt) {
    const t = this.fin += dt, c = G.cam, k = sm(0, 1.1, t), a = .055 * sm(0, .5, t) - .135 * sm(OVER - .1, OVER + 1, t), W = G.w, H = G.h, up = V(1, 0, 0), S = this.pass, y = G.sky.u.alt;
    c.position.addScaledVector(V(0, 0, 1).applyQuaternion(c.quaternion), (Math.max(G.dist * 1.04, 31.5) - G.dist) * k); c.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(up, a)); c.setViewOffset(W, H, G.ox * (1 - k), lerp(G.oy, H * .165, k) + H / 2 / Math.tan(c.fov * Math.PI / 360) * Math.tan(a), W, H); c.updateMatrixWorld();
    G.dawn = Math.max(G.dawn, .92 * sm(.2, 2, t)); this.a0 ??= y.value; y.value = lerp(this.a0, .30, sm(.3, 1.5, t)); Ep3.rim(sm(.4, 1.8, t)); S.step(t, G.dawn);
    if (!this.hit && t > OVER - .12) { this.hit = 1; G.shake = 9; A.whoosh(); }
  }
  // 右后方那盏轮廓灯临时当太阳用，挪到右边低处，照亮机器的金属；0 是原来的样子
  static rim(v) { Ep3.sun = v > 0; const l = Ep3.lamp ||= G.flame.m.parent.children.find(o => o.isDirectionalLight && !o.castShadow), c = Ep3.cold ||= { c: l.color.clone(), p: l.position.clone() }; l.color.setRGB(lerp(c.c.r, 8.5, v), lerp(c.c.g, 3.7, v), lerp(c.c.b, 1.1, v)); l.position.set(lerp(c.p.x, 11, v), lerp(c.p.y, 4.5, v), lerp(c.p.z, 5.5, v)); }

  draw(p){
    if(!this.live||this.up||this.film)return;
    const g=p.g;
    if(G.cur||G.view!=='all')return;
    if(this.phase==='ice')return;
    const T=G.hud.box.solid[1],compact=G.h<330||G.w<707;
    const y=T.b+(compact?34:45),width=Math.min(compact?146:175,G.w*.203);
    const x=G.w*.18;
    drawLevel(g,{x,y,width,height:compact?35:44,compact,tilt:clamp(this.ball,-1,1),danger:Math.max(this.skew,this.tied?0:this.slide),t:G.now});
    if(this.fume&&G.hud.tool===5&&!G.fog.air){
      const a=G.scr(P(7,0,2.42,.79));
      p.arrow(a.x,a.y,4,.42);
    }
    const h=this.hot,hot=h?.fault||(this.bend&&!this.bend.done&&!this.bend.st?this.bend:null);
    if(hot){
      const s=G.scr(hot.hole()),r=compact?26:30;
      const t=h?h.t/h.all:this.bendTime/(G.hard?6.8:8.8);
      for(const [w,c,q] of [[7,'rgba(8,14,16,.85)',1],[4,'#ff5c3a',clamp(t)]]){
        g.lineWidth=w;g.strokeStyle=c;g.beginPath();g.arc(s.x,s.y,r,-TAU/4,-TAU/4+TAU*q);g.stroke();
      }
    }
  }
  dispose(){
    super.dispose();this.pass?.hide();this.rk?.hide();this.stub?.step(0);G.e.still(0);Ep3.rim(0);
    G.e.propMat.uniforms.cut.value=1;G.e.disc.scale.setScalar(1);
  }
  start(){
    super.start();Ep3.rim(0);const S=G.flame.m.parent;
    this.pass=Ep3.pass ||= new Pass(S,()=>G.ep instanceof Ep3&&!!G.ep.up);
    this.rk=Ep3.rack ||= new Rack(S,G.e.cyls[0].plug);this.stub=Ep3.stub ||= new Stub(S);
    this.airframe=new Airframe(G);
  }
}
