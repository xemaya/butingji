// 两端是同一套救援车托架。救生舱只建一次，交接时保持在世界中的方向和位置。
import {THREE as T,V,box,cyl,at,mg,grp,mesh,sm,lerp,clamp,TAU} from '../kit.js';
import {RIM} from './layout.js';
const Q=TAU/4;
const metal=(color,metalness=.38)=>new T.MeshStandardMaterial({color,metalness,roughness:.56});
const lit=(r,g,b)=>new T.MeshBasicMaterial({color:new T.Color(r,g,b),toneMapped:false});
const part=(o,m,...a)=>{const p=mesh(a.length===1?a[0]:mg(a),m,true);o.add(p);return p;};
const block=(x,y,z,w,h,d,a=0)=>at(box(w,h,d,.035),x,y,z,0,0,a);
const axle=(x,y,z,r,w)=>at(cyl(r,w,22),x,y,z,Q);

function rescueTruck(r){
  const cab=grp();r.platform=cab;r.root.add(cab);
  const red=metal(0xc4491e,.15),bone=metal(0xe6dac1,.12),dark=metal(0x1a232d),iron=metal(0x798883),black=metal(0x0e1418,.02),glass=metal(0x224654,.63);
  const panes=[],braces=[],bumpers=[],body=[],cross=[],stripes=[],reflect=[],studs=[];
  part(cab,dark,block(.48,.62,0,4.58,.32,1.67),block(.12,.88,0,3.38,.26,1.87),
    block(2.22,.84,0,1.05,.56,1.82),block(2.91,.67,0,.24,.19,2.04));
  part(cab,iron,block(.03,1.045,0,3.39,.115,2.04),
    ...[-1,1].map(d=>block(0,1.13,.74*d,3.18,.129,.18)));
  part(cab,bone,block(2.17,1.44,0,1.15,1.28,1.91),block(2.6,1.56,0,.32,.97,1.93,.16),
    block(2.25,2.12,0,1.26,.126,2.04));
  part(cab,red,block(2.24,1.12,0,1.192,.212,1.96),block(2.89,1.11,0,.17,.42,1.92),
    block(-1.61,.92,0,.19,.39,2.01),block(2.23,2.34,0,.32,.29,1.52));
  part(cab,glass,block(2.68,1.77,0,.22,.55,1.81,.13));
  const headlight=lit(2.8,2.24,1.68),amber=lit(2.93,.42,.025);r.amber=amber;
  for(const side of [-1,1]){
    for(const x of [-1.16,.13,2.16]){
      const arm=grp();cab.add(arm);
      arm.position.set(x,.494,side*.91);
      const tire=part(arm,black,axle(0,0,0,.464,.32),
        ...Array.from({length:16},(_,j)=>at(block(0,.46,0,.115,.05,.327),0,0,0,0,0,TAU*j/16)));
      part(arm,iron,axle(0,0,side*.156,.302,.068),axle(0,0,side*.23,.084,.08));
      part(arm,dark,axle(0,0,side*.205,.207,.05));
      part(arm,red,...Array.from({length:6},(_,i)=>axle(.157*Math.cos(i*TAU/6),.157*Math.sin(i*TAU/6),side*.235,.031,.029)));
      r.wheels.push(tire);
    }
    const z=side*.98;
    panes.push(block(2.19,1.776,z,.738,.466,.035));
    cross.push(block(2.114,1.378,z,.304,.086,.031),block(2.114,1.378,z,.086,.323,.031));
    for(const x of [-1.485,.723]){
      braces.push(block(x,.871,z,.47,.49,.178));
      studs.push(axle(x,.846,z*1.118,.073,.088));
    }
    for(let i=0;i<16;i++){
      stripes.push(block(-1.49+i*.19,1.02,z*1.068,.082,.106,.023,-.52));
    }
    for(const x of [-.825,.823])body.push(block(x,1.304,z,.158,.464,.098));
    bumpers.push(block(-1.74,.70,z,.154,.13,.125));
    reflect.push(block(2.964,1.08,.701*side,.083,.17,.34));
  }
  part(cab,glass,...panes);part(cab,iron,...braces);part(cab,dark,...stripes,...studs);
  part(cab,red,...cross,...body);part(cab,headlight,...reflect);
  part(cab,amber,...bumpers,block(2.213,2.36,0,.348,.206,1.56));
  part(cab,dark,...Array.from({length:4},(_,i)=>block(2.946,.854+.11*i,0,.073,.053,.841)));
  r.pins=[];
  for(const a of [-1,1]){
    const m=lit(.76,.085,.018);
    part(cab,m,axle(a*.825,1.403,1.021,.086,.05));r.pins.push(m);
  }
  const pipe=metal(0xb2b5a3);
  for(const a of [-1,1]){
    const v=part(r.root,pipe,cyl(.059,1,10));r.arms.push(v);
    const bar=part(r.root,red,cyl(.11,1,10));r.arms.push(bar);
  }
}

const y=V(0,1,0);
function strut(obj,start,end){
  const d=end.clone().sub(start);
  obj.visible=d.lengthSq()>.01;
  if(!obj.visible)return;
  obj.position.copy(start).lerp(end,.5); obj.scale.y=d.length();
  obj.quaternion.setFromUnitVectors(y,d.normalize());
}

