// 手术室这一路专用的开关、探头和砖座。零件和托盘里的是同一副样子。
import { THREE as T, V, TAU, at, cyl, tube, mg, grp, clamp, mod } from '../kit.js';
import { IW, GR } from '../gear.js';
import { Fault } from '../chain.js';
import { A } from './ep.js';
import { chip } from './body.js';
import { spares } from './spares.js';
const metal=(color,m=.55)=>new T.MeshStandardMaterial({color,metalness:m,roughness:.36});
const block=(x,y,z,w,h,d)=>chip(w,h,d).translate(x,y,z);
const axle=(x,y,z,r,d,n=18)=>at(cyl(r,d,n),x,y,z,TAU/4);
const add=(o,m,...g)=>o.add(new T.Mesh(mg(g),m));

export class Exchange extends Fault{
  constructor(E,pos,kind,label,oldName,newName){
    super({E,pos,label,kind,size:.21,w:1.92,haste:7,off:V(pos.x>0?-.62:.62,.1,.18),
      aimSpec:{r:.82,height:.62,d:V(0,.17,1)},look:pos.clone(),
      steps:[{k:GR,m:'pull',d:86,h:'往外拔'+oldName},
        {k:GR,m:'fit',want:kind,h:'把'+newName+'装进圈里'},
        {k:IW,m:'turn',n:1.65,dir:1,h:'顺时针拧紧'}]});
    this.newName=newName;
  }
  born(){
    const root=this.root=grp();this.E.root.add(root);root.position.copy(this.pos);
    const t=this.kind,parts=spares(this.E.G.body.K),item=this.item=parts[t];
    for(const k of Object.keys(parts))if(k!==t)parts[k].traverse(q=>{q.geometry?.dispose();q.material?.dispose();});
    item.rotation.set(0,0,0);
    const mount=this.mount=grp(item);root.add(mount);
    item.position.z=t==='sensor'?-.31:t==='tile'?-.044:-.11;
    const base=t==='sensor'?-.58:-.32;
    const steel=metal(0x8a9ca8),black=metal(0x142531),gold=metal(0xd29b5b);
    add(root,black,block(0,0,base,.98,.94,.16),block(0,0,base+.06,.82,.75,.128));
    add(root,steel,...[-1,1].map(i=>block(i*.433,0,base+.105,.066,.925,.11)),
      ...[-1,1].flatMap(i=>[-1,1].map(j=>axle(i*.436,j*.35,base+.185,.043,.055,6))));
    if(t==='blade'){
      add(root,gold,...[-1,1].flatMap(i=>[-1,1].map(j=>block(i*.131,j*.32,-.157,.119,.16,.127))));
      add(root,steel,...[-1,1].map(i=>tube([[.15*i,-.32,-.17],[.19*i,-.59,-.32],[.38*i,-.68,-.83]],.038,10,8)));
    }else if(t==='sensor'){
      add(root,gold,axle(0,0,-.40,.312,.094),axle(0,0,-.34,.253,.061));
      add(root,black,axle(0,0,-.31,.212,.055));
    }
    const flaws=this.flaws=grp();mount.add(flaws);
    if(t==='tile'){
      add(flaws,black,tube([[-.3,.33,.015],[-.13,.14,.024],[-.15,-.132,.022],[.213,-.34,.027]],.025,19));
    }else if(t==='blade'){
      add(flaws,black,...[-1,1].map(i=>block(.133*i,.014,-.112,.122,.104,.09)));
    }else add(flaws,black,axle(0,0,.057,.138,.019));
    this.lamp=new T.MeshBasicMaterial();add(root,this.lamp,block(-.323,.397,.012,.116,.046,.039));
    const screw=this.screw=grp();root.add(screw);
    add(screw,steel,axle(0,0,.016,.102,.058,6));add(screw,black,block(0,0,.05,.125,.027,.014));
    screw.visible=false;A.arc(.73);
  }
  part(){return this.st===2?this.screw:this.item;}
  put(v){
    if(this.st===2)return;
    this.mount.visible=this.st===0||!!v;
    if(v)this.mount.position.copy(v).sub(this.pos);
    else this.mount.position.set(0,0,0);
  }
  left(i){
    if(!i){
      this.flaws.visible=this.mount.visible=false;
      this.label='装上'+this.newName;
    }else if(i===1){
      this.mount.visible=true;this.mount.position.set(0,0,0);
      this.screw.visible=true;this.label='拧紧'+this.newName;
    }
    A.clang(.79);
  }
  upd(dt){
    super.upd(dt);
    const G=this.E.G;
    if(this.done)return;
    const k=.45+.45*Math.cos(9*this.t);
    this.lamp.color.setRGB(1.1+2.7*k,.1+.23*k,.035);
    if(this.st===2)this.screw.rotation.z=-this.p*TAU;
    if(!this.st&&!this.hd&&Math.random()<dt*6)G.fx.spark(this.pos,2,1.66,[2.45,1.72,.4]);
  }
  gone(){
    this.lamp.color.setRGB(.12,2,.66);
    this.E.G.later(.55,()=>{this.root.visible=false;});
  }
}

