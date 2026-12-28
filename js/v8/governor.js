// 决赛的两路限速锁。一条靠油门卸载，一条靠发动机脉冲脱齿。
// 只有接通的那条会亮，不受玩家拖动速度与刷帧频率影响。
import { THREE, V, TAU, box, cyl, at, mg, grp } from '../kit.js';
import { Fault, qt } from '../chain.js';
import { IW, GR } from './tools.js';
import { G } from './game.js';
import { S as A } from './audio.js';
import { BK } from './space.js';
import L from './layout.js';
import { strike, impactRing } from './incidents.js';

function lockBox() {
  const steel=new THREE.MeshStandardMaterial({color:0xbcc7c3,metalness:.81,roughness:.31}),
    paint=new THREE.MeshStandardMaterial({color:0x523066,metalness:.32,roughness:.43}),
    abs=new THREE.MeshStandardMaterial({color:0x18272b,metalness:.3,roughness:.46}),
    brass=new THREE.MeshStandardMaterial({color:0xffaa31,metalness:.7,roughness:.35});
  const group=grp(),cap=grp();group.add(cap);
  const part=(parent,g,m)=>{const q=new THREE.Mesh(g,m);parent.add(q);return q};
  const block=(w,h,d,x,y,z)=>at(box(w,h,d,.01),x,y,z);
  const axis=(r,h,x,y,z,n=16)=>at(cyl(r,h,n),x,y,z,Math.PI/2);
  part(group,block(.83,.48,.125,0,0,-.09),abs);
  part(cap,block(.775,.43,.12,0,0,.019),paint);
  const rails=[], pins=[],fins=[];
  for(const j of [-1,1]){
    rails.push(block(.85,.028,.048,0,j*.226,-.014));
    for (const k of [-1,1])pins.push(axis(.03,.04,j*.343,k*.156,.088,6));
    for (let i=0;i<6;i++)fins.push(block(.125,.012,.031,j*.238,.06-i*.033,.084));
  }
  part(group,mg(rails),steel);part(cap,mg(pins),brass);part(cap,mg(fins),abs);
  const rim=part(cap,at(new THREE.TorusGeometry(.136,.023,8,28),0,0,.099),steel);
  const latch=part(cap,axis(.111,.048,0,0,.102,8),brass);
  const key=part(cap,mg([axis(.057,.16,0,0,.184,8),block(.26,.062,.064,0,0,.252)]),steel);
  const cells=[];
  for(let j=-1;j<=1;j++){
    const dot=part(cap,axis(.021,.013,.21+.056*j,.145,.087),new THREE.MeshBasicMaterial({color:0x244943}));
    cells.push(dot);
  }
  // 紫漆与车检台同色，金属底板和锁芯分开，起销、落锤和取件都能在原位看见。
  return {group,cap,key,rim,latch,cells};
}
function dispose(g) {
  if(!g)return;
  const materials=new Set();g.removeFromParent();
  g.traverse(o=>{if(o.geometry)o.geometry.dispose(); if(o.material)materials.add(o.material)});
  materials.forEach(m=>m.dispose());
}
export class Governor extends Fault {
  constructor(){
    super({label:'限速锁',cause:'渡鸦遥控的限速锁扣死了',boss:1,pos:BK(0,0,L.cover+.18,.01),
      steps:[
        {k:GR,m:'pull',d:79,h:'夹出横销'},
        {k:IW,m:'tap',n:3,h:'两圈重合就敲一下'},
      ]});
    this.phase=1;this.beats=0;this.hits=0;this.errors=0;
  }
  get pedal(){return this.st!==1;}
  get needsPedal(){return this.pedal!==G.sim.slow;}
  get free(){return !this.needsPedal;}
  get beat(){return this.st===1;}
  get window(){return G.hard?.16:.23;}
  get onTime(){return (this.beats?Math.min(this.phase,1-this.phase):this.phase)<this.window;}
  get prompt(){return this.pedal?'先减速':'先加速';}
  hint(){return [this.s.k,(this.needsPedal?this.prompt+'，':'')+this.s.h];}
  fx(e){e.pow *= [.72,.82][this.st]??1;}
  born(){
    const v=this.v=lockBox();
    v.group.position.copy(this.pos);
    v.group.quaternion.setFromUnitVectors(V(0,0,1),BK(0,0,1).normalize());
    G.body.root.add(v.group);
  }
  hole(){return this.pos.clone().addScaledVector(BK(0,0,1),this.st===0?.25:.13);}
  put(p){
    if(!this.v)return;
    const {key,group,cap}=this.v;
    (this.st?cap:key).position.copy(p ? group.worldToLocal(p.clone()).sub(V(0,0,this.st?.13:.25)) : V());
  }
  gone(){dispose(this.v?.group);this.v=null;}
  left(i){
    if(i===0){this.v.key.visible=false; this.label='加速解锁';this.phase=1;}
    if(i===1){
      // 敲满三下，锁盒自己崩开，顺着风飞走
      const box=this.v.group;this.v=null;const from=box.position.clone();let t=0;G.lockOff=G.sim.distance;
      G.fly={step:dt=>{t+=dt;box.position.set(from.x+t*5.5,from.y+2.6*t-5*t*t,from.z+t*1.6);box.rotation.x+=dt*7;box.rotation.z+=dt*5;if(t>.9){dispose(box);G.fly=null;}},end:()=>{dispose(box);G.fly=null;}};
      A.burst();G.cue='限速解除';G.cueUntil=G.sim.t+2.1;}
    A.clink();
  }
  down(x,y){
    if(this.needsPedal){
      G.note(this.prompt,this.hole(),1); G.hud.buzz([8,20,8]);return false;
    }
    if(this.st!==1)return super.down(x,y);
    // 推近后对准锁齿的第一下能踩中就算。若还差半拍，别把定位当失误、占掉下一次敲击。
    if(this.pressedAt==null && !this.onTime && !this.aimed) {
      this.aimed=true;
      G.note('等两个圈重合再敲',this.hole(),1);
      return false;
    }
    const result=strike(this,this.beats,this.phase);
    if(result==='again')return false;
    if(result==='ready' && this.onTime){
      this.hits++;this.p=this.hits/3;G.kick=1;G.hud.buzz(20);
      A.clang(.9);G.fx.spark(this.hole(),14,2.2);G.shake=6;
      if(this.hits===3)this.next(qt(this.errors,[1,2,4]));
    }else {this.errors++;G.note(result==='rebound'?'别连点，等下一圈':this.phase>.5&&this.beats?'晚了，下一圈早点':'早了，等圈合拢',this.hole(),1);A.slip();}
    return false;
  }
  upd(dt){
    super.upd(dt);
    if(this.done || !this.v)return;
    if(this.beat && this.free) {
      this.phase-=dt/.83;
      if(this.phase<=0){this.phase+=1;this.beats++;if(G.cur===this)A.click();}
    }
    const v=this.v;
    v.cells.forEach((dot,i)=>dot.material.color.setHex(i<this.hits?0x8af3ce:this.needsPedal?0xe74829:0xffc554));
    v.latch.rotation.z=this.hits*TAU/12;
    v.rim.position.z=this.beat&&this.free?.016*Math.cos(this.phase*TAU):0;
  }
  draw(o){
    if(!this.beat) return super.draw(o);
    const s=o.at(this), r=Math.max(19,.13*s.k);
    if(this.needsPedal){o.shut(s,this);return;}
    o.p.beat(s.x,s.y,r,impactRing(this.beats,this.phase,this.window),this.hits,3,this.onTime);
    o.p.mark(s.x,s.y,r,o.on(this),o.was(this));
  }
}
