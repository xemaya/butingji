// 海底取证的专用动作。抓取、拉活塞、揭漆、关锁都是实物上的操作。
import { THREE as T, V, mesh, mg, box, cyl, at, clamp } from '../kit.js';
import { Fault, OIL, qt } from '../chain.js';
import { Xray } from '../xray.js';
import { PU, GR, TO, XR, IW } from './tools.js';
import { G } from './game.js';
import { grip } from './bite.js';
import { S as A } from './audio.js';
import { Flange } from './faults.js';
import { CREW } from './sim.js';
import { MARK, GREEN, CLEAR, LATCH } from './e2-evidence.js';
import { cable } from './sea.js';

OIL.green ??= new T.Color(.14,1.6,.07);
OIL.clear ??= new T.Color(.24,1.35,1.65);
const grab={k:GR,m:'fit',h:'拖进圈里，插稳'};
const suck={k:PU,m:'pump',dir:1,oil:'green',h:'向右下拉，吸走绿雾'};

export class Sample extends Fault {
  constructor(E,i) {
    const pump={k:PU,m:'pump',dir:1,oil:i?'green':'clear',h:i?'向右下拉，抽管口的水':'向右下拉，抽上游的水'};
    super({k:-1,label:i?'取管口浓水':'取上游清水',cause:i?'排污管':'上游石缝',pri:.32,w:1.7,
      pos:(i?GREEN:CLEAR).clone(),off:V(-.77,.36,.18),steps:i?[pump]:[grab,pump],back:true,
      aimSpec:{r:1.26,p:.163,s:.41}});
    this.E=E;this.sample=i;this.tube=E.site.case.tubes[i];this.look=this.pos.clone().add(V(-.23,.23,0));
  }
  fx(){}
  later(){const E=this.E;return E.first!=null&&E.first!==this.sample&&!E.second;}
  a(){return this.jaw||(this.s.m==='fit'&&G.cur===this?this.hole().add(this.off):this.hole());}
  use() {
    if(this.s.m==='fit')this.put(this.a());
    else this.prepare();
  }
  // 真正拉动活塞或把取样管插进石缝，才决定先取哪管。仅查看不作决定。
  commit(){this.E.first??=this.sample;}
  put(p) {
    const E=this.E,o=E.site.bevel;
    o.position.copy(p||this.hole());
    E.target=p?.clone()||null;
  }
  prepare(){
    const at=this.hole().add(V(-.42,.12,.06)),o=this.tube.o;
    o.visible=true;o.position.copy(at);o.scale.setScalar(1.22);
    this.E.target=at.clone().add(V(-.09,.23,0));
  }
  on(){
    this.commit();this.tube.fill(this.p);
    if(this.sample&&this.E.first===0){
      this.tube.o.rotation.z=.058*Math.sin(this.tw*24)*(1-this.p);
      if(this.E.on_)G.shake=Math.max(G.shake,2.4);
    }
  }
  left(i){
    if(!this.sample&&!i){this.commit();this.put(null);this.prepare();return;}
    this.tube.fill(1);this.E.got++;
    A.clink();G.fx.bubbles(this.hole(),12,2,.5);
  }
  upd(dt){
    super.upd(dt);
    if(this.done||G.cur===this)return;
    if(!this.sample&&!this.st)this.E.site.bevel.position.copy(this.hole());
    if(this.E.first==null)this.tube.o.visible=false;
  }
}

// 探针照的正是管口铸字。钢肋间只有一个位置能看到黑鸟，停下来确认。
export class Stamp extends Fault {
  constructor() {
    const pos=MARK.clone().add(V(.19,0,-.25));
    super({k:-1,label:'漆下还有字',cause:'救援队编号',blind:1,view:'wall',w:1.4,
      pos,steps:[{k:XR,m:'scan',h:'沿编号来回扫，看到鸟就停'}]});
    this.x=new Xray(this,{kind:'casting',view:'wall',a:MARK.clone().add(V(-.86,0,-.25)),
      b:MARK.clone().add(V(.86,0,-.25)),pos,half:.289,near:.26,
      hint:'拿探针，照照那层漆底下。',hint2:'看见鸟的轮廓就停住。',
      beat:v=>A.nz(.071,1650+v*1270,1,.025+.28*v,1180)});
  }
  fx(){}
  upd(dt){
    if(!this.done&&this.x.upd(dt)){
      this.blind=0;this.next(qt(this.x.tw,[5,9,16]));
    }
    super.upd(dt);
  }
}