// 取准光环贴近的时刻，用一记轻敲完成最后半格。机械位移与收圈共用相位。
export class Settle extends Fault{
  constructor(E,pos){
    super({E,pos,w:1.8,haste:7,size:.225,beat:true,label:'最后半格',
      aimSpec:{r:1.25,height:.69,d:V(-.79,.67,1)},look:pos.clone().add(V(-.22,-.08,0)),
      steps:[{k:IW,m:'tap',n:1,h:'亮圈合上时敲一下'}]});
    this.period=E.hard?1.48:1.72;this.wide=E.hard?.16:.23;
    this.face=grp();E.root.add(this.face);this.face.position.copy(pos);
    const steel=metal(0xcaad7d,.7),black=metal(0x24394a),edge=this.edge=new T.MeshBasicMaterial();
    add(this.face,black,axle(0,0,-.11,.26,.17,30),block(0,-.21,-.12,.37,.21,.15));
    add(this.face,steel,axle(0,0,-.017,.165,.072,12),...[-1,1].map(i=>block(.206*i,0,-.073,.069,.126,.11)));
    add(this.face,edge,new T.TorusGeometry(.18,.014,7,28));
  }
  get phase(){return mod(this.t/this.period,1);}
  get diff(){return (this.phase>.5?this.phase-1:this.phase)*this.period;}
  get hitNow(){return Math.abs(this.diff)<=this.wide;}
  down(){
    const G=this.E.G,slot=Math.round(this.t/this.period);
    if(slot===this.last)return false;
    this.last=slot;G.kick=1;
    if(!this.E.s.tight){
      G.note('先点稳环',this.pos);A.slip();return false;
    }
    if(!this.hitNow){
      G.note(this.diff<0?'早了，等圈合上':'晚了，等下一圈',this.pos);
      this.bad=Math.min(2,this.bad+.55);this.E.wrong++;G.combo=0;A.slip();G.hud.buzz(28);return false;
    }
    G.hud.buzz([20,40,32]);G.fx.spark(this.pos,14,3,[1,3,3]);
    this.next(Math.abs(this.diff)<.112?4:3);return false;
  }
  upd(dt){
    super.upd(dt);if(this.done)return;
    const now=this.hitNow&&this.E.s.tight;
    if(now&&!this.flash)A.toolTick(1,1.6);
    this.flash=now;
    this.edge.color.setRGB(now?.065:3.4,now?2.4:.61,.12);
  }
  draw(o){
    const s=o.at(this),r=clamp(o.R(s,this),19,34);
    o.p.mark(s.x,s.y,r,true,o.was(this));
    if(this.E.s.tight)o.p.beat(s.x,s.y,r,this.phase<.5&&this.hitNow?0:1-this.phase,0,1,this.hitNow);
  }
  hint(){return [IW,this.E.s.tight?'亮圈合上时敲一下':'先点叶宁稳环'];}
  gone(){this.E.s.pull.x=0;this.edge.color.setRGB(.09,2.7,1.36);A.clang(1);}
}
