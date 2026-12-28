// 热流在内圈走，扫过的陶瓷片先亮、再红、再冷却。夹出的皮带和装回去的皮带都是实物。
import { THREE as T, V, grp, mesh, mg, box, cyl, tube, at, TAU, clamp, damp, lerp } from '../kit.js';
import { angle, polar, R, CM } from './layout.js';
import { wrap } from './ep.js';

const add=(g,m,...parts)=>{const o=mesh(parts.length===1?parts[0]:mg(parts),m,false);g.add(o);return o;};
const steel=(color,metalness=.68,roughness=.34)=>new T.MeshStandardMaterial({color,metalness,roughness});
const light=c=>new T.MeshBasicMaterial({color:c});
const axis=(x,y,z,r,d,n=24)=>at(cyl(r,d,n),x,y,z,TAU/4);
const hoop=(r,b,z)=>at(new T.TorusGeometry(r,b,9,42),0,0,z);
const panel=(x,y,z,w,h,d)=>at(box(w,h,d,.016),x,y,z);
export const FAN=V(2.92,1.59,1.38), DRUM=V(4.33,1.14,1.67), LINE=V(-2.91,1.42,1.21);
const vent=V(3.91,.43,1.23);

function rotor(root,small=false) {
  const g=grp();root.add(g);
  const blades=[];
  for(let i=0;i<7;i++){
    const blade=box(.185,.343,.038,.018);
    const a=blade.attributes.position;
    for(let j=0;j<a.count;j++){
      const y=a.getY(j);
      a.setX(j,a.getX(j)*(.8+1.1*y)+y*y*.81);
      a.setZ(j,a.getZ(j)+a.getX(j)*(.4+y));
    }
    blade.computeVertexNormals();
    blades.push(at(blade,.015,.233,0,.1,.33,0).rotateZ(i*TAU/7));
  }
  add(g,steel(0x89a4b3,.37),...blades);
  add(g,steel(0xb07332),axis(0,0,.017,.167,.11));
  add(g,steel(0x172328),axis(0,0,.085,.105,.041,6));
  add(g,light(0x8acddd),panel(.097,.06,.106,.059,.038,.018));
  if(small)g.scale.setScalar(.652);
  return g;
}
function buildFan(E,root){
  const base=grp();root.add(base);base.position.copy(FAN);
  const band=steel(0x869ba6),brass=steel(0xb78740),black=steel(0x17202b);
  add(base,black,axis(0,0,-.24,.472,.18),panel(.14,-.267,-.231,.97,.72,.18));
  add(base,band,hoop(.441,.052,-.082),hoop(.493,.018,-.086),panel(.13,-.614,-.205,1.18,.09,.32),
    ...[0,.25,.5,.75].map(a=>axis(.47*Math.cos(a*TAU),.47*Math.sin(a*TAU),-.04,.044,.062,6)));
  const body=rotor(base);body.position.z=-.088;
  add(base,brass,axis(.646,-.266,-.179,.135,.121));
  const tension=add(base,brass,axis(0,0,0,.065,.167,6));tension.position.set(.646,-.266,-.067);
  const points=[[-.11,-.12,.033],[-.155,.035,.033],[-.063,.145,.033],[.17,.114,.033],
    [.662,-.164,.033],[.742,-.244,.033],[.70,-.372,.033],[.60,-.379,.033],[-.11,-.12,.033]];
  const belt=add(base,steel(0x192325,.19,.82),tube(points,.032,44,7));
  const rib=add(base,steel(0x984830,.27),at(box(.182,.122,.038),.29,-.031,.048,0,0,-.35));
  add(base,band,tube([[-.256,-.58,-.22],[-.16,-.76,-.34],[.12,-.86,-.73],[.54,-.92,-1]],.041,21,7),
    tube([[.42,-.49,-.25],[.68,-.71,-.42],[.75,-.94,-.91]],.064,24,8));
  const guard=add(base,steel(0x6f7e7d),hoop(.458,.024,.112),
    ...Array.from({length:7},(_,i)=>panel(0,(i-3)*.115,.124,.901-.036*(i-3)**2,.032,.035)));
  const cap=add(base,steel(0x979fa3),axis(0,0,.177,.083,.058,6));
  const led=add(base,light(0x9a310c),axis(-.348,-.42,-.035,.047,.044));
  return {base,body,belt,rib,led,tension,guard,cap};
}
function buildWinch(root){
  const g=grp();root.add(g);g.position.copy(DRUM);
  add(g,steel(0x23343d),panel(0,0,-.226,.555,.625,.25),panel(0,-.281,-.183,.753,.099,.344));
  const axle=add(g,steel(0x978161),axis(0,0,-.081,.252,.16),hoop(.211,.024,.008),
    ...[0,1,2].map(i=>at(box(.414,.039,.042,.009),0,0,.017,0,0,TAU*i/6)));
  add(g,steel(0x8f9a9a),axis(0,0,.034,.092,.047,6));
  const cord=add(root,steel(0xacb4b9),tube([[4.39,1.35,.76],[4.21,1.38,.92],[4.07,1.27,1.18],[3.94,1.13,1.34]],.022,24,7));
  return {g,axle,cord};
}
function consolePump(root){
  const screen=grp();root.add(screen);screen.position.copy(LINE);
  const bronze=steel(0xb29251,.35),dark=steel(0x202d3c),edge=steel(0x637d93);
  add(screen,dark,panel(0,0,-.15,1.91,1.02,.098),panel(0,-.66,-.25,.12,.59,.18));
  add(screen,edge,panel(0,0,-.12,1.81,.92,.065),panel(0,-.89,-.26,.61,.07,.251));
  add(screen,light(0x08252e),panel(0,0,-.067,1.716,.851,.087));
  const pipe=[[-.78,-.26,.021],[-.609,-.22,.021],[-.49,.18,.021],[-.22,.245,.021],[.229,.168,.021]];
  add(screen,bronze,tube(pipe,.085,27,12));
  add(screen,edge,...[-.31,-.08,.11].map(x=>at(cyl(.103,.037,8),x,.216,.013,0,0,Math.PI/2)),
    at(hoop(.291,.041,0),.486,.016,.029));
  const impeller=rotor(screen,true);impeller.position.set(.486,.016,.02);
  const ice=add(screen,new T.MeshStandardMaterial({color:0xb7e5ed,transparent:true,opacity:.79,roughness:.15,depthWrite:false}),
    ...Array.from({length:14},(_,i)=>at(new T.IcosahedronGeometry(.082+.024*Math.sin(i),1),-.584+i*.056,.176+.045*Math.cos(i),.091)));
  const rows=[0,1,2,3,4].map(i=>add(screen,light(0x24434b),panel(-.46+i*.121,-.25,.033,.09,.095,.053)));
  return {screen,impeller,rows,ice};
}

