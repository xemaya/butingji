// 第二场实物。两管水、揭下来的编号、冲走的箱子，从取到手到结尾用同一批网格。
import { THREE as T, V, grp, mesh, at, box, cyl, mg, tube, cvTex, clamp, lerp, damp, sm } from '../kit.js';
import { shell, inner } from '../xray.js';
import { CREW } from './sim.js';
import { G, P } from './game.js';
import { Pod, seats } from './people.js';
import { stone, block } from './stone.js';
import { CROW } from './parts.js';
import { Outfall } from './sea.js';
import { Tube } from './outfall.js';
import { S as A } from './audio.js';

export const GREEN = V(6.45, -.31, .64), CLEAR = V(8.84, -.35, .64);
export const MARK = V(6.45, -1.39, 1.06), ARM = V(4.73, -1.12, .98);
export const BOX = V(3.26, -1.98, 1.12), LATCH = V(3.91, -1.85, 1.37);
const half = Math.PI / 2, Z = V(0, 1, 0);
const std = (color, metalness = .56, roughness = .37, rest = {}) =>
  new T.MeshStandardMaterial({ color, metalness, roughness, envMapIntensity: .85, ...rest });
const lit = (color, opts = {}) => new T.MeshBasicMaterial({color,...opts});
const add = (root, m, ...g) => { const o = mesh(g.length === 1 ? g[0] : mg(g), m, false); root.add(o); return o; };
const bolt = (x,y,z,r=.039) => at(cyl(r,.056,6),x,y,z,half);
const panel = (w,h) => new T.PlaneGeometry(w,h);
const line = (o,a,b) => {
  const d = b.clone().sub(a), l = d.length();
  o.position.lerpVectors(a,b,.5);
  o.scale.y = Math.max(.001,l);
  if(l>.001)o.quaternion.setFromUnitVectors(Z,d.divideScalar(l));
};

function decal(reverse, scan = false) {
  const c = document.createElement('canvas'); c.width=512; c.height=288;
  const g = c.getContext('2d'), bg = g.createLinearGradient(0,0,66,c.height);
  bg.addColorStop(0,scan?'#283e47':reverse?'#dec294':'#fc842b');
  bg.addColorStop(1,scan?'#07181f':reverse?'#ac8050':'#aa390c');
  g.fillStyle=bg;
  g.fillRect(0,0,c.width,c.height);
  if (reverse) {
    g.save();g.translate(91,15);g.scale(2.6,2.6);
    g.fillStyle=scan?'#f7ce78':'#130d08';g.fill(new Path2D(CROW));g.restore();
  } else {
    g.fillStyle='#fff5d9';g.fillRect(0,62,512,163);
    g.textAlign='center';g.textBaseline='middle';g.fillStyle='#14212b';
    g.font='900 117px "Noto Sans SC",sans-serif';g.fillText('救援 07',256,148,470);
    g.fillStyle='#461e0c';
    for(let i=0;i<27;i++){g.beginPath();g.moveTo(14+18*i,238);g.lineTo(24+18*i,238);g.lineTo(12+18*i,257);g.lineTo(2+18*i,257);g.fill();}
  }
  // 掉漆和沿着金属轧痕磨掉的擦痕。固定纹理，不能改变游戏随机序列。
  for(let i=1;i<760;i++){
    const y=Math.abs(Math.sin(i*7.11))*288, x=Math.abs(Math.sin(i*47.78))*512;
    g.fillStyle=i%3?'#240e0650':'#fff6df4a';
    g.fillRect(x,y,(i%8+.5)*(x<36||y<34||y>254?2.3:1),.45+i%3*.6);
  }
  return cvTex(c,1,true);
}

function jaw(root) {
  const gold=std(0xe19928,.34,.41), steel=std(0xb3c0c0), black=std(0x233038);
  const o=grp();root.add(o);
  add(o,black,at(cyl(.095,.24,16),-.28,0,0,0,0,half),at(cyl(.105,.076,22),-.17,0,0,half));
  add(o,gold,at(cyl(.118,.096,20),-.34,0,0,0,0,half));
  const parts=[-1,1].map(s=>{
    const p=grp();o.add(p);
    add(p,steel,tube([[-.19,0,0],[-.043,.102*s,0],[.052,.085*s,0],[.089,.03*s,0]],.024,18,8));
    add(p,black,at(box(.075,.036,.068,.009),.082,.028*s,0,0,0,-s*.32));
    return p;
  });
  add(o,steel,bolt(-.17,0,.054,.056));
  o.open=k=>parts.forEach((p,i)=>p.rotation.z=(i?1:-1)*.52*k);
  return o;
}

