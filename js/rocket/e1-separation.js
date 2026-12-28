// 离架和穿云沿用原镜头。切到轨道后，下面三级都围绕同一根轴拍：
// 推进级先落后，整流罩从接缝分开，跟拍货船，最后推近下一场要接的那个环。
import { THREE as T, TAU, V, grp, mg, at, cyl, sm } from '../kit.js';
import { S as A } from './audio.js';
import { tug } from './night.js';

const Q=Math.PI/2,HEIGHT=60;
const metal=(color,m=.42)=>new T.MeshStandardMaterial({color,metalness:m,roughness:.35,side:T.DoubleSide});
const emit=(r,g,b)=>new T.MeshBasicMaterial({color:new T.Color(r,g,b)});
const barrel=(x,w,r,rr=r)=>at(cyl(r,w,40,rr),x,0,0,0,0,-Q);
const rim=(x,r,w)=>at(new T.TorusGeometry(r,w,9,48),x,0,0,0,Q);
const radial=(a,x,r,w,h,d)=>at(new T.BoxGeometry(w,h,d),x,r*Math.cos(a),r*Math.sin(a),a);
const add=(o,m,...geo)=>o.add(new T.Mesh(geo.length===1?geo[0]:mg(geo),m));

// 让接口在侧面是薄的一圈，从前面能看见金属齿、凹进去的舱口和三块定位灯。
function collar(body){
  const lips=[],bolts=[],pads=[];
  for(let i=0;i<24;i++){
    const a=i*TAU/24;
    lips.push(radial(a,.028,.207,.055,.047,.036));
    bolts.push(at(cyl(.011,.019,7),.057,.207*Math.cos(a),.207*Math.sin(a),0,0,-Q));
    if(i%8===0)pads.push(radial(a,.032,.241,.044,.018,.072));
  }
  add(body,metal(0x263c4b),barrel(.006,.013,.193),rim(.023,.177,.017),...bolts);
  add(body,metal(0xe6ad54),rim(.036,.185,.010),...lips);
  add(body,metal(0x89959e),rim(.035,.227,.008),rim(.018,.136,.012),barrel(.014,.009,.128));
  add(body,emit(.22,2.1,2.75),...pads);
  const ribs=[];
  for(let i=0;i<12;i++)ribs.push(radial(i*TAU/12,-1.86,.374,.58,.014,.016));
  add(body,metal(0x9ca9ac),...ribs,rim(-1.54,.375,.009),rim(-2.18,.375,.009));
}

