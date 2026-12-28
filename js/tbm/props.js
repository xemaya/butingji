// 各场自己的物件：楼脚和两组油缸、避难舱门、注浆孔盖。开机时一次建好，换场只管显隐。
import { THREE, V, TAU, clamp, damp, mesh, grp, mod } from '../kit.js';
import { SetOf, cube, cyl, face, Y, B, C, A, W, R } from './iron.js';
import { L, rail } from './layout.js';

const BASE=1.72,TOP=3.12;
export class Props{
  constructor(hull,p,m,bolt,shelter){
    this.house(hull,p,m,bolt);this.ports(hull,p);this.door(p,m,bolt,shelter);this.reset(0);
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
    hull.add(g);
  }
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
  relock(now){
    this.lockAt=now;
    this.bars.slice(0,2).forEach(o=>{o.visible=true;o.rotation.z=0;});
  }
  reset(ep){
    this.lockAt=null;
    this.ep=ep;this.home.visible=ep===2;this.caps.visible=ep===1||ep===4;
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
      const lost=game.state==='lost';
      for(const j of this.jacks){
        const i=j.side>0?1:0,on=s.test?clamp(.5+j.side*s.test.pos*.6):clamp(.5+j.side*s.w*.5),str=s.str[i];
        // 扛着的那侧压短、发红、冒火星；卸了载的那侧顶杆伸长，和楼脚之间露出缝
        const low=TOP-on*(.27+.3*str)-(lost?.5:0);
        j.y=damp(j.y,low+(str>.75&&on>.6?.012*Math.sin(t*41):0),9,dt);
        j.rod.position.y=j.y-BASE-.02-(on<.3?.09:0);
        const heat=on*on*(.5+.8*Math.max(0,str-.25));
        j.skin.emissive.setRGB(heat*1.1,heat*.06,0);
        if(live&&!game.over&&on>.7&&Math.random()<dt*(3+str*18)){
          this.p||=V();this.p.set(j.at[0]+(Math.random()-.5)*1.1,j.y-.1,2.0);
          game.fx.spark(this.p,str>.6?4:2,1.3+str*1.6);
        }
      }
      const [a,b]=this.jacks,k=b.at[0]-a.at[0];
      this.slab.position.set((a.at[0]+b.at[0])/2,(a.y+b.y)/2+.2,1.5);
      this.slab.rotation.z=Math.atan2(b.y-a.y,k)*1.35;
    }
    if(this.ep===3){
      if(this.lockAt!=null){
        for(let i=0;i<2;i++){
          const bolt=this.bars[i],q=clamp((t-this.lockAt-.16*i)/.42);
          bolt.position.copy(bolt.userData.at);bolt.position.x+=.96*(1-q)**2;
          bolt.material.emissive.setRGB(.85*Math.sin(q*Math.PI),.05,0);
        }
        if(t-this.lockAt>.59)this.lockAt=null;
      }
      const w=this.walls,show=live;
      this.bay.visible=show;
      if(show)w.forEach((o,j)=>{
        // 开门后碎石向两侧滑落，露出舱内的两组呼吸器。
        o.position.set((j?1.8:-1.77)+(j?1:-1)*this.swing*.34,-.24-.33*this.swing,.046);
        o.rotation.z=j?.22:-.13;
      });
      this.swing=clamp(this.swing+dt*(s.progress>=1&&game.state!=='lost'?.9:-3));
      const q=this.swing;this.leaf.rotation.y=-2.0*q*q*(3-2*q);
      this.bars.forEach(o=>{if(q>0)o.visible=false;});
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
const m0=c=>new THREE.MeshStandardMaterial({color:c,roughness:.9,metalness:.05});
