// 发射台近景。发动机沿 X 轴，前端朝左。两道包臂各有转轴、伸缩缸和夹爪。
import { THREE as T,V,TAU,grp,at,mg,cyl,tube,clamp,damp,lerp } from '../kit.js';
import { keep, line, word, fuse } from './ep.js';

const GLOW='#89ffe1',HOT='#ff8664',WARM='#ffdc88',ICE='#a3eaff';
const box=(x,y,z,w,h,d)=>new T.BoxGeometry(w,h,d).translate(x,y,z);
const axis=(x,y,z,r,length,n=14)=>at(cyl(r,length,n),x,y,z,Math.PI/2);
const band=(x,y,z,r,w)=>new T.TorusGeometry(r,w,7,28).translate(x,y,z);
const standard=(color,metalness=.4)=>new T.MeshStandardMaterial({color,metalness,roughness:.43,envMapIntensity:1.22});
const emit=(r,g,b)=>new T.MeshBasicMaterial({color:new T.Color(r,g,b)});
const add=(o,m,...geo)=>{
  const n=new T.Mesh(geo.length===1?geo[0]:mg(geo),m);
  o.add(n);return n;
};
function brace(a,b,w,d=w){
  const p=V(...a),q=V(...b),v=q.clone().sub(p);
  const g=new T.BoxGeometry(w,v.length(),d);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize()));
  return g.translate(...p.lerp(q,.5).toArray());
}
const night=()=>new T.ShaderMaterial({
  depthWrite:false,depthTest:false,
  vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,.999998,1.);}',
  fragmentShader:`
    varying vec2 q;
    void main(){
      float dusk=smoothstep(.13,1.,q.x*.75+(1.-q.y)*.44);
      vec3 c=mix(vec3(.011,.025,.058),vec3(.25,.133,.095),dusk);
      c+=vec3(.19,.096,.034)*exp(-6.*length((q-vec2(.82,.12))*vec2(1.2,.84)));
      gl_FragColor=vec4(c,1.);
    }`,
});

function buildTruss(parent){
  const distant=[],close=[],light=[],rail=[];
  for(const d of [-1,1]){
    const y=d*3.02;
    for(const z of [-3.42,-3.98]){
      for(const off of [-.32,.32]){
        close.push(box(-.5,y+off,z,19,.108,.10));
      }
      for(let j=0;j<20;j++){
        const x=-9.8+j;
        close.push(brace([x,y-.32,z],[x+.92,y+.32,z],.059),box(x,y,z,.064,.62,.063));
        if(j%3===0)light.push(box(x,y-.13*d,z+.178,.17,.06,.09));
      }
    }
    for(const x of [-5.55,4.75]){
      close.push(box(x,0,-3.46,.13,11,.18));
      rail.push(box(x+.27,0,-3.52,.05,11,.08));
      for(let j=0;j<14;j++)rail.push(box(x+.11,-4.75+j*.73,-3.55,.24,.056,.086));
    }
    for(let i=0;i<12;i++){
      const x=-15+i*2.85,h=4.0+1.1*Math.sin(i*3.17+d*4);
      distant.push(box(x,d*h,-8,.26,7.4,.26),box(x+.8,d*h,-8,.13,7.4,.24));
      for(let j=0;j<4;j++){
        const y0=d*(h-3+j*1.73);
        distant.push(brace([x,y0,-8],[x+.8,y0+1.72*d,-8],.085));
      }
    }
  }
  add(parent,standard(0x111d2a),...distant);
  add(parent,standard(0x293847),...close);add(parent,standard(0x86502d),...rail);
  return add(parent,emit(3.6,1.55,.43),...light);
}

