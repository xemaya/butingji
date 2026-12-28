// 第二场专属工件。量桥、垫梁和受力膝锁都直接读脚与桥的位置。
import { THREE as T,V,grp,mesh,box,at,cyl,mg,tube,clamp,TAU } from '../kit.js';
import { Fault } from '../chain.js';
import { G } from './game.js';
import { Probe,Splice } from './faults.js';
import { S as A } from './audio.js';
import { IW,GR,TO,LN } from './tools.js';
import { here } from './e2-deck.js';

const metal=(color,r=.39,m=.56)=>new T.MeshStandardMaterial({color,metalness:m,roughness:r});
const add=(parent,m,...geo)=>{const o=mesh(geo.length>1?mg(geo):geo[0],m,false);parent.add(o);return o;};
const disk=(x,y,z,r,w,n=21)=>at(cyl(r,w,n),x,y,z,TAU/4);
const winch=d=>({k:GR,m:'pull',d,way:-.44,h:'向右上拖起横梁'});
const cold={k:LN,m:'paint',v:.611,h:'来回涂，冷却焊口'};
const arc={k:TO,m:'trace',v:28,h:'沿裂口焊牢'};
const push={k:IW,m:'turn',n:1.74,h:'顺时针拧紧'};
const atLeg=(id,y)=>G.mech.legs[id].shin.localToWorld(V(0,y,id==='lf'?-.486:.486));

export class Sounding extends Probe{
  constructor(){
    super();
    this.label=G.sim.heavy?'照后脚落点':'照前脚落点';
    this.steps[0].h='按住，照清下面的梁';
    this.opt=true;this.priority=1.5;
  }
  gone(){
    super.gone();
    if(!this.done)return;
    G.episode.checks++;
    A.clang(.57);G.hud.buzz(16);
  }
}

// 有一半还在受力的梁不能直接横着拉。先托平再焊，焊口吹凉后才算一整根。
export class Brace extends Splice{
  constructor(member,saveFoot=false){
    super(member.b,saveFoot);
    this.m=member;this.opt=false;this.lock=true;this.load=.088;
    this.label=saveFoot?'垫住陷脚处':'半根梁在下沉';
    this.steps=[winch(81),arc,cold];
    this.steps[0].h=saveFoot?'向右上拖出垫梁':'托住断口，向右上拉';
    this.aimSpec={r:1.18,d:V(-.083,1,.79)};
    this.frame=grp();G.root.add(this.frame);
    this.piece=add(this.frame,metal(0x9e6841),...[-.155,.155].map(x=>box(.09,.094,1.37).translate(x,-.09,.0)),
      box(.37,.041,1.351).translate(0,-.094,0));
    add(this.frame,metal(0x424c51),box(.512,.068,.511).translate(0,-.163,.03),
      ...[-.191,.191].map(x=>at(cyl(.042,.072,6),x,-.113,.137)));
    const slit=this.slit=add(this.frame,new T.MeshBasicMaterial({color:0x511a0c}),
      tube([[-.315,.015,0],[-.082,.014,.06],[.126,.012,-.05],[.312,.011,.03]],.022,24,6));
    this.frame.position.copy(this.mid());this.look=this.mid();this.arrange();
  }
  sync(){
    super.sync();
    if(!this.L)return;
    const y=G.body.world.height(this.b)+.183;
    for(const v of this.L)v.y=y;
  }
  a(){return this.s.m==='trace'?this.at(this.i):this.hole();}
  put(p){this.lifted=p?clamp(this.q||0):0;this.arrange();}
  arrange(){
    if(!this.frame)return;
    const sag=this.st?0:1-(this.lifted||0);
    this.frame.position.copy(this.mid());this.frame.rotation.x=-sag*.35;
    this.frame.position.y-=sag*.133;
    this.look.copy(this.mid());
    this.slit.visible=this.st===1;
  }
  left(i){
    if(!i){this.label='断梁托平了';G.sim.dip=.162;this.lifted=1;}
    if(i===1){this.label='焊口还在冒烟';this.slit.visible=false;}
    A.clang(.73);
  }
  on(j){
    if(this.st===1){this.mark(j);if(!(j%4))G.fx.spark(this.at(j),2,1.4);this.piece.material.emissive.setRGB(.8,.19,.01);}
    if(this.st===2)this.piece.material.emissive.setRGB(.8*(1-this.p),.123,.22*this.p);
  }
  upd(dt){super.upd(dt);if(!this.done)this.arrange();}
  gone(){
    this.sweep();
    if(!this.done)return;
    const w=G.body.world,s=G.sim;
    w.mend(this.b);
    if(this.jam){s.shore();w.rib(s.beams.at(-1));}
    else{this.m.kind='F';this.m.broken=false;this.m.w=.467;G.episode.deck.show(this.m);}
    A.clang(.9);G.fx.pop(this.hole(),.66,[.43,1.6,.91]);G.hud.buzz([14,37,25]);
    G.later(.68,()=>{this.frame.visible=false;});
  }
}

