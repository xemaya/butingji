// 货船接环的半剖舱。外壁、工具支点、三把锁和窗外相对运动都在同一套三维坐标里。
import {THREE as T,V,TAU,clamp,damp,sm,at,box,cyl,grp,mesh,mg,tube} from '../kit.js';
import {shell,inner} from '../xray.js';
import {Rendezvous} from './night.js';

const Q=TAU/4;
export const DECK=24;
export const point=(x,y,z=.62)=>V(x,y+DECK,z);
export const CLAMPS=[[-.81,.13],[2.41,.13],[.80,-1.009]];
export const pivot=(i,z=.82)=>point(...CLAMPS[i],z);
const metal=(color,m=.57,r=.36)=>new T.MeshStandardMaterial({color,metalness:m,roughness:r,envMapIntensity:1.16});
const glow=(r,g,b)=>new T.MeshBasicMaterial({color:new T.Color(r,g,b),toneMapped:false});
const block=(x,y,z,w,h,d,a=0)=>at(new T.BoxGeometry(w,h,d),x,y,z,0,0,a);
const casework=(x,y,z,w,h,d,r=.026,a=0)=>at(box(w,h,d,r),x,y,z,0,0,a);
const disk=(x,y,z,r,d,n=32)=>at(cyl(r,d,n),x,y,z,Q);
const shaft=(x,y,z,r,l,n=18)=>at(cyl(r,l,n),x,y,z,0,0,Q);
const tor=(x,y,z,r,d,n=48)=>at(new T.TorusGeometry(r,d,7,n),x,y,z);
const bolt=(x,y,z,r=.045)=>disk(x,y,z,r,.052,6);
const xy=(r,a)=>[.8+r*Math.cos(a),.12+r*Math.sin(a)];
// 阳极氧化板上的拉丝与细密划痕。共用一张灰度纹理。
function grain(){
  const w=256,h=128,b=new Uint8Array(4*w*h);
  let seed=311;
  const rand=()=>((seed=Math.imul(1103515245,seed)+12345)>>>0)/4294967296;
  for(let y=0;y<h;y++){
    const streak=rand()*13+9*Math.sin(y*.64);
    for(let x=0;x<w;x++){
      const i=4*(x+y*w);
      const patch=14*Math.sin(x*.13+Math.sin(y*.16))*Math.sin(y*.087);
      const c=clamp(224+patch+rand()*26-streak-(rand()>.988?52:0),80,255);
      b[i]=b[i+1]=b[i+2]=c;b[i+3]=255;
    }
  }
  const tex=new T.DataTexture(b,w,h);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true;
  return tex;
}
function mset(){
  return {gun:metal(0x344354),shell:metal(0xd3ddda,.28),navy:metal(0x172537,.4,.49),
    dark:metal(0x0c141c,.37,.48),slate:metal(0x667882),red:metal(0xba431a,.17),rail:metal(0xa4b5bf,.75),
    yellow:metal(0xe39631,.44),brass:metal(0xc2a363,.69,.3),foil:metal(0xf9c979,.73,.41),
    white:glow(1.35,1.53,1.68),amber:glow(3.6,.98,.13),cyan:glow(.21,1.14,1.42)};
}
// 固定架只按材质分批。运动件各自有支轴，带线束的接头不随相机转。
class Frame{
  constructor(root,p){this.root=root;this.p=p;this.batch=new Map();}
  add(name,...g){if(!this.batch.has(name))this.batch.set(name,[]);this.batch.get(name).push(...g);}
  close(){
    for(const [name,parts] of this.batch){
      const q=mesh(mg(parts),this.p[name],false);this.root.add(q);
      for(const g of parts)g.dispose();
    }
    this.batch.clear();
  }
}
function part(p,g,m){const o=mesh(g,m,false);p.add(o);return o;}
function rect(shape,x,y,w,h,r){
  const a=x-w/2,b=x+w/2,c=y-h/2,d=y+h/2;
  shape.moveTo(a+r,c);shape.lineTo(b-r,c);shape.quadraticCurveTo(b,c,b,c+r);shape.lineTo(b,d-r);
  shape.quadraticCurveTo(b,d,b-r,d);shape.lineTo(a+r,d);shape.quadraticCurveTo(a,d,a,d-r);
  shape.lineTo(a,c+r);shape.quadraticCurveTo(a,c,a+r,c);
}
function bulkhead(root,p){
  const a=new Frame(root,p),skin=new T.Shape();
  rect(skin,0,0,31,19,1.06);
  const hole=new T.Path();hole.absarc(.8,.12,1.304,0,TAU,true);skin.holes.push(hole);
  for(const x of [-5.79,5.68]){
    const slit=new T.Path();rect(slit,x,.47,1.81,1.79,.32);skin.holes.push(slit);
    for(const j of [-1,1]){
      a.add('slate',casework(x+j*.96,.47,-.67,.21,1.95,.64),casework(x,.47+j*.924,-.62,2.11,.21,.52));
      a.add('rail',casework(x+j*.90,.47,-.25,.064,1.82,.18));
      a.add('dark',casework(x,.47+j*.93,-.19,1.81,.079,.13));
      for(let i=0;i<5;i++)a.add('slate',bolt(x-.72+i*.36,.47+j*.936,-.105,.037));
    }
  }
  a.add('navy',new T.ExtrudeGeometry(skin,{depth:.144,bevelEnabled:false,curveSegments:40}).translate(0,0,-1.33));
  // 圆筒的后半圈与外侧压条。上、下壁都朝镜头折回来，露出截面与保温层。
  for(const side of [-1,1]){
    for(let j=0;j<5;j++){
      const a0=.23+j*.254,y=side*(1.43+1.42*Math.sin(a0)),z=.72-1.88*Math.cos(a0);
      const g=block(0,y,z,20,.40,.152);
      g.translate(0,-y,-z);g.rotateX(side*a0);g.translate(0,y,z);
      a.add(j===1?'slate':j===4?'gun':'navy',g);
    }
    a.add('dark',block(0,side*1.918,-.68,21,.17,.42),block(0,side*2.636,.47,23,.2,.24));
    a.add('rail',block(0,side*2.544,.953,21,.092,.19));
    a.add('yellow',block(0,side*2.543,1.068,21,.023,.063));
    for(let i=0;i<20;i++){
      const x=i*.86-8.45;
      a.add('gun',casework(x,side*2.258,.157,.777,.39,.26));
      a.add('slate',casework(x,side*2.265,.307,.61,.183,.048));
      a.add('dark',block(x,side*2.264,.342,.42,.08,.056));
      a.add('rail',bolt(x+.31,side*2.258,.342,.026));
      if(i%3===0)a.add('white',block(x,side*2.264,.375,.342,.044,.032));
      if(i%4===0){
        a.add('rail',tube([[x,side*1.64,-1.084],[x,side*2.30,-.762],[x,side*2.626,-.078],[x,side*2.636,1.07]],.089,19,7));
      }
    }
    a.add('dark',shaft(-3.16,side*1.42,-.62,.094,3.85),shaft(4.18,side*1.47,-.66,.082,3.57));
    a.add('brass',shaft(-3.16,side*1.608,-.59,.061,4.02),shaft(4.26,side*1.612,-.58,.055,3.9));
    for(const x of [-4.25,-3.13,-1.95,3.08,4.11,5.4]){
      a.add('rail',block(x,side*1.52,-.44,.069,.394,.235));
      a.add('gun',bolt(x,side*1.44,-.301,.039));
    }
  }
  for(const [x,w] of [[-8.35,2.87],[-4.1,1.04],[-2.464,2.036],[3.70,1.48],[8.24,2.88]]){
    a.add('gun',casework(x,.09,-1.018,w,2.92,.107,.076));
    a.add('dark',casework(x,.075,-.932,w-.24,2.63,.102,.046));
    a.add('navy',casework(x,.70,-.807,w-.29,1.27,.1,.04));
    for(let i=0;i<9;i++)a.add('slate',block(x,-.989+.093*i,-.804,w-.36,.029,.126));
    for(const s of [-1,1]){
      a.add('rail',casework(x+s*(w*.5-.051),.046,-.597,.096,2.7,.11));
      for(let j=0;j<6;j++)a.add('dark',bolt(x+s*(w*.5-.052),-.99+.441*j,-.52,.031));
    }
  }
  // 接环真正穿过后壁。密封条、隔热层、内外承力圈的深度不同。
  const liner=new T.CylinderGeometry(1.31,1.31,1.27,64,1,true).rotateX(Q).translate(.80,.12,-.59);
  a.add('gun',liner);p.gun.side=T.DoubleSide;
  a.add('dark',tor(.8,.12,-.25,1.49,.203,64),tor(.80,.12,-.101,1.275,.054,64));
  a.add('rail',tor(.80,.12,-.048,1.77,.068,64),tor(.80,.12,.135,1.268,.043,64));
  a.add('yellow',tor(.80,.12,.18,1.343,.035,64));
  for(let i=0;i<36;i++){
    const z=TAU*i/36,[x,y]=xy(1.534,z);
    a.add(i%3===0?'slate':'shell',casework(x,y,.015,.325,.248,.219,.022,z));
    a.add('dark',disk(x,y,.14,.064,.029,12));
    a.add('rail',bolt(x,y,.17,.045));
    a.add(i%4?'navy':'yellow',block(...xy(1.704,z),.143,.073,.165,.082,z));
  }
  // 四角拉杆和卡槽承受液压臂的反力。
  for(const side of [-1,1]){
    for(const m of [-1,1]){
      const x=side<0?-4.3:4.39,y=m*.91,angle=-side*m*.79;
      a.add('dark',casework(x,y,-.098,.229,1.34,.258,.032,angle));
      a.add('rail',casework(x,y,.069,.164,1.29,.111,.024,angle));
      a.add('gun',block(x,y,.128,.062,.974,.036,angle));
      for(const d of [-1,1])a.add('dark',bolt(x-d*Math.sin(angle)*.53,y+d*Math.cos(angle)*.53,.14));
      const px=side<0?-3.83:3.668;
      for(let i=0;i<8;i++)a.add(i%2?'dark':'yellow',block(px+i*.127,m*1.353,-.365,.10,.139,.064,-.50));
      a.add('slate',block(px+.42,m*1.35,-.447,1.19,.173,.051));
    }
    for(const xx of [side<0?-2.62:2.88,side<0?-1.99:3.49]){
      a.add('gun',casework(xx,1.303,-.275,.439,.307,.177));
      a.add('rail',disk(xx,1.301,-.13,.096,.13,14));
      a.add('dark',bolt(xx,1.301,-.028));
    }
  }
  // 电缆桥架与独立电源回路。留出左右两处作业口。
  for(let j=0;j<3;j++){
    const d=j*.106;
    a.add(j===0?'red':'slate',tube([[-4.14,-1.28+d,-.32],[-1.57,-1.28+d,-.34],[-1.27,-.86+d,-.16],
      [-1.35,.56+d,-.19],[-.92,.73+d,.045]],.044,23,8));
    a.add(j===2?'yellow':'slate',tube([[2.14,1.18+d,-.09],[2.66,.89+d,-.17],[3.77,.84+d,-.16],[4.02,-.93+d,-.25]],.042,23,8));
  }
  a.add('gun',casework(3.66,.20,-.52,1.067,1.062,.68,.086));
  a.add('slate',casework(3.66,.20,-.135,.951,.84,.125));
  for(let i=0;i<5;i++){
    const x=3.31+i*.17;a.add('dark',block(x,.191,-.03,.096,.639,.124));
    a.add(i%2?'cyan':'amber',block(x,.451,.042,.079,.04,.026));
  }
  a.close();
}
// 关节间的圆柱一直以两只支座的实际距离定长。
function strut(root,m,r,n=14){
  const q=part(root,cyl(r,1,n),m),axis=V(0,1,0),v=V();
  return (a,b)=>{
    v.subVectors(b,a);q.scale.y=v.length();q.position.copy(a).lerp(b,.5);
    if(q.scale.y>.0001)q.quaternion.setFromUnitVectors(axis,v.normalize());
  };
}
function lever(root,p){
  const a=new Frame(root,p),base=V(-3.29,-.477,.32);
  a.add('gun',casework(-3.29,-.477,-.065,1.17,1.21,.69,.144),disk(-3.29,-.477,.28,.514,.28));
  a.add('shell',tor(-3.29,-.477,.448,.42,.073));
  a.add('yellow',disk(-3.29,-.477,.496,.362,.118,22));
  for(let j=0;j<8;j++){
    const angle=j*TAU/8;
    a.add('dark',bolt(-3.29+.295*Math.cos(angle),-.477+.295*Math.sin(angle),.563,.041));
  }
  a.add('slate',disk(-3.29,-.477,.586,.184,.104,12));
  a.add('brass',bolt(-3.29,-.477,.656,.119));
  const cog=grp();root.add(cog);cog.position.set(-1.934,-.762,.257);
  a.add('gun',disk(-1.934,-.762,-.07,.462,.37));
  const wheel=new Frame(cog,p);
  wheel.add('rail',disk(0,0,0,.341,.346,28));
  wheel.add('dark',tor(0,0,.138,.279,.064));
  wheel.add('brass',tor(0,0,.217,.301,.054),disk(0,0,.232,.16,.116,8));
  for(let i=0;i<16;i++){
    const a=i*TAU/16;wheel.add('yellow',block(.356*Math.cos(a),.356*Math.sin(a),.191,.128,.073,.081,a));
  }
  wheel.close();a.close();
  const elbow=grp(),tip=grp();root.add(elbow,tip);
  for(const [k,q]of [elbow,tip].entries()){
    const b=new Frame(q,p);
    b.add('dark',disk(0,0,0,.252,.25),tor(0,0,.176,.211,.036));
    b.add('red',disk(0,0,.118,.231,.11));
    b.add('rail',tor(0,0,.177,.164,.022),bolt(0,0,.221,.098));
    if(k){
      b.add('gun',casework(.238,0,.062,.43,.193,.19));
      for(const s of [-1,1]){
        b.add('yellow',casework(.468,s*.12,.14,.30,.079,.096,.011,-s*.245));
        b.add('rail',block(.631,s*.071,.135,.081,.104,.114));
      }
    }
    b.close();
  }
  const light=part(tip,disk(.264,.155,.218,.064,.08),glow(.016,.15,.17));
  const segments=[];
  for(let i=0;i<2;i++){
    const casing=strut(root,p.yellow,.169,12),chrome=strut(root,p.rail,.114),cable=strut(root,p.dark,.034,7);
    segments.push((s,t)=>{
      casing(s,s.clone().lerp(t,.57));chrome(s.clone().lerp(t,.567),t);
      const k=V(.02,.139,-.123);cable(s.clone().add(k),t.clone().add(k));
    });
  }
  const winch=strut(root,p.brass,.029,10);
  const lines=Array.from({length:7},()=>strut(root,p.rail,.024,8));
  const lead=V(-1.899,-.743,.67);
  const hook=grp();root.add(hook);
  const yoke=new Frame(hook,p);
  yoke.add('yellow',at(new T.TorusGeometry(.136,.044,8,20,4.72),0,.011,.038,0,0,.386),
    casework(-.144,.012,.04,.128,.117,.087,.022));
  yoke.add('rail',bolt(-.137,.023,.085),block(.087,-.014,.068,.028,.186,.028,-.21));
  yoke.close();
  const armLamp=new T.PointLight(0xffda96,0,3.12,1.74);tip.add(armLamp);armLamp.position.set(.28,.143,.39);
  return (e,dt)=>{
    const k=e.armTravel,lock=e.braced?e.bleedArm?.14:0:1,twist=e.bent?.17:0;
    elbow.position.set(-2.51-.10*k,.421+.35*k-twist,.455);
    tip.position.set(-1.55+.994*k,.526+.459*k-.13*lock-.27*twist,.611);
    elbow.rotation.z=-.25+.54*k;tip.rotation.z=.076-.18*k;
    segments[0](base,elbow.position);segments[1](elbow.position,tip.position);
    const glow=e.lit?.78+.22*Math.cos(11*e.t):0;
    light.material.color.setRGB(.25+glow*2.1,.086+glow*1.5,.019+glow*.88);
    armLamp.intensity=glow*.824;
    cog.rotation.z=e.reel*TAU*1.08+e.tension*2.15;
    const endPoint=e.hookPosition||V(-1.61,DECK-.76,.72);
    const dest=V(endPoint.x,endPoint.y-DECK,endPoint.z-.12);
    const amount=e.separated?0:e.lineOn?1:e.hookPosition?1:0;
    let prev=lead;
    for(let j=0;j<lines.length;j++){
      const u=(j+1)/lines.length,b=lead.clone().lerp(dest,u);
      b.y-=Math.sin(u*Math.PI)*(.57-.52*e.tension)*amount;
      lines[j](prev,b);prev=b;
    }
    hook.visible=!!e.hookPosition&&!e.separated;
    if(hook.visible){
      hook.position.copy(dest);hook.position.z+=.16;
      hook.rotation.z=e.hooked?-.31:Math.sin(e.t*4.1)*.068;
    }
    if(e.fouled)winch(lead,elbow.position);else winch(lead,lead);
  };
}
function claws(root,p){
  return CLAMPS.map(([x,y],k)=>{
    const group=grp(),pivot=grp(),shellPart=grp();root.add(group);group.position.set(x,y,.318);
    group.add(pivot,shellPart);
    const fixed=new Frame(group,p);
    fixed.add('gun',disk(0,0,-.118,.38,.30),tor(0,0,.047,.331,.042));
    fixed.add('brass',tor(0,0,.064,.273,.024));fixed.close();
    const arm=new Frame(pivot,p);
    arm.add('rail',casework(.285,0,.02,.668,.218,.192,.042));
    arm.add('red',casework(.554,.107,.067,.151,.32,.23),casework(.452,.226,.067,.242,.106,.197));
    arm.add('dark',block(.36,0,.127,.325,.065,.027));
    arm.close();
    const sensor=part(group,tor(0,0,.248,.245,.028),glow(.2,1.3,.4));
    const capMat=shell(metal(0x7e939f,.53));
    const cap=part(shellPart,disk(0,0,.165,.226,.151,12),capMat);
    part(shellPart,bolt(0,0,.26,.14),shell(metal(0x323f49)));
    part(shellPart,block(0,0,.298,.211,.045,.018),shell(metal(0xdac794)));
    const spring=part(group,mg([-1,0,1].map(i=>disk(i*.094,0,.218,.042,.194,8))),
      inner(metal(0x76acba),[.21,.74,.93]));
    return {group,pivot,shellPart,cap,sensor,spring,i:k};
  });
}
function windowWorld(root,p){
  const win=grp();root.add(win);
  // 公用轨道外景透过这三个真正的开孔可见。
  const station=grp(),waste=grp();win.add(station,waste);
  const s=new Frame(station,p);
  s.add('shell',shaft(0,0,0,.328,1.98,24));
  s.add('gun',shaft(-1.077,0,0,.244,.39),shaft(1.077,0,0,.286,.336));
  s.add('yellow',shaft(-.831,0,0,.35,.081),shaft(.738,0,0,.35,.073));
  for(const d of [-1,1]){
    s.add('rail',at(cyl(.043,2.67,12),d*.90,-.158,0));
    for(const v of [-1,1]){
      s.add('navy',block(d*.90,v*.918,-.061,.79,.777,.067));
      for(let j=0;j<6;j++)s.add('slate',block(d*.90,v*.918+(j-2.5)*.136,-.023,.785,.013,.035));
    }
  }
  s.close();station.position.set(.89,.57,-3.52);
  const lamps=part(station,mg(Array.from({length:6},(_,i)=>disk((i-2.5)*.218,0,.338,.065,.066,12))),glow(2.25,1.146,.42));
  buildWaste(waste,p);
  const panel=grp();win.add(panel);panel.position.set(1.67,.92,-1.85);
  const struts=new Frame(panel,p);
  struts.add('rail',casework(0,-.469,0,.058,1.14,.083),casework(-.31,-.87,0,.659,.043,.117));
  struts.add('navy',casework(-.32,-.55,-.036,.522,.664,.055));
  for(let i=0;i<5;i++)struts.add('slate',block(-.32,-.84+i*.138,.004,.513,.009,.026));
  struts.close();panel.visible=false;
  return {win,station,lamps,waste,panel};
}
function buildWaste(group,p){
  const b=new Frame(group,p);
  b.add('gun',shaft(0,0,0,.346,1.45,28),shaft(-.92,0,0,.256,.49));
  b.add('shell',shaft(.271,0,0,.361,.628),shaft(-.53,0,0,.359,.214));
  b.add('yellow',shaft(.624,0,0,.378,.122),shaft(-.738,0,0,.354,.081));
  b.add('red',shaft(-.362,0,0,.371,.125),shaft(.433,0,0,.374,.084));
  for(const s of [-1,1])b.add('rail',shaft(0,s*.365,0,.026,1.578));
  b.add('dark',shaft(.801,0,0,.252,.274),disk(-.014,.026,.354,.155,.054));
  b.add('amber',disk(-.014,.026,.389,.062,.025));
  for(let j=0;j<5;j++)b.add('rail',block(.171+j*.054,.079,.37,.028,.256,.047));
  b.close();
}

