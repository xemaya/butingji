// 平衡泵读手的水平相对移动。推哪侧，两根油缸就把那侧托高；手离开，滑阀回中。
import {V,THREE as T,clamp,damp,mod,TAU} from '../kit.js';
import {Fault} from '../chain.js';
import {G} from './game.js';
import {grip} from './bite.js';
import {S as A} from './audio.js';
import {PU,IW} from './tools.js';
import {L} from './layout.js';
import {tag} from './dial.js';

export class Balance extends Fault{
  constructor(){
    super({label:'平衡泵扶楼',load:0,pos:V(...L.Bal),special:true,top:9,
      steps:[{k:PU,m:'pull',h:'窗户哪边低，就往哪边滑',way:0}]});
    this.k=0;
  }
  get lean(){return G.sim.tilt;}
  down(){this.touched=1;this.hd=true;A.grab();return true;}
  move(x){
    this.hd=true; // 抬起再扶时抓钳的相对指针还在，要重新让泵受力。
    const q=G.scr(this.hole());
    this.k=clamp((x-q.x)/78,-1,1);this.idle=0;
    if(grip.t===this)grip.dx=this.k*78;
    if(Math.abs(this.k-(this.last||0))>.32){
      this.last=this.k;A.suck?.(Math.abs(this.k));G.hud.buzz(9);
    }
  }
  up(){this.hd=false;}
  upd(dt){
    this.t+=dt;
    if(!this.hd||!grip.touch){
      this.k=damp(this.k,0,13,dt);
      if(grip.t===this){grip.dx=grip.dy=0;this.hd=false;}
    }
    if(this.done)this.dead=true;
  }
  quit(){this.done=true;}
  view3(){
    const top=G.hud.box.solid[1].b+3,b=G.hud.box.solid[3].t-7;
    return G.fit({l:G.w*.12,r:G.w*.88,t:top,b},V(-1.60,3.5,1.89),4.31,2.36,V(.02,.04,1));
  }
  draw(){
    const g=G.hud.pen.g,p=G.scr(this.hole());
    const l=G.h<315?80:100,y=Math.min(G.hud.box.solid[3].t-19,p.y+15),need=Math.abs(this.lean)>.11?Math.sign(this.lean):0;
    g.save();g.lineCap='round';g.beginPath();g.moveTo(p.x-l,y);g.lineTo(p.x+l,y);
    g.lineWidth=13;g.strokeStyle='#0b2228';g.stroke();g.lineWidth=4;g.strokeStyle='#dbe5d8';g.stroke();
    for(const d of [-1,1]){
      const x=p.x+d*(l+21),on=need===d&&!G.hard;
      g.beginPath();g.roundRect(x-16,y-13,32,26,6);
      g.fillStyle=on?'#ffb340':'#203336';g.fill();g.lineWidth=1.6;g.strokeStyle='#ebf1ea';g.stroke();
      tag(g,d<0?'左':'右',x,y,15,on?'#201c0e':'#e8efe9','#fff0');
    }
    g.beginPath();g.arc(p.x+this.k*l,y,10,0,TAU);g.fillStyle='#ffcb43';g.fill();g.lineWidth=3;g.strokeStyle='#1a1205';g.stroke();
    g.restore();
  }
}

const middle=V(-1.62,2.49,2.27),spacing=.77;
const metal=c=>new T.MeshStandardMaterial({color:c,metalness:.56,roughness:.37});
const fit=(parent,geo,mat,x,y,z)=>{
  const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m;
};
const bolt=(r,h,n=16)=>new T.CylinderGeometry(r,r,h,n).rotateX(TAU/4);