export class Transfer{
  constructor(G){
    this.G=G;this.u=G.sim.stowed;this.root=grp();G.root.add(this.root);
    this.first=G.ep===1;
    this.arms=[];this.wheels=[];this.clips=[false,false];
    this.start=G.sim.travel;
    if(this.first||G.ep===4)rescueTruck(this);
  }
  break(){
    this.sink=0;
    this.G.body.world.punch(this.start-4.1);
  }
  anchor(x=0,y=0,z=0){return this.G.mech.pod.localToWorld(V(x,y,z));}
  truck(x=0,y=0,z=0){return this.platform.localToWorld(V(x,y,z));}
  frame(dt){
    if(!this.platform)return;
    const G=this.G,s=G.sim,m=G.mech;
    this.u=s.stowed;
    const t=G.now,truck=this.platform,old=this.first,a=this.arms;
    const z=old?-.2:.62;
    if(this.sink!=null)this.sink+=dt;
    const slip=sm(0,.57,this.sink||0);
    const leave=old&&G.episode.depart;
    if(leave)this.fallen=(this.fallen||0)+dt;
    const drop=sm(0,2.4,this.fallen||0);
    const x=old ? -5.39+this.start-s.travel : RIM+8.98-s.travel+sm(2.6,6,this.depart||0)*3.15;
    truck.position.set(x,-.23*slip-drop*5,z);
    truck.rotation.z=old?-.152*slip-drop*.47:0;
    truck.rotation.y=old?Math.PI:0;
    truck.updateMatrixWorld(true);
    this.amber.color.setRGB(Math.sin(t*9.8)>.08?3.76:.22,.25,.04);
    for(const i of [0,1]){
      if(this.clips[i])this.pins[i].color.setRGB(.09,2.85,1.51);
      else this.pins[i].color.setRGB(1.71,.22,.012);
    }
    if(G.episode.rackFire&&this.root.visible&&Math.random()<dt*14){
      G.fx.spark(this.truck(-1.22,.83,.795),4,1.05,[3.0,1.32,.15]);
      G.fx.smoke?.(this.truck(-1.25,.87,.74),1,.47);
    }
    const k=clamp(this.u);
    // 顶升、横移、放下。先高过驾驶室再换重心，保持十二盏灯的空间连续。
    const C=this.truck(0,1.992,0),H=m.body.localToWorld(m.podHome.clone());
    const travel=sm(.17,.81,k);
    const at=C.clone().lerp(H,travel);
    at.y=lerp(C.y,4.42,sm(0,.38,k))+(H.y-4.42)*sm(.64,1,k);
    if(k<1){
      m.pod.position.copy(m.body.worldToLocal(at));
      m.pod.rotation.z=truck.rotation.z*(1-travel)-.057*Math.sin(k*Math.PI);
    } else m.pod.rotation.z=0;
    m.pod.updateMatrixWorld(true);
    const active=(old&&!leave&&s.steps===0)||(G.ep===4&&s.ashore&&k>.02);
    for(let i=0;i<2;i++){
      const d=i?1:-1;
      const origin=m.body.localToWorld(V(old?-1.36:1.27,2.887,.81*d));
      const anchor=this.anchor(old?.81:-.81,-.52,.704*d);
      const ext=origin.clone().lerp(anchor,active?(old?sm(-.25,.09,k):sm(.01,.23,k)):0);
      strut(a[i*2],origin,ext);
      strut(a[i*2+1],origin,origin.clone().lerp(ext,.48));
    }
    this.root.visible=old?drop<1:x<18||s.ashore;
    if(G.ep===4&&(G.state==='win'||this.depart)){
      this.depart=(this.depart||0)+dt;
      this.wheels.forEach(w=>w.rotation.z=-sm(2.6,6,this.depart)*6.4);
    }
  }
  shot(){
    const G=this.G,s=G.sim;
    if(!this.platform||G.state==='lost'||G.state==='menu')return null;
    if(!this.first&&G.pre>0){
      const f=sm(0,.70,1-G.pre/G.pre0);
      const target=V(lerp(7.85,.43,f),lerp(1.63,2.1,f),.05);
      return G.fit({l:0,r:G.w,t:0,b:G.h*.86},target,lerp(14.7,5.25,f),lerp(5.3,2.83,f),V(.16,.18,1));
    }
    const ready=this.first?s.steps===0&&!G.episode.depart:s.ashore;
    if(!ready)return null;
    const wide=G.pre>0||G.hud.calling||G.over;
    const rect=wide?{l:0,r:G.w,t:0,b:G.h*.94}:{l:G.w*.025,r:G.w*.975,t:G.hud.box.solid[1].b,b:G.hud.box.solid[3].t+16};
    const focus=this.first?-1.98:2.58;
    if(G.state==='win'&&G.ep===4){
      const c=sm(0,1.45,this.depart||0);
      return G.fit(rect,V(lerp(2.7,this.platform.position.x, c),2.05,.55),lerp(7.5,4.54,c),lerp(3.1,2.27,c),V(.14,.18,1));
    }
    return G.fit(rect,V(focus,2.17,.1),7.21,3.16,V(this.first?-.065:.125,.129,1));
  }
}