export class FogBank extends Fault {
  constructor(E) {
    super({k:-1,label:'绿雾挡住了',cause:'管口喷出的污水',pos:MARK.clone(),steps:[suck],
      aimSpec:{r:1.22,p:.19,s:.39}});
    this.E=E;
  }
  fx(){}
  on(){this.E.fume=1-this.p;}
}

const heat={k:TO,m:'hold',v:.61,h:'烤到边翘起就松手'};
const peel={k:GR,m:'pull',way:-2.32,d:100,k2:.62,h:'趁热，往左上揭下来'};
export class Peel extends Fault {
  constructor(E){
    super({k:-1,label:'编号翘边了',cause:'新喷上去的假编号',pos:MARK.clone().add(V(-.56,.28,0)),
      w:1.7,steps:[heat,peel],aimSpec:{r:1.45,p:.155,s:.41}});
    this.look=MARK.clone();this.E=E;this.base=MARK.clone();
  }
  fx(){}
  put(p){
    const E=this.E,o=E.site.chip;
    if(this.done)return;
    E.peeled=!!p;
    if(!p){o.position.copy(this.base);o.rotation.set(0,0,0);E.target=null;return;}
    o.position.copy(this.base).add(p.clone().sub(this.pos));
    o.rotation.set(.12*this.q,-.34*this.q,.14*this.q);
    E.holdAt=p.clone();
  }
  up(){
    super.up();
    if(!this.done)this.E.holdAt=null;
  }
  on(){
    const E=this.E;
    if(this.s.m==='pump')E.fume=1-this.p;
    else if(this.s.m==='hold'){
      E.site.skin.material.color.setRGB(1+.91*this.p,1-.39*this.p,1-.64*this.p);
      E.site.chip.rotation.y=-.19*this.p;
      if(Math.random()<.2)G.fx.spark(this.hole(),1,1);
    }
  }
  left(){
    if(this.s.m==='pull'){
      this.E.peeled=true;this.E.site.cover.visible=true;this.E.site.stamp.visible=false;this.E.site.skin.material.color.set(0xffffff);
    }else if(this.s.m==='hold'){
      this.hot=G.hard?5.8:8.0;this.stuck=0;this.released=false;this.label='趁热揭编号';A.clink();
    }else this.label='揭剩下的漆';
  }
  upd(dt){
    super.upd(dt);
    if(this.done||this.s.m!=='pull'||this.hd)return;
    const E=this.E;
    if(!grip.touch||G.tool!==TO)this.released=true;
    // 火烤够了还不松手：第一层焦掉，吸掉新冒出来的雾，再取另一边。
    if(!this.released&&!E.burned&&(this.stuck+=dt)>(G.hard?.54:.88)){
      E.burned=1;E.fume=1;
      this.label='漆焦了，吸雾';this.steps.splice(this.st,0,suck,heat);
      E.site.skin.material.color.setRGB(.48,.31,.16);E.site.chip.rotation.y=0;
      this.bad++;G.fx.shards(this.hole(),14);A.crackle();G.redo(this);
      E.shout('烧焦了！还好右边剩了半张。','alert',()=>!this.done&&this.s.m==='pump');
      this.pos.x=MARK.x+.55;
      return;
    }
    this.hot-=dt;
    if(this.hot<=0){
      --this.st;this.qs.length=this.st;this.hot=0;this.p=this.tw=this.touched=0;
      E.site.skin.material.color.set(0xffffff);E.site.chip.rotation.y=0;
      this.label='漆又硬了';G.note('凉了，重新烤',this.hole());G.redo(this);
    }
  }
}

