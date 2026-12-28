// 每件工具只有一套动作。坏一处拖累多少，写在 sim.js 的 EFF 里。
import { V, mod } from '../kit.js';
import { Fault, Hot, Weld, WELD, CHILL, qt } from '../chain.js';
import { Xray } from '../xray.js';
import { S as A } from './audio.js';
import { L, bore, slot, phase } from './layout.js';
import { IW, GR, TO, LN, XR, PU } from './tools.js';
import { G } from './game.js';

const turn=(n=1.62)=>({k:IW,m:'turn',n,h:'顺时针画圈'});
const scan={k:XR,m:'scan',h:''};
const pull={k:GR,m:'pull',d:82,way:0,h:'向右拉出'};
const suck={k:PU,m:'pump',dir:1,oil:'old',h:'右下拉，抽旧油'};
const tap=n=>({k:IW,m:'tap',n,h:n===1?'黄叶过圈，敲一下':'黄叶过圈，敲三次'});
const clear=f=>f.part()?.material.emissive.setRGB(0,0,0);

class Part extends Fault {
  constructor(id,label,load,steps,opt={}){
    super({id,label,load,steps,pos:V(...L[id]),...opt});
  }
  part(){return G.body[this.id];}
  upd(dt){
    super.upd(dt);
    if(!this.done)this.part().material.emissive.setRGB((.72+.18*Math.sin(G.now*10))*(1-this.p*.76),.063,.005);
  }
  gone(){clear(this);}
}
export class Lock extends Part {
  constructor(){super('lock','气管松了',1.19,[turn(1.81)]);}
}
export class Pump extends Part {
  constructor(){
    super('oil','油变黑了',1.23,[suck,{k:PU,m:'pump',dir:-1,oil:'new',h:'左上推，注新油'}],{cooling:.08});
  }
  born(){G.body.fill(.76,true);}
  left(i){if(!i){this.label='换新油';G.body.fill(0);}}
  on(){G.body.fill(this.st?this.p:.76*(1-this.p),!this.st);}
  gone(){super.gone();G.body.fill(1);}
}
export class Burn extends Part {
  constructor(){super('jet','喷口起火',1.58,[{...CHILL,v:.46,h:'涂满火区，灭火'}],{fire:1,cooling:.19});}
  get sprayBoost(){return G.sim.ease?1.47:1;}
  upd(dt){
    super.upd(dt);if(this.done)return;
    if(G.held!==this)this.p=Math.max(0,this.p-.073*dt);
    this.part().material.emissive.setRGB(2.3*(1-this.p),.16,.013);
  }
}
export class Seal extends Part {
  constructor(){super('seal','轴承发烫',1.41,[CHILL,turn(1.23)],{cooling:.14});}
  hint(){return this.chill&&!this.st&&G.rule.block(this)?[LN,'还太烫，霜挂不住']:super.hint();}
  left(i){if(i===0)this.label='拧紧轴盖';}
  upd(dt){
    super.upd(dt);if(this.done)return;
    const v=this.st?0:1-this.p;
    this.part().material.emissive.setRGB(.05+v*1.42,.09+v*.08,.27*(1-v));
  }
}
export class Lip extends Part {
  constructor(id='lip',label='进气口卡住'){super(id,label,1.46,[pull]);}
  born(){this.put(null);this.part().visible=true;}
  put(p){this.part().position.copy(p||this.pos);}
  gone(){super.gone();this.part().visible=false;}
}
// 无人机撒的拖网，挂在进气口边上。夹住往外一拉，整张跟着手走
export class Net extends Lip {
  constructor(){
    super('net','进气口缠网');
    this.steps=[{...pull,d:102,h:'夹住绳结，向右拉'}];
  }
  // 风扇一慢下来，绳结自己就松。顶着油门也咬得住，只是拉不动。
  get free(){return G.sim.ease&&G.sim.rpm<.80;}
  hint(){return this.free?super.hint():[GR,G.sim.ease?'绳结正在松':'网绷得太紧，拉不动'];}
}
export class Gate extends Hot {
  constructor(){
    super({id:'gate',label:'阀门卡死',load:1.16,pos:V(...L.gate),secs:G.hard?6.3:9.37,cooling:.09,steps:[
      {k:TO,m:'hold',v:.64,fire:true,h:'按住，烧热阀门',or:{...turn(6.62),dir:-1,h:'逆时针硬拧',t:[5,8,12]}},
      {...turn(1.46),dir:-1,h:'趁热逆时针拧'},
    ]});
  }
  part(){return G.body.gate;}
  tint(){
    const v=this.warm?this.hot/this.secs:this.heat;
    this.part().material.emissive.setRGB(.22+v*2.64,.045+v*.25,.007);this.label=this.warm?'趁热拧开':this.name||'阀门卡死';
  }
  strain(){G.fx.spark(this.hole(),4,1.04);}
  gone(){clear(this);}
}

