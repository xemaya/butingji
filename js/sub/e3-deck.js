// 沟里的实物。灯先转，黑艇再追；追的是漂出去的桶，或挂在锚边的桶。
import { THREE as T, V, TAU, clamp, lerp, damp, sm, box, cyl, at, mg, grp, tube } from '../kit.js';
import { G, P } from './game.js';
import { CREW } from './sim.js';
import { Pod, seats } from './people.js';
import { Rover, Crate, hook, cable, anchor } from './sea.js';
import { Bed, block, stone } from './stone.js';
import { M } from './road.js';

export const BOX=V(4.39,-1.16,1.02),EYE=V(6.57,-1.62,.87),BIN=V(3.01,1.43,.93);
const mat=(color,metalness=.55,roughness=.36)=>new T.MeshStandardMaterial({color,metalness,roughness});
const lamp=(r,g,b)=>new T.MeshBasicMaterial({color:new T.Color(r,g,b)});
const disk=(x,y,z,r,d,n=24)=>at(cyl(r,d,n),x,y,z,TAU/4);
const ring=(x,y,z,r,d)=>at(new T.TorusGeometry(r,d,6,26),x,y,z);
function add(p,m,...parts){
  const q=new T.Mesh(parts.length===1?parts[0]:mg(parts),m);
  p.add(q);return q;
}
function beacon(root){
  const b=grp();root.add(b);b.position.copy(BIN);
  const gold=mat(0xee7b1b,.19),seal=mat(0x0c2430),metal=mat(0xb2c6c6);
  add(b,gold,cyl(.177,.41,28),...[-1,1].map(d=>at(cyl(.192,.068,28),0,d*.141,0)));
  add(b,seal,...[-1,1].map(d=>at(cyl(.188,.044,28),0,d*.211,0)),at(cyl(.071,.135,18),0,.284,0));
  add(b,metal,...[-1,1].map(d=>at(cyl(.185,.047,28),0,d*.083,0)),at(cyl(.011,.29,10),0,.411,0),disk(0,0,.17,.077,.038,12));
  const led=add(b,lamp(.1,1,1),at(new T.SphereGeometry(.047,13,8),0,.561,0),disk(0,0,.2,.042,.026));
  const halo=add(b,lamp(.1,2,3),ring(0,.561,.02,.10,.012));
  halo.material.transparent=true;halo.material.depthWrite=false;
  return {b,led,halo};
}
function winch(anchor){
  const w=grp();anchor.add(w);w.position.set(-.752,.08,.04);w.rotation.z=.3;
  const iron=mat(0x3c4a4e),teeth=mat(0xaa6a38),brass=mat(0xe5ae42);
  add(w,iron,at(box(.84,.118,.51,.028),0,-.257,-.09),...[-1,1].map(d=>disk(0,0,d*.152,.262,.048)),
    tube([[-.2,.1,-.18],[-.1,-.20,-.04],[.37,-.22,-.04],[.67,.08,-.04]],.032,16,8));
  const rotor=add(w,teeth,disk(0,0,.197,.206,.055),
    ...Array.from({length:12},(_,i)=>{const a=i*TAU/12;return at(box(.086,.084,.084,.006),.217*Math.cos(a),.217*Math.sin(a),.194,0,0,a);}));
  add(rotor,brass,ring(0,0,.231,.16,.021),disk(0,0,.246,.087,.082,6));
  // 真正扣入的锚眼，亮起来的地方就是抓钳要拖到的地方。
  const eye=add(anchor,lamp(1,.45,.10),ring(0,.80,.055,.143,.022));
  return {rotor,eye};
}
function decorate(rover){
  const m=mat(0x273644,.82),gold=mat(0xbd7426,.48),o=rover.o;
  add(o,m,at(box(.72,.173,.83,.035),.04,-.306,.0),at(box(.135,.645,.105,.022),-.58,.44,-.184),
    ...[-1,1].map(s=>at(box(.41,.135,.39,.014),-.71,.06,.61*s,.24*s,0,-.12)));
  const brake=add(o,gold,ring(-.06,-.365,.413,.119,.027),disk(-.06,-.365,.427,.058,.052,10));
  add(o,lamp(2.9,.15,.028),...[-.45,-.25,-.05].map(x=>at(box(.103,.033,.024,.006),x,-.20,.393,0,0,.18)));
  // 哑黑艇在深色岩壁前也要读得到轮廓。尾环和水线下的铆接护板留冷色反光。
  add(o,lamp(.22,.43,.48),at(box(1.04,.029,.044,.006),-.11,.373,.295),
    at(box(.79,.018,.039,.006),.07,-.33,.267));
  add(o,mat(0x708895,.68,.42),...[-1,1].map(s=>at(new T.TorusGeometry(.24,.03,6,22),-1.135,.02,.34*s,0,Math.PI/2)));
  o.traverse(q=>{
    if(q.material?.isMeshStandardMaterial)q.material.emissive.setRGB(.012,.025,.032);
  });
  return brake;
}
export class Deck {
  constructor(e){
    const root=e.root;
    this.bed=new Bed(root,{tone:[.95,.98,1.07]});
    const m=stone({tone:[1,1.12,1.18]});
    this.rocks=e.stops.map((q,i)=>{
      const o=grp();root.add(o);
      const h=q.high?4.76:2.62;
      block(o,m,V(.5,-2.34,-3.15),[1.66,h,1.7],4+i,13);
      block(o,m,V(2,-2.42,-2.61),[1.27,2.51,1.47],31+i,11);
      block(o,m,V(-.91,-2.9,-1.87),[1.5,1.36,1.48],15+i,10);
      block(o,m,V(.08,-.9,-4.42),[2.83,h*.84,1.48],22+i,9);
      if(q.high)block(o,m,V(-1.22,1.26,-3.68),[2.17,1.08,1.51],7+i,11);
      return o;
    });
    this.sill=block(root,m,V(7,-3.56,-.18),[2.74,1.64,1.28],6,13);
    const anchorObj=e.anchor=anchor(root,EYE);
    this.anchorGear=winch(anchorObj);
    this.chain=grp();root.add(this.chain);
    const links=[];
    for(let i=0;i<24;i++)links.push(at(new T.TorusGeometry(.081,.024,5,12).scale(1.45,.91,1),
      i*.156-.47,-.28-.12*Math.sin(i*.57)-.063*i,.018*i,i%2?1.18:.12,-.11,-.40));
    add(this.chain,mat(0x6c4734),...links);
    const rover=e.rover=new Rover(root);
    this.reel=decorate(rover);rover.o.visible=true;rover.o.scale.set(-1.18,1.18,1.18);
    this.heading=0;this.roverPoint=V(8.15,1.48,-3.12);
    rover.o.position.copy(this.roverPoint);rover.lamp.scale.setScalar(1.55);
    e.box=new Crate(root,BOX);
    // 两管水一清一浑，另一边是撕下的双层标牌。
    const ports=grp();e.box.o.add(ports);
    add(ports,mat(0x152b34),at(box(.208,.183,.031,.006),-.097,-.013,.224));
    add(ports,lamp(.3,1.13,1.64),at(cyl(.031,.132,10),-.145,-.012,.25));
    add(ports,lamp(.31,1.62,.15),at(cyl(.031,.132,10),-.05,-.012,.25));
    add(ports,mat(0xbce9ea),...[-.145,-.05].flatMap(x=>[-1,1].map(d=>at(cyl(.035,.019,10),x,d*.061-.013,.25))));
    e.hk=hook(root);e.hk.scale.setScalar(1.27);
    e.wire=cable(root);
    this.slack=Array.from({length:8},()=>cable(root));
    this.lead=cable(root);this.lead.material.color.setHex(0x859589);
    this.beacon=beacon(root);
    this.spot=G.fx.v.searchlight();
    this.pods=[0,1].map(i=>{
      const p=new Pod(i);root.add(p.o);p.size(1.07);p.o.position.copy(P(CREW,i?-.665:.57,-.44,.24));
      p.u.uC.value=CREW;p.u.uOut.value=0;return p;
    });
    this.seats=seats(root);for(const q of this.seats)q.value=1;
    this.filing=add(root,mat(0xc36c2f),...[-1,0,1].map((d,i)=>at(box(.215,.054,.04,.006),.033*d,.066*d,.04*i,.19*i,.18*d,.49*d)));
    this.filing.position.set(-3.53,-1.33,.38);this.filing.visible=false;
    this.tab=add(root,mat(0xb56f31),disk(0,0,0,.082,.043,6),at(box(.277,.055,.047,.007),0,0,-.036));
    this.tab.visible=false;
    // 软夹会一直留在气舱边框上。改铆钉则引来黑艇，卷起泥沙。
    this.spring=add(root,mat(0xe7b949),...[-1,1].map(j=>at(box(.058,.306,.11,.009),j*.13,0,0,0,0,.14*j)),at(box(.30,.074,.088,.012),0,.139,0));
    this.spring.position.copy(P(1,.128,.10,.71));this.spring.visible=false;
    const mud=Array.from({length:47},(_,i)=>{
      const a=i*2.39996,r=.073+.69*Math.sqrt((i+.5)/47),s=.057+(i%7)*.017;
      const x=Math.cos(a)*r,y=Math.sin(a)*r;
      return at(new T.IcosahedronGeometry(s,0).scale(1.42,.78,.21),x,y,.009*Math.cos(i),.23,0,i*.92);
    });
    const silt=mat(0x68503a,.035,.93);silt.transparent=true;
    this.mud=add(root,silt,...mud);this.mud.visible=false;this.mud.renderOrder=3;
    this.gong=add(root,mat(0xc78733),disk(0,0,0,.209,.062),ring(0,0,.054,.168,.022),disk(0,0,.062,.079,.042,6));
    this.gong.position.set(.57,.67,.78);
    this.gong.material.emissive.setRGB(.11,.026,0);
    this.gong.visible=false;
  }
  drop(){this.spot.drop();}
  plate(at){this.tab.visible=true;this.tab.position.copy(at);this.tab.position.z+=.094;this.tabAt=this.tab.position.clone();}
  setPods(e,dt){
    for(const q of this.pods){
      q.step(dt,{safe:true,red:clamp(G.sim.lv[CREW]*2.85),joy:e.dead?1:0,tap:e.tap});
      const k=1-.959*e.masked;
      q.u.uLc.value.multiplyScalar(k);q.u.uWin.value*=k;
    }
  }
  beaconStep(e,dt){
    const {b,led,halo}=this.beacon,d=e.diversion;
    const t=d?d.t:G.now;
    const pulse=.5+.5*Math.cos(TAU*t*1.68);
    b.visible=!(e.dead&&e.fallT>2.8)&&(!d||d.t<d.end+1.2);
    led.material.color.setRGB(.09+.2*pulse,.73+2.62*pulse,1+2.8*pulse);
    halo.visible=!!d;
    const wave=t*1.68%1;
    halo.scale.setScalar(1+7*wave);halo.material.opacity=.8*(1-wave);
    if(d){
      const k=sm(.04,1.73,t);
      const dest=d.late?e.anchor.eye().add(V(-.68,.75,-.43)):V(10.75+t*.114,1.05+.08*t,-1.47);
      b.position.lerpVectors(d.from,dest,k);b.position.y+=.42*Math.sin(Math.PI*k)+Math.sin(t*5.3)*.048;
      b.rotation.z=-.37*Math.sin(t*2.5)*Math.exp(-t*.57)-.1;
      if(t>d.end)b.position.y+=(t-d.end)*2.32;
      if(d.late&&t<d.end&&b.visible)this.lead.span(b.position,e.anchor.eye(),.52);else this.lead.visible=false;
    }
  }
  moveEnemy(e,dt){
    const o=e.rover.o,shot=e.snag,d=e.diversion,t=G.now;
    const near=clamp(e.alert*.35+e.close*.6+(shot?.hang?.82:shot?.st==='drag'?.63:0));
    const p=this.roverPoint;
    const home=V(8.42-1.3*near,1.16-.38*near,-2.26+2.13*near);
    let turn=0;
    if(d&&d.t<d.end+1.8){
      const k=sm(.28,1.77,d.t)*(1-sm(d.end,d.end+1.66,d.t));
      turn=k*(d.late?.72:Math.PI);
      home.lerp(d.late?V(6.28,1.39,.23):V(9.18,1.25,-1.04),k);
    }else if(e.stage===6)home.set(7.7,1.12,-.51);
    p.lerp(home,1-Math.exp(-3.5*dt));
    o.position.copy(p);o.position.x+=Math.sin(t*.73)*.14;o.position.y+=Math.sin(t*1.51)*.112;
    if(shot?.st==='hung'||shot?.st==='ready')o.position.y+=e.taut*.295;
    this.heading=turn;
    o.rotation.set(.04*Math.sin(t*.75),-turn,.045*Math.sin(t*.86)-(shot?.st==='drag'?.16:0)-e.taut*.174);
    this.reel.rotation.z-=dt*(shot?.st==='drag'?12:1.36);
  }
  step(e,dt){
    const x=e.x;
    this.rocks.forEach((o,i)=>{
      const q=e.stops[i];
      o.position.x=4.37+(q.b-x)*M;
      o.visible=Math.abs(o.position.x)<19;
    });
    this.bed.step(x);
    const dx=(e.anchorX-x)*M,a=e.anchor;
    // 拖缆脱开后艇从锚地上方越过。锚和链跟礁石一起退到底层，不能跟船穿舱。
    const pass=e.dead?sm(2.79,4.14,e.fallT):0;
    a.position.set(EYE.x+dx,EYE.y-1.36*pass,EYE.z-4.27*pass);
    this.chain.position.copy(a.position);
    this.sill.position.set(7.05+dx,-3.56-1.36*pass,-.18-4.27*pass);
    this.sill.visible=dx<14&&dx>-5;
    a.visible=this.chain.visible=dx<14&&pass<1;
    if(e.dead&&dx<-.9)e.rover.o.visible=false;
    const flash=clamp(e.flare);
    this.anchorGear.eye.material.color.setRGB(.84+flash*3.8,.36+flash*2.2,.05+flash*.19);
    this.anchorGear.rotor.rotation.z=e.spinWinch||0;
    if(this.tab.visible&&this.tabAt){
      this.tab.rotation.z=Math.sin(G.now*24)*.20;
      this.tab.position.x=this.tabAt.x+.019*Math.sin(G.now*31);
      this.tab.position.y=this.tabAt.y+(G.cur?.inside==='clatter'&&G.cur.hd?-.103*clamp(G.cur.q||0):0);
    }
    this.spring.visible=!!this.temp;
    if(this.temp)this.spring.rotation.z=(e.stage-1)*.014*Math.sin(G.now*17);
    this.mud.visible=!!e.mud&&!e.mud.done;
    if(this.mud.visible){
      const v=1-e.mud.p,s=sm(0,.47,e.mud.t)*(.14+.86*v);
      this.mud.position.copy(e.mud.hole());this.mud.position.z-=.047;
      this.mud.scale.setScalar(s);this.mud.material.opacity=clamp(e.mud.t*3)*v;
    }
    this.gong.visible=e.snag?.st==='ready'&&!e.dead;
    if(this.gong.visible)this.gong.material.emissive.setRGB(.82+.61*Math.sin(G.now*12),.23,.04);
    this.setPods(e,dt);this.beaconStep(e,dt);
    if(!e.dead)this.moveEnemy(e,dt);
    e.rover.step(dt);e.box.step(dt);
    const visible=e.hk.visible&&e.snag?.st!=='cut';
    const loose=visible&&e.snag?.st==='hung'&&e.taut<.995;
    for(const part of this.slack)part.visible=!!loose;
    e.wire.visible=visible&&!loose;
    if(visible){
      const a=e.hk.position.clone().add(V(0,.24,0)),b=e.belly;
      if(loose){
        let prev=a;
        this.slack.forEach((segment,i)=>{
          const q=(i+1)/this.slack.length,p=a.clone().lerp(b,q);
          const sag=Math.sin(Math.PI*q)*(1-e.taut);
          p.x-=sag*.80;p.y-=sag*.34;
          segment.span(prev,p,1.45);prev=p;
        });
      }else e.wire.span(a,b,1+e.taut*.57);
    }
    this.light(e,dt);
  }
  light(e,dt){
    const L=e.lamp,d=e.diversion,from=e.lens;
    const ray=this.spot;
    const follow=d&&d.t<d.end+1.3?sm(.04,.54,d.t)*(1-sm(d.end,d.end+1.3,d.t)):0;
    const k=e.cine&&e.glance?e.glance:0;
    const target=e.snag?e.snag.hang?e.anchor.eye():e.box.top:V(clamp(e.rel*.414,-10,13),e.shadeOn?3.34:-.413,e.shadeOn?-2.65:.17);
    if(follow)target.lerp(this.beacon.b.position,follow);
    if(k)target.set(e.rel*.414,.10,.67);
    if(e.dead)target.copy(e.rollAim);
    else if(e.snag?.st==='ready')target.lerp(V(.44,.81,.58),sm(.54,1,e.snag.t/e.response));
    this.aim||=target.clone();this.aim.lerp(target,1-Math.exp(-(e.dead?26:12)*dt));
    const audible=e.heat,hot=e.alert?Math.max(.41,audible):audible;
    L.c.set(1+.55*hot,1-.8*hot,.94-.86*hot);
    if(follow>.04||e.dead)L.c.set(.95,1,1.09);
    const intensity=(e.dead?1-sm(2.56,3.82,e.fallT):e.turning&&!follow?.08:e.lit||e.snag||follow||k?1:.56);
    L.r=e.dead?3.05:4.1;
    L.from.copy(from);L.to.copy(this.aim);
    L.k=Math.max(0,intensity*(e.dead?2.7:e.lit||k||e.snag?2.38:.46));
    ray.aim(from,this.aim,e.dead?1.83:1.61,intensity*1.25);
    const light=e.rover.lamp;
    light.material.color.setRGB(L.c.x,L.c.y,L.c.z).multiplyScalar(2.26+intensity*4);
    light.visible=intensity>.01;
    const local=e.rover.o.worldToLocal(this.aim.clone()).sub(light.position).normalize();
    light.quaternion.setFromUnitVectors(V(0,1,0),local);
  }
}
