// 作业动作直接操纵环上的陶瓷、磁靴、风机和排热口。
import { V, clamp, TAU } from '../kit.js';
import { Fault } from '../chain.js';
import { GR, IW, LN, PU, TO } from '../gear.js';
import { A } from './ep.js';
import { Shoe } from './faults.js';
import { axes, polar } from './layout.js';
import { near, TILE, TR, PORT } from './e2-stage.js';
import { FAN } from './e2-parts.js';

const pull={k:GR,m:'pull',way:0,d:93,h:'向右拖出来'};
const fit={k:GR,m:'fit',h:'拖回圈里装上'};
const turn={k:IW,m:'turn',dir:1,n:1.8,h:'顺时针拧紧'};
const heat={k:TO,m:'hold',v:.59,fire:1,h:'按住，烤松锈层'};
const tap={k:IW,m:'tap',n:3,h:'敲平翘边'};
const freeze={k:LN,m:'paint',v:.6,h:'来回喷凉'};
const plate=()=>axes(TILE).at(TR-.04,.02);
const choice=(E,r)=>{if(!E.route)E.select(r);};

export class LooseShoe extends Shoe{
  constructor(E){
    super(1,{cm:4.1,g:.255,keep:2.28,label:'右后磁靴松了',E,w:1.78});
    this.steps.push(turn);
  }
  down(x,y){if(this.st)return Fault.prototype.down.call(this,x,y);choice(this.E,'shoe');return super.down(x,y);}
  move(x,y){if(this.st)return Fault.prototype.move.call(this,x,y);return super.move(x,y);}
  up(){if(!this.st)super.up();}
  upd(dt){
    if(this.st){Fault.prototype.upd.call(this,dt);return;}
    super.upd(dt);
  }
  left(i){if(!i){this.label='锁紧磁靴';A.clang(.7);}}
  hint(){return this.st?[IW,'顺时针锁紧磁靴']:super.hint();}
  draw(o){return this.st?Fault.prototype.draw.call(this,o):super.draw(o);}
}

class Ceramic extends Fault{
  constructor(E,label,steps){
    const x=axes(TILE);
    super({E,label,steps,pos:plate(),x3:x,off:x.t.clone().multiplyScalar(-.62).addScaledVector(x.n,.42).add(V(0,.27,0)),
      size:.215,w:1.2,haste:3});
  }
  look(){return near(TILE,1.18,.8,.10);}
}
export class RemoveTile extends Ceramic{
  constructor(E){super(E,'左前砖裂了',[{...pull,h:'夹住旧砖，向右拖'}]);}
  down(x,y){choice(this.E,'tile');return super.down(x,y);}
  put(p){this.E.bad.position.copy(p||this.pos);}
  gone(){
    const E=this.E;
    E.bad.visible=false;E.th=.12;E.protection=Math.max(E.protection,1);
    E.parts.tilePatch.visible=false;E.G.fx.spark(this.pos,15,2.2);A.clang(.59);
  }
}
export class Insert extends Ceramic{
  constructor(E,lock=true){
    const steps=[{...fit,want:'tile',h:'把新砖拖进空位'},{...turn,h:'压住砖，顺时针拧紧'}];
    if(!lock)steps.unshift({k:PU,m:'pump',dir:1,oil:'mud',h:'向右下拉，吸净旧胶'});
    super(E,lock?'装上新砖':'砖槽里还有胶',steps);
  }
  hole(){return this.s.m==='turn'?this.x3.at(TR-.025,.457):this.pos.clone();}
  part(){return this.E.bolt;}
  put(p){if(this.s.m!=='fit')return;const o=this.E.slab;o.visible=!!p;if(p)o.position.copy(p);}
  left(){
    if(this.s.m==='pump'){this.label='装上新砖';this.E.protection=1;return;}
    if(this.s.m!=='fit')return;
    const E=this.E;E.slab.visible=true;E.slab.position.copy(this.pos);
    E.replaced=true;E.th=0;E.alertBrick=false;this.label='压实新砖';A.clang(.8);
  }
}
export class Insulate extends Ceramic{
  constructor(E){super(E,'裂砖发红',[{...freeze,h:'来回喷，给裂砖降温'},
    {k:PU,m:'pump',dir:-1,oil:'mud',h:'向左上推，抹隔热胶'}]);}
  on(){if(!this.st)this.E.th=Math.min(this.E.th,.9-this.p);}
  left(i){this.E.protection=i?2:1;this.E.th=-.45;if(!i)this.label='给裂砖打胶';}
}
export class Patch extends Ceramic{
  constructor(E){
    super(E,'砖角掉了',[{...fit,h:'把小补片盖住裂缝'},{k:TO,m:'trace',v:27,h:'沿补片边缘慢慢焊'},freeze]);
    this.cutline([[-.24,-.175],[-.24,.165],[.24,.165],[.24,-.175]].map(([x,y])=>this.x3.at(TR-.16,y,x)),.014);
    this.off.add(V(0,.04,0));
  }
  a(){return this.st===1?this.at(this.i):this.st?this.hole():this.jaw||this.hole().add(this.off);}
  put(p){
    const patch=this.E.parts.tilePatch;
    patch.visible=true;patch.quaternion.copy(this.E.bad.quaternion);
    patch.position.copy(p||this.pos.clone().addScaledVector(this.x3.n,.099));
  }
  born(){this.put(this.a());}
  on(i){if(this.st===1&&i%3===0)this.E.G.fx.spark(this.at(i),3,1.3);}
  left(i){if(!i)this.put(null);this.E.protection=1;}
}

