// 维修区在赛道远侧，与真实停车点一同接近和离开。建筑只在第四场附近显示。
import { THREE, cyl, at, mg, grp, cvTex } from '../kit.js';

function sign() {
  const c = document.createElement('canvas');
  c.width=1024; c.height=256;
  const g = c.getContext('2d');
  g.fillStyle='#10191f';g.fillRect(0,0,1024,256);
  g.fillStyle='#db5330';g.fillRect(0,0,260,256);
  g.font='italic 1000 208px Arial';g.fillStyle='#fff4d8';g.fillText('08',8,202);
  g.font='italic 900 110px Arial';g.fillText('PIT  LANE',298,148);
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
  group.visible=false;scene.add(group);
  return (s,preview)=>{
    const point=s.pitAt;
    const offset=preview ? 0 : s.distance-point;
    group.visible=preview || !!s.race.pit && Math.abs(offset)<130;
    if(group.visible)group.position.set(-10+offset*.37,floor,0);
  };
}
