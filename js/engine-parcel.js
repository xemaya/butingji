// 几件道具：药箱、机械抓钳、停航令、放着钢楔和停航令的桌面。摆在哪、什么时候出来由用它们的那一段定
import {THREE as T,sm,grp} from './kit.js';
import {Kit,block,disc,palette,paint,ink,decal,aureole,sides,IRON,NICKEL,INK} from './engine-panel.js';
import {seal} from './engine-seal.js';

export function medicine(m){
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

export function gripper(m){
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

export function order(){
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
// 钢楔和停航令并排，两枚鸦印缺同一个角
export function evidence(m){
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
