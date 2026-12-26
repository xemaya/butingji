// 每个故障只关心共用 Grip 送来的虚拟指针。画面、声音和判定读同一根摆轴的相位。
import { V, TAU, clamp, mod } from '../kit.js';
import { S as A } from './audio.js';
import { L } from './layout.js';
import { G } from './game.js';
import { toolFor } from './tools.js';

class Fault {
  constructor(key, by, label, load, drift, secs) {
    Object.assign(this,{key,by,label,load,drift,secs,p:0,t:0,st:0,used:0,bad:0,done:false});
  }
  a() { return V(...L[this.key]); }
  get part() { return G.body[this.key]; }
  need(){ return toolFor(this.by); }
  upd(dt) {
    this.t+=dt;if(G.held===this)this.used+=dt;
    if(this.hid)return;
    const heat=(G.cur===this||!G.cur&&G.first()===this?1:.46)*(1-this.p*.75);
    this.part.visible=true;
    this.part.material.emissive.setRGB(.50+.24*Math.cos(G.turn*TAU),.053,.005).multiplyScalar(heat);
  }
  finish(q) {
    if(this.done)return;
    this.done=true;this.p=1;
    this.part.material.emissive.set(0);
    if(this.by==='trace'||this.by==='hold'||this.slot!=null)this.part.visible=false;
    const grade=clamp(q-this.bad,1,4);
    A.seat();G.sim.repair(grade);G.rate(grade,this.a());
  }
  slip(text) {
    this.bad=Math.min(2,this.bad+1);
    A.slip();G.note(text,this.a());
  }
  draw(pen,s,r) {
    pen.mark(s.x,s.y,r,true);if(this.p>0)pen.gauge(s.x,s.y,r,this.p);
  }
}

export class Nut extends Fault {
  constructor(reverse=false) {
    super(reverse?'Stop':'Nut','turn',reverse?'右轴咬死':'左轴松了',1.3,reverse?-.059:.048,3);
    this.way=reverse?-1:1;this.text=reverse?'逆时针松开':'顺时针画圈';
  }
  down(x,y){this.ang=this.look(x,y);A.click();}
  look(x,y){const s=G.scr(this.a());return Math.atan2(y-s.y,x-s.x);}
  move(x,y) {
    const b=this.look(x,y),d=mod(b-this.ang+Math.PI,TAU)-Math.PI,old=this.p;this.ang=b;
    this.p=clamp(this.p+d*this.way/TAU/1.75);
    if(this.p>old)this.part.rotation.z-=d;
    if(Math.floor(this.p*24)!==Math.floor(old*24))A.click();
    if(this.p>=1)this.finish(this.used<2.1?4:this.used<3.6?3:2);
  }
  draw(pen,s,r){super.draw(pen,s,r);if(!G.hud.grip.touch)pen.turn(s.x,s.y,r,this.way);}
}
export class Stop extends Nut {constructor(){super(true);}}
// 最后主动给停住的发条蓄力。起子带动发条钥匙，发条跟着一格一格收紧。
export class Prime extends Nut {
  constructor(){super();this.key='Prime';this.label='给钟上弦';this.text='顺时针上满弦';this.load=2.82;this.drift=-.057;}
  move(x,y){super.move(x,y);G.wind=this.p;}
}

// 更换发条钥匙需一去一回。抽出异物或铜圈，一次够了。
export class Cart extends Fault {
  constructor(key='Cart',label='发条断了',load=2.2,drift=-.075) {
    super(key,'drag',label,load,drift,3.4);
    this.replace=key==='Cart';
  }
  get text(){return this.st?'把新轴推回去':'往右拖出来';}
  get way(){return this.st?Math.PI:0;}
  down(){A.grab();}
  put() {
    const g=G.hud.grip, s=G.scr(this.a());
    if(!this.done)this.part.position.copy(G.wld(s.x+g.dx,s.y+g.dy,s.d-(g.dx||g.dy?.08:0)));
  }
  move() {
    const g=G.hud.grip,far=Math.hypot(g.dx,g.dy);
    this.p=this.st?.5:clamp(far/93)*(this.replace?.5:1);this.put();
    if(!this.st&&far>=93) {
      A.pull();
      if(this.replace){this.st=1;this.off={x:g.dx,y:g.dy};}
      else {this.part.position.copy(this.a());this.finish(this.used<1.5?4:3);}
    } else if(this.st&&far<35){this.part.position.copy(this.a());this.finish(this.used<2?4:this.used<4?3:2);}
  }
  gone(){if(!this.done)this.part.position.copy(this.a());}
  draw(pen,s,r){super.draw(pen,s,r);if(!G.hud.grip.touch)pen.arrow(s.x,s.y,r,this.way);}
}
export class Jam extends Cart {
  constructor(slot){super('Jam','钟慢了半拍',2.4,-.094);this.slot=slot;this.hid=true;}
  a(){return V(...L.clutch[this.slot]).add(V(0,0,.16));}
}
export class Ring extends Jam {
  constructor(slot){super(slot);this.key='Ring';this.label='听见两声答';this.drift=.09;this.load=3.4;}
}