class Case {
  constructor(root) {
    const o=this.o=grp();root.add(o);o.position.copy(BOX);
    const gold=std(0xff8f1e,.26,.46,{emissive:0x502300,emissiveIntensity:.36});
    const seal=std(0x101f25,.32), steel=std(0x9ba9a9);
    add(o,gold,at(box(1.63,1.00,.33,.09),0,0,-.13),
      at(box(.84,.14,.15),0,.52,-.13));
    add(o,seal,at(box(1.44,.83,.14),0,0,.034),
      ...[-.76,.76].map(x=>at(box(.16,.88,.4),x,0,-.13)));
    add(o,steel,...[-.39,.39].flatMap(y=>[
      at(box(1.53,.046,.039,.009),0,y,.105),
      ...[-.751,.751].map(x=>bolt(x,y,.11))
    ]), ...[-.338,.046,.57].map(x=>at(box(.025,.722,.05,.01),x,0,.12)));
    this.slots=[V(-.509,0,.184),V(-.145,0,.184),V(.315,0,.184)];
    this.leds=this.slots.map(p=>add(o,lit(0xecd381),at(box(.204,.048,.035,.012),p.x,.434,.103)));
    this.has=[0,0,0];
    this.clasp=add(o,gold,at(box(.196,.533,.148),0,-.057,-.076),bolt(0,0,.002,.074));
    this.clasp.position.copy(LATCH).sub(BOX);
    add(o,steel,at(cyl(.15,.07,16),.66,.117,.145,half));
    this.tubes=[new Tube(root,true),new Tube(root)];
  }
  point(i) {
    return this.slots[i].clone().applyQuaternion(this.o.quaternion).add(this.o.position);
  }
  store(o,i) {
    this.o.add(o);o.position.copy(this.slots[i]);
    o.rotation.set(0,i===2?Math.PI:0,0);
    o.scale.setScalar(i===2?.36:.95);
    this.has[i]=1;
    this.leds[i].material.color.setRGB(.12,1.8,.65);
  }
  step(E) {
    const t=G.now;
    this.leds.forEach((o,i)=>{if(!this.has[i])o.material.color.setRGB(.42+.4*Math.sin(t*3-i),.34,.087);});
    if(E.lost)return;
    const drift=E.drift||0;
    this.o.position.copy(BOX).add(V(drift*(1.62+.07*Math.sin(t*3)),-drift*.53,.06*drift));
    this.o.rotation.z=-drift*(.23+Math.sin(t*3)*.07);
  }
}

// 肘后加上伸缩取样杆。起点按潜艇原有肩、肘两节解算，末端随夹爪上的取样管或漆片。
const rotate=(x,y,a)=>V(x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),0);
class Sampler {
  constructor(root) {
    const o=this.o=grp();root.add(o);
    this.sleeve=add(o,std(0xec9c20),cyl(.072,1,16));
    this.rod=add(o,std(0xbdc7cc),cyl(.042,1,16));
    this.grip=jaw(o);
    this.end=V(6.28,-1,.79);
  }
  step(dt,E) {
    const t=G.now, a=Math.sin(t*.5)*.035-G.m.roll*.5+E.arm, b=a+Math.sin(t*.63+1)*.06;
    const anchor=V(3.55,-1.62,.71).add(rotate(1.2,.6,a)).add(rotate(1.24,-.78,b));
    const q=this.end;
    this.o.visible=!!E.extension;
    if(!this.o.visible)return;
    if(E.holdAt)q.copy(E.holdAt);
    else q.lerp(E.target||anchor.clone().add(V(.49,.13,.07)),1-Math.exp(-dt*6.8));
    const dir=q.clone().sub(anchor), angle=Math.atan2(dir.y,dir.x);
    const p=q.clone().add(rotate(-.345,0,angle));
    line(this.rod,anchor,p);
    line(this.sleeve,anchor,anchor.clone().lerp(p,.52));
    this.grip.position.copy(q);this.grip.rotation.z=angle;
    this.grip.open(E.holdAt||E.target?0:.76);
  }
}

