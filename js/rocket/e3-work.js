// 三处同形锁扣的探测、牵引钩与最后一根锁销。工具仍由 grip 接手。
import { V, clamp, TAU } from '../kit.js';
import { Fault, qt } from '../chain.js';
import { Xray } from '../xray.js';
import { XR, GR, IW } from './tools.js';
import { S as A } from './audio.js';
import { DECK, point, pivot } from './e3-bay.js';

export class ReadClaws extends Fault {
  constructor(E){
    const pos=pivot(E.loaded,.60);
    super({E,pos,label:'哪只锁在抖',blind:1,view:'claws',w:1.35,pr:18,
      steps:[{k:XR,m:'scan',h:'沿三只锁扣照一遍'}]});
    this.x=new Xray(this,{kind:'coupling',view:this.view,pts:[pivot(0,.60),pivot(2,.60),pivot(1,.60)],
      pos,half:.49,near:.43,hint:'拿探针照锁扣里面。',hint2:'哪根弹簧在抖，就停在哪儿。',
      beat:v=>{A.tn(125+86*v,.11,.06+.50*v,'triangle',92);A.nz(.05,1490+950*v,1.9,.026+.34*v);}});
  }
  upd(dt){
    if(!this.done&&this.x.upd(dt)){
      const G=this.E.G;
      this.blind=false;this.x.shut=1;
      this.next(qt(this.x.tw,[7,11,18]));
      G.go('all',.51);
    }
    super.upd(dt);
  }
  gone(){
    if(this.done){this.E.inspected=true;A.clang(.71);}
  }
}

// 拿同一只钩子从绞盘边拖到轴眼。咬住以后可在任意空处起笔。
export class TowHook extends Fault {
  constructor(E){
    super({E,pos:point(.68,-.87,.904),w:1.67,label:'挂牵引钩',pr:19,off:V(-1.40,.40,0),
      aimSpec:{r:1.56,p:.163,s:.35},steps:[
        {k:GR,m:'fit',h:'夹住钩子，往右下拖进圈里'},
        {k:IW,m:'turn',dir:1,n:1.69,h:'顺时针拧紧钩座'},
      ]});
    this.look=this.pos.clone().addScaledVector(this.off,.45);
  }
  born(){this.put(null);}
  a(){return this.st?this.hole():this.jaw?this.jaw.clone():this.hole().add(this.off);}
  put(q){
    if(q&&this.hd)this.jaw=q;
    if(!q)this.jaw=null;
    this.E.hookPosition=(q||this.a()).clone();
  }
  left(i){
    if(i)return;
    this.label='拧紧牵引钩';this.jaw=null;
    this.E.hookPosition=this.hole();
    this.E.lineOn=true;A.clang(.65);
  }
  on(){if(this.st)this.E.reel=.15+.27*this.p;}
  gone(){if(this.done){this.E.hooked=true;this.E.reel=.42;}}
}

// 末销有一道实物导轨，逆向拖不动。对齐后先挂住，在同一拉程里允许越过窄窗。
export class FinalPin extends Fault {
  constructor(E){
    super({E,pos:pivot(2,.81),w:2.3,pr:25,label:'拔最后一销',
      aimSpec:{r:.93,p:.147,s:.36},
      steps:[{k:GR,m:'pull',d:80,way:-TAU/4,h:'白点进绿格，往上拔'}]});
  }
  down(x,y){
    if(!this.E.aligned){
      if(this.E.G.now-(this.earlyAt??-2)>.68){
        this.E.G.note('还没对齐',this.hole(),1);A.slip();this.earlyAt=this.E.G.now;this.E.earlyPins++;
      }
      return false;
    }
    return super.down(x,y);
  }
  move(x,y){
    const G=this.E.G,a=G.scr(this.hole()),dy=clamp(a.y-y,0,92);
    if(y>a.y+30&&G.now-(this.backAt??-2)>.77){this.backAt=G.now;G.note('往上拔',this.hole(),1);}
    this.q=dy/83;G.vp={x:a.x,y:a.y-dy};
    this.E.pinRise=clamp(this.q);
    if(this.q>=1){
      this.hd=false;this.next(qt(this.tw,[2.1,3.4,6.2]));A.pull();
    }
  }
  up(){this.hd=false;if(!this.done)this.E.pinRise=0;}
  gone(){if(this.done)this.E.release();}
}

// 孤立的三只滚轮共用绳的机械坐标。探针照到不转的轴承，才露出油嘴。
export class ReadGuide extends Fault {
  constructor(E){
    const at=i=>point(-1.45+i*.72,-.81,.72);
    super({E,pos:at(E.blocked),label:'绳子卡住了',blind:1,view:'guideRoll',w:1.25,pr:17,
      steps:[{k:XR,m:'scan',h:'找卡住的轮子'}]});
    this.x=new Xray(this,{kind:'guideRoll',view:this.view,a:at(0),b:at(2),pos:this.pos,
      half:.37,near:.32,hint:'用探针扫绳上的三只轮子。',hint2:'对准没转的那只，别松手。',
      beat:v=>A.nz(.062,1180+1540*v,1.3,.05+v*.3)});
  }
  upd(dt){
    if(!this.done&&this.x.upd(dt)){
      this.blind=false;this.x.shut=1;
      this.next(qt(this.x.tw,[5,9,14]));this.E.G.go('all',.53);
    }
    super.upd(dt);
  }
}
