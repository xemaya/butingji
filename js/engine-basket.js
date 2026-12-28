// 第四场的两段实景：开头货舱里的药瓶被曲轴一下一下撞着，舷窗外诊所亮起一盏灯；收尾把药箱放进村里的竹篮，回执翻出来，再看钢楔和停航令
import {THREE as T,TAU,clamp,lerp,sm,grp} from './kit.js';
import {Kit,block,disc,palette,paint,ink,decal,aureole,sides,IRON,NICKEL,INK} from './engine-panel.js';
import {medicine,gripper,evidence} from './engine-parcel.js';
import {makeLens} from './engine-grade.js';
import {clean} from './engine-notice.js';
import {medic} from './engine-e4-medic.js';

const rand=s=>()=>((s=s*16807%2147483647)/2147483647);
// 夜里的山坡：雪地、两道山影、一间亮着窗的诊所。lit 诊所的灯亮几成
function slope(g,w,h,o={}){
  const sky=g.createLinearGradient(0,0,0,h*.62);sky.addColorStop(0,'#122236');sky.addColorStop(1,'#4d6a7c');g.fillStyle=sky;g.fillRect(0,0,w,h);const r=rand(77);
  for(const [y,a,c,q] of [[.44,.10,'#35505f',1.3],[.52,.075,'#23394a',4.4]]){g.fillStyle=c;g.beginPath();g.moveTo(0,h);for(let x=0;x<=w;x+=w/90)g.lineTo(x,h*(y-a*Math.abs(Math.sin(x/w*5.1+q))-.03*Math.sin(x/w*17+q*2)-.008*Math.sin(x/w*61)));g.lineTo(w,h);g.fill();}
  const snow=g.createLinearGradient(0,h*.52,0,h);snow.addColorStop(0,'#5d7888');snow.addColorStop(1,'#31485a');g.fillStyle=snow;g.beginPath();g.moveTo(0,h);g.lineTo(0,h*.60);g.quadraticCurveTo(w*.35,h*.50,w*.62,h*.55);g.quadraticCurveTo(w*.85,h*.58,w,h*.53);g.lineTo(w,h);g.fill();
  for(let i=0;i<46;i++){const x=r()*w,y=h*(.545+.05*r()),z=h*(.035+.05*r());g.fillStyle=i%3?'#1d3140':'#2a4350';g.beginPath();g.moveTo(x-z*.32,y);g.lineTo(x,y-z);g.lineTo(x+z*.32,y);g.fill();}
  if(o.house){const [x,y,z]=o.house;g.save();g.translate(x*w,y*h);g.scale(z,z);g.fillStyle='#2b3238';g.fillRect(-60,-46,120,50);g.fillStyle='#dfeaf0';g.beginPath();g.moveTo(-74,-44);g.lineTo(0,-84);g.lineTo(74,-44);g.lineTo(60,-40);g.lineTo(0,-70);g.lineTo(-60,-40);g.fill();g.fillStyle=o.dark?'#10181c':'#ffcf7a';g.fillRect(-42,-32,26,22);g.fillRect(12,-32,26,36);if(!o.dark){g.fillStyle='#8c5a2a';g.fillRect(-30,-32,2,22);g.fillRect(-42,-22,26,2);}g.restore();}
}

