// 各场自己的物件：楼脚和两组油缸、避难舱门、注浆孔盖。开机时一次建好，换场只管显隐。
import { THREE, V, TAU, clamp, damp, mesh, grp, mod, sm } from '../kit.js';
import { SetOf, cube, cyl, face, Y, B, C, A, W, R } from './iron.js';
import { L, rail } from './layout.js';

const BASE=1.72,TOP=3.12;
export class Props{
  constructor(hull,p,m,bolt,shelter){
    this.house(hull,p,m,bolt);this.ports(hull,p);this.door(p,m,bolt,shelter);this.extras(hull,p,m);this.reset(0);
  }
  house(hull,p,m,bolt){
    const g=this.home=grp(),slab=new SetOf(p);
    // 楼脚：混凝土承台、墙和亮着灯的窗。灯亮说明楼里有人
    slab.add(0x8b8472,cube(7.6,.34,1.5),0,.17,0);slab.add(0xc7a262,cube(7.62,.05,.06),0,.03,.76,'e');
    slab.add(0x5d584c,cube(7.3,.12,1.3),0,-.05,0);
    slab.add(0x4a5350,cube(7.0,2.2,.9),0,1.42,-.25);
    for(let i=0;i<8;i++){
      slab.add(i%3===1?0x39474a:0xffd58a,cube(.46,.5,.05),-3.0+i*.86,.92,.22,i%3===1?'p':'e');
      slab.add(0x2a3232,cube(.05,.5,.07),-3.0+i*.86,.92,.24);
    }
    for(const x of [-2.65,2.65])slab.add(0x6b665a,cube(1.0,.2,1.45),x,-.14,0);
    this.slab=slab.finish(false);g.add(this.slab);
    this.jacks=[-1,1].map(side=>{
      const at=L[side<0?'JackL':'JackR'],root=grp(),foot=new SetOf(p),rod=new SetOf(p);
      foot.add(B,cube(1.5,.13,.7),0,.02,0);foot.add(C,cube(1.3,.08,.6),0,.12,0);
      rod.add(W,cyl(.15,1,20),-.36,-.5,0,'s');rod.add(W,cyl(.15,1,20),.36,-.5,0,'s');
      rod.add(C,cube(1.2,.12,.56),0,0,0);
      const skin=m.enamel.clone();skin.color.set(0xd6941a);skin.metalness=.35;skin.map=null;
      const barrel=mesh(new THREE.BoxGeometry(1.16,.72,.34),skin),tubes=[-.36,.36].map(x=>{
        const o=mesh(cyl(.27,.92,24),skin);o.position.set(x,.52,0);return o;});
      barrel.position.set(0,.5,.12);
      const r=rod.finish(false);root.add(foot.finish(false),barrel,...tubes,r);
      root.position.set(at[0],BASE,1.68);g.add(root);
      const nut=bolt(m.brass,...at,.165,6,true);g.add(nut);
      return {side,skin,rod:r,nut,at,y:TOP};
    });
    // 三根柱脚跟着地层往后退。柱子压在哪，一眼看得见
    this.pillars=[0,1,2].map(()=>{
      const a=new SetOf(p);
      a.add(0x8f8672,cube(1,1.02,.9),0,.0,-.2);a.add(0x6d6656,cube(1.06,.2,1.0),0,-.5,-.2);a.add(0xa79c80,cube(1.05,.1,.98),0,.48,-.2);
      for(let i=0;i<3;i++)a.add(0x554f42,cube(.03,.8,.02),-.3+i*.3,0,.26);
      const o=a.finish(false);g.add(o);return o;
    });
    // 楼里的灯灭一扇，墙上多一道缝
    this.dark=[-3.0+.86*7+.0,-3.0+.86*3,-3.0].map(x=>{const o=mesh(new THREE.BoxGeometry(.5,.54,.06),new THREE.MeshStandardMaterial({color:0x1c2426,roughness:.9}),false);o.position.set(x,.92,.235);this.slab.add(o);return o;});
    this.rifts=[[2.2,.9],[-.2,1.1],[-2.3,.8]].map(([x,h],j)=>{
      const k=j%2?-1:1,s=new THREE.Shape([[0,0],[.12*k,.24*h],[.02*k,.44*h],[.2*k,.95*h],[.09*k,.46*h],[.19*k,.25*h],[.07*k,0]].map(q=>new THREE.Vector2(...q)));
      const o=mesh(new THREE.ShapeGeometry(s),new THREE.MeshBasicMaterial({color:0xff8a4a,side:THREE.DoubleSide}),false);o.position.set(x,.36,.262);o.scale.set(1.5,1.7,1);this.slab.add(o);return o;});
    // 三楼那盏灯，用线吊着
    const cord=new THREE.Group(),bulb=mesh(new THREE.SphereGeometry(.10,14,10),new THREE.MeshBasicMaterial({color:0xfff0b8,toneMapped:false}),false);
    const wire=mesh(cube(.02,.34,.02),new THREE.MeshBasicMaterial({color:0x15191a}),false);wire.position.y=-.17;bulb.position.y=-.38;cord.add(wire,bulb);
    const room=new SetOf(p);room.add(0xffcf7a,cube(.94,.66,.04),0,0,0,'e');room.add(0x22292a,cube(1.04,.06,.1),0,.35,.02);room.add(0x22292a,cube(1.04,.06,.1),0,-.35,.02);
    for(const x of [-.5,.5])room.add(0x22292a,cube(.06,.72,.1),x,0,.02);
    const win=room.finish(false);win.position.set(.44,1.62,.225);cord.position.set(.44,1.94,.30);this.slab.add(win,cord);
    this.cord=cord;this.bulb=bulb;
    // 平衡泵：一只油壶，两根管子各通一只顶缸
    const q=new SetOf(p),[bx,by,bz]=L.Bal;
    q.add(B,cube(1.5,.1,.5),0,-.32,-.3);q.add(0x43605c,cube(.9,.5,.36),0,0,-.26);q.add(Y,cube(.94,.07,.4),0,.27,-.26);
    q.add(C,face(.2,.12,24),0,0,-.04);q.add(A,face(.12,.14,8),0,0,-.02,'s');
    for(const k of [-1,1])q.pipe(k<0?R:0x3aa0a8,[[k*.4,-.05,-.2],[k*.9,-.2,-.2],[k*1.5,-.16,-.25],[k*2.0,-.12,-.3]],.05);
    this.pumpBox=q.finish(false);this.pumpBox.position.set(bx,by,bz);g.add(this.pumpBox);
    hull.add(g);
  }
  extras(hull,p,m){
    // 第一场塌出来的洞口
    const v=new SetOf(p);
    for(let i=0;i<13;i++){
      const g=new THREE.DodecahedronGeometry(.10+.035*(i%3),0);g.rotateX(i*1.7).rotateY(i);
      v.add([0x7d6146,0x5a4431,0x94724e][i%3],g,.36*Math.cos(i*TAU/13),.34*Math.sin(i*TAU/13),0,'rock');
    }
    v.add(0x020304,face(.33,.05,22),0,0,-.05);v.add(0x3b2a1d,face(.44,.04,22),0,0,-.1);
    this.hollow=v.finish(false);this.hollow.position.set(L.Pit[0],L.Pit[1],L.Pit[2]-.04);hull.add(this.hollow);
    this.slug=mesh(new THREE.SphereGeometry(.33,20,12),new THREE.MeshStandardMaterial({color:0xb9bcb2,roughness:.88}),false);
    this.slug.position.copy(this.hollow.position);hull.add(this.slug);
    // 后头追过来的水：一片亮面，前沿有一道白线
    const sea=this.sea=new THREE.Mesh(new THREE.PlaneGeometry(1,3.4,1,1).rotateX(-TAU/4),new THREE.MeshStandardMaterial({color:0x1c6f9e,emissive:0x0c3a5c,roughness:.12,metalness:.35,transparent:true,opacity:.86}));
    const lip=this.lip=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,3.4,8).rotateX(TAU/4),new THREE.MeshBasicMaterial({color:0xa6e6ff,transparent:true,opacity:.9}));
    hull.add(sea,lip);
    // 两个工友的头灯：第三场在门里，第四场在机舱后头
    this.lamps=[0,1].map(i=>{
      const o=grp(),b=mesh(new THREE.SphereGeometry(.07,14,10),new THREE.MeshBasicMaterial({color:0xfff3c4,toneMapped:false}),false),l=new THREE.PointLight(0xffe6a8,0,3.6,1.7);
      const halo=new THREE.Mesh(new THREE.CircleGeometry(.24,24),new THREE.MeshBasicMaterial({color:0xffdf90,transparent:true,opacity:.28,depthWrite:false,blending:THREE.AdditiveBlending}));
      l.position.z=.4;o.add(b,halo,l);o.userData={l,b,halo};hull.add(o);return o;});
    // 原图卷
    const roll=new SetOf(p);roll.add(0xe9dfbf,along2(.075,.62));roll.add(0xb8442e,along2(.081,.07));
    this.roll=roll.finish(false);hull.add(this.roll);
  }
  hidePit(){this.hollow.visible=this.slug.visible=false;}
  pit(k){this.hollow.visible=true;this.slug.visible=k>.01;this.slug.scale.set(.2+.86*k,.2+.86*k,.42);}
  ports(hull,p){
    const a=new SetOf(p);
    for(const low of [false,true])for(let i=0;i<4;i++){
      const [x,y,z]=rail(low,i);
      a.add(B,face(.135,.07,20),x,y,z+.12);a.add(Y,face(.1,.09,8),x,y,z+.13);a.add(A,face(.045,.11,6),x,y,z+.14,'s');
    }
    this.caps=a.finish(false);hull.add(this.caps);
  }
  door(p,m,bolt,{bay,walls}){
    const leaf=this.leaf=grp(),a=new SetOf(p);
    // 四周压条、锁栓座和双道密封。紧固件留在边框，不和三处活动门栓抢注意力。
    a.add(0x2d3e3e,cube(1.56,2.12,.099),.78,0,0);
    a.add(0x7d8983,cube(1.44,2.028,.033),.78,0,.052,'s');
    a.add(0x17333c,cube(1.366,1.987,.045),.78,0,.059);
    a.add(0x38635f,cube(1.34,1.936,.058),.78,0,.065);
    for(const j of [-1,1]){
      const x=.78+j*.737;
      a.add(0x718a80,cube(.074,2.08,.129),x,0,.047,'s');
      for(let i=0;i<9;i++){
        a.add(B,face(.025,.024,10),x,.96-i*.24,.117);
        a.add(A,face(.017,.029,6),x,.96-i*.24,.127,'s');
      }
      for(const s of [-1,1]){
        a.add(0x0d2227,cube(.033,.79,.015),.78+j*.592,s*.49,.103);
        a.add(0x879b91,cube(.009,.79,.012),.78+j*.569,s*.49,.108);
        a.add(0xadb4ae,cyl(.079,.266,18),.028,s*.513,.047,'s');
        a.add(C,cyl(.089,.05,18),.028,s*.473,.047);
      }
      for(const y of [-.37,.385]){
        a.add(0x223739,cube(.481,.079,.039),.78+j*.401,y,.115);
        a.add(0xbd8a33,cube(.465,.041,.054),.78+j*.406,y,.127);
      }
      a.add(B,cube(1.371,.088,.063),.78,j*.965,.099);
      for(let i=0;i<14;i++)a.add(i%2?0x152024:Y,cube(.086,.058,.028),.187+i*.091,j*.966,.14,'p',0,0,-.38);
    }
    for(const [x,y] of [[.48,.76],[1.10,.02],[.48,-.74]]){
      a.add(0x15292c,cube(.759,.266,.044),x,y,.106);
      a.add(0x576360,cube(.738,.185,.078),x,y,.114,'s');
      a.add(B,face(.185,.033,36),x,y,.132);
      for(const k of [-1,1]){
        a.add(0x7e948d,cube(.059,.236,.09),x+k*.308,y,.142,'s');
        a.add(Y,cube(.035,.192,.075),x+k*.308,y,.156);
      }
    }
    // 工业防爆观察窗，竖向护栏后有两盏独立的绿色指示灯。
    a.add(B,cube(.606,.258,.048),.778,.393,.119);
    a.add(0x738d8b,cube(.559,.21,.045),.778,.393,.137,'s');
    a.add(0x092325,cube(.51,.174,.044),.778,.393,.143);
    for(const k of [-1,1])a.add(0x8de1da,cube(.195,.115,.026),.778+k*.12,.393,.155,'e');
    for(let i=0;i<7;i++)a.add(C,cube(.015,.19,.044),.555+i*.074,.397,.17,'s');
    for(const y of [-.81,-.756,-.702,-.648])a.add(0x1d2c2b,cube(.33,.022,.031),1.142,y,.101);
    a.add(0xfc983c,cube(.48,.045,.046),.78,1.067,.123,'e');
    leaf.add(a.finish(false));leaf.position.set(-.78,0,.46);bay.add(leaf);
    this.bay=bay;this.walls=walls;
    // 三道门栓错开放，矮屏上也点得准
    this.spots=[[-.3,.76],[.32,.02],[-.3,-.74]];
    this.bars=this.spots.map(([x,y])=>{
      const o=bolt(m.steel,x,y,.66,.15,6),bar=mesh(new THREE.BoxGeometry(.754,.112,.052),o.material);
      bar.position.z=-.009;o.add(bar);o.userData.at=V(x,y,.66);bay.add(o);return o;
    });
  }
  // 门栓在世界里的位置，给镜头和手势用
  latch(i){this.bay.updateWorldMatrix(true,true);return this.bars[i].userData.at.clone().applyMatrix4(this.bay.matrixWorld);}
  slide(i,p){const o=this.bars[i];o.position.copy(p?this.bay.worldToLocal(p.clone()):o.userData.at);}
  reset(ep){
    this.ep=ep;this.home.visible=ep===2;this.caps.visible=ep!==2;
    this.hollow.visible=this.slug.visible=this.roll.visible=false;this.gave=0;this.lamps.forEach(o=>o.visible=false);
    this.bay.position.x=5.09;this.dist=9;this.sea.visible=this.lip.visible=false;
    this.leaf.visible=ep===3;this.swing=0;this.tilt=0;
    this.bay.scale.setScalar(ep===3?1.36:1);
    this.bars.forEach(o=>{o.visible=ep===3;o.position.copy(o.userData.at);o.rotation.z=0;o.material.emissive.setRGB(0,0,0);});
    this.jacks.forEach(j=>{j.nut.visible=true;j.nut.rotation.z=0;j.nut.position.set(...j.at);j.nut.material.emissive.setRGB(0,0,0);j.skin.emissive.setRGB(0,0,0);j.y=TOP;j.hit=0;});
    this.leaf.rotation.y=0;
  }
  frame(game,dt){
    const live=game.state!=='menu',s=game.sim,t=game.now;
    this.home.visible=live&&this.ep===2;
    if(this.home.visible){
      const lost=game.state==='lost',lean=clamp(s.tilt||0,-1.15,1.15)+(lost?.35*Math.sign(s.tilt||1):0);
      const shake=(s.swing||0)*Math.sin(t*3.1);
      for(const j of this.jacks){
        // 歪向哪边，哪边的顶杆就短。坏着的那只发红、冒火星
        const i=j.side>0?1:0,bad=s.sick[i],want=TOP-.10-(s.sag||0)*.2-j.side*lean*.21-(lost?.45:0)+(j.side*.03*shake);
        j.y=damp(j.y,want,9,dt);j.rod.position.y=j.y-BASE-.02;
        const heat=bad*(.35+.25*Math.sin(t*6));j.skin.emissive.setRGB(heat*1.05,heat*.06,0);
        if(live&&!game.over&&bad&&s.load>.5&&Math.random()<dt*9){
          this.p||=V();this.p.set(j.at[0]+(Math.random()-.5)*1.1,j.y-.1,2.0);game.fx.spark(this.p,3,2);
        }
      }
      const [a,b]=this.jacks,k=b.at[0]-a.at[0];
      this.slab.position.set((a.at[0]+b.at[0])/2,(a.y+b.y)/2+.2,1.5);
      this.slab.rotation.z=Math.atan2(b.y-a.y,k)*1.35;
      this.cord.rotation.z=damp(this.cord.rotation.z,-this.slab.rotation.z*2.2+shake*.35,5,dt);
      this.dark.forEach((o,i)=>o.visible=s.cracks>i);this.rifts.forEach((o,i)=>o.visible=s.cracks>i);
      const P=game.law?.pillars||[];
      this.pillars.forEach((o,i)=>{
        const q=P[i];o.visible=!!q;if(!q)return;
        const w=(q.b-q.a)*1.5,x=L.Bal[0]+((q.a+q.b)/2-s.pos)*1.5;
        o.position.set(x,this.slab.position.y-.66,1.12);o.scale.x=w;o.visible=Math.abs(x+1.6)<9.5;
      });
    }
    // 水头离机尾多远，就画多远
    this.sea.visible=this.lip.visible=live&&!game.show?.active&&s.lead<9;
    if(this.sea.visible){
      const edge=-6.3-Math.max(-1.5,s.lead)*1.35,left=-24,y=-1.78+.03*Math.sin(t*1.7)+(game.state==='lost'?this.flood=(this.flood||0)+dt*.7:this.flood=0);
      this.sea.position.set((edge+left)/2,y,.55);this.sea.scale.x=edge-left;this.lip.position.set(edge,y+.02,.55);
    }
    if(this.ep===4){
      this.lamps.forEach((o,i)=>{o.visible=live&&game.state!=='win';o.position.set(-5.05+i*.5,1.02+.02*Math.sin(t*3+i*2),1.98);o.userData.l.intensity=.8;});
    }
    if(this.ep===3){
      const w=this.walls,show=live;
      // 门藏在土里，问清楚、又靠近了才露出来
      this.dist=damp(this.dist,show?game.law?.gap??0:0,6,dt);
      this.bay.position.x=5.09+this.dist*1.7+(s.ram||0)*.05*Math.sin(t*31);this.bay.visible=show&&this.dist<2.6;
      if(show)w.forEach((o,j)=>{
        // 开门后碎石向两侧滑落，露出舱内的两组呼吸器。
        o.position.set((j?1.8:-1.77)+(j?1:-1)*this.swing*.34,-.24-.33*this.swing,.046);
        o.rotation.z=j?.22:-.13;
      });
      this.swing=clamp(this.swing+dt*(s.safe&&game.state!=='lost'?.55:-3));
      const q=this.swing;this.leaf.rotation.y=-2.0*q*q*(3-2*q);
      this.bars.forEach(o=>{if(q>0)o.visible=false;});
      // 先滚出一卷图，再亮起两盏头灯
      if(q>.02&&!game.law?.crewLamps){
        this.gave+=dt;const g=this.gave,k=sm(0,.8,g-.35),z=sm(.8,2,g);
        this.roll.visible=g>.35;this.roll.position.set(4.72-.75*k,-1.1-.42*k*k,.9+1.35*k);this.roll.rotation.set(9*k,.5,.12);
        this.lamps.forEach((o,i)=>{const on=clamp((g-1.3-i*.35)*3);o.visible=on>0;o.position.set(4.95+i*.55,.42-i*.12,.62+.25*z);o.userData.l.intensity=2.6*on;o.userData.halo.material.opacity=.34*on;});
      }
    }
  }
}
// 夹在表管上的黑匣子，两只红爪
export function clip(p){
  const a=new SetOf(p);
  a.add(0x16191c,cube(.34,.2,.16),0,.03,0);a.add(0x3a4246,cube(.3,.05,.18),0,.13,0);
  for(const x of [-.13,.13]){a.add(R,cube(.06,.3,.1),x,-.1,.02);a.add(R,cube(.1,.06,.12),x*.75,-.25,.02);}
  a.add(0xff4a22,cube(.07,.05,.03),.08,.05,.09,'e');a.add(0xe9e4d2,cube(.1,.03,.02),-.07,.05,.09);
  return a.finish(false);
}
// 镜框里看见的四格土：三格实土，一格空洞。knock 时换成四块隔板，敲的那块会动
export class Soil{
  constructor(p){
    this.root=grp();this.cells=[];
    for(let i=0;i<4;i++){
      const a=new SetOf(p);
      a.add(0x2b2119,cube(.98,1.04,.1),0,0,-.34);
      for(let j=0;j<11;j++){
        const g=new THREE.DodecahedronGeometry(.15+.05*(j%3),0);g.rotateX(j*1.3+i).rotateY(j*.7);
        a.add([0x6d5138,0x5a4431,0x7d6146,0x4c3b2c][(j+i)%4],g,-.36+(j%4)*.24+.05*(i%2),-.36+(j/4|0)*.35,-.24+.05*(j%2),'rock');
      }
      const o=a.finish(false);this.root.add(o);this.cells.push(o);
    }
    const v=new SetOf(p);
    for(let i=0;i<12;i++){
      const g=new THREE.DodecahedronGeometry(.12+.03*(i%3),0);g.rotateX(i*1.7).rotateY(i);
      v.add([0x7d6146,0x5a4431,0x94724e][i%3],g,.5*Math.cos(i*TAU/12),.47*Math.sin(i*TAU/12),-.12,'rock');
    }
    v.add(0x020304,face(.42,.05,18),0,0,-.16);v.add(0x9b7347,new THREE.TorusGeometry(.4,.05,6,18),0,0,-.13);
    v.add(0x07090b,face(.27,.05,14),.05,.03,-.1);
    this.hole=v.finish(false);this.root.add(this.hole);
    this.grout=mesh(new THREE.SphereGeometry(.39,18,12),m0(0xb9bcb2),false);this.root.add(this.grout);
    this.bits=Array.from({length:6},(_,i)=>{const o=mesh(new THREE.DodecahedronGeometry(.032+.008*(i%3),0),m0(0xb58d5c),false);this.root.add(o);return o;});
    const d=new SetOf(p);
    d.add(0x2a3438,cube(.7,.78,.08),0,0,-.14);d.add(A,face(.2,.09,20),0,0,-.07,'s');d.add(Y,face(.1,.12,8),0,0,-.05);
    this.drum=d.finish(false);this.root.add(this.drum);
    this.waves=[0,1].map(()=>{const o=mesh(new THREE.TorusGeometry(.2,.016,6,28),new THREE.MeshBasicMaterial({color:0x9ffbff}),false);this.root.add(o);return o;});
  }
  select(f){
    this.f=f;this.knock=f.inside==='knock';
    this.cells.forEach((o,i)=>{o.position.set(rail(f.low,i)[0],0,0);o.scale.x=f.low?.69:1;o.visible=this.knock||i!==f.inner;});
    const x=f.pos.x;
    for(const o of [this.hole,this.grout,this.drum,...this.waves])o.position.set(x,0,0);
    this.hole.visible=this.grout.visible=!this.knock;this.bits.forEach(o=>o.visible=!this.knock);
    this.drum.visible=this.knock;this.waves.forEach(o=>o.visible=this.knock);
    this.grout.position.z=-.16;this.grout.scale.setScalar(.001);
  }
  step(t){
    const f=this.f;if(!f)return;
    if(this.knock){
      // 咚、咚咚，停一下。和声音同一拍
      const u=mod(t,1.8),k=Math.max(...[0,.42,.68].map(a=>u>=a?Math.exp(-(u-a)*9):0));
      this.drum.position.z=.07*k;
      this.waves.forEach((o,i)=>{const q=mod(t*1.3+i*.5,1);o.scale.setScalar(1+q*1.6);o.material.color.setRGB(.6*(1-q),1-q,1-q);});
      return;
    }
    const k=clamp(f.fill||0);
    this.grout.scale.set(.02+k,.02+k,.3);
    this.bits.forEach((o,i)=>{
      const u=mod(t*.9+i*.31,1);o.visible=k<.9;
      o.position.set(f.pos.x+.2*Math.sin(i*2.4),.32-u*u*.62,.0);o.rotation.set(t*3+i,i,0);
    });
  }
}
const along2=(r,l)=>new THREE.CylinderGeometry(r,r,l,16).rotateZ(TAU/4);
const m0=c=>new THREE.MeshStandardMaterial({color:c,roughness:.9,metalness:.05});