function swing(parent,x,y,side){
  const body=grp();body.position.set(x,y+.94*side,.41);parent.add(body);
  const pivot=grp();body.add(pivot);pivot.scale.y=side;
  const steel=standard(0x99a6ae,.75),rust=standard(0xaa451b),dark=standard(0x1b2d37);
  const ribs=[],bolts=[];
  for(const k of [-1,1]){
    ribs.push(brace([k*.19,0,0],[k*.11,-.93,0],.088,.18));
    bolts.push(axis(k*.15,-.86,.14,.038,.072,6));
  }
  add(pivot,rust,...ribs,box(0,-.95,.018,.46,.20,.31));
  add(pivot,dark,axis(0,0,0,.23,.32),box(0,-.47,-.025,.18,.92,.17));
  add(pivot,steel,...bolts,axis(0,0,.175,.171,.085),band(0,-.92,.168,.104,.033),
    box(0,-.46,.082,.062,.56,.09));
  add(body,steel,axis(0,0,-.81,.083,1.50),box(0,0,-.84,.29,.24,.26));
  const piston=add(body,steel,cyl(.041,1,12).translate(0,.5,0));
  const shoe=V(.77,0,-.04),up=V(0,1,0);
  piston.position.copy(shoe);
  add(body,dark,box(.44,0,-.16,.87,.13,.18),axis(.77,0,0,.111,.22));
  const red=emit(2,.26,.08);add(pivot,red,axis(0,0,.238,.077,.011,14));
  return {pivot,step(k){
    pivot.rotation.z=side*k*1.42;
    const pt=V(0,-.66*side,0).applyQuaternion(pivot.quaternion).sub(shoe);
    piston.scale.y=pt.length();piston.quaternion.setFromUnitVectors(up,pt.normalize());
    red.color.setRGB(lerp(2,.02,k),lerp(.27,1.3,k),.09);
  }};
}
function print(){
  const m=new T.MeshBasicMaterial({color:0xb0e6ff,transparent:true,opacity:.86,depthWrite:false});
  const marks=[band(0,0,0,.13,.018)];
  for(let j=0;j<38;j++){
    const a=j/38*TAU,r=.328+.136*Math.sin(6.41*j);
    marks.push(brace([.115*Math.cos(a),.115*Math.sin(a),0],[r*Math.cos(a),r*Math.sin(a),0],.014));
  }
  return new T.Mesh(mg(marks),m);
}
function face(g,t,x,y,c,n=12){
  g.fillStyle=c;g.font='bold '+n+'px "B612","PingFang SC",sans-serif';
  g.textAlign='center';g.textBaseline='middle';g.fillText(t,x,y);
}