export class PlantParts {
  constructor(E){
    const root=E.root;this.E=E;
    this.pump=consolePump(root);this.pump.screen.visible=false;
    this.fan=buildFan(E,root);this.winch=buildWinch(root);
    const sparks=grp();root.add(sparks);
    this.tails=[0,1].map(()=>{
      const g=grp();sparks.add(g);
      add(g,light(new T.Color(4.2,3.8,2.9)),new T.SphereGeometry(.122,18,12));
      const aura=add(g,new T.MeshBasicMaterial({color:new T.Color(1.12,.63,.2),transparent:true,
        opacity:.56,blending:T.AdditiveBlending,depthWrite:false}),new T.SphereGeometry(.199,18,12));
      for(let i=0;i<5;i++){
        const knot=add(g,light(new T.Color(3-.40*i,2-.22*i,.88)),new T.SphereGeometry(.079-i*.01,9,6));
        knot.position.z=-.123-i*.107;knot.position.x=-.01*i*i;
      }
      return {g,aura};
    });
    const n=40;
    this.heat=new Float32Array(n);
    const face=this.pads=new T.InstancedMesh(box(.092,.135,.55,.021),
      new T.MeshBasicMaterial({color:0xffffff,depthWrite:false,transparent:true,opacity:.87,blending:T.AdditiveBlending}),n);
    this.color=new T.Color();
    for(let i=0;i<n;i++){
      const a=TAU*i/n,b=polar(a,3.884,.49);
      face.setMatrixAt(i,new T.Matrix4().makeRotationY(a).setPosition(b));face.setColorAt(i,this.color.setRGB(.03,.04,.04));
    }
    face.frustumCulled=false;face.renderOrder=3;root.add(face);
    const anchor=this.strap=add(root,steel(0xb8a769),box(.144,.211,.311,.032));
    anchor.position.copy(vent);
    this.strap.visible=false;
    this.tilePatch=add(root,steel(0x977144),box(.476,.341,.048,.027));this.tilePatch.visible=false;
  }
  frame(dt){
    const E=this.E,G=E.G,s=E.s,t=G.now,p=s.spot,fan=this.fan;
    const heads=[p?.a,E.twinAngle];
    for(let i=0;i<2;i++){
      const {g,aura}=this.tails[i],a=heads[i];
      g.visible=!!p&&a!=null&&(!i||E.separation>.034);
      if(!g.visible)continue;
      g.position.copy(polar(a,R+s.out(a)*CM,i?.23:.115));
      g.rotation.y=a;g.scale.setScalar((i?1.28:E.joined?1.31:1)*(.99+.06*Math.sin(t*25)));
      aura.material.opacity=.42+.23*Math.sin(t*12+i);
    }
    for(let i=0;i<this.heat.length;i++){
      const a=i*TAU/this.heat.length,lit=heads.some(k=>k!=null&&Math.abs(wrap(k-a))<.163);
      const k=this.heat[i]=lit?1:Math.max(0,this.heat[i]-dt*.365);
      this.pads.setColorAt(i,this.color.setRGB(2.67*k,.27*k*k,.019*k));
    }
    this.pads.instanceColor.needsUpdate=true;
    // 从内侧看排气门，镜头会穿过外置风机。近景只保留内侧检修面。
    const inside=G.cur&&(G.cur===E.collar||G.cur===E.jam||G.cur===E.launch);
    fan.base.visible=!(inside&&G.ct>.46);
    const speed=E.fanReady?1:E.oiled?.46:.014;
    if(E.testing&&!E.testing.done)fan.body.rotation.z=E.testing.p*TAU*2;
    else fan.body.rotation.z+=dt*speed*(E.fanReady?12:2.5+2.36*Math.sin(t*14));
    fan.led.material.color.set(E.fanReady?0x69fdc2:0xff7c2c);
    fan.rib.visible=!E.bladeTrue;
    this.winch.axle.rotation.z=-E.open*7.8-(E.winch?.st===2?E.winch.p*2:0);
    const q=this.pump;
    q.screen.visible=!!E.lineLive;
    if(q.screen.visible){
      q.impeller.rotation.z+=dt*(E.running?10:E.pressurized?.23:0);
      if(!E.running)q.impeller.rotation.z=(E.pumpTurn||0)+.058*Math.sin(t*22);
      q.ice.visible=!E.pressurized;
      q.ice.material.opacity=E.pipe?.st?.13:.78*(1-(E.pipe?.p||0));
      q.rows.forEach((r,i)=>r.material.color.set(i<E.delivery*5?0xffbc55:0x315267));
    }
  }
}
