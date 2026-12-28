// 机车专属的是动轮相位、锅炉的代价和哪一处先露出来。工具和手势交给 chain。
import { V, TAU, clamp, mod } from '../kit.js';
import { Fault, Hot, Weld, WELD, CHILL, qt } from '../chain.js';
import { Xray } from '../xray.js';
import { S as A } from './audio.js';
import { L, crankXY } from './layout.js';
import { IW, GR, TO, LN, XR, PU } from './tools.js';
import { G } from './game.js';

const turn=(n=1.6)=>({k:IW,m:'turn',n,h:'顺时针画圈'});
const frost={k:LN,m:'paint',v:.72,h:'来回喷，冻脆炉渣'};
const scan={k:XR,m:'scan',h:''};
const pull={k:GR,m:'pull',d:87,way:0,h:'向右拉'};
const tap={k:IW,m:'tap',n:3,h:'圈合拢时敲'};
const bite=k=>G.body[k];
const glow=(f,p=.68)=>{
  if(!f.done)f.part()?.material.emissive.setRGB((p+.22*Math.sin(G.now*8))*(1-f.p*.65),.058,.004);
};
const clear=f=>f.part()?.material.emissive.setRGB(0,0,0);

class Part extends Fault {
  constructor(name,label,load,steps,opt={}){
    super({id:name,label,load,steps,pos:V(...L[name]),jet:0,...opt});
  }
  part(){return bite(this.id);}
  upd(dt){super.upd(dt);glow(this);}
  gone(){clear(this);}
}

export class Nut extends Part {
  constructor(){super('Nut','汽管松了',1.65,[turn(1.75)],{jet:.1});}
}

export class Block extends Part {
  constructor(){super('Block','轴箱起火',1.55,[{k:LN,m:'paint',v:.48,hot:true,h:'来回喷，扑灭火苗'}],{fire:true});}
  get sprayBoost(){return G.sim.release?1.46:1;}
  upd(dt){super.upd(dt);if(G.held!==this&&!this.done)this.p=Math.max(0,this.p-.07*dt);}
}

export class Cup extends Part {
  constructor(){
    super('Cup','轴瓦缺油',1.45,[
      {k:PU,m:'pump',dir:1,oil:'old',h:'向右下拉，抽旧油'},
      {k:PU,m:'pump',dir:-1,oil:'new',h:'向左上推，注新油'},
    ]);
  }
  born(){G.body.oil(.72,true);}
  left(i){if(!i){G.body.oil(0);this.label='补新油';}}
  on(){G.body.oil(this.st?this.p:.72*(1-this.p),!this.st);}
  gone(){super.gone();G.body.oil(1);}
}

// 冻脆的炉渣只在浅蓝色的时间窗里能敲碎，错过了保留已打断的部分。
export class Grate extends Hot {
  constructor(){
    super({label:'炉渣堵风门',load:1.20,pos:V(...L.Grate),secs:G.hard?6:8.8,late:'又热了',steps:[
      frost,{k:IW,m:'tap',n:2,h:'趁冷敲两下'},pull,
    ]});
  }
  part(){return G.body.slag;}
  born(){this.part().visible=true;this.put(null);}
  put(p){this.part().position.copy(p||this.hole());}
  tint(){
    const cold=this.prep?this.heat:this.warm?this.hot/this.secs:0;
    this.part().material.emissive.setRGB(.39*(1-cold),.056+cold*.59,.006+cold*.95);
    this.part().rotation.z=this.out*.82;
  }
  left(i){
    super.left(i);
    this.label=i===0?'敲碎炉渣':'夹出炉渣';
    if(i===1)G.fx.spark(this.hole(),12,2,[1.1,3.8,6]);
  }
  cooled(){this.label='炉渣堵风门';}
  gone(){this.part().visible=false;G.body.damper=G.now+.82;}
  draw(o){if(this.s.m==='tap')o.p.hot=undefined;super.draw(o);}
}