export class Pad{
  constructor(e){
    this.e=e;const root=this.root=grp();e.root.add(root);
    const b=add(root,night(),new T.PlaneGeometry(2,2));b.frustumCulled=false;b.renderOrder=-30;
    this.lights=buildTruss(root);this.lower=swing(root,-2.83,-1.04,-1);this.upper=swing(root,-3.43,.97,1);
    this.fuelArm=grp();this.fuelArm.position.set(-2.6,.86,.19);root.add(this.fuelArm);
    const c=[[-.84,2.28,-.76],[-.91,1.51,-.60],[-.62,.83,-.23],[-.16,.39,.03],[0,0,.12]];
    add(this.fuelArm,standard(0x764323),tube(c,.076,24,10));
    add(this.fuelArm,standard(0xa5b5b7,.67),...c.map(([x,y,z])=>at(cyl(.105,.059,12),x,y,z)));
    this.lightWire=grp();root.add(this.lightWire);this.lightWire.position.set(-3.54,.39,.69);
    add(this.lightWire,standard(0x29434d),tube([[0,0,0],[-.36,.01,.13],[-.63,.44,.21],[-.81,1.84,-.62],[-.84,2.28,-3.6]],.046,28,9));
    const cup=this.bladder=add(root,standard(0xa66229,.72),new T.SphereGeometry(1,26,17));
    cup.position.set(-1.87,-.898,.19);cup.material.emissive.setHex(0xff4314);cup.visible=false;
    this.first=print();this.second=print();
    this.first.position.set(1.92,.86,.326);this.second.position.set(1.04,-.91,.53);
    this.first.visible=this.second.visible=false;root.add(this.first,this.second);
    this.jets=grp();this.jets.position.set(-.53,.065,.67);root.add(this.jets);
    add(this.jets,standard(0x375263,.62),axis(0,0,0,.36,.08,36));
    add(this.jets,standard(0xc8d9e9,.67),band(0,0,.052,.33,.027));
    this.bores=[];
    for(let j=0;j<9;j++){
      const a=j/9*TAU;
      const x=.226*Math.cos(a),y=.226*Math.sin(a);
      this.bores.push(add(this.jets,emit(1.9,.73,.18),axis(x,y,.063,.046,.018)));
      add(this.jets,standard(0x8f6846),band(x,y,.088,.058,.012));
    }
    this.jets.visible=false;
    this.openings=[2,5,8];
    this.lo=0;this.hi=0;this.feed=0;this.plug=0;
  }
  openInjector(){this.jets.visible=true;for(const i of this.openings)this.bores[i].material.color.setRGB(.033,.025,.017);}
  tip(i){const a=this.openings[i]/9*TAU;return this.jets.position.clone().add(V(.226*Math.cos(a),.226*Math.sin(a),.081));}
  ignite(i){this.bores[this.openings[i]].material.color.setRGB(3.4,1.38,.25);}
  frost(tag){(tag==='front'?this.first:this.second).visible=true;}
  eye(){
    const G=this.e.G,h=G.hud;
    if(!h.box)return null;
    const B=h.box.solid,free=B[3].t-B[1].b;
    const scale=Math.min((G.w-250)/7.8,(free-49)/2.31,G.h*.256);
    return {look:[-.17,0,0],x:G.w*.5,y:(B[1].b+B[3].t)*.5,s:Math.max(scale,26),n:V(.035+.18*this.e.pulling,.06,1)};
  }
  frame(dt){
    const e=this.e,G=e.G;
    this.root.visible=!e.approach&&!e.film&&!e.night;
    if(!this.root.visible)return;
    G.body.sky.visible=false;
    this.lo=damp(this.lo,e.retracted?1:e.halfArm?.47:0,3.8,dt);
    this.hi=damp(this.hi,e.lastArm?.done?1:0,3.82,dt);
    this.upper.step(this.hi+.04*e.pulling*Math.sin(39*G.now));this.lower.step(this.lo);
    this.feed=damp(this.feed,e.hose?.done?1:0,3,dt);
    this.plug=damp(this.plug,e.plug?.done?1:0,3,dt);
    this.fuelArm.position.y=.86+2.65*this.feed;this.fuelArm.rotation.z=-this.feed*.32;
    this.lightWire.position.y=.39+2.77*this.plug;
    this.lights.visible=!e.bridge||e.bridge.done||e.bridge.t<.72&&Math.sin(G.now*42)>0;
    this.first.visible=!!e.frontSeen&&!e.front?.done&&!e.liveFront;
    this.second.visible=!!e.rearSeen&&!e.rear?.done&&!e.liveRear;
    this.jets.visible=!!e.inject&&(!e.inject.done||G.cur===e.inject);
    const pressure=e.pressure,w=1+e.tear*.11*Math.sin(42*G.now);
    this.bladder.visible=!!e.bulge;
    this.bladder.scale.set(.26+.18*pressure,(.07+.235*pressure)*w,(.073+.173*pressure)*w);
    this.bladder.material.emissiveIntensity=.15+pressure*(.6+.25*Math.sin(G.now*17));
    const h=G.body.n.flangeH;
    if(e.vent)h.position.copy(h.userData.p0).add(V(0,-.035*e.openValve,.085*e.openValve));
  }
  flows(dt){
    const e=this.e,G=e.G,fx=G.fx;
    const puff=(o,dir,q)=>{if(Math.random()>dt*92*q)return;
      fx.steam(o.position,2,{vx:(Math.random()-.5)*1.6,vy:dir*(1.7+Math.random()*2.2),
        vz:.81,s0:.034,s1:.68+.33*q,life:.56,a:.68,c:[.86,.95,1.00]});};
    if(e.liveFront)puff(this.first,1,.88);
    if(e.liveRear)puff(this.second,-1,1.24);
    if(e.water?.done&&e.on&&Math.random()<dt*43)fx.steam(V(3.18,-.62,.23),1,{vy:-1.38,vx:2.72,s1:.68,a:.31,life:.47});
    if(e.bleed&&Math.random()<dt*45)fx.steam(V(-.07,-.959,.32),2,{vy:-1.67,vx:.11,s1:.22,a:.63,life:.45});
    if(e.blanket&&!e.blanket.done&&!e.blanket.st&&Math.random()<dt*42)fx.fire(e.blanket.pos,2,.62);
    if(e.bulge&&e.openValve>.06)puff(this.bladder,-1,e.pressure);
    if(e.plug&&!e.plug.done&&Math.random()<dt*5)fx.spark(e.plug.pos,2,1.4);
  }
  board(g){
    const e=this.e,G=e.G,t=G.now;
    g.save();g.fillStyle='rgba(5,15,21,.88)';g.beginPath();g.roundRect(0,0,118,78,7);g.fill();
    const gas=clamp(e.s.fuel/100),c=gas<.31?HOT:WARM;
    face(g,gas<.31?'留14%':'余油',gas<.31?29:22,13,'#ddeae3');face(g,Math.ceil(e.s.fuel)+'%',79,13,c,14);
    g.fillStyle='#354245';g.fillRect(9,23,99,4);g.fillStyle=c;g.fillRect(9,23,99*gas,4);g.fillStyle=HOT;g.fillRect(22,21,2,8);
    const v=e.bulge?e.pressure:e.P,pulse=e.tear>.12||e.pulling>.2;
    const x=33,y=64;
    g.lineCap='round';g.lineWidth=6;g.beginPath();g.arc(x,y,20,Math.PI,TAU);g.strokeStyle='#48565e';g.stroke();
    g.beginPath();g.arc(x,y,20,Math.PI,Math.PI*(1+clamp(v)));g.strokeStyle=pulse?HOT:GLOW;g.stroke();
    const a=Math.PI*(1+e.needle);
    g.beginPath();g.moveTo(x,y);g.lineTo(x+18*Math.cos(a),y+18*Math.sin(a));g.strokeStyle='#fff5d8';g.lineWidth=2;g.stroke();
    face(g,e.bulge?'压力':'推力',84,43,'#dce9e8');
    face(g,Math.round(v*100)+'%',84,61,pulse?HOT:GLOW,15);
    if(e.test==='high'){const b=1.7*Math.PI;g.beginPath();g.moveTo(x+16*Math.cos(b),y+16*Math.sin(b));g.lineTo(x+26*Math.cos(b),y+26*Math.sin(b));g.strokeStyle=WARM;g.stroke();}
    g.restore();
  }
  draw(p){
    const e=this.e,G=e.G,g=p.g;
    if(e.mist&&!e.mist.done){
      const c=G.scr(e.mist.pos),r=c.k*1.22;
      g.save();
      g.globalAlpha=(1-e.mist.p)*(G.cur?.32:.58);
      for(let j=0;j<5;j++){
        const x=c.x+r*Math.sin(G.now*.62+j*4)*.66,y=c.y-r*Math.cos(G.now*.8+j*1.9)*.32;
        const v=g.createRadialGradient(x,y,.4,x,y,r);v.addColorStop(0,'#eef7fe');v.addColorStop(1,'rgba(210,242,252,0)');
        g.fillStyle=v;g.fillRect(x-r,y-r,2*r,2*r);
      }
      g.restore();
    }
    if(G.cur && G.cur===e.task && G.cur.st===1 && G.cur.hot>0 && !G.cur.touched){
      const f=G.cur,s=G.scr(f.hole());
      fuse(p,s.x,s.y,Math.min(42,G.h*.117),f.hot/f.duration,f.hot<2);
    }
    if(G.cur||G.view!=='all'||G.near>.34)return;
    keep(p);
    const tag=(pt,text,side,c)=>{
      const q=G.scr(pt),h=G.hud,bar=h.box.solid[3];
      const right=h.box.solid[2].l-46;
      let x=clamp(q.x+side*(side<0?23:52),56,right);
      const y=clamp(q.y-43,71,bar.t-19);
      if(e.fork&&side<0&&q.x<G.w*.315)x=q.x+57;
      // 特别避开左撇子的小屏气泡与右上的油表。气泡腾出后标牌不跳回原位。
      if(side<0)x=Math.max(241,x);
      const dir=x<q.x?-1:1;
      line(p,[{x:q.x+dir*17,y:q.y-12},{x,y:y+7}],c,.88,2);
      g.fillStyle='#091823ef';g.beginPath();g.roundRect(x-34,y-11,68,22,5);g.fill();
      word(p,x,y,text,c,13);
    };
    if(e.liveFront)tag(this.first.position,'前接头',1,ICE);
    if(e.liveRear)tag(this.second.position,'背面',1,ICE);
    if(e.fork)for(const [i,f] of e.fork.entries())tag(f.a(),i?'扳手松臂':'抓钳接管',i?-1:1,i?WARM:GLOW);
    if(e.bulge&&!e.vented&&!e.broken){
      const v=G.scr(this.bladder.position);
      fuse(p,v.x,v.y,24,1-e.tear,e.tear>.05);
    }
    g.restore();
  }
}

