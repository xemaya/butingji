// 手势仍由 Grip 处理。汽压、漏汽、再燃和敲击窗口都由同一份车况决定。
import { V, TAU, clamp, mod } from '../kit.js';
import { S as A } from './audio.js';
import { L, crankXY } from './layout.js';
import { toolFor } from './tools.js';
import { G } from './game.js';

class Fault {
  constructor(by,label,load,secs,o={}) {
    Object.assign(this,{by,label,load,secs,p:0,st:0,t:0,used:0,bad:0,done:false,jet:0},o);
  }
  a(){ return V(...L[this.constructor.name]); }
  get part(){ return G.body[this.constructor.name]; }
  need(){ return toolFor(this.by); }
  get dragCost(){ return this.load*(1-.61*this.p)*(this.fire&&this.t>10?1.8:1); }
  upd(dt){
    this.t+=dt;
    if(G.held===this)this.used+=dt;
    if(!this.hid) this.part.material.emissive.setRGB(.68+.29*Math.sin(G.now*8),.068,.004).multiplyScalar(1-this.p*.74);
  }
  finish(q){
    if(this.done)return;
    this.done=true;this.part.material.emissive.setRGB(0,0,0);A.seat();
    G.rate(clamp(q-this.bad,1,4),this.a(),this);
  }
  slip(text){this.bad=Math.min(2,this.bad+1);A.slip();G.note(text,this.a());}
  draw(pen,s,r){pen.mark(s.x,s.y,r,true);if(this.p>0)pen.gauge(s.x,s.y,r,this.p);}
}

export class Nut extends Fault {
  constructor(){super('turn','汽管松了',1.83,2.9,{text:'顺时针画圈',way:1,turns:1.8,jet:.105});}
  look(x,y){const s=G.scr(this.a());return Math.atan2(y-s.y,x-s.x);}
  down(x,y){this.ang=this.look(x,y);A.click();}
  move(x,y){
    const b=this.look(x,y),d=mod(b-this.ang+Math.PI,TAU)-Math.PI,was=this.p;this.ang=b;
    this.p=clamp(this.p+d*this.way/TAU/this.turns);this.part.rotation.z-=TAU*(this.p-was)*this.way*this.turns;
    if(Math.floor(this.p*21)!==Math.floor(was*21))A.click();
    if(d*this.way<-.14&&was===0&&!(this.warn>0)){this.warn=1;G.note(this.text,this.a());}
    if(this.p>=1)this.finish(this.used<3.5?4:this.used<6?3:2);
  }
  draw(pen,s,r){super.draw(pen,s,r);if(!G.hud.grip.touch)pen.turn(s.x,s.y,r,this.way);}
}
export class Relief extends Nut {
  constructor(){super();Object.assign(this,{label:'安全阀咬死',text:'逆时针松开',way:-1,turns:1.3,jet:0,load:1.28});}
  finish(q){if(this.done)return;G.sim.press=Math.max(.28,G.sim.press-.17);super.finish(q);}
}
export class Nozzle extends Nut {
  constructor(){super();Object.assign(this,{by:'hold',label:'缸盖烫红',text:'按住喷凉',load:2.28,secs:5.2,turns:1.25,jet:.089});}
  down(x,y){if(this.st)super.down(x,y);}
  move(x,y){if(this.st)super.move(x,y);}
  hold(dt){
    if(this.st)return;
    this.p=clamp(this.p+dt*.65);
    if(this.p>=1) {
      G.drop(.32); G.hud.grip.wait=false;
      Object.assign(this,{by:'turn',st:1,text:'换扳手，顺时针拧',label:'缸盖松了',p:0,used:0});
      G.hud.flash(this.need(),'ask'); G.note('换扳手',this.a()); A.clink();
    }
  }
  draw(pen,s,r){if(!this.st)Fault.prototype.draw.call(this,pen,s,r);else super.draw(pen,s,r);}
}

// 两次看穿，先找停转的阀，再找被鸦牌铜圈绊住的阀。装回时按相反方向操作。
export class Cart extends Fault {
  constructor(final=false){
    super('drag',final?'主阀顶死':'烟囱冒白汽',final?1.36:2.14,5.6,{
      jet:final?0:.067, final,hid:true,inner:Math.floor(Math.random()*5),off:null,
    });
  }
  get text(){ return this.st?'拖回阀座':this.final?'拔出铜圈':'拔出阀芯'; }
  get way(){ return this.st?Math.atan2(-this.off.y,-this.off.x):0; }
  open(){this.hid=false;this.label=this.final?'铜圈卡在阀里':'分汽阀卡死';}
  down(){A.grab();}
  put(){
    const g=G.hud.grip,s=G.scr(this.a());
    if(!this.done)this.part.position.copy(G.wld(s.x+g.dx,s.y+g.dy,s.d-(g.dx||g.dy?.25:0)));
  }
  move(){
    const g=G.hud.grip,far=Math.hypot(g.dx,g.dy);
    this.p=this.st?.5+.5*clamp(1-far/96):clamp(far/96)*.5;this.put();
    if(!this.st&&far>96){this.st=1;this.off={x:g.dx,y:g.dy};A.pull();}
    else if(this.st&&far<29){this.part.position.copy(this.a());this.finish(this.used<3?4:this.used<5?3:2);}
  }
  gone(){if(!this.done&&!this.st)this.part.position.copy(this.a());}
  draw(pen,s,r){super.draw(pen,s,r);if(!G.hud.grip.touch)pen.arrow(s.x,s.y,r,this.way);}
}
export class Grate extends Fault {
  constructor(){super('drag','炉渣堵风门',1.63,2.4,{text:'拉开风门',way:0});}
  down(){ A.grab(); }
  put(){this.part.position.x=L.Grate[0]+this.p*.63;}
  move(){
    this.p=clamp((G.hud.grip.dx+.07*Math.abs(G.hud.grip.dy))/85);this.put();
    if(this.p>=1){this.part.position.copy(this.a());this.finish(this.used<1.2?4:3);G.body.damper=G.now+.82;}
  }
  gone(){this.part.position.copy(this.a());}
  draw(pen,s,r){super.draw(pen,s,r);if(!G.hud.grip.touch)pen.arrow(s.x,s.y,r,this.way);}
}