export class Relief extends Hot {
  constructor(){
    super({label:'安全阀咬死',load:1.17,pos:V(...L.Relief),secs:G.hard?6.3:9.2,steps:[
      {k:TO,m:'hold',v:.69,fire:true,h:'按住，烧热安全阀',or:{...turn(6.6),dir:-1,h:'逆时针硬拧',t:[5,8,12]}},
      {...turn(1.36),dir:-1,h:'趁热逆时针拧开'},
    ]});
  }
  part(){return G.body.Relief;}
  tint(){
    const v=this.warm?this.hot/this.secs:this.heat;
    this.part().material.emissive.setRGB(.11+v*2.7,.024+v*.25,.005);
    this.label=this.warm?'趁热拧开':'安全阀咬死';
  }
  strain(){G.fx.spark(this.hole(),3,1);}
  gone(){
    clear(this);
    if(this.done||this.st>=1)G.sim.press=Math.max(.27,G.sim.press-.16);
  }
}

export class Nozzle extends Part {
  constructor(){super('Nozzle','缸盖烫红',1.72,[CHILL,turn(1.3)],{jet:.088});}
  left(i){if(i===0)this.label='拧紧缸盖';}
  upd(dt){
    super.upd(dt);if(this.done)return;
    const v=this.st?0:1-this.p;
    this.part().material.emissive.setRGB(.04+v*1.65,.024+v*.09,.23*(1-v));
  }
}
export class Seam extends Weld {
  constructor(bridge=false){
    // 桥上裂在前一次焊道下方。留下第一条焊疤，让玩家看见新破口。
    const line=bridge?[[3.24,.56,1.18],[3.60,.425,1.18],[3.94,.505,1.18],[4.32,.38,1.18]]:L.Seam;
    super({label:'汽室裂开',load:1.81,jet:.16,steps:[WELD,CHILL]},line.map(q=>V(...q)),0,.021);
  }
  born(){this.split();}
  upd(dt){super.upd(dt);this.label=this.red?'焊道发红':'汽室裂开';}
}

export class Pin extends Part {
  constructor(restart=false,pipe=false){
    super(pipe?'Sand':'Pin',pipe?'沙管堵了':restart?'车轮转不动':'连杆销松了',pipe?1.28:1.73,
      [{...tap,n:pipe?2:3,h:pipe?'圈合拢时敲，敲两下':'圈合拢时敲，共三下'}],
      {beat:true,err:0,last:-Infinity,hit:0,restart,fix:5.6});
  }
  // 顺时针一圈的四分之一处，摇柄在最低点。镜头对着销，咬住以后目标不漂。
  hole(){const [x,y]=crankXY(G.turn);return V(L.Pin[0]+x,L.Pin[1]+y,L.Pin[2]);}
  phase(){return mod(G.turn-.25,1);}
  late(){const f=this.phase();return(f>.5?f-1:f)/Math.max(.12,G.pace());}
  down(){
    const dt=this.late(),e=Math.abs(dt),lap=Math.round(G.turn-.25);
    this.touched=1;
    if(lap===this.last||e>(G.hard?.165:.227)){
      this.bad=Math.min(2,this.bad+.55);A.slip();
      G.note(lap===this.last?'等下一拍':dt<0?'早了':'晚了',this.hole(),1);
      return false;
    }
    const n=this.s.n;this.last=lap;this.err+=e;this.p=++this.hit/n;
    G.knock(this);A.clang(e<.10?.93:.54);
    if(this.restart)G.sim.press=clamp(G.sim.press+.13);
    if(this.hit>=n)this.next(this.err/n<.093?4:this.err/n<.137?3:2);
    return false;
  }
  draw(o){
    const p=o.at(this),r=o.mark(p,this);
    o.p.beat(p.x,p.y,r,1-this.phase(),this.hit,this.s.n,Math.abs(this.late())<.12);
  }
}
export class Sand extends Pin {
  constructor(){super(false,true);}
  hole(){return this.pos.clone();}
}