export class PullBack extends Fault{
  constructor(m){
    const h=here(m.b,1.92,.204),off=V(.715,.264,.135);
    super({m,lock:true,load:.126,pos:h,off,flat:true,label:'梁头滑出去了',
      steps:[{k:GR,m:'fit',h:'把梁头拖回墩槽'},push],aimSpec:{r:1.34,d:V(-.086,.796,1)}});
    this.look=h.clone().addScaledVector(off,.39);
    this.handle=grp();G.root.add(this.handle);
    add(this.handle,metal(0xbb7e27),box(.58,.167,.29),at(new T.TorusGeometry(.136,.029,7,22),0,.13,.0));
    this.screw=add(this.handle,metal(0xd6dad2),disk(0,.005,.166,.08,.076,6));
    this.put(this.a());
  }
  hole(){return here(this.m.b,1.92,.204);}
  a(){return this.jaw||(this.st?this.hole():this.hole().add(this.off));}
  part(){return this.screw;}
  put(p){
    this.handle.position.copy(p||this.hole().add(this.off));
    G.episode.deck.slip=.82*clamp(this.handle.position.distanceTo(this.hole())/this.off.length());
  }
  left(i){
    if(!i){this.put(this.hole());this.label='锁住梁头';A.clang(.86);}
  }
  upd(dt){super.upd(dt);if(!this.done&&!this.hd)this.put(this.a());}
  gone(){
    if(!this.done)return;
    const m=this.m;
    m.broken=false;m.kind='F';m.w=.48;
    G.episode.deck.slip=0;G.episode.deck.moving=null;
    G.body.world.mend(m.b);G.episode.deck.show(m);
    G.fx.pop(this.hole(),.54,[.61,1.95,1.4]);A.stomp(.52);
    G.later(.69,()=>{this.handle.visible=false;});
  }
}

const heat={k:TO,m:'hold',v:.595,fire:1,h:'按住烤松蓝色套筒'};
const chill={k:LN,m:'paint',v:.59,h:'红圈太烫，来回涂凉'};
export class Sleeve extends Fault{
  constructor(leg,cool){
    const p=atLeg(leg,.74);
    super({leg,cool,pos:p,lock:true,load:.091,label:cool?'左前腿烧红':'后腿套筒锈死',
      steps:[cool?chill:heat,{k:IW,m:'tap',n:3,h:'敲松套筒'}],
      aimSpec:{r:1.05,d:leg==='lf'?V(.45,.15,-1):V(.047,.169,1)}});
    this.ring=grp();G.root.add(this.ring);
    if(leg==='lf')this.ring.rotation.y=Math.PI;
    this.m=metal(cool?0xc43e1a:0x66c5df,.41,.34);
    add(this.ring,metal(0x192732),box(.59,.54,.09,.038).translate(0,0,-.139));
    add(this.ring,this.m,...[-1,1].map(k=>at(cyl(.146,.57,18),0,k*.132,-.089,0,0,TAU*.25)));
    add(this.ring,metal(0xb78d4d),...[-.239,.239].flatMap(x=>[-.132,.132].map(y=>
      at(cyl(.157,.063,9),x,y,-.086,0,0,TAU*.25))));
    this.dog=add(this.ring,metal(0x617076),disk(0,0,.035,.118,.1,6));
    this.dog.rotation.z=-.43;this.ring.position.copy(p);
    this.look=p.clone();
  }
  need(){return this.st?IW:this.cool?[LN,TO]:[TO,LN];}
  use(k){
    if(this.st)return;
    const wrong=k!==(this.cool?LN:TO);
    if(this.steps[0].k!==k){this.coat=null;this.p=0;}
    this.steps[0]=k===TO?heat:chill;this.wrongWay=wrong;
  }
  hint(){return this.wrongWay&&!this.st?[this.s.k,this.cool?'越烤越胀，换液氮枪':'越冻越紧，换焊割枪']:super.hint();}
  on(n){
    if(this.st){this.dog.rotation.z*=.72;G.fx.spark(this.hole(),4,1.76);A.clang(.34);}
    else if(Math.random()<.17)G.fx.steam(this.hole(),1,{s1:.45});
  }
  left(i){
    if(!i){
      if(this.wrongWay){this.steps[1].n=6;this.steps[1].h='套筒卡紧了，再敲一轮';this.bad+=.55;G.episode.misread++;}
      this.label=this.wrongWay?'套筒更紧了':'敲正套筒';
    }
  }
  upd(dt){
    super.upd(dt);if(this.done)return;
    if(!G.hud.grip.touch){this.pos.copy(atLeg(this.leg,.74));this.look.copy(this.pos);}
    this.ring.position.copy(this.pos);
    const k=(this.st?0:1-this.p)*(.83+.15*Math.sin(G.now*8));
    if(this.cool)this.m.emissive.setRGB(k*1.8,.122*k,.03);
    else this.m.emissive.setRGB(.03,k*.66,k*1.82);
  }
  gone(){this.m.emissive.set(0x132e24);G.later(.61,()=>{this.ring.visible=false;});}
}

