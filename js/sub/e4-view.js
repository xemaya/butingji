// 舱里是两只密封胶囊。灯号、黑掉的舱和舱壁上震动的连接件，关掉声音也能看清。
import { THREE as T, V, TAU, clamp, damp, sm, mg, at, cyl, box } from '../kit.js';
import { G, P, COMPS } from './game.js';
import { CREW } from './sim.js';
import { Pod, seats } from './people.js';
import { Bed } from './stone.js';
import { sign } from './story.js';
import { LIMIT, GRACE } from './e4-rise.js';

// 港口的引导缆。每过一截会看见一道包箍、一只反光浮灯，让升降和停桨有参照。
function leadLine(root){
  const line=new T.Group(), parts=[],straps=[],lamp=[];
  for(let j=-2;j<=2;j++){
    const v=j*7;
    parts.push(at(cyl(.047,7.01,6),0,v,0),at(cyl(.116,.71,10),0,v+1.45,0));
    straps.push(...[-.28,.28].map(d=>at(cyl(.132,.093,10),0,v+1.45+d,0)));
    if(j%2===0)lamp.push(at(cyl(.123,.152,10),0,v+1.45,0));
    parts.push(at(box(.16,.35,.11,.025),-.05,v-2.2,0));
  }
  const add=(shapes,material)=>line.add(new T.Mesh(mg(shapes),material));
  add(parts,new T.MeshStandardMaterial({color:0x1a3339,metalness:.54,roughness:.56}));
  add(straps,new T.MeshStandardMaterial({color:0x6b8479,roughness:.53,metalness:.5}));
  add(lamp,new T.MeshBasicMaterial({color:new T.Color(1.02,.48,.16)}));
  root.add(line);line.rotation.z=.043;
  return line;
}
const GOLD='#ffdf82',MINT='#83efcf',DANGER='#ff7156';
export class Evidence {
  constructor(ship){
    this.e=ship;
    const cradle=seats(ship.root);
    this.pods=[0,1].map(i=>{
      const p=new Pod(i);p.o.position.copy(P(CREW,i?-.665:.57,-.44,.24));
      p.size(1.07);p.u.uC.value=CREW;p.u.uOut.value=0;cradle[i].value=1;
      ship.root.add(p.o);return p;
    });
    this.floor=new T.Group();ship.root.add(this.floor);
    this.bed=new Bed(this.floor,{y:-3.52,z:-3.9,amp:.78,n:13,tone:[.86,1.03,1.15]});
    this.bed.step(0);this.line=leadLine(ship.root);
    this.cameras=ship.sky.bulb.map(b=>b.parent.children[b.parent.children.indexOf(b)+1]);
    this.fog=0;
  }
  podPoint(i){return this.pods[i].o.position.clone().add(V(.05,.36,.10));}
  step(gd,dt){
    const e=this.e,u=e.up,f=e.task;
    const fall=u?Math.max(0,u.start-u.h):0;
    this.floor.position.y=-Math.min(12,fall*.21);
    this.floor.visible=fall<49;
    const cable=this.line;
    cable.visible=!e.out && (!u||u.h>30);
    cable.position.set(-9.12+.18*Math.sin(.73*G.now),6-fall*.27%14,-4.2);
    const cloudy=e.mist&&!e.mist.done?1-e.mist.p:0;
    this.fog=damp(this.fog,cloudy,6,dt);
    for(let i=0;i<2;i++){
      const p=this.pods[i], fading=!i&&e.mist&&!e.can?.done;
      p.step(dt,{safe:!fading,bad:fading?.75:0,red:fading?.36:0,joy:e.raised?1:0,tap:e.tap});
      if(fading)p.u.uLc.value.multiplyScalar(.15+.16*Math.abs(Math.sin(G.now*4)));
    }
    if(f?.node&&e.unlit(f.k)&&!f.done&&G.cur!==f){
      // 灯被拔掉的舱里，接头改靠真实振动和反射光定位。
      f.node.rotation.z=Math.sin(G.now*43)*.077;
      f.node.position.y+=.019*Math.sin(G.now*52);
      f.lamp?.color.setRGB(.003,.005,.006);
      f.surface?.emissive.multiplyScalar(.23);
      if(Math.random()<gd*14)G.fx.spark(f.pos.clone().add(V(.18,-.12,.01)),2,.68,[.44,.66,1.12]);
    }
    if(e.out){
      for(let i=0;i<this.cameras.length;i++){
        const cam=this.cameras[i];
        cam.rotation.y=damp(cam.rotation.y,e.raised?-.95:.22,7,dt);
        cam.rotation.z=e.raised?.12+.02*Math.sin(i+G.now):-.07;
      }
    }
  }
  paint(p){
    const e=this.e,u=e.up,g=p.g;
    if(e.out){
      if(e.bye){
        g.save();
        g.textAlign='center';g.textBaseline='middle';g.font='bold 16px "PingFang SC",sans-serif';
        const x=G.w*.5,y=G.h-27;
        const text=e.out<1.19?'“搜救结束，事故中……”':'“无人生还——”';
        const w=g.measureText(text).width+28;
        g.fillStyle='#071321dc';g.beginPath();g.roundRect(x-w*.5,y-15,w,30,7);g.fill();
        g.fillStyle='#fff2d8';g.fillText(text,x,y);g.restore();
      }
      return;
    }
    if(G.rv)return;
    if(this.fog>.02){
      const c=G.scr(P(CREW,-.17,.1,.53));
      g.save();g.beginPath();g.arc(c.x,c.y,c.k*1.43,0,TAU);g.clip();
      for(let i=0;i<7;i++){
        const a=G.now*.55+i,x=c.x+c.k*.78*Math.sin(a),y=c.y+c.k*.69*Math.cos(2*a),r=c.k*1.19;
        const m=g.createRadialGradient(x,y,0,x,y,r);
        m.addColorStop(0,'rgba(226,247,240,.62)');m.addColorStop(1,'rgba(189,217,222,0)');
        g.globalAlpha=this.fog*(G.near>.5?.51:.9);g.fillStyle=m;g.fillRect(x-r,y-r,2*r,2*r);
      }
      g.restore();
    }
    if(G.cur||G.near>.3)return;
    if(e.choice&&!e.choice.chosen) {
      for(const {f,tag} of e.choice.items){
        const v=G.scr(f.a());
        const dx=v.x>G.scr(V(-1.55,0,.6)).x?1:-1;
        const low=e.choice.kind==='weight';
        const y=low?Math.min(v.y-45,G.h*.40):clamp(v.y-18,69,G.hud.box.solid[3].t-18);
        const x=v.x+dx*(low?52:67);
        const col=dx===1?MINT:GOLD;
        g.beginPath();g.moveTo(x,y);g.lineTo(v.x+dx*17,v.y-(low?18:7));p.ink(2,col,.92);
        sign(p,tag,x,y,col);
      }
    }
    if(!u)return;
    const f=e.task;
    if(e.darkJoint(f)){
      // 反光只落在松动的螺丝头上，错过第一道闪光也能靠余下的震动辨认。
      const at=G.scr(f.a()),t=G.now;
      for(const d of [-1,1]){
        const x=at.x+d*(9+Math.sin(t*43)*1.7),y=at.y+Math.cos(t*32+d)*1.5;
        const grad=g.createRadialGradient(x,y,.3,x,y,9);
        g.save();grad.addColorStop(0,'#cefbff');grad.addColorStop(1,'rgba(110,199,244,0)');
        g.globalAlpha=.5+.45*Math.cos(t*13+d*1.2);g.fillStyle=grad;
        g.fillRect(x-9,y-9,18,18);g.restore();
      }
    }
    for(let k=0;k<5;k++){
      const c=COMPS[k],q=G.scr(P(k,0,0,.5)),base=c.r*q.k,v=u.gas[k],dark=e.darkWing===k;
      if(dark){
        g.save();g.fillStyle='rgba(2,8,16,.47)';g.beginPath();g.arc(q.x,q.y,base*.92,0,TAU);g.fill();g.restore();
      }
      if(v<.085)continue;
      const r=base*(1+v*.048)+v*.91*Math.sin(G.now*17);
      const col=v>=LIMIT?DANGER:v>.55?'#ffac58':GOLD;
      p.arc(q.x,q.y,r);p.ink(6,'#18242a',.85);
      p.arc(q.x,q.y,r,-TAU/4,-TAU/4+TAU*v);p.ink(4+v*2,col);
      const limit=TAU*(LIMIT-.25);
      g.beginPath();g.moveTo(q.x+Math.cos(limit)*(r-4),q.y+Math.sin(limit)*(r-4));
      g.lineTo(q.x+Math.cos(limit)*(r+5),q.y+Math.sin(limit)*(r+5));p.ink(2,'#fffddd');
      if(e.drive.alarm[k])sign(p,Math.max(1,Math.ceil(GRACE-e.drive.alarm[k]))+' 秒',q.x,q.y+base*.48,DANGER,'#38140c');
    }
  }
  lens(g){
    const gold='#f7d77e',light='#bedee6';
    g.save();g.fillStyle='#061923de';g.beginPath();g.roundRect(0,0,160,72,8);g.fill();
    g.translate(80,36);g.strokeStyle=light;g.lineWidth=2;
    for(const a of [-1,1])for(const b of [-1,1]){
      g.beginPath();g.moveTo(a*50,b*13);g.lineTo(a*50,b*24);g.lineTo(a*35,b*24);g.stroke();
    }
    g.strokeStyle=gold;g.lineWidth=2;g.beginPath();g.moveTo(0,12);g.lineTo(0,-16);g.moveTo(-5,-10);g.lineTo(0,-16);g.lineTo(5,-10);g.stroke();
    g.fillStyle='#ff912d';g.fillRect(-13,6-this.e.present*16,26,14);
    g.fillStyle='#abe06b';g.fillRect(-6,9-this.e.present*16,12,7);g.restore();
  }
  cells(g,x,y,width){
    const charge=this.e.power_;
    for(let j=0;j<4;j++){
      g.fillStyle='#374348';g.fillRect(x+j*(width+2),y,width,6);
      g.fillStyle=charge<.2?DANGER:charge<.45?GOLD:MINT;
      g.fillRect(x+j*(width+2),y,width*clamp(charge*4-j),6);
    }
  }
}
