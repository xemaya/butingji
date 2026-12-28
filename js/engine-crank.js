// 第四场专用机械件。沿用现有抓取、转动和咬合，只给点火加上节拍窗口。
import { THREE, V, clamp, box, cyl, at } from './kit.js';
import { G } from './game.js';
import { A } from './engine-audio.js';
import { GR, IW } from './gear.js';
import { Fault } from './chain.js';
import { Gears } from './faults.js';
import {seal} from './engine-seal.js';

export const ORDER=[0,2,4,6,8,1,3,5,7];
function metal(color,p=.75){return new THREE.MeshStandardMaterial({color,metalness:p,roughness:.36});}
function attach(group,geometry,material,x=0,y=0,z=0){
  const mesh=new THREE.Mesh(geometry,material);mesh.position.set(x,y,z);
  mesh.userData.keep=1;group.add(mesh);return mesh;
}
function sealPlate(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  seal(canvas.getContext('2d'),128,128,124,'#fff4ba');
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false});
}
function pin(){
  const group=new THREE.Group(),iron=metal(0x5a6670),gold=metal(0xe4a849);
  const shape=new THREE.Shape();
  shape.moveTo(-.11,-.255);shape.lineTo(.075,-.223);shape.lineTo(.134,.18);
  shape.lineTo(.105,.222);shape.lineTo(-.135,.222);shape.closePath();
  attach(group,new THREE.ExtrudeGeometry(shape,{depth:.068,bevelSize:.009,bevelThickness:.008,bevelSegments:2}),iron);
  attach(group,box(.323,.056,.113,.009),gold,0,.169,.05);
  attach(group,box(.25,.034,.10,.009),gold,0,-.182,.04);
  attach(group,at(cyl(.108,.026,24),0,0,0,Math.PI/2),metal(0x87290f,.43),0,0,.084);
  attach(group,new THREE.PlaneGeometry(.207,.207),sealPlate(),0,0,.10);
  return group;
}
export function disposePart(group) {
  if (!group) return;
  group.removeFromParent();
  const mats=new Set();
  group.traverse(o=>{o.geometry?.dispose();if(o.material)mats.add(o.material);});
  for(const m of mats){m.map?.dispose();m.dispose();}
}
export class OpenGear extends Gears {
  constructor() {
    super();this.cameraKind='Gears';
    this.label='抽齿轮停机';this.steps[0].h='向外拖出齿轮';
  }
  fx(e){e.shake+=.5;}
  down(x,y) {
    if(G.alt<330 && !this.warn){
      this.warn=true;
      G.yell('太低了，先爬高再抽！','panic');
      return false;
    }
    return super.down(x,y);
  }
}
// 钢楔正压在曲轴轴头。夹起后复用前盖的物证镜头。
export class Wedge extends Fault {
  constructor(){
    super({view:'crank',cameraKind:'Hoop',label:'拔出钢楔',boss:1,w:1,
      steps:[{k:GR,m:'pull',d:92,k2:.55,way:-.5,h:'向外拔出钢楔'}]});
  }
  born(){
    const ep=G.ep;
    this.owner=ep;ep.oldRing=G.parts.ring;ep.oldRing.visible=false;
    this.item=ep.wedge=G.parts.ring=pin();
    G.e.crank.add(this.item);this.put();
  }
  hole(){return V(0,0,.41);}
  put(v){this.item.position.copy(v?G.e.crank.worldToLocal(v.clone()):this.hole());}
  gone(){
    if(!this.item)return;
    if(this.done)G.reveal();
    else this.owner.restoreSeal();
    this.item=null;
  }
}
export class Balance extends Fault {
  constructor(){
    super({cameraKind:'Union',boss:1,w:1,view:'crank',label:'锁紧平衡块',pos:V(0,0,.43),
      steps:[{k:IW,m:'turn',n:2.1,dir:1,h:'顺时针拧紧平衡块'}]});
  }
  born(){
    const a=this.hub=new THREE.Group();
    G.e.crank.add(a);a.position.set(0,0,.28);
    const steel=metal(0xd19751),iron=metal(0x293c42);
    attach(a,box(.88,.37,.082,.036),iron,0,0,.006);
    attach(a,at(cyl(.235,.052,32),0,0,0,Math.PI/2),steel,0,0,.047);
    for(const x of [-.34,.34])attach(a,at(cyl(.068,.09,6),0,0,0,Math.PI/2),steel,x,0,.067);
    this.nut=attach(a,at(cyl(.14,.12,6),0,0,0,Math.PI/2),metal(0xeee3bb),0,0,.125);
    attach(this.nut,box(.16,.025,.014,.006),iron,0,0,.062);
  }
  part(){return this.nut;}
  on(){this.nut.position.z=.125-.043*this.p;}
  gone(){disposePart(this.hub);this.hub=null;}
}
// 一次脉冲只能敲一次。打准六个不同的缸，剩下三缸由飞轮带起来。
export class Relight extends Fault {
  constructor(){
    super({cameraKind:'Gate',view:'open',boss:1,w:2,label:'敲中六次点火',beat:1,
      steps:[{k:IW,m:'tap',n:6,h:'外圈缩到内圈，敲一下'}]});
    this.period=G.hard?.68:.80;
    this.span=G.hard?.139:.183;
    this.armed=false;this.elapsed=0;this.last=0;this.hit=0;this.missed=0;this.judged=-9;
    this.live=new Set();this.index=0;this.until=1.25;this.previous=-3;
  }
  hole(){return V(0,1.17,G.e.gears.position.z+.20);}
  get leftTime(){return this.until-this.elapsed;}
  get key(){return ORDER[this.index%ORDER.length];}
  get hot(){return Math.abs(this.leftTime)<=this.span;}
  get phase(){return clamp(this.leftTime/(this.index===0?1.25:this.period-this.span));}
  down(){
    if(this.done||!this.armed)return false;
    this.touched=1;this.idle=0;
    const ready=this.elapsed-this.previous>this.period*.45;
    this.previous=this.elapsed;
    if(this.judged===this.index)return false;
    // 外圈刚出现时的早敲，算这一次抢拍。已亮的缸保持亮着。
    this.judged=this.index;
    if(!ready||!this.hot){
      const late=this.leftTime>this.period*.5 && this.index>0;
      G.note(!ready?'别连点，等下一拍':late?'晚了，早一点敲':'早了，等圈合拢',this.hole(),1);G.hud.buzz(8);A.slip();return false;
    }
    this.live.add(this.key);this.hit=this.live.size;this.p=this.hit/6;
    G.knock();A.bang(this.key,.58+this.hit*.064);A.clang(.5);G.fx.spark(this.hole(),13,3,[4,3,1]);
    G.hud.buzz(21);G.shake=6;
    if(this.hit>=6){G.tween(G.e,'gearOut',0,.23);this.next(this.missed===0?4:this.missed<3?3:2);}
    return false;
  }
  upd(dt){
    super.upd(dt);if(this.done)return;
    // 第一个收圈从扳手咬合后起算，选工具和推近时仍在掉高度，不会平白误判晚拍。
    if (!this.armed) {
      if (G.hud.grip.t!==this)return;
      this.armed=true;
    }
    this.elapsed+=dt;
    if(this.leftTime<=0 && this.last!==this.index+1){
      this.last=this.index+1; A.tick(.52);G.hud.buzz(6);
    }
    if(this.leftTime < -this.span){
      if(!this.live.has(this.key)&&(this.hit>0||this.elapsed>4)){
        if(this.judged!==this.index&&this.elapsed-(this.warnAt??-5)>2.4){
          this.warnAt=this.elapsed; G.note('漏了一拍，跟下一圈',this.hole(),1);
        }
        G.sink(G.hard?12:9);this.missed++;G.shake=Math.max(3,G.shake);
      }
      do {this.index++;} while(this.live.has(this.key));
      this.until+=this.period;
    }
  }
  draw(o){
    const p=o.p,s=o.at(this),r=clamp(.14*s.k,17,30);
    p.beat(s.x,s.y,r,this.phase,this.hit,6,this.hot);
    o.mark(s,this);
  }
}