// 进入排热口白线时不要把烙铁留在那里。被热风顶开的这一小段不会抹掉前面的进度。
export class Collar extends Fault{
  constructor(E){
    super({E,label:'卡箍锈死了',pos:E.boltP.clone(),size:.151,w:1.8,steps:[heat,{...turn,dir:-1,n:2.1,h:'逆时针，松开卡箍'}]});
  }
  part(){return this.E.nut;}
  look(){return {...near(PORT,1.24,.82,.42),at:polar(PORT,4.03,.46)};}
  hint(){return !this.st&&this.E.atMouth?[TO,'白斑过来了，先松手']:super.hint();}
  hold(...args){
    if(!this.st&&this.E.atMouth){
      if(!(this.pin>0)){this.E.G.note('先松手',this.pos,1);this.pin=1.25;A.arc(.64);this.bad+=.29;}
      this.E.G.drop(.24);return;
    }
    super.hold(...args);
  }
  on(){if(this.st)this.E.band.scale.setScalar(1+.12*this.p);}
  left(i){if(!i)this.label='松开卡箍';}
  gone(){A.clang(1);this.E.loose=true;}
}
export class Belt extends Fault{
  constructor(E){
    super({E,label:'风机皮带断了',pos:FAN.clone().add(V(.271,-.116,.046)),off:V(-.73,.154,.13),
      grow:.84,size:.183,w:1.88,steps:[{...pull,h:'向右拔出断带'},{...fit,h:'套上新皮带'},turn],
      aimSpec:{r:1.22,height:.77}});
    this.look=FAN.clone().add(V(.17,-.1,.04));
  }
  part(){return this.E.parts.fan.tension;}
  a(){return this.jaw||(this.st===1?this.hole().add(this.off):this.hole());}
  put(p){this.E.parts.fan.belt.position.copy(p||this.pos).sub(this.pos);}
  left(i){
    const fan=this.E.parts.fan;
    if(!i){this.label='换上新皮带';this.put(this.hole().add(this.off));fan.belt.material.color.setHex(0x689594);}
    if(i===1){this.put(null);this.label='绷紧皮带';}
  }
  gone(){this.E.beltOn=true;A.clang(1);}
}