export class Evidence {
  constructor(root) {
    this.root=root;
    seats(root).forEach(j=>j.value=1);
    this.pods=[.57,-.665].map((x,i)=>{
      const p=new Pod(i);root.add(p.o);p.size(1.07);p.o.position.copy(P(CREW,x,-.44,.24));
      p.u.uC.value=CREW;p.u.uOut.value=0;return p;
    });
    this.case=new Case(root);
    this.arm=new Sampler(root);
    const bed=this.bed=grp();root.add(bed);
    const o=this.pipe=new Outfall(bed,GREEN.x,GREEN.y-.05);
    o.tag.visible=o.skin.visible=false;
    const rust=std(0x8a4623,.43,.62), brass=std(0xecaa56,.45,.44), steel=std(0xb5bab0);
    const base=grp();bed.add(base);base.position.copy(MARK);
    add(base,rust,at(box(2.14,1.15,.25,.09),0,.02,-.47),at(box(1.38,.65,.52),0,.43,-.61));
    add(base,brass,...[-1,1].map(s=>at(box(2.05,.048,.08),0,.518*s,-.303)));
    add(base,steel,...[-.956,.956].flatMap(x=>[-.39,-.13,.13,.39].map(y=>bolt(x,y,-.298,.049))));
    add(base,inner(std(0x456072,.18)),at(box(1.84,.951,.045),0,0,-.293));
    add(base,inner(lit(0xffffff,{map:decal(true,true)})),panel(.665,.422)).position.set(.19,0,-.26);
    add(base,inner(std(0xbeae65)),...[-.73,-.60,-.47,-.34,.64,.77].map(x=>at(box(.052,.593,.05),x,0,-.24)));
    this.stamp=add(base,shell(lit(0xd4b99b,{map:decal(true)})),panel(1.653,.926));
    this.stamp.position.z=-.193;
    this.cover=add(base,shell(std(0xc7ac88,.07,.93)),at(box(1.44,.741,.072,.031),-.061,-.06,-.116));
    this.cover.visible=false;
    // 一片双面薄漆皮。夹爪真的把它翻转半圈，反面不提前穿出来。
    const chip=this.chip=grp();root.add(chip);chip.position.copy(MARK);
    const face=this.skin=add(chip,shell(lit(0xffffff,{map:decal(false)})),panel(1.588,.889));
    const rev=add(chip,lit(0xffffff,{map:decal(true)}),panel(1.588,.889));
    rev.rotation.y=Math.PI;rev.position.z=-.032;
    this.scab=add(base,std(0x7d9d37,.12,.85),...Array.from({length:19},(_,i)=>
      at(new T.IcosahedronGeometry(.067+.05*Math.sin(i*2.21),1),Math.cos(i*6.283/19)*.51,
        1.03+Math.sin(i*6.283/19)*.089,-.46,0,0,i)));
    const rock=stone({tone:[2.4,2.47,2.49],sc:.26});
    block(bed,rock,V(8.8,-2.08,-.6),[1.38,2.45,.84],7,7);
    for(const s of [-1,1])block(bed,rock,V(8.84+.61*s,-1.4,-.08),[.51,1.62,.53],s+4,7);
    // 上游水从两块岩石中间流过，还没拿到样本也能从颜色和流向区分。
    const water=add(bed,lit(0x54d2ef,{opacity:.5,transparent:true,depthWrite:false}),at(box(.316,1.57,.19),8.84,-.95,.083));
    this.stream=water;
    this.bevel=add(bed,brass,at(cyl(.128,.279,20),0,0,0,half),at(box(.09,.36,.12),0,.16,.02));
    this.bevel.position.copy(CLEAR);
    this.bubbles=add(bed,lit(0xb0faff),...Array.from({length:19},(_,i)=>
      at(new T.IcosahedronGeometry(.012+.012*(i%4),0),.073*Math.sin(i*2.16),.11*i,0)));
    this.bubbles.position.set(8.84,-1.7,.26);
    // 薄雾在铸字正前，往回拉时逐渐露出编号。
    const gas=new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{clock:{value:0},mass:{value:0}},
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 v;uniform float clock,mass;void main(){vec2 q=v*2.-1.;float k=.35*sin(q.x*6.+clock)+.18*cos(q.y*17.+q.x*9.-clock*1.5)+.16*sin(q.y*4.+clock*.61);float a=1.-smoothstep(.36,1.,length(q)+.18*k);gl_FragColor=vec4(.16,.44+.14*k,.088,mass*a*(.81+.24*k));}'
    });
    this.mist=add(base,gas,panel(3.5,2.4));this.mist.position.z=.12;this.mist.renderOrder=5;
    this.mist.visible=false;
  }
  step(dt,E) {
    this.pods.forEach(p=>p.step(dt,{safe:true,tap:E.tap,joy:E.locked?1:0,bad:G.sim.danger*.48}));
    this.case.step(E);
    this.bed.position.x=E.intro?0:E.gap*.5;
    this.bed.visible=this.bed.position.x<17;
    const pipe=this.pipe;
    if(this.bed.visible){
      pipe.step(dt,E.purity,G.h*(G.ren?.getPixelRatio()||1));
      this.bubbles.position.y=-1.8+(G.now*.39%1.15);
      this.stream.material.opacity=.44+.1*Math.sin(G.now*2);
    }
    if(!E.peeled)this.chip.position.x=MARK.x+this.bed.position.x;
    this.chip.visible=this.bed.visible||!!E.peeled;
    this.mist.visible=E.fume>.005;
    this.mist.material.uniforms.clock.value=G.now;
    this.mist.material.uniforms.mass.value=E.fume||0;
    this.arm.step(dt,E);
    if(this.carry)this.fly(dt,E);
  }
  bag(i,E) {
    const item=i===2?this.chip:this.case.tubes[i].o;
    const start=item.position.clone(),to=this.case.point(i).add(V(.83,.21,0));
    this.carry={i,item,start,to,size:item.scale.x,t:0};
    E.target=null;
  }
  fly(dt,E) {
    const q=this.carry,{i,item,start,to,size}=q;
    q.t+=dt;const k=sm(0,.69,q.t);
    item.position.lerpVectors(start,to,k);
    item.position.y+=Math.sin(Math.PI*k)*.61;
    item.position.z+=Math.sin(Math.PI*k)*.46;
    item.scale.setScalar(lerp(size,i===2?.36:.95,k));
    E.holdAt=item.position.clone().add(V(.79*item.scale.x,.425*item.scale.x,.015));
    if(k>=1) {
      A.clink();
      G.fx.pop(to,.63,[.4,1.5,1.2]);
      this.carry=null;
    }
  }
}