function booster(){
  const b=grp(),fins=[];
  for(let i=0;i<20;i++){
    const a=i*TAU/20;
    fins.push(radial(a,.22,.469,.32,.042,.024),radial(a,3.78,.477,.43,.035,.02));
  }
  add(b,metal(0xe3e5df,.17),barrel(2.04,3.9,.473),barrel(4.17,.43,.47,.34));
  add(b,metal(0x2a4056),barrel(.20,.40,.455),barrel(3.79,.52,.48),barrel(4.54,.44,.225,.41),...fins);
  add(b,metal(0x437eb3),barrel(.65,.34,.48),barrel(2.79,.10,.48));
  add(b,metal(0xeaa853),rim(.021,.468,.032),rim(.4,.473,.018),rim(3.49,.475,.018),rim(4.73,.407,.018));
  return b;
}
function shroud(side){
  // 两片罩绕底部的铰链张开，沿轴剖开，所以张开后的内衬与断面也在。
  const root=grp(),pivot=grp();root.add(pivot);
  const skin=points=>new T.LatheGeometry(points.map(([x,r])=>new T.Vector2(r,x-3.04)),
    30,side===1?Math.PI:0,Math.PI).rotateZ(-Q);
  const ogive=[[-1.32,.006],[-1.26,.058],[-1.07,.177],[-.68,.359],[-.32,.456],[.1,.498],[.39,.505],[3.04,.505]];
  const inside=ogive.map(([x,r])=>[x,Math.max(0,r-.027)]);
  add(pivot,metal(0xe8e9e3,.16),skin(ogive));
  add(pivot,metal(0x374659),skin(inside),skin([[1.83,.508],[2.05,.508]]));
  add(pivot,metal(0xe1a357),skin([[2.93,.511],[3.04,.511],[3.04,.47]]),
    skin([[-1.32,.008],[-1.26,.062],[-1.07,.181]]),
    ...[.38,1.32,2.27].map(x=>skin([[x,.478],[x,.451],[x+.046,.451],[x+.046,.478]])));
  const seam=[];
  for(const z of [-1,1])seam.push(new T.BoxGeometry(2.86,.024,.032).translate(-1.436,side*.011,z*.492));
  add(pivot,metal(0x657584),...seam);
  return root;
}
export class Separation{
  constructor(e){
    this.e=e;
    this.flight=grp();this.fire=grp();this.boost=booster();
    tug(this.flight,this.fire);collar(this.flight);
    this.flight.rotation.z=Math.PI;
    this.covers=[shroud(-1),shroud(1)];
    this.stack=grp(this.flight,this.boost,...this.covers);
    this.root=grp(this.stack);this.root.position.y=HEIGHT;
    this.root.visible=false;e.root.add(this.root);
    this.sky={horizon:.62,day:.37,elev:1,sunPos:[.82,.31]};
  }
  step(sec){
    // 结算可能停留很久，镜头不越过对接环。
    const t=this.time=Math.min(5.16,sec);
    this.root.visible=true;
    const release=Math.max(0,t-.29),pull=sm(.21,2.73,t),open=sm(1.49,3.41,t),depart=sm(2.75,4.95,t);
    const near=sm(2.73,5.12,t);
    this.stack.rotation.set(-.057-.21*near,-.176+.43*near,-.255+.13*open-.18*near);
    this.stack.position.set(-.76*depart,.11*depart,0);
    this.boost.position.set(3.09+.36*release+1.96*pull+release*release*.13,-(.33+.109*release)*release*pull,-.48*pull);
    this.boost.rotation.set(.19*release,.225*pull,-.21*pull);
    this.covers.forEach((o,i)=>{
      const d=i?1:-1,k=sm(1.5+.088*i,3.45+.14*i,t),drift=Math.max(0,t-2.68);
      o.position.set(3.04+.17*k+.83*drift,d*(k*.70+drift*(.96+1.33*drift)),-.26*k-.39*drift);
      o.rotation.set(d*.16*k,.10*k,-d*(k*.61+.23*drift));
    });
    this.fire.visible=depart>0;
    this.fire.scale.set((.86+.06*Math.sin(t*47))*sm(2.76,3.31,t),.67,.67);
    this.sky.horizon=.64+.21*near;
    this.sky.earthX=.62-.31*sm(0,5,t);this.sky.earthRoll=.24-.12*open;
    this.sky.day=.41+.24*open;this.sky.sunPos=[.81-.136*near,.28-.14*near];
    if(t>.29&&!this.loose){this.loose=true;A.clang(.88);}
    if(t>1.51&&!this.split){this.split=true;A.buckle(.82);}
    if(t>2.85&&!this.flying){this.flying=true;A.prime();}
  }
  frame(){
    if(!this.e.night)return;
    const G=this.e.G,c=G.cam,t=this.time;
    const strip=sm(.06,2.6,t),push=sm(2.2,4.97,t),yaw=sm(1.82,5.11,t);
    const axis=3.18-1.44*strip-1.33*push;
    const look=V(axis,0,0).applyQuaternion(this.stack.quaternion).add(this.stack.position).add(this.root.position);
    const ray=V(.03-.87*yaw,.28-.07*push,1-.24*push).normalize();
    const distance=Math.max(5.12-1.85*strip-1.75*push,(11.94-4.86*strip-4.29*push)*G.h/G.w);
    c.fov=34;c.aspect=G.w/G.h;G.dist=distance/(2*Math.tan(c.fov*Math.PI/360));
    c.position.copy(look).addScaledVector(ray,G.dist); c.lookAt(look);
    c.setViewOffset(G.w,G.h,0,0,G.w,G.h);c.updateMatrixWorld();
    G.m.flame=0;
  }
  restore(){this.root.visible=false;}
}
