// 01-4 山谷航站。机械抓钳把实物推向交接口。物件位置来自剧本，画面与拖放使用同一坐标。
import {THREE as T,TAU,clamp,sm,grp,cyl} from './kit.js';
import {Kit,block,disc,palette,paint,ink,decal,aureole,sides,IRON,NICKEL,INK} from './engine-panel.js';
import {seal} from './engine-seal.js';
import {makeLens} from './engine-grade.js';

function medicine(m){
  const a=new Kit(m);
  const orange=0xff720e;
  a.put(0x722b0f,block(101,65,37,5),0,0,-4);
  a.put(0x2a3035,block(102,65.1,34,5),0,0,-.9);
  a.put(orange,block(100,63.6,15,5),0,0,10.6);
  a.put(0xc6460c,block(85,51,5,2.3),0,0,17.11);
  a.put(0xff811b,block(82,48,5,2.2),0,0,18.1);
  // 白色十字为嵌在箱面上的搪瓷件。两道翻扣分别穿过箱盖和密封边。
  a.put(0xfffaed,block(12.6,35,.94,.45),0,0,21.3,'bulb');
  a.put(0xfffaed,block(34,12.6,.96,.45),0,0,21.34,'bulb');
  for(const k of [-1,1]){
    for(const j of [-1,1]){
      a.put(INK,block(14,12,41,3.2),k*44,j*27,-2.1);
      a.put(0x41454a,block(13.3,7,4,1),k*44,j*29,17.74,'metal');
      a.put(NICKEL,disc(1.56,1.4,8),k*44,j*28,20,'metal');
    }
    a.put(0x252b30,block(12,27,4,1.75),k*34.5,3,22.2);
    a.put(NICKEL,block(10,22,3,1.14),k*34.5,3,24,'metal');
    a.put(0x49545b,block(6.9,8.1,1.5,.67),k*34.5,6,25.7,'metal');
    a.put(0xf7f3dc,block(7.2,4.3,2,.67),k*34.5,-.1,26.2,'metal');
    a.put(0x1e2227,block(8,4,9,1),k*17.35,33,-.38);
    a.put(IRON,block(5.7,9.2,6,1),k*17.35,38,-.27,'metal');
    for(let j=0;j<3;j++)a.put(0xb54514,block(2.14,19,2,.79),k*(20+j*3.33),-1.2,20.53);
  }
  a.put(INK,block(38.91,6.44,8,2.64),0,42,0);
  a.put(IRON,block(25,4,8.62,1.45),0,42,.2,'metal');
  return a.done();
}

function gripper(m){
  const a=new Kit(m);
  a.put(IRON,block(10,224,9,2),0,139,0,'metal');
  a.put(0x357e7c,block(22,21,14,3),0,31,1);
  a.put(NICKEL,block(23,5,15,2),0,25,1,'metal');
  a.put(0x9aeddf,block(12,2.62,1),0,35,8.5,'bulb');
  for(const s of [-1,1]){
    a.put(IRON,block(5,27,8,1.7),s*8.1,12,1.8,'metal',0,0,-s*.29);
    a.put(NICKEL,block(6,13,10,1.7),s*11.23,1,2.1,'metal');
    a.put(0x23827c,block(9.12,5,9.83,1.29),s*9,-6,2.4);
    a.put(0xe4b863,disc(2.72,2,11),s*11.2,4.3,7,'metal');
  }
  return a.done();
}

