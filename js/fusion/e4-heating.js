// 机房下面的八根供热支管。上电时灯先亮，水走通以后叶轮才转。
import {THREE as T, V, TAU, grp, mesh, mg, cyl, at, box, tube, clamp} from '../kit.js';
import {LOT} from './layout.js';

const order=[LOT.SOUTH2,LOT.SOUTH,LOT.NORTH2,LOT.EAST2,LOT.EAST,LOT.WEST2,LOT.WEST,LOT.NORTH];
const dark=c=>new T.MeshStandardMaterial({color:c,metalness:.46,roughness:.42});
const lamp=c=>new T.MeshBasicMaterial({color:c});
const row=(n,f)=>Array.from({length:n},(_,i)=>f(i));

export function buildHeat(root){
  const holder=grp();
  root.add(holder);
  const copper=dark(0xbf6a34),base=dark(0x1e3038),rim=dark(0xb6bbbc),rubber=dark(0x10202a);
  const shroud=[],rings=[],pipes=[],plate=[],jack=[];
  const bank=order.map((i,n)=>{
    const a=-TAU/8*(n-1.5),x=3.91*Math.cos(a),z=3.91*Math.sin(a);
    const hub=grp();holder.add(hub);
    hub.position.set(x,.74,z);hub.rotation.y=Math.atan2(-x*.21,1-z*.1);
    const angle=hub.rotation.y;
    const geo=g=>at(g,x,.74,z,0,angle);
    shroud.push(geo(box(.641,.558,.294)));
    rings.push(geo(new T.TorusGeometry(.201,.028,6,22).translate(0,0,.172)));
    plate.push(geo(at(cyl(.188,.067,20),0,0,.131,TAU/4)));
    for(const side of [-1,1]){
      jack.push(geo(at(cyl(.029,.065,6),side*.263,.193,.159,TAU/4)));
      pipes.push(geo(tube([[.16*side,-.15,0],[.196*side,-.311,0],[.27*side,-.42,-.13],[.3*side,-.61,-.19]],.034,11,7)));
    }
    const rotor=mesh(mg(row(6,k=>at(box(.122,.061,.025,.009),.097,0,.187,0,0,.26).rotateZ(k*TAU/6))),
      new T.MeshStandardMaterial({color:0xa2b8bc}),false);
    const face=mesh(at(cyl(.067,.073,10),0,0,.197,TAU/4),lamp(0x182832),false);
    hub.add(rotor,face);
    return {i,rotor,face};
  });
  for(const [m,l] of [[base,shroud],[copper,pipes],[rubber,plate],[rim,[...jack,...rings]]])holder.add(mesh(mg(l),m,false));
  return function(e,dt){
    for(const {i,rotor,face} of bank){
      const power=e.s.show[i]>.94,warm=e.s.heating[i];
      rotor.rotation.z-=dt*warm*5.6;
      if(warm)face.material.color.setRGB(1.96,.72,.12);
      else if(power)face.material.color.setRGB(.11,1.05,1.4);else face.material.color.setRGB(.04,.068,.08);
      rotor.material.emissive.setRGB(warm*.50,warm*.13,.03);
    }
  };
}

export function heating(e){
  // 列车和医院优先恢复。最后两台泵的闭锁由游戏内真实的接线、放气和启动触发。
  let n=0;
  for(const o of e.s.lots){
    const connected=o.on && (o.d!=='N'||o.name!=='老城'||!e.rv);
    const t=connected && (o.id===LOT.NORTH ? e.lastPump :
      o.id===LOT.WEST ? e.bridge : e.hooked[o.d]);
    e.s.heating[o.id]=t?1:0;
    if(t)n++;
  }
  e.hot=n;
}

export function ribbon(e,p){
  if(e.G.cur||e.channel||e.G.hud.calling||e.G.ct<.72)return;
  const g=p.g,G=e.G;
  if(e.pair){
    g.save();g.textAlign='center';g.textBaseline='middle';
    g.font='900 12px "Noto Sans SC",sans-serif';
    for(const f of e.pair){
      if(f.done||f.dead)continue;
      const q=G.scr(f.a());
      let x=clamp(q.x,89,G.w-94),y=q.y+34;
      if(y>G.hud.box.solid[3].t-12)y=q.y-34;
      const w=g.measureText(f.choice).width+14;
      g.fillStyle='rgba(6,17,25,.94)';g.beginPath();g.roundRect(x-w/2,y-11,w,22,5);g.fill();
      g.fillStyle='#fff1c5';g.fillText(f.choice,x,y);
    }
    g.restore();
  }
}

