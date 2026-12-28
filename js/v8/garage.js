// 维修区在赛道远侧，与真实停车点一同接近和离开。建筑只在第四场附近显示。
import { THREE, cyl, at, mg, grp, cvTex } from '../kit.js';

function sign() {
  const c = document.createElement('canvas');
  c.width=1024; c.height=256;
  const g = c.getContext('2d');
  g.fillStyle='#10191f';g.fillRect(0,0,1024,256);
  g.fillStyle='#db5330';g.fillRect(0,0,260,256);
  g.font='italic 1000 208px Arial';g.fillStyle='#fff4d8';g.fillText('08',8,202);
  g.font='italic 900 110px Arial';g.fillText('PIT  CREW',298,148);
  for(let i=0;i<24;i++){
    g.fillStyle=i<3?'#eb6d43':'#ffdb92';
    const x=305+i*26;
    g.beginPath();g.moveTo(x,210);g.lineTo(x+13,182);g.lineTo(x+28,182);g.lineTo(x+15,210);g.fill();
  }
  return cvTex(c,1,true);
}
const rect=(w,h,d,x,y,z)=>at(new THREE.BoxGeometry(w,h,d),x,y,z);
const panel=(shapes,mat)=>new THREE.Mesh(mg(shapes),mat);
export function garage(scene, floor) {
  const steel=[],black=[],orange=[],light=[];
  for(let i=-1;i<=1;i++){
    const x=i*18;
    black.push(rect(18,11,.4,x,5.5,-11.6));
    for(let j=0;j<17;j++)steel.push(rect(16,.375,.10,x,.5+j*.408,-11.33));
    for(let j=0;j<4;j++) {
      const a=x-7+j*4.4;
      black.push(rect(3.6,1.04,.3,a,4.9,-11.15));
      light.push(rect(3.1,.11,.30,a,5.1,-10.93));
    }
    for(const side of [-1,1]){
      steel.push(rect(.4,10,1.4,x+side*8.6,5,-10.9));
      orange.push(rect(.44,2.2,1.46,x+side*8.6,1.2,-10.9));
      light.push(rect(.115,6,.15,x+side*8.6,5.6,-10.18));
      for (let j=0;j<3;j++) black.push(at(cyl(1.1,.86,24),x+side*5.5,.43+j*.9,-9.5));
    }
    orange.push(rect(16,.23,.44,x,3.2,-11.18));
    steel.push(rect(18,.46,5.7,x,9.6,-9.2));
    light.push(rect(16,.125,.42,x,7.84,-10.1));
    for(const z of [-8.1,-7.2])light.push(rect(15,.09,.26,x,9.32,z));
    black.push(rect(7.15,1.8,.23,x,5.5,-10.72));
  }
  for(let j=0;j<4;j++)orange.push(rect(.19,.014,5.6,-14+j*6,.021,-5.5));
  for(let j=0;j<10;j++)steel.push(rect(.46,.01,.8,-9.2+j*.9,.01,5));
  const plate=new THREE.Mesh(new THREE.PlaneGeometry(7.0,1.72),new THREE.MeshBasicMaterial({map:sign()}));
  plate.position.set(0,5.5,-10.56);
  const group=grp(
    panel(steel,new THREE.MeshStandardMaterial({color:0x495963,metalness:.48,roughness:.49})),
    panel(black,new THREE.MeshStandardMaterial({color:0x11161a,roughness:.6})),
    panel(orange,new THREE.MeshBasicMaterial({color:0xd75025})),
    panel(light,new THREE.MeshBasicMaterial({color:new THREE.Color(2.2,2.8,3.1)})),plate);
  // 接驳车的轮轨、绞盘和重型拖钩随引擎一同向前，固定车库留在起点。
  const frame=[],straps=[],lightBar=[];
  for(const side of [-1,1]) {
    const z=side*3.75;
    frame.push(rect(16,.25,.62,-.25,.14,z),rect(.32,.8,.58,-7.2,.6,z));
    for(let i=0;i<17;i++)straps.push(at(new THREE.BoxGeometry(.35,.15,.68),-7+i*.84,.26,z,0,-.45,0));
    const a=new THREE.Vector3(-7.2,.9,z),end=new THREE.Vector3(-12.5,1.32,-.18*side);
    const dir=end.clone().sub(a), rod=cyl(.09,dir.length(),12);
    rod.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize()));
    rod.translate(...a.lerp(end,.5).toArray());frame.push(rod);
    straps.push(rect(.66,.36,.78,-7.2,1,z));
  }
  frame.push(rect(3,1.68,7.2,-13,.97,0),rect(1.7,1.55,5.6,-13.35,2.53,0),
    rect(4,.23,7.4,-12.7,1.93,0),rect(2,.18,5.95,-13.35,3.37,0));
  straps.push(rect(3.25,.48,7.38,-13,1.38,0),rect(.22,.21,5,-11.4,2.18,0));
  lightBar.push(rect(1,.32,4.9,-13.32,3.66,0),rect(.18,.18,3.2,-11.38,1.2,0));
  const amber=new THREE.MeshBasicMaterial({color:0xffa72b});
  const truck=grp(panel(frame,new THREE.MeshStandardMaterial({color:0x334354,metalness:.52,roughness:.42})),
    panel(straps,new THREE.MeshStandardMaterial({color:0xee8a23,metalness:.16,roughness:.5})),panel(lightBar,amber));
  group.visible=truck.visible=false;scene.add(group,truck);
  return (s,preview)=>{
    const show=s.stopped||s.release && s.t-s.release.t<1.15;
    // 开场和接驳区里，拖车亮着黄灯在远侧的便道上跟着跑
    const side=!!s.race.pit && !show && !preview && (s.zone || s.t<4 || s.tease);
    truck.visible=!preview && !!s.race.pit && (!!show || side);
    if (truck.visible) {
      const exit=s.release ? (s.t-s.release.t)/1.15 : 0;
      truck.position.set(-exit*exit*36,floor-.04,0);
      if(side){const k=s.tease?1:s.t<4?Math.max(0,s.t-1.6)*9:Math.max(0,1-(s.s-1650)/70)*26+Math.max(0,(s.s-2560)/80)*30;truck.position.set(7-k,floor-.04,s.tease?-9:s.hook?-9.9:-12.8);}
      else if(s.stopped && s.t-s.towIn.t<.55){const q=1-(s.t-s.towIn.t)/.55;truck.position.set(-q*q*22,floor-.04,0);}
      amber.color.setRGB(1+1.3*(.5+.5*Math.sin(s.t*12)),.47,.04);
    }
    const point=s.pitAt;
    const offset=preview ? 0 : s.distance-point;
    group.visible=preview || !!s.race.pit && Math.abs(offset)<130;
    if(group.visible)group.position.set(-10+offset*.37,floor,0);
  };
}