// 线耳连着两束真实的铜线。夹下旧耳后露出焊带，下一步焊缝正好沿焊带延伸。
export function terminal({root,moving,block,axis,steel,gold,oxide,seal}){
  const ceramic=standard(0xe2d8b2,.18),wire=standard(0x3e7a87,.22);
  const trace=this.trace||[[-.33,-.041],[0,.04],[.32,.058]];
  block(root,seal,axis(0,0,-.233,.274,.211,28));
  block(root,steel,band(0,0,-.141,.262,.026),axis(0,0,-.124,.18,.089,6));
  block(root,ceramic,axis(0,0,-.072,.121,.095));
  for(const d of [-1,1]){
    const z=d===1?.055:-.046,entry=d*.345;
    block(root,d===1?wire:seal,tube([[.75*d,.31*d,-.54],[.623*d,.119*d,-.065],[.524*d,z,-.03],[entry,z,-.03]],.067,18,10));
    block(root,steel,...[.47,.496,.522].map(x=>at(cyl(.077,.017,14),x*d,z,-.03,0,0,TAU/4)));
    block(root,gold,...[-1,0,1].map(j=>tube([[entry,z+.021*j,-.03],[.252*d,z+.021*j,-.02],[.156*d,.025*j,-.017]],.012,9,7)));
  }
  block(root,gold,tube(trace.map(([x,y])=>[x,y,-.042]),.029,29,8));
  block(moving,oxide,band(0,0,.043,.129,.046),axis(0,0,.039,.097,.044,6));
  block(moving,steel,axis(0,0,.074,.052,.066,6),box(0,.001,.11,.069,.012,.013));
  const rust=[];
  for(let i=0;i<14;i++){
    const a=TAU*i/14,r=.145+.018*Math.sin(i*7.3);
    rust.push(at(new T.DodecahedronGeometry(.016+.008*(i%3)),r*Math.cos(a),r*Math.sin(a),.064));
  }
  if(this.steps[0].m==='pull'){
    block(moving,standard(0x78421e),...rust);
    const oxideCrust=moving.children.at(-1);
    this.scuff=()=>{
      if(this.st===0)return;
      oxideCrust.visible=false;
      oxide.color.setHex(0xc8a354);
      if(this.s.m==='trace')moving.visible=false;
    };
  }else{
    const dew=standard(0x87ccfb,.19);
    dew.transparent=true;dew.opacity=.88;dew.roughness=.16;
    block(moving,dew,...[-1,0,1].map((k,i)=>new T.SphereGeometry(.043+i*.009,12,9).scale(.85,1.24,1)
      .translate(k*.116,-.058+.062*Math.sin(i*4.2),.114)));
    this.scuff=()=>{dew.opacity=this.st?0:.89*(1-this.p);};
  }
}

