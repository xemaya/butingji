// 机身失衡。药箱在斜轨上滑，落冰的撞点就是桨尖，断下来的木片随转动的切线飞出。
import {THREE as T,grp,at,box,cyl,mesh,V,sm,clamp,tube,mg} from './kit.js';

const steel=(color,metalness=.38)=>new T.MeshStandardMaterial({color,roughness:.53,metalness});
function add(p,m,...geos){
  const o=mesh(geos.length>1?mg(geos):geos[0],m,false);p.add(o);return o;
}
export class Airframe{
  constructor(G){
    this.G=G;const body=this.body=grp(),bay=this.bay=grp(),case1=this.parcel=grp();
    G.rack.add(body);body.add(bay);bay.add(case1);
    const iron=steel(0x354447),edge=steel(0x899fa1),gold=steel(0xf0aa48),strap=steel(0x302518,.14);
    const spine=[],spar=[],wire=[];
    for(const s of [-1,1]){
      spine.push(at(box(6.8,.34,1.24,.16),s*6.04,-1.37,-1.06,0,-s*.14,s*.08));
      for(const y of [-1.57,-1.21])spar.push(at(box(6.78,.097,.77,.04),s*6.04,y,-.849,0,-s*.14,s*.08));
      for(let k=0;k<9;k++)spar.push(at(box(.066,.49,.14),s*(3.9+k*.65),-1.54+k*.053,-.46+k*.08,0,0,.08*s));
      wire.push(tube([[s*2.92,1.65,-.68],[s*5.24,s===1?1.47:.47,-.59],[s*6.68,s===1?1.11:-.31,-.33],[s*8.1,-1.23,-.15]],.042,12,7));
    }
    add(body,iron,...spine);add(body,edge,...spar);add(body,strap,...wire);
    bay.position.set(-7.42,-.06,.02);
    add(bay,iron,at(box(3.54,.34,.84),0,-.81,.126),at(box(3.71,1.84,.08),-.02,.09,-.37));
    add(bay,edge,...[-.61,-.95,.97].map(y=>at(box(3.81,.066,.094),0,y,.54)));
    add(bay,gold,...[-1,1].map(s=>at(box(.09,1.95,.082),s*1.795,.01,.38)));
    add(case1,steel(0xd7c9a1,.05),box(1.41,1.064,.94,.072));
    add(case1,iron,at(box(1.427,.053,.946),0,.253,0),at(box(.4,.11,.07),0,.264,.5));
    const red=steel(0xbd2f1c,.02);red.emissive.setRGB(.33,.007,.002);
    add(case1,red,at(box(.455,.149,.058),0,-.082,.50),at(box(.149,.46,.061),0,-.082,.51));
    add(case1,strap,...[-1,1].map(s=>at(box(.117,1.13,.995),s*.434,0,0)));
    add(case1,gold,...[-1,1].map(s=>at(box(.147,.176,.068),s*.434,.154,.52)));
    this.lock=add(bay,gold,at(box(.13,1.62,.12),.01,.01,.748,0,0,-.43));
    add(bay,gold,at(cyl(.214,.13,10),-.71,-.1,.736,Math.PI/2));
    this.work=grp();body.add(this.work);this.work.position.set(5.71,-.22,.53);
    add(this.work,iron,box(1.62,1.14,.23),at(box(.47,1.14,.45),0,-.65,-.34));
    add(this.work,edge,...[-1,1].map(d=>at(box(1.8,.082,.39),0,.504*d,.024)));
    add(this.work,gold,...[-1,1].map(d=>at(cyl(.128,.173,8),d*.57,0,.166,Math.PI/2)));
    // 冰带在山崖上脱落，砸中右侧桨尖。只有碎片带离心速度，第二重小冰粒垂直落下。
    const ice=steel(0x97def1,.17);ice.emissive.setRGB(.107,.24,.31);ice.flatShading=true;
    const snow=steel(0xe5f7f8,.02);snow.flatShading=true;
    const icefall=this.icefall=grp();body.add(icefall);
    this.frost=grp();body.add(this.frost);
    for(const d of [-1,1]){
      const icicles=[];
      for(let i=0;i<8;i++)icicles.push(at(cyl(.012,.44+(7*i%5)*.119,5,.176),d*(4.28+.418*i),-1.66+.045*i,-.09));
      add(this.frost,ice,...icicles);
      add(this.frost,snow,at(box(3.35,.24,.48,.106),d*5.89,-1.1,-.29,0,0,.08*d));
    }
    this.floe=add(icefall,ice,new T.DodecahedronGeometry(1.63,0).scale(1.14,.74,.89));
    add(this.floe,snow,at(new T.IcosahedronGeometry(1.03,0).scale(1.26,.59,.83),-.19,.67,.07));
    this.pieces=Array.from({length:37},(_,i)=>add(icefall,i%3?ice:snow,new T.IcosahedronGeometry(.092+(i%7)*.052,0)));
    this.splinter=add(icefall,iron,box(2.86,.72,.133,.061));
    add(this.splinter,gold,at(box(.3,.722,.14),1.05,0,0));
    this.block=add(body,ice,at(new T.DodecahedronGeometry(.552),.1,-.21,1.26),
      at(new T.IcosahedronGeometry(.356),-.12,.13,1.23),at(new T.IcosahedronGeometry(.257),.46,.19,1.31));
    this.plate=add(body,edge,at(box(1.46,.65,.31),-7.62,-1.16,.408));
  }
  frame(e){
    const t=e.fly,g=this.G;
    this.body.visible=!e.up&&g.state==='play';if(!this.body.visible)return;
    this.parcel.position.set(-.97+1.95*e.slide,-.065+Math.sin(g.now*17)*.018*e.slide,.183);
    this.parcel.rotation.z=.08*e.slide*Math.cos(g.now*4);this.lock.visible=e.tied;
    this.frost.visible=!!e.frost;
    this.work.visible=e.bend&&!e.bend.done;
    this.block.visible=!!e.axis&&!e.axis.done;
    if(this.block.visible)this.block.scale.setScalar(1-.41*(e.axis.st||e.axis.p));
    this.icefall.visible=t>0&&t<3.34;if(!this.icefall.visible)return;
    const k=clamp(t/1.48);
    this.floe.visible=t<1.48;
    this.floe.position.set(12.3-k*5.49,8.12-8.12*k*k,-3.15);this.floe.rotation.set(.68*k,1.79*k,k);
    const age=t-1.48;
    this.splinter.visible=age>0;this.splinter.position.set(7.034+1.31*age,-6.3*age-age*age*2.7,-3.53+2.84*age);this.splinter.rotation.set(.2-3.6*age,age*4,-age*2.81);
    this.pieces.forEach((m,i)=>{
      const a=age+i%7*.084;
      m.visible=age>0||i%3===1;
      if(age>0)m.position.set(6.68+age*(Math.sin(i*7)*6.3-.6),Math.cos(i*4.13)*age*5-7*age*age,-3.1+age*(i%8-.5));
      else m.position.copy(this.floe.position).add(V(Math.sin(i)*1.9,Math.cos(i)*1.5,.62));
      m.rotation.set(i+a*5,.3*i+a*2,i*a);
    });
  }
}
