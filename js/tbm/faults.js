import { V, mod } from '../kit.js';
import { Fault, Hot, Weld, WELD, CHILL, qt } from '../chain.js';
import { Xray } from '../xray.js';
import { S as A } from './audio.js';
import { L, rail } from './layout.js';
import { IW, GR, TO, LN, XR, PU } from './tools.js';
import { G } from './game.js';

const turn=(n=1.46)=>({k:IW,m:'turn',n,h:'顺时针画圈'});
const pull={k:GR,m:'pull',d:86,way:0,h:'向右拉'};
const tap={k:IW,m:'tap',n:3,h:'圈合拢就敲，共三下'};
const scan={k:XR,m:'scan',h:''};
const dark=f=>f.part()?.material.emissive.setRGB(0,0,0);
// 这会儿动不了：手里的工具弹开，坏处还在原地，看清原因再来
export function refuse(f,text){
  G.note(text,f.hole(),1);A.slip();G.hud.buzz([14,40,14]);f.bad+=.15;G.free();
}
class Part extends Fault {
  constructor(id,label,load,bias,steps,opt={}){
    super({id,label,load,bias,steps,pos:V(...L[id]),...opt});
  }
  part(){return G.body[this.id];}
  upd(dt){
    super.upd(dt);
    if(!this.done)this.part().material.emissive.setRGB((.61+.25*Math.sin(G.now*7))*(1-this.p*.65),.072,.009);
  }
  gone(){dark(this);}
}
export class Ram extends Part{
  constructor(){super('Ram','油缸松了',1.05,-.023,[turn()]);}
  born(){G.body.Ram.position.z+=.087;}
  on(){G.body.Ram.position.z=L.Ram[2]+.087*(1-this.p);}
  gone(){super.gone();G.body.Ram.position.z=L.Ram[2];}
}
export class Gate extends Part{
  constructor(){super('Gate','排土口堵了',1.16,.026,[{k:PU,m:'pump',dir:1,oil:'mud',h:'向右下拉，抽泥'}]);}
  born(){G.body.gatePlug(1);}
  on(){G.body.gatePlug(1-this.p);}
  gone(){super.gone();G.body.gatePlug(0);}
}
export class Oil extends Part{
  constructor(){
    super('Oil','油路堵了',1.26,-.021,[
      {k:PU,m:'pump',dir:1,oil:'old',h:'向右下拉，抽旧油'},
      {k:PU,m:'pump',dir:-1,oil:'new',h:'向左上推，注新油'},
    ]);
  }
  born(){G.body.oil(.82,true);}
  left(i){if(i===0){G.body.oil(0);this.label='补新油';}}
  on(){G.body.oil(this.st?this.p:.82*(1-this.p),!this.st);}
  gone(){super.gone();G.body.oil(1);}
}
export class Plate extends Part{
  constructor(){
    super('Plate','管片卡扣断了',1.37,-.011,[pull,{k:GR,m:'fit',want:'clamp',h:'把卡扣推回圈里'}]);
    this.off=V(.62,.02,.14);
  }
  born(){this.part().rotation.z=-.51;}
  left(i){if(!i){this.label='换卡扣';this.part().visible=false;}}
  put(p){
    const a=this.part();a.visible=!!p||!this.st;
    a.position.copy(p||this.hole());
    if(this.st){a.rotation.z=0;a.material.emissive.setRGB(.032,.122,.069);}
  }
  gone(){super.gone();const a=this.part();a.position.copy(this.hole());a.rotation.z=0;a.visible=true;}
}

// 泥饼堵住螺旋机。敲击只在冷冻后奏效，回温再冻仍保留已敲破的部分。
export class Clay extends Hot{
  constructor(){super({label:'螺旋机结泥',load:1.42,bias:.025,pos:V(...L.Clay),secs:G.hard?5.64:8.5,late:'泥又软了',
    steps:[{k:LN,m:'paint',v:.68,h:'来回喷，冻硬泥块'},{...tap,n:2,h:'敲碎泥饼'}]});}
  part(){return G.body.mud;}
  born(){this.part().visible=true;this.part().scale.setScalar(1);}
  tint(){
    const cold=this.prep?this.heat:this.hot/this.secs;
    this.part().material.emissive.setRGB(.24*(1-cold),.036+cold*.56,.004+cold*.91);
    this.part().scale.setScalar(1-this.out*.43);
  }
  left(i){super.left(i);this.label='敲碎泥饼';if(i===1)G.fx.spark(this.hole(),11,2,[1,3.6,6]);}
  cooled(){this.label='螺旋机结泥';}
  gone(){this.part().visible=false;}
  draw(o){if(this.s.m==='tap')o.p.hot=undefined;super.draw(o);}
}
export class Joint extends Hot{
  constructor(){
    super({label:'接头卡死',load:1.4,bias:.02,pos:V(...L.Joint),secs:G.hard?6.26:9,
      steps:[{k:TO,m:'hold',v:.72,fire:true,h:'按住，烧热接头',or:{...turn(6.85),dir:-1,h:'逆时针硬拧',t:[5,8,12]}},
             {...turn(1.46),dir:-1,h:'趁热逆时针拧'}]});
  }
  part(){return G.body.Joint;}
  tint(){
    const v=this.warm?this.hot/this.secs:this.heat;
    this.part().material.emissive.setRGB(.23+v*2.4,.038+v*.19,.006);
    this.label=this.warm?'趁热拧开':'接头卡死';
  }
  strain(){G.fx.spark(this.hole(),3,1);}
  gone(){dark(this);}
}