// 插头和塔架上的引线相连。先转滚花锁套，拔掉后露出下方的圆形触点座。
export function umbilical({root,moving,block,axis,steel,gold,oxide,seal}){
  const n=24,grooves=[],pins=[];
  for(let i=0;i<n;i++){
    const a=i*TAU/n;
    grooves.push(box(.226,0,-.036,.037,.018,.143).rotateZ(a));
    if(i%4===0)pins.push(axis(.094*Math.cos(a),.094*Math.sin(a),-.067,.021,.088,9));
  }
  block(root,steel,axis(0,0,-.193,.294,.157,34),band(0,0,-.105,.268,.028));
  block(root,seal,axis(0,0,-.118,.198,.044,25));
  block(root,gold,...pins,axis(0,0,-.069,.025,.105,9));
  block(moving,steel,...grooves,axis(0,0,-.043,.217,.122,32));
  block(moving,oxide,band(0,0,.043,.196,.026),axis(0,0,.052,.136,.107,10));
  block(moving,seal,tube([[0,0,.096],[-.025,.032,.156],[-.157,.063,.172],[-.254,.071,.074],[-.369,.011,.008]],.071,24,11));
  block(moving,gold,...[0,.025,.05].map(z=>band(0,.005,z+.081,.086,.012)));
  block(moving,standard(0xdde3dd),box(.186,0,.068,.067,.035,.024));
}