// 开阀的目的不是修漏口。放进来的水留在前舱，手动关上并拔出活塞后船头才抬起来。
export class Ballast extends Fault {
  constructor(E,drain=false) {
    const f=new Flange(CREW,false);
    const turn={k:IW,m:'turn',dir:drain?1:-1,n:1.55,h:drain?'顺时针拧回去':'逆时针拧，放水压低船头'};
    super({k:CREW,pos:f.pos,key:f.key,dir:f.dir,label:drain?'前舱水太多':'船头太高',
      cause:'前舱进水阀',w:1.4,pri:.18,aimSpec:{r:.71,p:.15,s:.33},
      steps:drain?[turn,{...suck,oil:'clear',h:'向右下拉，抽出前舱水'}]:[turn]});
    this.E=E;this.drain=drain;
  }
  part(){return G.boat.n[this.key];}
  flow(){return this.drain?(this.st?0:1-this.p):this.p;}
  jet(){return {p:this.hole(),n:this.dir,q:.83*this.flow()};}
  fx(){}
  on(){
    const E=this.E,s=G.sim;
    if(this.drain){
      if(this.st)s.lv[CREW]=Math.min(s.lv[CREW],this.before*(1-this.p));
      else E.filling=1-this.p;
    }else{
      s.trim=true;E.filling=this.p;
      s.lv[CREW]=Math.max(s.lv[CREW],.225*this.p);
    }
  }
  left(i) {
    if(!this.drain){this.E.filling=1;G.sim.trim=true;}
    else if(!i){this.before=G.sim.lv[CREW];this.E.filling=0;}
    else{G.sim.trim=false;this.E.raised=true;}
  }
}

export class Latch extends Fault {
  constructor(E){
    super({k:-1,pos:LATCH.clone(),off:V(.67,.27,.09),label:'锁上样本箱',cause:'最后一只锁',
      w:2.4,pri:.51,steps:[{...grab,h:'把锁扣拖进圈里'},{k:IW,m:'turn',n:2,h:'顺时针拧到底'}],
      aimSpec:{r:1.23,p:.165,s:.39}});
    this.E=E;this.look=LATCH.clone();this.o=E.site.case.clasp;this.put(this.a());
  }
  fx(){}
  a(){return this.jaw||(this.st?this.hole():this.hole().add(this.off));}
  put(p){this.o.position.copy(p||this.hole()).sub(this.E.site.case.o.position);}
  part(){return this.o;}
  left(i){
    if(!i){this.put(null);this.label='拧紧锁扣';A.door(true);}
    else{this.E.locked=true;this.o.material.emissive.set(0x195834);A.ringOut();}
  }
}


// 装上船头的缆头。艇还没靠到墩子时就能接，移动时拉到位比顶着水头推更划算。
export class Mooring extends Fault {
  constructor(E) {
    const pos=V(4.24,.25,.68);
    super({k:-1,pos,off:V(.94,-.34,.07),label:'接上定位缆',cause:'管口回流太急',
      w:1.6,steps:[{...grab,h:'拉回缆头，套上销子'},{k:IW,m:'turn',n:2,dir:1,h:'顺时针把销子拧紧'}],
      aimSpec:{r:1.14,p:.18,s:.40}});
    const ring=new T.TorusGeometry(.135,.038,10,22);
    this.eye=mesh(mg([ring,at(box(.21,.12,.09),.205,0,0)]),new T.MeshStandardMaterial({color:0xe8bd64,metalness:.67,roughness:.38}),false);
    this.pin=mesh(mg([at(cyl(.078,.12,6),0,0,0,Math.PI*.5),at(box(.135,.04,.022,.009),0,0,.062)]),
      new T.MeshStandardMaterial({color:0xb8cad4,metalness:.68,roughness:.32}),false);
    this.pin.position.copy(pos);this.pin.visible=true;
    this.line=cable(E.root);this.end=V(5.83,-.55,.26);
    E.root.add(this.eye,this.pin);
    this.E=E;this.put(this.a());
  }
  a(){return this.jaw||(this.st?this.hole():this.hole().add(this.off));}
  part(){return this.pin;}
  fx(){}
  put(p){this.eye.position.copy(p||this.hole());this.line.span(this.eye.position,this.end,1.38);}
  left(i){
    if(!i){this.put(null);this.label='拧紧定位销';A.bite();}
    else {this.line.visible=false;this.E.rigged=true;A.knock(.72);}
  }
}

// 取样管本身就是抓钳要拿的工件。装回各自的衬套，箱沿相应的灯才会亮。
export class Stow extends Fault {
  constructor(E,i) {
    const pos=E.site.case.point(i),o=E.site.case.tubes[i].o;
    const off=o.position.clone().sub(pos);
    super({k:-1,pos,off,label:i?'浓水放回箱里':'清水放回箱里',cause:'装满的取样管',w:1.55,
      steps:[{...grab,h:'往左下拖，把管子放进箱里'}],
      aimSpec:{r:Math.max(2.1,off.length()*.61),p:.20,s:.53}});
    this.o=o;this.E=E;this.slotNo=i;this.put(o.position);
  }
  a(){return this.jaw||this.o.position.clone();}
  fx(){}
  put(p){
    if(this.done)return;
    this.o.position.copy(p||this.hole().add(this.off));
    this.E.holdAt=this.o.position.clone().add(V(-.11,.22,0));
  }
  left(){
    const E=this.E;
    E.site.case.store(this.o,this.slotNo);E.target=E.holdAt=null;
    G.fx.pop(this.hole(),.58,[.35,1.04,1.25]);A.clink();
  }
}