// 印字与烤漆底板分开。地图只在进场时生成一次。
function sign(title,type){
  const ok=type!=='raven',c=ok?'#bcfff1':'#ffb998';
  return paint(660,144,g=>{
    g.fillStyle=ok?'#103d39':'#582722';g.fillRect(0,0,660,144);
    g.lineWidth=3;g.strokeStyle=c;g.globalAlpha=.65;g.strokeRect(8,8,644,128);g.globalAlpha=1;
    if(ok){
      g.fillStyle=c;g.fillRect(85,29,29,85);g.fillRect(57,57,85,29);
    }else seal(g,99,72,57,c);
    ink(g,title,382,78,91,c);
  });
}
// 带卷帘的受控货口。箱子进到轨道后方，才落下锁板。
function hatch(m,right){
  const a=new Kit(m),door=new Kit(m),caseColor=right?0x286665:0x7f3329;
  const light=right?0xb8fff0:0xff9e68;
  a.put(0x060e14,block(174,149,13,8),0,4,-60);
  for(let i=-3;i<=3;i++)a.put(0x232c30,block(15,3,62,1),i*16,-37,-32,'metal');
  for(const k of sides){
    a.put(0x171d1f,block(23,130,58,6),k*75,0,-31);
    a.put(0x556774,block(19,130,13,4),k*74,0,1,'metal');
    a.put(caseColor,block(13,125,7,2),k*74,0,5.5);
    a.put(0x989e9a,block(3.5,90,6,1),k*64,0,-6,'metal');
    a.put(0x131b20,block(7,66,3,1),k*74,-1,9.2);
    a.put(light,block(3.2,62,2,1),k*74,-1,10,'bulb');
    for(let j=0;j<5;j++)a.put(0x202726,block(4.1,1.1,1),k*74,-21+j*10,11);
    for(const j of sides)a.bolt(k*74,39*j,9.3);
    // 闸门内侧的明暗带提供纵深，不让箱子悬在一块黑板前。
    for(let i=0;i<5;i++)a.put(0x485058,block(3,71,2),k*61,-1,-8-8*i,'metal');
    a.put(0x131e23,block(135,10,53,2),0,k*44,-28);
    a.put(0x4b5559,block(136,8,10,1.7),0,k*44,-2,'metal');
    a.put(0xbdb4a2,block(120,1.45,6),0,k*41,-1,'metal');
  }
  a.put(0x242b32,block(177,40,27,5.1),0,65,-7);
  a.put(0x667175,block(166,36,9,4),0,65,8,'metal');
  a.put(0x122229,block(146,33,5,3),0,65,12);
  a.put(0x33393c,block(177,15,20,3),0,-52,2,'metal');
  for(let j=-7;j<=7;j++)a.put(j%2?0x332e28:0xc59c53,block(10,6.5,1),10*j,-51,12,'paint',0,0,.08);
  for(const k of sides)for(const side of sides)a.bolt(78*k,side===1?64:-52,13,1.1);
  door.put(0x101a20,block(129,84,5,1.8),0,0,0);
  for(let i=-3;i<4;i++){
    door.put(0x41605e,block(128,10.7,4,1.4),0,i*12,3);
    door.put(0x668687,block(128,2,4),0,i*12+3,4,'metal');
  }
  const port=a.done(),shutter=door.done();
  const plate=decal(port,sign(right?'山谷诊所':'渡鸦扣押',right?'clinic':'raven'),0,65,15.1,138,30);
  const accepted=right?decal(port,sign('已经签收','clinic'),0,65,15.2,138,30):null;
  const glow=sides.map(s=>aureole(port,s*74,0,15,55,143,right?0x52f0c0:0xff6b3b));
  const back=aureole(port,0,34,-1,139,52,right?0x66f7cc:0xea5317);
  port.add(shutter);
  return {port,tick(t,within,give,wrong){
    const close=right?sm(.52,.985,give):0;
    shutter.position.set(0,103*(1-close),-10);shutter.visible=close>0;
    if(accepted){accepted.visible=close>.89;plate.visible=!accepted.visible;}
    for(const a of glow)a.value=(right?.38+.43*within+.33*close:.23+.12*Math.sin(t*4)+.62*wrong);
    back.value=right?.28+.4*within:.18+.35*wrong;
  }};
}
function depot(m){
  const wall=new Kit(m),shelf=new Kit(m);
  wall.put(0x263138,block(1400,710,18),0,0,-96);
  for(let i=-6;i<=6;i++) {
    const x=i*94;
    wall.put(0x273742,block(93,590,14,3),x,-40,-75);
    for(let k=-4;k<5;k++)wall.put(0x111d23,block(5.4,478,3),x+k*9.6,0,-65);
    for(const s of sides)wall.bolt(x+42*s,104,-65);
  }
  for(const k of sides){
    const x=k*316;
    for(let j=0;j<3;j++){
      const px=x+j*k*18,r=6-j;
      wall.put(j===0?0x92542e:0x47545b,cyl(r,520,16),px,-4,-46,'metal');
      for(const n of [-100,-70,80,110])wall.put(0x979487,cyl(r+1,6,16),px,n,-46,'metal');
      wall.line(j===0?0x8f4d2f:0x55636b,[[px,10,-39],[px,57,-39],[px-18*k,76,-37],[x-77*k,76,-37]],2.7,'metal');
    }
    wall.put(INK,block(30,480,29,4),k*106,14,-54);
    wall.put(IRON,block(20,480,11,2),k*106,14,-36,'metal');
    for(let j=-6;j<=6;j++){
      wall.put(0x131b1e,block(11,24,10,1.7),k*106,j*32,-33);
      wall.bolt(k*106,j*32+15,-28,.83);
    }
    wall.put(0x705033,block(1030,24,42,2),0,k*139,-48,'metal');
    wall.put(INK,block(1030,10,16,2),0,k*135,-17);
    wall.put(0x757a7c,block(1030,6,10,1),0,k*131,-9,'metal');
    wall.put(0xa18e61,block(1030,2.6,8),0,k*128,-9,'metal');
    wall.line(0x121719,[[k*38,227,0],[k*52,109,-10],[k*105,95,-13],[k*240,108,-15],[k*360,56,-15],[k*540,17,-15]],3.8);
    wall.put(0x151b1d,block(14,160,24,2),k*33,0,-31);
    wall.put(0x77736b,cyl(3.5,163,14),k*33,2,-15,'metal');
    wall.put(0x556672,block(31,61,16,1.64),k*51,-69,-6,'metal');
    for(let i=0;i<7;i++)wall.put(INK,block(23,3,5),k*51,-59-i*6,3);
    shelf.put(IRON,block(13,29,44,2),k*59,8,0,'metal');
    shelf.put(0xc49b5e,block(7,21,3,1),k*59,8,23,'metal');
    shelf.bolt(k*59,6,25);
  }
  wall.put(INK,block(181,21,28,3),0,94,3);
  wall.put(0xffe5b2,block(132,5,8,1),0,86,15,'bulb');
  wall.put(0x95551d,block(122,34,5,3),0,-80,-1);
  shelf.put(0x151b1e,block(134,13,63,3),0,0,0);
  shelf.put(0x49545b,block(138,8,62,2),0,-4,3,'metal');
  shelf.put(0xbaa174,block(116,3,4),0,-2,33,'metal');
  const rail=wall.done();
  aureole(rail,0,85,21,245,72,0xffb55c).value=.69;
  return {rail,seat:shelf.done()};
}