export class Lift extends Fault{
  constructor(E,jam=false){
    const steps=[{...pull,d:86,way:-.28,h:jam?'向右拉起盖子':'白斑进白线，再向右拉'}];
    if(jam)steps.push({...heat,h:'烤软翘起的盖沿'},tap);
    super({E,jam,pos:E.mouth.clone().add(V(0,.12,.071)),label:jam?'这圈就开':'拉开排热盖',
      size:.185,w:jam?1.85:2.2,steps});
  }
  look(){return {...near(PORT,1.33,.91,.46),at:polar(PORT,4.11,.747)};}
  hint(){
    if(!this.jam&&this.E.inBand)return [GR,'现在，往右拉！'];
    return super.hint();
  }
  move(x,y){
    if(this.jam&&!this.E.choice)this.E.branch('jam');
    if(!this.jam){
      const g=this.E.G,p=g.scr(this.hole());
      if(Math.hypot(x-p.x,y-p.y)>79&&!this.E.inBand){
        this.E.ventMiss();this.hd=false;this.q=0;this.E.open=0;g.drop(.35);return;
      }
    }
    super.move(x,y);
  }
  put(p){
    if(this.st)return;
    this.E.open=p?clamp(this.q)*(this.jam?.43:1):0;
  }
  left(i){
    if(!this.jam){this.E.eject();return;}
    if(!i){this.E.open=.39;this.label='盖沿翘起来了';A.clang(.9);}
    if(i===2)this.E.open=.68;
  }
}


// 护网和轴共用同一架风机。护网拿走以后，换带、试转都能看清。
export class Guard extends Fault{
  constructor(E){
    super({E,label:'风机护网歪了',pos:FAN.clone().add(V(0,0,.17)),size:.18,
      steps:[{...turn,dir:-1,h:'逆时针，松开网罩'},{...pull,h:'往右把网罩取下'}],
      aimSpec:{r:1.07,height:.72}});
  }
  part(){return this.E.parts.fan.cap;}
  a(){return this.jaw||this.hole();}
  put(p){for(const o of [this.E.parts.fan.guard,this.E.parts.fan.cap])o.position.copy(p||this.pos).sub(this.pos);}
  gone(){const f=this.E.parts.fan;f.guard.visible=f.cap.visible=false;A.clang(.8);}
}
export class TestFan extends Fault{
  constructor(E){
    super({E,label:'试转风机',pos:FAN.clone().add(V(0,0,.085)),size:.175,
      steps:[{...turn,n:2,h:'顺时针试转两圈'}],aimSpec:{r:1.15,height:.72}});
  }
  on(){
    const tick=Math.floor(this.p*9);
    if(this.clicked!==tick){this.clicked=tick;A.click(.44);}
  }
  gone(){this.E.fanReady=true;A.nz(1.1,640,.78,.30,240);}
}

// 过江供暖泵的检修屏。排气时阀门打开，液体回流时转子随着手复位，送电后才持续转动。
export class Bleed extends Fault{
  constructor(E){
    const q=E.parts.pump.screen.position;
    super({E,label:'泵里憋了气',size:.16,pos:q.clone().add(V(.486,.016,.13)),
      aimSpec:{r:1.18,height:.66},steps:[{...turn,n:1.55,dir:-1,h:'逆时针松开排气阀'},
        {k:PU,m:'pump',dir:1,oil:'air',h:'向右下拉，抽出气泡'},
        {...turn,n:1.55,h:'顺时针关紧排气阀'}]});
    this.look=q.clone().add(V(.12,0,0));
  }
  on(){
    if(this.st===1)this.E.delivery=.82+.08*this.p;
    else this.E.pumpTurn=(this.st?1-this.p:this.p)*TAU*(this.st?-1.55:1.55);
  }
  left(i){
    this.label=i===0?'抽走气泡':'拧紧排气阀';
    if(i===1){A.clang(.75);this.E.delivery=.90;}
  }
}