export class Duct extends Weld {
  constructor(wet=false){
    super({wet,kind:wet?'line':'duct',label:wet?'油管漏油':'气管裂开',load:wet?1.75:1.36,fire:wet?.78:.15,cooling:.13,
      steps:wet?[{...suck,h:'右下拉，吸走积油'},WELD,CHILL]:[WELD,CHILL]},L.seam.map(p=>V(...p)),+wet,.022);
  }
  born(){G.body.seams.clear();if(this.wet)G.body.spill(1);else this.split();}
  left(i){super.left(i);if(this.wet&&i===0){this.split();G.body.spill(0);}}
  on(j){if(this.wet&&!this.st)G.body.spill(1-this.p);else super.on(j);}
  upd(dt){
    super.upd(dt);
    this.label=this.red?'焊缝发红':!this.wet?'气管裂开':this.st?'补上油管':'油管漏油';
  }
  gone(){super.gone();G.body.spill(0);}
}
export class Line extends Duct {constructor(){super(true);}}

// 相位来自低压轴。早了、晚了、同一片连续敲都不算。已经敲准的次数保留。
class Timing extends Fault {
  get beat(){return this.s.m==='tap';}
  phase(){return mod(G.turn+phase(this.inner),1);}
  late(){const v=this.phase();return (v>.5?v-1:v)/G.pace();}
  down(x,y){
    if(!this.beat)return super.down(x,y);
    this.touched=1;
    const dt=this.late(),e=Math.abs(dt),lap=Math.round(G.turn+phase(this.inner));
    const fast=this.fast;
    if(fast||lap===this.last||e>(G.hard?.151:.225)){
      // 每敲一下都有回话。刚咬住的那一下敲偏了只提醒，不扣分。
      if(this.bt!==G.now){this.bad=Math.min(2,this.bad+.55);G.miss++;}
      A.slip();G.note(fast?'转太快':lap===this.last?'等下一圈':dt<0?'早了':'晚了',this.hole(),1);return false;
    }
    this.last=lap;this.err=(this.err||0)+e;this.hit=(this.hit||0)+1;this.p=this.hit/this.s.n;
    G.knock(this);A.clang(e<.09?.92:.54);G.sim.rattle=Math.max(0,G.sim.rattle-.21);
    if(this.hit>=this.s.n)this.next(this.err/this.hit<.091?4:this.err/this.hit<.149?3:2);
    return false;
  }
  get fast(){return !G.sim.ease||G.sim.rpm>.733;}
  hint(){return this.beat&&this.fast?[IW,G.sim.ease?'风扇正在慢下来':'转太快，敲不准']:super.hint();}
  draw(o){
    if(!this.beat){super.draw(o);return;}
    const p=o.at(this),r=o.mark(p,this);
    o.p.beat(p.x,p.y,r,1-this.phase(),this.hit||0,this.s.n,Math.abs(this.late())<.125&&!this.fast);
  }
}
class Hidden extends Timing {
  constructor(final,steps){
    const which=Math.floor(Math.random()*5),pos=(final?slot:bore)(which);
    super({label:final?'查风扇异物':'查断叶',pos,blind:1,axial:final,final,inner:which,steps,load:final?1.04:1.45});
    this.x=new Xray(this,{
      ...(final?{pts:[0,1,2,3,4].map(slot)}:{a:bore(0),b:bore(4)}),
      pos,view:'all',kind:final?'disk':'rail',half:final?.47:.59,keep:final?.52:.56,near:.46,
      ready:()=>!G.cur,
      hint:final?'用探针扫风扇下半圈。':'用探针扫底下一排。',hint2:final?'找到黑盒，按住别松。':'有只叶轮不转，按住它。',
      beat:v=>A.nz(.067,1450+1610*v,1.73,.071+.29*v,813),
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
  gone(){this.x.shut=1;G.body.release();}
}
export class Core extends Hidden {
  constructor(){super(true,[scan,tap(1),pull]);}
  left(i){
    if(i===0){
      G.slot=this.inner;G.sim.index=true;
      this.label='敲开锁片';G.yell('是个黑盒，卡在桨叶根上。','alert');
    }
    if(i===1){this.label='夹出追踪器';G.fx.spark(this.hole(),11,1.7);}
  }
  gone(){super.gone();if(this.done&&G.state==='play')G.rule.caught(this.pos);}
  put(p){G.body.bug.position.copy(p||this.hole());}
}
// 进气口整圈冰壳。裂纹没连成一圈之前，敲只能震下一点冰屑。
export class Crust extends Fault {
  constructor(){super({id:'crust',label:'整圈冻死',load:1.5,pos:V(...L.lip),steps:[{k:IW,m:'tap',n:4,h:'冰裂了，敲四下',t:[2.6,4.6,9]}]});}
  hint(){return G.rule.crack>=1?super.hint():[IW,'裂纹还没连成一圈'];}
  upd(dt){super.upd(dt);this.label=G.rule.crack>=1?'冰裂了':'整圈冻死';}
  on(){G.fx.spark(this.hole(),16,2.6,[2.4,4.4,6]);G.body.guest.shards(G.fx,this.hole(),9,2);}
}
// 点火口。转速不够就点，只冒一股白烟。
export class Ignite extends Fault {
  constructor(){super({id:'plug',label:'点火口',load:.2,pos:V(...L.plug),steps:[{k:TO,m:'hold',v:1,fire:true,h:'按住，点火'}]});}
  part(){return G.body.plug;}
  hint(){return G.rule.ready?super.hint():[TO,'转速还不够'];}
  down(x,y){
    if(!G.rule.ready){this.p=0;G.rule.puff(this);return false;}
    return super.down(x,y);
  }
  hold(...a){
    if(!G.rule.ready){this.p=0;G.rule.puff(this);G.drop(.8);return;}
    super.hold(...a);
  }
  upd(dt){
    super.upd(dt);if(this.done)return;
    const v=G.rule.ready?.7+.3*Math.sin(G.now*13):.15;
    this.part().material.emissive.setRGB(.2*v,.9*v,1.4*v);
    if(G.held===this&&Math.random()<dt*30)G.fx.spark(this.hole(),3,1.6,[3,5,9]);
  }
  gone(){clear(this);if(this.done)G.rule.light();}
}
// 手空着时可以给轴承喷一层冷。不算故障，不计分，凉下来 8 度，歇八秒才能再喷。
export class Rest extends Fault {
  constructor(){super({id:'rest',label:'给轴承降温',load:0,pos:V(...L.seal),steps:[{k:LN,m:'paint',v:.70,h:'来回涂，给轴承降温'}]});}
  next(){
    this.coat=null;this.done=true;G.drop(.25);A.seat();
    G.sim.heat=Math.max(.2,G.sim.heat-.08);G.note('凉了 8 度',this.hole(),3);G.fx.steam(this.hole(),9,{a:.4,s1:.6,life:.8});
  }
}