export class Seam extends Fault {
  constructor(side=false){
    super(side?'Flux':'Seam','trace',side?'外圈带磁':'游丝相吸',1.92,side?-.064:.079,5);
    this.text='沿线退磁，别急';this.i=0;this.dn=0;this.dev=0;
    this.L=L[this.key].flatMap((q,j,S)=>j?Array.from({length:20},(_,n)=>V(...S[j-1]).lerp(V(...q),(n+1)/20)):[V(...q)]);
  }
  at(i){return this.L[clamp(Math.floor(i),0,this.L.length-1)].clone();}
  a(){return this.at(this.i);}
  mid(){return this.at(0).lerp(this.at(60),.5);}
  down(){G.weld=this;A.zap();}
  up(){G.weld=null;}
  hold(dt,x,y) {
    const far=i=>{const s=G.scr(this.at(i));return Math.hypot(s.x-x,s.y-y);};
    const off=far(this.i);
    if(off>104){G.drop(.36);this.slip('慢一点');return;}
    let to=this.i;
    for(let j=this.i;j<Math.min(this.L.length,this.i+14);j++)if(far(j)<far(to))to=j;
    this.dn+=dt;this.dev+=off*dt;
    this.i=Math.min(this.L.length-1,this.i+clamp(to-this.i,0,dt*23));
    this.p=this.i/(this.L.length-1);G.body.seam(this.p,this.key);
    if(this.p>.988){const m=this.dev/this.dn;this.finish(m<27?4:m<48?3:2);}
  }
  draw(pen){
    const P=[G.scr(this.a())];for(let j=Math.ceil(this.i)+2;j<this.L.length;j+=3)P.push(G.scr(this.L[j]));
    P.push(G.scr(this.L[this.L.length-1]));pen.path(P,true,G.weld===this);
  }
}
export class Flux extends Seam{constructor(){super(true);}}

// 擒纵张口时盐晶才会吹跑。按住保底，对着两次排气按更快。
export class Block extends Fault {
  constructor(left=false){super(left?'Dust':'Block','hold',left?'发条受潮':'轴承积盐',1.46,left?-.044:.052,3.5);this.text='按住，趁开口吹';}
  hold(dt) {
    const open=Math.cos(G.turn*TAU)>.04;
    this.p=clamp(this.p+dt*(open?.71:.22));
    this.part.scale.setScalar(1-this.p*.86);
    if(this.p>=1)this.finish(this.used<2.15?4:this.used<3.2?3:2);
  }
  upd(dt){super.upd(dt);this.part.rotation.z+=dt*(G.held===this?2:.16);}
}
export class Dust extends Block {constructor(){super(true);}}

export class Cup extends Fault {
  constructor(){super('Cup','fill','右轴缺油',1.28,-.058,3);this.text='按住，到线松手';this.line=.72;}
  upd(dt) {super.upd(dt);this.line=.72+Math.sin(G.turn*TAU)*(G.sim.assisted?.009:.048);G.body.oil(this.p);}
  hold(dt){this.p+=dt*.466; if(this.p>=1){this.slip('油满了');this.finish(3);}}
  up(){const e=Math.abs(this.p-this.line);if(!this.done&&e<.185)this.finish(e<.055?4:e<.11?3:2);}
  draw(pen,s,r){pen.mark(s.x,s.y,r,true);pen.level(s.x-r-51,s.y,this.p,this.line);}
}

export class Pin extends Fault {
  constructor(counter=false){
    super('Pin','tap',counter?'摆轮抢拍':'摆轮落后',2.20,counter?.084:-.065,5.0);
    this.n=0;this.err=0;this.lastSlot=-99;this.lock=-99;this.target=counter?.5:0;
    this.text=counter?'听低声，圈合时点':'听高声，圈合时点';
  }
  phase(){return mod(G.turn-this.target,1);}
  late(){const f=this.phase();return (f>.5?f-1:f)/G.pace();}
  hit(q) {
    this.n++;this.p=this.n/3;this.err+=4-q;
    A.clang(q===4?1:.7);
    if(this.n===3)this.finish(this.err<=1?4:this.err===2?3:2);
  }
  down(){
    // 一个回摆只认一次；敲早了会有短促空响，下个回摆仍可救。
    const slot=Math.round(G.turn-this.target)+this.target;
    if(G.turn<this.lock||slot===this.lastSlot)return false;
    this.lastSlot=slot;
    const late=this.late(),q=G.sim.tap(late);G.swing=1;
    if(q===0){G.combo=0;this.lock=G.turn+.26;this.slip(G.sim.rattle?'等下拍':late<0?'早了':'晚了');return false;}
    this.lock=G.turn+.48;this.hit(q);return false;
  }
  draw(pen,s,r) {
    pen.mark(s.x,s.y,r,true);
    pen.beat(s.x,s.y,r,1-this.phase(),this.n,3,Math.abs(this.late())<(G.sim.assisted?.146:.105));
  }
}
export class Counter extends Pin {constructor(){super(true);}}
export class Finish extends Pin {
  constructor(){
    super();this.key='Finish';this.label='接回三拍';this.load=3.15;this.text='一高一低，再一高';
  }
  // 先找整拍，然后把中间那一下补回来。错过仍可从同一相位接上。
  hit(q) {
    super.hit(q);
    if(!this.done) {
      this.lock=G.turn+.18;
      this.target=this.n===1?.5:0;
      this.text=this.n===1?'下一拍，低声':'最后一拍，高声';
    }
  }
}

export const FAULTS=[Nut,Pin,Dust,Cup,Cart,Block,Jam,Seam,Stop,Counter,Flux,Ring,Prime,Finish];