// 开头。曲轴一圈撞一下，瓶子跟着跳。beat 几秒一下
export const BEAT=.72;
export function makeRattle(){
  const m=palette(),scene=new T.Scene(),cam=new T.PerspectiveCamera(33,1,5,4000),wall=new Kit(m),tray=new Kit(m);scene.background=new T.Color(0x0c1417);
  wall.put(0x26353a,block(1500,760,20),0,0,-150);for(let i=-9;i<=9;i++){if(Math.abs(i*84+94)<100)continue;wall.put(0x4d5a50,block(13,700,30,3),i*84,0,-128);for(let j=-4;j<=4;j++)wall.bolt(i*84,j*66,-111,1.1);}
  for(const k of sides)wall.put(0x3d4940,block(1500,16,40,3),0,k*176,-122);
  // 舷窗开在左上，窗框一圈铆钉
  const port=new T.Group();port.position.set(-94,58,-134);const ring=new Kit(m);ring.put(0x6d7a69,new T.TorusGeometry(74,10,10,48),0,0,6,'metal');ring.put(0x2b363a,new T.TorusGeometry(86,6,8,48),0,0,0);for(let i=0;i<12;i++)ring.bolt(Math.cos(i*TAU/12)*74,Math.sin(i*TAU/12)*74,15,1.1);port.add(ring.done());
  const view=dark=>{const o=new T.Mesh(new T.CircleGeometry(74,48),new T.MeshBasicMaterial({map:paint(512,512,(g,w,h)=>slope(g,w,h,{house:[.52,.66,.95],dark})),transparent:!dark,opacity:dark?1:0}));o.position.z=dark?0:.6;port.add(o);return o;};view(true);const lit=view(false),lamp=aureole(port,-4,-20,4,150,110,0xffb457);
  // 药箱敞着，两排玻璃瓶
  tray.put(0x16202a,block(1500,26,220,5),0,-86,0);tray.put(0x5a666c,block(1490,6,214,3),0,-73,2,'metal');tray.put(0xb08a4c,block(1490,4,4),0,-78,108,'metal');
  tray.put(0xc6460c,block(216,46,6,2),0,-47,46);tray.put(0xff811b,block(206,36,4,2),0,-47,49);for(const k of sides){tray.put(0xb54514,block(7,54,96,2),k*108,-43,0);tray.put(NICKEL,block(12,50,10,2),k*104,-45,48,'metal');}tray.put(0x8c3408,block(214,54,6,2),0,-43,-46);tray.put(0xfffaed,block(11,28,2,.6),0,-47,52,'bulb');tray.put(0xfffaed,block(28,11,2,.6),0,-47,52.2,'bulb');
  const glass=[0x9a5a20,0x2f7f78,0x9a5a20,0xb7c7bd,0x9a5a20],bottles=[],label=paint(120,120,g=>{g.fillStyle='#f3ead2';g.fillRect(0,0,120,120);g.fillStyle='#b83a22';g.fillRect(50,14,20,56);g.fillRect(32,32,56,20);g.fillStyle='#6b604c';g.fillRect(18,84,84,6);g.fillRect(18,98,60,6);});
  for(let i=0;i<9;i++){const b=new Kit(m),back=i>4,x=back?-78+(i-5)*52:-84+i*42,c=glass[i%5];b.put(c,new T.CylinderGeometry(14,14,50,20),0,25,0,'metal');b.put(c,new T.CylinderGeometry(6.5,13,10,20),0,54,0,'metal');b.put(0x20262a,new T.CylinderGeometry(7.6,7.6,11,16),0,64,0);b.put(0xe7ddc4,new T.CylinderGeometry(14.4,14.4,24,20),0,25,0);const o=b.done();decal(o,label,0,25,14.8,19,19);o.position.set(x,back?-58:-68,back?-18:22);o.userData={x,q:i*1.7,y:o.position.y,k:.7+.5*((i*7)%5)/5};bottles.push(o);}
  const key=new T.DirectionalLight(0xffeccf,2.1),rim=new T.DirectionalLight(0x9cd6f0,1.9),bulb=new T.PointLight(0xffb865,72000,800,2);key.position.set(.4,.9,.7);rim.position.set(-.7,.5,.2);bulb.position.set(120,150,190);
  scene.add(wall.done(),port,tray.done(),...bottles,key,rim,bulb,new T.HemisphereLight(0xc7e0ea,0x8a7a60,1.2));const lens=makeLens(scene,cam);
  return {
    render(r,w,h,t){
      cam.aspect=w/h;const wide=Math.max(1,1.75/cam.aspect),on=sm(.45,.75,t)*(t>.5&&t<.6?.5:1);lit.material.opacity=on;lamp.value=.85*on;
      const u=t%BEAT,hit=t>BEAT?Math.exp(-u*7):0,k=sm(1.25,2.4,t);for(const b of bottles){const q=b.userData;b.position.set(q.x+hit*2.6*q.k*Math.sin(u*46+q.q),q.y+hit*7*q.k*Math.abs(Math.sin(u*19)),b.position.z);b.rotation.z=hit*.13*q.k*Math.sin(u*38+q.q);}
      cam.position.set(lerp(-86,6,k),lerp(56,10,k)+hit*3*Math.sin(u*50),lerp(300,470,k)*wide);cam.lookAt(lerp(-86,2,k),lerp(52,-14,k),lerp(-134,0,k));cam.updateProjectionMatrix();cam.updateMatrixWorld();lens.render(r,t);
    },dispose(){lens.dispose();clean(scene,m);},
  };
}