function order(){
  return paint(768,740,g=>{
    const paper=g.createLinearGradient(48,0,690,680);
    for(const [i,c] of [[0,'#c7b696'],[.32,'#f4e8c9'],[.67,'#e8d6b2'],[1,'#bba681']])paper.addColorStop(i,c);
    g.fillStyle=paper;g.fillRect(0,0,768,740);
    g.strokeStyle='#615341';g.lineWidth=3;g.strokeRect(27,23,713,686);
    g.lineWidth=1;g.strokeRect(35,31,697,670);
    g.fillStyle='#5b5447';g.fillRect(72,127,614,3);
    ink(g,'山谷航站   /   邮运处',74,92,36,'#493e30','left');
    ink(g,'Nº  0417',680,93,32,'#7c4b35','right');
    ink(g,'停  航  令',368,222,110,'#4a2e25','center',900);
    ink(g,'山谷邮路即刻停航。',77,337,41,'#473728','left');
    ink(g,'药品一律移交',77,407,41,'#473728','left');
    ink(g,'渡鸦集团保管。',77,463,41,'#473728','left');
    g.fillStyle='#574832';g.fillRect(78,584,292,3);
    ink(g,'山 谷 邮 路    04 · B',77,631,30,'#604935','left');
    // 盖印墨迹从纤维上脱落。缺角的方位与玩家刚取出的实物一致。
    seal(g,539,516,156,'#9f3923');g.globalCompositeOperation='destination-over';
    g.fillStyle='#ead4b5';g.fillRect(0,0,768,740);g.globalCompositeOperation='source-over';
    let n=3;const random=()=>((n=n*16807%2147483647)/2147483647);
    const px=g.getImageData(0,0,768,740);
    for(let i=0;i<px.data.length;i+=4){
      const speck=(random()-.52)*26+(px.data[i+1]<77&&random()<.081?61:0);
      for(let k=0;k<3;k++)px.data[i+k]+=speck;
    }
    g.putImageData(px,0,0);
    g.fillStyle='#57472d28';g.fillRect(0,368,768,4);g.fillStyle='#fffad07a';g.fillRect(0,365,768,3);
  });
}
function evidence(m){
  const q=new Kit(m),brass=0xb07c3c;
  q.put(0x22292c,block(2200,690,25,6),0,0,-11);
  for(let i=-16;i<=16;i++){
    const x=i*33;
    q.put(0x2d3435,block(32.1,590,10,2),x,0,0,'metal');
    for(const k of sides){
      q.put(INK,block(5,63,11,2),x,k*117,3);
      q.put(0x525954,block(6,134,3),x-8,k*99,4,'metal');
    }
  }
  q.put(0x141c23,block(469,263,18,12),2,-5,7);
  q.put(0x6f797a,block(470,266,9,10),0,0,13,'metal');
  q.put(0x283c43,block(464,261,8,8),0,0,16);
  q.put(0x132327,block(432,235,6,6),0,0,20);
  for(const k of sides){
    q.put(INK,block(458,8,2),0,k*123,18);
    q.put(0xbda680,block(405,1.24,3),0,k*123,19,'metal');
    for(const j of sides){
      q.bolt(222*k,j*118,21,1.54);
      q.put(0x495b64,block(9,36,3,1.5),k*223,j*71,22,'metal');
    }
  }
  const tray=q.done(),wedge=new Kit(m),folio=new Kit(m);
  const shape=new T.Shape();
  shape.moveTo(-42,-86);shape.lineTo(28,-78);shape.lineTo(53,62);shape.lineTo(42,79);shape.lineTo(-54,79);shape.closePath();
  wedge.put(0x58636c,new T.ExtrudeGeometry(shape,{depth:11,bevelSegments:3,bevelSize:2.2,bevelThickness:2}),0,0,0,'metal');
  wedge.put(0x342c24,block(116,23,20,3),0,61,7,'metal');
  wedge.put(brass,block(115,19,22,2.6),0,61,8,'metal');
  wedge.put(brass,block(86,14,21,3),-6,-60,8,'metal');
  for(const k of sides)wedge.bolt(k*47,62,19,1.55);
  for(const [r,z,c] of [[43,14,0x282923],[40,16,0xe9a749],[36,18,0x632513]])wedge.put(c,disc(r,5,54),0,7,z,'metal');
  const pin=wedge.done();
  decal(pin,paint(344,344,g=>seal(g,172,172,164,'#ffe6a2')),0,7,21,69,69);
  folio.put(0x85664a,block(184,178,2),2,-2,1,'paint',0,0,-.053);
  folio.put(0xe5cba4,block(185,178,3),0,0,3.5);
  folio.put(0x292929,block(54,9,10,2),0,89,4);
  folio.put(0xa4a397,block(50,8,8,1),0,87,6,'metal');
  for(const k of sides)folio.line(0xb3b8b6,[[k*16,87,8],[k*14,99,5],[k*11,101,2],[0,101,2]],1.1,'metal');
  const page=folio.done();decal(page,order(),0,0,5.25,184,177);
  // 两个实物独立移动。只有划过缺口的斜光使用加色，其余高光由实体生成。
  const sparks=[aureole(pin,23,28,25,39,30,0xffb358),aureole(page,63,-13,8,37,32,0xffa441)];
  const root=grp(tray,pin,page);
  return {root,advance(age){
    pin.position.set(-112,-6+25*(1-sm(.2,.69,age)),32+44*(1-sm(.18,.75,age)));pin.rotation.z=-.071;
    page.position.set(74,1-93*(1-sm(.05,.53,age)),28);page.rotation.z=.044;
    sparks.forEach((p,i)=>p.value=.9*sm(.68,.9,age-i*.33)*(1-sm(1.26,1.67,age-i*.33)));
  }};
}

