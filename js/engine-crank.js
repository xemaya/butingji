// 第四场专用的零件：机匣的检修把手、钢楔、平衡块、最后一次点火。抓、拧、敲的手势都是公用的，只有点火多一个节拍
import { THREE, V, TAU, clamp, damp, box, cyl, at } from './kit.js';
import { G } from './game.js';
import { A } from './engine-audio.js';
import { GR, IW } from './gear.js';
import { Fault } from './chain.js';
import { th } from './engine.js';
import {seal} from './engine-seal.js';

export const ORDER=[0,2,4,6,8,1,3,5,7];
const TURN=[0,2,6,8,1,3,7,5,4]; // 最后一次点火的次序：最底下两盏灯挨着工具栏，留给飞轮带起来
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
// 机匣盖上的检修把手。拉开就停机，什么时候拉由玩家定，所以不画坏处的圈，也不催
export class Latch extends Fault {
  constructor(){
    super({view:'all',cameraKind:'Gears',quiet:true,label:'拉开机匣',boss:1,w:0,pos:V(.50,.02,1.02),
      steps:[{k:GR,m:'pull',d:88,k2:.45,way:0,h:'往右拉开，停机'}]});
  }
  put(p){G.ep.ajar=p?.16*Math.min(1,this.q||0):0;}
  gone(){if(this.done&&G.ep.stall)G.ep.stall();}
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
    if(this.done)G.reveal();else this.owner.restoreSeal();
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
// 最后一次点火：圈合到哪只缸灯上，就敲哪一下。敲中六只，剩下三只由飞轮带起来；亮了的不用重敲
export class Relight extends Fault {
  constructor(){
    super({cameraKind:'Gate',view:'open',boss:1,w:2,label:'重新点火',beat:1,
      steps:[{k:IW,m:'tap',n:6,h:'两圈合上，敲一下'}]});
    this.period=G.hard?.68:.80;this.span=G.hard?.139:.183;
    this.armed=false;this.elapsed=0;this.last=0;this.hit=0;this.missed=0;this.judged=-9;
    this.live=new Set();this.index=0;this.until=1.25;this.previous=-3;this.spot=this.lamp(0);
  }
  lamp(k){const a=th(k),r=1.42;return V(Math.cos(a)*r,Math.sin(a)*r,.98);}
  hole(){return this.spot.clone();}
  get leftTime(){return this.until-this.elapsed;}
  get key(){return TURN[this.index%TURN.length];}
  get hot(){return Math.abs(this.leftTime)<=this.span;}
  get phase(){return clamp(this.leftTime/(this.index===0?1.25:this.period-this.span));}
  down(){
    if(this.done||!this.armed)return false;
    this.touched=1;this.idle=0;
    const ready=this.elapsed-this.previous>this.period*.45;this.previous=this.elapsed;
    if(this.judged===this.index)return false;
    this.judged=this.index;
    if(!ready||!this.hot){
      const late=this.leftTime>this.period*.5&&this.index>0;
      G.note(!ready?'等下一圈':late?'晚了':'早了',this.hole(),1);G.hud.buzz(8);A.slip();return false;
    }
    this.fire(this.key);
    if(this.hit>=6)this.next(this.missed===0?4:this.missed<3?3:2);
    return false;
  }
  fire(k){
    this.live.add(k);this.hit=this.live.size;this.p=this.hit/6;
    G.knock();A.bang(k,.58+this.hit*.064);A.clang(.5);G.fx.spark(this.lamp(k),13,3,[4,3,1]);G.hud.buzz(21);G.shake=6;
  }
  finish(){for(const k of TURN)if(this.hit<6&&!this.live.has(k))this.fire(k);if(!this.done)this.next(1);} // 蹭到树梢那一颠，全点着了
  upd(dt){
    super.upd(dt);if(this.done)return;
    const to=this.lamp(this.key);for(const c of ['x','y'])this.spot[c]=damp(this.spot[c],to[c],16,dt);
    // 扳手咬住以后才起第一圈，选工具、镜头推近的时候不算晚
    if(!this.armed){if(G.hud.grip.t!==this)return;this.armed=true;}
    this.elapsed+=dt;
    if(this.leftTime<=0&&this.last!==this.index+1){this.last=this.index+1;A.tick(.52);G.hud.buzz(6);}
    if(this.leftTime < -this.span){
      if(!this.live.has(this.key)&&(this.hit>0||this.elapsed>4)){
        if(this.judged!==this.index&&this.elapsed-(this.warnAt??-5)>2.4){this.warnAt=this.elapsed;G.note('漏了一圈',this.hole(),1);}
        this.missed++;G.shake=Math.max(3,G.shake);
      }
      do{this.index++;}while(this.live.has(this.key));
      this.until+=this.period;
    }
  }
  draw(o){
    const p=o.p,g=p.g,s=o.at(this),R=clamp(.13*s.k,14,26);
    for(let k=0;k<9;k++){
      const q=G.scr(this.lamp(k)),lit=this.live.has(k);
      g.beginPath();g.arc(q.x,q.y,R*.62,0,TAU);g.fillStyle=lit?'#ffd98a':'rgba(10,20,22,.88)';g.fill();
      g.lineWidth=2;g.strokeStyle=lit?'#fff6dc':'#8fa39b';g.stroke();
      if(lit){g.beginPath();g.moveTo(q.x-5,q.y);g.lineTo(q.x-1,q.y+4);g.lineTo(q.x+6,q.y-4);g.lineWidth=3;g.strokeStyle='#2b2010';g.stroke();}
    }
    if(this.armed) p.beat(s.x,s.y,R,this.phase,0,0,this.hot);
    o.mark(s,this);
  }
}
