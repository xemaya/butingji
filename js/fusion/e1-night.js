// 从厂房玻璃的倒影看见环靠哪一边，沿亮起的线路追到医院里同一盏灯。
import { THREE as T, V, TAU, mg, at, cyl, tube, grp, clamp, sm, damp } from '../kit.js';
import { track, A } from './ep.js';
import { HOSPITAL } from './city.js';
import { Room, OR } from './e1-room.js';
import { R, polar } from './layout.js';
const sky=HOSPITAL.clone().add(V(0,8.8,1.33));
const metal=(color,m=.41)=>new T.MeshStandardMaterial({color,metalness:m,roughness:.38});
const bar=(x,y,z,w,h,d)=>new T.BoxGeometry(w,h,d).translate(x,y,z);
const add=(o,m,...g)=>{const q=new T.Mesh(mg(g),m);o.add(q);return q;};
const lit=(r,g,b)=>new T.MeshBasicMaterial({color:new T.Color(r,g,b)});
function pillar(body,side){
  const frame=grp();frame.position.set(5.64*side,1.03,.35);body.add(frame);
  const steel=metal(0x97aaba),base=metal(0x164655),rust=metal(0x995c37);
  add(frame,base,bar(0,0,-.656,1.16,1.227,.242),bar(0,-.788,-.65,.31,.84,.269),
    bar(0,-1.151,-.65,.878,.186,.697));
  add(frame,steel,...[-1,1].flatMap(k=>[
    bar(k*.56,0,-.418,.047,1.22,.306),bar(0,k*.592,-.466,1.102,.052,.169),
    tube([[.34*k,-.55,-.62],[.382*k,-.92,-.58],[.25*k,-1.04,-.77]],.031,10,6)]));
  const leads=[];
  for(const z of [-.69,-.52,-.35])leads.push(tube([[side*.44,.22,z],[side*.719,.44,z],[side*.82,-.44,z],[side*.72,-1.31,-.96]],.036,14,8));
  add(frame,rust,...leads);
  const m=lit(.9,.24,.11);
  add(frame,m,...[-1,1].map(k=>bar(.24*k,.522,-.369,.314,.052,.047)));
  if(side===1){
    add(frame,steel,...[-1,1].map(k=>at(cyl(.088,.72,17),k*.439,-.06,-.422)),
      at(new T.TorusGeometry(.29,.05,8,18),0,-.09,-.396));
    add(frame,rust,...Array.from({length:10},(_,j)=>bar(0,-.33+j*.053,-.44,.66,.028,.031)));
  }else{
    add(frame,steel,...[-1,1].map(k=>bar(.145*k,-.07,-.403,.093,.718,.075)));
    add(frame,rust,bar(0,-.31,-.335,.572,.156,.181));
  }
  return m;
}
function glass(root){
  const film=new T.MeshBasicMaterial({color:0x99cdff,transparent:true,opacity:.16,depthWrite:false,blending:T.AdditiveBlending});
  const ring=add(root,film,new T.TorusGeometry(1,.013,6,106));
  ring.scale.set(3.21,.48,.83);ring.rotation.z=-.07;
  return ring;
}
function font(g,t,x,y,c,size=11){
  g.font='800 '+size+'px "Noto Sans SC",sans-serif';
  g.fillStyle=c;g.textAlign='center';g.textBaseline='middle';g.fillText(t,x,y);
}
export class Theatre{
  constructor(e){
    this.e=e;
    this.room=new Room(e);
    this.plant=grp();e.root.add(this.plant);this.plant.visible=false;
    this.bus=pillar(this.plant,-1);this.pump=pillar(this.plant,1);
    this.echo=glass(this.plant);
    const wall=grp();this.plant.add(wall);this.hot=wall;
    this.red=new T.MeshBasicMaterial({color:0xff5320,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
    add(wall,this.red,...Array.from({length:9},(_,i)=>at(new T.BoxGeometry(.043,.74,.152),3.84,0,(i-4)*.173)));
    const room=OR.clone().add(V(0,.16,.57));
    this.film=track([
      [0,V(0,6.2,12.6),V(0,.1,-.2)],
      [1.13,V(.4,3.17,3.1),V(.18,-.1,-11)],
      [1.8,V(.62,1.45,-6.3),V(.3,-.6,-20)],
      [2.28,V(.94,.7,-13.86),V(.73,-6.31,-30)],
      [2.91,V(2.58,1.73,-24.87),sky],
      [3.45,V(8.8,.68,-34.21),sky],
      [4.0,V(11.68,-3.16,-36.27),sky.clone().lerp(room,.37)],
      [4.89,V(12.39,-8.32,-37.55),room],
      [5.65,V(12.53,-8.85,-38.15),room],
      [8.75,V(12.95,-8.76,-38.52),room.clone().add(V(.035,.08,0))]
    ]);
  }
  view(t){
    const G=this.e.G;
    if(this.e.inside)return {at:OR.clone().add(V(0,.10,.56)),n:V(-.09,.046,1),d:5.27,x:G.w*.53,y:G.h*.41};
    return t;
  }
  mini(g,ui){
    const e=this.e,t=e.G.now;
    ui.mini(g);
    g.save();
    const dark='#091721',white='#e7f4fa',pale='#ffe9af',warning='#ff7048';
    g.fillStyle=dark;g.fillRect(61,1,50,64);
    const x=86;
    const k=e.sign?1:.36+.63*sm(.24,.59,Math.sin(t*5.7));
    g.globalAlpha=k;g.fillStyle=warning;g.fillRect(x-9,11,18,6);g.fillRect(x-3,5,6,18);
    g.globalAlpha=1;
    const blink=e.delivery?1:.14+.86*sm(.22,.66,Math.sin(t*5.3));
    for(let i=0;i<3;i++){
      g.fillStyle='#334955';g.fillRect(68+i*13,28,10,8);
      g.globalAlpha=blink*(e.sign||i===1?1:.41);g.fillStyle=pale;g.fillRect(68+i*13,28,10,8);
      g.globalAlpha=1;
    }
    font(g,e.critical?'快稳环':e.s.heat>.68?'快送电':'手术灯',x,51,e.critical?warning:white,12);
    if(e.camera&&!e.monitorOn){
      g.fillStyle='#0c1920fb';g.fillRect(1,2,60,62);
      font(g,e.camera.done?'接回线':'探头断了',32,32,warning);
    }
    g.restore();
  }
  step(dt){
    const e=this.e,G=e.G,s=e.s;
    if(G.state==='menu')return;
    G.city.rk=0;G.city.bird.material.color.setRGB(.02,.004,.001);G.city.tower.uniforms.uK.value=0;
    const k=e.sign?1:.06+.88*sm(.21,.65,Math.sin(G.now*5.8));
    G.city.cross.material.color.setRGB(3.6*k,.34*k,.27*k);
    this.room.step(e);
    this.plant.visible=!G.hud.calling&&(G.state==='play'||G.state==='win'&&G.ot<1.72);
    if(!this.plant.visible)return;
    this.bus.color.setRGB(e.sign?.035:1.8,e.sign?1.38:.09,.27);
    this.pump.color.setRGB(e.pump?.041:.95,e.pump?1.5:.29,.22);
    const v=s.tightest(),near=sm(4.1,1.85,v.gap);
    this.hot.rotation.y=e.redWall?0:v.a;
    this.hot.visible=e.redWall||near>.01;
    this.red.opacity=(.58+.2*Math.sin(12*G.now))*Math.max(e.redWall?.84:0,near);
    this.echo.position.set(.36*s.lean.x+.11*(20-s.gap)*Math.cos(v.a),1.61,-7.44);
    this.echo.material.opacity=.061+near*.18;
    const f=e.active;
    if(!G.paused&&f&&!f.done&&Math.random()<14*dt&&/跳火|烧焦|保险丝|开关打火|线圈接头/.test(f.label))G.fx.spark(f.hole(),2,1.66,[1.4,2.47,5.2]);
  }
  draw(p){
    const e=this.e,G=e.G,g=p.g;
    if(e.fog>.01){
      const at=G.scr(V(-1.52,.37,-.39)),r=clamp(at.k*1.75,47,G.h*.42);
      g.save();
      for(let i=0;i<10;i++){
        const t=i*2.4+G.now*.54;
        const x=at.x+Math.sin(t*.68+i)*r*1.54,y=at.y+r*(Math.cos(t)*.42-i*.05);
        const v=g.createRadialGradient(x,y,.2,x,y,r);
        v.addColorStop(0,'#effdff');v.addColorStop(1,'rgba(220,240,255,0)');
        g.globalAlpha=e.fog*(G.cur?.12:.38);g.fillStyle=v;g.fillRect(x-r,y-r,2*r,2*r);
      }
      g.restore();
    }
  }
  after(t){if(t>4.96&&!this.lit){this.lit=true;A.light(4);}}
}