// 展示过的正反面都要留存。把实物送进衬套，敲合两端的封条。
export class BagLabel extends Fault {
  constructor(E){
    const pos=E.site.case.point(2),o=E.site.chip;
    super({k:-1,pos,off:V(.83,.21,0),label:'收好假编号',cause:'揭下来的油漆会碎',
      steps:[{...grab,h:'把编号放到两管水旁边'},{k:PU,m:'pump',dir:1,oil:'air',h:'向右下拉，抽气封袋'}],
      aimSpec:{r:1.23,p:.17,s:.40}});
    this.E=E;this.o=o;
    this.clips=[-1,1].map(k=>{
      const q=mesh(box(.038,.35,.058,.009),new T.MeshStandardMaterial({color:0xe1d1a4,metalness:.6,roughness:.33}),false);
      q.position.set(.316+k*.257,.17,.226);q.rotation.z=k*.79;q.visible=false;E.site.case.o.add(q);return q;
    });
  }
  fx(){}
  a(){return this.jaw||(this.st?this.hole():this.o.position.clone());}
  put(p){
    this.o.position.copy(p||this.pos.clone().add(this.off));
    this.E.holdAt=this.o.position.clone().add(V(.25,.154,0));
  }
  on(){
    const free=1-this.p;
    this.clips.forEach((q,i)=>{q.rotation.z=(i?1:-1)*.79*free;q.position.y=.17*free;});
  }
  left(i){
    const E=this.E;
    if(!i){
      E.site.case.store(this.o,2);this.label='抽气封袋';
      this.clips.forEach(q=>q.visible=true);
      E.target=E.holdAt=null;
    }else A.clink();
  }
}

// 大闸开启后缆头被压进护板。卸下拉力再割掉变形护板，沿用进场时拧上的同一只销。
export class CastOff extends Fault {
  constructor(E){
    const m=E.mooring,pos=m.pos.clone(), at=(x,y)=>pos.clone().add(V(x,y,.15));
    super({k:-1,pos,label:'缆头被夹住了',cause:'大水把护板压在定位销上',w:2.1,
      steps:[{k:TO,m:'trace',v:29,h:'沿虚线割开压扁的护板'},
        {k:IW,m:'turn',n:2,dir:-1,h:'逆时针，拧松定位销'},
        {k:GR,m:'pull',d:104,way:0,h:'往右拉，松掉缆头'}],
      aimSpec:{r:.92,p:.155,s:.38}});
    this.E=E;this.m=m;
    this.cutline([at(-.36,-.059),at(-.23,.149),at(0,.212),at(.24,.162),at(.36,-.034)],.011);
    this.plate=mesh(box(.786,.612,.068,.026),new T.MeshStandardMaterial({color:0x764023,metalness:.37,roughness:.5}),false);
    this.plate.position.copy(at(0,0));this.plate.position.z-=.044;E.root.add(this.plate);
    this.plate.rotation.z=-.07;
  }
  fx(){}
  a(){return this.st?this.jaw||this.hole():this.at(this.i);}
  part(){return this.m.pin;}
  put(p){this.m.eye.position.copy(p||this.pos);}
  on(){if(!this.st)G.fx.spark(this.a(),1,1.3);}
  get tight(){return this.E.tension>.47;}
  hint(){return !this.st&&this.tight?[TO,'先点推进，让缆绳松一点']:super.hint();}
  hold(...args){
    if(!this.st&&this.tight){
      if(!(this.pin>0)){G.note('缆太紧，点推进',this.hole(),1);this.pin=1.3;A.knock(.4);}
      return;
    }
    super.hold(...args);
  }
  left(i){
    if(!i){
      this.plate.visible=false;G.fx.shards(this.pos,12);this.label='松开定位销';A.pull();
    }else if(i===1){
      this.label='卸下缆头';this.m.pin.visible=false;A.clink();
    }else{
      this.E.detached=true;
      this.m.eye.visible=false;this.E.tow.visible=false;
      G.fx.bubbles(this.pos,13,4,.6);A.release();
    }
  }
}