export class Seam extends Fault {
  constructor(){
    super('trace','汽室裂开',2.31,5.8,{text:'沿着裂缝慢慢拖',i:0,dn:0,dev:0,jet:.17});
    this.L=L.Seam.flatMap((q,j,S)=>j?Array.from({length:20},(_,n)=>V(...S[j-1]).lerp(V(...q),(n+1)/20)):[V(...q)]);
  }
  start(){this.part.visible=true;G.body.seam(0);}
  at(i){return this.L[clamp(Math.floor(i),0,this.L.length-1)].clone();}
  a(){return this.at(this.i);}
  mid(){return this.at(0).lerp(this.at(60),.5);}
  down(){G.weld=this;A.zap();}
  up(){G.weld=null;}
  hold(dt,x,y){
    const far=i=>{const s=G.scr(this.at(i));return Math.hypot(s.x-x,s.y-y);},off=far(this.i);
    if(off>112){G.drop(.4);this.slip('太快');return;}
    let to=this.i;
    for(let j=Math.floor(this.i)+1;j<Math.min(this.L.length,Math.floor(this.i)+14);j++)if(far(j)<far(to))to=j;
    this.dn+=dt;this.dev+=off*dt;this.i=Math.min(this.L.length-1,this.i+clamp(to-this.i,0,18*dt));
    this.p=this.i/(this.L.length-1);G.body.seam(this.p);
    if(this.p>.99){
      const m=this.dev/this.dn;this.finish(m<22?4:m<34?3:2);this.part.visible=false;G.body.seam(1);
    }
  }
  draw(pen){
    const P=[G.scr(this.a())];
    for(let j=Math.floor(this.i)+3;j<this.L.length-1;j+=3)P.push(G.scr(this.L[j]));
    P.push(G.scr(this.at(60)));pen.path(P,true,G.weld===this);
  }
}
export class Block extends Fault {
  constructor(){super('hold','轴箱起火',1.64,3.5,{text:'按住，喷到火灭',fire:true});}
  hold(dt){
    const vent=G.sim.release;
    this.p=clamp(this.p+dt*(vent?.81:.46));
    if(this.p>=1)this.finish(this.t<7.3?4:this.t<12?3:2);
  }
  upd(dt){super.upd(dt);if(G.held!==this)this.p=Math.max(0,this.p-dt*.073);}
}
export class Cup extends Fault {
  constructor(){super('fill','轴瓦缺油',1.66,3.6,{text:'按住，到线松手',line:.72+Math.random()*.09});}
  start(){G.body.oil(0);}
  hold(dt){this.p+=dt*.56;G.body.oil(this.p);if(this.p>1){this.slip('溢出');this.finish(2);}}
  up(){const e=Math.abs(this.p-this.line);if(!this.done&&e<.18)this.finish(e<.048?4:e<.09?3:2);}
  draw(pen,s,r){pen.mark(s.x,s.y,r,true);pen.level(s.x-Math.min(127,r+55),s.y,this.p,this.line);}
}

export class Pin extends Fault {
  constructor(restart=false){
    super('tap',restart?'动轮缺拍':'连杆销松了',1.94,5.6,{
      text:'销到底时敲三下',n:0,err:0,restart,last:-Infinity,
    });
  }
  // 曲柄在 +x 轴起步，顺时针到四分之一圈时正好在最低点。
  a(){const [x,y]=crankXY(G.turn);return V(L.Pin[0]+x,L.Pin[1]+y,L.Pin[2]);}
  phase(){return mod(G.turn-.25,1);}
  late(){const f=this.phase();return(f>.5?f-1:f)/G.pace();}
  down(){
    const dt=this.late(),e=Math.abs(dt),lap=Math.round(G.turn-.25);G.swing=1;
    if(lap===this.last||e>(G.hard?.165:.227)){this.slip(lap===this.last?'等下一拍':dt<0?'早了':'晚了');return false;}
    this.last=lap;this.n++;this.err+=e;this.p=this.n/3;A.clang(e<.1?1:.67);
    if(this.restart)G.sim.press=clamp(G.sim.press+.13);
    if(this.n>=3)this.finish(this.err/3<.093?4:this.err/3<.137?3:2);
    return false;
  }
  draw(pen,s,r){pen.mark(s.x,s.y,r,true);pen.beat(s.x,s.y,r,1-this.phase(),this.n,3,Math.abs(this.late())<.12);}
}
export class Sand extends Pin {
  constructor(){super();Object.assign(this,{label:'沙管堵了',text:'圈缩到底时敲',load:1.65});}
  a(){return V(...L.Sand);}
}
export const FAULTS=[Nut,Pin,Block,Cup,Grate,Seam,Cart,Sand,Relief,Nozzle];