// 敲中的那根是重复顶起的高缸，另外三根已抵住固定座，不靠猜。
export class Level extends Fault{
  constructor(){
    super({label:'四缸还不齐',load:1,top:5,park:true,pos:middle.clone(),steps:[
      {k:IW,m:'turn',dir:1,n:1.35,h:'顺时针拧，让四缸一起抬'},
      {k:IW,m:'tap',n:1,h:'最高那根到顶，敲一下'},
    ]});
    this.tall=Math.floor(Math.random()*4);
  }
  get barred(){return G.sim.halted&&G.sim.gear<.18?'':'停稳再锁';}
  get beat(){return !!this.st;}
  get period(){return G.hard?1.05:1.31;}
  phase(){return mod((this.t-(this.start||0))/this.period+.06,1);}
  born(){
    const set=this.node=new T.Group();set.position.copy(middle);G.works.add(set);
    const steel=metal(0xd8dcd1),dark=metal(0x172d33),iron=metal(0x60656a),yellow=metal(0xffba24);
    fit(set,new T.BoxGeometry(3.27,.74,.23),dark,0,.08,-.17);
    for(const k of [-1,1])fit(set,new T.BoxGeometry(3.33,.056,.13),steel,0,.08+.34*k,-.04);
    this.jacks=Array.from({length:4},(_,i)=>{
      const x=(i-1.5)*spacing;
      fit(set,new T.BoxGeometry(.55,.52,.084),iron,x,.09,-.035);
      fit(set,new T.CylinderGeometry(.166,.166,.34,16),yellow,x,-.05,.053);
      const r=new T.Group();set.add(r);r.position.x=x;
      fit(r,new T.CylinderGeometry(.081,.081,.36,16),steel,0,-.17,.056);
      fit(r,new T.BoxGeometry(.51,.086,.26),i===this.tall?yellow:steel,0,0,.043);
      fit(r,bolt(.094,.083,6),dark,0,.004,.173);
      return r;
    });
    this.wheel=new T.Group();set.add(this.wheel);this.wheel.position.z=.27;
    fit(this.wheel,bolt(.216,.08),iron,0,0,0);
    fit(this.wheel,bolt(.157,.06,6),yellow,0,0,.066);
    fit(this.wheel,new T.BoxGeometry(.15,.042,.025),dark,0,0,.106);
  }
  part(){return this.wheel;}
  a(){
    if(!this.jacks||!this.beat)return this.pos.clone().add(V(0,0,.37));
    return this.pos.clone().add(this.jacks[this.tall].position).add(V(0,0,.18));
  }
  view3(){return G.fit(G.hud.box.bite,middle.clone().add(V(0,.16,.10)),2.06,.94,V(0,.015,1));}
  down(x,y){
    if(this.barred){G.note(this.barred,this.a(),1);return false;}
    if(!this.beat)return super.down(x,y);
    const phase=this.phase(),off=(phase>.5?1-phase:phase)*this.period;
    if(off>(G.hard?.15:.23)){
      G.note(phase>.5?'还没到顶':'等它再抬起',this.a(),1);A.slip();this.bad+=.28;
      return false;
    }
    G.knock(this);A.clang(.9);this.next(off<.097?4:3);return false;
  }
  move(x,y){if(!this.barred)super.move(x,y);}
  left(i){
    if(!i){this.start=this.t;this.wheel.visible=false;this.label='锁住最高的缸';A.valve(false);}
  }
  upd(dt){
    super.upd(dt);if(this.done)return;
    const lift=this.st?1:this.p;
    this.jacks.forEach((j,i)=>j.position.y=.06+.135*lift+(i===this.tall&&this.st?.176+.097*Math.cos(this.phase()*TAU):0));
  }
  draw(o){
    if(!this.beat)return super.draw(o);
    const p=o.at(this),r=o.mark(p,this);
    o.p.beat(p.x,p.y,r,1-this.phase(),0,1,Math.min(this.phase(),1-this.phase())<.11);
  }
  gone(){
    if(!this.node)return;
    this.jacks.forEach(j=>j.position.y=.195);
    if(this.done)G.later(.62,()=>this.node.visible=false);
  }
}
