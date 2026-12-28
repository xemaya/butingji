// 黑艇追击的作业。两条备选手势在第一次实际操作时分岔，不靠对话选项。
import { V, clamp, TAU } from '../kit.js';
import { Fault, qt } from '../chain.js';
import { G, P } from './game.js';
import { MOTOR, GAS } from './sim.js';
import { S as A } from './audio.js';
import { GR, IW, PU, TO } from './tools.js';
import { Hang, Rope, Wall } from './faults.js';
import { flat } from './bite.js';

const knock=(h,n=2)=>({k:IW,m:'tap',n,h});
const tighten={k:IW,m:'turn',n:1.46,h:'顺时针拧紧'};
const suck={k:PU,m:'pump',oil:'old',dir:1,h:'往右下拉，吸出铁屑'};

// 卡在船尾的铁屑。用气压枪安静地抽，或拿扳手把它震出来。
export class Shavings extends Fault {
  constructor(e){
    super({k:MOTOR,label:'桨里有铁屑',cause:'撞上铁架',w:1.4,pri:.12,
      pos:P(MOTOR,-.53,.02,.34),steps:[suck,tighten],aimSpec:{r:.66,p:.14,s:.32}});
    this.e=e;
  }
  born(){this.e.deck.filing.visible=true;}
  part(){return this.e.deck.filing;}
  need(){return this.st?IW:this.p>0?this.s.k:G.hud.tool===IW?[IW,PU]:[PU,IW];}
  use(k){if(!this.st&&!this.p)this.steps[0]=k===IW?knock('敲一下，震出铁屑',1):suck;}
  fx(e){e.motor*=this.st?.82:.51;}
  on(){if(!this.st)this.part().scale.setScalar(1-.87*this.p);}
  left(i){
    if(i)return;
    this.e.propFix=this.s.k===IW?'knock':'suck';
    if(this.s.k===IW){G.fx.spark(this.hole(),18,2);this.e.soundFrom(this.hole(),.46);}
    this.part().visible=false;this.label='拧紧桨帽';
  }
  gone(){this.part().visible=false;}
}

// 探针找到晃动的衬板。夹住的板子会磨破夹片，敲进去的铆钉会引来黑艇。
export class Clatter extends Wall {
  constructor(e){
    super();
    this.e=e;this.inside='clatter';this.label='舱里有响声';this.cause='内衬板被水头冲松';
    this.x.hint='拿探针照气舱。';this.x.hint2='找那块抖动的板，别松手。';
    this.steps.splice(1,2,{k:GR,m:'pull',way:Math.PI/2,d:78,h:'向下拉，夹住松片'});
    this.aimSpec={r:.51,p:.12,s:.30};
    // 这块板直接露在窗后，不再画旧任务的方形切割线。
    this.L=null;
  }
  a(){return this.hole();}
  born(){super.born();this.e.deck.plate(this.pos);}
  need(){
    if(this.st!==1||this.hit||this.hd)return super.need();
    return G.hud.tool===IW?[IW,GR]:[GR,IW];
  }
  use(k){
    if(this.st!==1||this.hit)return;
    if(k===IW)this.steps.splice(1,2,knock('敲入两枚铆钉'),tighten);
    else this.steps.splice(1,2,{k:GR,m:'pull',way:Math.PI/2,d:78,h:'往下拉，夹住松片'});
  }
  part(){return this.e.deck.tab;}
  on(){
    if(this.st===1&&this.s.k===IW){G.fx.spark(this.hole(),6,2);A.hit(this.hit);}
  }
  put(p){if(this.st===1)this.e.deck.tab.position.y=p?-.093*clamp(this.q):0;}
  left(i){
    if(!i){
      this.label='夹住或拧紧';
      this.e.shout('夹住没声。拧紧了能管到底。','alert',()=>this.st===1&&!this.hit&&!this.hd&&!this.done);
    }else if(i===1&&this.s.k===IW)this.label='拧紧松片';
  }
  gone(){
    super.gone();this.e.deck.tab.visible=false;
    if(!this.done)return;
    this.e.choosePlate(this.steps[1].k===GR);
  }
}