export function makeParcel(){
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,5,4000);
  const m=palette(),{seat,rail}=depot(m),caseBox=medicine(m),tool=gripper(m);
  const left=hatch(m,false),right=hatch(m,true),desk=evidence(m);
  const room=grp(rail,left.port,right.port,seat,caseBox,tool);
  const spot=new T.DirectionalLight(0xffeccd,2.22),rim=new T.DirectionalLight(0x89d7ff,2.45);
  spot.position.set(.38,1,.54);rim.position.set(-.68,.39,-.3);
  const lamp=new T.PointLight(0xffbf74,27500,350,2);
  const blue=new T.PointLight(0x63e5dc,18000,263,2),red=new T.PointLight(0xff6129,11600,290,2);
  scene.add(room,desk.root,spot,rim,lamp,red,blue,new T.HemisphereLight(0xc3e1fb,0xa38064,1.32));
  scene.background=new T.Color(0x0d151a);
  const lens=makeLens(scene,cam);
  let w=0,h=0,scale,D;
  function place(a,p,z,k=1){
    const d=1-z/D;
    a.position.set((p.x-w*.5)/scale*d,(h*.5-p.y)/scale*d,z);
    a.scale.setScalar(k*d);
  }
  function render(renderer,s){
    if(s.w!==w||s.h!==h){
      w=s.w;h=s.h;
      if(!(w>0&&h>0))return;
      scale=Math.min(h/270,w/726);D=h/(2*scale*Math.tan(cam.fov*Math.PI/360));
      cam.aspect=w/h;cam.position.z=D;cam.updateProjectionMatrix();cam.updateMatrixWorld();
    }
    const {t,box,customs,clinic,centre,given=0,held=false,wrong=0}=s;
    const proof=s.phase==='proof';
    room.visible=!proof;desk.root.visible=proof;
    if(proof){
      const a=s.age;
      const slide=sm(0,.42,a),push=sm(.27,3.7,a);
      const zoom=Math.min(1.39,w/scale/503,h/scale/336);
      place(desk.root,{x:w*.5,y:h*(.442+.28*(1-slide))},42+59*push,zoom*(.88+.19*push));
      desk.root.rotation.set(.22-.14*slide,.15-.104*push,.027-.047*push);
      desk.advance(a);lamp.position.set(-160+push*292,136,266);
      lamp.intensity=39000;red.intensity=4100;blue.intensity=9100;
      red.position.set(101,-200,201);blue.position.set(-238,102,211);
    }else{
      const choice=1-sm(18,124,Math.hypot(box.x-clinic.x,box.y-clinic.y)/scale);
      const slide=sm(0,.55,t);
      place(rail,{x:w*.5,y:h*.50},-105,Math.max(1,w/scale/1100));
      for(const [port,p,k] of [[left,customs,-1],[right,clinic,1]]){
        place(port.port,p,-58);port.port.rotation.y=-k*.068;
        port.tick(t,choice,given,wrong);
      }
      place(seat,{x:centre.x,y:centre.y+scale*(40+70*(1-slide))},-1);
      const insert=sm(0,.66,given);
      caseBox.visible=insert<1;
      place(caseBox,{x:box.x,y:box.y+scale*70*(1-slide)*(held?0:1)},27+(held?19:0)-111*insert,
        (.92+(held?.04:0))*(1-.27*insert));
      caseBox.rotation.set(.158*(1-insert),-.109*(1-insert),held?.021*Math.cos(t*5):-.115*wrong);
      tool.visible=held&&given<.03;
      tool.position.copy(caseBox.position);tool.scale.copy(caseBox.scale);tool.quaternion.copy(caseBox.quaternion);
      tool.translateY(42*tool.scale.y);
      lamp.position.set(8,92,92);
      blue.position.copy(right.port.position);blue.position.z+=91;blue.intensity=12530+7200*choice;
      red.position.copy(left.port.position);red.position.z+=91;red.intensity=9090+15200*wrong;
    }
    lens.render(renderer,t);
  }
  function dispose(){
    const geos=new Set(),mats=new Set(),textures=new Set();
    scene.traverse(o=>{if(o.geometry)geos.add(o.geometry);if(o.material)mats.add(o.material);});
    mats.forEach(o=>{if(o.map)textures.add(o.map);o.dispose();});
    geos.forEach(o=>o.dispose());textures.forEach(o=>o.dispose());
    scene.clear();lens.dispose();
  }
  return {render,dispose};
}
