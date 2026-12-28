// 泵舱剖面。故障、探针和夹出的东西共用坐标；拧紧的两只管夹留在机身上。
import { THREE as T, V, TAU, clamp, mg, at, cyl, box, ext, mesh, grp, tube, gearPts, hole } from '../kit.js';
import { shell, inner } from '../xray.js';
import { line, word, GO, COLD } from './ep.js';

export const PUMP=V(-1.35,-.79,.79), PIPE=V(.82,.61,.73);
export const FEEDS=[.31,0,-.31].map(y=>PIPE.clone().add(V(0,y,0)));
export const AT_IN=V(-2.72,.78,.68), AT_OUT=V(1.87,-.64,.75);
const path=[[-3.56,.81,.68],[-2.49,.79,.68],[-1.43,.89,.59],[-.37,.73,.63],
  [.75,.61,.78],[1.81,.59,.72],[2.10,.01,.94],[1.87,-.64,.74],[.69,-.88,.56],
  [-.31,-.88,.55],PUMP.toArray()].map(p=>V(...p));
const curve=new T.CatmullRomCurve3(path,false,'centripetal');
export const vibrationAt=q=>curve.getPoint(clamp(q/6));
const half=TAU*.25;
const steel=(color,m=.65,r=.32,extra={})=>new T.MeshStandardMaterial({color,metalness:m,roughness:r,envMapIntensity:1.1,...extra});
const lamp=color=>new T.MeshBasicMaterial({color});
const axis=(x,y,z,r,d,n=22)=>at(cyl(r,d,n),x,y,z,half);
const rod=(x,y,z,r,d,n=22)=>at(cyl(r,d,n),x,y,z,0,0,half);
const add=(o,m,...geos)=>{const q=mesh(geos.length===1?geos[0]:mg(geos),m,false);o.add(q);return q;};
function clip(root) {
  const o=grp(), band=steel(0x45bf9e,.31,.34,{emissive:0x184331}),iron=steel(0xb9c8ca);
  const parts=[-1,1].map(k=>{
    const g=grp();
    const ring=new T.CylinderGeometry(.129,.129,.236,18,1,true,0,Math.PI);
    add(g,band,at(ring,0,0,0,0,0,-k*half),at(box(.295,.068,.134,.014),0,k*.029,.125));
    add(g,iron,...[-1,1].map(x=>axis(x*.104,k*.031,.193,.024,.029,6)));
    o.add(g);return g;
  });
  o.screw=add(o,steel(0xd5a051),axis(0,0,.199,.069,.091,6));
  o.gap=k=>parts.forEach((p,i)=>p.position.y=(i?1:-1)*k*.123);
  o.gap(1);o.visible=false;root.add(o);return o;
}
function cog(root,r,n,color) {
  const shape=new T.Shape(gearPts(r,n,r*.12));
  hole(shape,0,0,r*.30);
  const bolts=[];
  for(let i=0;i<5;i++){
    const a=i*TAU/5,x=r*.59*Math.cos(a),y=r*.59*Math.sin(a);
    hole(shape,x,y,.116*r);
    bolts.push(axis(x,y,-.011,.095*r,.04,8));
  }
  const o=grp();root.add(o);
  add(o,steel(color,.71,.26),ext(shape,.052,.003,8));
  add(o,steel(0x465567),axis(0,0,0,r*.28,.16,18),...bolts);
  add(o,steel(0xe6c188),axis(0,0,.078,r*.21,.04,6));
  return o;
}
function cartridge(root){
  const pump=grp();root.add(pump);pump.position.copy(PUMP);
  const rim=steel(0x425966),brass=steel(0xda8e39),seal=steel(0x111d28);
  add(pump,rim,axis(0,0,-.31,.522,.20,38));
  add(pump,seal,axis(0,0,-.19,.444,.062,40));
  add(pump,brass,at(new T.TorusGeometry(.467,.021,8,48),0,0,-.17));
  const gears=[cog(pump,.217,15,0xc6ced3),cog(pump,.158,11,0xd38f40)];
  gears[0].position.set(-.163,.019,-.124);gears[1].position.set(.197,.018,-.122);
  const plate=grp();root.add(plate);plate.position.copy(PUMP);
  add(plate,shell(steel(0x485e6a)),axis(0,0,-.041,.477,.062,40));
  add(plate,shell(steel(0x9eaaa7)),at(new T.TorusGeometry(.426,.022,7,46),0,0,-.002),
    ...Array.from({length:10},(_,i)=>axis(.378*Math.cos(TAU*i/10),.378*Math.sin(TAU*i/10),0,.026,.036,6)));
  add(plate,shell(steel(0xcd8b45)),axis(0,0,-.008,.259,.036,27));
  add(plate,shell(steel(0x1f2b31)),...[-.12,-.06,0,.06,.12].map(y=>at(box(.32,.039,.022,.008),0,y,.012)));
  const stud=add(plate,shell(steel(0xbdcacd)),axis(0,0,.044,.073,.071,6));
  const fragment=new T.Shape([[-.047,-.12],[.044,-.08],[.025,.026],[.044,.103],[.013,.12],[-.009,.065],[-.043,.084]].map(q=>new T.Vector2(...q)));
  const blade=add(root,steel(0xf6953d,.49,.34,{emissive:0x87310a,emissiveIntensity:.66}),ext(fragment,.026,.006,4));
  blade.position.copy(PUMP).add(V(.033,.03,-.068));blade.rotation.z=-.49;
  const flaw=add(pump,steel(0x762c12,.26,.56,{emissive:0xb8380b}),at(box(.077,.05,.051,.009),-.202,.22,-.037,0,0,.15));
  return {pump,gears,plate,blade,stud,flaw};
}
export class Bench {
  constructor(E){
    this.E=E;const root=E.root;Object.assign(this,cartridge(root));
    this.clamps=[clip(root),clip(root),clip(root)];
    const copper=steel(0xa66c4e),shells=shell(steel(0xbd855b));
    const sleeves=shell(steel(0xb3bdbe)),mount=steel(0x273d4b);
    this.plenum=grp();root.add(this.plenum);this.plenum.position.copy(PIPE);
    add(this.plenum,mount,...[-.75,.75].map(x=>at(box(.20,.98,.13),x,0,-.176)));
    this.rolling=FEEDS.map((at_,i)=>{
      const pipe=grp();root.add(pipe);pipe.position.copy(at_);
      add(pipe,shells,rod(0,0,-.055,.101,1.31));
      add(pipe,sleeves,...[-.70,.70].flatMap(x=>[rod(x,0,-.053,.129,.13,8),rod(x*.87,0,-.053,.116,.035)]));
      add(pipe,inner(steel(0x324759)),at(box(1.43,.201,.035),0,0,-.179));
      const ring=add(pipe,inner(steel(0x97c5c9)),...[-1,1].flatMap(k=>[.16,.29,.42,.55].map(x=>rod(x*k,0,-.093,.043,.075,9))));
      const dot=add(pipe,inner(steel(i===E.badPipe?0xfb6714:0xa4c0bf,.4,.3,{emissive:i===E.badPipe?0xff5800:0x12343a})),
        rod(0,0,-.082,.083,.165,8));
      return {ring,dot};
    });
    add(root,copper,tube([[-3.57,.82,.56],[-2.71,.78,.52],[-2.05,.76,.48],[-1.31,.87,.34]],.075,23,10),
      tube([[-1.27,.89,.36],[-.92,.99,.61],[-.04,.72,.66]],.067,21,10),
      tube([[1.54,.59,.64],[2.09,.47,.7],[2.10,.07,.88],[1.9,-.63,.65],[1.18,-.91,.32]],.065,25,10));
    const g=mg([axis(0,0,0,.073,.075,6),at(box(.081,.016,.018,.004),0,0,.043)]);
    this.screws=Array.from({length:12},(_,i)=>{
      const q=add(root,steel(0x969c9e,.61,.35),g);
      q.position.copy(vibrationAt(i*.507));return q;
    });
    this.gate=add(root,steel(0x5c7786,.56,.39),box(.575,.526,.097,.041));
    this.gate.position.copy(AT_OUT).add(V(.015,0,.024));this.gate.visible=false;
    this.fumes=grp();root.add(this.fumes);this.fumes.position.copy(PUMP);
    const haze=new T.MeshBasicMaterial({color:0xbaaf87,transparent:true,depthWrite:false,opacity:.37});
    const layer=add(this.fumes,haze,...Array.from({length:11},(_,i)=>
      at(new T.IcosahedronGeometry(.17+i%3*.065,1),Math.cos(7*i)*.33,.27*Math.sin(7*i),.28)));
    layer.renderOrder=6;this.fumes.visible=false;this.haze=haze;
  }
  frame(dt){
    const E=this.E,G=E.G,t=G.now;
    const amp=E.on&&!E.freeBlade?(G.cur?.24:1):0;
    for(let i=0;i<this.screws.length;i++){
      const o=this.screws[i],q=i*.507,dist=E.q-q;
      const shake=amp*Math.exp(-Math.abs(dist)*3.4);
      o.position.copy(vibrationAt(q));
      o.position.y+=.034*shake*Math.sin(t*55+q);
      o.position.z+=.097*shake*Math.abs(Math.sin(t*27));
      o.rotation.z=shake*Math.sin(t*45);
      o.visible=!E.opened&&!G.close;
      o.material.emissive.setRGB(.06+2*shake,.055+shake*.52,.035);
    }
    this.rolling.forEach(({ring,dot},i)=>{
      const k=i===E.badPipe&&!E.wrapped?.done;
      dot.position.x=k?.078*Math.sin(t*23):0;
      dot.material.emissiveIntensity=k?.9+.45*Math.sin(t*17):.05;
      ring.position.y=k?.026*Math.cos(t*24):0;
    });
    if(!E.opened&&!E.sealed&&!E.cover?.hd){
      const hit=E.shock?1:E.trapped?.4*E.heat:0;
      this.plate.position.z=PUMP.z+hit*Math.abs(Math.sin(t*22))*.093;
    }
    const k=E.freeBlade?E.sealed?E.P:0:amp;
    if(E.freeBlade&&E.sealed)this.rot=(this.rot||0)+dt*k*3.7;
    const a=(this.rot||0)+.057*Math.sin(t*21)*k;
    this.gears[0].rotation.z=a;this.gears[1].rotation.z=-a*15/11+.27;
    if(!E.opened){
      this.blade.position.x=PUMP.x+.033+.017*Math.sin(t*17);
      this.blade.rotation.z=-.48+.075*Math.cos(t*16);
    }
    if(E.rebuild)this.flaw.visible=!E.rebuild.done;
    if(E.cover?.st===1&&!E.cover.done&&E.cover.jaw)this.plate.position.copy(E.cover.jaw);
    this.fumes.visible=!!E.fumes&&!E.fumes.done;
    if(this.fumes.visible){this.haze.opacity=(1-E.fumes.p)*.36;this.fumes.rotation.z=t*.32;}
    if(E.looseShield&&!E.looseShield.done&&!E.looseShield.hd)this.gate.rotation.z=.21*Math.sin(t*1.9);
  }
  paint(p){
    const E=this.E,G=E.G,t=G.now;
    if(G.view!=='all'||G.cur||E.closing)return;
    if(E.choose&&!E.catchSide){
      for(const f of E.choices){
        const q=G.scr(f.a());
        word(p,q.x,q.y+(f.double?-35:36),f.double?'夹两节 · 先切':'夹一节 · 快',f.double?COLD:GO,13);
      }
    }
    if(!E.jam||E.choose)return;
    const span=Array.from({length:55},(_,i)=>G.scr(vibrationAt(5.88*i/54)));
    const a=G.scr(vibrationAt(E.q));
    const shade=E.shock?'#fb5433':'#ffc04e';
    line(p,span,'#131f24',.79,6);
    line(p,span,E.on?shade:COLD,.91,2,[5,7],E.on?-t*51:0);
    const zap=Array.from({length:19},(_,i)=>{
      const q=G.scr(vibrationAt(E.q+(i-9)*.023));
      return {x:q.x,y:q.y+(i%2?1:-1)*Math.sin(i/18*Math.PI)*(E.on?8:3)};
    });
    line(p,zap,'#171e21',.82,8);line(p,zap,shade,1,3.5);
    if(E.shock){
      const pump=G.scr(PUMP);p.arc(pump.x,pump.y,25+Math.sin(t*14)*3);p.ink(4,'#ff6448',1);
    }
  }
}
