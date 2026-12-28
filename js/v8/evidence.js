// 赛后把证物举到镜头前看清楚。只摆实物和对白，不计时，不影响名次。
import { THREE, V, clamp, lerp, sm } from '../kit.js';
import { S as A } from './audio.js';
const steel=()=>new THREE.MeshStandardMaterial({color:0x9aa3a6,metalness:.85,roughness:.32});
const purple=()=>new THREE.MeshStandardMaterial({color:0x4a1488,metalness:.35,roughness:.3,emissive:0x0c0218});
const rubber=()=>new THREE.MeshStandardMaterial({color:0x1c1d20,metalness:.1,roughness:.7});
const add=(g,geo,mat,p=[0,0,0],r)=>{const m=new THREE.Mesh(geo,mat);m.position.set(...p);if(r)m.rotation.set(...r);g.add(m);return m;};

// 剪断的点火线口：平齐的铜芯，外皮上一圈紫漆
export function cutEnd(k=1){
  const g=new THREE.Group();
  add(g,new THREE.CylinderGeometry(.034*k,.034*k,.05*k,18),purple(),[0,0,0]);
  add(g,new THREE.CylinderGeometry(.017*k,.017*k,.056*k,14),new THREE.MeshStandardMaterial({color:0xe08a4a,metalness:.9,roughness:.3}),[0,.002*k,0]);
  return g;
}
// 车检台的剪线钳：一边钳口的紫漆磕掉了一小块，露着亮铁
function cutters(){
  const g=new THREE.Group();
  for(const s of [-1,1]){
    const half=new THREE.Group();
    const shape=new THREE.Shape();
    shape.moveTo(0,0);shape.lineTo(.15,.03);shape.lineTo(.13,.22);shape.lineTo(.012,.36);shape.lineTo(0,.36);shape.closePath();
    const geo=new THREE.ExtrudeGeometry(shape,{depth:.07,bevelEnabled:true,bevelSize:.008,bevelThickness:.008,bevelSegments:2});
    add(half,geo,purple(),[0,0,-.035]);
    add(half,new THREE.BoxGeometry(.016,.34,.076),steel(),[.004,.18,0]);
    add(half,new THREE.CylinderGeometry(.03,.036,.62,16),rubber(),[.10,-.33,0],[0,0,.17]);
    if(s>0)add(half,new THREE.CylinderGeometry(.036,.05,.022,6),steel(),[.075,.235,.040],[Math.PI/2,.3,0]); // 缺漆的地方
    half.scale.x=s;half.rotation.z=-s*.12;g.add(half);
  }
  add(g,new THREE.CylinderGeometry(.075,.075,.11,24),steel(),[0,-.01,0],[Math.PI/2,0,0]);
  const wire=new THREE.Group();
  add(wire,new THREE.CylinderGeometry(.033,.033,.42,18),rubber(),[0,-.23,0]);
  wire.add(cutEnd(1));wire.position.set(-.42,.16,.03);wire.rotation.z=-.5;g.add(wire);
  return g;
}
// 油泵挡片：螺丝孔被锉成了长条，槽里留着紫漆
function bracket(){
  const g=new THREE.Group(), s=new THREE.Shape();
  s.moveTo(-.42,-.2);s.lineTo(.42,-.2);s.lineTo(.42,.2);s.lineTo(-.42,.2);s.closePath();
  const slot=(x,y,l,r)=>{const h=new THREE.Path();h.moveTo(x-l,y-r);h.lineTo(x+l,y-r);h.absarc(x+l,y,r,-Math.PI/2,Math.PI/2,false);h.lineTo(x-l,y+r);h.absarc(x-l,y,r,Math.PI/2,Math.PI*1.5,false);return h;};
  s.holes.push(slot(-.12,0,.15,.062),slot(.30,.1,.001,.045));
  add(g,new THREE.ExtrudeGeometry(s,{depth:.045,bevelEnabled:true,bevelSize:.008,bevelThickness:.008,bevelSegments:2,curveSegments:20}),new THREE.MeshStandardMaterial({color:0x7d8b8e,metalness:.35,roughness:.62}),[0,0,-.02]);
  // 槽内壁上的紫漆，和一颗本来大小的螺栓
  const lip=new THREE.Shape();lip.moveTo(-.27,-.092);lip.lineTo(.03,-.092);lip.absarc(.03,0,.092,-Math.PI/2,Math.PI/2,false);lip.lineTo(-.27,.092);lip.absarc(-.27,0,.092,Math.PI/2,Math.PI*1.5,false);
  lip.holes.push(slot(-.12,0,.15,.062));add(g,new THREE.ExtrudeGeometry(lip,{depth:.006,bevelEnabled:false,curveSegments:20}),purple(),[0,0,.036]);
  add(g,new THREE.CylinderGeometry(.058,.058,.10,20).rotateX(Math.PI/2),steel(),[-.225,0,.02]);
  add(g,new THREE.CylinderGeometry(.085,.085,.05,6).rotateX(Math.PI/2),new THREE.MeshStandardMaterial({color:0xe0b45a,metalness:.8,roughness:.3}),[-.225,0,.085]);
  return g;
}
// 开场的油压表和旧车检单，画成一张图给对白用
export function gaugeCard(side){
  const c=document.createElement('canvas');c.width=720;c.height=400;const g=c.getContext('2d');
  g.fillStyle='#141d1f';g.fillRect(0,0,720,400);
  const a0=Math.PI*.8,a1=Math.PI*2.2,A=v=>a0+(a1-a0)*v;
  g.translate(190,215);g.lineWidth=22;
  for(const [a,b,col] of [[0,.3,'#c63d22'],[.3,1,'#4f8f82']]){g.strokeStyle=col;g.beginPath();g.arc(0,0,130,A(a),A(b));g.stroke();}
  const v=side==='left'?.03:.66;
  if(side==='left'){g.strokeStyle='rgba(255,220,140,.35)';g.lineWidth=5;for(const q of [.6,.42,.24]){g.beginPath();g.moveTo(0,0);g.lineTo(112*Math.cos(A(q)),112*Math.sin(A(q)));g.stroke();}}
  g.strokeStyle='#fff4d8';g.lineWidth=9;g.beginPath();g.moveTo(0,0);g.lineTo(118*Math.cos(A(v)),118*Math.sin(A(v)));g.stroke();
  g.fillStyle='#fff4d8';g.beginPath();g.arc(0,0,15,0,7);g.fill();
  g.font='900 34px "PingFang SC",sans-serif';g.textAlign='center';g.fillText('油压',0,88);
  g.fillStyle=side==='left'?'#ff6746':'#77e3cf';g.fillText(side==='left'?'左弯':'右弯',0,142);
  g.setTransform(1,0,0,1,400,40);g.rotate(.035);g.fillStyle='#e9dfc2';g.fillRect(0,0,280,320);
  g.fillStyle='#2a2620';g.textAlign='left';g.font='900 30px "PingFang SC",sans-serif';g.fillText('渡鸦车检  08',22,50);g.fillRect(22,64,236,3);
  g.font='700 27px "PingFang SC",sans-serif';for(const [i,t] of ['车架','油泵','水箱'].entries()){g.fillText(t,24,116+i*62);g.fillRect(22,132+i*62,236,1.5);}
  g.save();g.translate(178,166);g.rotate(-.12);g.strokeStyle=g.fillStyle='#5a1f9e';g.lineWidth=5;g.strokeRect(-62,-30,124,50);g.font='900 36px "PingFang SC",sans-serif';g.textAlign='center';g.fillText('合格',0,9);g.restore();
  return c.toDataURL('image/jpeg',.86);
}
// 大屏。开场父亲那一行被红线划掉，赢了以后重新亮起
export function nameCard(lit){
  const c=document.createElement('canvas');c.width=720;c.height=400;const g=c.getContext('2d');
  g.fillStyle='#070b12';g.fillRect(0,0,720,400);g.strokeStyle='#39434f';g.lineWidth=14;g.strokeRect(7,7,706,386);
  g.textAlign='left';g.font='900 34px "PingFang SC",sans-serif';g.fillStyle='#8fa3b3';g.fillText('三年前的决赛',44,72);
  const row=(y,n,t,col)=>{g.fillStyle=col;g.font='900 62px "PingFang SC",sans-serif';g.fillText(n,44,y);g.font='900 50px "PingFang SC",sans-serif';g.fillText(t,164,y-3);};
  row(190,'08','小野的父亲',lit?'#ffe08a':'#6d747b');row(320,'17','渡鸦车队',lit?'#6d747b':'#ff8b66');
  if(lit){g.fillStyle='#77e3cf';g.fillText('第一',560,187);}
  else{g.fillStyle='#ff8b66';g.fillText('第一',560,317);g.strokeStyle='#ff3b22';g.lineWidth=13;g.beginPath();g.moveTo(30,178);g.lineTo(690,162);g.stroke();}
  for(let y=0;y<400;y+=5){g.fillStyle='rgba(0,0,0,.20)';g.fillRect(0,y,720,2);}
  return c.toDataURL('image/jpeg',.88);
}
// 夹在车窗边的旧封签和车检单
export function paperCard(lock){
  const c=document.createElement('canvas');c.width=720;c.height=400;const g=c.getContext('2d');
  g.fillStyle='#1b272b';g.fillRect(0,0,720,400);
  const sheet=(x,y,w,h,r,f)=>{g.save();g.translate(x,y);g.rotate(r);g.fillStyle='#e6dabb';g.fillRect(-w/2,-h/2,w,h);f();g.restore();};
  g.textAlign='center';
  if(lock){g.save();g.translate(205,300);g.rotate(.05);g.fillStyle='#8d989b';g.fillRect(-140,-68,280,136);g.fillStyle='#523066';g.fillRect(-128,-57,256,114);g.fillStyle='#ffaa31';for(const x of [-108,108])for(const y of [-38,38]){g.beginPath();g.arc(x,y,9,0,7);g.fill();}g.fillStyle='#e8dcff';g.font='900 84px Arial';g.fillText('K',0,30);g.restore();}
  sheet(205,lock?115:205,330,150,-.06,()=>{g.strokeStyle='#5a1f9e';g.lineWidth=9;g.strokeRect(-155,-65,310,130);g.fillStyle='#5a1f9e';g.font='900 46px "PingFang SC",sans-serif';g.fillText('渡鸦车检',-38,17);g.font='900 74px Arial';g.fillText('K',112,27);});
  sheet(530,205,270,320,.05,()=>{g.fillStyle='#2a2620';g.font='900 30px "PingFang SC",sans-serif';g.fillText('车检单  08',0,-112);g.fillRect(-115,-96,230,3);g.font='700 26px "PingFang SC",sans-serif';g.fillText(lock?'背面编号  08-17':'结果  违规',0,-46);g.fillStyle='#5a1f9e';g.font='900 120px Arial';g.fillText('K',0,92);});
  return c.toDataURL('image/jpeg',.88);
}
// 贴了封条的维修区
export function tapeCard(){
  const c=document.createElement('canvas');c.width=720;c.height=400;const g=c.getContext('2d');
  g.fillStyle='#28343a';g.fillRect(0,0,720,400);
  for(let i=0;i<13;i++){g.fillStyle=i%2?'#4a5a61':'#3d4c53';g.fillRect(90,40+i*28,540,26);}
  g.fillStyle='#db5330';g.fillRect(60,0,600,34);g.fillStyle='#fff4d8';g.font='900 27px "PingFang SC",sans-serif';g.textAlign='center';g.fillText('08  维修区',360,27);
  for(const [a,y] of [[.30,-10],[-.30,10]]){g.save();g.translate(360,215+y);g.rotate(a);g.fillStyle='#5a1f9e';g.fillRect(-420,-31,840,62);g.fillStyle='#e8dcff';g.font='900 32px "PingFang SC",sans-serif';for(let i=-2;i<3;i++)g.fillText('渡鸦  封',i*170,12);g.restore();}
  return c.toDataURL('image/jpeg',.86);
}
// 旧封签包着的铜圈。封签揭开，底下刻着一个 K
function sealed(G){
  const g=new THREE.Group(), tex=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;};
  // 和缸里夹出来的是同一只铜圈
  const ring=G.body.p.ring.clone();ring.visible=true;ring.position.set(0,0,0);ring.quaternion.identity();ring.scale.setScalar(1.85);ring.userData.shared=true;g.add(ring);
  const paper=g.paper=new THREE.Group();
  const p=tex(512,220,c=>{c.fillStyle='#e6dabb';c.fillRect(0,0,512,220);c.strokeStyle='#5a1f9e';c.lineWidth=14;c.strokeRect(12,12,488,196);c.fillStyle='#5a1f9e';c.font='900 92px "PingFang SC",sans-serif';c.textAlign='center';c.fillText('渡鸦车检',256,142);c.fillStyle='rgba(60,30,10,.25)';for(let i=0;i<40;i++)c.fillRect(i*37%512,i*71%220,12,5);});
  const sheet=add(paper,new THREE.PlaneGeometry(.74,.36,20,1).translate(.37,0,0),new THREE.MeshStandardMaterial({map:p,color:0x8f8f8f,roughness:.95}));
  const back=new THREE.Mesh(sheet.geometry,new THREE.MeshStandardMaterial({color:0x6f6752,roughness:1,side:THREE.BackSide}));paper.add(back);
  g.peel=v=>{const q=sheet.geometry.attributes.position;for(let i=0;i<q.count;i++){const u=(i%21)/20*.74,e=v*.98*.74,b=Math.max(0,u-(.74-e));q.setX(i,u-b+(b>0?-Math.sin(Math.min(b*7,2.6))*.07-Math.max(0,b-.37)*.8:0));q.setZ(i,b>0?(1-Math.cos(Math.min(b*7,2.6)))*.09:0);}q.needsUpdate=true;sheet.geometry.computeVertexNormals();};
  paper.position.set(-.37,-.13,.075);paper.rotation.z=.05;g.add(paper);
  return g;
}
const SETS={
  3:{make:sealed,size:.95,peel:true,lines:[
    {who:'mate',text:'封签底下刻着个 K，是渡鸦车检台的记号！',mood:'alert'},
    {who:'partner',text:'爸，你把那张单子翻过来。',mood:'alert'}]},
  2:{make:bracket,size:1,lines:[
    {who:'mate',text:'挡片的螺丝孔让人锉长了。一进左弯，它就滑去堵油泵。',mood:'alert'},
    {who:'partner',text:'槽里还是那层紫漆。爸，那年不是你开错了。',mood:'alert'}]},
  1:{make:cutters,lines:[
    {who:'partner',text:'爸，你看，断口这么齐，还沾着紫漆。',mood:'alert'},
    {who:'mate',text:'车检台那把剪线钳，钳口正好缺了一块紫漆。',mood:'alert'}]},
};
export function evidence(G,done){
  const e=SETS[G.raceId];
  if(!e){done();return null;}
  const o=e.make(G);
  // 后面垫一层暗幕，发动机退下去，证物才看得清
  const veil=new THREE.Mesh(new THREE.PlaneGeometry(14,8),new THREE.MeshBasicMaterial({color:0x04080b,transparent:true,opacity:0,depthWrite:false}));
  const lamp=new THREE.PointLight(0xfff0d8,0,6);
  G.body.root.add(veil,o,lamp);
  const show={t:0,
    step(dt){
      this.t+=dt;const a=sm(0,1,clamp(this.t/.8)),D=1.5;
      o.position.copy(G.wld(G.w*.5,G.h*lerp(1.3,.42,a),D));
      o.quaternion.copy(G.cam.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.12,Math.sin(this.t*.9)*.30,.06)));
      o.scale.setScalar(e.size||.72);
      veil.position.copy(G.wld(G.w*.5,G.h*.5,D+1));veil.quaternion.copy(G.cam.quaternion);veil.material.opacity=.80*a;
      lamp.position.copy(G.wld(G.w*.30,G.h*.1,D*.55));lamp.intensity=5*a;
    },
    end(){lamp.removeFromParent();veil.removeFromParent();veil.geometry.dispose();veil.material.dispose();o.removeFromParent();const keep=new Set();o.traverse(q=>{if(q.userData.shared)q.traverse(k=>keep.add(k));});o.traverse(q=>{if(keep.has(q))return;q.geometry?.dispose();q.material?.dispose?.();});}};
  show.step(0);
  const talk=()=>G.hud.call(e.lines,()=>{show.end();done();});
  if(!e.peel){talk();return show;}
  if(G.sealed){o.peel(1);talk();return show;}
  // 没进站就赢了：回场以后亲手揭，不计时
  o.peel(0);let at=null,p=0,end=show.end;
  const pad=document.createElement('div');pad.id='peel';
  pad.style.cssText='position:fixed;inset:0;z-index:60;touch-action:none;display:flex;align-items:flex-end;justify-content:center;padding-bottom:22px;font:900 19px "PingFang SC",sans-serif;color:#fff4d8;text-shadow:0 2px 5px #000';
  pad.textContent='气门上缠着旧封签。按住，往左揭开';
  pad.onpointerdown=q=>{at=q.clientX;try{pad.setPointerCapture(q.pointerId);}catch{}A.grab();};
  pad.onpointermove=q=>{if(at===null)return;const d=(at-q.clientX)/Math.max(150,innerWidth*.26);at=q.clientX;
    p=clamp(p+d);o.peel(p);if(p>=1){pad.remove();G.sealed=true;A.ringOut?.();G.hud.buzz([20,40,30]);talk();}};
  pad.onpointerup=pad.onpointercancel=()=>{at=null;};
  show.end=()=>{pad.remove();end();};document.body.append(pad);
  return show;
}
