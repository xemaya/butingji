// 同一根油管从探针里发颤，到套上管夹，再到震动被截断。泵盖和断叶片也一直保留原件。
import { V, TAU } from '../kit.js';
import { Fault, qt } from '../chain.js';
import { Xray } from '../xray.js';
import { IW, GR, TO, LN, PU, XR } from './tools.js';
import { A } from './ep.js';
import { Tube } from './faults.js';
import { PUMP, FEEDS, AT_OUT } from './e2-bench.js';

const turn={k:IW,m:'turn',n:1.85,dir:1,h:'顺时针拧紧'};
const drag={k:GR,m:'fit',h:'拖到圈里扣住'};
const cut={k:TO,m:'trace',v:31,h:'沿虚线割开'};
const pull={k:GR,m:'pull',d:93,way:0,h:'向右拉出来'};

export class FeedClamp extends Tube{
  constructor(E){
    super(1);
    this.E=E;this.kin='Tube';this.label='管夹断了';this.cause='升空时磕弯了油管';
    this.pr=22;
    this.steps[0].h='拔走夹坏的旧管';
    this.steps[1].h='把新管拖回接头';
    this.steps[2].h='拧紧新管夹';
  }
  fx(e){e.pump*=.78;e.leak+=.047;}
  left(i){
    super.left(i);
    if(i===1){
      const clip=this.E.bench.clamps[0];clip.visible=true;clip.position.copy(this.pos).add(V(.14,0,.02));
    }
  }
  on(){super.on();if(this.st===2)this.E.bench.clamps[0].gap(1-this.p);}
  gone(){super.gone();if(this.done)this.E.q=Math.max(0,this.E.q-.26);}
}

export class Survey extends Fault{
  constructor(E,pump=false){
    const pos=pump?PUMP.clone().add(V(.024,.026,-.033)):FEEDS[E.badPipe].clone();
    const view=pump?'rotor':'feeds';
    super({E,pos,view,blind:1,label:pump?'泵里有异响':'哪根油管在抖',cause:pump?'有碎片卡住了':'震动绕过了夹座',
      steps:[{k:XR,m:'scan',h:pump?'沿泵盖扫，看到橙色就停':'上下扫，找打颤的管子'}]});
    const a=pump?PUMP.clone().add(V(-.32,.02,0)):FEEDS[0];
    const b=pump?PUMP.clone().add(V(.32,.02,0)):FEEDS[2];
    this.x=new Xray(this,{kind:view,view,a,b,pos,half:pump?.25:.232,near:.17,
      hint:pump?'拿探针照下面那只泵。':'拿探针照照那三根管子。',
      hint2:pump?'橙色的碎片卡在齿轮中间。':'看哪根管子里有东西在打颤。',
      beat:v=>A.nz(.049,420+v*1750,1.2,.048+.34*v,720)});
  }
  upd(dt){
    if(!this.done&&this.x.upd(dt)){
      this.blind=0;this.next(qt(this.x.tw,[5,9,16]));
    }
    super.upd(dt);
  }
}

// 夹近的一节还是先拆远端护板。预览不做决定，第一笔有效动作才定。
export class Seat extends Fault {
  constructor(E,double){
    const pos=double?AT_OUT.clone():V(-.063,FEEDS[E.badPipe].y,.721);
    super({E,pos,double,label:double?'切开护板':'夹住一节',pr:16,
      off:V(double?-.64:.57,.19,.08),w:1.9,aimSpec:{r:1.01,p:.159,s:.393},
      steps:double?[cut,{...drag,h:'拖进圈里，夹住两节'},turn]:[drag,turn]});
    this.o=E.bench.clamps[double?2:1];
    this.look=pos.clone();
    if(double){
      const pts=[[-.26,-.15],[-.18,.15],[.16,.15],[.26,-.16]];
      this.cutline(pts.map(([x,y])=>pos.clone().add(V(x,y,.09))),.0115);
    }
    this.t=.6;
    this.arrange();
  }
  part(){return this.o.screw;}
  a(){
    if(this.s.m==='trace')return this.at(this.i);
    return this.jaw||(this.s.m==='fit'&&this.E.G.bit===this?this.hole().add(this.off):this.hole());
  }
  put(p){this.o.position.copy(p||this.hole());}
  choose(){
    const E=this.E;
    if(E.catchSide)return;
    E.catchSide=this.double?'double':'single';
    for(const f of E.choices)if(f!==this){
      f.dead=true;f.o.visible=false;
    }
    E.bench.gate.visible=this.double;
  }
  on(i){
    if(this.s.m==='trace'){
      this.choose();if(i%4===0)this.E.G.fx.spark(this.a(),2,1.6);
    }
  }
  arrange(){
    const m=this.s.m;
    this.o.visible=m!=='trace';
    if(m!=='trace'&&!this.hd)this.put(this.a());
    this.o.gap(m==='turn'?1-this.p:1);
  }
  left(i){
    const E=this.E;
    this.choose();
    if(this.double&&!i){
      E.bench.gate.position.add(V(.54,-.24,.18));this.label='夹住两节';A.clang(.5);
    }
    if(this.s.m==='fit'){this.put(null);this.label='拧紧管夹';A.bite();}
  }
  upd(dt){super.upd(dt);if(!this.done&&!this.dead)this.arrange();}
  gone(){
    if(!this.done)return;
    this.o.gap(0);A.clang(.86);
    this.E.q=Math.max(.12,this.E.q-(this.double?1.35:.46));
  }
}