// 竹篮：竖篾一根隔一根压着横篾，口沿缠了一圈
function basket(m){
  const a=new Kit(m),R=y=>lerp(54,70,(y+44)/88),C=[0xc79a55,0xb4853f,0xd8b26e],n=28,loop=(y,r,f=()=>0)=>{const L=[];for(let i=0;i<=56;i++){const q=i*TAU/56;L.push([Math.cos(q)*(r+f(q)),y,Math.sin(q)*(r+f(q))*.72]);}return L;};
  for(let j=0;j<10;j++){const y=-42+j*8.8;a.line(C[j%3],loop(y,R(y),q=>1.7*Math.sin(q*n/2+(j%2)*Math.PI)),3.5,'paint',84);}
  for(let i=0;i<n;i++){const q=i*TAU/n,c=Math.cos(q),s=Math.sin(q)*.72;a.line(i%2?0xa87a3a:0xbc8f4c,[[c*R(-46),-46,s*R(-46)],[c*R(0),0,s*R(0)],[c*(R(44)+.6),44,s*(R(44)+.6)]],2.1,'paint',8);}
  a.line(0xe0bd7c,loop(46,72),5,'paint',84);a.line(0x8a5f2c,loop(41,71.4),2.2,'paint',84);for(let i=0;i<34;i++){const q=i*TAU/34;a.put(0x9b6d33,block(3,12,3),Math.cos(q)*73.6,46,Math.sin(q)*73.6*.72,'paint',0,0,.5);}
  a.put(0x4b341c,new T.CylinderGeometry(56,53,4,32).scale(1,1,.72),0,-43,0);a.put(0x8f7238,new T.CylinderGeometry(52,50,5,28).scale(1,1,.72),0,-39,0);const r=rand(5);for(let i=0;i<60;i++){const q=r()*TAU,d=r()*46;a.put(i%2?0xd2b265:0xb8954a,block(24,1.6,1.8),Math.cos(q)*d,-34+r()*5,Math.sin(q)*d*.7,'paint',0,r()*TAU,(r()-.5)*.5);}
  for(const k of sides)a.line(0xc59a58,[[k*70,40,8],[k*88,58,4],[k*88,66,-2],[k*70,46,-8]],3.4,'paint',16);
  return a.done();
}
const slip=()=>paint(720,470,g=>{
  const c=g.createLinearGradient(0,0,720,470);c.addColorStop(0,'#e3d3ad');c.addColorStop(.5,'#f8eed2');c.addColorStop(1,'#d8c59b');g.fillStyle=c;g.fillRect(0,0,720,470);g.strokeStyle='#5f6f52';g.lineWidth=4;g.strokeRect(20,20,680,430);
  ink(g,'回　执',360,82,50,'#40523c');g.fillStyle='#6f7c60';g.fillRect(56,124,608,3);
  g.save();g.translate(360,250);g.rotate(-.025);[...'明天照飞'].forEach((s,i)=>{g.save();g.translate((i-1.5)*146,(i%2?7:-5));g.rotate([-.05,.03,-.02,.05][i]);g.font='900 138px "Kaiti SC","STKaiti","KaiTi","Noto Sans SC",serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#1c2a3a';g.fillText(s,0,0);g.lineWidth=3;g.strokeStyle='#1c2a3a';g.strokeText(s,0,0);g.restore();});g.restore();
  g.save();g.translate(604,388);g.rotate(-.16);g.globalAlpha=.86;g.strokeStyle=g.fillStyle='#b5341f';g.lineWidth=6;g.beginPath();g.arc(0,0,46,0,TAU);g.stroke();g.fillRect(-8,-25,16,50);g.fillRect(-25,-8,50,16);g.restore();ink(g,'山谷诊所',70,398,40,'#40523c','left');
});