// 膝锁落脚后才会再次受力。松手休息可以，已经拧过的这一段保留。
export class KneeLock extends Fault{
  constructor(){
    const p=atLeg('rr',.07);
    super({pos:p,label:'后膝差半格',lock:true,lift:true,load:.126,
      steps:[{...push,n:1.76,h:'抬空后，顺时针拧到头'}],aimSpec:{r:.91,d:V(.05,.16,1)}});
    this.look=p.clone();
    this.wheel=grp();G.root.add(this.wheel);
    this.hub=add(this.wheel,metal(0xd4a442),disk(0,0,.046,.109,.115,6),
      at(new T.TorusGeometry(.183,.023,8,27),0,0,.048));
    this.edge=add(this.wheel,lit(2.2,.26,.05),box(.047,.141,.038,.008).translate(0,.161,.061));
    this.wheel.position.copy(p);
  }
  get blocked(){return G.sim.lead!=='rr'||!G.sim.free;}
  get wait(){return '先撑住，后脚抬空才能拧';}
  part(){return this.hub;}
  move(x,y){
    if(this.blocked){if(!(this.pin>0)){G.note('膝盖还吃着劲',this.hole(),1);this.pin=.7;A.groan(.43);}return;}
    super.move(x,y);
  }
  upd(dt){
    super.upd(dt);if(this.done)return;
    this.pos.copy(atLeg('rr',.07));this.wheel.position.copy(this.pos);this.look.lerp(this.pos,1-Math.exp(-12*dt));
    this.edge.rotation.z=(1-this.p)*1.56;
  }
  gone(){if(!this.done)return;this.edge.material.color.setRGB(.36,1.68,.74);G.episode.kneeDone=true;A.clang(1.1);G.later(.59,()=>{this.wheel.visible=false;});}
}
const lit=(r,g,b)=>new T.MeshBasicMaterial({color:new T.Color(r,g,b)});


// 桥板断边咬在陷下去的右后脚旁边。切的是这块焦板，夹走的也是它。
export class Pry extends Fault{
  constructor(b){
    const pos=here(b+.32,1.88,.192);
    super({pos,b,label:'板缝卡住脚',lock:true,flat:true,load:.093,
      steps:[{k:TO,m:'trace',v:31,h:'沿脚边切开板缝'},{k:GR,m:'pull',d:96,way:-.29,h:'向右拖开碎板'}],
      aimSpec:{r:1.22,d:V(.24,.36,1)}});
    const o=this.wood=grp();G.root.add(o);o.position.copy(pos);
    add(o,metal(0x694330,.86,.07),...[-1,0,1].map(i=>at(box(.89,.081,.17,.016),i*.063,-.029,i*.187,0,.053*i,.11)));
    add(o,metal(0x29221f,.79,.18),...[-1,1].map(i=>at(box(.82,.028,.021,.008),i*.05,.019,i*.184,0,0,.12)));
    const path=[[-.39,-.026,.21],[-.18,.082,.156],[.014,.067,.19],[.17,.103,.14],[.431,.11,.176]];
    this.scar=add(o,lit(1.88,.51,.038),tube(path,.017,33,6));
    this.cutline(path.map(n=>pos.clone().add(V(...n))),.016);
    this.look=pos.clone();
  }
  a(){return this.st?this.jaw||this.hole():this.at(this.i);}
  put(p){this.wood.position.copy(p||this.pos);}
  on(i){if(!this.st&&i%3===0)G.fx.spark(this.at(i),2,1.3);}
  left(i){if(!i){this.label='碎板卡住脚';this.scar.visible=false;A.snap();}}
  gone(){this.wood.visible=false;if(this.done){A.clang(.66);G.fx.spark(this.hole(),13,1.8);}}
}