// 泵里有半截拖网。冰冻以后，敲碎更快，拿焊割枪慢切则不会传出敲击声。
export class Net extends Rope {
  constructor(e){
    super();this.e=e;this.label='拖网缠泵';
    this.steps[1]=knock('趁硬敲碎，敲三下',3);this.steps[2]={...this.steps[2],h:'往右拉，夹走断绳'};
  }
  need(){
    if(this.st!==1||this.p>0)return super.need();
    return G.hud.tool===TO?[TO,IW]:[IW,TO];
  }
  use(k){
    if(this.st!==1||this.p>0)return;
    if(k===TO){
      this.steps[1]={k:TO,m:'trace',v:23,h:'沿绳结慢割，别弄响'};
      this.cutline([[-.25,.08],[-.07,-.035],[.125,.11],[.265,-.05]].map(([x,y])=>this.pos.clone().add(V(x,y,.19))),.009);
      this.quiet=true;
    }else{
      this.steps[1]=knock('趁硬敲碎，敲三下',3);this.quiet=false;
    }
  }
  a(){return this.s.m==='trace'?this.at(this.i):this.hole();}
  left(i){
    super.left(i);
    if(!i){
      this.label='敲断或慢割';
      this.e.shout('敲断快。慢慢割，它听不见。','calm',()=>this.st===1&&!this.p&&!this.done);
    }else if(i===1){this.e.netFix=this.quiet?'cut':'knock';this.label='夹走断绳';}
  }
  on(n){
    if(this.s.m==='trace'){
      this.v.hit=Math.floor(this.p*3);
      if(n%5===0)G.fx.spark(this.a(),2,.65);
    }else super.on(n);
  }
}

// 钩住以后，要先从箱扣里提出来，再亲手把它挂到锚眼。第二步真的量到锚眼的距离。
export class Reeve extends Hang {
  constructor(e){
    super(e);
    this.label='提起钩子';this.cause='钩尖穿过了锁扣';
    this.steps.unshift({k:GR,m:'pull',way:-TAU/4,d:67,h:'向上提，摘下钩子'});
    this.steps[1].h='拖到金色锚眼里';
    this.aimSpec={r:1.72,p:.125,s:.36};
    this.look=this.hole().lerp(e.anchor.eye(),.5);
  }
  hole(){return this.e.box.top.add(V(0,this.st?.39:0,0));}
  a(){return this.hole();}
  move(x,y){
    if(this.st)return super.move(x,y);
    const a=G.scr(this.hole());
    this.q=clamp((a.y-y)/70);
    this.put(this.hole().add(V(0,.39*this.q,0)));
    if(this.q===1){A.pull();this.hd=false;this.next(qt(this.tw,[2.2,4,7]));}
  }
  left(i){
    if(i)return;
    this.label='反挂旧锚';this.e.flare=4;
    this.e.shout('好！把它挂到锚上。','alert',()=>this.st===1&&!this.done&&!this.hd);
  }
  way_(){return flat(this,this.e.anchor.eye().sub(this.hole()));}
  gone(){
    if(this.done)this.e.tension();
  }
}

// 最后一声来自船壳，不是定时器。点中以后游戏才允许黑艇收绳。
export class Answer extends Fault {
  constructor(e){
    super({label:'敲响船壳',cause:'钩住了锚，等黑艇收绳',w:2,quiet:1,pri:2,k:GAS,
      pos:V(.57,.67,.82),steps:[knock('敲一下船壳',1)],aimSpec:{r:.83,p:.135,s:.34}});
    this.e=e;
  }
  part(){return this.e.deck.gong;}
  fx(){}
  on(){
    if(this.e.snag?.st!=='ready')return;
    this.e.answered=true;
    this.e.soundFrom(this.hole(),1);
    A.bang(2);G.hud.buzz([30,40,75]);
    G.fx.spark(this.hole(),13,2.2);
  }
}