export const bore=i=>V(L.bores[i],L.boreY,L.boreZ+.085);
// 摆动却转不起来的分汽阀，在两个不同现场分别需要替换阀芯和拆除渡鸦的封锁件。
class Hidden extends Fault {
  constructor(final,steps){
    const which=Math.floor(Math.random()*L.bores.length),pos=bore(which);
    super({label:final?'主阀卡住了':'烟囱冒白汽',pos,blind:1,final,inner:which,steps,
      load:final?1.08:1.49,jet:final?0:.068});
    this.x=new Xray(this,{
      a:bore(0),b:bore(4),pos,view:'all',kind:'steam',half:.60,keep:.55,near:.51,
      ready:()=>!G.cur&&!G.reveal,
      hint:'用探针扫锅炉。',hint2:final?'对准锁，别松手。':'对准只晃不转的阀，别松手。',
      beat:v=>A.nz(.069,1750+1570*v,1.6,.066+.31*v,850),
    });
  }
  upd(dt){
    if(this.x.upd(dt)){
      this.blind=0;G.hud.cancel();this.next(qt(this.x.tw,[6,10,16]));
      G.aim(this);G.used++;G.miss+=this.x.miss;
    }
    if(this.done){this.dead=this.x.o<=0;return;}
    super.upd(dt);
  }
  gone(){this.x.shut=1;G.body.resetValve();}
}
export class Cart extends Hidden {
  constructor(){
    super(false,[scan,pull,{k:GR,m:'fit',want:'valve',h:'向左推回阀芯'}]);
    this.off=V(.59,.02,.12);
  }
  left(i){
    if(i===0){this.label='拔出阀芯';G.yell('换阀芯！','alert');}
    if(i===1){this.label='装入阀芯';G.body.pulled=true;G.body.carrier.visible=false;}
  }
  put(p){
    const o=G.body.carrier;
    if(!p){o.visible=false;G.body.pulled=this.st===2;return;}
    G.body.pulled=true; o.visible=true; o.position.copy(p);
  }
}
export class Core extends Hidden {
  constructor(){
    super(true,[scan,{...turn(1.3),dir:-1,h:'逆时针松扣'},
      {k:TO,m:'trace',v:21,fire:true,h:'沿虚线割断锁片'},pull]);
    const p=this.pos;this.ws=2;
    this.cutline([p.clone().add(V(-.31,-.02,.154)),p.clone().add(V(.00,.09,.154)),p.clone().add(V(.31,-.02,.154))],.017);
  }
  part(){return G.body.lock;}
  a(){return this.st===this.ws?this.at(this.i):this.hole();}
  left(i){
    if(i===0){this.label='松开锁扣';G.yell('阀里藏着把锁！','alert');}
    if(i===1){this.label='切断锁片';G.body.lock.visible=false;}
    if(i===2){this.label='夹出锁片';G.body.strap.visible=false;G.fx.spark(this.hole(),12,2.6);}
  }
  put(p){G.body.ring.position.copy(p||this.hole());}
  on(){if(this.st===this.ws)G.body.strap.scale.x=Math.max(.035,1-this.p);}
}

// 渡鸦给铜笛塞了铆钉。先逆拧退丝，再夹出铆钉，回笛时从真实笛口排汽。
export class Bell extends Part {
  constructor(){
    super('Bell','汽笛堵了',1.39,[{...turn(1.42),dir:-1,h:'逆时针拧开'},pull]);
  }
  born(){this.part().visible=true;}
  left(i){if(i===0)this.label='夹出塞钉';}
  put(p){this.part().position.copy(p||this.pos);}
  gone(){super.gone();this.part().visible=false;}
}

// 试刹和停靠用同一只风缸。针跟真实推拉行程摆动；风缸供气参与停车距离。
export class Brake extends Part {
  constructor(check=false){
    const fill={k:PU,m:'pump',dir:-1,oil:'air',h:'向左上推，打足气'};
    super('Brake',check?'刹车缺气':'刹车积水',1.22,check?[fill]:[
      {k:PU,m:'pump',dir:1,oil:'old',h:'向右下拉，抽积水'},fill,
    ],{check});
    this.before=G.sim.route.air;
  }
  on(){
    const d=G.sim.route;
    d.air=this.check?this.before+(1-this.before)*this.p:this.st?this.p:this.before*(1-this.p);
  }
  left(i){
    if(!this.check&&!i)this.label='给刹车打气';
    else G.sim.route.air=1;
  }
}

// 风缸拉杆卡在锁舌上。到站后用同一工位锁定停车闸。
export class Hitch extends Part {
  constructor(park=false){
    super('Hitch',park?'锁紧停车闸':'刹车被锁',1.38,park?[turn(1.6)]:[
      {...turn(1.46),dir:-1,h:'逆时针松开'},pull,
    ],{park});
  }
  born(){this.part().position.copy(this.pos);this.part().visible=true;}
  left(i){if(!this.park&&!i)this.label='拉出锁舌';}
  put(p){this.part().position.copy(p||this.pos);}
  gone(){super.gone();this.part().visible=this.park;}
}
