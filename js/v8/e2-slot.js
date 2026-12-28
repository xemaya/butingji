// 泵盖上的紫色验讫漆和锉痕是同一种漆。补长孔时焊料跟着进度填满槽，留下原来的圆孔装销。
import {THREE as T,V,clamp} from '../kit.js';

function attach(parent,geo,color,x,y,z){
  const m=new T.Mesh(geo,new T.MeshStandardMaterial({color,metalness:.51,roughness:.35}));
  m.position.set(x,y,z);parent.add(m);return m;
}
const disc=(r,h,n=32)=>new T.CylinderGeometry(r,r,h,n).rotateX(Math.PI/2);
export function seal(f){
  const born=f.born.bind(f);
  f.born=()=>{
    born();
    const lid=f.moving;
    attach(lid,disc(.138,.026),0x591a75,0,0,-.008);
    attach(lid,new T.TorusGeometry(.118,.009,7,36),0xdf98ff,0,0,.008);
    const mark=attach(lid,new T.BoxGeometry(.078,.022,.01),0xf1dba7,-.049,-.021,.012);
    mark.rotation.z=-.89;
    const end=attach(lid,new T.BoxGeometry(.138,.022,.01),0xf1dba7,.023,.001,.012);
    end.rotation.z=.93;
  };
}
export function filedSlot(f){
  const born=f.born.bind(f);
  // 顺着真实的长孔补焊，保留右端圆孔。锉口到原圆孔约有四颗螺栓宽。
  f.trace=[[-.31,-.027],[-.26,.031],[-.19,-.025],[-.136,.031],[-.068,-.023]].map(([x,y])=>[x,y,.012]);
  f.cutline(f.trace.map(a=>f.pos.clone().add(V(...a))),.009);
  f.aimSpec={...f.aimSpec,r:.48,p:.077,s:.22};
  f.born=()=>{
    born();
    const g=f.node,a=new T.Shape();
    a.moveTo(-.385,-.13);a.lineTo(.15,-.13);a.lineTo(.216,-.059);
    a.lineTo(.216,.059);a.lineTo(.15,.13);a.lineTo(-.385,.13);a.closePath();
    const m=new T.Path();
    m.moveTo(-.28,.054);m.lineTo(0,.054);
    m.absarc(0,0,.054,Math.PI/2,-Math.PI/2,true);
    m.lineTo(-.28,-.054);m.absarc(-.28,0,.054,-Math.PI/2,Math.PI/2,true);m.closePath();
    a.holes.push(m);
    attach(g,new T.ExtrudeGeometry(a,{depth:.037,bevelSize:.005,bevelThickness:.003,bevelSegments:2}),0xc36626,0,0,-.04);
    attach(g,new T.BoxGeometry(.41,.13,.01),0x170c09,-.13,0,-.049);
    for(let i=0;i<8;i++){
      const b=attach(g,new T.BoxGeometry(.006,.044,.004),i%3===0?0x8d199d:0xf5b880,-.25+.021*i,.075,.006);
      b.rotation.z=.33;
    }
    attach(g,new T.TorusGeometry(.041,.008,7,22),0x952da6,.137,.047,.009);
    f.bead=attach(g,new T.BoxGeometry(.284,.111,.025),0x9b9792,-.337,0,-.009);
    f.pin=attach(g,disc(.077,.046,6),0xc7984b,0,0,.025);
    attach(f.pin,disc(.039,.016,12),0xddd9cc,0,0,.028);
    attach(f.pin,new T.BoxGeometry(.057,.014,.013),0x352d29,0,0,.036);
    f.scuff();
  };
  f.part=()=>f.pin;
  f.scuff=()=>{
    f.moving.visible=false;
    const done=f.st>0,p=done?1:clamp(f.p);
    f.bead.scale.x=Math.max(.001,p);
    f.bead.position.x=-.337+.142*p;
    f.bead.material.emissive.setRGB(done?.06:.64*p,.08*p,0);
    f.pin.visible=done;
    f.pin.position.z=.025+.045*(1-f.p);
  };
}