// 吹凉前焊道会再次开裂。压力仍高时，切回排土能缩短泥雾持续时间。
export class Seam extends Weld{
  constructor(){
    const p=V(...L.Seam),P=[[-.54,.16],[-.34,-.071],[-.19,.045],[.041,-.065],[.31,.053],[.47,-.14]];
    super({label:'隔板漏浆',load:1.5,bias:-.028,steps:[WELD,CHILL],secs:G.hard?6:8.5},
      P.map(([x,y])=>p.clone().add(V(x,y,0))),0,.022);
  }
  born(){G.body.seams.clear();this.split();}
  upd(dt){
    super.upd(dt);this.label=this.red?'焊道发红':'隔板漏浆';
    if(!this.done&&!this.red&&Math.random()<dt*6)G.fx.oil(this.mid(this.p+(1-this.p)*Math.random()),1,V(.17,-.26,.17),.9);
  }
}
export class Head extends Part{
  constructor(restart=false,opt={}){
    super('Head',restart?'刀盘停了':'刀盘跳了',1.34,0,[tap],{restart,beat:true,err:0,last:-Infinity,hit:0,fix:5.3,...opt});
  }
  phase(){return mod(this.cycles(),1);}
  cycles(){return G.turn;}
  freq(){return G.pace();}
  late(){const f=this.phase();return (f>.5?f-1:f)/this.freq();}
  down(){
    const dt=this.late(),e=Math.abs(dt),lap=Math.round(this.cycles());
    this.touched=1;
    if(lap===this.last||e>(this.inside==='knock'?(G.hard?.115:.165):(G.hard?.16:.23))){
      this.bad=Math.min(2,this.bad+.55);A.slip();
      G.note(lap===this.last?'等下一拍':dt<0?'早了':'晚了',this.hole(),1);return false;
    }
    this.last=lap;this.err+=e;this.p=++this.hit/3;
    if(this.inside==='knock'){A.rap(1);G.hud.buzz(24);G.kick=1;}
    else{G.knock(this);A.clang(e<.10?.92:.55);G.body.kick=1;}
    if(this.restart)G.sim.opening=this.hit/3;
    if(this.hit>=3)this.next(this.err/3<.093?4:this.err/3<.14?3:2);
    return false;
  }
  draw(o){
    const p=o.at(this),r=o.mark(p,this);
    o.p.beat(p.x,p.y,r,1-this.phase(),this.hit,3,Math.abs(this.late())<.12);
  }
}

// 藏在壳里的坏处。low 是下面那排检修盖，否则是上面那排阀；inside 决定镜框里看见什么。坏的那一格每局不同。
export class Hidden extends Fault{
  constructor({low=false,inside=low?'beam':'valves',steps,hint,hint2,beat,...o}){
    const inner=Math.floor(Math.random()*4),pos=V(...rail(low,inner));
    super({pos,blind:1,low,inside,inner,steps:[scan,...steps],load:1.1,bias:0,...o});
    this.x=new Xray(this,{a:V(...rail(low,0)),b:V(...rail(low,3)),pos,view:'all',kind:inside,
      half:low?.43:.52,keep:low?.49:.51,near:.51,
      ready:()=>!G.cur,hint:hint||'用探针扫一遍。',hint2,
      beat:beat||(v=>A.nz(.064,1140+1850*v,1.8,.071+.29*v,466))});
  }
  born(){G.body.inside(this);}
  upd(dt){
    if(this.x.upd(dt)){
      this.blind=0;G.hud.cancel();this.next(qt(this.x.tw,[6,10,16]));
      G.aim(this);G.used++;G.miss+=this.x.miss;
    }
    if(this.done){this.dead=this.x.o<=0;return;}
    super.upd(dt);
  }
  gone(){this.x.shut=1;G.body.section.clear();}
}
export {pull,tap,turn,dark};
export class Nail extends Hidden{
  constructor(){super({label:'油缸不动了',load:1.22,bias:-.014,hint2:'对准不转的阀，别松手。',steps:[{...pull,h:'向右拉，拔出铁钉'}]});}
  left(i){if(i===0)this.label='铁钉卡住了';}
  put(p){G.body.moveInside(G.body.snag,p||this.hole());}
}
// 渡鸦夹在表管上的夹子。夹着它，指针就不说实话
export class Clip extends Hidden{
  constructor(){super({inside:'clip',label:'查查表管',load:.9,hint:'用探针找夹子。',hint2:'对准红爪，别松手。',steps:[{...pull,h:'向右拉，拽掉夹子'}]});}
  left(i){if(i===0)this.label='表管上有夹子';}
  put(p){G.body.moveInside(G.body.coin,p||this.hole());}
}
export class Core extends Hidden{
  constructor(){
    super({low:true,label:'刀盘卡死',load:1.07,hint2:'对准钢索，别松手。',
      steps:[{k:TO,m:'trace',v:19,fire:true,h:'沿虚线慢慢割'},{...pull,h:'向右拉，拽掉夹子'}]});
    this.ws=1;
    // 横向钢索，沿垂直于绳股的斜线切入。
    this.cutline([V(-.174,-.175,.104),V(.194,.183,.104)].map(q=>q.add(this.pos)),.016);
  }
  a(){return this.st===this.ws?this.at(this.i):this.hole();}
  left(i){
    if(i===0){this.label='钢索缠住了';G.yell('沿虚线往右上割！','alert');}
    if(i===1){this.label='底下还有个夹子';G.body.cable.visible=false;G.fx.spark(this.hole(),11,2.58);}
  }
  put(p){G.body.moveInside(G.body.coin,p||this.hole());}
}