export class CouplingBay {
  constructor(e){
    this.e=e;const root=this.root=grp(),p=this.p=mset();
    const tex=grain();
    for(const m of Object.values(p))if(m.isMeshStandardMaterial)m.map=tex;
    e.root.add(root);root.position.y=DECK;
    bulkhead(root,p);this.space=windowWorld(root,p);this.arm=lever(root,p);this.claws=claws(root,p);
    const pipes=[];
    for(let j=0;j<7;j++)pipes.push(strut(root,j%2?p.rail:p.yellow,.05,9));
    this.hose=pipes;
    const wash=this.wash=new T.PointLight(0x85caff,2.4,6.3,1.82);
    wash.position.set(-.57,1.12,1.82);root.add(wash);
    const alarm=this.alarm=new T.PointLight(0xff5824,0,4.1,1.76);
    alarm.position.set(1.4,-.36,1.82);root.add(alarm);
    this.pin=grp();root.add(this.pin);
    const stem=new Frame(this.pin,p);
    stem.add('rail',casework(0,0,.05,.116,.512,.086,.017),disk(0,.145,.118,.131,.095,10));
    stem.add('yellow',disk(0,.145,.184,.098,.059,12),block(0,-.177,.104,.13,.058,.08));
    stem.add('dark',block(0,.145,.219,.119,.023,.026));
    stem.close();
    this.brace=grp();root.add(this.brace);
    const shoe=new Frame(this.brace,p);
    shoe.add('dark',disk(0,-.137,.012,.163,.192,16));
    shoe.add('yellow',casework(0,-.124,.093,.40,.14,.10,.028));
    shoe.add('rail',bolt(.108,-.121,.157),bolt(-.108,-.121,.157));
    shoe.close();
    this.dust=grp();root.add(this.dust);
    const ice=metal(0x84c9e8,.12);
    for(let i=0;i<16;i++){
      const a=i*2.39,r=.2+.127*(i%4),q=part(this.dust,new T.OctahedronGeometry(.052+.032*(i%3)),ice);
      q.position.set(.8+Math.cos(a)*r,.146+Math.sin(a)*r,1.044+.012*i);
      q.rotation.z=i;
    }
    this.dust.visible=false;
    // 收绳后才能检查的三枚滚轮。透视时刻线正常转动，卡死那一枚只抖不转。
    this.guides=[-1.45,-.73,-.01].map(x=>{
      const u=grp();root.add(u);u.position.set(x,-.81,.72);
      const lid=part(u,disk(0,0,0,.167,.097,16),shell(metal(0x698798)));
      const wheel=part(u,mg([disk(0,0,.017,.111,.071,12),block(0,.062,.066,.03,.107,.034)]),inner(metal(0xd8a963)));
      part(u,tor(0,0,.056,.155,.019),p.brass);
      return {u,wheel,lid};
    });
    this.makeOutside(e);
  }
  makeOutside(e){
    const q=this.orbit=new Rendezvous(3);
    e.root.add(q.root);q.root.visible=false;
    const m=this.adrift=grp();q.train.add(m);buildWaste(m,this.p);
    this.sceneTime=0;
  }
  deck(dt){
    const e=this.e,t=e.G.now,p=e.torque;
    this.arm(e,dt);
    const s=this.space;
    const drift=e.offset+.27*Math.sin(1.31*t)*p;
    s.station.rotation.z=e.safe?0:.10+Math.sin(t*.79)*(.045+.18*p);
    s.station.position.y=.503+Math.sin(t*1.02)*p*.16;
    const lit=clamp(e.air/70);
    s.lamps.material.color.setRGB(2.02*lit,1.21*lit,.42*lit);
    e.backdrop.sky.earthRoll=.13+s.station.rotation.z*.38;
    e.backdrop.sky.horizon=.348+.063*p*Math.sin(t*.73);
    this.brace.visible=!!e.jacked&&!e.loose[e.loaded];
    const [x,y]=CLAMPS[e.loaded];
    this.brace.position.set(x,y-.183,.47);
    this.pin.visible=e.coverOff&&!e.separated;
    this.pin.position.set(.80,-1.07+.52*e.pinRise,.521);
    this.pin.rotation.z=.104*e.alignment;
    s.panel.visible=e.stage===3&&!e.panelClear;
    if(s.panel.visible)s.panel.rotation.z=e.hinged?.14:Math.sin(t*2.06)*.45-.75;
    const alarm=e.incoming?sm(0,.68,e.warning):0;
    const pod=s.waste,r=e.separated?.45+.46*sm(0,14,e.drift):.032;
    pod.position.set(.91+drift*(1+r),-.328-.11*p+.29*alarm,-2.35+.36*alarm);
    pod.rotation.set(t*.063,.20+drift*.27,-.16+.29*drift);
    pod.scale.setScalar(.84+r*.41+1.12*alarm);
    this.alarm.intensity=damp(this.alarm.intensity,alarm*(2.91+Math.sin(18*t)*1.22)+1.32*e.thrust,8,dt);
    this.wash.intensity=2.27*(1-.83*alarm)+.35*e.thrust;
    for(const c of this.claws){
      const i=c.i,free=e.loose[i],active=i===e.loaded;
      const k=c.open=damp(c.open||0,free?1:0,6,dt);
      const sign=i===0?-1:1;
      c.pivot.rotation.z=[0,Math.PI,Q][i]+sign*k*1.47+(free?0:.025*Math.sin(17*t+i)*p);
      c.cap.rotation.z=k*1.12;
      c.shellPart.visible=i!==2||!e.coverOff;
      const m=c.sensor.material.color;
      if(!e.wired)m.setRGB(.027,.018,.006);
      else if(free)m.setRGB(.061,1.43,.74);
      else if(e.inspected)m.setRGB(2.1+.57*Math.sin(t*11),active?.41:.083,.018);
      else m.setRGB(.087,.83,.148);
      c.spring.rotation.z=active?Math.sin(t*35)*.30:0;
      c.spring.position.x=active?.044*Math.sin(30*t):0;
    }
    let a=V(3.53,-.42,.31);
    const end=V(2.24+drift*.43,-.34,.348);
    for(let i=0;i<7;i++){
      const k=(i+1)/7,b=V(3.53,-.42,.31).lerp(end,k);
      b.y-=Math.sin(Math.PI*k)*(.27+.26*drift);
      if(e.airLeak)b.y-=.24*sm(.27,.46,k);
      this.hose[i](a,b);a=b;
    }
    for(const [j,q] of this.guides.entries()){
      q.u.visible=!!e.guideScan&&!e.guideScan.done;
      if(q.u.visible)q.wheel.rotation.z=j===e.blocked?.061*Math.cos(21*t):t*3.5;
    }
    this.dust.visible=!!e.ice&&!e.ice.done;
    if(this.dust.visible){
      const f=e.ice;
      this.dust.children.forEach((q,i)=>{
        q.position.x=.8+Math.cos(i*2.39+t*.19)*(.31+.13*(i%5))*(1-f.p);
        q.position.y=.13+Math.sin(i*2.39+t*.26)*(.30+.11*(i%5))*(1-f.p);
        q.scale.setScalar(1-.9*f.p);q.rotation.y=t*.44+i;
      });
    }
  }
  // 废舱掠过镜头，货船横移。从这里起六扇窗只随站体转动，跟废舱各走各的轨道。
  outside(t){
    const q=this.orbit,k=sm(0,1.44,t),calm=sm(.48,3.46,t),pod=this.adrift;
    this.root.visible=false;q.root.visible=true;
    q.sky={horizon:.565+.024*calm,earthX:.36+t*.011,day:.34,sunPos:[.17,.29],elev:1};
    q.train.rotation.set(-.17,-.22,-.063+.283*(1-calm)*Math.sin(t*2.23+.85));
    q.train.position.set(.22,-.12+.12*calm,0);
    q.body.rotation.z=-.165*(1-calm);q.alarm.color.setRGB(.075,1.87,.45);
    q.craft.position.set(-.57-k*.79,-.24-.70*k,.034);
    q.craft.rotation.z=-.136+.294*k;q.fire.visible=t<1.97;
    q.fire.scale.x=(1-sm(1.24,1.96,t))*(.92+.08*Math.cos(42*t));
    pod.position.set(-1.44+.92*t+.34*t*t,-.62-.83*t,1.28+1.9*Math.sin(k*Math.PI));
    pod.rotation.set(.94*t,-.46+.42*t,-.46-1.47*t);
    pod.scale.setScalar(.96+1.12*Math.sin(k*Math.PI));
  }
}