export class Shield extends Fault {
  constructor(E){
    super({E,pos:E.bench.gate.position.clone(),label:'护板飘出来了',cause:'刚割下的护板碰到管子',
      steps:[{...pull,h:'把护板夹走'}],aimSpec:{r:.96,p:.216,s:.41}});
  }
  put(p){this.E.bench.gate.position.copy(p||this.pos);}
  gone(){if(this.done)this.E.bench.gate.visible=false;}
}

export class Fumes extends Fault {
  constructor(E){
    super({E,pos:PUMP.clone().add(V(0,0,.14)),label:'油雾挡住泵盖',cause:'油从泵盖里渗了出来',
      aimSpec:{r:.952,p:.24,s:.395},
      steps:[{k:PU,m:'pump',dir:1,oil:'old',h:'向右下拉，吸掉油雾'}]});
  }
  fx(e){e.leak+=.052*(1-this.p);}
}

export class Cover extends Fault {
  constructor(E,shut=false){
    const steps=shut?[{...drag,h:'把盖子拖回油泵上'},turn]:[
      {...cut,h:'顺着外圈割开泵盖'},{...pull,way:0,h:'向右拉开泵盖'}];
    super({E,pos:PUMP.clone(),label:shut?'泵盖没合上':'泵盖烧粘了',cause:shut?'盖好才能点火':'外圈熔在一起了',
      steps,off:V(.53,.57,.104),pr:26,quiet:1,w:2,aimSpec:{r:1.11,p:.184,s:.38}});
    this.shut=shut;this.o=E.bench.plate;this.look=PUMP.clone().add(V(0,shut?.24:.02,0));
    if(shut){this.o.visible=true;this.put(this.hole().add(this.off));}
    else this.cutline(Array.from({length:27},(_,i)=>{
      const a=-TAU*.13+TAU*.78*i/26;
      return this.pos.clone().add(V(.395*Math.cos(a),.395*Math.sin(a),.067));
    }),.0192);
  }
  part(){return this.E.bench.stud;}
  a(){
    if(this.s.m==='trace')return this.at(this.i);
    return this.jaw||(this.shut&&!this.st?this.o.position.clone():this.hole());
  }
  on(i){if(this.s.m==='trace'&&i%2===0)this.E.G.fx.spark(this.at(i),2,1.7);}
  put(p){this.o.position.copy(p||(this.shut?this.hole().add(this.off):this.hole()));}
  left(i){
    if(!i){
      if(this.shut){this.o.position.copy(this.hole());this.label='拧紧泵盖';A.clang(1);}
      else{this.label='拉开外盖';A.pull();}
    }
  }
  gone(){
    if(!this.done)return;
    if(this.shut){
      this.E.sealed=true;this.E.opened=false;A.clang(.76);
    }else{
      this.o.visible=false;this.E.opened=true;A.prime();
    }
  }
}

export class Shard extends Fault {
  constructor(E){
    const o=E.bench.blade;
    super({E,pos:o.position.clone(),label:'叶片卡住齿轮',cause:'升空时断的那一截',
      quiet:1,w:2.1,aimSpec:{r:.654,p:.114,s:.268},steps:[
        {k:LN,m:'paint',v:.63,h:'来回涂，冻缩碎片'},
        {k:IW,m:'tap',n:3,h:'敲松碎片'},
        {...pull,h:'向右夹出碎片'}]});
    this.o=o;
  }
  on(i){
    const m=this.o.material;
    if(!this.st){m.emissive.setRGB(1-this.p,.24+this.p*.48,this.p*1.3);this.o.scale.x=1-.35*this.p;}
    if(this.st===1){this.o.rotation.z+=.12;A.hit(i);this.E.G.fx.spark(this.hole(),5,1.1,[1.2,1.5,1.8]);}
  }
  put(p){this.o.position.copy(p||this.pos);}
  left(i){
    if(i===0){this.label='敲松断叶片';A.ice();}
    if(i===1){this.label='取出断叶片';A.shatter();}
  }
  gone(){
    if(!this.done)return;
    const E=this.E;
    E.freeBlade=true;E.silent=1.09;E.heat=0;
    this.o.material.emissive.setRGB(.43,.19,.05);
    E.s.spd.fill(0);A.quiet();
  }
}