// far 是跑道那边最后一帧，缩小了当虚掉的远景
export function makeBasket(far){
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,5,4000),m=palette(),table=new Kit(m),sill=new Kit(m),box=medicine(m),tool=gripper(m),bin=basket(m),desk=evidence(m);scene.background=new T.Color(0x0f1c28);
  const small=document.createElement('canvas');small.width=300;small.height=Math.max(60,Math.round(300*far.height/far.width));small.getContext('2d').drawImage(far,0,0,small.width,small.height);const map=new T.CanvasTexture(small);map.colorSpace=T.SRGBColorSpace;const back=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map,toneMapped:false}));
  // 篮子搁在一辆木板雪橇上
  for(let i=0;i<5;i++)table.put([0x7a5732,0x8a6338,0x6b4a2a,0x805a34,0x74512e][i],block(268,8,25,2),0,0,-50+i*26);for(const k of sides){table.put(0x4a3520,block(14,16,132,2),k*96,-11,0);table.put(0x5a4026,block(12,60,12,2),k*96,-44,40);table.put(IRON,block(13,5,134,1),k*96,-20,0,'metal');for(let i=0;i<5;i++)table.bolt(k*96,5,-50+i*26,1);}
  table.put(0x5f4426,block(276,15,7,2),0,-8,66);table.line(0x9a6c38,[[-190,-66,56],[-150,-78,56],[150,-78,56],[196,-62,56],[214,-34,56]],5,'paint',30);for(const x of [-98,-30,40,108])table.put(0x3d2a18,block(4,4,3),x,-8,71);table.line(0xc9a878,[[-138,-4,68],[-90,-22,72],[-30,-16,72]],2.4);
  // 左边是机舱门：蒙皮、门框、胶条，伸出来的货台
  sill.put(0x1c6562,block(300,460,60,6),-262,30,-40);sill.put(0xead8a0,block(300,30,62,3),-262,92,-39);sill.put(0xd39c4b,block(300,6,63,2),-262,73,-39,'metal');sill.put(0x164f4d,block(20,460,72,5),-120,30,-38);sill.put(0xb1b2ae,block(8,460,78,2),-108,30,-36,'metal');sill.put(0x15191d,block(6,460,80,2),-101,30,-36);for(let i=-7;i<=7;i++){sill.bolt(-120,i*28+30,-1,1.2);for(let j=0;j<3;j++)sill.bolt(-150-j*46,i*28+30,-9.5,.9);}
  sill.put(0x252f34,block(196,14,96,4),-60,-48,0);sill.put(0x78868a,block(192,5,92,2),-60,-39,0,'metal');sill.put(0xb08a4c,block(190,4,4),-60,-44,48,'metal');for(let i=-4;i<=4;i++)sill.put(i%2?0x2a2620:0xc59c53,block(18,9,2),-60+i*20,-50,49,'paint',0,0,.1);for(const k of sides)sill.line(0x5b666c,[[-60+k*66,-54,34],[-86+k*20,-170,-10]],4.4,'metal');for(let i=-4;i<=4;i++)sill.put(0x4d5a5f,disc(4,170,10).rotateY(TAU/4),-60,-37,i*10,'metal');
  // 篮子边上挂一盏灯笼，照着手里的活
  const near=new Kit(m);near.put(0x3a2a1c,block(7,300,7,2),0,-62,0);near.put(0x3a2a1c,block(48,5,5,2),-20,86,0);near.line(0x2a2420,[[-36,86,0],[-36,74,0]],1.4);near.put(0xffb45a,new T.SphereGeometry(19,24,18).scale(1,1.22,1),-36,48,0,'bulb');for(const y of [71,25])near.put(0x7a2417,block(22,5,22,2),-36,y,0);for(let i=0;i<8;i++){const q=i*TAU/8;near.line(0x9c5a22,[[-36+Math.cos(q)*11,68,Math.sin(q)*11],[-36+Math.cos(q)*19.8,48,Math.sin(q)*19.8],[-36+Math.cos(q)*11,28,Math.sin(q)*11]],.8);}const post=near.done(),halo=aureole(post,-36,48,22,190,180,0xffa246);
  const note=new T.Group(),leaf=decal(note,slip(),0,0,0,150,98);leaf.material.side=T.DoubleSide;leaf.material.depthTest=false;leaf.renderOrder=9;note.visible=false;
  const doctor=medic(m);
  const step=sill.done(),sled=table.done(),room=grp(sled,step,post,bin,box,tool,note,doctor.root),key=new T.DirectionalLight(0xbfdcff,1.35),rim=new T.DirectionalLight(0x89c4ff,1.9),warm=new T.PointLight(0xffb060,46000,420,2),cabin=new T.PointLight(0xffe0b0,20000,300,2);key.position.set(-.2,1,.8);rim.position.set(-.6,.5,-.4);
  scene.add(back,room,desk.root,key,rim,warm,cabin,new T.HemisphereLight(0xb9d6ee,0x7a6550,1.15));const lens=makeLens(scene,cam);let w=0,h=0,scale=1,D=1;
  // 物件按屏幕上的位置摆，拖到哪就是哪
  const place=(a,p,z,k=1)=>{const d=1-z/D;a.position.set((p.x-w*.5)/scale*d,(h*.5-p.y)/scale*d,z);a.scale.setScalar(k*d);};
  return {
    render(r,s){
      if(s.w!==w||s.h!==h){w=s.w;h=s.h;if(!(w>0&&h>0))return;scale=Math.min(h/270,w/726);D=h/(2*scale*Math.tan(cam.fov*Math.PI/360));cam.aspect=w/h;cam.position.z=D;cam.updateProjectionMatrix();cam.updateMatrixWorld();}
      const {t,age,box:b,bin:q,start,given=0,held=false,note:v=0}=s,proof=s.phase==='proof';room.visible=back.visible=!proof;desk.root.visible=proof;
      if(proof){
        const slide=sm(0,.42,age),push=sm(.27,3.7,age),zoom=Math.min(1.39,w/scale/503,h/scale/336);place(desk.root,{x:w*.5,y:h*(.442+.28*(1-slide))},42+59*push,zoom*(.88+.19*push));desk.root.rotation.set(.22-.14*slide,.15-.104*push,.027-.047*push);desk.advance(age);warm.position.set(-160+push*292,136,266);warm.intensity=39000;cabin.position.set(-238,102,211);cabin.intensity=8000;
      }else{
        const u=s.phase==='receipt'?1:sm(0,.55,age),W=w/scale,H=h/scale,a0=small.width/small.height,z=-420,d=1-z/D,ph=Math.max(H,W/a0)*1.03*d;back.position.set(0,0,z);back.scale.set(ph*a0,ph,1);
        place(step,{x:start.x+60*scale,y:start.y+4*scale},-14);place(sled,{x:q.x,y:q.y+58*scale},-10);sled.rotation.x=.10;place(bin,{x:q.x,y:q.y+6*scale},0,.98);bin.rotation.x=.42;place(post,{x:q.x+122*scale,y:q.y-34*scale},-46);halo.value=.8+.05*Math.sin(t*7);
        const sign=Math.max(0,v-.79);
        place(doctor.root,{x:q.x+scale*(9-12*given),y:q.y-41*scale},-122,1.01);
        doctor.pose(t,given,v);
        // 松手以后落进篮里：先到口上，再沉下去，前沿自然挡住下半截
        const drop=sm(.05,.62,given),bump=given>.62?Math.sin((given-.62)*22)*Math.exp(-(given-.62)*14)*3:0;place(box,{x:lerp(b.x,q.x,sm(0,.3,given)),y:lerp(b.y,q.y-52*scale,sm(0,.28,given))+drop*34*scale+scale*60*(1-u)},lerp(held?46:20,0,sm(0,.3,given)),lerp(held?.96:.92,.84,sm(0,.4,given)));box.position.y+=bump;box.rotation.set(lerp(.16,.34,drop),lerp(-.10,-.02,drop),held?.021*Math.cos(t*5):0);
        tool.visible=held&&given<.03;tool.position.copy(box.position);tool.scale.copy(box.scale);tool.quaternion.copy(box.quaternion);tool.translateY(42*tool.scale.y);
        note.visible=sign>0;if(sign>0){const e=sm(0,.86,sign);place(note,{x:lerp(q.x,w*.364,e),y:lerp(q.y-30*scale,h*.475,e)},lerp(30,196,e),lerp(.25,Math.min(1.5,H/176),e));note.rotation.set((1-e)*-1.2,(1-e)*2.4,-.04+.016*Math.sin(t*2.2));}
        warm.position.copy(post.position).add(new T.Vector3(-40,46,70));warm.intensity=46000+26000*sm(0,1,v);cabin.position.set((start.x-w*.5)/scale,70,90);cabin.intensity=24000*(1-.6*sm(0,1,v));
      }
      lens.render(r,t);
    },
    dispose(){lens.dispose();clean(scene,m);},
  };
}
